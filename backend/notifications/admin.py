from django.contrib import admin
from .models import Notification, NotificationDelivery, PushDeviceToken


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ['user', 'notification_type', 'title', 'is_read', 'created_at']
    list_filter = ['notification_type', 'is_read', 'created_at']
    search_fields = ['user__username', 'title', 'message', 'dedupe_key']
    autocomplete_fields = ['user']
    readonly_fields = ['created_at']
    date_hierarchy = 'created_at'


@admin.register(PushDeviceToken)
class PushDeviceTokenAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'platform', 'is_active', 'last_registered_at', 'last_used_at']
    list_filter = ['platform', 'is_active', 'last_registered_at']
    search_fields = ['user__username', 'user__email', 'token', 'device_id']
    autocomplete_fields = ['user']
    readonly_fields = ['created_at', 'last_registered_at', 'last_used_at']


@admin.register(NotificationDelivery)
class NotificationDeliveryAdmin(admin.ModelAdmin):
    list_display = ['id', 'notification', 'device_token', 'status', 'attempt_count', 'submitted_at', 'receipt_checked_at']
    list_filter = ['status', 'created_at']
    search_fields = ['expo_ticket_id', 'last_error_code', 'notification__title']
    readonly_fields = ['created_at', 'updated_at', 'submitted_at', 'receipt_checked_at']
