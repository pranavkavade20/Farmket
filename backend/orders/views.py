from decimal import Decimal
import html
from django.core.exceptions import ImproperlyConfigured, PermissionDenied
from django.db import transaction
from django.db.models import Prefetch, Q
from django.http import HttpResponse, HttpResponseRedirect
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views import View
from django.views.decorators.csrf import csrf_exempt
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from accounts.permissions import IsAdminUser, IsBuyer, is_admin_user
from crops.models import CropGrowth
from .models import (
    Cart, CartItem, Order, OrderItem, PaymentTransaction, Refund,
)
from .serializers import (
    CartSerializer, CartItemSerializer, OrderSerializer, OrderItemSerializer,
    PaymentTransactionSerializer, RefundSerializer, InvoiceSerializer,
)
from products.models import Product


class PaymentActionThrottle(UserRateThrottle):
    scope = 'payment_action'


class WebhookRateThrottle(AnonRateThrottle):
    scope = 'webhook'


class CartViewSet(viewsets.ModelViewSet):
    serializer_class = CartSerializer
    def get_permissions(self):
        from accounts.permissions import IsBuyer
        return [permissions.IsAuthenticated(), IsBuyer()]

    def get_queryset(self):
        return Cart.objects.filter(buyer=self.request.user)

    def get_object(self):
        cart, _ = Cart.objects.get_or_create(buyer=self.request.user)
        # Fix N+1 queries when serializing the cart
        cart = Cart.objects.prefetch_related(
            'items__product__images',
            'items__product__reviews',
            'items__product__category',
            'items__product__farmer'
        ).get(id=cart.id)
        return cart

    def list(self, request, *args, **kwargs):
        """Return the single cart for this user (same shape as retrieve)."""
        cart = self.get_object()
        serializer = self.get_serializer(cart)
        return Response(serializer.data)

    @transaction.atomic
    @action(detail=False, methods=['post'], url_path='add-item')
    def add_item(self, request):
        cart = self.get_object()
        product_id = request.data.get('product_id')
        try:
            quantity = int(request.data.get('quantity', 1))
        except (TypeError, ValueError):
            return Response({'error': 'Invalid quantity'}, status=status.HTTP_400_BAD_REQUEST)
        if quantity < 1:
            return Response({'error': 'Quantity must be at least 1'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            product = Product.objects.select_for_update().get(id=product_id, is_available=True)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found or unavailable'}, status=status.HTTP_404_NOT_FOUND)

        is_prebooking = bool(request.data.get('is_prebooking', False))

        if is_prebooking:
            active_growth = product.active_crop_growth
            if not active_growth:
                return Response({'error': 'Product is not available for prebooking'}, status=status.HTTP_400_BAD_REQUEST)
            growth = CropGrowth.objects.select_for_update().get(pk=active_growth.pk)
            if growth.is_within_prebook_cutoff():
                return Response(
                    {
                        'error': (
                            f"Pre-booking closed {growth.prebook_cutoff_days} day(s) before expected harvest "
                            f"({growth.prebook_closes_on})."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if growth.available_quantity < Decimal(quantity):
                return Response({'error': 'Not enough reservable quantity available'}, status=status.HTTP_400_BAD_REQUEST)

            cart_item, created = CartItem.objects.get_or_create(
                cart=cart,
                product=product,
                defaults={'quantity': quantity, 'is_prebooking': True, 'crop_growth': growth},
            )
            if not created:
                if growth.available_quantity < Decimal(cart_item.quantity + quantity):
                    return Response({'error': 'Not enough reservable quantity available'}, status=status.HTTP_400_BAD_REQUEST)
                cart_item.quantity += quantity
                cart_item.is_prebooking = True
                cart_item.crop_growth = growth
                cart_item.save()
        else:
            if product.stock_quantity < quantity:
                return Response({'error': 'Not enough stock available'}, status=status.HTTP_400_BAD_REQUEST)

            cart_item, created = CartItem.objects.get_or_create(
                cart=cart,
                product=product,
                defaults={'quantity': quantity, 'is_prebooking': False},
            )
            if not created:
                if product.stock_quantity < (cart_item.quantity + quantity):
                    return Response({'error': 'Not enough stock available'}, status=status.HTTP_400_BAD_REQUEST)
                cart_item.quantity += quantity
                cart_item.is_prebooking = False
                cart_item.save()

        serializer = CartItemSerializer(cart_item)
        return_status = status.HTTP_201_CREATED if created else status.HTTP_200_OK
        return Response(serializer.data, status=return_status)


class CartItemViewSet(viewsets.ModelViewSet):
    """Allows PATCH quantity update and DELETE removal of individual cart items."""
    serializer_class = CartItemSerializer
    def get_permissions(self):
        from accounts.permissions import IsBuyer
        return [permissions.IsAuthenticated(), IsBuyer()]

    def get_queryset(self):
        return CartItem.objects.filter(cart__buyer=self.request.user)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        quantity = request.data.get('quantity')
        if quantity is not None:
            instance = CartItem.objects.select_for_update().get(pk=self.get_object().pk)
            try:
                quantity = int(quantity)
            except (TypeError, ValueError):
                return Response({'error': 'Invalid quantity'}, status=status.HTTP_400_BAD_REQUEST)
            if quantity < 1:
                return Response({'error': 'Quantity must be at least 1'}, status=status.HTTP_400_BAD_REQUEST)
            if instance.is_prebooking and instance.crop_growth_id:
                growth = CropGrowth.objects.select_for_update().get(pk=instance.crop_growth_id)
                if growth.is_within_prebook_cutoff():
                    return Response(
                        {
                            'error': (
                                f"Pre-booking closed {growth.prebook_cutoff_days} day(s) before expected harvest "
                                f"({growth.prebook_closes_on})."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if growth.available_quantity < Decimal(quantity):
                    return Response({'error': 'Not enough reservable quantity available'}, status=status.HTTP_400_BAD_REQUEST)
            else:
                product = Product.objects.select_for_update().get(pk=instance.product_id)
                if product.stock_quantity < quantity:
                    return Response({'error': 'Not enough stock available'}, status=status.HTTP_400_BAD_REQUEST)
        return super().update(request, *args, **kwargs)


class OrderPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    pagination_class = OrderPagination

    def get_permissions(self):
        if self.action == 'invoice_download':
            return [permissions.AllowAny()]
        if self.action in ['create', 'cancel', 'reorder', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), IsBuyer()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        from crops.models import CropGrowth, CropReservation

        user = self.request.user
        active_growth_prefetch = Prefetch(
            'items__product__crop_growths',
            queryset=CropGrowth.objects.exclude(stage='HARVESTED', available_quantity__lte=0)
            .order_by('-expected_harvest_date')
            .prefetch_related(
                Prefetch(
                    'reservations',
                    queryset=CropReservation.objects.filter(reservation_status__in=['PENDING', 'CONFIRMED']),
                    to_attr='active_reservations',
                )
            ),
            to_attr='prefetched_active_growth',
        )
        qs = Order.objects.select_related('buyer', 'buyer__buyer_profile', 'invoice', 'delivery_slot').prefetch_related(
            'items',
            'items__product',
            'items__product__images',
            'items__product__category',
            'items__product__farmer',
            'items__product__farmer__farmer_profile',
            'items__product__reviews',
            active_growth_prefetch,
            'items__crop_growth',
            'items__status_history',
            'items__status_history__updated_by',
            'items__shipment_events',
            'items__shipment_events__updated_by',
            'items__farmer',
            'transactions',
            'refunds',
            'refunds__order_item',
        )
        if is_admin_user(user):
            filtered = qs.all()
        else:
            filtered = qs.filter(Q(buyer=user) | Q(items__farmer=user)).distinct()

        payment_status = self.request.query_params.get('payment_status')
        if payment_status:
            filtered = filtered.filter(payment_status=payment_status)

        refund_status = self.request.query_params.get('refund_status')
        if refund_status:
            filtered = filtered.filter(refunds__status=refund_status).distinct()

        return filtered

    def create(self, request, *args, **kwargs):
        from services.order_service import OrderService
        from services.payment_service import PaymentGatewayError, PaymentService

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order = OrderService.create_order_from_cart(request.user, serializer)
        except (PaymentGatewayError, ImproperlyConfigured) as exc:
            return Response({'error': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)

        data = OrderSerializer(order, context=self.get_serializer_context()).data
        payment_tx = getattr(order, '_payment_tx', None)
        if payment_tx is not None:
            data['payment_session'] = PaymentService.build_payment_session(
                order, payment_tx, request=request
            )
        headers = self.get_success_headers(data)
        return Response(data, status=status.HTTP_201_CREATED, headers=headers)

    @action(detail=True, methods=['post'], url_path='retry-payment', throttle_classes=[PaymentActionThrottle])
    def retry_payment(self, request, pk=None):
        order = self.get_object()
        from services.payment_service import PaymentGatewayError, PaymentService

        try:
            updated_order, _, session = PaymentService.retry_order_payment(
                order.pk, request.user, request=request
            )
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except (PaymentGatewayError, ImproperlyConfigured) as exc:
            return Response({'error': str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        data = OrderSerializer(updated_order, context=self.get_serializer_context()).data
        data['payment_session'] = session
        return Response(data)

    @action(detail=True, methods=['get'], url_path='transactions')
    def transactions(self, request, pk=None):
        order = self.get_object()
        if order.buyer_id != request.user.id and not is_admin_user(request.user):
            return Response(
                {'error': 'Only the buyer or an administrator can view order transactions.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response({
            'order_id': order.id,
            'order_number': order.order_number,
            'payment_status': order.payment_status,
            'refunded_amount': str(order.refunded_amount),
            'transactions': PaymentTransactionSerializer(order.transactions.all(), many=True).data,
            'refunds': RefundSerializer(order.refunds.all(), many=True).data,
        })

    @action(detail=True, methods=['get'], url_path='invoice')
    def invoice(self, request, pk=None):
        order = self.get_object()
        if order.buyer_id != request.user.id and not is_admin_user(request.user):
            return Response(
                {'error': 'Only the buyer or an administrator can access this invoice.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        from services.invoice_service import InvoiceService

        invoice_obj = InvoiceService.ensure_invoice_for_order(order)
        if not invoice_obj:
            return Response(
                {'error': 'Invoice is not available until payment is verified.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(InvoiceSerializer(invoice_obj).data)

    @action(
        detail=True,
        methods=['post'],
        url_path='invoice/download-link',
        permission_classes=[permissions.IsAuthenticated],
    )
    def invoice_download_link(self, request, pk=None):
        order = self.get_object()
        if order.buyer_id != request.user.id and not is_admin_user(request.user):
            return Response(
                {'error': 'Only the buyer or an administrator can generate an invoice download link.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        from services.invoice_service import InvoiceService
        from services.payment_service import PaymentService

        invoice_obj = InvoiceService.ensure_invoice_for_order(order)
        if not invoice_obj:
            return Response(
                {'error': 'Invoice is not available until payment is verified.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        token = PaymentService.create_invoice_download_token(order.id, request.user.id)
        download_path = f'/api/orders/orders/{order.id}/invoice/download/?token={token}'
        return Response({
            'invoice_number': invoice_obj.invoice_number,
            'download_url': request.build_absolute_uri(download_path),
            'expires_in': 120,
        })

    @action(
        detail=True,
        methods=['get'],
        url_path='invoice/download',
        permission_classes=[permissions.AllowAny],
    )
    def invoice_download(self, request, pk=None):
        from django.contrib.auth import get_user_model
        from services.invoice_service import InvoiceService
        from services.payment_service import PaymentService

        token = request.query_params.get('token')
        order = Order.objects.select_related('buyer').filter(pk=pk).first()
        if not order:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.is_authenticated:
            if order.buyer_id != request.user.id and not is_admin_user(request.user):
                return Response(
                    {'error': 'Only the buyer or an administrator can download this invoice.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        elif token:
            uid = PaymentService.verify_invoice_download_token(token, order.id)
            if not uid:
                return Response({'error': 'Invalid or expired invoice download token.'}, status=status.HTTP_403_FORBIDDEN)
            UserModel = get_user_model()
            token_user = UserModel.objects.filter(pk=uid, is_active=True).first()
            if not token_user or (order.buyer_id != token_user.id and not is_admin_user(token_user)):
                return Response(
                    {'error': 'You do not have permission to download this invoice.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        else:
            return Response({'error': 'Authentication credentials were not provided.'}, status=status.HTTP_401_UNAUTHORIZED)

        invoice_obj = InvoiceService.ensure_invoice_for_order(order)
        if not invoice_obj:
            return Response(
                {'error': 'Invoice is not available until payment is verified.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        pdf_bytes = InvoiceService.render_pdf_bytes(invoice_obj)
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="Farmket-Invoice-{invoice_obj.invoice_number}.pdf"'
        response['Cache-Control'] = 'private, no-store'
        return response

    @action(detail=True, methods=['patch'])
    def cancel(self, request, pk=None):
        order = self.get_object()

        if order.buyer != request.user:
            return Response(
                {'error': 'Only the buyer can cancel the entire order.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if order.status not in ('pending', 'processing'):
            return Response(
                {'error': 'Only pending or processing orders can be cancelled.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from rest_framework.exceptions import ValidationError
        from services.order_service import OrderService

        try:
            order = OrderService.cancel_order(order.pk, request.user)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(OrderSerializer(order, context=self.get_serializer_context()).data)

    @action(
        detail=True,
        methods=['post'],
        url_path='confirm-cod-payment',
        throttle_classes=[PaymentActionThrottle],
    )
    def confirm_cod_payment(self, request, pk=None):
        """
        Explicit COD cash collection confirmation by the Farmer fulfilling the items
        or a platform Administrator. Never callable by Buyers to mark unpaid cash as paid.
        """
        order = self.get_object()
        item_ids = request.data.get('item_ids')
        from services.order_service import OrderService

        try:
            updated_order = OrderService.confirm_cod_collection(
                order.pk, request.user, item_ids=item_ids
            )
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(OrderSerializer(updated_order, context=self.get_serializer_context()).data)

    @action(detail=True, methods=['post'])
    def reorder(self, request, pk=None):
        """
        Safely revalidate and copy eligible items from a previous buyer Order into
        the active Cart using live prices, stock/prebook capacity, and MOQ rules.
        """
        from services.order_service import OrderService

        try:
            result = OrderService.reorder_order(pk, request.user)
        except LookupError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        cart_data = CartSerializer(result['cart'], context=self.get_serializer_context()).data
        return Response(
            {
                'status': result['status'],
                'message': result['message'],
                'order_id': result['order_id'],
                'order_number': result['order_number'],
                'added_count': result['added_count'],
                'skipped_count': result['skipped_count'],
                'added_items': result['added_items'],
                'adjusted_items': result['adjusted_items'],
                'skipped_items': result['skipped_items'],
                'cart': cart_data,
            },
            status=status.HTTP_200_OK,
        )


class OrderItemViewSet(viewsets.ModelViewSet):
    serializer_class = OrderItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = OrderItem.objects.select_related('order', 'order__buyer', 'product', 'farmer', 'crop_growth').prefetch_related(
            'product__images', 'status_history', 'shipment_events', 'shipment_events__updated_by'
        )
        if is_admin_user(user):
            return qs.all()
        return (qs.filter(farmer=user) | qs.filter(order__buyer=user)).distinct()
        
    @action(detail=True, methods=['post'])
    def transition_status(self, request, pk=None):
        item = self.get_object()
        new_status = request.data.get('status')
        user = request.user
        
        if not new_status:
            return Response({'error': 'Status is required.'}, status=status.HTTP_400_BAD_REQUEST)
            
        # Role validation
        if new_status in ['processing', 'shipped']:
            if item.farmer != user:
                return Response({'error': 'Only the farmer who owns this product can update this status.'}, status=status.HTTP_403_FORBIDDEN)
        elif new_status == 'delivered':
            if item.order.buyer != user:
                return Response({'error': 'Only the buyer who placed the order can confirm delivery.'}, status=status.HTTP_403_FORBIDDEN)
        elif new_status == 'cancelled':
            if item.farmer != user and item.order.buyer != user:
                return Response({'error': 'Only the farmer or buyer can cancel this item.'}, status=status.HTTP_403_FORBIDDEN)
        else:
            return Response({'error': 'Invalid status transition.'}, status=status.HTTP_400_BAD_REQUEST)
            
        from rest_framework.exceptions import ValidationError
        from services.order_service import OrderService

        shipment_data = None
        if new_status == 'shipped':
            shipment_data = {
                k: request.data[k]
                for k in ('courier_name', 'tracking_number', 'tracking_url', 'estimated_delivery_at', 'shipment_notes')
                if k in request.data
            }

        try:
            item = OrderService.transition_order_item_status(
                item.pk,
                new_status,
                user,
                shipment_data=shipment_data or None,
            )
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(OrderItemSerializer(item).data)

    @action(detail=True, methods=['patch'], url_path='shipment')
    def update_shipment(self, request, pk=None):
        """Update courier/tracking/ETA/notes on a processing or shipped item without altering status."""
        from services.delivery_slot_service import DeliverySlotService

        try:
            item = DeliverySlotService.update_item_shipment(int(pk), request.data, request.user)
        except LookupError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        item = OrderItem.objects.select_related('order', 'order__buyer', 'product', 'farmer', 'crop_growth').prefetch_related(
            'product__images', 'status_history', 'shipment_events', 'shipment_events__updated_by'
        ).get(pk=item.pk)
        return Response(OrderItemSerializer(item).data)


class VerifyPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsBuyer]
    throttle_classes = [PaymentActionThrottle]

    def post(self, request):
        from services.payment_service import PaymentService

        provider_order_id = str(request.data.get('provider_order_id') or '').strip()
        provider_payment_id = str(request.data.get('provider_payment_id') or '').strip()
        provider_signature = str(request.data.get('provider_signature') or '').strip()

        if not provider_order_id or not provider_payment_id or not provider_signature:
            return Response(
                {'error': 'provider_order_id, provider_payment_id, and provider_signature are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            order, tx, invoice = PaymentService.verify_payment(
                actor=request.user,
                provider_order_id=provider_order_id,
                provider_payment_id=provider_payment_id,
                signature=provider_signature,
            )
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'status': 'verified',
            'order': OrderSerializer(order, context={'request': request}).data,
            'transaction': PaymentTransactionSerializer(tx).data,
            'invoice': InvoiceSerializer(invoice).data if invoice else None,
        })


class FailPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsBuyer]
    throttle_classes = [PaymentActionThrottle]

    def post(self, request):
        from services.payment_service import PaymentService

        provider_order_id = str(request.data.get('provider_order_id') or '').strip()
        reason = str(request.data.get('reason') or '').strip()
        cancelled = bool(request.data.get('cancelled', False))

        if not provider_order_id:
            return Response({'error': 'provider_order_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            order, tx = PaymentService.mark_payment_failed(
                actor=request.user,
                provider_order_id=provider_order_id,
                reason=reason,
                cancelled_by_user=cancelled,
            )
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'status': tx.status,
            'order': OrderSerializer(order, context={'request': request}).data,
            'transaction': PaymentTransactionSerializer(tx).data,
        })


class SandboxCompletePaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsBuyer]
    throttle_classes = [PaymentActionThrottle]

    def post(self, request):
        from services.payment_service import PaymentService, ensure_sandbox_allowed

        try:
            ensure_sandbox_allowed()
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)

        provider_order_id = str(request.data.get('provider_order_id') or '').strip()
        outcome = str(request.data.get('outcome') or 'success').strip().lower()
        failure_reason = str(request.data.get('failure_reason') or '').strip()

        if not provider_order_id:
            return Response({'error': 'provider_order_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            order, tx, invoice = PaymentService.complete_sandbox_payment(
                actor=request.user,
                provider_order_id=provider_order_id,
                outcome=outcome,
                failure_reason=failure_reason,
            )
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'status': tx.status,
            'order': OrderSerializer(order, context={'request': request}).data,
            'transaction': PaymentTransactionSerializer(tx).data,
            'invoice': InvoiceSerializer(invoice).data if invoice else None,
        })


@method_decorator(csrf_exempt, name='dispatch')
class PaymentWebhookView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [WebhookRateThrottle]

    def post(self, request):
        from django.conf import settings
        from services.payment_service import PaymentService

        configured_provider = getattr(settings, 'PAYMENT_PROVIDER', 'sandbox').strip().lower()
        requested_provider = request.query_params.get('provider')
        if requested_provider is not None and requested_provider.strip().lower() != configured_provider:
            return Response(
                {'error': f'Webhook provider mismatch. Expected configured provider "{configured_provider}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        signature = (
            request.META.get('HTTP_X_RAZORPAY_SIGNATURE')
            or request.META.get('HTTP_X_SANDBOX_SIGNATURE')
            or ''
        )
        event_id = request.META.get('HTTP_X_RAZORPAY_EVENT_ID')

        try:
            result = PaymentService.handle_webhook(
                provider_name=configured_provider,
                raw_body=request.body,
                signature=signature,
                event_id=event_id,
            )
        except (PermissionDenied, ImproperlyConfigured) as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(result, status=status.HTTP_200_OK)


class MobileDeepLinkRedirect(HttpResponseRedirect):
    allowed_schemes = ['http', 'https', 'mobile', 'exp']


class HostedCheckoutView(View):
    """
    Hosted mobile checkout page used by expo-web-browser and deep linking.
    Supports both local Sandbox simulation (DEBUG/TESTING only) and live
    Razorpay Standard Checkout JS (public key_id only, server-side signature check).
    """

    @staticmethod
    def _is_safe_redirect_uri(uri: str) -> bool:
        if not uri:
            return False
        if uri.startswith('mobile://') or uri.startswith('exp://'):
            return True
        if uri.startswith('/') and not uri.startswith('//'):
            return True
        return False

    def get(self, request, provider_order_id: str):
        from django.conf import settings
        from services.payment_service import PaymentService, _to_paise, ensure_sandbox_allowed

        token = request.GET.get('token', '')
        redirect_uri = request.GET.get('redirect_uri', '')
        buyer_id = PaymentService.verify_hosted_checkout_token(token, provider_order_id)
        if not buyer_id:
            return HttpResponse('Invalid or expired checkout session token.', status=403)

        tx = PaymentTransaction.objects.select_related('order').filter(
            provider_order_id=provider_order_id,
            buyer_id=buyer_id,
        ).first()
        if not tx:
            return HttpResponse('Payment session not found.', status=404)

        csrf_val = get_token(request)
        safe_redirect = redirect_uri if self._is_safe_redirect_uri(redirect_uri) else ''
        order = tx.order

        if tx.provider == 'razorpay':
            key_id = (tx.metadata or {}).get('key_id') or getattr(settings, 'RAZORPAY_KEY_ID', '')
            if not key_id:
                return HttpResponse('Razorpay client key is not configured.', status=503)
            amount_paise = _to_paise(tx.amount)
            html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Farmket Secure Razorpay Checkout</title>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #F5F7F5; color: #111827; margin: 0; padding: 24px; }}
    .card {{ max-width: 440px; margin: 24px auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E5E7EB; overflow: hidden; box-shadow: 0 8px 24px rgba(17,24,39,0.08); }}
    .banner {{ background: #16C85A; color: #FFFFFF; padding: 20px 24px; }}
    .banner h1 {{ margin: 0; font-size: 20px; }}
    .banner p {{ margin: 4px 0 0; font-size: 13px; opacity: 0.92; }}
    .body {{ padding: 24px; }}
    .row {{ display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #F3F4F6; font-size: 14px; }}
    .amount {{ font-size: 26px; font-weight: 700; color: #111827; margin: 16px 0; }}
    .btn {{ width: 100%; padding: 14px; border-radius: 10px; border: none; font-size: 15px; font-weight: 600; cursor: pointer; margin-top: 10px; }}
    .btn-primary {{ background: #16C85A; color: #FFFFFF; }}
    .btn-cancel {{ background: #F3F4F6; color: #374151; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="banner">
      <h1>Farmket Secure Checkout</h1>
      <p>Powered by Razorpay</p>
    </div>
    <div class="body">
      <div class="row"><span>Order Number</span><strong>{html.escape(order.order_number)}</strong></div>
      <div class="row"><span>Method</span><strong>{html.escape(order.get_payment_method_display())}</strong></div>
      <div class="amount">INR {html.escape(str(tx.amount))}</div>
      <form id="verifyForm" method="post">
        <input type="hidden" name="csrfmiddlewaretoken" value="{html.escape(csrf_val)}" />
        <input type="hidden" name="token" value="{html.escape(token)}" />
        <input type="hidden" name="redirect_uri" value="{html.escape(safe_redirect)}" />
        <input type="hidden" id="outcomeInput" name="outcome" value="cancelled" />
        <input type="hidden" id="payIdInput" name="razorpay_payment_id" value="" />
        <input type="hidden" id="sigInput" name="razorpay_signature" value="" />
        <button class="btn btn-primary" type="button" onclick="openRazorpay()">Pay with Razorpay</button>
        <button class="btn btn-cancel" type="submit">Cancel &amp; Return</button>
      </form>
    </div>
  </div>
  <script>
    function openRazorpay() {{
      if (typeof Razorpay === 'undefined') {{
        alert('Razorpay Checkout SDK could not load.');
        return;
      }}
      var rzp = new Razorpay({{
        key: "{html.escape(key_id)}",
        amount: {amount_paise},
        currency: "{html.escape(tx.currency)}",
        name: "Farmket",
        description: "Order {html.escape(order.order_number)}",
        order_id: "{html.escape(tx.provider_order_id)}",
        theme: {{ color: "#16C85A" }},
        handler: function (res) {{
          document.getElementById("outcomeInput").value = "verify";
          document.getElementById("payIdInput").value = res.razorpay_payment_id || "";
          document.getElementById("sigInput").value = res.razorpay_signature || "";
          document.getElementById("verifyForm").submit();
        }}
      }});
      rzp.open();
    }}
  </script>
</body>
</html>"""
            return HttpResponse(html_body)

        try:
            ensure_sandbox_allowed()
        except PermissionDenied as exc:
            return HttpResponse(html.escape(str(exc)), status=403)

        html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Farmket Sandbox Checkout</title>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #F5F7F5; color: #111827; margin: 0; padding: 24px; }}
    .card {{ max-width: 440px; margin: 24px auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E5E7EB; overflow: hidden; box-shadow: 0 8px 24px rgba(17,24,39,0.08); }}
    .banner {{ background: #16C85A; color: #FFFFFF; padding: 20px 24px; }}
    .banner h1 {{ margin: 0; font-size: 20px; }}
    .banner p {{ margin: 4px 0 0; font-size: 13px; opacity: 0.92; }}
    .body {{ padding: 24px; }}
    .row {{ display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #F3F4F6; font-size: 14px; }}
    .amount {{ font-size: 26px; font-weight: 700; color: #111827; margin: 16px 0; }}
    .btn {{ width: 100%; padding: 14px; border-radius: 10px; border: none; font-size: 15px; font-weight: 600; cursor: pointer; margin-top: 10px; }}
    .btn-success {{ background: #16C85A; color: #FFFFFF; }}
    .btn-fail {{ background: #FEE2E2; color: #B91C1C; }}
    .btn-cancel {{ background: #F3F4F6; color: #374151; }}
    .badge {{ display: inline-block; background: #FEF3C7; color: #92400E; font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 999px; margin-bottom: 12px; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="banner">
      <h1>Farmket Secure Checkout</h1>
      <p>Sandbox Payment Gateway (Development &amp; Test Mode)</p>
    </div>
    <div class="body">
      <span class="badge">SANDBOX MODE — NO REAL MONEY CHARGED</span>
      <div class="row"><span>Order Number</span><strong>{html.escape(order.order_number)}</strong></div>
      <div class="row"><span>Method</span><strong>{html.escape(order.get_payment_method_display())}</strong></div>
      <div class="row"><span>Gateway Ref</span><strong>{html.escape(tx.provider_order_id)}</strong></div>
      <div class="amount">INR {html.escape(str(tx.amount))}</div>
      <form method="post">
        <input type="hidden" name="csrfmiddlewaretoken" value="{html.escape(csrf_val)}" />
        <input type="hidden" name="token" value="{html.escape(token)}" />
        <input type="hidden" name="redirect_uri" value="{html.escape(safe_redirect)}" />
        <button class="btn btn-success" type="submit" name="outcome" value="success">Simulate Payment Success</button>
        <button class="btn btn-fail" type="submit" name="outcome" value="failed">Simulate Payment Failure</button>
        <button class="btn btn-cancel" type="submit" name="outcome" value="cancelled">Cancel &amp; Return</button>
      </form>
    </div>
  </div>
</body>
</html>"""
        return HttpResponse(html_body)

    def post(self, request, provider_order_id: str):
        from django.contrib.auth import get_user_model
        from services.payment_service import PaymentService, ensure_sandbox_allowed

        token = request.POST.get('token', '')
        outcome = request.POST.get('outcome', 'cancelled')
        redirect_uri = request.POST.get('redirect_uri', '')
        buyer_id = PaymentService.verify_hosted_checkout_token(token, provider_order_id)
        if not buyer_id:
            return HttpResponse('Invalid or expired checkout session token.', status=403)

        UserModel = get_user_model()
        buyer = UserModel.objects.filter(pk=buyer_id, is_active=True).first()
        if not buyer:
            return HttpResponse('Buyer account not found.', status=403)

        tx = PaymentTransaction.objects.select_related('order').filter(
            provider_order_id=provider_order_id,
            buyer_id=buyer.id,
        ).first()
        if not tx:
            return HttpResponse('Payment session not found.', status=404)

        if tx.provider == 'razorpay':
            if outcome == 'verify':
                pay_id = str(request.POST.get('razorpay_payment_id') or '').strip()
                pay_sig = str(request.POST.get('razorpay_signature') or '').strip()
                try:
                    order, _, _ = PaymentService.verify_payment(
                        actor=buyer,
                        provider_order_id=provider_order_id,
                        provider_payment_id=pay_id,
                        signature=pay_sig,
                    )
                except ValidationError:
                    order, _ = PaymentService.mark_payment_failed(
                        actor=buyer,
                        provider_order_id=provider_order_id,
                        reason='Hosted checkout signature verification failed.',
                        cancelled_by_user=False,
                    )
            else:
                order, _ = PaymentService.mark_payment_failed(
                    actor=buyer,
                    provider_order_id=provider_order_id,
                    reason='Hosted checkout dismissed or cancelled.',
                    cancelled_by_user=(outcome == 'cancelled'),
                )
        else:
            try:
                ensure_sandbox_allowed()
            except PermissionDenied as exc:
                return HttpResponse(html.escape(str(exc)), status=403)

            order, tx, _ = PaymentService.complete_sandbox_payment(
                actor=buyer,
                provider_order_id=provider_order_id,
                outcome=outcome,
            )

        if self._is_safe_redirect_uri(redirect_uri):
            sep = '&' if '?' in redirect_uri else '?'
            return MobileDeepLinkRedirect(f'{redirect_uri}{sep}payment_status={order.payment_status}&order_id={order.id}')

        return HttpResponse(
            f'<html><body style="font-family:sans-serif;padding:32px;">'
            f'<h2>Payment Status: {html.escape(order.get_payment_status_display())}</h2>'
            f'<p>Order {html.escape(order.order_number)} is now <strong>{html.escape(order.payment_status)}</strong>. '
            f'You may close this window and return to Farmket.</p></body></html>'
        )


class RetryRefundView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request, pk: int):
        from services.payment_service import PaymentService

        try:
            refund = PaymentService.retry_failed_refund(pk, request.user)
        except Refund.DoesNotExist:
            return Response({'error': 'Refund record not found.'}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'refund': RefundSerializer(refund).data,
            'order_payment_status': refund.order.payment_status,
            'order_refunded_amount': str(refund.order.refunded_amount),
        })