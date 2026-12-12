import re
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from accounts.models import User


EXPO_PUSH_TOKEN_PATTERN = re.compile(r'^Expo(?:nent)?PushToken\[[A-Za-z0-9\-_=+]+\]$')


def normalize_dedupe_key(value: str | None) -> str | None:
    """Normalize empty or whitespace-only dedupe keys to None (SQL NULL)."""
    if value is None:
        return None
    cleaned = str(value).strip()
    return cleaned or None


def is_valid_expo_push_token(value: str | None) -> bool:
    if not value or not isinstance(value, str):
        return False
    return bool(EXPO_PUSH_TOKEN_PATTERN.match(value.strip()))


class Notification(models.Model):
    NOTIFICATION_TYPES = (
        ('harvest_reminder', 'Harvest Reminder'),
        ('buyer_alert', 'Buyer Alert'),
        ('system', 'System Notification'),
        ('chat_message', 'Chat Message'),
        ('order_update', 'Order Update'),
        ('payment_update', 'Payment Update'),
        ('refund_update', 'Refund Update'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=32, choices=NOTIFICATION_TYPES)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    data = models.JSONField(default=dict, blank=True)
    dedupe_key = models.CharField(max_length=128, null=True, blank=True, db_index=True)

    # Generic relation to link to an Order, Product, CropGrowth, Conversation, etc.
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE, null=True, blank=True)
    object_id = models.PositiveIntegerField(null=True, blank=True)
    content_object = GenericForeignKey('content_type', 'object_id')

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at'], name='notif_user_created_idx'),
            models.Index(fields=['user', 'is_read', '-created_at'], name='notif_user_read_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'dedupe_key'],
                condition=Q(dedupe_key__isnull=False),
                name='uniq_notification_user_dedupe_key',
            ),
        ]

    def clean(self):
        self.dedupe_key = normalize_dedupe_key(self.dedupe_key)

    def save(self, *args, **kwargs):
        self.dedupe_key = normalize_dedupe_key(self.dedupe_key)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Notification for {self.user.username} - {self.title}"


class PushDeviceToken(models.Model):
    PLATFORM_CHOICES = (
        ('android', 'Android'),
        ('ios', 'iOS'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='push_tokens')
    token = models.CharField(max_length=255, unique=True)
    platform = models.CharField(max_length=16, choices=PLATFORM_CHOICES)
    device_id = models.CharField(max_length=128, blank=True, default='')
    is_active = models.BooleanField(default=True, db_index=True)
    last_error = models.TextField(blank=True, default='')
    last_registered_at = models.DateTimeField(auto_now=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-last_registered_at']
        indexes = [
            models.Index(fields=['user', 'is_active'], name='push_token_user_active_idx'),
        ]

    def clean(self):
        self.token = (self.token or '').strip()
        if not is_valid_expo_push_token(self.token):
            raise ValidationError({'token': 'Invalid Expo push token format.'})

    def save(self, *args, **kwargs):
        self.token = (self.token or '').strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.user.username} ({self.platform}) [{'active' if self.is_active else 'inactive'}]"


class NotificationDelivery(models.Model):
    STATUS_PENDING = 'pending'
    STATUS_PROCESSING = 'processing'
    STATUS_SUBMITTED = 'submitted'
    STATUS_DELIVERED = 'delivered'
    STATUS_FAILED_RETRYABLE = 'failed_retryable'
    STATUS_FAILED_PERMANENT = 'failed_permanent'
    STATUS_RECEIPT_EXPIRED = 'receipt_expired'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_PROCESSING, 'Processing'),
        (STATUS_SUBMITTED, 'Submitted'),
        (STATUS_DELIVERED, 'Delivered'),
        (STATUS_FAILED_RETRYABLE, 'Failed (Retryable)'),
        (STATUS_FAILED_PERMANENT, 'Failed (Permanent)'),
        (STATUS_RECEIPT_EXPIRED, 'Receipt Expired'),
    )

    notification = models.ForeignKey(
        Notification,
        on_delete=models.CASCADE,
        related_name='deliveries',
    )
    device_token = models.ForeignKey(
        PushDeviceToken,
        on_delete=models.CASCADE,
        related_name='deliveries',
    )
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True)
    expo_ticket_id = models.CharField(max_length=128, blank=True, default='', db_index=True)
    attempt_count = models.PositiveSmallIntegerField(default=0)
    next_attempt_at = models.DateTimeField(default=timezone.now, db_index=True)
    last_error_code = models.CharField(max_length=64, blank=True, default='')
    last_error_message = models.TextField(blank=True, default='')
    submitted_at = models.DateTimeField(null=True, blank=True)
    receipt_checked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['notification', 'device_token'],
                name='uniq_delivery_notification_device',
            ),
        ]
        indexes = [
            models.Index(fields=['status', 'next_attempt_at'], name='notif_deliv_retry_idx'),
            models.Index(fields=['status', 'submitted_at'], name='notif_deliv_receipt_idx'),
        ]

    def __str__(self):
        return f"Delivery #{self.pk} notif={self.notification_id} token={self.device_token_id} ({self.status})"


class UserNotificationPreference(models.Model):
    """Per-user opt-in flags for retention alerts & engagement reminders (P7-RET-01)."""

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='notification_preferences',
    )
    followed_farm_updates = models.BooleanField(default=True)
    harvest_reminders = models.BooleanField(default=True)
    order_updates = models.BooleanField(default=True)
    cart_reminders = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_for_user(cls, user):
        pref, _ = cls.objects.get_or_create(user=user)
        return pref

    def __str__(self):
        return f"NotificationPreference({self.user.username})"
