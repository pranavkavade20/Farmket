from abc import ABC, abstractmethod
from decimal import Decimal
import base64
import hashlib
import hmac
import json
import urllib.error
import urllib.request
import uuid

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured, PermissionDenied
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError


class PaymentGatewayError(Exception):
    """Raised when an upstream payment gateway call fails."""


def ensure_sandbox_allowed():
    """
    Strictly forbid Sandbox payment operations when running in production
    (DEBUG is False and TESTING is False).
    """
    if not (getattr(settings, 'DEBUG', False) or getattr(settings, 'TESTING', False)):
        raise PermissionDenied(
            'Sandbox payment mode is disabled outside development and test environments.'
        )


def _to_paise(amount: Decimal) -> int:
    return int((Decimal(str(amount)) * Decimal('100')).quantize(Decimal('1')))


class PaymentGatewayAdapter(ABC):
    provider_name: str = ''

    @abstractmethod
    def create_order(
        self,
        *,
        amount: Decimal,
        currency: str,
        receipt: str,
        idempotency_key: str,
        notes: dict | None = None,
    ) -> dict:
        pass

    @abstractmethod
    def verify_checkout_signature(
        self,
        *,
        provider_order_id: str,
        provider_payment_id: str,
        signature: str,
    ) -> bool:
        pass

    @abstractmethod
    def verify_webhook_signature(self, *, raw_body: bytes, signature: str) -> bool:
        pass

    @abstractmethod
    def refund_payment(
        self,
        *,
        provider_payment_id: str,
        amount: Decimal,
        idempotency_key: str,
        notes: dict | None = None,
    ) -> dict:
        pass


class SandboxPaymentAdapter(PaymentGatewayAdapter):
    """Local development & automated-test gateway adapter mirroring Razorpay flows."""

    provider_name = 'sandbox'

    def __init__(self):
        ensure_sandbox_allowed()
        self.secret = getattr(settings, 'SANDBOX_PAYMENT_SECRET', 'farmket-dev-sandbox-secret')

    def create_order(
        self,
        *,
        amount: Decimal,
        currency: str,
        receipt: str,
        idempotency_key: str,
        notes: dict | None = None,
    ) -> dict:
        ensure_sandbox_allowed()
        return {
            'provider_order_id': f'sbx_order_{uuid.uuid4().hex[:14]}',
            'amount_paise': _to_paise(amount),
            'currency': currency,
            'key_id': 'rzp_sandbox_local',
            'receipt': receipt,
        }

    def sign_checkout_payment(self, *, provider_order_id: str, provider_payment_id: str) -> str:
        ensure_sandbox_allowed()
        payload = f'{provider_order_id}|{provider_payment_id}'.encode('utf-8')
        return hmac.new(
            self.secret.encode('utf-8'),
            payload,
            hashlib.sha256,
        ).hexdigest()

    def sign_webhook_payload(self, raw_body: bytes) -> str:
        ensure_sandbox_allowed()
        return hmac.new(
            self.secret.encode('utf-8'),
            raw_body,
            hashlib.sha256,
        ).hexdigest()

    def verify_checkout_signature(
        self,
        *,
        provider_order_id: str,
        provider_payment_id: str,
        signature: str,
    ) -> bool:
        ensure_sandbox_allowed()
        if not provider_order_id or not provider_payment_id or not signature:
            return False
        expected = self.sign_checkout_payment(
            provider_order_id=provider_order_id,
            provider_payment_id=provider_payment_id,
        )
        return hmac.compare_digest(expected, signature)

    def verify_webhook_signature(self, *, raw_body: bytes, signature: str) -> bool:
        ensure_sandbox_allowed()
        if not raw_body or not signature:
            return False
        expected = self.sign_webhook_payload(raw_body)
        return hmac.compare_digest(expected, signature)

    def refund_payment(
        self,
        *,
        provider_payment_id: str,
        amount: Decimal,
        idempotency_key: str,
        notes: dict | None = None,
    ) -> dict:
        ensure_sandbox_allowed()
        if not provider_payment_id:
            raise PaymentGatewayError('Missing provider payment ID for sandbox refund.')
        return {
            'provider_refund_id': f'sbx_rfnd_{uuid.uuid4().hex[:14]}',
            'status': 'processed',
            'amount_paise': _to_paise(amount),
        }


class RazorpayGatewayAdapter(PaymentGatewayAdapter):
    """Production Razorpay REST API adapter using Python stdlib HTTP + HMAC verification."""

    provider_name = 'razorpay'
    api_base = 'https://api.razorpay.com/v1'

    def __init__(self):
        self.key_id = getattr(settings, 'RAZORPAY_KEY_ID', '') or ''
        self.key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '') or ''
        self.webhook_secret = getattr(settings, 'RAZORPAY_WEBHOOK_SECRET', '') or ''

    def _require_api_credentials(self):
        if not self.key_id or not self.key_secret:
            raise ImproperlyConfigured(
                'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured when PAYMENT_PROVIDER=razorpay.'
            )

    def _request(
        self,
        method: str,
        path: str,
        payload: dict | None = None,
        extra_headers: dict | None = None,
    ) -> dict:
        self._require_api_credentials()
        url = f'{self.api_base}{path}'
        data = json.dumps(payload).encode('utf-8') if payload is not None else None
        token = base64.b64encode(f'{self.key_id}:{self.key_secret}'.encode('utf-8')).decode('ascii')
        headers = {
            'Authorization': f'Basic {token}',
            'Content-Type': 'application/json',
        }
        if extra_headers:
            headers.update(extra_headers)
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode('utf-8', errors='replace')
            raise PaymentGatewayError(f'Razorpay HTTP {exc.code}: {body[:300]}') from exc
        except urllib.error.URLError as exc:
            raise PaymentGatewayError(f'Razorpay network error: {exc.reason}') from exc

    def create_order(
        self,
        *,
        amount: Decimal,
        currency: str,
        receipt: str,
        idempotency_key: str,
        notes: dict | None = None,
    ) -> dict:
        payload = {
            'amount': _to_paise(amount),
            'currency': currency,
            'receipt': receipt[:40],
            'payment_capture': 1,
            'notes': notes or {},
        }
        res = self._request('POST', '/orders', payload=payload)
        return {
            'provider_order_id': res['id'],
            'amount_paise': res['amount'],
            'currency': res['currency'],
            'key_id': self.key_id,
            'receipt': res.get('receipt', receipt),
        }

    def verify_checkout_signature(
        self,
        *,
        provider_order_id: str,
        provider_payment_id: str,
        signature: str,
    ) -> bool:
        self._require_api_credentials()
        if not provider_order_id or not provider_payment_id or not signature:
            return False
        payload = f'{provider_order_id}|{provider_payment_id}'.encode('utf-8')
        expected = hmac.new(
            self.key_secret.encode('utf-8'),
            payload,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)

    def verify_webhook_signature(self, *, raw_body: bytes, signature: str) -> bool:
        if not self.webhook_secret:
            raise ImproperlyConfigured('RAZORPAY_WEBHOOK_SECRET is required for Razorpay webhooks.')
        if not raw_body or not signature:
            return False
        expected = hmac.new(
            self.webhook_secret.encode('utf-8'),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)

    def refund_payment(
        self,
        *,
        provider_payment_id: str,
        amount: Decimal,
        idempotency_key: str,
        notes: dict | None = None,
    ) -> dict:
        if not provider_payment_id:
            raise PaymentGatewayError('Missing Razorpay payment ID for refund.')
        res = self._request(
            'POST',
            f'/payments/{provider_payment_id}/refund',
            payload={
                'amount': _to_paise(amount),
                'speed': 'normal',
                'notes': notes or {},
            },
            extra_headers={'X-Razorpay-Idempotency': idempotency_key},
        )
        return {
            'provider_refund_id': res['id'],
            'status': 'processed',
            'amount_paise': res.get('amount', _to_paise(amount)),
        }


def get_payment_adapter(provider_name: str | None = None) -> PaymentGatewayAdapter:
    provider = (provider_name or getattr(settings, 'PAYMENT_PROVIDER', 'sandbox')).strip().lower()
    if provider == 'sandbox':
        return SandboxPaymentAdapter()
    if provider == 'razorpay':
        return RazorpayGatewayAdapter()
    raise ValidationError(f'Unsupported payment provider: {provider}')


class PaymentService:
    """Orchestrates payment initiation, signature verification, webhooks, and two-phase refunds."""

    HOSTED_TOKEN_SALT = 'farmket.payment.hosted_checkout'
    INVOICE_TOKEN_SALT = 'farmket.invoice.download'

    @staticmethod
    def create_hosted_checkout_token(provider_order_id: str, buyer_id: int) -> str:
        signer = TimestampSigner(salt=PaymentService.HOSTED_TOKEN_SALT)
        return signer.sign(f'{provider_order_id}:{buyer_id}')

    @staticmethod
    def verify_hosted_checkout_token(token: str, provider_order_id: str, max_age: int = 900) -> int | None:
        signer = TimestampSigner(salt=PaymentService.HOSTED_TOKEN_SALT)
        try:
            raw = signer.unsign(token, max_age=max_age)
            token_order_id, buyer_id_str = raw.rsplit(':', 1)
            if token_order_id != provider_order_id:
                return None
            return int(buyer_id_str)
        except (BadSignature, SignatureExpired, ValueError):
            return None

    @staticmethod
    def create_invoice_download_token(order_id: int, user_id: int) -> str:
        signer = TimestampSigner(salt=PaymentService.INVOICE_TOKEN_SALT)
        return signer.sign(f'{order_id}:{user_id}')

    @staticmethod
    def verify_invoice_download_token(token: str, order_id: int, max_age: int = 120) -> int | None:
        signer = TimestampSigner(salt=PaymentService.INVOICE_TOKEN_SALT)
        try:
            raw = signer.unsign(token, max_age=max_age)
            token_order_id, user_id_str = raw.split(':', 1)
            if int(token_order_id) != int(order_id):
                return None
            return int(user_id_str)
        except (BadSignature, SignatureExpired, ValueError):
            return None

    @staticmethod
    def build_payment_session(order, tx, request=None) -> dict:
        token = PaymentService.create_hosted_checkout_token(tx.provider_order_id, order.buyer_id)
        hosted_path = f'/api/orders/payments/hosted-checkout/{tx.provider_order_id}/?token={token}'
        hosted_url = request.build_absolute_uri(hosted_path) if request else hosted_path
        return {
            'provider': tx.provider,
            'transaction_id': tx.id,
            'order_id': order.id,
            'order_number': order.order_number,
            'provider_order_id': tx.provider_order_id,
            'amount': str(tx.amount),
            'amount_paise': _to_paise(tx.amount),
            'currency': tx.currency,
            'key_id': tx.metadata.get('key_id', ''),
            'sandbox_mode': tx.provider == 'sandbox',
            'hosted_checkout_url': hosted_url,
            'hosted_checkout_token': token,
        }

    @staticmethod
    def create_gateway_attempt_for_order(order, actor):
        """
        Allocate an upstream payment order via the configured adapter and persist a
        PaymentTransaction with status='created'. Raises on configuration/sandbox lockout errors.
        """
        from orders.models import PaymentTransaction

        adapter = get_payment_adapter()
        currency = getattr(settings, 'PAYMENT_CURRENCY', 'INR')
        idempotency_key = f'pay_{order.id}_{uuid.uuid4().hex[:16]}'
        gateway_order = adapter.create_order(
            amount=order.total_amount,
            currency=currency,
            receipt=order.order_number,
            idempotency_key=idempotency_key,
            notes={'order_id': str(order.id), 'order_number': order.order_number},
        )

        # Supersede stale uncompleted attempts on this order
        PaymentTransaction.objects.filter(
            order=order,
            status='created',
        ).update(status='cancelled')

        tx = PaymentTransaction.objects.create(
            order=order,
            buyer=actor,
            provider=adapter.provider_name,
            payment_method=order.payment_method,
            provider_order_id=gateway_order['provider_order_id'],
            amount=order.total_amount,
            currency=gateway_order['currency'],
            status='created',
            idempotency_key=idempotency_key,
            metadata={'key_id': gateway_order.get('key_id', '')},
        )
        return tx

    @staticmethod
    def retry_order_payment(order_id: int, actor, request=None) -> tuple:
        from orders.models import Order

        order = Order.objects.get(pk=order_id)
        if order.buyer_id != actor.id:
            raise PermissionDenied('Only the buyer who placed this order can retry payment.')
        if order.payment_method not in ('online', 'upi'):
            raise ValidationError('Payment retry is only applicable to online and UPI orders.')
        if order.status in ('cancelled', 'delivered'):
            raise ValidationError(f'Cannot pay for an order that is already {order.status}.')
        if order.payment_status in ('paid', 'partially_refunded', 'refunded'):
            raise ValidationError('This order has already been paid.')

        # Create upstream order before taking row lock if remote gateway is used
        adapter = get_payment_adapter()
        currency = getattr(settings, 'PAYMENT_CURRENCY', 'INR')
        idempotency_key = f'pay_{order.id}_{uuid.uuid4().hex[:16]}'
        gateway_order = adapter.create_order(
            amount=order.total_amount,
            currency=currency,
            receipt=order.order_number,
            idempotency_key=idempotency_key,
            notes={'order_id': str(order.id), 'order_number': order.order_number},
        )

        with transaction.atomic():
            locked_order = Order.objects.select_for_update().get(pk=order_id)
            if locked_order.status in ('cancelled', 'delivered'):
                raise ValidationError(f'Cannot pay for an order that is already {locked_order.status}.')
            if locked_order.payment_status in ('paid', 'partially_refunded', 'refunded'):
                raise ValidationError('This order has already been paid.')

            from orders.models import PaymentTransaction
            PaymentTransaction.objects.filter(order=locked_order, status='created').update(status='cancelled')
            tx = PaymentTransaction.objects.create(
                order=locked_order,
                buyer=actor,
                provider=adapter.provider_name,
                payment_method=locked_order.payment_method,
                provider_order_id=gateway_order['provider_order_id'],
                amount=locked_order.total_amount,
                currency=gateway_order['currency'],
                status='created',
                idempotency_key=idempotency_key,
                metadata={'key_id': gateway_order.get('key_id', '')},
            )
            locked_order.payment_status = 'pending_payment'
            locked_order.save(update_fields=['payment_status', 'updated_at'])

        session = PaymentService.build_payment_session(locked_order, tx, request=request)
        return locked_order, tx, session

    @staticmethod
    @transaction.atomic
    def verify_payment(
        *,
        actor,
        provider_order_id: str,
        provider_payment_id: str,
        signature: str,
    ) -> tuple:
        from orders.models import Order, PaymentTransaction
        from services.invoice_service import InvoiceService

        tx_ref = PaymentTransaction.objects.filter(provider_order_id=provider_order_id).first()
        if not tx_ref:
            raise ValidationError('Payment transaction not found.')

        order = Order.objects.select_for_update().get(pk=tx_ref.order_id)
        tx = PaymentTransaction.objects.select_for_update().get(pk=tx_ref.pk)

        if actor is not None and tx.buyer_id != actor.id:
            raise PermissionDenied('You do not have permission to verify this payment.')

        # Idempotent replay guard
        if tx.status == 'paid' and tx.provider_payment_id == provider_payment_id:
            invoice = InvoiceService.ensure_invoice_for_order(order)
            return order, tx, invoice

        if order.payment_status in ('paid', 'partially_refunded', 'refunded'):
            invoice = InvoiceService.ensure_invoice_for_order(order)
            return order, tx, invoice

        if order.status == 'cancelled':
            raise ValidationError('Cannot verify payment for a cancelled order.')

        adapter = get_payment_adapter(tx.provider)
        if not adapter.verify_checkout_signature(
            provider_order_id=provider_order_id,
            provider_payment_id=provider_payment_id,
            signature=signature,
        ):
            raise ValidationError('Invalid payment signature.')

        tx.provider_payment_id = provider_payment_id
        tx.provider_signature = signature
        tx.status = 'paid'
        tx.failure_reason = ''
        tx.save(update_fields=['provider_payment_id', 'provider_signature', 'status', 'failure_reason', 'updated_at'])

        PaymentTransaction.objects.filter(order=order, status='created').exclude(pk=tx.pk).update(status='cancelled')

        order.payment_status = 'paid'
        if not order.paid_at:
            order.paid_at = timezone.now()
        order.save(update_fields=['payment_status', 'paid_at', 'updated_at'])

        invoice = InvoiceService.ensure_invoice_for_order(order)
        PaymentService._notify_payment_verified(order)
        return order, tx, invoice

    @staticmethod
    @transaction.atomic
    def mark_payment_failed(
        *,
        actor,
        provider_order_id: str,
        reason: str = '',
        cancelled_by_user: bool = False,
    ) -> tuple:
        from orders.models import Order, PaymentTransaction

        tx_ref = PaymentTransaction.objects.filter(provider_order_id=provider_order_id).first()
        if not tx_ref:
            raise ValidationError('Payment transaction not found.')

        order = Order.objects.select_for_update().get(pk=tx_ref.order_id)
        tx = PaymentTransaction.objects.select_for_update().get(pk=tx_ref.pk)

        if actor is not None and tx.buyer_id != actor.id:
            raise PermissionDenied('You do not have permission to update this payment.')

        # Do not regress a verified paid order
        if tx.status == 'paid' or order.payment_status in ('paid', 'partially_refunded', 'refunded'):
            return order, tx

        tx.status = 'cancelled' if cancelled_by_user else 'failed'
        tx.failure_reason = (reason or ('Cancelled by buyer.' if cancelled_by_user else 'Payment failed.'))[:500]
        tx.save(update_fields=['status', 'failure_reason', 'updated_at'])

        order.payment_status = 'failed'
        order.save(update_fields=['payment_status', 'updated_at'])
        if not cancelled_by_user:
            from services.notification_service import NotificationService

            NotificationService.notify_user(
                user=order.buyer,
                notification_type='payment_update',
                title=f"Payment Failed: {order.order_number}",
                message=(
                    f"Payment for order {order.order_number} could not be completed. "
                    f"Open your order to retry payment."
                ),
                content_object=order,
                data={
                    'kind': 'payment_failed',
                    'order_id': order.id,
                },
                dedupe_key=f'pay_failed_{tx.id}',
            )
        return order, tx

    @staticmethod
    def complete_sandbox_payment(
        *,
        actor,
        provider_order_id: str,
        outcome: str = 'success',
        failure_reason: str = '',
    ) -> tuple:
        ensure_sandbox_allowed()
        from orders.models import PaymentTransaction

        tx = PaymentTransaction.objects.filter(provider_order_id=provider_order_id).select_related('order').first()
        if not tx:
            raise ValidationError('Sandbox payment transaction not found.')
        if tx.provider != 'sandbox':
            raise ValidationError('Sandbox completion endpoint only accepts sandbox transactions.')
        if tx.buyer_id != actor.id:
            raise PermissionDenied('You do not have permission to complete this sandbox payment.')

        if outcome == 'success':
            adapter = SandboxPaymentAdapter()
            provider_payment_id = tx.provider_payment_id or f'sbx_pay_{uuid.uuid4().hex[:14]}'
            signature = adapter.sign_checkout_payment(
                provider_order_id=tx.provider_order_id,
                provider_payment_id=provider_payment_id,
            )
            order, updated_tx, invoice = PaymentService.verify_payment(
                actor=actor,
                provider_order_id=tx.provider_order_id,
                provider_payment_id=provider_payment_id,
                signature=signature,
            )
            return order, updated_tx, invoice

        if outcome in ('failed', 'cancelled'):
            order, updated_tx = PaymentService.mark_payment_failed(
                actor=actor,
                provider_order_id=tx.provider_order_id,
                reason=failure_reason,
                cancelled_by_user=(outcome == 'cancelled'),
            )
            return order, updated_tx, None

        raise ValidationError("Invalid sandbox outcome. Use 'success', 'failed', or 'cancelled'.")

    @staticmethod
    def handle_webhook(
        *,
        provider_name: str,
        raw_body: bytes,
        signature: str,
        event_id: str | None = None,
    ) -> dict:
        from orders.models import Order, PaymentTransaction, PaymentWebhookEvent, Refund
        from services.invoice_service import InvoiceService

        raw_bytes = raw_body or b''
        if len(raw_bytes) > 256 * 1024:
            raise ValidationError('Webhook payload exceeds maximum allowed size.')

        adapter = get_payment_adapter(provider_name)
        payload_hash = hashlib.sha256(raw_bytes).hexdigest()

        # Verify raw-body HMAC signature BEFORE JSON deserialization
        signature_valid = adapter.verify_webhook_signature(raw_body=raw_bytes, signature=signature)
        if not signature_valid:
            audit_event_id = f'invalid_{uuid.uuid4().hex[:12]}_{(event_id or payload_hash[:24])}'[:120]
            PaymentWebhookEvent.objects.create(
                provider=adapter.provider_name,
                event_id=audit_event_id,
                event_type='unverified',
                signature_valid=False,
                processed=False,
                payload_hash=payload_hash,
                error_message='Invalid webhook signature.',
            )
            raise ValidationError('Invalid webhook signature.')

        try:
            payload = json.loads((raw_bytes or b'{}').decode('utf-8'))
        except (ValueError, UnicodeDecodeError) as exc:
            raise ValidationError('Malformed webhook JSON payload.') from exc

        event_type = str(payload.get('event') or payload.get('event_type') or 'unknown')[:80]
        resolved_event_id = str(event_id or payload.get('event_id') or f'{provider_name}_{payload_hash[:40]}')[:120]

        late_cancel_refund_ids: list[int] = []
        with transaction.atomic():
            existing = PaymentWebhookEvent.objects.select_for_update().filter(event_id=resolved_event_id).first()
            if existing and existing.processed:
                return {'status': 'duplicate', 'event_id': resolved_event_id, 'processed': True}

            webhook_event = existing or PaymentWebhookEvent.objects.create(
                provider=adapter.provider_name,
                event_id=resolved_event_id,
                event_type=event_type,
                signature_valid=True,
                processed=False,
                payload_hash=payload_hash,
            )

            payment_entity = (
                payload.get('payload', {}).get('payment', {}).get('entity')
                or payload.get('payment')
                or {}
            )
            order_entity = (
                payload.get('payload', {}).get('order', {}).get('entity')
                or payload.get('order')
                or {}
            )
            refund_entity = (
                payload.get('payload', {}).get('refund', {}).get('entity')
                or payload.get('refund')
                or {}
            )

            provider_order_id = payment_entity.get('order_id') or order_entity.get('id')
            provider_payment_id = payment_entity.get('id')

            if event_type in ('payment.captured', 'order.paid') and provider_order_id:
                tx_ref = PaymentTransaction.objects.filter(provider_order_id=provider_order_id).first()
                if tx_ref:
                    order = Order.objects.select_for_update().get(pk=tx_ref.order_id)
                    tx = PaymentTransaction.objects.select_for_update().get(pk=tx_ref.pk)
                    if provider_payment_id and not tx.provider_payment_id:
                        tx.provider_payment_id = provider_payment_id
                    tx.status = 'paid'
                    tx.failure_reason = ''
                    tx.save(update_fields=['provider_payment_id', 'status', 'failure_reason', 'updated_at'])

                    PaymentTransaction.objects.filter(order=order, status='created').exclude(pk=tx.pk).update(
                        status='cancelled'
                    )

                    if order.status == 'cancelled':
                        # Payment captured on gateway after buyer cancelled locally -> auto-queue refund
                        if order.payment_status not in ('paid', 'partially_refunded', 'refunded'):
                            order.payment_status = 'paid'
                            if not order.paid_at:
                                order.paid_at = timezone.now()
                            order.save(update_fields=['payment_status', 'paid_at', 'updated_at'])
                            InvoiceService.ensure_invoice_for_order(order)
                            late_cancel_refund_ids = PaymentService.prepare_pending_refunds_for_items(
                                order,
                                list(order.items.all()),
                                None,
                                reason='Late capture received for already-cancelled order',
                            )
                            from services.notification_service import NotificationService

                            NotificationService.notify_user(
                                user=order.buyer,
                                notification_type='refund_update',
                                title=f"Refund Initiated: {order.order_number}",
                                message=(
                                    f"A late payment was captured for cancelled order {order.order_number}; "
                                    f"an automatic refund has been initiated."
                                ),
                                content_object=order,
                                data={
                                    'kind': 'late_capture_refund',
                                    'order_id': order.id,
                                },
                                dedupe_key=f'late_cap_{order.id}',
                            )
                    else:
                        # Never downgrade partially_refunded or refunded orders back to paid
                        if order.payment_status not in ('paid', 'partially_refunded', 'refunded'):
                            order.payment_status = 'paid'
                            if not order.paid_at:
                                order.paid_at = timezone.now()
                            order.save(update_fields=['payment_status', 'paid_at', 'updated_at'])
                        InvoiceService.ensure_invoice_for_order(order)
                        PaymentService._notify_payment_verified(order)

            elif event_type == 'payment.failed' and provider_order_id:
                PaymentService.mark_payment_failed(
                    actor=None,
                    provider_order_id=provider_order_id,
                    reason=str(payment_entity.get('error_description') or 'Payment failed via webhook.'),
                    cancelled_by_user=False,
                )

            elif event_type == 'refund.processed' and refund_entity:
                provider_refund_id = refund_entity.get('id')
                if provider_refund_id:
                    refund_ref = Refund.objects.filter(provider_refund_id=provider_refund_id).first()
                    if refund_ref:
                        order = Order.objects.select_for_update().get(pk=refund_ref.order_id)
                        refund = Refund.objects.select_for_update().get(pk=refund_ref.pk)
                        if refund.status != 'processed':
                            refund.status = 'processed'
                            refund.failure_reason = ''
                            refund.save(update_fields=['status', 'failure_reason', 'updated_at'])
                        PaymentService._recompute_order_refund_totals(order)
                        from services.payout_service import PayoutService
                        PayoutService.record_refund_debit_entry(refund)
                        PaymentService._notify_refund_processed(order, refund)

            webhook_event.signature_valid = True
            webhook_event.processed = True
            webhook_event.error_message = ''
            webhook_event.save(update_fields=['signature_valid', 'processed', 'error_message'])

        if late_cancel_refund_ids:
            PaymentService.execute_pending_refunds(late_cancel_refund_ids)

        return {'status': 'processed', 'event_id': resolved_event_id, 'processed': True}

    @staticmethod
    def prepare_pending_refunds_for_items(order, items, actor, reason: str = '') -> list[int]:
        """
        Phase 1 of Two-Phase Refund (called INSIDE caller's @transaction.atomic lock).
        Creates idempotent Refund(status='pending') rows without making network calls under lock.
        Returns Refund IDs to execute right after commit.
        """
        from orders.models import PaymentTransaction, Refund

        if order.payment_status not in ('paid', 'partially_refunded'):
            return []

        paid_tx = (
            PaymentTransaction.objects.filter(order=order, status='paid')
            .order_by('-created_at')
            .first()
        )
        if not paid_tx:
            return []

        already_committed_sum = (
            Refund.objects.filter(order=order)
            .exclude(status='failed')
            .aggregate(total=Sum('amount'))['total']
            or Decimal('0.00')
        )
        remaining = max(Decimal('0.00'), order.total_amount - already_committed_sum)
        if remaining <= Decimal('0.00'):
            return []

        refund_ids = []
        for item in items:
            if remaining <= Decimal('0.00'):
                break
            if Refund.objects.filter(order_item=item).exists():
                continue

            item_amount = min(Decimal(str(item.subtotal)), remaining)
            if item_amount <= Decimal('0.00'):
                continue

            idem_key = f'rfnd_item_{order.id}_{item.id}'
            refund, created = Refund.objects.get_or_create(
                idempotency_key=idem_key,
                defaults={
                    'order': order,
                    'order_item': item,
                    'payment_transaction': paid_tx,
                    'initiated_by': actor,
                    'amount': item_amount,
                    'reason': (reason or f'Order item #{item.id} cancelled')[:255],
                    'status': 'pending',
                },
            )
            if created or refund.status == 'pending':
                refund_ids.append(refund.id)
                remaining -= item_amount

        return refund_ids

    @staticmethod
    def _recompute_order_refund_totals(order):
        from orders.models import Refund
        from services.invoice_service import InvoiceService

        processed_total = (
            Refund.objects.filter(order=order, status='processed')
            .aggregate(total=Sum('amount'))['total']
            or Decimal('0.00')
        )
        capped = min(order.total_amount, processed_total)
        order.refunded_amount = capped
        if capped >= order.total_amount and order.total_amount > Decimal('0.00'):
            order.payment_status = 'refunded'
        elif capped > Decimal('0.00'):
            order.payment_status = 'partially_refunded'
        order.save(update_fields=['refunded_amount', 'payment_status', 'updated_at'])
        InvoiceService.sync_invoice_snapshot(order)

    @staticmethod
    def execute_pending_refund(refund_id: int):
        """
        Phase 2 of Two-Phase Refund: runs gateway HTTP refund outside PostgreSQL row locks,
        then records the result and updates Order.refunded_amount atomically.
        """
        from orders.models import Order, Refund

        refund_snapshot = (
            Refund.objects.select_related('payment_transaction', 'order')
            .filter(pk=refund_id)
            .first()
        )
        if not refund_snapshot or refund_snapshot.status == 'processed':
            return refund_snapshot

        tx = refund_snapshot.payment_transaction
        try:
            adapter = get_payment_adapter(tx.provider)
            result = adapter.refund_payment(
                provider_payment_id=tx.provider_payment_id or '',
                amount=refund_snapshot.amount,
                idempotency_key=refund_snapshot.idempotency_key,
                notes={'order_number': refund_snapshot.order.order_number, 'refund_id': str(refund_snapshot.id)},
            )
            with transaction.atomic():
                order = Order.objects.select_for_update().get(pk=refund_snapshot.order_id)
                refund = Refund.objects.select_for_update().get(pk=refund_snapshot.pk)
                if refund.status != 'processed':
                    refund.provider_refund_id = result.get('provider_refund_id')
                    refund.status = 'processed'
                    refund.failure_reason = ''
                    refund.save(update_fields=['provider_refund_id', 'status', 'failure_reason', 'updated_at'])
                PaymentService._recompute_order_refund_totals(order)
                from services.payout_service import PayoutService
                PayoutService.record_refund_debit_entry(refund)
                PaymentService._notify_refund_processed(order, refund)
                return refund
        except (PaymentGatewayError, ImproperlyConfigured, PermissionDenied, ValidationError) as exc:
            with transaction.atomic():
                refund = Refund.objects.select_for_update().select_related('order', 'order__buyer').get(pk=refund_snapshot.pk)
                if refund.status != 'processed':
                    refund.status = 'failed'
                    refund.failure_reason = str(exc)[:500]
                    refund.save(update_fields=['status', 'failure_reason', 'updated_at'])
                    PaymentService._notify_refund_failed(refund.order, refund)
                return refund

    @staticmethod
    def _notify_payment_verified(order):
        from services.notification_service import NotificationService

        entries = [
            {
                'user': order.buyer,
                'notification_type': 'payment_update',
                'title': f"Payment Verified: {order.order_number}",
                'message': (
                    f"Payment for order {order.order_number} is verified and your invoice is ready."
                ),
                'content_object': order,
                'data': {
                    'kind': 'payment_verified',
                    'order_id': order.id,
                    'order_number': order.order_number,
                },
                'dedupe_key': f'pay_verified_{order.id}_u{order.buyer_id}',
            }
        ]
        farmers = {item.farmer_id: item.farmer for item in order.items.select_related('farmer').all()}
        for farmer in farmers.values():
            if farmer.id == order.buyer_id:
                continue
            entries.append(
                {
                    'user': farmer,
                    'notification_type': 'order_update',
                    'title': f"New Paid Order: {order.order_number}",
                    'message': (
                        f"Payment is verified for order {order.order_number}. "
                        f"Your item(s) are ready to process."
                    ),
                    'content_object': order,
                    'data': {
                        'kind': 'payment_verified',
                        'order_id': order.id,
                        'order_number': order.order_number,
                    },
                    'dedupe_key': f'pay_verified_{order.id}_u{farmer.id}',
                }
            )
        NotificationService.notify_users_bulk(entries)

    @staticmethod
    def _notify_refund_processed(order, refund):
        from services.notification_service import NotificationService

        scope_label = 'full' if order.payment_status == 'refunded' else 'partial'
        NotificationService.notify_user(
            user=order.buyer,
            notification_type='refund_update',
            title=f"Refund Processed: {order.order_number}",
            message=(
                f"A {scope_label} refund of INR {refund.amount} has been processed "
                f"for order {order.order_number}."
            ),
            content_object=order,
            data={
                'kind': 'refund_processed',
                'order_id': order.id,
                'refund_id': refund.id,
                'status': order.payment_status,
            },
            dedupe_key=f'refund_{refund.id}_processed',
        )

    @staticmethod
    def _notify_refund_failed(order, refund):
        from services.notification_service import NotificationService

        attempt_stamp = int(refund.updated_at.timestamp() * 1_000_000) if refund.updated_at else refund.id
        entries = [
            {
                'user': order.buyer,
                'notification_type': 'refund_update',
                'title': f"Refund Delayed: {order.order_number}",
                'message': (
                    f"Your refund of INR {refund.amount} for order {order.order_number} "
                    f"encountered a gateway issue. An administrator has been alerted to retry it."
                ),
                'content_object': order,
                'data': {
                    'kind': 'refund_failed',
                    'order_id': order.id,
                    'refund_id': refund.id,
                    'status': 'failed',
                },
                'dedupe_key': f'refund_{refund.id}_failed_{attempt_stamp}_u{order.buyer_id}',
                'send_push': True,
            }
        ]
        for admin_user in NotificationService.get_active_admin_users():
            if admin_user.id == order.buyer_id:
                continue
            entries.append(
                {
                    'user': admin_user,
                    'notification_type': 'refund_update',
                    'title': f"Refund Retry Needed: {order.order_number}",
                    'message': (
                        f"Refund #{refund.id} (INR {refund.amount}) for order {order.order_number} "
                        f"failed on the gateway and requires Admin retry."
                    ),
                    'content_object': order,
                    'data': {
                        'kind': 'refund_failed',
                        'order_id': order.id,
                        'refund_id': refund.id,
                        'status': 'failed',
                    },
                    'dedupe_key': f'refund_{refund.id}_failed_{attempt_stamp}_u{admin_user.id}',
                    'send_push': False,
                }
            )
        NotificationService.notify_users_bulk(entries)

    @staticmethod
    def execute_pending_refunds(refund_ids: list[int]):
        for refund_id in refund_ids:
            PaymentService.execute_pending_refund(refund_id)

    @staticmethod
    def retry_failed_refund(refund_id: int, actor):
        from accounts.permissions import is_admin_user
        from orders.models import Refund

        if not is_admin_user(actor):
            raise PermissionDenied('Only administrators can retry failed refunds.')

        with transaction.atomic():
            refund = Refund.objects.select_for_update().get(pk=refund_id)
            if refund.status == 'processed':
                raise ValidationError('This refund has already been processed.')
            if refund.status != 'failed':
                raise ValidationError('Only failed refunds can be retried.')
            refund.status = 'pending'
            refund.initiated_by = actor
            refund.save(update_fields=['status', 'initiated_by', 'updated_at'])

        return PaymentService.execute_pending_refund(refund_id)
