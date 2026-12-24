import type { TranslateFn } from './I18nContext';

const CROP_STAGE_KEYS: Record<string, string> = {
  PLANTED: 'crops.planted',
  GROWING: 'crops.growing',
  NEAR_HARVEST: 'crops.nearHarvest',
  HARVESTED: 'crops.harvested',
};

const ORDER_STATUS_KEYS: Record<string, string> = {
  pending: 'orders.pending',
  confirmed: 'orders.confirmed',
  processing: 'orders.processing',
  shipped: 'orders.shipped',
  delivered: 'orders.delivered',
  cancelled: 'orders.cancelled',
};

const PAYMENT_STATUS_KEYS: Record<string, string> = {
  unpaid: 'payments.unpaid',
  legacy_unverified: 'payments.legacyUnverified',
  cod_pending: 'payments.codPending',
  pending_payment: 'payments.pendingPayment',
  authorized: 'payments.authorized',
  paid: 'payments.paid',
  failed: 'payments.failed',
  partially_refunded: 'payments.partiallyRefunded',
  refunded: 'payments.refunded',
};

const PAYMENT_METHOD_KEYS: Record<string, string> = {
  cod: 'payments.methodCod',
  upi: 'payments.methodUpi',
  online: 'payments.methodOnline',
};

const REFUND_STATUS_KEYS: Record<string, string> = {
  pending: 'payments.refundPending',
  processed: 'payments.refundProcessed',
  failed: 'payments.refundFailed',
};

const RESERVATION_STATUS_KEYS: Record<string, string> = {
  PENDING: 'reservations.pending',
  CONFIRMED: 'reservations.confirmed',
  CANCELLED: 'reservations.cancelled',
  COMPLETED: 'reservations.completed',
  REJECTED: 'reservations.rejected',
};

const VERIFICATION_STATUS_KEYS: Record<string, string> = {
  pending: 'verification.pending',
  verified: 'verification.verified',
  rejected: 'verification.rejected',
};

const ROLE_KEYS: Record<string, string> = {
  buyer: 'roles.buyer',
  farmer: 'roles.farmer',
  admin: 'roles.admin',
};

const UNIT_KEYS: Record<string, string> = {
  kg: 'units.kg',
  g: 'units.g',
  l: 'units.l',
  ml: 'units.ml',
  unit: 'units.unit',
  dozen: 'units.dozen',
  quintal: 'units.quintal',
  ton: 'units.ton',
  box: 'units.box',
  bunch: 'units.bunch',
};

const GRADE_KEYS: Record<string, string> = {
  a: 'grades.a',
  b: 'grades.b',
  c: 'grades.c',
  'grade a': 'grades.a',
  'grade b': 'grades.b',
  'grade c': 'grades.c',
  premium: 'grades.premium',
};

function mapLabel(
  t: TranslateFn,
  table: Record<string, string>,
  raw: string | null | undefined,
  caseMode: 'upper' | 'lower' = 'lower'
): string {
  if (!raw) return '';
  const key = caseMode === 'upper' ? raw.toUpperCase() : raw.toLowerCase();
  const translationKey = table[key];
  return translationKey ? t(translationKey, raw) : raw;
}

export const getCropStageLabel = (t: TranslateFn, stage?: string | null) =>
  mapLabel(t, CROP_STAGE_KEYS, stage, 'upper');

export const getOrderStatusLabel = (t: TranslateFn, status?: string | null) =>
  mapLabel(t, ORDER_STATUS_KEYS, status, 'lower');

export const getPaymentStatusLabel = (t: TranslateFn, status?: string | null) =>
  mapLabel(t, PAYMENT_STATUS_KEYS, status, 'lower');

export const getPaymentMethodLabel = (t: TranslateFn, method?: string | null) =>
  mapLabel(t, PAYMENT_METHOD_KEYS, method, 'lower');

export const getRefundStatusLabel = (t: TranslateFn, status?: string | null) =>
  mapLabel(t, REFUND_STATUS_KEYS, status, 'lower');

export const getReservationStatusLabel = (t: TranslateFn, status?: string | null) =>
  mapLabel(t, RESERVATION_STATUS_KEYS, status, 'upper');

export const getVerificationStatusLabel = (t: TranslateFn, status?: string | null) =>
  mapLabel(t, VERIFICATION_STATUS_KEYS, status, 'lower');

export const getRoleLabel = (t: TranslateFn, role?: string | null) =>
  mapLabel(t, ROLE_KEYS, role, 'lower');

export const getUnitLabel = (t: TranslateFn, unit?: string | null) =>
  mapLabel(t, UNIT_KEYS, unit?.trim(), 'lower');

export const getGradeLabel = (t: TranslateFn, grade?: string | null) =>
  mapLabel(t, GRADE_KEYS, grade?.trim(), 'lower');
