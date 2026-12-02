/**
 * Canonical commerce, numeric, and temporal formatters.
 * Pair formatted currency/quantity strings with `.tabular-nums` in numeric layouts.
 */

const INR_FORMATTER_CACHE = new Map<number, Intl.NumberFormat>();

function getInrFormatter(maximumFractionDigits: number): Intl.NumberFormat {
  let formatter = INR_FORMATTER_CACHE.get(maximumFractionDigits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits,
    });
    INR_FORMATTER_CACHE.set(maximumFractionDigits, formatter);
  }
  return formatter;
}

export function parseNumericValue(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const parsed = typeof value === 'string' ? parseFloat(value) : value;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatCurrencyINR(
  value: number | string | null | undefined,
  options: { maximumFractionDigits?: number; compact?: boolean } = {}
): string {
  const { maximumFractionDigits = 0, compact = false } = options;
  const amount = parseNumericValue(value);

  if (compact) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }

  return getInrFormatter(maximumFractionDigits).format(amount);
}

export function formatNumber(
  value: number | string | null | undefined,
  maximumFractionDigits = 2
): string {
  const numeric = parseNumericValue(value);
  return numeric.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });
}

export function formatQuantity(
  quantity: number | string | null | undefined,
  unit?: string | null
): string {
  if (quantity === null || quantity === undefined || quantity === '') {
    return unit ? `0 ${unit}` : '0';
  }
  const formatted = formatNumber(quantity, 2);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDate(
  dateInput: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }
): string {
  if (!dateInput) return '—';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', options);
}

export function formatRelativeTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date, { month: 'short', day: 'numeric' });
}
