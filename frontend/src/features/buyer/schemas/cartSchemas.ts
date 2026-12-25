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
    .min(8, 'checkout.addressMinError')
    .max(500, 'checkout.addressMaxError'),
  payment_method: z.enum(['cod', 'upi', 'online']),
  notes: z
    .string()
    .trim()
    .max(500, 'checkout.notesMaxError'),
  delivery_slot_id: z.number().int().positive().nullable().optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  labelKey: string;
  shortLabel: string;
  desc: string;
  descKey: string;
  clarification: string;
  clarificationKey: string;
  icon: AppIconName;
}[] = [
  {
    id: 'cod',
    label: 'Cash on Delivery',
    labelKey: 'payments.methodCod',
    shortLabel: 'Cash on Delivery',
    desc: 'Pay cash on delivery; invoice generated on confirmation',
    descKey: 'payments.codDesc',
    clarification:
      'Orders are submitted immediately and settled upon delivery. Your final PDF invoice is generated automatically once delivery and collection are confirmed.',
    clarificationKey: 'payments.codClarification',
    icon: 'wallet',
  },
  {
    id: 'upi',
    label: 'UPI Payment',
    labelKey: 'payments.methodUpi',
    shortLabel: 'UPI Payment',
    desc: 'Instant verification with automatic PDF invoice',
    descKey: 'payments.upiDesc',
    clarification:
      'Opens the Farmket payment gateway (Sandbox in dev/test, Razorpay when configured) right after order creation and issues your PDF invoice upon verification.',
    clarificationKey: 'payments.gatewayClarification',
    icon: 'smartphone',
  },
  {
    id: 'online',
    label: 'Online Payment',
    labelKey: 'payments.methodOnline',
    shortLabel: 'Online Payment',
    desc: 'Card / NetBanking via verified payment gateway',
    descKey: 'payments.onlineDesc',
    clarification:
      'Opens the Farmket payment gateway (Sandbox in dev/test, Razorpay when configured) right after order creation and issues your PDF invoice upon verification.',
    clarificationKey: 'payments.gatewayClarification',
    icon: 'credit-card',
  },
];

export const TRUST_BADGES: {
  icon: AppIconName;
  top: string;
  topKey: string;
  bottom: string;
  bottomKey: string;
}[] = [
  { icon: 'shield-check', top: 'Direct Producer', topKey: 'cart.trustDirectTop', bottom: 'Orders', bottomKey: 'cart.trustDirectBottom' },
  { icon: 'truck', top: 'Farm-Direct', topKey: 'cart.trustCoordTop', bottom: 'Coordination', bottomKey: 'cart.trustCoordBottom' },
  { icon: 'verified', top: 'Transparent', topKey: 'cart.trustPriceTop', bottom: 'Unit Pricing', bottomKey: 'cart.trustPriceBottom' },
];

export const POPULAR_CATEGORIES = [
  { label: 'Fresh Vegetables', labelKey: 'cart.catFreshVeg', cat: 'Vegetables' },
  { label: 'Seasonal Fruits', labelKey: 'cart.catSeasonalFruits', cat: 'Fruits' },
  { label: 'Organic Grains', labelKey: 'cart.catOrganicGrains', cat: 'Grains' },
  { label: 'Fresh Herbs', labelKey: 'cart.catFreshHerbs', cat: 'Herbs' },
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
