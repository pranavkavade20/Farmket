from rest_framework import serializers
from accounts.permissions import is_admin_user
from .models import (
    Cart, CartItem, Order, OrderItem, OrderStatusHistory,
    PaymentTransaction, Refund, Invoice,
    FarmerPayoutBatch, FarmerSettlementEntry,
    DeliverySlot, OrderItemShipmentEvent,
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

class OrderItemShipmentEventSerializer(serializers.ModelSerializer):
    updated_by_name = serializers.SerializerMethodField()

    class Meta:
        model = OrderItemShipmentEvent
        fields = [
            'id', 'event_type', 'status_snapshot',
            'courier_name', 'tracking_number', 'tracking_url',
            'note', 'updated_by', 'updated_by_name', 'created_at',
        ]
        read_only_fields = fields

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
    shipment_events = OrderItemShipmentEventSerializer(many=True, read_only=True)
    crop_growth_details = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            'id', 'order', 'product', 'product_name', 'product_details',
            'farmer', 'quantity', 'price', 'price_at_purchase', 'status',
            'subtotal', 'is_prebooking', 'crop_growth', 'crop_growth_details',
            'cod_collected', 'cod_collected_at', 'cod_collected_by',
            'courier_name', 'tracking_number', 'tracking_url',
            'shipment_notes', 'estimated_delivery_at', 'dispatched_at', 'delivered_at',
            'status_history', 'shipment_events',
        ]
        read_only_fields = [
            'order', 'price', 'status', 'cod_collected', 'cod_collected_at', 'cod_collected_by',
            'dispatched_at', 'delivered_at',
        ]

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
    delivery_slot_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    delivery_slot_summary = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id', 'buyer', 'buyer_details', 'order_number', 'status',
            'payment_method', 'payment_status', 'paid_at', 'cod_collected_at',
            'cod_collected_by', 'refunded_amount',
            'invoice_number', 'total_amount', 'delivery_address',
            'delivery_slot', 'delivery_slot_id', 'delivery_slot_summary',
            'delivery_slot_date', 'delivery_slot_window_code', 'delivery_slot_label',
            'delivery_slot_start_time', 'delivery_slot_end_time', 'delivery_slot_released',
            'notes', 'created_at', 'updated_at', 'items', 'transactions', 'refunds',
        ]
        read_only_fields = [
            'buyer', 'order_number', 'total_amount', 'payment_status',
            'paid_at', 'cod_collected_at', 'cod_collected_by', 'refunded_amount',
            'delivery_slot', 'delivery_slot_date', 'delivery_slot_window_code',
            'delivery_slot_label', 'delivery_slot_start_time', 'delivery_slot_end_time',
            'delivery_slot_released', 'created_at', 'updated_at', 'status',
        ]

    def get_delivery_slot_summary(self, obj):
        if not obj.delivery_slot_date or not obj.delivery_slot_start_time or not obj.delivery_slot_end_time:
            return None
        return {
            'slot_id': obj.delivery_slot_id,
            'slot_date': str(obj.delivery_slot_date),
            'window_code': obj.delivery_slot_window_code or 'custom',
            'label': obj.delivery_slot_label or '',
            'start_time': obj.delivery_slot_start_time.strftime('%H:%M'),
            'end_time': obj.delivery_slot_end_time.strftime('%H:%M'),
            'timezone': 'Asia/Kolkata',
            'released': bool(obj.delivery_slot_released),
        }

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
                r for r in obj.refunds.all()
                if r.order_item_id and r.order_item and r.order_item.farmer_id == request.user.id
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


class FarmerSettlementEntrySerializer(serializers.ModelSerializer):
    order_number = serializers.ReadOnlyField(source='order.order_number')
    product_name = serializers.SerializerMethodField()
    farmer_name = serializers.SerializerMethodField()
    farmer_username = serializers.ReadOnlyField(source='farmer.username')
    batch_number = serializers.ReadOnlyField(source='payout_batch.batch_number')

    class Meta:
        model = FarmerSettlementEntry
        fields = [
            'id', 'farmer', 'farmer_name', 'farmer_username',
            'order', 'order_number', 'order_item', 'product_name', 'refund',
            'entry_type', 'payment_channel', 'settlement_mode',
            'gross_amount', 'commission_rate', 'commission_amount', 'net_amount',
            'status', 'payout_batch', 'batch_number',
            'metadata', 'created_at',
        ]
        read_only_fields = fields

    def get_product_name(self, obj):
        if obj.metadata and obj.metadata.get('product_name'):
            return obj.metadata['product_name']
        if obj.order_item_id and obj.order_item and obj.order_item.product_id:
            return obj.order_item.product.name
        return ''

    def get_farmer_name(self, obj):
        farmer = obj.farmer
        if not farmer:
            return ''
        return f"{farmer.first_name} {farmer.last_name}".strip() or farmer.username


class FarmerPayoutBatchSerializer(serializers.ModelSerializer):
    farmer_name = serializers.SerializerMethodField()
    farmer_username = serializers.ReadOnlyField(source='farmer.username')
    farmer_email = serializers.ReadOnlyField(source='farmer.email')
    created_by_name = serializers.SerializerMethodField()
    approved_by_name = serializers.SerializerMethodField()
    paid_by_name = serializers.SerializerMethodField()
    entry_count = serializers.SerializerMethodField()

    class Meta:
        model = FarmerPayoutBatch
        fields = [
            'id', 'batch_number', 'farmer', 'farmer_name', 'farmer_username', 'farmer_email',
            'status', 'payout_method',
            'gross_total', 'commission_total', 'refund_debit_total', 'net_payout_amount',
            'external_reference', 'notes', 'failure_reason',
            'created_by', 'created_by_name', 'approved_by', 'approved_by_name',
            'paid_by', 'paid_by_name', 'entry_count',
            'approved_at', 'paid_at', 'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def _user_label(self, user):
        if not user:
            return None
        return f"{user.first_name} {user.last_name}".strip() or user.username

    def get_farmer_name(self, obj):
        return self._user_label(obj.farmer) or ''

    def get_created_by_name(self, obj):
        return self._user_label(obj.created_by)

    def get_approved_by_name(self, obj):
        return self._user_label(obj.approved_by)

    def get_paid_by_name(self, obj):
        return self._user_label(obj.paid_by)

    def get_entry_count(self, obj):
        annotated = getattr(obj, 'entries_count', None)
        if annotated is not None:
            return annotated
        return obj.entries.count()


class DeliverySlotSerializer(serializers.ModelSerializer):
    remaining_capacity = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()
    is_available = serializers.SerializerMethodField()
    cutoff_at = serializers.SerializerMethodField()
    timezone = serializers.SerializerMethodField()

    class Meta:
        model = DeliverySlot
        fields = [
            'id', 'slot_date', 'window_code', 'label',
            'start_time', 'end_time', 'capacity', 'reserved_count',
            'remaining_capacity', 'cutoff_hours', 'cutoff_at',
            'is_active', 'is_expired', 'is_available', 'timezone',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'reserved_count', 'remaining_capacity', 'cutoff_at',
            'is_expired', 'is_available', 'timezone', 'created_at', 'updated_at',
        ]

    def get_remaining_capacity(self, obj):
        return max(0, int(obj.capacity) - int(obj.reserved_count))

    def get_is_expired(self, obj):
        from services.delivery_slot_service import is_slot_expired
        return is_slot_expired(obj)

    def get_is_available(self, obj):
        from services.delivery_slot_service import is_slot_expired
        return bool(obj.is_active) and not is_slot_expired(obj) and obj.reserved_count < obj.capacity

    def get_cutoff_at(self, obj):
        from services.delivery_slot_service import get_slot_cutoff_datetime_ist
        return get_slot_cutoff_datetime_ist(obj).isoformat()

    def get_timezone(self, obj):
        return 'Asia/Kolkata'
