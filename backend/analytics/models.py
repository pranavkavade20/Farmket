from django.db import models
from django.db.models import Q

class AnalyticsSnapshot(models.Model):
    date = models.DateField(unique=True)
    
    # Executive
    total_farmers = models.IntegerField(default=0)
    total_buyers = models.IntegerField(default=0)
    active_users = models.IntegerField(default=0)
    total_products = models.IntegerField(default=0)
    total_orders = models.IntegerField(default=0)
    total_revenue = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    
    # Snapshot calculated at
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date']

    def __str__(self):
        return f"Snapshot for {self.date}"

class BusinessInsight(models.Model):
    INSIGHT_TYPES = (
        ('demand', 'Demand'),
        ('supply', 'Supply'),
        ('revenue', 'Revenue'),
        ('user', 'User Growth'),
        ('operations', 'Operations'),
    )
    insight_type = models.CharField(max_length=20, choices=INSIGHT_TYPES)
    title = models.CharField(max_length=160, blank=True, default='')
    message = models.TextField()
    is_actionable = models.BooleanField(default=False)
    insight_key = models.CharField(max_length=100, null=True, blank=True)
    snapshot_date = models.DateField(null=True, blank=True, db_index=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-snapshot_date', '-created_at', '-id']
        constraints = [
            models.UniqueConstraint(
                fields=['snapshot_date', 'insight_key'],
                condition=Q(snapshot_date__isnull=False, insight_key__isnull=False),
                name='uniq_business_insight_date_key',
            ),
        ]

    def __str__(self):
        return f"{self.insight_type.capitalize()} Insight - {self.snapshot_date or self.created_at.date()}"
