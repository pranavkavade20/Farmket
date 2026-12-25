# In orders/admin.py

from django.contrib import admin
from django.utils.html import format_html
from .models import (
    Order, OrderItem, Cart, CartItem,
    PaymentTransaction, Refund, PaymentWebhookEvent, Invoice,
    FarmerPayoutBatch, FarmerSettlementEntry,
    DeliverySlot, OrderItemShipmentEvent,
)

class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0
    autocomplete_fields = ['product', 'crop_growth']

class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    # Use 'get_subtotal' instead of 'subtotal' to avoid conflict
    readonly_fields = ['product', 'farmer', 'quantity', 'price', 'get_subtotal']
    fields = ['product', 'farmer', 'quantity', 'price', 'get_subtotal', 'status']
    can_delete = False
    
    # Safe getter for the admin display
    def get_subtotal(self, obj):
        return obj.subtotal
    get_subtotal.short_description = 'Subtotal'

@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ['order_number', 'buyer', 'colored_status', 'payment_method', 'payment_status', 'total_amount', 'refunded_amount', 'created_at']
    list_filter = ['status', 'payment_method', 'payment_status', 'created_at']
    search_fields = ['order_number', 'buyer__username', 'buyer__email', 'delivery_address']
    inlines = [OrderItemInline]
    date_hierarchy = 'created_at'
    readonly_fields = ['order_number', 'created_at', 'updated_at', 'paid_at']
    autocomplete_fields = ['buyer']
    
    def colored_status(self, obj):
        colors = {
            'pending': 'orange',
            'processing': 'blue',
            'shipped': 'purple',
            'delivered': 'green',
            'cancelled': 'red',
        }
        return format_html(
            '<span style="color: {}; font-weight: bold;">{}</span>',
            colors.get(obj.status, 'black'),
            obj.get_status_display()
        )
    colored_status.short_description = 'Status'

@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ['id', 'order_link', 'product', 'farmer', 'item_status', 'quantity', 'price']
    
    # FIXED: referencing order__created_at instead of created_at
    list_filter = ['status', 'farmer', 'order__created_at'] 
    
    search_fields = ['order__order_number', 'product__name', 'farmer__username']
    autocomplete_fields = ['order', 'product', 'farmer']
    
    def order_link(self, obj):
        return obj.order.order_number
    order_link.short_description = 'Order #'

    def item_status(self, obj):
        colors = {
            'pending': 'orange',
            'confirmed': 'blue',
            'shipped': 'purple',
            'delivered': 'green',
            'cancelled': 'red',
        }
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 6px; border-radius: 3px;">{}</span>',
            colors.get(obj.status, 'gray'),
            obj.get_status_display()
        )
    item_status.short_description = 'Item Status'

@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ['id', 'buyer', 'item_count', 'total_price', 'created_at']
    search_fields = ['buyer__username']
    autocomplete_fields = ['buyer']
    inlines = [CartItemInline]
    
    def item_count(self, obj):
        return obj.items.count()
    item_count.short_description = 'Items'

@admin.register(CartItem)
class CartItemAdmin(admin.ModelAdmin):
    list_display = ['cart', 'product', 'quantity', 'is_prebooking', 'added_at']
    list_filter = ['is_prebooking', 'added_at']
    search_fields = ['cart__buyer__username', 'product__name']
    autocomplete_fields = ['cart', 'product', 'crop_growth']


@admin.register(PaymentTransaction)
class PaymentTransactionAdmin(admin.ModelAdmin):
    list_display = ['id', 'order', 'buyer', 'provider', 'payment_method', 'amount', 'status', 'provider_order_id', 'created_at']
    list_filter = ['provider', 'payment_method', 'status', 'created_at']
    search_fields = ['order__order_number', 'provider_order_id', 'provider_payment_id', 'buyer__username']
    readonly_fields = ['created_at', 'updated_at', 'idempotency_key']


@admin.register(Refund)
class RefundAdmin(admin.ModelAdmin):
    list_display = ['id', 'order', 'order_item', 'amount', 'status', 'provider_refund_id', 'created_at']
    list_filter = ['status', 'created_at']
    search_fields = ['order__order_number', 'provider_refund_id', 'idempotency_key']
    readonly_fields = ['created_at', 'updated_at', 'idempotency_key']


@admin.register(PaymentWebhookEvent)
class PaymentWebhookEventAdmin(admin.ModelAdmin):
    list_display = ['event_id', 'provider', 'event_type', 'signature_valid', 'processed', 'received_at']
    list_filter = ['provider', 'signature_valid', 'processed', 'received_at']
    search_fields = ['event_id', 'event_type', 'payload_hash']
    readonly_fields = ['received_at']


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ['invoice_number', 'order', 'buyer', 'total_amount', 'payment_method_snapshot', 'payment_status_snapshot', 'issued_at']
    list_filter = ['payment_method_snapshot', 'payment_status_snapshot', 'issued_at']
    search_fields = ['invoice_number', 'order__order_number', 'buyer__username']
    readonly_fields = ['invoice_number', 'issued_at']


@admin.register(FarmerPayoutBatch)
class FarmerPayoutBatchAdmin(admin.ModelAdmin):
    list_display = ['batch_number', 'farmer', 'status', 'payout_method', 'net_payout_amount', 'external_reference', 'created_at', 'paid_at']
    list_filter = ['status', 'payout_method', 'created_at']
    search_fields = ['batch_number', 'farmer__username', 'farmer__email', 'external_reference']
    readonly_fields = ['batch_number', 'gross_total', 'commission_total', 'refund_debit_total', 'net_payout_amount', 'created_at', 'updated_at', 'approved_at', 'paid_at']

    def has_delete_permission(self, request, obj=None):
        if obj and obj.status == 'paid':
            return False
        return super().has_delete_permission(request, obj)


@admin.register(FarmerSettlementEntry)
class FarmerSettlementEntryAdmin(admin.ModelAdmin):
    list_display = ['id', 'farmer', 'order', 'order_item', 'entry_type', 'payment_channel', 'settlement_mode', 'gross_amount', 'commission_rate', 'net_amount', 'status', 'payout_batch', 'created_at']
    list_filter = ['entry_type', 'payment_channel', 'settlement_mode', 'status', 'created_at']
    search_fields = ['order__order_number', 'farmer__username', 'idempotency_key']
    readonly_fields = [f.name for f in FarmerSettlementEntry._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(DeliverySlot)
class DeliverySlotAdmin(admin.ModelAdmin):
    list_display = ['slot_date', 'window_code', 'label', 'start_time', 'end_time', 'reserved_count', 'capacity', 'cutoff_hours', 'is_active']
    list_filter = ['is_active', 'window_code', 'slot_date']
    search_fields = ['label']
    readonly_fields = ['reserved_count', 'created_at', 'updated_at']


@admin.register(OrderItemShipmentEvent)
class OrderItemShipmentEventAdmin(admin.ModelAdmin):
    list_display = ['id', 'order_item', 'event_type', 'status_snapshot', 'courier_name', 'tracking_number', 'updated_by', 'created_at']
    list_filter = ['event_type', 'status_snapshot', 'created_at']
    search_fields = ['order_item__order__order_number', 'tracking_number', 'courier_name']
    readonly_fields = [f.name for f in OrderItemShipmentEvent._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False