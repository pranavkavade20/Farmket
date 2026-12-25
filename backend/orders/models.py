from decimal import Decimal
from django.db import models
from django.db.models import F, Q
from django.utils import timezone
from accounts.models import User
from products.models import Product
from django.core.validators import MinValueValidator
import uuid

class Cart(models.Model):
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cart')
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"Cart for {self.buyer.username}"
    
    @property
    def total_price(self):
        return sum(item.subtotal for item in self.items.all())

class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.IntegerField(validators=[MinValueValidator(1)])
    added_at = models.DateTimeField(auto_now_add=True)
    is_prebooking = models.BooleanField(default=False)
    crop_growth = models.ForeignKey('crops.CropGrowth', on_delete=models.SET_NULL, null=True, blank=True)
    
    class Meta:
        unique_together = ('cart', 'product')
    
    def __str__(self):
        return f"{self.quantity} x {self.product.name}"
    
    @property
    def subtotal(self):
        return self.quantity * self.product.price

class Order(models.Model):
    # This status is now a "Summary" status
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('shipped', 'Shipped'), # Partially or fully shipped
        ('delivered', 'Delivered'),
        ('cancelled', 'Cancelled'),
    )
    
    PAYMENT_CHOICES = (
        ('cod', 'Cash on Delivery'),
        ('online', 'Online Payment'),
        ('upi', 'UPI'),
    )

    PAYMENT_STATUS_CHOICES = (
        ('unpaid', 'Unpaid'),
        ('legacy_unverified', 'Legacy (Unverified)'),
        ('cod_pending', 'Cash on Delivery (Pending Collection)'),
        ('pending_payment', 'Awaiting Payment'),
        ('paid', 'Paid'),
        ('failed', 'Payment Failed'),
        ('cancelled', 'Cancelled'),
        ('partially_refunded', 'Partially Refunded'),
        ('refunded', 'Refunded'),
    )
    
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='orders')
    order_number = models.CharField(max_length=50, unique=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    payment_method = models.CharField(max_length=20, choices=PAYMENT_CHOICES)
    payment_status = models.CharField(
        max_length=24,
        choices=PAYMENT_STATUS_CHOICES,
        default='unpaid',
        db_index=True,
    )
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    refunded_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    paid_at = models.DateTimeField(null=True, blank=True)
    cod_collected_at = models.DateTimeField(null=True, blank=True)
    cod_collected_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cod_collected_orders',
    )
    delivery_address = models.TextField()
    delivery_slot = models.ForeignKey(
        'DeliverySlot',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='orders',
    )
    delivery_slot_date = models.DateField(null=True, blank=True)
    delivery_slot_window_code = models.CharField(max_length=20, blank=True, default='')
    delivery_slot_label = models.CharField(max_length=60, blank=True, default='')
    delivery_slot_start_time = models.TimeField(null=True, blank=True)
    delivery_slot_end_time = models.TimeField(null=True, blank=True)
    delivery_slot_released = models.BooleanField(default=False)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['buyer']),
            models.Index(fields=['status']),
            models.Index(fields=['buyer', '-created_at'], name='order_buyer_created_idx'),
            models.Index(fields=['status', '-created_at'], name='order_status_created_idx'),
        ]
    
    def __str__(self):
        return f"Order {self.order_number}"
    
    def save(self, *args, **kwargs):
        if not self.order_number:
            self.order_number = f"ORD-{uuid.uuid4().hex[:8].upper()}"
        super().save(*args, **kwargs)

    def update_status_based_on_items(self):
        """Auto-calculate order status based on active (non-cancelled) individual items."""
        items = self.items.all()
        if not items.exists():
            return

        statuses = [item.status for item in items]
        active_statuses = [s for s in statuses if s != 'cancelled']

        if not active_statuses:
            self.status = 'cancelled'
        elif all(s == 'delivered' for s in active_statuses):
            self.status = 'delivered'
        elif any(s in ['shipped', 'out_for_delivery'] for s in active_statuses):
            self.status = 'shipped'
        elif any(s == 'processing' for s in active_statuses):
            self.status = 'processing'
        else:
            self.status = 'pending'
        self.save()

class OrderItem(models.Model):
    # Statuses specific to the item journey (Food Delivery style)
    ITEM_STATUS_CHOICES = (
        ('pending', 'Pending'),           # Waiting for Farmer to accept
        ('processing', 'Processing'),     # Farmer Accepted / Packing
        ('shipped', 'Out for Delivery'),  # Farmer Handed over / Shipped
        ('delivered', 'Delivered'),       # Buyer Received
        ('cancelled', 'Cancelled'),       # Farmer or Buyer Cancelled
    )

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    farmer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='farmer_orders')
    quantity = models.IntegerField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, choices=ITEM_STATUS_CHOICES, default='pending')
    is_prebooking = models.BooleanField(default=False)
    crop_growth = models.ForeignKey('crops.CropGrowth', on_delete=models.SET_NULL, null=True, blank=True)
    cod_collected = models.BooleanField(default=False)
    cod_collected_at = models.DateTimeField(null=True, blank=True)
    cod_collected_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cod_collected_items',
    )
    courier_name = models.CharField(max_length=80, blank=True, default='')
    tracking_number = models.CharField(max_length=120, blank=True, default='', db_index=True)
    tracking_url = models.URLField(max_length=500, blank=True, default='')
    shipment_notes = models.TextField(blank=True, default='')
    estimated_delivery_at = models.DateTimeField(null=True, blank=True)
    dispatched_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['order']),
            models.Index(fields=['farmer']),
            models.Index(fields=['status']),
            models.Index(fields=['farmer', 'status'], name='orderitem_farmer_status_idx'),
            models.Index(fields=['order', 'status'], name='orderitem_order_status_idx'),
        ]

    def __str__(self):
        return f"{self.quantity} x {self.product.name}"
    
    @property
    def subtotal(self):
        if self.quantity is not None and self.price is not None:
            return self.quantity * self.price
        return 0

class OrderStatusHistory(models.Model):
    order_item = models.ForeignKey(OrderItem, on_delete=models.CASCADE, related_name='status_history')
    previous_status = models.CharField(max_length=20, choices=OrderItem.ITEM_STATUS_CHOICES)
    new_status = models.CharField(max_length=20, choices=OrderItem.ITEM_STATUS_CHOICES)
    updated_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-timestamp']
        
    def __str__(self):
        return f"{self.order_item} changed from {self.previous_status} to {self.new_status}"


class PaymentTransaction(models.Model):
    PROVIDER_CHOICES = (
        ('sandbox', 'Sandbox'),
        ('razorpay', 'Razorpay'),
        ('cod', 'Cash on Delivery'),
    )
    STATUS_CHOICES = (
        ('created', 'Created'),
        ('authorized', 'Authorized'),
        ('paid', 'Paid'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    )

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='transactions')
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='payment_transactions')
    provider = models.CharField(max_length=24, choices=PROVIDER_CHOICES)
    payment_method = models.CharField(max_length=20, choices=Order.PAYMENT_CHOICES)
    provider_order_id = models.CharField(max_length=120, unique=True)
    provider_payment_id = models.CharField(max_length=120, unique=True, null=True, blank=True)
    provider_signature = models.CharField(max_length=256, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=10, default='INR')
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default='created', db_index=True)
    idempotency_key = models.CharField(max_length=64, unique=True)
    failure_reason = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['order', '-created_at']),
            models.Index(fields=['provider_order_id']),
        ]

    def __str__(self):
        return f"{self.provider}:{self.provider_order_id} ({self.status})"


class Refund(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('processed', 'Processed'),
        ('failed', 'Failed'),
    )

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='refunds')
    order_item = models.OneToOneField(
        OrderItem,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='refund',
    )
    payment_transaction = models.ForeignKey(
        PaymentTransaction,
        on_delete=models.PROTECT,
        related_name='refunds',
    )
    initiated_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='initiated_refunds',
    )
    provider_refund_id = models.CharField(max_length=120, unique=True, null=True, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    reason = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', db_index=True)
    failure_reason = models.TextField(blank=True)
    idempotency_key = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['order', '-created_at']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"Refund {self.amount} for {self.order.order_number} ({self.status})"


class PaymentWebhookEvent(models.Model):
    provider = models.CharField(max_length=24)
    event_id = models.CharField(max_length=120, unique=True)
    event_type = models.CharField(max_length=80)
    signature_valid = models.BooleanField(default=False)
    processed = models.BooleanField(default=False)
    payload_hash = models.CharField(max_length=64)
    error_message = models.TextField(blank=True)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-received_at']

    def __str__(self):
        return f"{self.provider}:{self.event_type}:{self.event_id}"


class Invoice(models.Model):
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name='invoice')
    invoice_number = models.CharField(max_length=40, unique=True, blank=True)
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='invoices')
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method_snapshot = models.CharField(max_length=20)
    payment_status_snapshot = models.CharField(max_length=24)
    issued_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-issued_at']

    def save(self, *args, **kwargs):
        if not self.invoice_number:
            year = timezone.now().year
            suffix = f"{self.order_id:06d}" if self.order_id else uuid.uuid4().hex[:6].upper()
            self.invoice_number = f"INV-{year}-{suffix}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.invoice_number} ({self.order.order_number})"


class FarmerPayoutBatch(models.Model):
    STATUS_CHOICES = (
        ('draft', 'Draft'),
        ('approved', 'Approved'),
        ('paid', 'Paid'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    )
    METHOD_CHOICES = (
        ('manual_bank', 'Manual Bank Transfer'),
        ('upi_manual', 'Manual UPI'),
        ('sandbox', 'Sandbox'),
    )

    batch_number = models.CharField(max_length=40, unique=True, blank=True)
    farmer = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='payout_batches',
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft', db_index=True)
    payout_method = models.CharField(max_length=24, choices=METHOD_CHOICES, default='manual_bank')
    gross_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    commission_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    refund_debit_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    net_payout_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    external_reference = models.CharField(max_length=120, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    failure_reason = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_payout_batches',
    )
    approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_payout_batches',
    )
    paid_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='paid_payout_batches',
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['farmer', 'status', '-created_at']),
            models.Index(fields=['status', '-created_at']),
        ]

    def save(self, *args, **kwargs):
        if not self.batch_number:
            year = timezone.now().year
            self.batch_number = f"PAY-{year}-{uuid.uuid4().hex[:8].upper()}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.batch_number} - {self.farmer.username} ({self.status})"


class FarmerSettlementEntry(models.Model):
    ENTRY_TYPE_CHOICES = (
        ('sale_credit', 'Sale Credit'),
        ('refund_debit', 'Refund Debit'),
        ('manual_adjustment', 'Manual Adjustment'),
    )
    PAYMENT_CHANNEL_CHOICES = (
        ('online', 'Online Payment'),
        ('upi', 'UPI'),
        ('cod', 'Cash on Delivery'),
    )
    SETTLEMENT_MODE_CHOICES = (
        ('platform_payout', 'Platform Payout'),
        ('direct_cod', 'Direct COD Retained'),
    )
    STATUS_CHOICES = (
        ('eligible', 'Eligible for Payout'),
        ('batched', 'Included in Batch'),
        ('paid', 'Paid Out'),
        ('reversed', 'Reversed'),
        ('direct_settled', 'Direct COD Settled'),
    )

    farmer = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='settlement_entries',
    )
    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name='settlement_entries',
    )
    order_item = models.ForeignKey(
        OrderItem,
        on_delete=models.PROTECT,
        related_name='settlement_entries',
    )
    refund = models.OneToOneField(
        Refund,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='settlement_entry',
    )
    entry_type = models.CharField(max_length=24, choices=ENTRY_TYPE_CHOICES, db_index=True)
    payment_channel = models.CharField(max_length=20, choices=PAYMENT_CHANNEL_CHOICES)
    settlement_mode = models.CharField(max_length=24, choices=SETTLEMENT_MODE_CHOICES, db_index=True)
    gross_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    net_amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, db_index=True)
    payout_batch = models.ForeignKey(
        FarmerPayoutBatch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='entries',
    )
    idempotency_key = models.CharField(max_length=80, unique=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['farmer', 'status', '-created_at']),
            models.Index(fields=['payment_channel', 'status']),
            models.Index(fields=['settlement_mode', 'status']),
        ]

    def __str__(self):
        return f"{self.entry_type}:{self.order.order_number} item#{self.order_item_id} ({self.net_amount})"


class DeliverySlot(models.Model):
    WINDOW_CHOICES = (
        ('morning', 'Morning'),
        ('afternoon', 'Afternoon'),
        ('evening', 'Evening'),
        ('custom', 'Custom'),
    )

    slot_date = models.DateField(db_index=True)
    window_code = models.CharField(max_length=20, choices=WINDOW_CHOICES, default='morning')
    label = models.CharField(max_length=60, blank=True, default='')
    start_time = models.TimeField()
    end_time = models.TimeField()
    capacity = models.PositiveIntegerField(default=20)
    reserved_count = models.PositiveIntegerField(default=0)
    cutoff_hours = models.PositiveSmallIntegerField(default=2)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['slot_date', 'start_time', 'id']
        constraints = [
            models.UniqueConstraint(
                fields=['slot_date', 'start_time', 'end_time'],
                name='uniq_delivery_slot_date_window',
            ),
            models.CheckConstraint(
                condition=Q(reserved_count__lte=F('capacity')),
                name='chk_delivery_slot_reserved_lte_capacity',
            ),
            models.CheckConstraint(
                condition=Q(end_time__gt=F('start_time')),
                name='chk_delivery_slot_end_gt_start',
            ),
        ]
        indexes = [
            models.Index(fields=['is_active', 'slot_date', 'start_time']),
        ]

    def __str__(self):
        return f"{self.slot_date} {self.start_time.strftime('%H:%M')}-{self.end_time.strftime('%H:%M')} ({self.reserved_count}/{self.capacity})"


class OrderItemShipmentEvent(models.Model):
    EVENT_TYPE_CHOICES = (
        ('status_changed', 'Status Changed'),
        ('dispatch_info_updated', 'Dispatch Info Updated'),
        ('in_transit_note', 'In-Transit Note'),
        ('delivered_confirmed', 'Delivery Confirmed'),
        ('cancelled', 'Cancelled'),
    )

    order_item = models.ForeignKey(
        OrderItem,
        on_delete=models.CASCADE,
        related_name='shipment_events',
    )
    event_type = models.CharField(max_length=32, choices=EVENT_TYPE_CHOICES)
    status_snapshot = models.CharField(max_length=20, choices=OrderItem.ITEM_STATUS_CHOICES)
    courier_name = models.CharField(max_length=80, blank=True, default='')
    tracking_number = models.CharField(max_length=120, blank=True, default='')
    tracking_url = models.URLField(max_length=500, blank=True, default='')
    note = models.TextField(blank=True, default='')
    updated_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['order_item', '-created_at']),
        ]

    def __str__(self):
        return f"Item#{self.order_item_id} {self.event_type} ({self.status_snapshot})"
