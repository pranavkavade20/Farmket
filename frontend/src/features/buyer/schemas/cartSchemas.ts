import * as z from 'zod';
import type { AppIconName } from '@/components/icons';
import type { CartItemDetail } from '@/features/orders/services/orderService';
import { parseNumericValue } from '../../../lib/utils/format.ts';

export type PaymentMethod = 'cod' | 'upi' | 'online';
export type BasketFilterMode = 'all' | 'regular' | 'prebooking';

export const checkoutSchema = z.object({
  delivery_address: z
    .string()
    .trim()
    .min(8, 'Enter a complete delivery address (at least 8 characters, including street and PIN code)')
    .max(500, 'Delivery address must be 500 characters or fewer'),
  payment_method: z.enum(['cod', 'upi', 'online']),
  notes: z
    .string()
    .trim()
    .max(500, 'Delivery instructions must be 500 characters or fewer'),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  desc: string;
  clarification: string;
  icon: AppIconName;
}[] = [
  {
    id: 'cod',
    label: 'Cash on Delivery',
    shortLabel: 'Cash on Delivery',
    desc: 'Pay cash on delivery; invoice generated on confirmation',
    clarification:
      'Orders are submitted immediately and settled upon delivery. Your final PDF invoice is generated automatically once delivery and collection are confirmed.',
    icon: 'wallet',
  },
  {
    id: 'upi',
    label: 'UPI Payment',
    shortLabel: 'UPI Payment',
    desc: 'Instant verification with automatic PDF invoice',
    clarification:
      'Opens the Farmket payment gateway (Sandbox in dev/test, Razorpay when configured) right after order creation and issues your PDF invoice upon verification.',
    icon: 'smartphone',
  },
  {
    id: 'online',
    label: 'Online Payment',
    shortLabel: 'Online Payment',
    desc: 'Card / NetBanking via verified payment gateway',
    clarification:
      'Opens the Farmket payment gateway (Sandbox in dev/test, Razorpay when configured) right after order creation and issues your PDF invoice upon verification.',
    icon: 'credit-card',
  },
];

export const TRUST_BADGES: { icon: AppIconName; top: string; bottom: string }[] = [
  { icon: 'shield-check', top: 'Direct Producer', bottom: 'Orders' },
  { icon: 'truck', top: 'Farm-Direct', bottom: 'Coordination' },
  { icon: 'verified', top: 'Transparent', bottom: 'Unit Pricing' },
];

export const POPULAR_CATEGORIES = [
  { label: 'Fresh Vegetables', cat: 'Vegetables' },
  { label: 'Seasonal Fruits', cat: 'Fruits' },
  { label: 'Organic Grains', cat: 'Grains' },
  { label: 'Fresh Herbs', cat: 'Herbs' },
];

export interface CartSummary {
  totalAmount: number;
  totalUnits: number;
  itemCount: number;
  regularCount: number;
  prebookingCount: number;
  hasPrebooking: boolean;
  hasRegular: boolean;
  isMixedBasket: boolean;
}

export function summarizeCartItems(items: CartItemDetail[]): CartSummary {
  let totalAmount = 0;
  let totalUnits = 0;
  let regularCount = 0;
  let prebookingCount = 0;

  for (const item of items) {
    totalAmount += parseNumericValue(item.subtotal);
    totalUnits += Math.max(0, Number(item.quantity) || 0);
    if (item.is_prebooking) {
      prebookingCount += 1;
    } else {
      regularCount += 1;
    }
  }

  return {
    totalAmount,
    totalUnits,
    itemCount: items.length,
    regularCount,
    prebookingCount,
    hasPrebooking: prebookingCount > 0,
    hasRegular: regularCount > 0,
    isMixedBasket: regularCount > 0 && prebookingCount > 0,
  };
}

export function filterCartItemsByMode(
  items: CartItemDetail[],
  mode: BasketFilterMode
): CartItemDetail[] {
  if (mode === 'prebooking') {
    return items.filter((item) => Boolean(item.is_prebooking));
  }
  if (mode === 'regular') {
    return items.filter((item) => !item.is_prebooking);
  }
  return items;
}

export function getCartItemMaxQuantity(item: CartItemDetail): number | null {
  if (item.is_prebooking) {
    return null;
  }
  const stock = Number(item.product_details?.stock_quantity ?? 0);
  return stock > 0 ? stock : 0;
}
