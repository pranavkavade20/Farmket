from datetime import timedelta
from zoneinfo import ZoneInfo

from django.core.validators import MaxValueValidator
from django.db import models
from django.utils import timezone
from accounts.models import User
from products.models import Product

IST_TZ = ZoneInfo('Asia/Kolkata')

class CropStage(models.TextChoices):
    PLANTED = "PLANTED", "Planted"
    GROWING = "GROWING", "Growing"
    NEAR_HARVEST = "NEAR_HARVEST", "Near Harvest"
    HARVESTED = "HARVESTED", "Harvested"

class CropGrowth(models.Model):

    farmer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='crop_growths')
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name='crop_growths')
    sowing_date = models.DateField()
    expected_harvest_date = models.DateField()
    actual_harvest_date = models.DateField(null=True, blank=True)
    expected_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    available_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    stage = models.CharField(max_length=20, choices=CropStage.choices, default=CropStage.PLANTED)
    organic = models.BooleanField(default=False)
    prebook_cutoff_days = models.PositiveSmallIntegerField(
        default=0,
        validators=[MaxValueValidator(60)],
        help_text='Days before expected_harvest_date when pre-booking automatically closes (0 = open until harvested).',
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-expected_harvest_date']
        indexes = [
            models.Index(fields=['farmer', 'stage'], name='crop_farmer_stage_idx'),
            models.Index(fields=['stage', 'expected_harvest_date'], name='crop_stage_harvest_idx'),
            models.Index(fields=['product', 'stage'], name='crop_product_stage_idx'),
        ]

    def __str__(self):
        return f"{self.product.name if self.product else 'Unknown Crop'} - {self.farmer.username}"

    @property
    def progress_percentage(self):
        mapping = {
            'PLANTED': 25,
            'GROWING': 50,
            'NEAR_HARVEST': 75,
            'HARVESTED': 100,
        }
        return mapping.get(self.stage, 0)

    @property
    def prebook_closes_on(self):
        if not self.expected_harvest_date:
            return None
        cutoff = int(self.prebook_cutoff_days or 0)
        if cutoff <= 0:
            return self.expected_harvest_date
        return self.expected_harvest_date - timedelta(days=cutoff)

    def is_within_prebook_cutoff(self, reference_date=None) -> bool:
        if self.stage == CropStage.HARVESTED:
            return True
        cutoff = int(self.prebook_cutoff_days or 0)
        if cutoff <= 0 or not self.expected_harvest_date:
            return False
        today = reference_date or timezone.localdate(timezone=IST_TZ)
        closes_on = self.prebook_closes_on
        return bool(closes_on and today >= closes_on)

    @property
    def days_until_harvest(self):
        if not self.expected_harvest_date:
            return None
        today = timezone.localdate(timezone=IST_TZ)
        return (self.expected_harvest_date - today).days

    @property
    def schedule_status(self) -> str:
        if self.stage == CropStage.HARVESTED:
            return 'completed'
        days = self.days_until_harvest
        if days is None:
            return 'on_track'
        if days < 0:
            return 'overdue'
        if days <= 7:
            return 'due_soon'
        return 'on_track'

class CropStageHistory(models.Model):
    crop_growth = models.ForeignKey(CropGrowth, on_delete=models.CASCADE, related_name='stage_history')
    previous_stage = models.CharField(max_length=20, choices=CropStage.choices, null=True, blank=True)
    current_stage = models.CharField(max_length=20, choices=CropStage.choices)
    updated_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    remarks = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']
        verbose_name_plural = 'Crop Stage Histories'

class CropReservation(models.Model):
    STATUS_CHOICES = (
        ('PENDING', 'Pending'),
        ('CONFIRMED', 'Confirmed'),
        ('CANCELLED', 'Cancelled'),
        ('COMPLETED', 'Completed'),
    )

    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='crop_reservations')
    crop_growth = models.ForeignKey(CropGrowth, on_delete=models.CASCADE, related_name='reservations')
    quantity_reserved = models.DecimalField(max_digits=10, decimal_places=2)
    reservation_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    reserved_at = models.DateTimeField(auto_now_add=True)
    expected_delivery_date = models.DateField(null=True, blank=True)
    order = models.ForeignKey('orders.Order', on_delete=models.SET_NULL, null=True, blank=True, related_name='crop_reservations')

    class Meta:
        ordering = ['-reserved_at']

class CropFollower(models.Model):
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='followed_crops')
    crop_growth = models.ForeignKey(CropGrowth, on_delete=models.CASCADE, related_name='followers')
    followed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('buyer', 'crop_growth')

class Waitlist(models.Model):
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='waitlisted_crops')
    crop_growth = models.ForeignKey(CropGrowth, on_delete=models.CASCADE, related_name='waitlist_entries')
    quantity = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)
    notified = models.BooleanField(default=False)
    notified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['created_at']
        unique_together = ('buyer', 'crop_growth')
        indexes = [
            models.Index(fields=['crop_growth', 'notified', 'created_at']),
        ]

    def __str__(self):
        return f"{self.buyer.username} waiting for {self.crop_growth}"
