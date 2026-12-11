import os
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.files.storage import FileSystemStorage


def is_s3_storage_enabled() -> bool:
    return bool(getattr(settings, 'USE_S3_STORAGE', False))


def get_private_media_storage():
    """
    Return the active storage backend for sensitive media (chat attachments, private archives).
    Preserves local FileSystemStorage unless USE_S3_STORAGE=True.
    """
    if not is_s3_storage_enabled():
        return FileSystemStorage(
            location=getattr(settings, 'MEDIA_ROOT', None),
            base_url=getattr(settings, 'MEDIA_URL', '/media/'),
        )

    bucket_name = getattr(settings, 'AWS_STORAGE_BUCKET_NAME', '').strip()
    if not bucket_name:
        raise ImproperlyConfigured(
            'AWS_STORAGE_BUCKET_NAME must be configured when USE_S3_STORAGE=True.'
        )

    from storages.backends.s3boto3 import S3Boto3Storage

    expire_seconds = int(getattr(settings, 'PRIVATE_MEDIA_URL_EXPIRE_SECONDS', 300))
    return S3Boto3Storage(
        bucket_name=bucket_name,
        region_name=getattr(settings, 'AWS_S3_REGION_NAME', '') or None,
        endpoint_url=getattr(settings, 'AWS_S3_ENDPOINT_URL', '') or None,
        default_acl='private',
        querystring_auth=True,
        querystring_expire=expire_seconds,
        custom_domain=None,
        file_overwrite=False,
        object_parameters={'CacheControl': 'private, no-store'},
    )


def get_private_media_s3_options() -> dict:
    """Build STORAGES['default']['OPTIONS'] when USE_S3_STORAGE=True."""
    bucket_name = os.getenv('AWS_STORAGE_BUCKET_NAME', '').strip()
    if not bucket_name:
        raise ImproperlyConfigured(
            'AWS_STORAGE_BUCKET_NAME must be configured when USE_S3_STORAGE=True.'
        )
    expire_seconds = int(os.getenv('PRIVATE_MEDIA_URL_EXPIRE_SECONDS', '300'))
    options = {
        'bucket_name': bucket_name,
        'default_acl': 'private',
        'querystring_auth': True,
        'querystring_expire': expire_seconds,
        'file_overwrite': False,
        'custom_domain': None,
        'object_parameters': {
            'CacheControl': 'private, no-store',
        },
    }
    region = os.getenv('AWS_S3_REGION_NAME', '').strip()
    endpoint = os.getenv('AWS_S3_ENDPOINT_URL', '').strip()
    if region:
        options['region_name'] = region
    if endpoint:
        options['endpoint_url'] = endpoint
    return options
