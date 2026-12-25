from decimal import Decimal
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from crops.models import CropGrowth, CropReservation
from orders.models import Cart, CartItem, Order, OrderItem, PaymentTransaction
from products.models import Product
from services.invoice_service import InvoiceService
from services.notification_service import NotificationService
from services.payment_service import PaymentService


class OrderService:
    @staticmethod
    def _farmers_notified_for_order(order) -> bool:
        """
        Farmers are notified on creation for COD orders, and only after verified payment
        for online/UPI orders (plus legacy historical records). Unpaid/failed digital
        orders never expose pending checkout creation or cancellation to Farmers.
        """
        return order.payment_method == 'cod' or order.payment_status in (
            'paid',
            'partially_refunded',
            'refunded',
            'legacy_unverified',
        )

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

                if growth.is_within_prebook_cutoff():
                    raise ValidationError({
                        'detail': (
                            f"Pre-booking window for {product.name} closed "
                            f"{growth.prebook_cutoff_days} day(s) before harvest ({growth.prebook_closes_on})."
                        )
                    })

                qty_needed = Decimal(str(ci.quantity))
                if growth.available_quantity < qty_needed:
                    raise ValidationError({'detail': f"Not enough reservable quantity for {product.name}"})
            else:
                if not product.is_available or product.stock_quantity < ci.quantity:
                    raise ValidationError({'detail': f"Not enough stock for {product.name}"})

            total_amount += product.price * ci.quantity

        payment_method = serializer.validated_data.get('payment_method', 'cod')
        initial_payment_status = 'cod_pending' if payment_method == 'cod' else 'pending_payment'
        slot_kwargs = {}
        delivery_slot_id = serializer.validated_data.pop('delivery_slot_id', None)
        if delivery_slot_id is not None:
            from services.delivery_slot_service import DeliverySlotService

            reserved_slot = DeliverySlotService.reserve_slot_for_order(delivery_slot_id)
            slot_kwargs = DeliverySlotService.snapshot_slot_fields(reserved_slot)

        order = serializer.save(
            buyer=user,
            total_amount=total_amount,
            payment_status=initial_payment_status,
            **slot_kwargs,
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
            NotificationService.notify_user(
                user=user,
                notification_type='payment_update',
                title=f"Complete Payment: {order.order_number}",
                message="Your order has been reserved. Complete payment to notify the farmer and confirm fulfillment.",
                content_object=order,
                data={
                    'kind': 'payment_pending',
                    'order_id': order.id,
                    'order_number': order.order_number,
                },
                dedupe_key=f'order_pending_pay_{order.id}_u{user.id}',
                send_push=False,
            )
        else:
            distinct_farmers = {ci.product.farmer_id: ci.product.farmer for ci in cart_items}
            bulk_entries = [
                {
                    'user': user,
                    'notification_type': 'order_update',
                    'title': f"Order Placed: {order.order_number}",
                    'message': "Your Cash on Delivery order has been placed and sent to the farmer(s).",
                    'content_object': order,
                    'data': {
                        'kind': 'order_placed',
                        'order_id': order.id,
                        'order_number': order.order_number,
                    },
                    'dedupe_key': f'order_created_{order.id}_u{user.id}',
                }
            ]
            for farmer in distinct_farmers.values():
                if farmer.id == user.id:
                    continue
                bulk_entries.append(
                    {
                        'user': farmer,
                        'notification_type': 'order_update',
                        'title': f"New COD Order: {order.order_number}",
                        'message': "You have a new Cash on Delivery order waiting to be processed.",
                        'content_object': order,
                        'data': {
                            'kind': 'order_placed',
                            'order_id': order.id,
                            'order_number': order.order_number,
                        },
                        'dedupe_key': f'order_created_{order.id}_u{farmer.id}',
                    }
                )
            NotificationService.notify_users_bulk(bulk_entries)

        return order

    @staticmethod
    def _restore_cancelled_item_inventory(item, actor):
        """
        Restore Product stock or CropGrowth capacity once when cancelling an OrderItem
        and synchronize any active linked CropReservation. Must execute inside @transaction.atomic.
        """
        from crops.models import CropGrowth, CropReservation

        if item.is_prebooking and item.crop_growth_id:
            from crops.tasks import schedule_waitlist_notification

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
                    res._skip_reservation_notification = True
                    res.reservation_status = 'CANCELLED'
                    res.save(update_fields=['reservation_status'])
                crop.available_quantity += restore_qty
                crop.save(update_fields=['available_quantity', 'last_updated'])
                if restore_qty > 0:
                    schedule_waitlist_notification(crop.pk)
            elif not linked_reservations:
                crop.available_quantity += Decimal(str(item.quantity))
                crop.save(update_fields=['available_quantity', 'last_updated'])
                if item.quantity > 0:
                    schedule_waitlist_notification(crop.pk)
        else:
            from crops.models import Waitlist
            from crops.tasks import schedule_waitlist_notification

            product = Product.objects.select_for_update().get(pk=item.product_id)
            product.stock_quantity += item.quantity
            product.save(update_fields=['stock_quantity', 'updated_at'])
            if item.quantity > 0 and product.is_available:
                for growth_id in (
                    Waitlist.objects.filter(crop_growth__product_id=product.pk, notified=False)
                    .values_list('crop_growth_id', flat=True)
                    .distinct()
                ):
                    schedule_waitlist_notification(growth_id)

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
                from services.delivery_slot_service import DeliverySlotService
                DeliverySlotService.record_shipment_event(
                    item=item,
                    event_type='cancelled',
                    actor=actor,
                )
                OrderService._restore_cancelled_item_inventory(item, actor)
                cancelled_items.append(item)

            order.update_status_based_on_items()
            from services.delivery_slot_service import DeliverySlotService
            DeliverySlotService.release_slot_for_order(order)

            if cancelled_items and OrderService._farmers_notified_for_order(order):
                farmer_item_counts: dict[int, tuple] = {}
                for cancelled_item in cancelled_items:
                    farmer_obj, prev_count = farmer_item_counts.get(
                        cancelled_item.farmer_id,
                        (cancelled_item.farmer, 0),
                    )
                    farmer_item_counts[cancelled_item.farmer_id] = (farmer_obj, prev_count + 1)

                farmer_entries = [
                    {
                        'user': farmer_obj,
                        'notification_type': 'order_update',
                        'title': f"Order Cancelled: {order.order_number}",
                        'message': (
                            f"Buyer cancelled {item_count} item(s) in order {order.order_number}."
                        ),
                        'content_object': order,
                        'data': {
                            'kind': 'order_cancelled',
                            'order_id': order.id,
                            'order_number': order.order_number,
                        },
                        'dedupe_key': f'order_cancelled_{order.id}_u{farmer_obj.id}',
                    }
                    for farmer_obj, item_count in farmer_item_counts.values()
                    if farmer_obj.id != actor.id
                ]
                if farmer_entries:
                    NotificationService.notify_users_bulk(farmer_entries)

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
    def transition_order_item_status(item_id, new_status, actor, shipment_data=None):
        from orders.models import Order, OrderItem, OrderStatusHistory
        from services.delivery_slot_service import DeliverySlotService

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

            shipment_payload = (
                DeliverySlotService.extract_shipment_payload(shipment_data)
                if new_status == 'shipped' and shipment_data
                else {}
            )

            history = OrderStatusHistory.objects.create(
                order_item=item,
                previous_status=item.status,
                new_status=new_status,
                updated_by=actor,
            )
            item.status = new_status
            update_fields = ['status']
            now = timezone.now()
            if new_status == 'shipped':
                if not item.dispatched_at:
                    item.dispatched_at = now
                    update_fields.append('dispatched_at')
                for field, value in shipment_payload.items():
                    setattr(item, field, value)
                    if field not in update_fields:
                        update_fields.append(field)
            elif new_status == 'delivered' and not item.delivered_at:
                item.delivered_at = now
                update_fields.append('delivered_at')
            item.save(update_fields=update_fields)

            event_type = (
                'delivered_confirmed'
                if new_status == 'delivered'
                else ('cancelled' if new_status == 'cancelled' else 'status_changed')
            )
            DeliverySlotService.record_shipment_event(
                item=item,
                event_type=event_type,
                actor=actor,
                note=shipment_payload.get('shipment_notes', ''),
            )

            if new_status == 'cancelled':
                OrderService._restore_cancelled_item_inventory(item, actor)
                if order.payment_status in ('paid', 'partially_refunded'):
                    refund_ids = PaymentService.prepare_pending_refunds_for_items(
                        order,
                        [item],
                        actor,
                        reason=f'Order item #{item.id} cancelled',
                    )
                counterparty = item.farmer if actor.id == order.buyer_id else order.buyer
                should_notify_counterparty = counterparty.id != actor.id and (
                    counterparty.id != item.farmer_id
                    or OrderService._farmers_notified_for_order(order)
                )
                if should_notify_counterparty:
                    actor_label = 'Buyer' if actor.id == order.buyer_id else 'Farmer'
                    NotificationService.notify_user(
                        user=counterparty,
                        notification_type='order_update',
                        title=f"Item Cancelled: {item.product.name}",
                        message=(
                            f"{actor_label} cancelled {item.quantity} x {item.product.name} "
                            f"in order {order.order_number}."
                        ),
                        content_object=order,
                        data={
                            'kind': 'item_cancelled',
                            'order_id': order.id,
                            'item_id': item.id,
                            'status': 'cancelled',
                        },
                        dedupe_key=f'item_{item.id}_cancelled_u{counterparty.id}',
                    )
            elif new_status in ('processing', 'shipped') and order.buyer_id != actor.id:
                status_label = 'accepted and is processing' if new_status == 'processing' else 'shipped'
                tracking_bits = []
                if new_status == 'shipped':
                    if item.courier_name:
                        tracking_bits.append(item.courier_name)
                    if item.tracking_number:
                        tracking_bits.append(f'Tracking #{item.tracking_number}')
                tracking_suffix = f" ({' · '.join(tracking_bits)})" if tracking_bits else ''
                NotificationService.notify_user(
                    user=order.buyer,
                    notification_type='order_update',
                    title=f"Order Update: {item.product.name}",
                    message=(
                        f"Your item {item.product.name} in order {order.order_number} "
                        f"has {status_label}{tracking_suffix}."
                    ),
                    content_object=order,
                    data={
                        'kind': 'item_status',
                        'order_id': order.id,
                        'item_id': item.id,
                        'status': new_status,
                        'courier_name': item.courier_name or '',
                        'tracking_number': item.tracking_number or '',
                    },
                    dedupe_key=f'item_{item.id}_status_{new_status}_{history.id}',
                )
            elif new_status == 'delivered' and item.farmer_id != actor.id:
                cod_pending = order.payment_method == 'cod' and not item.cod_collected
                extra = (
                    ' Please confirm cash collection once cash is received.'
                    if cod_pending
                    else ''
                )
                NotificationService.notify_user(
                    user=item.farmer,
                    notification_type='order_update',
                    title=f"Delivery Confirmed: {item.product.name}",
                    message=(
                        f"Buyer confirmed physical delivery of {item.product.name} "
                        f"({order.order_number}).{extra}"
                    ),
                    content_object=order,
                    data={
                        'kind': 'item_delivered',
                        'order_id': order.id,
                        'item_id': item.id,
                        'status': 'delivered',
                        'cod_collection_pending': cod_pending,
                    },
                    dedupe_key=f'item_{item.id}_delivered',
                )

            order.update_status_based_on_items()
            DeliverySlotService.release_slot_for_order(order)

            if (
                order.status == 'cancelled'
                and order.payment_status in ('unpaid', 'pending_payment', 'failed', 'cod_pending', 'legacy_unverified')
            ):
                order.payment_status = 'cancelled'
                order.save(update_fields=['payment_status', 'updated_at'])
                PaymentTransaction.objects.filter(order=order, status='created').update(status='cancelled')
            else:
                OrderService._sync_cod_settlement_status(order, actor)

            if new_status == 'delivered':
                from services.payout_service import PayoutService
                PayoutService.record_sale_entry_for_item(item)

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
        newly_collected_items = []
        for it in delivered_targets:
            if not it.cod_collected:
                it.cod_collected = True
                it.cod_collected_at = now
                it.cod_collected_by = actor
                it.save(update_fields=['cod_collected', 'cod_collected_at', 'cod_collected_by'])
                newly_collected_items.append(it)

        order.update_status_based_on_items()
        OrderService._sync_cod_settlement_status(order, actor)

        if newly_collected_items:
            from services.payout_service import PayoutService
            for col_item in newly_collected_items:
                PayoutService.record_sale_entry_for_item(col_item)

            cod_entries = []
            if order.payment_status == 'paid':
                cod_entries.append(
                    {
                        'user': order.buyer,
                        'notification_type': 'payment_update',
                        'title': f"COD Payment Confirmed: {order.order_number}",
                        'message': (
                            f"Cash collection for order {order.order_number} has been confirmed "
                            f"and your invoice is ready."
                        ),
                        'content_object': order,
                        'data': {
                            'kind': 'cod_collected',
                            'order_id': order.id,
                            'fully_paid': True,
                        },
                        'dedupe_key': f'cod_paid_{order.id}_u{order.buyer_id}',
                    }
                )
            else:
                item_slug = '_'.join(str(i.id) for i in newly_collected_items)
                cod_entries.append(
                    {
                        'user': order.buyer,
                        'notification_type': 'payment_update',
                        'title': f"Partial COD Collection Recorded: {order.order_number}",
                        'message': (
                            f"Cash collection was confirmed for {len(newly_collected_items)} delivered "
                            f"item(s) in order {order.order_number}; remaining items are pending collection."
                        ),
                        'content_object': order,
                        'data': {
                            'kind': 'cod_collected',
                            'order_id': order.id,
                            'fully_paid': False,
                        },
                        'dedupe_key': f'cod_partial_{order.id}_{item_slug}_u{order.buyer_id}',
                    }
                )

            if admin:
                farmers_map: dict[int, tuple] = {}
                for col_item in newly_collected_items:
                    f_obj, f_items = farmers_map.get(col_item.farmer_id, (col_item.farmer, []))
                    f_items.append(col_item.id)
                    farmers_map[col_item.farmer_id] = (f_obj, f_items)
                for farmer_obj, f_item_ids in farmers_map.values():
                    if farmer_obj.id == actor.id:
                        continue
                    f_slug = '_'.join(str(i) for i in f_item_ids)
                    cod_entries.append(
                        {
                            'user': farmer_obj,
                            'notification_type': 'payment_update',
                            'title': f"Admin Confirmed COD Collection: {order.order_number}",
                            'message': (
                                f"An administrator confirmed cash collection for your delivered "
                                f"item(s) in order {order.order_number}."
                            ),
                            'content_object': order,
                            'data': {
                                'kind': 'cod_collected_by_admin',
                                'order_id': order.id,
                            },
                            'dedupe_key': f'cod_admin_{order.id}_{f_slug}_u{farmer_obj.id}',
                        }
                    )

            NotificationService.notify_users_bulk(cod_entries)

        return order

    @staticmethod
    @transaction.atomic
    def reorder_order(order_id, buyer):
        """
        Revalidate every original OrderItem against live availability, stock/prebook capacity,
        minimum order rules, and current pricing, adding eligible items to the buyer's Cart.
        Never creates a new Order, PaymentTransaction, or CropReservation.
        """
        if not buyer or not buyer.is_authenticated or buyer.user_type != 'buyer':
            raise PermissionDenied('Only buyer accounts can reorder items into a cart.')
        if not buyer.is_active or buyer.deleted_at is not None:
            raise PermissionDenied('Your account is inactive and cannot reorder items.')

        order = Order.objects.select_for_update().filter(pk=order_id).first()
        if order is None:
            raise LookupError('Order not found.')
        if order.buyer_id != buyer.id:
            raise PermissionDenied('You can only reorder your own orders.')

        order_items = list(
            OrderItem.objects.select_related('product', 'product__farmer')
            .filter(order=order)
            .order_by('product_id', 'id')
        )
        if not order_items:
            raise ValidationError({'detail': 'This order has no items available to reorder.'})

        cart, _ = Cart.objects.get_or_create(buyer=buyer)
        cart = Cart.objects.select_for_update().get(pk=cart.pk)

        existing_cart_items = {
            ci.product_id: ci
            for ci in CartItem.objects.select_for_update().filter(cart=cart).order_by('product_id', 'id')
        }

        product_ids = sorted({oi.product_id for oi in order_items if oi.product_id is not None})
        locked_products = {
            p.pk: p
            for p in Product.objects.select_for_update()
            .select_related('farmer')
            .filter(pk__in=product_ids)
            .order_by('pk')
        }

        added_items = []
        adjusted_items = []
        skipped_items = []

        for oi in order_items:
            product = locked_products.get(oi.product_id)
            prod_name = oi.product_name_snapshot() if hasattr(oi, 'product_name_snapshot') else (
                product.name if product else f'Product #{oi.product_id}'
            )
            previous_price = Decimal(str(oi.price))

            if (
                product is None
                or not product.is_available
                or not product.farmer.is_active
                or product.farmer.deleted_at is not None
                or product.farmer_id == buyer.id
            ):
                skipped_items.append({
                    'product_id': oi.product_id,
                    'product_name': prod_name,
                    'requested_quantity': oi.quantity,
                    'reason_code': 'unavailable',
                    'reason': 'Produce listing or farm is no longer available.',
                })
                continue

            current_price = Decimal(str(product.price))
            price_changed = current_price != previous_price
            min_order = max(1, int(product.minimum_order or 1))
            existing_ci = existing_cart_items.get(product.pk)

            # Determine live fulfillment channel (prefer current ready stock over prebook)
            target_prebook = False
            locked_growth = None
            max_capacity = int(product.stock_quantity or 0)

            if max_capacity <= 0:
                active_growth = product.active_crop_growth
                if active_growth and active_growth.stage != 'HARVESTED':
                    locked_growth = CropGrowth.objects.select_for_update().get(pk=active_growth.pk)
                    if locked_growth.stage != 'HARVESTED' and not locked_growth.is_within_prebook_cutoff():
                        max_capacity = int(locked_growth.available_quantity)
                        if max_capacity > 0:
                            target_prebook = True

            if max_capacity <= 0 or max_capacity < min_order:
                skipped_items.append({
                    'product_id': product.pk,
                    'slug': product.slug,
                    'product_name': product.name,
                    'requested_quantity': oi.quantity,
                    'reason_code': 'out_of_stock' if max_capacity <= 0 else 'below_minimum_order',
                    'reason': (
                        'Currently out of stock.'
                        if max_capacity <= 0
                        else f'Available quantity ({max_capacity}) is below minimum order ({min_order}).'
                    ),
                })
                continue

            if existing_ci is not None and bool(existing_ci.is_prebooking) != target_prebook:
                skipped_items.append({
                    'product_id': product.pk,
                    'slug': product.slug,
                    'product_name': product.name,
                    'requested_quantity': oi.quantity,
                    'reason_code': 'cart_mode_conflict',
                    'reason': (
                        'Already in your cart as a pre-booking.'
                        if existing_ci.is_prebooking
                        else 'Already in your cart as ready stock.'
                    ),
                })
                continue

            existing_qty = existing_ci.quantity if existing_ci is not None else 0
            remaining_capacity = max_capacity - existing_qty
            if remaining_capacity <= 0:
                skipped_items.append({
                    'product_id': product.pk,
                    'slug': product.slug,
                    'product_name': product.name,
                    'requested_quantity': oi.quantity,
                    'reason_code': 'max_cart_stock_reached',
                    'reason': f'Your cart already contains the maximum available quantity ({max_capacity}).',
                })
                continue

            desired_add = max(1, int(oi.quantity))
            target_qty = max(desired_add, min_order)
            if existing_qty >= target_qty:
                skipped_items.append({
                    'product_id': product.pk,
                    'slug': product.slug,
                    'product_name': product.name,
                    'requested_quantity': oi.quantity,
                    'reason_code': 'already_in_cart',
                    'reason': (
                        f'Already in your cart ({existing_qty} {product.unit}). '
                        'Review your basket to adjust quantities before checkout.'
                    ),
                })
                continue

            final_total = min(target_qty, max_capacity)
            quantity_adjusted = (final_total - existing_qty) != desired_add

            if final_total < min_order:
                skipped_items.append({
                    'product_id': product.pk,
                    'slug': product.slug,
                    'product_name': product.name,
                    'requested_quantity': oi.quantity,
                    'reason_code': 'below_minimum_order',
                    'reason': f'Available quantity ({max_capacity}) is below minimum order ({min_order}).',
                })
                continue

            added_qty = final_total - existing_qty
            if existing_ci is not None:
                existing_ci.quantity = final_total
                existing_ci.is_prebooking = target_prebook
                existing_ci.crop_growth = locked_growth if target_prebook else None
                existing_ci.save(update_fields=['quantity', 'is_prebooking', 'crop_growth'])
            else:
                existing_ci = CartItem.objects.create(
                    cart=cart,
                    product=product,
                    quantity=final_total,
                    is_prebooking=target_prebook,
                    crop_growth=locked_growth if target_prebook else None,
                )
                existing_cart_items[product.pk] = existing_ci

            entry = {
                'product_id': product.pk,
                'slug': product.slug,
                'product_name': product.name,
                'unit': product.unit,
                'requested_quantity': oi.quantity,
                'added_quantity': added_qty,
                'final_cart_quantity': final_total,
                'previous_price': str(previous_price),
                'current_price': str(current_price),
                'price_changed': price_changed,
                'quantity_adjusted': quantity_adjusted,
                'is_prebooking': target_prebook,
            }
            added_items.append(entry)
            if price_changed or quantity_adjusted:
                adjusted_items.append(entry)

        refreshed_cart = Cart.objects.prefetch_related(
            'items__product__images',
            'items__product__reviews',
            'items__product__category',
            'items__product__farmer',
        ).get(pk=cart.pk)

        if not added_items:
            reorder_status = 'unavailable'
            message = 'None of the items from this order are currently available to add to your cart.'
        elif skipped_items or adjusted_items:
            reorder_status = 'partial_reorder'
            message = (
                f'Added {len(added_items)} item(s) to your cart. '
                'Please review updated prices, quantities, or unavailable items before checkout.'
            )
        else:
            reorder_status = 'reordered'
            message = f'Added {len(added_items)} item(s) to your cart using current prices and stock.'

        return {
            'status': reorder_status,
            'message': message,
            'order_id': order.id,
            'order_number': order.order_number,
            'added_count': len(added_items),
            'skipped_count': len(skipped_items),
            'added_items': added_items,
            'adjusted_items': adjusted_items,
            'skipped_items': skipped_items,
            'cart': refreshed_cart,
        }
