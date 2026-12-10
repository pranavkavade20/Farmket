from decimal import Decimal
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from crops.models import CropGrowth, CropReservation
from orders.models import Cart, OrderItem, PaymentTransaction
from products.models import Product
from services.invoice_service import InvoiceService
from services.payment_service import PaymentService


class OrderService:
    @staticmethod
    @transaction.atomic
    def create_order_from_cart(user, serializer):
        try:
            cart = Cart.objects.select_for_update().get(buyer=user)
        except Cart.DoesNotExist:
            raise ValidationError('Your cart is empty.')

        cart_items = list(
            cart.items.select_related('product', 'product__farmer', 'crop_growth')
            .order_by('product_id', 'id')
        )
        if not cart_items:
            raise ValidationError('Your cart is empty.')

        # Lock inventory rows deterministically before creating the order
        locked_products = {}
        locked_growths = {}
        total_amount = Decimal('0.00')

        for ci in cart_items:
            product = locked_products.get(ci.product_id)
            if product is None:
                product = Product.objects.select_for_update().get(pk=ci.product_id)
                locked_products[ci.product_id] = product

            if ci.is_prebooking:
                if not ci.crop_growth_id:
                    raise ValidationError({'detail': f"Not enough reservable quantity for {product.name}"})
                growth = locked_growths.get(ci.crop_growth_id)
                if growth is None:
                    growth = CropGrowth.objects.select_for_update().get(pk=ci.crop_growth_id)
                    locked_growths[ci.crop_growth_id] = growth

                qty_needed = Decimal(str(ci.quantity))
                if growth.available_quantity < qty_needed:
                    raise ValidationError({'detail': f"Not enough reservable quantity for {product.name}"})
            else:
                if not product.is_available or product.stock_quantity < ci.quantity:
                    raise ValidationError({'detail': f"Not enough stock for {product.name}"})

            total_amount += product.price * ci.quantity

        payment_method = serializer.validated_data.get('payment_method', 'cod')
        initial_payment_status = 'cod_pending' if payment_method == 'cod' else 'pending_payment'
        order = serializer.save(
            buyer=user,
            total_amount=total_amount,
            payment_status=initial_payment_status,
        )

        for ci in cart_items:
            product = locked_products[ci.product_id]

            if ci.is_prebooking:
                growth = locked_growths[ci.crop_growth_id]
                growth.available_quantity -= Decimal(str(ci.quantity))
                growth.save(update_fields=['available_quantity', 'last_updated'])

                CropReservation.objects.create(
                    buyer=user,
                    crop_growth=growth,
                    quantity_reserved=ci.quantity,
                    reservation_status='CONFIRMED',
                    expected_delivery_date=growth.expected_harvest_date,
                    order=order,
                )

                OrderItem.objects.create(
                    order=order,
                    product=product,
                    farmer=product.farmer,
                    quantity=ci.quantity,
                    price=product.price,
                    status='pending',
                    is_prebooking=True,
                    crop_growth=growth,
                )
            else:
                product.stock_quantity -= ci.quantity
                product.save(update_fields=['stock_quantity', 'updated_at'])

                OrderItem.objects.create(
                    order=order,
                    product=product,
                    farmer=product.farmer,
                    quantity=ci.quantity,
                    price=product.price,
                    status='pending',
                    is_prebooking=False,
                )

        cart.items.all().delete()

        if order.payment_method in ('online', 'upi'):
            tx = PaymentService.create_gateway_attempt_for_order(order, user)
            order._payment_tx = tx

        return order

    @staticmethod
    def _restore_cancelled_item_inventory(item, actor):
        """
        Restore Product stock or CropGrowth capacity once when cancelling an OrderItem
        and synchronize any active linked CropReservation. Must execute inside @transaction.atomic.
        """
        from crops.models import CropGrowth, CropReservation

        if item.is_prebooking and item.crop_growth_id:
            crop = CropGrowth.objects.select_for_update().get(pk=item.crop_growth_id)
            linked_reservations = list(
                CropReservation.objects.select_for_update().filter(
                    order_id=item.order_id,
                    crop_growth_id=item.crop_growth_id,
                )
            )
            active_reservations = [
                r for r in linked_reservations if r.reservation_status in ('PENDING', 'CONFIRMED')
            ]
            # Restore capacity only if an active reservation exists or no reservation row was ever linked
            if active_reservations:
                restore_qty = sum(r.quantity_reserved for r in active_reservations)
                for res in active_reservations:
                    res.reservation_status = 'CANCELLED'
                    res.save(update_fields=['reservation_status'])
                crop.available_quantity += restore_qty
                crop.save(update_fields=['available_quantity', 'last_updated'])
            elif not linked_reservations:
                crop.available_quantity += Decimal(str(item.quantity))
                crop.save(update_fields=['available_quantity', 'last_updated'])
        else:
            product = Product.objects.select_for_update().get(pk=item.product_id)
            product.stock_quantity += item.quantity
            product.save(update_fields=['stock_quantity', 'updated_at'])

    @staticmethod
    def cancel_order(order_id, actor):
        from orders.models import Order, OrderItem, OrderStatusHistory

        refund_ids = []
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order_id)
            if order.status not in ('pending', 'processing'):
                raise ValidationError('Only pending or processing orders can be cancelled.')

            items = list(
                OrderItem.objects.select_for_update()
                .filter(order=order)
                .order_by('product_id', 'id')
            )
            cancelled_items = []
            for item in items:
                if item.status in ('shipped', 'delivered', 'cancelled'):
                    continue
                OrderStatusHistory.objects.create(
                    order_item=item,
                    previous_status=item.status,
                    new_status='cancelled',
                    updated_by=actor,
                )
                item.status = 'cancelled'
                item.save(update_fields=['status'])
                OrderService._restore_cancelled_item_inventory(item, actor)
                cancelled_items.append(item)

            order.update_status_based_on_items()

            if order.payment_status in ('paid', 'partially_refunded') and cancelled_items:
                refund_ids = PaymentService.prepare_pending_refunds_for_items(
                    order,
                    cancelled_items,
                    actor,
                    reason=f'Order {order.order_number} cancelled',
                )
            elif order.status == 'cancelled' and order.payment_status in (
                'unpaid', 'pending_payment', 'failed', 'cod_pending', 'legacy_unverified'
            ):
                order.payment_status = 'cancelled'
                order.save(update_fields=['payment_status', 'updated_at'])
                PaymentTransaction.objects.filter(order=order, status='created').update(status='cancelled')
            else:
                OrderService._sync_cod_settlement_status(order, actor)

        if refund_ids:
            PaymentService.execute_pending_refunds(refund_ids)
            order.refresh_from_db()

        return order

    @staticmethod
    def transition_order_item_status(item_id, new_status, actor):
        from orders.models import Order, OrderItem, OrderStatusHistory

        refund_ids = []
        with transaction.atomic():
            item_ref = OrderItem.objects.select_related('order').get(pk=item_id)
            order = Order.objects.select_for_update().get(pk=item_ref.order_id)
            item = OrderItem.objects.select_for_update().get(pk=item_id)

            valid_transitions = {
                'pending': ['processing', 'cancelled'],
                'processing': ['shipped', 'cancelled'],
                'shipped': ['delivered'],
            }
            allowed_next = valid_transitions.get(item.status, [])
            if new_status not in allowed_next:
                raise ValidationError(f"Cannot transition from {item.status} to {new_status}.")

            if (
                new_status in ('processing', 'shipped')
                and order.payment_method in ('online', 'upi')
                and order.payment_status not in ('paid', 'legacy_unverified', 'partially_refunded')
            ):
                raise ValidationError(
                    'Buyer online payment must be completed before accepting or shipping this order.'
                )

            OrderStatusHistory.objects.create(
                order_item=item,
                previous_status=item.status,
                new_status=new_status,
                updated_by=actor,
            )
            item.status = new_status
            item.save(update_fields=['status'])

            if new_status == 'cancelled':
                OrderService._restore_cancelled_item_inventory(item, actor)
                if order.payment_status in ('paid', 'partially_refunded'):
                    refund_ids = PaymentService.prepare_pending_refunds_for_items(
                        order,
                        [item],
                        actor,
                        reason=f'Order item #{item.id} cancelled',
                    )

            order.update_status_based_on_items()

            if (
                order.status == 'cancelled'
                and order.payment_status in ('unpaid', 'pending_payment', 'failed', 'cod_pending', 'legacy_unverified')
            ):
                order.payment_status = 'cancelled'
                order.save(update_fields=['payment_status', 'updated_at'])
                PaymentTransaction.objects.filter(order=order, status='created').update(status='cancelled')
            else:
                OrderService._sync_cod_settlement_status(order, actor)

        if refund_ids:
            PaymentService.execute_pending_refunds(refund_ids)
            item.refresh_from_db()

        return item

    @staticmethod
    def _sync_cod_settlement_status(order, actor):
        """
        Finalize COD payment as 'paid' and issue invoice ONLY when all active
        (non-cancelled) items are both 'delivered' and explicitly 'cod_collected=True'.
        Must be called inside @transaction.atomic holding a lock on order.
        """
        if order.payment_method != 'cod' or order.payment_status != 'cod_pending':
            return
        active_items = list(order.items.exclude(status='cancelled'))
        if not active_items:
            return
        if all(i.status == 'delivered' and i.cod_collected for i in active_items):
            now = timezone.now()
            order.payment_status = 'paid'
            order.paid_at = order.paid_at or now
            order.cod_collected_at = order.cod_collected_at or now
            order.cod_collected_by = order.cod_collected_by or actor
            order.save(update_fields=['payment_status', 'paid_at', 'cod_collected_at', 'cod_collected_by', 'updated_at'])
            InvoiceService.ensure_invoice_for_order(order)

    @staticmethod
    @transaction.atomic
    def confirm_cod_collection(order_id, actor, item_ids=None):
        """
        Explicit COD cash collection confirmation by the owning Farmer (scoped to their
        delivered items) or a platform Admin (across any delivered items on the order).
        Buyer delivery receipt alone never calls this method.
        """
        from accounts.permissions import is_admin_user
        from orders.models import Order, OrderItem

        order = Order.objects.select_for_update().get(pk=order_id)
        if order.payment_method != 'cod':
            raise ValidationError('COD collection confirmation applies only to Cash on Delivery orders.')
        if order.status == 'cancelled' or order.payment_status == 'cancelled':
            raise ValidationError('Cannot confirm COD collection for a cancelled order.')
        if order.payment_status == 'paid':
            InvoiceService.ensure_invoice_for_order(order)
            return order

        admin = is_admin_user(actor)
        is_farmer_owner = OrderItem.objects.filter(order=order, farmer=actor).exists()
        if not admin and not is_farmer_owner:
            raise PermissionDenied(
                'Only the farmer fulfilling these items or an administrator can confirm COD cash collection.'
            )

        qs = OrderItem.objects.select_for_update().filter(order=order)
        if item_ids is not None:
            if not isinstance(item_ids, list) or not item_ids:
                raise ValidationError('item_ids must be a non-empty list when provided.')
            requested_items = list(qs.filter(id__in=item_ids))
            if len(requested_items) != len(set(item_ids)):
                raise ValidationError('One or more order items do not belong to this order.')
            if not admin and any(it.farmer_id != actor.id for it in requested_items):
                raise PermissionDenied('You cannot confirm COD collection for another farmer\'s items.')
            target_items = requested_items
        else:
            target_items = list(qs if admin else qs.filter(farmer=actor))

        delivered_targets = [it for it in target_items if it.status == 'delivered']
        if not delivered_targets:
            raise ValidationError(
                'At least one delivered item is required before confirming cash collection.'
            )

        now = timezone.now()
        for it in delivered_targets:
            if not it.cod_collected:
                it.cod_collected = True
                it.cod_collected_at = now
                it.cod_collected_by = actor
                it.save(update_fields=['cod_collected', 'cod_collected_at', 'cod_collected_by'])

        order.update_status_based_on_items()
        OrderService._sync_cod_settlement_status(order, actor)
        return order
