from io import BytesIO
import importlib
import os
import tempfile
from unittest import mock
import wave
import zipfile

from asgiref.sync import async_to_sync
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TransactionTestCase, override_settings
from django.urls import clear_url_caches
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from accounts.services import get_tokens_for_user, invalidate_user_sessions
from chat.middleware import JWTAuthMiddleware
from chat.models import Conversation, Message, MessageReaction, MessageReceipt, TypingStatus
from chat.routing import websocket_urlpatterns
from notifications.models import Notification

User = get_user_model()

IN_MEMORY_CHANNEL_LAYER = {
    'default': {
        'BACKEND': 'channels.layers.InMemoryChannelLayer',
    }
}


def _ws_app():
    return JWTAuthMiddleware(URLRouter(websocket_urlpatterns))


@override_settings(CHANNEL_LAYERS=IN_MEMORY_CHANNEL_LAYER)
class ChatWebSocketSecurityTests(TransactionTestCase):
    def setUp(self):
        self.farmer = User.objects.create_user(
            username='ws_farmer',
            email='ws_farmer@example.com',
            password='Password123!',
            first_name='WS',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='ws_buyer',
            email='ws_buyer@example.com',
            password='Password123!',
            first_name='WS',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.outsider = User.objects.create_user(
            username='ws_outsider',
            email='ws_outsider@example.com',
            password='Password123!',
            first_name='WS',
            last_name='Outsider',
            user_type='buyer',
            gender='male',
        )

        self.conversation = Conversation.objects.create(is_group=False)
        self.conversation.participants.add(self.farmer, self.buyer)
        self.farmer_msg = Message.objects.create(
            conversation=self.conversation,
            sender=self.farmer,
            message_type='text',
            content='Fresh harvest available',
        )

    def test_ws_rejects_missing_invalid_inactive_and_revoked_tokens(self):
        old_tokens = get_tokens_for_user(self.buyer)
        invalidate_user_sessions(self.buyer)
        farmer_tokens = get_tokens_for_user(self.farmer)
        self.farmer.is_active = False
        self.farmer.save(update_fields=['is_active'])

        async def run():
            app = _ws_app()

            # 1. Missing token
            comm_no_token = WebsocketCommunicator(app, '/ws/chat/global/')
            connected, _ = await comm_no_token.connect()
            self.assertFalse(connected)

            # 2. Invalid token
            comm_bad = WebsocketCommunicator(app, '/ws/chat/global/?token=invalid.jwt.token')
            connected, _ = await comm_bad.connect()
            self.assertFalse(connected)

            # 3. Revoked token_version via invalidate_user_sessions (logout-all)
            comm_revoked = WebsocketCommunicator(
                app,
                f"/ws/chat/global/?token={old_tokens['access']}",
            )
            connected, _ = await comm_revoked.connect()
            self.assertFalse(connected)

            # 4. Inactive user rejected even with fresh token
            comm_inactive = WebsocketCommunicator(
                app,
                '/ws/chat/global/',
                headers=[(b'authorization', f"Bearer {farmer_tokens['access']}".encode())],
            )
            connected, _ = await comm_inactive.connect()
            self.assertFalse(connected)

        async_to_sync(run)()

    def _sync_invalidate(self, user):
        from channels.db import database_sync_to_async
        return database_sync_to_async(invalidate_user_sessions)(user)

    def test_active_ws_connection_closes_when_session_revoked_mid_session(self):
        tokens = get_tokens_for_user(self.buyer)

        async def run():
            app = _ws_app()
            comm = WebsocketCommunicator(app, f"/ws/chat/global/?token={tokens['access']}")
            connected, _ = await comm.connect()
            self.assertTrue(connected)

            # Consume initial user_status broadcast
            initial_evt = await comm.receive_json_from()
            self.assertEqual(initial_evt['type'], 'user_status')

            # Revoke sessions while socket is open
            await self._sync_invalidate(self.buyer)

            # Sending a message must fail and close with 4001 without saving
            await comm.send_json_to({
                'type': 'chat_message',
                'conversation_id': self.conversation.id,
                'message': 'Should not be delivered',
            })
            err_evt = await comm.receive_json_from()
            self.assertEqual(err_evt['type'], 'error')
            self.assertEqual(err_evt['code'], 'token_invalidated')

            close_msg = await comm.receive_output()
            self.assertEqual(close_msg['type'], 'websocket.close')
            self.assertEqual(close_msg['code'], 4001)

        async_to_sync(run)()
        self.assertEqual(Message.objects.filter(conversation=self.conversation).count(), 1)

    def test_non_participant_cannot_send_or_mutate_conversation_via_ws(self):
        outsider_tokens = get_tokens_for_user(self.outsider)
        farmer_tokens = get_tokens_for_user(self.farmer)

        async def run():
            app = _ws_app()

            comm_farmer = WebsocketCommunicator(app, f"/ws/chat/global/?token={farmer_tokens['access']}")
            c_f, _ = await comm_farmer.connect()
            self.assertTrue(c_f)

            comm_out = WebsocketCommunicator(app, f"/ws/chat/global/?token={outsider_tokens['access']}")
            c_o, _ = await comm_out.connect()
            self.assertTrue(c_o)

            # Drain presence events
            await comm_farmer.receive_json_from()  # farmer online
            await comm_farmer.receive_json_from()  # outsider online
            await comm_out.receive_json_from()     # outsider online

            actions = [
                {'type': 'chat_message', 'conversation_id': self.conversation.id, 'message': 'Injected'},
                {'type': 'typing_status', 'conversation_id': self.conversation.id, 'is_typing': True},
                {'type': 'message_read', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id},
                {'type': 'message_reaction', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id, 'reaction': '👍'},
                {'type': 'edit_message', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id, 'content': 'Tampered'},
                {'type': 'delete_message', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id, 'delete_for_everyone': True},
            ]

            for payload in actions:
                await comm_out.send_json_to(payload)
                resp = await comm_out.receive_json_from()
                self.assertEqual(resp['type'], 'error')
                self.assertEqual(resp['code'], 'forbidden')

            # Farmer must have received zero events from outsider's blocked actions
            self.assertTrue(await comm_farmer.receive_nothing())

            await comm_out.disconnect()
            await comm_farmer.disconnect()

        async_to_sync(run)()
        self.farmer_msg.refresh_from_db()
        self.assertEqual(self.farmer_msg.content, 'Fresh harvest available')
        self.assertFalse(self.farmer_msg.is_read)
        self.assertFalse(self.farmer_msg.is_deleted)
        self.assertEqual(Message.objects.filter(conversation=self.conversation).count(), 1)
        self.assertEqual(MessageReaction.objects.count(), 0)
        self.assertEqual(TypingStatus.objects.count(), 0)

    def test_participant_chat_flow_and_sender_only_edit_delete(self):
        farmer_tokens = get_tokens_for_user(self.farmer)
        buyer_tokens = get_tokens_for_user(self.buyer)

        async def run():
            app = _ws_app()

            comm_farmer = WebsocketCommunicator(app, f"/ws/chat/global/?token={farmer_tokens['access']}")
            comm_buyer = WebsocketCommunicator(app, f"/ws/chat/global/?token={buyer_tokens['access']}")
            self.assertTrue((await comm_farmer.connect())[0])
            self.assertTrue((await comm_buyer.connect())[0])

            # Drain presence broadcasts
            await comm_farmer.receive_json_from()
            await comm_farmer.receive_json_from()
            await comm_buyer.receive_json_from()

            # Malformed JSON returns invalid_payload without disconnecting
            await comm_buyer.send_to(text_data='not-valid-json')
            bad_json_resp = await comm_buyer.receive_json_from()
            self.assertEqual(bad_json_resp['code'], 'invalid_payload')

            # Buyer cannot edit or delete farmer's message
            await comm_buyer.send_json_to({
                'type': 'edit_message',
                'conversation_id': self.conversation.id,
                'message_id': self.farmer_msg.id,
                'content': 'Buyer overwrite attempt',
            })
            edit_err = await comm_buyer.receive_json_from()
            self.assertEqual(edit_err['code'], 'forbidden')

            await comm_buyer.send_json_to({
                'type': 'delete_message',
                'conversation_id': self.conversation.id,
                'message_id': self.farmer_msg.id,
                'delete_for_everyone': True,
            })
            del_err = await comm_buyer.receive_json_from()
            self.assertEqual(del_err['code'], 'forbidden')

            # Invalid reaction emoji is rejected cleanly
            await comm_buyer.send_json_to({
                'type': 'message_reaction',
                'conversation_id': self.conversation.id,
                'message_id': self.farmer_msg.id,
                'reaction': '🌾',
            })
            react_err = await comm_buyer.receive_json_from()
            self.assertEqual(react_err['code'], 'invalid_reaction')

            # Valid chat message from buyer is saved and broadcast to both participants
            await comm_buyer.send_json_to({
                'type': 'chat_message',
                'conversation_id': self.conversation.id,
                'message': 'Please reserve 5kg',
            })
            evt_farmer = await comm_farmer.receive_json_from()
            evt_buyer = await comm_buyer.receive_json_from()
            self.assertEqual(evt_farmer['type'], 'chat_message')
            self.assertEqual(evt_farmer['message']['content'], 'Please reserve 5kg')
            self.assertEqual(evt_buyer['type'], 'chat_message')

            await comm_buyer.disconnect()
            await comm_farmer.disconnect()

        async_to_sync(run)()
        self.farmer_msg.refresh_from_db()
        self.assertEqual(self.farmer_msg.content, 'Fresh harvest available')
        self.assertFalse(self.farmer_msg.is_deleted)

    def test_rest_message_and_reaction_create_enforce_membership(self):
        client = APIClient()
        client.force_authenticate(user=self.outsider)

        res_msg = client.post(
            '/api/chat/messages/',
            {'conversation': self.conversation.id, 'content': 'REST inject'},
        )
        self.assertEqual(res_msg.status_code, status.HTTP_403_FORBIDDEN)

        res_react = client.post(
            '/api/chat/reactions/',
            {'message': self.farmer_msg.id, 'reaction': '👍'},
        )
        self.assertEqual(res_react.status_code, status.HTTP_403_FORBIDDEN)

    def test_ws_rejects_unvalidated_base64_media_payload(self):
        buyer_tokens = get_tokens_for_user(self.buyer)

        async def run():
            app = _ws_app()
            comm = WebsocketCommunicator(app, f"/ws/chat/global/?token={buyer_tokens['access']}")
            connected, _ = await comm.connect()
            self.assertTrue(connected)
            await comm.receive_json_from()

            await comm.send_json_to({
                'type': 'chat_message',
                'conversation_id': self.conversation.id,
                'message': 'Spoofed WS media',
                'media_type': 'document',
                'media_data': 'data:text/html;base64,PGh0bWw+PC9odG1sPg==',
            })
            err = await comm.receive_json_from()
            self.assertEqual(err['type'], 'error')
            self.assertEqual(err['code'], 'media_upload_not_supported')

            await comm.send_json_to({
                'type': 'chat_message',
                'conversation_id': self.conversation.id,
                'message': 'Image without media_data',
                'media_type': 'image',
            })
            err2 = await comm.receive_json_from()
            self.assertEqual(err2['type'], 'error')
            self.assertEqual(err2['code'], 'media_upload_not_supported')

            await comm.disconnect()

        async_to_sync(run)()
        self.assertEqual(Message.objects.filter(conversation=self.conversation).count(), 1)


def _make_image_bytes(fmt='PNG', size=(24, 24), color=(22, 200, 90)):
    buf = BytesIO()
    img = Image.new('RGB', size, color=color)
    img.save(buf, format=fmt)
    return buf.getvalue()


def _make_ooxml_bytes(entry_path: str):
    buf = BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>')
        if entry_path:
            zf.writestr(entry_path, '<root/>')
    return buf.getvalue()


def _make_apk_zip_bytes():
    buf = BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('[Content_Types].xml', '<Types/>')
        zf.writestr('word/document.xml', '<doc/>')
        zf.writestr('AndroidManifest.xml', '<manifest/>')
    return buf.getvalue()


@override_settings(CHANNEL_LAYERS=IN_MEMORY_CHANNEL_LAYER)
class ChatMediaSecurityAndUploadTests(TransactionTestCase):
    def setUp(self):
        self._temp_dir = tempfile.TemporaryDirectory()
        self._media_override = override_settings(MEDIA_ROOT=self._temp_dir.name)
        self._media_override.enable()

        self.farmer = User.objects.create_user(
            username='media_farmer',
            email='media_farmer@example.com',
            password='Password123!',
            first_name='M',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='media_buyer',
            email='media_buyer@example.com',
            password='Password123!',
            first_name='M',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.outsider = User.objects.create_user(
            username='media_outsider',
            email='media_outsider@example.com',
            password='Password123!',
            first_name='M',
            last_name='Outsider',
            user_type='buyer',
            gender='male',
        )

        self.conversation = Conversation.objects.create(is_group=False)
        self.conversation.participants.add(self.farmer, self.buyer)
        self.other_conv = Conversation.objects.create(is_group=False)
        self.other_conv.participants.add(self.farmer, self.outsider)
        self.other_conv_msg = Message.objects.create(
            conversation=self.other_conv,
            sender=self.outsider,
            message_type='text',
            content='Other thread',
        )
        self.base_msg = Message.objects.create(
            conversation=self.conversation,
            sender=self.farmer,
            message_type='text',
            content='Hello buyer',
        )

    def tearDown(self):
        self._media_override.disable()
        self._temp_dir.cleanup()

    def _auth_client(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_valid_image_video_audio_document_uploads_and_receipts(self):
        buyer_client = self._auth_client(self.buyer)

        samples = [
            ('image', 'harvest.png', _make_image_bytes('PNG'), 'image/png', 'Harvest photo'),
            ('image', 'photo.webp', _make_image_bytes('WEBP'), 'image/webp', ''),
            ('video', 'clip.mp4', b'\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isommp42', 'video/mp4', 'Field clip'),
            ('audio', 'voice.mp3', b'ID3\x03\x00\x00\x00\x00\x00\x0a' + b'\x00' * 16, 'audio/mpeg', ''),
            ('document', 'invoice.pdf', b'%PDF-1.4\n1 0 obj\n<<>>\nendobj\n', 'application/pdf', 'PDF receipt'),
            ('document', 'quote.docx', _make_ooxml_bytes('word/document.xml'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ''),
            ('document', 'sheet.xlsx', _make_ooxml_bytes('xl/workbook.xml'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ''),
            ('document', 'notes.txt', b'Fresh organic tomatoes\n', 'text/plain', ''),
        ]

        for msg_type, filename, data, ctype, caption in samples:
            upload = SimpleUploadedFile(filename, data, content_type=ctype)
            res = buyer_client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': msg_type,
                    'content': caption,
                    'file': upload,
                },
                format='multipart',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED, f'Failed for {filename}: {res.data}')
            self.assertEqual(res.data['file_name'], filename)
            self.assertEqual(res.data['file_size'], len(data))
            self.assertIn('/attachment/?token=', res.data['file_url'])
            # Must not leak direct /media/chat/ storage path or field URL
            for raw_field in ('image', 'video', 'audio', 'document'):
                self.assertNotIn(raw_field, res.data)

            msg = Message.objects.get(id=res.data['id'])
            # Storage filename is UUID-based, not raw user filename
            stored_name = msg.get_attachment_field().name.split('/')[-1]
            self.assertNotEqual(stored_name, filename)
            self.assertTrue(MessageReceipt.objects.filter(message=msg, user=self.farmer).exists())

    def test_rejects_dangerous_spoofed_malformed_and_oversized_files(self):
        client = self._auth_client(self.buyer)

        invalid_cases = [
            ('text', 'photo.png', _make_image_bytes('PNG'), 'image/png'),
            ('bogus', 'photo.png', _make_image_bytes('PNG'), 'image/png'),
            ('image', 'vector.svg', b'<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'image/svg+xml'),
            ('document', 'page.html', b'<html><script>alert(1)</script></html>', 'text/html'),
            ('document', 'run.exe', b'MZ\x90\x00', 'application/x-msdownload'),
            ('document', 'app.apk', _make_apk_zip_bytes(), 'application/vnd.android.package-archive'),
            ('image', 'spoof.png', b'<html>not an image</html>', 'image/png'),
            ('image', 'mismatch.jpg', _make_image_bytes('PNG'), 'image/png'),
            ('image', 'corrupt.png', b'\x89PNG\r\n\x1a\ncorrupted-bytes', 'image/png'),
            ('document', 'fake.pdf', b'<html><body>Not PDF</body></html>', 'application/pdf'),
            ('document', 'arbitrary.docx', _make_ooxml_bytes('random/file.xml'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
            ('document', 'disguised_apk.docx', _make_apk_zip_bytes(), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
            ('document', 'script.txt', b'<script>alert(1)</script>', 'text/plain'),
            ('document', 'binary.txt', b'abc\x00def', 'text/plain'),
            ('video', 'fake.mp4', b'not-an-mp4-video', 'video/mp4'),
            ('audio', 'fake.mp3', b'not-an-mp3', 'audio/mpeg'),
        ]

        initial_msg_count = Message.objects.count()
        initial_notif_count = Notification.objects.count()

        for msg_type, filename, data, ctype in invalid_cases:
            res = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': msg_type,
                    'file': SimpleUploadedFile(filename, data, content_type=ctype),
                },
                format='multipart',
            )
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, f'Expected 400 for {filename}')

        with override_settings(CHAT_MEDIA_MAX_SIZES={'image': 50, 'video': 50, 'audio': 50, 'document': 50}):
            res_big = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': 'image',
                    'file': SimpleUploadedFile('big.png', _make_image_bytes('PNG'), content_type='image/png'),
                },
                format='multipart',
            )
            self.assertEqual(res_big.status_code, status.HTTP_400_BAD_REQUEST)

        # Direct POST /api/chat/messages/ multipart validation must enforce the same rules
        res_direct = client.post(
            '/api/chat/messages/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'image': SimpleUploadedFile('bad.png', b'<svg/>', content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(res_direct.status_code, status.HTTP_400_BAD_REQUEST)

        self.assertEqual(Message.objects.count(), initial_msg_count)
        self.assertEqual(Notification.objects.count(), initial_notif_count)

    def test_private_attachment_authorization_and_legacy_protection(self):
        buyer_client = self._auth_client(self.buyer)
        farmer_client = self._auth_client(self.farmer)
        outsider_client = self._auth_client(self.outsider)
        anon_client = APIClient()

        # Outsider cannot upload into another conversation
        res_unauth_upload = outsider_client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'file': SimpleUploadedFile('pic.png', _make_image_bytes('PNG'), content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(res_unauth_upload.status_code, status.HTTP_404_NOT_FOUND)

        # Upload PDF document by buyer
        pdf_bytes = b'%PDF-1.4\n%FarmketTest\n'
        upload_res = buyer_client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'document',
                'file': SimpleUploadedFile('../../receipt<script>.pdf', pdf_bytes, content_type='application/pdf'),
                'reply_to': self.base_msg.id,
            },
            format='multipart',
        )
        self.assertEqual(upload_res.status_code, status.HTTP_201_CREATED)
        msg_id = upload_res.data['id']
        signed_url = upload_res.data['file_url']
        msg_obj = Message.objects.get(id=msg_id)
        self.assertEqual(msg_obj.reply_to_id, self.base_msg.id)
        self.assertEqual(msg_obj.original_filename, 'receipt_script_.pdf')

        # Direct /media/chat/ path blocked even with DEBUG=True
        with override_settings(DEBUG=True):
            raw_media_res = anon_client.get(f"/media/{msg_obj.document.name}")
            self.assertEqual(raw_media_res.status_code, status.HTTP_403_FORBIDDEN)

        # Unauthenticated without token -> 401
        self.assertEqual(anon_client.get(f'/api/chat/messages/{msg_id}/attachment/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Non-participant -> 403 on attachment, attachment-link, and signed download even if URL leaked
        self.assertEqual(outsider_client.get(f'/api/chat/messages/{msg_id}/attachment/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(outsider_client.post(f'/api/chat/messages/{msg_id}/attachment-link/').status_code, status.HTTP_403_FORBIDDEN)

        # Signed URL works anonymously (for <img> / expo-image / external viewer)
        signed_path = signed_url.replace('http://testserver', '')
        ok_res = anon_client.get(signed_path)
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_res['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(ok_res['Cache-Control'], 'private, no-store')
        self.assertTrue(ok_res['Content-Disposition'].startswith('attachment;'))
        ok_res.close()

        # Byte Range requests return 206 Partial Content with security headers
        range_res = anon_client.get(signed_path, HTTP_RANGE='bytes=0-4')
        self.assertEqual(range_res.status_code, status.HTTP_206_PARTIAL_CONTENT)
        self.assertEqual(b''.join(range_res.streaming_content), pdf_bytes[:5])
        self.assertEqual(range_res['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(range_res['Cache-Control'], 'private, no-store')
        range_res.close()

        # Tampered or wrong-message token -> 403
        self.assertEqual(anon_client.get(f'{signed_path}tampered').status_code, status.HTTP_403_FORBIDDEN)
        other_link_res = outsider_client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.other_conv.id,
                'message_type': 'document',
                'file': SimpleUploadedFile('other.pdf', pdf_bytes, content_type='application/pdf'),
            },
            format='multipart',
        )
        other_token = other_link_res.data['file_url'].split('token=')[1]
        self.assertEqual(
            anon_client.get(f'/api/chat/messages/{msg_id}/attachment/?token={other_token}').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Expired token -> 403, refresh endpoint -> works
        with override_settings(CHAT_ATTACHMENT_TOKEN_MAX_AGE=-1):
            self.assertEqual(anon_client.get(signed_path).status_code, status.HTTP_403_FORBIDDEN)
        refreshed = farmer_client.post(f'/api/chat/messages/{msg_id}/attachment-link/')
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)
        refreshed_path = refreshed.data['file_url'].replace('http://testserver', '')
        farmer_res = anon_client.get(refreshed_path)
        self.assertEqual(farmer_res.status_code, status.HTTP_200_OK)
        farmer_res.close()

        # Logout-all revokes existing signed attachment tokens via token_version check
        invalidate_user_sessions(self.farmer)
        revoked_res = anon_client.get(refreshed_path)
        self.assertEqual(revoked_res.status_code, status.HTTP_403_FORBIDDEN)

        # Existing/legacy message created prior to metadata fields stays protected & downloadable by participants
        legacy_msg = Message.objects.create(
            conversation=self.conversation,
            sender=self.farmer,
            message_type='image',
            image=SimpleUploadedFile('legacy.png', _make_image_bytes('PNG'), content_type='image/png'),
        )
        legacy_link = buyer_client.post(f'/api/chat/messages/{legacy_msg.id}/attachment-link/')
        self.assertEqual(legacy_link.status_code, status.HTTP_200_OK)
        legacy_ok = anon_client.get(legacy_link.data['file_url'].replace('http://testserver', ''))
        self.assertEqual(legacy_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(legacy_ok['Content-Disposition'].startswith('inline;'))
        legacy_ok.close()
        self.assertEqual(
            outsider_client.get(f'/api/chat/messages/{legacy_msg.id}/attachment/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Deleted messages must hide attachment URLs and block attachment downloads
        msg_obj.deleted_for_everyone = True
        msg_obj.save(update_fields=['deleted_for_everyone'])
        self.assertEqual(farmer_client.get(f'/api/chat/messages/{msg_id}/attachment/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(farmer_client.post(f'/api/chat/messages/{msg_id}/attachment-link/').status_code, status.HTTP_404_NOT_FOUND)
        msg_detail = farmer_client.get(f'/api/chat/messages/{msg_id}/')
        self.assertIsNone(msg_detail.data['file_url'])

    def test_cross_conversation_reply_rejected_and_client_id_dedupes_retries(self):
        client = self._auth_client(self.buyer)

        # Cross-conversation reply_to rejected cleanly
        res_bad_reply = client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'reply_to': self.other_conv_msg.id,
                'file': SimpleUploadedFile('pic.png', _make_image_bytes('PNG'), content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(res_bad_reply.status_code, status.HTTP_400_BAD_REQUEST)

        # Idempotent retry with same client_message_id creates exactly 1 message & 1 notification
        notif_before = Notification.objects.count()
        client_id = 'mobile-retry-key-123'
        payload = {
            'conversation': self.conversation.id,
            'message_type': 'image',
            'content': 'Check produce quality',
            'client_message_id': client_id,
            'file': SimpleUploadedFile('pic.png', _make_image_bytes('PNG'), content_type='image/png'),
        }
        first = client.post('/api/chat/messages/upload_media/', payload, format='multipart')
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        retry_payload = {
            **payload,
            'file': SimpleUploadedFile('pic.png', _make_image_bytes('PNG'), content_type='image/png'),
        }
        second = client.post('/api/chat/messages/upload_media/', retry_payload, format='multipart')
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertEqual(second.data['id'], first.data['id'])
        self.assertEqual(
            Message.objects.filter(conversation=self.conversation, client_message_id=client_id).count(),
            1,
        )
        self.assertEqual(Notification.objects.count(), notif_before + 1)
        created_notif = Notification.objects.latest('id')
        self.assertNotIn('token=', created_notif.message)

        # Concurrent IntegrityError on client_message_id returns existing committed row & cleans duplicate file
        orig_save = Message.save
        call_count = {'n': 0}

        def save_raising_once(msg_self, *args, **kwargs):
            from django.db import IntegrityError
            call_count['n'] += 1
            if call_count['n'] == 1:
                raise IntegrityError('Simulated concurrent unique violation')
            return orig_save(msg_self, *args, **kwargs)

        with mock.patch.object(Message, 'save', autospec=True, side_effect=save_raising_once):
            race_res = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': 'image',
                    'content': 'Check produce quality',
                    'client_message_id': client_id,
                    'file': SimpleUploadedFile('pic.png', _make_image_bytes('PNG'), content_type='image/png'),
                },
                format='multipart',
            )
            # First lookup finds existing before save, or if concurrent save happens: verify idempotent
            self.assertEqual(race_res.status_code, status.HTTP_200_OK)
            self.assertEqual(race_res.data['id'], first.data['id'])

    def test_failed_db_save_cleans_up_orphaned_file_and_skips_notification(self):
        client = self._auth_client(self.buyer)
        notif_before = Notification.objects.count()
        msg_before = Message.objects.count()

        with mock.patch(
            'chat.models.MessageReceipt.objects.bulk_create',
            side_effect=RuntimeError('Simulated DB error'),
        ):
            with self.assertRaises(RuntimeError):
                client.post(
                    '/api/chat/messages/upload_media/',
                    {
                        'conversation': self.conversation.id,
                        'message_type': 'image',
                        'file': SimpleUploadedFile('orphan.png', _make_image_bytes('PNG'), content_type='image/png'),
                    },
                    format='multipart',
                )

        import os
        saved_files = []
        for _root, _dirs, files in os.walk(self._temp_dir.name):
            saved_files.extend(files)
        self.assertEqual(saved_files, [], 'Orphaned storage file must be deleted on failure')
        self.assertEqual(Message.objects.count(), msg_before)
        self.assertEqual(Notification.objects.count(), notif_before)

    def test_ws_broadcast_after_upload_media_with_user_scoped_tokens(self):
        farmer_tokens = get_tokens_for_user(self.farmer)
        buyer_tokens = get_tokens_for_user(self.buyer)
        buyer_client = self._auth_client(self.buyer)

        async def run():
            app = _ws_app()
            comm_farmer = WebsocketCommunicator(app, f"/ws/chat/global/?token={farmer_tokens['access']}")
            comm_buyer = WebsocketCommunicator(app, f"/ws/chat/global/?token={buyer_tokens['access']}")
            self.assertTrue((await comm_farmer.connect())[0])
            self.assertTrue((await comm_buyer.connect())[0])

            # Drain presence broadcasts
            await comm_farmer.receive_json_from()
            await comm_farmer.receive_json_from()
            await comm_buyer.receive_json_from()

            from channels.db import database_sync_to_async
            res = await database_sync_to_async(buyer_client.post)(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': 'image',
                    'content': 'Tomato batch',
                    'file': SimpleUploadedFile('batch.png', _make_image_bytes('PNG'), content_type='image/png'),
                },
                format='multipart',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)

            evt_farmer = await comm_farmer.receive_json_from()
            evt_buyer = await comm_buyer.receive_json_from()
            self.assertEqual(evt_farmer['type'], 'chat_message')
            self.assertEqual(evt_farmer['message']['id'], res.data['id'])
            self.assertIn('/attachment/?token=', evt_farmer['message']['file_url'])
            # Each participant must receive their own distinct scoped token
            self.assertNotEqual(
                evt_farmer['message']['file_url'],
                evt_buyer['message']['file_url'],
            )

            await comm_buyer.disconnect()
            await comm_farmer.disconnect()

        async_to_sync(run)()

    def test_put_patch_cannot_bypass_media_validation_or_mutate_other_user_messages(self):
        buyer_client = self._auth_client(self.buyer)
        farmer_client = self._auth_client(self.farmer)

        # Create a valid text message and a valid image message owned by buyer
        text_res = buyer_client.post(
            '/api/chat/messages/',
            {'conversation': self.conversation.id, 'message_type': 'text', 'content': 'Original text'},
        )
        self.assertEqual(text_res.status_code, status.HTTP_201_CREATED)
        text_id = text_res.data['id']

        img_res = buyer_client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'content': 'Photo caption',
                'file': SimpleUploadedFile('pic.png', _make_image_bytes('PNG'), content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(img_res.status_code, status.HTTP_201_CREATED)
        img_id = img_res.data['id']
        img_msg = Message.objects.get(id=img_id)
        orig_storage_name = img_msg.image.name

        # 1. PATCH attempting to attach malicious HTML/SVG/exe -> 400
        bad_patch_html = buyer_client.patch(
            f'/api/chat/messages/{text_id}/',
            {'document': SimpleUploadedFile('evil.html', b'<script>alert(1)</script>', content_type='text/html')},
            format='multipart',
        )
        self.assertEqual(bad_patch_html.status_code, status.HTTP_400_BAD_REQUEST)

        bad_patch_svg = buyer_client.patch(
            f'/api/chat/messages/{img_id}/',
            {'image': SimpleUploadedFile('evil.svg', b'<svg/>', content_type='image/svg+xml')},
            format='multipart',
        )
        self.assertEqual(bad_patch_svg.status_code, status.HTTP_400_BAD_REQUEST)

        # 2. PATCH attempting to mutate immutable metadata fields -> 400
        for field_payload in (
            {'message_type': 'document'},
            {'original_filename': 'malware.exe'},
            {'file_size': 99999},
            {'client_message_id': 'tampered-id'},
        ):
            bad_meta = buyer_client.patch(f'/api/chat/messages/{img_id}/', field_payload)
            self.assertEqual(bad_meta.status_code, status.HTTP_400_BAD_REQUEST, f'Failed for {field_payload}')

        # 3. PUT attempting to modify message_type or attach file -> 400
        bad_put = buyer_client.put(
            f'/api/chat/messages/{text_id}/',
            {
                'conversation': self.conversation.id,
                'message_type': 'document',
                'content': 'Converted',
                'document': SimpleUploadedFile('evil.exe', b'MZ\x90\x00', content_type='application/x-msdownload'),
            },
            format='multipart',
        )
        self.assertEqual(bad_put.status_code, status.HTTP_400_BAD_REQUEST)

        # Stored message & attachment unchanged
        img_msg.refresh_from_db()
        self.assertEqual(img_msg.message_type, 'image')
        self.assertEqual(img_msg.image.name, orig_storage_name)
        self.assertEqual(img_msg.original_filename, 'pic.png')

        # 4. Non-sender participant cannot edit or delete buyer's message -> 403
        self.assertEqual(
            farmer_client.patch(f'/api/chat/messages/{text_id}/', {'content': 'Hijacked'}).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            farmer_client.delete(f'/api/chat/messages/{text_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 5. Valid sender text edit & soft delete succeed
        edit_res = buyer_client.patch(f'/api/chat/messages/{text_id}/', {'content': 'Updated text'})
        self.assertEqual(edit_res.status_code, status.HTTP_200_OK)
        self.assertEqual(edit_res.data['content'], 'Updated text')
        self.assertTrue(edit_res.data['is_edited'])

        soft_del_res = buyer_client.patch(
            f'/api/chat/messages/{text_id}/',
            {'is_deleted': True, 'deleted_for_everyone': True},
        )
        self.assertEqual(soft_del_res.status_code, status.HTTP_200_OK)
        self.assertTrue(soft_del_res.data['deleted_for_everyone'])

        # 6. Hard delete by sender deletes DB record and stored attachment file on commit
        full_disk_path = os.path.join(self._temp_dir.name, orig_storage_name)
        self.assertTrue(os.path.exists(full_disk_path))
        del_res = buyer_client.delete(f'/api/chat/messages/{img_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Message.objects.filter(id=img_id).exists())
        self.assertFalse(os.path.exists(full_disk_path))

    def test_private_media_url_guard_case_insensitive_and_custom_media_url(self):
        anon_client = APIClient()
        with override_settings(DEBUG=True):
            for path in (
                '/media/chat/example.png',
                '/media/CHAT/example.png',
                '/media/Chat/images/example.png',
            ):
                res = anon_client.get(path)
                self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, f'Expected 403 for {path}')

        import farmket.urls as project_urls
        try:
            with override_settings(DEBUG=True, MEDIA_URL='/custom_assets/'):
                importlib.reload(project_urls)
                clear_url_caches()
                for path in (
                    '/custom_assets/chat/example.png',
                    '/custom_assets/CHAT/example.png',
                    '/custom_assets/Chat/images/example.png',
                ):
                    res = anon_client.get(path)
                    self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, f'Expected 403 for {path}')
        finally:
            importlib.reload(project_urls)
            clear_url_caches()

    def test_cross_user_signed_token_redemption_rejected_for_authenticated_user(self):
        buyer_client = self._auth_client(self.buyer)
        farmer_client = self._auth_client(self.farmer)
        anon_client = APIClient()

        upload_res = buyer_client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'file': SimpleUploadedFile('shared.png', _make_image_bytes('PNG'), content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(upload_res.status_code, status.HTTP_201_CREATED)
        msg_id = upload_res.data['id']
        buyer_signed_path = upload_res.data['file_url'].replace('http://testserver', '')

        # Authenticated owner using their own token -> 200
        owner_res = buyer_client.get(buyer_signed_path)
        self.assertEqual(owner_res.status_code, status.HTTP_200_OK)
        owner_res.close()

        # Authenticated Farmer trying to redeem Buyer's signed token -> 403
        mismatch_res = farmer_client.get(buyer_signed_path)
        self.assertEqual(mismatch_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertNotIn('token=', str(mismatch_res.data))

        # Unauthenticated capability link still works while valid & active
        anon_res = anon_client.get(buyer_signed_path)
        self.assertEqual(anon_res.status_code, status.HTTP_200_OK)
        anon_res.close()

        # Expired / tampered / revoked check
        self.assertEqual(anon_client.get(f'{buyer_signed_path}x').status_code, status.HTTP_403_FORBIDDEN)
        invalidate_user_sessions(self.buyer)
        self.assertEqual(anon_client.get(buyer_signed_path).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            buyer_client.get(f'/api/chat/messages/{msg_id}/attachment/?token=bad').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_image_decompression_bomb_token_zero_ttl_and_bounded_zip_reads(self):
        from services.chat_media_service import ChatMediaService

        client = self._auth_client(self.buyer)
        with mock.patch('services.chat_media_service.Image.open', side_effect=Image.DecompressionBombError('Too many pixels')):
            bomb_res = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': 'image',
                    'file': SimpleUploadedFile('bomb.png', _make_image_bytes('PNG'), content_type='image/png'),
                },
                format='multipart',
            )
            self.assertEqual(bomb_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Token TTL edge cases: 0 and invalid strings must reject immediately, never fall back to 900s
        token = ChatMediaService.create_attachment_token(1, self.buyer.id, self.buyer.token_version)
        with override_settings(CHAT_ATTACHMENT_TOKEN_MAX_AGE=0):
            self.assertIsNone(ChatMediaService.verify_attachment_token(token, 1))
        with override_settings(CHAT_ATTACHMENT_TOKEN_MAX_AGE='invalid-ttl'):
            self.assertIsNone(ChatMediaService.verify_attachment_token(token, 1))
        self.assertIsNone(ChatMediaService.verify_attachment_token(token, 1, max_age=0))
        self.assertIsNotNone(ChatMediaService.verify_attachment_token(token, 1, max_age=60))

        # Bounded ZIP streaming rejects XML entries exceeding configured limit even when small zip container
        big_xml = '<doc>' + ('A' * 2048) + '</doc>'
        buf = BytesIO()
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
            zf.writestr('[Content_Types].xml', '<Types/>')
            zf.writestr('word/document.xml', big_xml)
        with override_settings(CHAT_MAX_OFFICE_XML_ENTRY_BYTES=512):
            entry_res = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': 'document',
                    'file': SimpleUploadedFile(
                        'huge_entry.docx',
                        buf.getvalue(),
                        content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    ),
                },
                format='multipart',
            )
            self.assertEqual(entry_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_direct_post_messages_multipart_and_text_client_message_id_idempotency(self):
        client = self._auth_client(self.buyer)
        notif_before = Notification.objects.count()

        # Direct multipart media upload via POST /api/chat/messages/ with client_message_id
        media_cid = 'direct-media-cid-1'
        res1 = client.post(
            '/api/chat/messages/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'content': 'Direct photo',
                'client_message_id': media_cid,
                'image': SimpleUploadedFile('direct.png', _make_image_bytes('PNG'), content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        res2 = client.post(
            '/api/chat/messages/',
            {
                'conversation': self.conversation.id,
                'message_type': 'image',
                'content': 'Direct photo',
                'client_message_id': media_cid,
                'image': SimpleUploadedFile('direct.png', _make_image_bytes('PNG'), content_type='image/png'),
            },
            format='multipart',
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data['id'], res1.data['id'])
        self.assertEqual(
            Message.objects.filter(conversation=self.conversation, client_message_id=media_cid).count(),
            1,
        )
        self.assertEqual(Notification.objects.count(), notif_before + 1)

        # Text message idempotency + IntegrityError race recovery
        text_cid = 'direct-text-cid-1'
        t1 = client.post(
            '/api/chat/messages/',
            {
                'conversation': self.conversation.id,
                'message_type': 'text',
                'content': 'Hello idempotent',
                'client_message_id': text_cid,
            },
        )
        self.assertEqual(t1.status_code, status.HTTP_201_CREATED)

        t2 = client.post(
            '/api/chat/messages/',
            {
                'conversation': self.conversation.id,
                'message_type': 'text',
                'content': 'Hello idempotent',
                'client_message_id': text_cid,
            },
        )
        self.assertEqual(t2.status_code, status.HTTP_200_OK)
        self.assertEqual(t2.data['id'], t1.data['id'])

    def test_ws_reply_metadata_matches_rest_serializer(self):
        from chat.serializers import MessageSerializer
        from services.chat_media_service import ChatMediaService

        client = self._auth_client(self.buyer)

        # 1. Media reply
        doc_res = client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'document',
                'file': SimpleUploadedFile('contract.pdf', b'%PDF-1.4\n%%EOF', content_type='application/pdf'),
            },
            format='multipart',
        )
        self.assertEqual(doc_res.status_code, status.HTTP_201_CREATED)
        doc_parent = Message.objects.get(id=doc_res.data['id'])

        reply_to_doc = Message.objects.create(
            conversation=self.conversation,
            sender=self.farmer,
            message_type='text',
            content='Received contract',
            reply_to=doc_parent,
        )
        ws_payload = ChatMediaService.build_ws_message_payload(reply_to_doc, self.buyer)
        rest_payload = MessageSerializer(reply_to_doc).data
        self.assertEqual(ws_payload['reply_to_details'], rest_payload['reply_to_details'])
        self.assertEqual(ws_payload['reply_to_details']['file_name'], 'contract.pdf')

        # 2. Deleted reply masking
        doc_parent.deleted_for_everyone = True
        doc_parent.save(update_fields=['deleted_for_everyone'])
        reply_to_deleted = Message.objects.create(
            conversation=self.conversation,
            sender=self.buyer,
            message_type='text',
            content='Following up',
            reply_to=doc_parent,
        )
        ws_del_payload = ChatMediaService.build_ws_message_payload(reply_to_deleted, self.farmer)
        rest_del_payload = MessageSerializer(reply_to_deleted).data
        self.assertEqual(ws_del_payload['reply_to_details'], rest_del_payload['reply_to_details'])
        self.assertEqual(ws_del_payload['reply_to_details']['content'], 'This message was deleted')
        self.assertIsNone(ws_del_payload['reply_to_details']['file_name'])

    def test_range_streaming_boundaries_and_handle_safety(self):
        client = self._auth_client(self.buyer)
        payload = b'0123456789ABCDEF'
        pdf_bytes = b'%PDF-1.4\n' + payload
        upload_res = client.post(
            '/api/chat/messages/upload_media/',
            {
                'conversation': self.conversation.id,
                'message_type': 'document',
                'file': SimpleUploadedFile('stream.pdf', pdf_bytes, content_type='application/pdf'),
            },
            format='multipart',
        )
        self.assertEqual(upload_res.status_code, status.HTTP_201_CREATED)
        signed_path = upload_res.data['file_url'].replace('http://testserver', '')

        # Valid bounded and open-ended Range
        r1 = client.get(signed_path, HTTP_RANGE='bytes=0-3')
        self.assertEqual(r1.status_code, status.HTTP_206_PARTIAL_CONTENT)
        self.assertEqual(b''.join(r1.streaming_content), pdf_bytes[:4])
        self.assertEqual(r1['Content-Range'], f'bytes 0-3/{len(pdf_bytes)}')
        r1.close()

        r2 = client.get(signed_path, HTTP_RANGE='bytes=9-')
        self.assertEqual(r2.status_code, status.HTTP_206_PARTIAL_CONTENT)
        self.assertEqual(b''.join(r2.streaming_content), payload)
        r2.close()

        # Unsatisfiable & malformed Ranges -> 416
        r_oob = client.get(signed_path, HTTP_RANGE='bytes=9999-')
        self.assertEqual(r_oob.status_code, status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)

        r_bad = client.get(signed_path, HTTP_RANGE='bytes=abc-def')
        self.assertEqual(r_bad.status_code, status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)

    def test_expanded_format_matrix_valid_spoofed_mismatched_and_oversized(self):
        client = self._auth_client(self.buyer)

        # Build a genuine minimal WAV file with stdlib wave
        wav_buf = BytesIO()
        with wave.open(wav_buf, 'wb') as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(8000)
            wf.writeframes(b'\x00\x00' * 16)

        ole2_bytes = b'\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1' + (b'\x00' * 504)
        valid_cases = [
            ('image', 'photo.jpg', _make_image_bytes('JPEG'), 'image/jpeg'),
            ('image', 'photo2.jpeg', _make_image_bytes('JPEG'), 'image/jpeg'),
            ('video', 'field.mov', b'\x00\x00\x00\x14ftypqt  \x00\x00\x02\x00qt  ', 'video/quicktime'),
            ('video', 'field.webm', b'\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\xf7\x81\x01webm\x00\x00', 'video/webm'),
            ('audio', 'voice.m4a', b'\x00\x00\x00\x18ftypM4A \x00\x00\x00\x00M4A isom', 'audio/mp4'),
            ('audio', 'voice.wav', wav_buf.getvalue(), 'audio/wav'),
            ('audio', 'voice.ogg', b'OggS\x00\x02\x00\x00\x00\x00\x00\x00\x00\x00', 'audio/ogg'),
            ('audio', 'voice.aac', b'\xff\xf1\x50\x80\x02\x1f\xfc\x00\x00\x00', 'audio/aac'),
            ('document', 'legacy.doc', ole2_bytes, 'application/msword'),
            ('document', 'legacy.xls', ole2_bytes, 'application/vnd.ms-excel'),
        ]

        for msg_type, fname, payload, ctype in valid_cases:
            res = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': msg_type,
                    'file': SimpleUploadedFile(fname, payload, content_type=ctype),
                },
                format='multipart',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED, f'Expected 201 for {fname}: {res.data}')

            # Oversized check per format
            with override_settings(CHAT_MEDIA_MAX_SIZES={msg_type: 4}):
                over_res = client.post(
                    '/api/chat/messages/upload_media/',
                    {
                        'conversation': self.conversation.id,
                        'message_type': msg_type,
                        'file': SimpleUploadedFile(fname, payload, content_type=ctype),
                    },
                    format='multipart',
                )
                self.assertEqual(over_res.status_code, status.HTTP_400_BAD_REQUEST, f'Expected 400 oversized for {fname}')

        invalid_cases = [
            ('image', 'spoof.jpg', b'<html>not jpeg</html>', 'image/jpeg'),
            ('image', 'mismatch.jpeg', _make_image_bytes('PNG'), 'image/jpeg'),
            ('video', 'spoof.mov', b'not-a-mov', 'video/quicktime'),
            ('video', 'spoof.webm', b'not-a-webm', 'video/webm'),
            ('video', 'mime_mismatch.mov', b'\x00\x00\x00\x14ftypqt  \x00\x00\x02\x00qt  ', 'image/png'),
            ('audio', 'spoof.m4a', b'\x00\x00\x00\x18ftypBAD!\x00\x00\x00\x00BAD!', 'audio/mp4'),
            ('audio', 'spoof.wav', b'RIFF\x00\x00\x00\x00AVI ', 'audio/wav'),
            ('audio', 'spoof.ogg', b'NOTOGG', 'audio/ogg'),
            ('audio', 'spoof.aac', b'BAD_AAC_HEADER', 'audio/aac'),
            ('document', 'spoof.doc', b'<html>word</html>', 'application/msword'),
            ('document', 'spoof.xls', b'not-ole2-excel', 'application/vnd.ms-excel'),
            ('document', 'ext_mismatch.doc', ole2_bytes, 'image/jpeg'),
        ]
        for msg_type, fname, payload, ctype in invalid_cases:
            bad = client.post(
                '/api/chat/messages/upload_media/',
                {
                    'conversation': self.conversation.id,
                    'message_type': msg_type,
                    'file': SimpleUploadedFile(fname, payload, content_type=ctype),
                },
                format='multipart',
            )
            self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST, f'Expected 400 for {fname}')
