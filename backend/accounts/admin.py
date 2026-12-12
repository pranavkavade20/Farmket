from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import AdminAuditLog, BuyerProfile, FarmerProfile, PasswordHistory, SavedFarmer, SecurityToken, User

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['username', 'email', 'first_name', 'last_name', 'gender', 'user_type', 'is_verified', 'token_version', 'is_staff', 'created_at']
    list_filter = ['user_type', 'gender', 'is_verified', 'is_staff', 'is_superuser']
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Custom Fields', {'fields': ('user_type', 'gender', 'phone_number', 'address', 'profile_picture', 'is_verified', 'token_version', 'deleted_at')}),
    )
    readonly_fields = ['deleted_at']
    search_fields = ['username', 'email', 'phone_number', 'first_name', 'last_name']
    date_hierarchy = 'created_at'

@admin.register(FarmerProfile)
class FarmerProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'farm_name', 'location', 'verification_status', 'organic_certified', 'rating', 'total_sales']
    list_filter = ['verification_status', 'organic_certified']
    search_fields = ['farm_name', 'location', 'user__username', 'user__email']
    readonly_fields = [
        'rating',
        'total_sales',
        'verification_status',
        'verification_notes',
        'verified_at',
        'verified_by',
    ]
    autocomplete_fields = ['user']

@admin.register(BuyerProfile)
class BuyerProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'company_name', 'delivery_address']
    search_fields = ['company_name', 'user__username', 'user__email']
    autocomplete_fields = ['user']

@admin.register(SecurityToken)
class SecurityTokenAdmin(admin.ModelAdmin):
    list_display = ['user', 'token_type', 'created_at', 'expires_at', 'used_at', 'is_expired']
    list_filter = ['token_type', 'used_at']
    search_fields = ['user__email', 'token_hash']
    readonly_fields = ['token_hash', 'created_at', 'expires_at', 'used_at', 'ip_address', 'user_agent']

@admin.register(PasswordHistory)
class PasswordHistoryAdmin(admin.ModelAdmin):
    list_display = ['user', 'created_at']
    search_fields = ['user__email']
    readonly_fields = ['password_hash', 'created_at']


@admin.register(AdminAuditLog)
class AdminAuditLogAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'actor_email', 'action', 'target_type', 'target_id', 'target_label', 'ip_address']
    list_filter = ['action', 'target_type', 'created_at']
    search_fields = ['actor_email', 'actor_username', 'target_label', 'reason', 'action']
    readonly_fields = [
        'actor',
        'actor_email',
        'actor_username',
        'action',
        'target_type',
        'target_id',
        'target_label',
        'reason',
        'metadata',
        'ip_address',
        'created_at',
    ]
    date_hierarchy = 'created_at'

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_actions(self, request):
        actions = super().get_actions(request)
        actions.pop('delete_selected', None)
        return actions


@admin.register(SavedFarmer)
class SavedFarmerAdmin(admin.ModelAdmin):
    list_display = ['buyer', 'farmer_profile', 'created_at']
    search_fields = ['buyer__username', 'buyer__email', 'farmer_profile__farm_name']
    autocomplete_fields = ['buyer', 'farmer_profile']
    readonly_fields = ['created_at']
