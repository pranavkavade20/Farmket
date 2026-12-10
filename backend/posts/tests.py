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
