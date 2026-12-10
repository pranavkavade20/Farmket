# In orders/admin.py

from django.contrib import admin
from django.utils.html import format_html
from .models import (
    Order, OrderItem, Cart, CartItem,
    PaymentTransaction, Refund, PaymentWebhookEvent, Invoice,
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