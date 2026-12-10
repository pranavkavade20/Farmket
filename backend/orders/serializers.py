from rest_framework import serializers
from accounts.permissions import is_admin_user
from .models import (
    Cart, CartItem, Order, OrderItem, OrderStatusHistory,
    PaymentTransaction, Refund, Invoice,
)
from products.serializers import ProductSerializer

class CartItemSerializer(serializers.ModelSerializer):
    product_details = ProductSerializer(source='product', read_only=True)
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    
    class Meta:
        model = CartItem
        fields = [
            'id', 'cart', 'product', 'product_details', 'quantity',
            'added_at', 'subtotal', 'is_prebooking', 'crop_growth',
        ]
        read_only_fields = ['cart', 'added_at', 'is_prebooking', 'crop_growth']

class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    
    class Meta:
        model = Cart
        fields = ['id', 'buyer', 'created_at', 'items', 'total_price']
        read_only_fields = ['buyer', 'created_at']

class OrderStatusHistorySerializer(serializers.ModelSerializer):
    updated_by_name = serializers.SerializerMethodField()

    class Meta:
        model = OrderStatusHistory
        fields = ['id', 'previous_status', 'new_status', 'timestamp', 'updated_by', 'updated_by_name']

    def get_updated_by_name(self, obj):
        if obj.updated_by:
            name = f"{obj.updated_by.first_name} {obj.updated_by.last_name}".strip()
            return name or obj.updated_by.username
        return 'System'

class OrderItemSerializer(serializers.ModelSerializer):
    product_name = serializers.ReadOnlyField(source='product.name')
    price_at_purchase = serializers.DecimalField(source='price', max_digits=10, decimal_places=2, read_only=True)
    product_details = ProductSerializer(source='product', read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    crop_growth_details = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            'id', 'order', 'product', 'product_name', 'product_details',
            'farmer', 'quantity', 'price', 'price_at_purchase', 'status',
            'subtotal', 'is_prebooking', 'crop_growth', 'crop_growth_details',
            'cod_collected', 'cod_collected_at', 'cod_collected_by',
            'status_history'
        ]
        read_only_fields = ['order', 'price', 'status', 'cod_collected', 'cod_collected_at', 'cod_collected_by']

    def get_crop_growth_details(self, obj):
        if obj.is_prebooking and obj.crop_growth:
            growth = obj.crop_growth
            return {
                'id': growth.id,
                'current_stage': growth.stage,
                'stage': growth.stage,
                'expected_harvest_date': str(growth.expected_harvest_date) if growth.expected_harvest_date else None,
                'sow_date': str(growth.sowing_date) if growth.sowing_date else None,
                'sowing_date': str(growth.sowing_date) if growth.sowing_date else None,
            }
        return None

class PaymentTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentTransaction
        fields = [
            'id', 'order', 'provider', 'payment_method', 'provider_order_id',
            'provider_payment_id', 'amount', 'currency', 'status',
            'failure_reason', 'created_at', 'updated_at',
        ]
        read_only_fields = fields


class RefundSerializer(serializers.ModelSerializer):
    class Meta:
        model = Refund
        fields = [
            'id', 'order', 'order_item', 'provider_refund_id',
            'amount', 'reason', 'status', 'failure_reason',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields


class InvoiceSerializer(serializers.ModelSerializer):
    order_number = serializers.ReadOnlyField(source='order.order_number')

    class Meta:
        model = Invoice
        fields = [
            'id', 'order', 'order_number', 'invoice_number',
            'subtotal', 'tax_amount', 'total_amount',
            'payment_method_snapshot', 'payment_status_snapshot', 'issued_at',
        ]
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()
    buyer_details = serializers.SerializerMethodField()
    invoice_number = serializers.SerializerMethodField()
    transactions = serializers.SerializerMethodField()
    refunds = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id', 'buyer', 'buyer_details', 'order_number', 'status',
            'payment_method', 'payment_status', 'paid_at', 'cod_collected_at',
            'cod_collected_by', 'refunded_amount',
            'invoice_number', 'total_amount', 'delivery_address', 'notes',
            'created_at', 'updated_at', 'items', 'transactions', 'refunds',
        ]
        read_only_fields = [
            'buyer', 'order_number', 'total_amount', 'payment_status',
            'paid_at', 'cod_collected_at', 'cod_collected_by', 'refunded_amount',
            'created_at', 'updated_at', 'status',
        ]

    def _can_view_full_financials(self, obj) -> bool:
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return is_admin_user(request.user) or obj.buyer_id == request.user.id

    def get_invoice_number(self, obj):
        if not self._can_view_full_financials(obj):
            return None
        invoice = getattr(obj, 'invoice', None)
        return invoice.invoice_number if invoice else None

    def get_transactions(self, obj):
        if not self._can_view_full_financials(obj):
            return []
        return PaymentTransactionSerializer(obj.transactions.all(), many=True).data

    def get_refunds(self, obj):
        request = self.context.get('request')
        if self._can_view_full_financials(obj):
            return RefundSerializer(obj.refunds.all(), many=True).data
        if request and request.user.is_authenticated:
            farmer_refunds = [
                r for r in obj.refunds.select_related('order_item').all()
                if r.order_item and r.order_item.farmer_id == request.user.id
            ]
            return RefundSerializer(farmer_refunds, many=True).data
        return []

    def get_buyer_details(self, obj):
        buyer = obj.buyer
        if not buyer:
            return None
        profile = getattr(buyer, 'buyer_profile', None)
        full_name = f"{buyer.first_name} {buyer.last_name}".strip() or buyer.username
        return {
            'id': buyer.id,
            'username': buyer.username,
            'full_name': full_name,
            'email': buyer.email,
            'phone_number': buyer.phone_number,
            'profile_picture': buyer.profile_picture.url if buyer.profile_picture else None,
            'address': buyer.address or (profile.delivery_address if profile else ''),
            'company_name': profile.company_name if profile else None,
        }

    def get_items(self, obj):
        request = self.context.get('request')
        items = obj.items.all()
        
        if request and request.user.is_authenticated and not is_admin_user(request.user):
            if obj.buyer != request.user:
                items = [item for item in items if item.farmer == request.user]
                
        return OrderItemSerializer(items, many=True).data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        
        if request and request.user.is_authenticated and not is_admin_user(request.user):
            if instance.buyer != request.user:
                farmer_items = [item for item in instance.items.all() if item.farmer == request.user]
                
                if not farmer_items:
                    return data
                    
                farmer_total = sum(item.subtotal for item in farmer_items)
                data['total_amount'] = str(farmer_total)
                
                statuses = [item.status for item in farmer_items]
                
                if all(s == 'delivered' for s in statuses):
                    data['status'] = 'delivered'
                elif all(s == 'cancelled' for s in statuses):
                    data['status'] = 'cancelled'
                elif any(s in ['shipped', 'out_for_delivery'] for s in statuses):
                    data['status'] = 'shipped'
                elif any(s == 'processing' for s in statuses):
                    data['status'] = 'processing'
                else:
                    data['status'] = 'pending'
                    
        return data
