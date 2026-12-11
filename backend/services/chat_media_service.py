import io
import logging
import os
import re
import uuid
import zipfile
from dataclasses import dataclass

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import IntegrityError, transaction
from django.utils import timezone
from PIL import Image, UnidentifiedImageError

from chat.models import Conversation, Message, MessageReceipt

logger = logging.getLogger(__name__)

MEDIA_MESSAGE_TYPES = ('image', 'video', 'audio', 'document')

DEFAULT_MAX_SIZES = {
    'image': 10 * 1024 * 1024,      # 10 MB
    'video': 25 * 1024 * 1024,      # 25 MB
    'audio': 15 * 1024 * 1024,      # 15 MB
    'document': 15 * 1024 * 1024,   # 15 MB
}

ALLOWED_EXTENSIONS = {
    'image': {'.jpg', '.jpeg', '.png', '.webp'},
    'video': {'.mp4', '.mov', '.webm'},
    'audio': {'.mp3', '.m4a', '.wav', '.ogg', '.aac'},
    'document': {'.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt'},
}

DANGEROUS_EXTENSIONS = {
    '.svg', '.svgz', '.html', '.htm', '.xhtml', '.xml', '.js', '.mjs', '.cjs',
    '.php', '.phtml', '.phar', '.exe', '.dll', '.bat', '.cmd', '.sh', '.bash',
    '.ps1', '.msi', '.apk', '.jar', '.vbs', '.scr', '.com', '.py', '.rb', '.pl',
}

FORBIDDEN_MIME_TYPES = {
    'image/svg+xml',
    'text/html',
    'application/xhtml+xml',
    'application/xml',
    'text/xml',
    'application/javascript',
    'text/javascript',
    'application/x-javascript',
    'application/x-httpd-php',
    'application/x-msdownload',
    'application/x-dosexec',
    'application/x-sh',
    'application/x-shellscript',
    'application/vnd.android.package-archive',
    'application/java-archive',
}

CANONICAL_MIME_BY_EXT = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.m4a': 'audio/mp4',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.aac': 'audio/aac',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.txt': 'text/plain; charset=utf-8',
}

INLINE_SAFE_EXTENSIONS = {
    '.jpg', '.jpeg', '.png', '.webp',
    '.mp4', '.mov', '.webm',
    '.mp3', '.m4a', '.wav', '.ogg', '.aac',
}

OLE2_MAGIC = b'\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1'
VIDEO_ISOBMFF_BRANDS = {
    b'isom', b'iso2', b'iso5', b'iso6', b'mp41', b'mp42',
    b'avc1', b'M4V ', b'f4v ', b'dash', b'3gp4', b'3gp5', b'3gp6', b'mp71',
}
AUDIO_M4A_BRANDS = {b'M4A ', b'M4B ', b'isom', b'mp42', b'mp41'}

ATTACHMENT_TOKEN_SALT = 'farmket.chat.attachment'
MAX_OFFICE_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
MAX_OFFICE_XML_ENTRY_BYTES = 10 * 1024 * 1024


@dataclass(frozen=True)
class PreparedChatMedia:
    message_type: str
    content_file: ContentFile
    display_name: str
    storage_filename: str
    canonical_ext: str
    mime_type: str
    file_size: int


def sanitize_display_filename(raw_name: str | None, fallback_ext: str, message_type: str) -> str:
    base = os.path.basename(str(raw_name or '').replace('\\', '/')).strip()
    base = re.sub(r'[\x00-\x1f\x7f"\\/;<>:*?|]+', '_', base)
    base = re.sub(r'\s+', ' ', base).strip(' .')
    if not base:
        return f'{message_type}{fallback_ext}'
    stem, ext = os.path.splitext(base)
    ext_lower = ext.lower()
    if ext_lower in ALLOWED_EXTENSIONS.get(message_type, set()):
        final_ext = ext_lower
    else:
        final_ext = fallback_ext
    stem_clean = (stem or message_type)[:120].strip(' .') or message_type
    return f'{stem_clean}{final_ext}'


def _human_mb(num_bytes: int) -> str:
    mb = num_bytes / (1024 * 1024)
    return f'{int(mb)} MB' if mb.is_integer() else f'{mb:.1f} MB'


def _extract_declared_mime(file_obj) -> str:
    raw = str(getattr(file_obj, 'content_type', '') or '').split(';')[0].strip().lower()
    return raw


def _validate_declared_mime(declared_mime: str, message_type: str) -> None:
    if not declared_mime:
        return
    if declared_mime in FORBIDDEN_MIME_TYPES or any(
        tok in declared_mime for tok in ('svg', 'html', 'javascript', 'x-msdownload', 'x-sh', 'php')
    ):
        raise ValidationError('This file MIME type is not allowed for security reasons.')
    if declared_mime in ('application/octet-stream', 'binary/octet-stream'):
        return
    if message_type == 'image' and not declared_mime.startswith('image/'):
        raise ValidationError('Uploaded file MIME type does not match image attachment.')
    if message_type == 'video' and not declared_mime.startswith('video/'):
        raise ValidationError('Uploaded file MIME type does not match video attachment.')
    if message_type == 'audio' and not (declared_mime.startswith('audio/') or declared_mime == 'video/mp4'):
        raise ValidationError('Uploaded file MIME type does not match audio attachment.')
    if message_type == 'document' and declared_mime.startswith(('image/', 'video/', 'audio/')):
        raise ValidationError('Uploaded file MIME type does not match document attachment.')


def _validate_image_bytes(raw_bytes: bytes, ext: str) -> tuple[str, str]:
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fmt = (img.format or '').upper()
            width, height = img.size
            max_pixels = getattr(settings, 'CHAT_MAX_IMAGE_PIXELS', 25_000_000)
            if width <= 0 or height <= 0 or (width * height) > max_pixels:
                raise ValidationError('Image dimensions exceed allowed limits.')
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img2:
            width2, height2 = img2.size
            if width2 <= 0 or height2 <= 0 or (width2 * height2) > max_pixels:
                raise ValidationError('Image dimensions exceed allowed limits.')
            img2.load()
    except ValidationError:
        raise
    except Image.DecompressionBombError as exc:
        raise ValidationError('Image dimensions exceed allowed limits.') from exc
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError) as exc:
        raise ValidationError('Uploaded image is corrupted or invalid.') from exc

    fmt_to_exts = {
        'JPEG': {'.jpg', '.jpeg'},
        'PNG': {'.png'},
        'WEBP': {'.webp'},
    }
    expected_exts = fmt_to_exts.get(fmt)
    if not expected_exts:
        raise ValidationError('Only JPG, JPEG, PNG, and WebP images are supported.')
    if ext not in expected_exts:
        raise ValidationError('Image file content does not match its file extension.')
    canonical_ext = '.jpg' if fmt == 'JPEG' and ext not in expected_exts else ext
    return canonical_ext, CANONICAL_MIME_BY_EXT[canonical_ext]


def _validate_video_bytes(raw_bytes: bytes, ext: str) -> tuple[str, str]:
    header = raw_bytes[:64]
    if ext == '.mp4':
        if len(header) < 12 or header[4:8] != b'ftyp':
            raise ValidationError('Invalid MP4 video file signature.')
        major = header[8:12]
        compat = {header[i:i + 4] for i in range(16, min(len(header) - 3, 64), 4)}
        if major == b'M4A ' or (major not in VIDEO_ISOBMFF_BRANDS and not (compat & VIDEO_ISOBMFF_BRANDS)):
            raise ValidationError('Uploaded file does not appear to be a valid MP4 video.')
    elif ext == '.mov':
        if len(header) < 12:
            raise ValidationError('Invalid MOV video file signature.')
        is_ftyp_qt = header[4:8] == b'ftyp' and (
            header[8:12] == b'qt  ' or b'qt  ' in header[16:64]
        )
        is_legacy_qt = header[4:8] in (b'moov', b'wide', b'mdat', b'free')
        if not (is_ftyp_qt or is_legacy_qt):
            raise ValidationError('Uploaded file does not appear to be a valid MOV video.')
    elif ext == '.webm':
        if not raw_bytes.startswith(b'\x1a\x45\xdf\xa3') or b'webm' not in raw_bytes[:128].lower():
            raise ValidationError('Uploaded file does not appear to be a valid WebM video.')
    else:
        raise ValidationError('Unsupported video format.')
    return ext, CANONICAL_MIME_BY_EXT[ext]


def _validate_audio_bytes(raw_bytes: bytes, ext: str) -> tuple[str, str]:
    header = raw_bytes[:64]
    if ext == '.mp3':
        is_id3 = raw_bytes.startswith(b'ID3')
        is_frame = len(raw_bytes) >= 2 and raw_bytes[0] == 0xFF and (raw_bytes[1] & 0xE0) == 0xE0
        if not (is_id3 or is_frame):
            raise ValidationError('Uploaded file does not appear to be a valid MP3 audio file.')
    elif ext == '.m4a':
        if len(header) < 12 or header[4:8] != b'ftyp':
            raise ValidationError('Invalid M4A audio file signature.')
        major = header[8:12]
        compat = {header[i:i + 4] for i in range(16, min(len(header) - 3, 64), 4)}
        if major not in AUDIO_M4A_BRANDS and not (compat & AUDIO_M4A_BRANDS):
            raise ValidationError('Uploaded file does not appear to be a valid M4A audio file.')
    elif ext == '.wav':
        if len(header) < 12 or header[:4] != b'RIFF' or header[8:12] != b'WAVE':
            raise ValidationError('Invalid WAV audio file signature.')
    elif ext == '.ogg':
        if not raw_bytes.startswith(b'OggS'):
            raise ValidationError('Invalid OGG audio file signature.')
    elif ext == '.aac':
        is_adif = raw_bytes.startswith(b'ADIF')
        is_adts = len(raw_bytes) >= 2 and raw_bytes[0] == 0xFF and (raw_bytes[1] & 0xF6) == 0xF0
        if not (is_adif or is_adts):
            raise ValidationError('Invalid AAC audio file signature.')
    else:
        raise ValidationError('Unsupported audio format.')
    return ext, CANONICAL_MIME_BY_EXT[ext]


def _read_zip_entry_bounded(zf: zipfile.ZipFile, entry_name: str, max_bytes: int) -> bytes:
    with zf.open(entry_name, 'r') as entry_stream:
        data = entry_stream.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise ValidationError('Document XML entry exceeds safe uncompressed size limits.')
    return data


def _validate_document_bytes(raw_bytes: bytes, ext: str) -> tuple[str, str]:
    stripped_start = raw_bytes[:1024].lstrip(b'\xef\xbb\xbf \t\r\n')
    lower_prefix = stripped_start[:256].lower()
    if any(tag in lower_prefix for tag in (b'<!doctype html', b'<html', b'<svg', b'<script')):
        raise ValidationError('HTML, SVG, and script documents are not permitted.')

    if ext == '.pdf':
        if not stripped_start.startswith(b'%PDF-'):
            raise ValidationError('Uploaded file does not have a valid PDF signature.')
    elif ext in ('.doc', '.xls'):
        if not raw_bytes.startswith(OLE2_MAGIC):
            raise ValidationError(f'Uploaded file does not have a valid {ext.upper()} signature.')
    elif ext in ('.docx', '.xlsx'):
        required_entry = 'word/document.xml' if ext == '.docx' else 'xl/workbook.xml'
        max_entry_bytes = int(
            getattr(settings, 'CHAT_MAX_OFFICE_XML_ENTRY_BYTES', MAX_OFFICE_XML_ENTRY_BYTES)
        )
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes), 'r') as zf:
                infos = zf.infolist()
                names = {info.filename for info in infos}
                if sum(info.file_size for info in infos) > MAX_OFFICE_UNCOMPRESSED_BYTES:
                    raise ValidationError('Document archive exceeds safe uncompressed size limits.')
                if 'AndroidManifest.xml' in names or 'classes.dex' in names or 'META-INF/MANIFEST.MF' in names:
                    raise ValidationError('Executable or package archives are not allowed.')
                if '[Content_Types].xml' not in names or required_entry not in names:
                    raise ValidationError(f'Uploaded archive is not a valid {ext.upper()} Office document.')
                _read_zip_entry_bounded(zf, '[Content_Types].xml', max_entry_bytes)
                _read_zip_entry_bounded(zf, required_entry, max_entry_bytes)
        except ValidationError:
            raise
        except (zipfile.BadZipFile, OSError, KeyError, RuntimeError) as exc:
            raise ValidationError(f'Uploaded {ext.upper()} file is corrupted or invalid.') from exc
    elif ext == '.txt':
        if b'\x00' in raw_bytes:
            raise ValidationError('Binary data is not allowed inside plain text documents.')
        try:
            decoded = raw_bytes.decode('utf-8')
        except UnicodeDecodeError as exc:
            raise ValidationError('Text file must be valid UTF-8 text.') from exc
        if any(ord(ch) < 32 and ch not in ('\t', '\r', '\n') for ch in decoded):
            raise ValidationError('Text file contains unsupported control characters.')
    else:
        raise ValidationError('Unsupported document format.')
    return ext, CANONICAL_MIME_BY_EXT[ext]


class ChatMediaService:
    @staticmethod
    def get_max_size(message_type: str) -> int:
        configured = getattr(settings, 'CHAT_MEDIA_MAX_SIZES', None) or DEFAULT_MAX_SIZES
        return int(configured.get(message_type, DEFAULT_MAX_SIZES[message_type]))

    @staticmethod
    def validate_and_prepare(file_obj, message_type: str) -> PreparedChatMedia:
        msg_type = str(message_type or '').strip().lower()
        if msg_type not in MEDIA_MESSAGE_TYPES:
            raise ValidationError(f'Invalid media message_type "{message_type}".')
        if not file_obj:
            raise ValidationError('An attachment file is required.')

        raw_name = getattr(file_obj, 'name', '') or ''
        ext = os.path.splitext(os.path.basename(raw_name.replace('\\', '/')))[1].lower()
        if ext in DANGEROUS_EXTENSIONS:
            raise ValidationError(f'Files of type "{ext}" are blocked for security reasons.')
        if ext not in ALLOWED_EXTENSIONS[msg_type]:
            allowed_list = ', '.join(sorted(e.lstrip('.').upper() for e in ALLOWED_EXTENSIONS[msg_type]))
            raise ValidationError(f'Unsupported {msg_type} format. Allowed: {allowed_list}.')

        _validate_declared_mime(_extract_declared_mime(file_obj), msg_type)

        max_bytes = ChatMediaService.get_max_size(msg_type)
        reported_size = getattr(file_obj, 'size', None)
        if reported_size is not None and reported_size <= 0:
            raise ValidationError('Uploaded file cannot be empty.')
        if reported_size is not None and reported_size > max_bytes:
            raise ValidationError(
                f'{msg_type.capitalize()} exceeds maximum allowed size of {_human_mb(max_bytes)}.'
            )

        if hasattr(file_obj, 'seek'):
            file_obj.seek(0)
        raw_bytes = file_obj.read(max_bytes + 1)
        if hasattr(file_obj, 'seek'):
            file_obj.seek(0)

        actual_size = len(raw_bytes)
        if actual_size <= 0:
            raise ValidationError('Uploaded file cannot be empty.')
        if actual_size > max_bytes:
            raise ValidationError(
                f'{msg_type.capitalize()} exceeds maximum allowed size of {_human_mb(max_bytes)}.'
            )

        if msg_type == 'image':
            canonical_ext, mime_type = _validate_image_bytes(raw_bytes, ext)
        elif msg_type == 'video':
            canonical_ext, mime_type = _validate_video_bytes(raw_bytes, ext)
        elif msg_type == 'audio':
            canonical_ext, mime_type = _validate_audio_bytes(raw_bytes, ext)
        else:
            canonical_ext, mime_type = _validate_document_bytes(raw_bytes, ext)

        display_name = sanitize_display_filename(raw_name, canonical_ext, msg_type)
        storage_filename = f'{uuid.uuid4().hex}{canonical_ext}'
        content_file = ContentFile(raw_bytes, name=storage_filename)

        return PreparedChatMedia(
            message_type=msg_type,
            content_file=content_file,
            display_name=display_name,
            storage_filename=storage_filename,
            canonical_ext=canonical_ext,
            mime_type=mime_type,
            file_size=actual_size,
        )

    @staticmethod
    def create_attachment_token(message_id: int, user_id: int, token_version: int) -> str:
        signer = TimestampSigner(salt=ATTACHMENT_TOKEN_SALT)
        return signer.sign(f'{message_id}:{user_id}:{token_version}')

    @staticmethod
    def verify_attachment_token(
        token: str,
        message_id: int,
        max_age: int | None = None,
    ) -> tuple[int, int] | None:
        if not token:
            return None
        configured_ttl = getattr(settings, 'CHAT_ATTACHMENT_TOKEN_MAX_AGE', 900)
        raw_ttl = configured_ttl if max_age is None else max_age
        try:
            ttl = int(raw_ttl)
        except (TypeError, ValueError):
            return None
        if ttl <= 0:
            return None
        signer = TimestampSigner(salt=ATTACHMENT_TOKEN_SALT)
        try:
            unsigned = signer.unsign(token, max_age=ttl)
            parts = unsigned.split(':')
            if len(parts) != 3:
                return None
            signed_msg_id = int(parts[0])
            user_id = int(parts[1])
            token_version = int(parts[2])
        except (BadSignature, SignatureExpired, ValueError, TypeError):
            return None
        if signed_msg_id != int(message_id):
            return None
        return user_id, token_version

    @staticmethod
    def build_attachment_url(message: Message, user, request=None) -> str | None:
        if not message.pk or not message.has_attachment or message.is_deleted or message.deleted_for_everyone:
            return None
        if user and getattr(user, 'is_authenticated', False):
            token = ChatMediaService.create_attachment_token(
                message.id,
                user.id,
                int(getattr(user, 'token_version', 1) or 1),
            )
            path = f'/api/chat/messages/{message.id}/attachment/?token={token}'
        else:
            path = f'/api/chat/messages/{message.id}/attachment/'
        if request:
            return request.build_absolute_uri(path)
        return path

    @staticmethod
    def get_attachment_content_info(message: Message) -> tuple[str, str, bool]:
        """Returns (mime_type, safe_download_filename, is_inline_safe)."""
        field = message.get_attachment_field()
        raw_ext = os.path.splitext((field.name if field else '') or '')[1].lower()
        msg_type = message.message_type
        if raw_ext in ALLOWED_EXTENSIONS.get(msg_type, set()):
            ext = raw_ext
        else:
            fallback_map = {'image': '.jpg', 'video': '.mp4', 'audio': '.mp3', 'document': '.pdf'}
            ext = fallback_map.get(msg_type, '.bin')
        mime_type = CANONICAL_MIME_BY_EXT.get(ext, 'application/octet-stream')
        safe_name = sanitize_display_filename(message.file_name, ext, msg_type)
        is_inline = msg_type in ('image', 'video', 'audio') and ext in INLINE_SAFE_EXTENSIONS
        return mime_type, safe_name, is_inline

    @staticmethod
    def _cleanup_saved_file(field_file) -> None:
        if not field_file or not getattr(field_file, 'name', None):
            return
        try:
            field_file.storage.delete(field_file.name)
        except Exception:
            logger.warning('Failed cleaning up orphaned chat media file %s', field_file.name)

    @staticmethod
    def build_ws_message_payload(message: Message, recipient_user) -> dict:
        sender = message.sender
        return {
            'id': message.id,
            'conversation': message.conversation_id,
            'sender': message.sender_id,
            'sender_details': {
                'id': sender.id,
                'username': sender.username,
                'full_name': f'{sender.first_name} {sender.last_name}'.strip() or sender.username,
                'profile_picture': sender.profile_picture.url if sender.profile_picture else None,
            },
            'message_type': message.message_type,
            'content': message.content,
            'file_url': ChatMediaService.build_attachment_url(message, recipient_user),
            'file_name': message.file_name,
            'file_size': message.file_size,
            'reply_to': message.reply_to_id,
            'reply_to_details': (
                {
                    'id': message.reply_to.id,
                    'content': (
                        'This message was deleted'
                        if (message.reply_to.is_deleted or message.reply_to.deleted_for_everyone)
                        else message.reply_to.content
                    ),
                    'sender_name': message.reply_to.sender.get_full_name() or message.reply_to.sender.username,
                    'message_type': message.reply_to.message_type,
                    'file_name': message.reply_to.file_name,
                }
                if message.reply_to
                else None
            ),
            'reactions': [],
            'created_at': message.created_at.isoformat(),
            'updated_at': message.updated_at.isoformat(),
            'is_edited': message.is_edited,
            'is_read': message.is_read,
            'is_deleted': message.is_deleted,
            'deleted_for_everyone': message.deleted_for_everyone,
        }

    @staticmethod
    def broadcast_message_to_participants(message_id: int) -> None:
        message = (
            Message.objects.select_related('sender', 'reply_to__sender', 'conversation')
            .filter(id=message_id)
            .first()
        )
        if not message:
            return
        channel_layer = get_channel_layer()
        if not channel_layer:
            return
        participants = list(message.conversation.participants.filter(is_active=True))
        for participant in participants:
            payload = ChatMediaService.build_ws_message_payload(message, participant)
            try:
                async_to_sync(channel_layer.group_send)(
                    f'user_{participant.id}',
                    {
                        'type': 'chat_message',
                        'message': payload,
                        'conversation_id': message.conversation_id,
                    },
                )
            except Exception as exc:
                logger.warning('Failed broadcasting chat media message %s to user %s: %s', message_id, participant.id, exc)

    @staticmethod
    def create_media_message(
        *,
        user,
        conversation_id: int,
        message_type: str,
        file_obj,
        content: str = '',
        reply_to_id: int | None = None,
        client_message_id: str | None = None,
    ) -> tuple[Message, bool]:
        """
        Atomically validate, persist, create receipts, and schedule WS broadcast.
        Returns (message, created).
        """
        normalized_client_id = (client_message_id or '').strip()[:64] or None
        prepared = ChatMediaService.validate_and_prepare(file_obj, message_type)
        saved_field_file = None

        try:
            with transaction.atomic():
                conversation = (
                    Conversation.objects.select_for_update()
                    .filter(id=conversation_id, participants=user)
                    .first()
                )
                if not conversation:
                    raise LookupError('Conversation not found.')

                if normalized_client_id:
                    existing = (
                        Message.objects.select_related('sender', 'reply_to__sender')
                        .prefetch_related('reactions')
                        .filter(
                            conversation=conversation,
                            sender=user,
                            client_message_id=normalized_client_id,
                        )
                        .first()
                    )
                    if existing:
                        return existing, False

                reply_to_msg = None
                if reply_to_id:
                    reply_to_msg = Message.objects.filter(
                        id=reply_to_id,
                        conversation=conversation,
                    ).first()
                    if not reply_to_msg:
                        raise ValidationError('Reply target message was not found in this conversation.')

                message = Message(
                    conversation=conversation,
                    sender=user,
                    message_type=prepared.message_type,
                    content=str(content or ''),
                    original_filename=prepared.display_name,
                    file_size=prepared.file_size,
                    client_message_id=normalized_client_id,
                    reply_to=reply_to_msg,
                )
                setattr(message, prepared.message_type, prepared.content_file)

                try:
                    with transaction.atomic():
                        message.save()
                        saved_field_file = getattr(message, prepared.message_type)
                except IntegrityError:
                    ChatMediaService._cleanup_saved_file(getattr(message, prepared.message_type))
                    saved_field_file = None
                    if normalized_client_id:
                        existing = (
                            Message.objects.select_related('sender', 'reply_to__sender')
                            .prefetch_related('reactions')
                            .filter(
                                conversation=conversation,
                                sender=user,
                                client_message_id=normalized_client_id,
                            )
                            .first()
                        )
                        if existing:
                            return existing, False
                    raise

                other_participants = list(conversation.participants.exclude(id=user.id))
                if other_participants:
                    MessageReceipt.objects.bulk_create(
                        [MessageReceipt(message=message, user=p) for p in other_participants],
                        ignore_conflicts=True,
                    )

                conversation.updated_at = timezone.now()
                conversation.save(update_fields=['updated_at'])

                msg_id = message.id
                transaction.on_commit(lambda: ChatMediaService.broadcast_message_to_participants(msg_id))
        except Exception:
            ChatMediaService._cleanup_saved_file(saved_field_file)
            raise

        return message, True
