import React, { useState } from 'react';
import { toast } from 'sonner';
import { Alert, AppIcon, Badge, Button, Modal } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { extractApiErrorMessage, formatCurrencyINR } from '@/lib/utils';
import type { Order, PaymentSession } from '@/types';
import { orderService } from '../services/orderService';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface PaymentGatewayModalProps {
  session: PaymentSession | null;
  onClose: () => void;
  onSuccess: (updatedOrder: Order) => void;
  onFailureOrCancel: (updatedOrder?: Order) => void;
}

/**
 * Payment gateway launcher supporting local Sandbox simulation (dev/test) and
 * live Razorpay Checkout JS integration without rewriting checkout or order views.
 */
export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  session,
  onClose,
  onSuccess,
  onFailureOrCancel,
}) => {
  const { t, locale } = useI18n();
  const [busyAction, setBusyAction] = useState<'success' | 'failed' | 'cancelled' | 'razorpay' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!session) return null;

  const handleSandboxOutcome = async (outcome: 'success' | 'failed' | 'cancelled') => {
    setBusyAction(outcome);
    setErrorMsg(null);
    try {
      const res = await orderService.completeSandboxPayment({
        provider_order_id: session.provider_order_id,
        outcome,
        failure_reason:
          outcome === 'failed'
            ? 'Simulated gateway failure during sandbox verification.'
            : undefined,
      });

      if (outcome === 'success') {
        toast.success(
          t('payments.gateway.verifiedInvoiceToast', 'Payment verified and invoice generated.')
        );
        onSuccess(res.order);
      } else {
        toast.warning(
          outcome === 'cancelled'
            ? t(
                'payments.gateway.cancelledToast',
                'Payment cancelled. You can retry from Order Details.'
              )
            : t(
                'payments.gateway.failedToast',
                'Payment failed. Please retry from Order Details.'
              )
        );
        onFailureOrCancel(res.order);
      }
    } catch (err) {
      const msg = extractApiErrorMessage(
        err,
        t('payments.gateway.sandboxError', 'Unable to process sandbox payment.')
      );
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleLaunchRazorpay = async () => {
    setBusyAction('razorpay');
    setErrorMsg(null);
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setBusyAction(null);
      setErrorMsg(
        t(
          'payments.gateway.sdkLoadError',
          'Failed to load Razorpay Checkout SDK. Check your connection and try again.'
        )
      );
      return;
    }

    const rzp = new window.Razorpay({
      key: session.key_id,
      amount: session.amount_paise,
      currency: session.currency,
      name: 'Farmket',
      description: `Order ${session.order_number}`,
      order_id: session.provider_order_id,
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verified = await orderService.verifyPayment({
            provider_order_id: response.razorpay_order_id,
            provider_payment_id: response.razorpay_payment_id,
            provider_signature: response.razorpay_signature,
          });
          toast.success(
            t('payments.gateway.verifiedIssuedToast', 'Payment verified and invoice issued.')
          );
          onSuccess(verified.order);
        } catch (err) {
          setErrorMsg(
            extractApiErrorMessage(
              err,
              t('payments.gateway.signatureError', 'Signature verification failed.')
            )
          );
        } finally {
          setBusyAction(null);
        }
      },
      modal: {
        ondismiss: async () => {
          try {
            const failed = await orderService.failPayment({
              provider_order_id: session.provider_order_id,
              reason: 'Checkout dismissed by buyer.',
              cancelled: true,
            });
            onFailureOrCancel(failed.order);
          } catch {
            onFailureOrCancel();
          } finally {
            setBusyAction(null);
          }
        },
      },
      theme: { color: '#16C85A' },
    });
    rzp.open();
  };

  return (
    <Modal
      isOpen={Boolean(session)}
      onClose={busyAction ? () => undefined : onClose}
      closeOnBackdropClick={false}
      size="sm"
      title={
        session.sandbox_mode
          ? t('payments.gateway.sandboxTitle', 'Sandbox Payment Gateway')
          : t('payments.gateway.razorpayTitle', 'Complete Razorpay Payment')
      }
      description={t('payments.gateway.orderDescription', {
        orderNumber: session.order_number,
      })}
    >
      <div className="space-y-[var(--space-4)]">
        <div className="p-[var(--space-4)] rounded-[var(--radius-card)] bg-primary-container border border-outline-variant space-y-[var(--space-2)]">
          <div className="flex items-center justify-between gap-2">
            <span className="type-caption uppercase tracking-wider text-on-primary-container font-medium">
              {t('payments.gateway.amountPayable', 'Amount Payable')}
            </span>
            <Badge variant={session.sandbox_mode ? 'warning' : 'brand'} size="sm" autoIcon={false}>
              {session.sandbox_mode
                ? t('payments.gateway.sandboxBadge', 'SANDBOX MODE')
                : t('payments.gateway.razorpayBadge', 'RAZORPAY SECURE')}
            </Badge>
          </div>
          <p className="type-display text-on-primary-container tabular-nums m-0">
            {formatCurrencyINR(session.amount, { locale })}
          </p>
          <p className="type-caption text-on-primary-container/80 m-0 break-all">
            {t('payments.gateway.gatewayOrderRef', { ref: session.provider_order_id })}
          </p>
        </div>

        {errorMsg && <Alert variant="danger">{errorMsg}</Alert>}

        {session.sandbox_mode ? (
          <>
            <Alert variant="info">
              {t(
                'payments.gateway.sandboxInfo',
                'No real money is charged in Sandbox mode. Choose an outcome to test server signature verification, invoice issuance, and retry flows.'
              )}
            </Alert>
            <div className="flex flex-col gap-[var(--space-2)]">
              <Button
                variant="primary"
                size="lg"
                isLoading={busyAction === 'success'}
                disabled={Boolean(busyAction)}
                onClick={() => handleSandboxOutcome('success')}
                leftIcon={<AppIcon name="check-circle" size="sm" />}
              >
                {t('payments.gateway.simulateSuccessBtn', 'Simulate Payment Success')}
              </Button>
              <Button
                variant="danger"
                size="md"
                isLoading={busyAction === 'failed'}
                disabled={Boolean(busyAction)}
                onClick={() => handleSandboxOutcome('failed')}
                leftIcon={<AppIcon name="alert-circle" size="sm" />}
              >
                {t('payments.gateway.simulateFailureBtn', 'Simulate Payment Failure')}
              </Button>
              <Button
                variant="ghost"
                size="md"
                isLoading={busyAction === 'cancelled'}
                disabled={Boolean(busyAction)}
                onClick={() => handleSandboxOutcome('cancelled')}
              >
                {t('payments.gateway.cancelPayLaterBtn', 'Cancel & Pay Later')}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-[var(--space-3)]">
            <Button
              variant="primary"
              size="lg"
              isLoading={busyAction === 'razorpay'}
              disabled={Boolean(busyAction)}
              onClick={handleLaunchRazorpay}
              leftIcon={<AppIcon name="shield-check" size="sm" />}
            >
              {t('payments.gateway.payWithRazorpayBtn', 'Pay with Razorpay')}
            </Button>
            <Button
              variant="ghost"
              size="md"
              disabled={Boolean(busyAction)}
              onClick={() => onFailureOrCancel()}
            >
              {t('payments.gateway.payLaterFromDetailsBtn', 'Pay Later from Order Details')}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
