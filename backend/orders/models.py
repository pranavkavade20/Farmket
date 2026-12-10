from decimal import Decimal
from django.db import models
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
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['buyer']),
            models.Index(fields=['status']),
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
    
    class Meta:
        indexes = [
            models.Index(fields=['order']),
            models.Index(fields=['farmer']),
            models.Index(fields=['status']),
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
