from decimal import Decimal
import os
import subprocess
import sys
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from accounts.models import User
from chat.models import Conversation, Message
from orders.models import Order, OrderItem
from products.models import Category, Product


class PerformanceCachingAndSecurityTests(TestCase):
    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user(
            username='admin_perf',
            email='admin_perf@farmket.test',
            password='Password@123',
            user_type='admin',
            is_staff=True,
        )
        self.buyer = User.objects.create_user(
            username='buyer_perf',
            email='buyer_perf@farmket.test',
            password='Password@123',
            user_type='buyer',
        )
        self.farmers = [
            User.objects.create_user(
                username=f'farmer_perf_{i}',
                email=f'farmer_perf_{i}@farmket.test',
                password='Password@123',
                user_type='farmer',
            )
            for i in range(4)
        ]
        self.cat = Category.objects.create(name='Greens', slug='greens-perf', is_active=True)
        self.products = [
            Product.objects.create(
                farmer=self.farmers[i],
                category=self.cat,
                name=f'Item {i}',
                slug=f'item-perf-{i}',
                description='Fresh',
                price=Decimal('50.00'),
                stock_quantity=20,
                unit='kg',
                is_available=True,
            )
            for i in range(4)
        ]
        self.client = APIClient()

    def test_chat_inbox_avoids_n_plus_one_queries(self):
        # Create 4 conversations each with 2 messages
        for idx, farmer in enumerate(self.farmers):
            conv = Conversation.objects.create(is_group=False)
            conv.participants.add(self.buyer, farmer)
            Message.objects.create(conversation=conv, sender=farmer, content=f'Hello {idx}', is_read=False)
            Message.objects.create(conversation=conv, sender=self.buyer, content=f'Reply {idx}', is_read=True)

        self.client.force_authenticate(user=self.buyer)
        with CaptureQueriesContext(connection) as ctx:
            res = self.client.get('/api/chat/conversations/')
        self.assertEqual(res.status_code, 200)
        results = res.data.get('results', res.data)
        self.assertEqual(len(results), 4)
        # Constant query count independent of conversation count (no 2N per-row queries)
        self.assertLessEqual(len(ctx), 10, f'Expected <= 10 queries for 4 conversations, got {len(ctx)}')
        self.assertTrue(all(item['unread_count'] == 1 for item in results))
        self.assertTrue(all(item['last_message'] is not None for item in results))

    def test_orders_list_prefetches_items_history_and_refunds_without_n_plus_one(self):
        for i in range(4):
            order = Order.objects.create(
                buyer=self.buyer,
                payment_method='cod',
                payment_status='cod_pending',
                status='pending',
                total_amount=Decimal('100.00'),
                delivery_address='Pune, MH',
            )
            OrderItem.objects.create(
                order=order,
                product=self.products[i],
                farmer=self.farmers[i],
                quantity=2,
                price=Decimal('50.00'),
                status='pending',
            )

        self.client.force_authenticate(user=self.buyer)
        with CaptureQueriesContext(connection) as ctx:
            res = self.client.get('/api/orders/orders/?page_size=20')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data['results']), 4)
        # Constant bounded prefetch queries (never grows per order)
        self.assertLessEqual(len(ctx), 16, f'Expected <= 16 queries for 4 orders, got {len(ctx)}')

    def test_public_stats_and_category_cache_hit_invalidation_and_redis_outage_fallback(self):
        # 1) Public stats caches cleanly & falls back safely when Redis raises
        r1 = self.client.get('/api/analytics/platform-stats/')
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r1.data['total_farmers'], 4)

        with CaptureQueriesContext(connection) as ctx_cached:
            r2 = self.client.get('/api/analytics/platform-stats/')
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(len(ctx_cached), 0)

        # Verify safe_cache_* swallows Redis ConnectionError and degrades gracefully
        from farmket.cache_utils import safe_cache_delete, safe_cache_get, safe_cache_set
        with patch('farmket.cache_utils.cache.get', side_effect=ConnectionError('redis down')):
            self.assertIsNone(safe_cache_get('farmket:public_stats:v1'))
        with patch('farmket.cache_utils.cache.set', side_effect=ConnectionError('redis down')):
            self.assertFalse(safe_cache_set('farmket:public_stats:v1', {'ok': True}))
        with patch('farmket.cache_utils.cache.delete', side_effect=ConnectionError('redis down')):
            self.assertFalse(safe_cache_delete('farmket:public_stats:v1'))

        # Verify endpoint still serves DB-backed stats cleanly when cache helpers report outage
        with patch('farmket.cache_utils.safe_cache_get', return_value=None), \
             patch('farmket.cache_utils.safe_cache_set', return_value=False):
            r3 = self.client.get('/api/analytics/platform-stats/')
        self.assertEqual(r3.status_code, 200)
        self.assertEqual(r3.data['total_farmers'], 4)

        # 2) Public category list caches & invalidates on Admin mutation
        c1 = self.client.get('/api/products/categories/')
        self.assertEqual(c1.status_code, 200)
        with CaptureQueriesContext(connection) as ctx_cat_cached:
            c2 = self.client.get('/api/products/categories/')
        self.assertEqual(c2.status_code, 200)
        self.assertEqual(len(ctx_cat_cached), 0)

        self.client.force_authenticate(user=self.admin)
        create_res = self.client.post(
            '/api/products/categories/',
            {'name': 'Spices', 'slug': 'spices-perf', 'description': 'Fresh spices'},
            format='json',
        )
        self.assertEqual(create_res.status_code, 201)

        # After invalidation, anonymous/buyer request must see new category
        self.client.force_authenticate(user=None)
        c3 = self.client.get('/api/products/categories/')
        self.assertEqual(c3.status_code, 200)
        names = [row['name'] for row in c3.data.get('results', c3.data)]
        self.assertIn('Spices', names)

    def test_asgi_database_conn_max_age_zero_by_default(self):
        self.assertEqual(settings.DATABASES['default'].get('CONN_MAX_AGE'), 0)

    def test_production_secret_key_guard_rejects_weak_or_missing_secret(self):
        env_bad = os.environ.copy()
        env_bad.update({
            'DEBUG': 'False',
            'ALLOWED_HOSTS': 'farmket.example.com',
            'SECRET_KEY': 'django-insecure-too-short',
            'DJANGO_SETTINGS_MODULE': 'farmket.settings',
        })
        proc_bad = subprocess.run(
            [sys.executable, '-c', 'import django; django.setup()'],
            cwd=str(settings.BASE_DIR),
            env=env_bad,
            capture_output=True,
            text=True,
            timeout=15,
        )
        self.assertNotEqual(proc_bad.returncode, 0)
        self.assertIn('ImproperlyConfigured', proc_bad.stderr)

        env_good = os.environ.copy()
        env_good.update({
            'DEBUG': 'False',
            'ALLOWED_HOSTS': 'farmket.example.com',
            'SECRET_KEY': 'x' * 64,
            'DJANGO_SETTINGS_MODULE': 'farmket.settings',
        })
        proc_good = subprocess.run(
            [
                sys.executable,
                '-c',
                'import django; django.setup(); from django.conf import settings; '
                'assert settings.SANDBOX_PAYMENT_SECRET == ""; '
                'assert settings.SECURE_REFERRER_POLICY == "same-origin"; '
                'assert settings.DATABASES["default"]["CONN_MAX_AGE"] == 0; '
                'print("PROD_GUARD_OK")',
            ],
            cwd=str(settings.BASE_DIR),
            env=env_good,
            capture_output=True,
            text=True,
            timeout=15,
        )
        self.assertEqual(proc_good.returncode, 0, proc_good.stderr)
        self.assertIn('PROD_GUARD_OK', proc_good.stdout)
