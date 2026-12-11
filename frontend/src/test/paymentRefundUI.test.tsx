import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentGatewayModal } from '@/features/orders/components/PaymentGatewayModal';
import { orderService } from '@/features/orders/services/orderService';
import type { Order, PaymentSession } from '@/types';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

const sampleOrder: Order = {
  id: 77,
  order_number: 'ORD-0077',
  buyer: 20,
  status: 'pending',
  payment_method: 'online',
  payment_status: 'paid',
  total_amount: '450.00',
  delivery_address: 'Pune',
  items: [],
  created_at: '2026-12-10T10:00:00Z',
  updated_at: '2026-12-10T10:00:00Z',
};

const sandboxSession: PaymentSession = {
  provider: 'sandbox',
  transaction_id: 1,
  order_id: 77,
  order_number: 'ORD-0077',
  provider_order_id: 'sbx_order_test123',
  amount: '450.00',
  amount_paise: 45000,
  currency: 'INR',
  key_id: '',
  sandbox_mode: true,
  hosted_checkout_url: '',
  hosted_checkout_token: '',
};

describe('PaymentGatewayModal UI States', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('handles Sandbox payment simulation success cleanly', async () => {
    const completeSpy = vi.spyOn(orderService, 'completeSandboxPayment').mockResolvedValue({
      status: 'paid',
      order: sampleOrder,
      transaction: {
        id: 1,
        order: 77,
        provider: 'sandbox',
        payment_method: 'online',
        provider_order_id: 'sbx_order_test123',
        amount: '450.00',
        currency: 'INR',
        status: 'paid',
        created_at: '2026-12-10T10:00:00Z',
        updated_at: '2026-12-10T10:00:00Z',
      },
      invoice: null,
    });
    const onSuccess = vi.fn();
    const onFailureOrCancel = vi.fn();

    render(
      <PaymentGatewayModal
        session={sandboxSession}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onFailureOrCancel={onFailureOrCancel}
      />
    );

    expect(screen.getByText('SANDBOX MODE')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Simulate Payment Success/i }));

    await waitFor(() => {
      expect(completeSpy).toHaveBeenCalledWith({
        provider_order_id: 'sbx_order_test123',
        outcome: 'success',
        failure_reason: undefined,
      });
      expect(onSuccess).toHaveBeenCalledWith(sampleOrder);
    });
  });

  it('surfaces inline gateway error alerts when sandbox completion fails', async () => {
    vi.spyOn(orderService, 'completeSandboxPayment').mockRejectedValue({
      response: { data: { error: 'Gateway verification temporarily unavailable.' } },
    });

    render(
      <PaymentGatewayModal
        session={sandboxSession}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onFailureOrCancel={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Simulate Payment Failure/i }));

    expect(
      await screen.findByText(/Gateway verification temporarily unavailable\./i)
    ).toBeInTheDocument();
  });
});
