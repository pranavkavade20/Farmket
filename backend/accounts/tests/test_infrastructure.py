import logging
from unittest.mock import patch

from django.core.exceptions import ImproperlyConfigured
from django.test import TestCase, override_settings

from farmket.logging_filters import TokenRedactingFilter, redact_sensitive_tokens
from farmket.observability import init_sentry, scrub_sentry_event
from farmket.storage_backends import get_private_media_s3_options


class InfrastructureHealthAndSecurityTests(TestCase):
    def test_liveness_endpoint_returns_200(self):
        res = self.client.get('/api/health/live/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['status'], 'ok')

    @override_settings(HEALTHCHECK_REQUIRE_REDIS=False)
    def test_readiness_endpoint_returns_200_with_mocked_redis(self):
        with patch('redis.Redis') as mock_redis_cls:
            mock_redis_cls.return_value.ping.return_value = True
            res = self.client.get('/api/health/')
        self.assertEqual(res.status_code, 200)
        payload = res.json()
        self.assertEqual(payload['status'], 'ok')
        self.assertEqual(payload['checks']['database'], 'ok')
        self.assertEqual(payload['checks']['redis'], 'ok')

    @override_settings(HEALTHCHECK_REQUIRE_REDIS=True)
    def test_readiness_returns_503_when_redis_unavailable_without_leaking_internals(self):
        with patch('redis.Redis') as mock_redis_cls:
            mock_redis_cls.return_value.ping.side_effect = ConnectionError('secret_redis_host:6379 refused')
            res = self.client.get('/api/health/ready/')
        self.assertEqual(res.status_code, 503)
        payload = res.json()
        self.assertEqual(payload['status'], 'degraded')
        self.assertEqual(payload['checks']['redis'], 'unavailable')
        self.assertNotIn('secret_redis_host', res.content.decode('utf-8'))

    def test_log_token_redaction_strips_query_and_bearer_tokens(self):
        raw = 'GET /api/chat/messages/12/attachment/?token=abc.def.ghi Bearer eyJabc.def.xyz'
        scrubbed = redact_sensitive_tokens(raw)
        self.assertNotIn('abc.def.ghi', scrubbed)
        self.assertNotIn('eyJabc.def.xyz', scrubbed)
        self.assertIn('?token=[REDACTED]', scrubbed)
        self.assertIn('Bearer [REDACTED]', scrubbed)

        record = logging.LogRecord(
            name='farmket.test',
            level=logging.INFO,
            pathname=__file__,
            lineno=1,
            msg='WS upgrade /ws/notifications/?token=%s',
            args=('supersecrettoken123',),
            exc_info=None,
        )
        self.assertTrue(TokenRedactingFilter().filter(record))
        self.assertNotIn('supersecrettoken123', record.getMessage())

    def test_sentry_event_scrubber_strips_secrets_and_pii(self):
        event = {
            'request': {
                'url': 'https://api.farmket.test/ws/notifications/?token=jwt123',
                'query_string': 'token=jwt123&room=1',
                'headers': {
                    'Authorization': 'Bearer secret-jwt',
                    'Cookie': 'sessionid=secret',
                    'X-Forwarded-For': '203.0.113.5',
                    'Content-Type': 'application/json',
                },
                'data': {
                    'password': 'Password123!',
                    'email_note': 'keep',
                },
            },
            'user': {
                'id': 5,
                'email': 'private@example.com',
                'ip_address': '203.0.113.5',
            },
        }
        cleaned = scrub_sentry_event(event)
        self.assertNotIn('jwt123', cleaned['request']['url'])
        self.assertNotIn('jwt123', cleaned['request']['query_string'])
        self.assertEqual(cleaned['request']['headers']['Authorization'], '[REDACTED]')
        self.assertEqual(cleaned['request']['headers']['Cookie'], '[REDACTED]')
        self.assertEqual(cleaned['request']['headers']['X-Forwarded-For'], '[REDACTED]')
        self.assertEqual(cleaned['request']['data']['password'], '[REDACTED]')
        self.assertEqual(cleaned['user']['email'], '[REDACTED]')
        self.assertEqual(cleaned['user']['ip_address'], '[REDACTED]')

    def test_init_sentry_is_noop_without_dsn(self):
        with patch.dict('os.environ', {'SENTRY_DSN': ''}, clear=False):
            self.assertFalse(init_sentry())

    def test_private_s3_options_require_bucket_and_enforce_private_acl(self):
        with patch.dict('os.environ', {'AWS_STORAGE_BUCKET_NAME': ''}, clear=False):
            with self.assertRaises(ImproperlyConfigured):
                get_private_media_s3_options()

        with patch.dict(
            'os.environ',
            {
                'AWS_STORAGE_BUCKET_NAME': 'farmket-private-media',
                'AWS_S3_REGION_NAME': 'ap-south-1',
                'PRIVATE_MEDIA_URL_EXPIRE_SECONDS': '180',
            },
            clear=False,
        ):
            opts = get_private_media_s3_options()
        self.assertEqual(opts['bucket_name'], 'farmket-private-media')
        self.assertEqual(opts['default_acl'], 'private')
        self.assertTrue(opts['querystring_auth'])
        self.assertEqual(opts['querystring_expire'], 180)
        self.assertIsNone(opts['custom_domain'])
        self.assertEqual(opts['object_parameters'], {'CacheControl': 'private, no-store'})
