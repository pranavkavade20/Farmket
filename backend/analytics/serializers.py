from rest_framework import serializers
from .models import AnalyticsSnapshot, BusinessInsight


class UserGrowthPointSerializer(serializers.Serializer):
    """Monthly farmer and buyer registration counts for a single cohort month."""

    month = serializers.CharField()
    farmer = serializers.IntegerField(min_value=0)
    buyer = serializers.IntegerField(min_value=0)


class AdminUserAnalyticsSerializer(serializers.Serializer):
    """Response payload for GET /api/analytics/admin/users/."""

    user_growth = UserGrowthPointSerializer(many=True)
    total_farmers = serializers.IntegerField(min_value=0)
    total_buyers = serializers.IntegerField(min_value=0)
    new_farmers_month = serializers.IntegerField(min_value=0)
    new_buyers_month = serializers.IntegerField(min_value=0)
    active_users = serializers.IntegerField(min_value=0)


class BusinessInsightSerializer(serializers.ModelSerializer):
    class Meta:
        model = BusinessInsight
        fields = [
            'id',
            'insight_type',
            'title',
            'message',
            'is_actionable',
            'insight_key',
            'snapshot_date',
            'metadata',
            'created_at',
            'updated_at',
        ]
        read_only_fields = fields


class AnalyticsSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnalyticsSnapshot
        fields = [
            'id',
            'date',
            'total_farmers',
            'total_buyers',
            'active_users',
            'total_products',
            'total_orders',
            'total_revenue',
            'created_at',
        ]
        read_only_fields = fields
