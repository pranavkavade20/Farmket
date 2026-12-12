from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from posts.models import Comment, Post

User = get_user_model()


class GuestFeedAccessTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.farmer = User.objects.create_user(
            username='feed_farmer',
            email='feed_farmer@example.com',
            password='Password123!',
            first_name='Feed',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='feed_buyer',
            email='feed_buyer@example.com',
            password='Password123!',
            first_name='Feed',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )

        self.public_post = Post.objects.create(
            farmer=self.farmer,
            title='Public Active Harvest',
            description='Visible to everyone',
            status='active',
            visibility='public',
        )
        self.followers_post = Post.objects.create(
            farmer=self.farmer,
            title='Followers Only Update',
            description='Hidden from guests',
            status='active',
            visibility='followers',
        )
        self.private_post = Post.objects.create(
            farmer=self.farmer,
            title='Private Note',
            description='Only owner',
            status='active',
            visibility='private',
        )
        self.draft_post = Post.objects.create(
            farmer=self.farmer,
            title='Draft Post',
            description='Not published yet',
            status='draft',
            visibility='public',
        )

        self.public_comment = Comment.objects.create(
            post=self.public_post,
            user=self.buyer,
            content='Looks super fresh!',
        )
        self.public_reply = Comment.objects.create(
            post=self.public_post,
            user=self.farmer,
            parent=self.public_comment,
            content='Thank you!',
        )
        self.private_comment = Comment.objects.create(
            post=self.private_post,
            user=self.farmer,
            content='Internal note',
        )

    def test_guest_can_read_only_active_public_posts(self):
        res = self.client.get('/api/posts/feed/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        results = res.data.get('results', res.data)
        returned_ids = {item['id'] for item in results}
        self.assertEqual(returned_ids, {self.public_post.id})
        self.assertFalse(results[0]['is_liked'])
        self.assertFalse(results[0]['is_saved'])

        res_pub_detail = self.client.get(f'/api/posts/feed/{self.public_post.id}/')
        self.assertEqual(res_pub_detail.status_code, status.HTTP_200_OK)

        for hidden_post in (self.followers_post, self.private_post, self.draft_post):
            res_hidden = self.client.get(f'/api/posts/feed/{hidden_post.id}/')
            self.assertEqual(res_hidden.status_code, status.HTTP_404_NOT_FOUND)

    def test_guest_can_read_public_comments_and_replies_only(self):
        res_public = self.client.get(f'/api/posts/comments/?post_id={self.public_post.id}')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        comments = res_public.data.get('results', res_public.data)
        self.assertEqual([c['id'] for c in comments], [self.public_comment.id])

        res_replies = self.client.get(f'/api/posts/comments/{self.public_comment.id}/replies/')
        self.assertEqual(res_replies.status_code, status.HTTP_200_OK)
        self.assertEqual([r['id'] for r in res_replies.data], [self.public_reply.id])

        res_private = self.client.get(f'/api/posts/comments/?post_id={self.private_post.id}')
        self.assertEqual(res_private.status_code, status.HTTP_200_OK)
        private_comments = res_private.data.get('results', res_private.data)
        self.assertEqual(private_comments, [])

        res_private_detail = self.client.get(f'/api/posts/comments/{self.private_comment.id}/')
        self.assertEqual(res_private_detail.status_code, status.HTTP_404_NOT_FOUND)

    def test_guest_mutations_and_personal_endpoints_remain_unauthorized(self):
        self.assertEqual(
            self.client.post('/api/posts/feed/', {'title': 'Hack'}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get('/api/posts/feed/my_posts/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get('/api/posts/feed/saved_posts/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(f'/api/posts/feed/{self.public_post.id}/like/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(f'/api/posts/feed/{self.public_post.id}/save_post/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(f'/api/posts/feed/{self.public_post.id}/share/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(
                '/api/posts/comments/',
                {'post': self.public_post.id, 'content': 'Spam'},
                format='json',
            ).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )


class AdminPostAndCommentModerationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='mod_admin',
            email='mod_admin@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
        )
        self.farmer = User.objects.create_user(
            username='mod_farmer',
            email='mod_farmer@example.com',
            password='Password123!',
            user_type='farmer',
        )
        self.other_farmer = User.objects.create_user(
            username='mod_farmer2',
            email='mod_farmer2@example.com',
            password='Password123!',
            user_type='farmer',
        )
        self.buyer = User.objects.create_user(
            username='mod_buyer',
            email='mod_buyer@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.other_buyer = User.objects.create_user(
            username='mod_buyer2',
            email='mod_buyer2@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.post = Post.objects.create(
            farmer=self.farmer,
            title='Harvest Sale Notice',
            description='Fresh apples arriving',
            status='active',
            visibility='public',
            is_pinned=True,
        )
        self.draft_post = Post.objects.create(
            farmer=self.farmer,
            title='Internal Draft',
            description='Draft body',
            status='draft',
            visibility='public',
        )
        self.comment = Comment.objects.create(
            post=self.post,
            user=self.buyer,
            content='Interested in bulk order',
        )
        self.reply = Comment.objects.create(
            post=self.post,
            user=self.farmer,
            parent=self.comment,
            content='DM for wholesale quote',
        )

    def test_comment_ownership_prevents_unauthorized_edit_or_delete(self):
        # Other buyer and other farmer cannot edit or delete buyer's comment
        for intruder in (self.other_buyer, self.other_farmer):
            self.client.force_authenticate(user=intruder)
            self.assertEqual(
                self.client.patch(f'/api/posts/comments/{self.comment.id}/', {'content': 'Hacked'}, format='json').status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.delete(f'/api/posts/comments/{self.comment.id}/').status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Author CAN edit their own comment and reply
        self.client.force_authenticate(user=self.buyer)
        res_edit = self.client.patch(
            f'/api/posts/comments/{self.comment.id}/',
            {'content': 'Updated bulk order question'},
            format='json',
        )
        self.assertEqual(res_edit.status_code, status.HTTP_200_OK)
        self.comment.refresh_from_db()
        self.assertEqual(self.comment.content, 'Updated bulk order question')

        # Cannot comment on another farmer's draft post
        self.assertEqual(
            self.client.post('/api/posts/comments/', {'post': self.draft_post.id, 'content': 'Leak'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_admin_post_and_comment_moderation_lifecycle_and_audit(self):
        from unittest.mock import patch
        from accounts.models import AdminAuditLog
        from notifications.models import Notification

        # Non-admin blocked from queues and moderation endpoints
        for caller, expected in ((None, status.HTTP_401_UNAUTHORIZED), (self.buyer, status.HTTP_403_FORBIDDEN), (self.farmer, status.HTTP_403_FORBIDDEN)):
            self.client.force_authenticate(user=caller)
            self.assertEqual(self.client.get('/api/posts/feed/moderation-queue/').status_code, expected)
            self.assertEqual(
                self.client.post(f'/api/posts/feed/{self.post.id}/moderate/', {'action': 'archive', 'reason': 'No access'}, format='json').status_code,
                expected,
            )
            self.assertEqual(self.client.get('/api/posts/comments/moderation-queue/').status_code, expected)
            self.assertEqual(
                self.client.post(f'/api/posts/comments/{self.comment.id}/remove/', {'reason': 'No access'}, format='json').status_code,
                expected,
            )

        # Author still preserves edit permission on own active post
        self.client.force_authenticate(user=self.farmer)
        res_author_edit = self.client.patch(
            f'/api/posts/feed/{self.post.id}/',
            {'title': 'Harvest Sale Updated'},
            format='json',
        )
        self.assertEqual(res_author_edit.status_code, status.HTTP_200_OK)

        # Admin moderation queue includes draft + active posts
        self.client.force_authenticate(user=self.admin)
        res_q = self.client.get('/api/posts/feed/moderation-queue/')
        self.assertEqual(res_q.status_code, status.HTTP_200_OK)
        self.assertEqual({p['id'] for p in res_q.data['results']}, {self.post.id, self.draft_post.id})

        # Admin cannot rewrite user comment via PATCH
        self.assertEqual(
            self.client.patch(f'/api/posts/comments/{self.comment.id}/', {'content': 'Edited by admin'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Archive post validates reason >= 5 chars, sets archived & unpins, logs audit, notifies farmer
        self.assertEqual(
            self.client.post(f'/api/posts/feed/{self.post.id}/moderate/', {'action': 'archive', 'reason': 'bad'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        with self.captureOnCommitCallbacks(execute=True):
            res_arch = self.client.post(
                f'/api/posts/feed/{self.post.id}/moderate/',
                {'action': 'archive', 'reason': 'Misleading pricing claim'},
                format='json',
            )
        self.assertEqual(res_arch.status_code, status.HTTP_200_OK)
        self.post.refresh_from_db()
        self.assertEqual(self.post.status, 'archived')
        self.assertFalse(self.post.is_pinned)
        self.assertTrue(AdminAuditLog.objects.filter(action='post.archive', target_id=self.post.id).exists())
        self.assertTrue(Notification.objects.filter(user=self.farmer, data__kind='farmer_post').exists())

        # Archived post is hidden from public feed
        self.client.force_authenticate(user=None)
        res_feed = self.client.get('/api/posts/feed/')
        self.assertNotIn(self.post.id, {p['id'] for p in res_feed.data['results']})

        # Admin restores post -> 200 & audit logged; audit failure rolls back cleanly
        self.client.force_authenticate(user=self.admin)
        with patch('posts.views.AdminAuditService.record', side_effect=RuntimeError('Audit DB down')):
            with self.assertRaises(RuntimeError):
                self.client.post(
                    f'/api/posts/feed/{self.post.id}/moderate/',
                    {'action': 'restore', 'reason': 'Should roll back'},
                    format='json',
                )
        self.post.refresh_from_db()
        self.assertEqual(self.post.status, 'archived')

        res_rest = self.client.post(
            f'/api/posts/feed/{self.post.id}/moderate/',
            {'action': 'restore', 'reason': 'Verified pricing updated'},
            format='json',
        )
        self.assertEqual(res_rest.status_code, status.HTTP_200_OK)
        self.post.refresh_from_db()
        self.assertEqual(self.post.status, 'active')
        self.assertTrue(AdminAuditLog.objects.filter(action='post.restore', target_id=self.post.id).exists())

        # Admin comment queue & audited removal (deletes reply cleanly too)
        res_cq = self.client.get('/api/posts/comments/moderation-queue/?search=wholesale')
        self.assertEqual(res_cq.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cq.data['count'], 1)
        res_crm = self.client.post(
            f'/api/posts/comments/{self.reply.id}/remove/',
            {'reason': 'Off-platform solicitation violation'},
            format='json',
        )
        self.assertEqual(res_crm.status_code, status.HTTP_200_OK)
        self.assertFalse(Comment.objects.filter(pk=self.reply.id).exists())
        self.assertTrue(AdminAuditLog.objects.filter(action='comment.delete', target_id=self.reply.id).exists())


class FollowedFarmFeedAndAlertsTests(TestCase):
    """P7-RET-01 tests: following_only feed filter & opt-in/opt-out followed farmer post alerts."""

    def setUp(self):
        from accounts.models import FarmerProfile, SavedFarmer

        self.client = APIClient()
        self.farmer1 = User.objects.create_user(
            username='ret_farmer1', email='ret_f1@test.com', password='Password123!', user_type='farmer'
        )
        self.farmer2 = User.objects.create_user(
            username='ret_farmer2', email='ret_f2@test.com', password='Password123!', user_type='farmer'
        )
        self.buyer = User.objects.create_user(
            username='ret_buyer', email='ret_b@test.com', password='Password123!', user_type='buyer'
        )
        self.fp1, _ = FarmerProfile.objects.get_or_create(
            user=self.farmer1, defaults={'farm_name': 'Green Valley Farm', 'farm_size': 4, 'location': 'Pune'}
        )
        self.fp2, _ = FarmerProfile.objects.get_or_create(
            user=self.farmer2, defaults={'farm_name': 'River Bend Farm', 'farm_size': 5, 'location': 'Satara'}
        )
        SavedFarmer.objects.create(buyer=self.buyer, farmer_profile=self.fp1, receive_updates=True)

    def test_following_only_feed_filter_and_opt_out_updates(self):
        from notifications.models import Notification

        Post.objects.create(farmer=self.farmer2, title='River Update', description='Non-followed post', status='active', visibility='public')

        self.client.force_authenticate(user=self.farmer1)
        with self.captureOnCommitCallbacks(execute=True):
            create_res = self.client.post(
                '/api/posts/feed/',
                {'title': 'Green Valley Harvest', 'description': 'Fresh spinach picked today'},
                format='json',
            )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            Notification.objects.filter(user=self.buyer, title__icontains='Green Valley').count(),
            1,
        )

        # following_only=true returns only farmer1 posts for buyer
        self.client.force_authenticate(user=self.buyer)
        feed_res = self.client.get('/api/posts/feed/?following_only=true')
        self.assertEqual(feed_res.status_code, status.HTTP_200_OK)
        rows = feed_res.data.get('results', feed_res.data)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['title'], 'Green Valley Harvest')

        # Opt out of updates for fp1 -> next post does NOT notify buyer
        toggle_res = self.client.patch(
            f'/api/accounts/farmers/{self.fp1.id}/follow-updates/',
            {'receive_updates': False},
            format='json',
        )
        self.assertEqual(toggle_res.status_code, status.HTTP_200_OK)
        self.assertFalse(toggle_res.data['receive_updates'])

        self.client.force_authenticate(user=self.farmer1)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(
                '/api/posts/feed/',
                {'title': 'Second Post Muted', 'description': 'Should not notify opted-out buyer'},
                format='json',
            )
        self.assertEqual(
            Notification.objects.filter(user=self.buyer, title__icontains='Green Valley').count(),
            1,
        )
