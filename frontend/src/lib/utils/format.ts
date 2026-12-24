/**
 * Canonical commerce, numeric, and temporal formatters.
 * Pair formatted currency/quantity strings with `.tabular-nums` in numeric layouts.
 */

const INR_FORMATTER_CACHE = new Map<string, Intl.NumberFormat>();

function resolveIntlTag(locale?: string | null): string {
  if (locale === 'hi' || locale === 'hi-IN') return 'hi-IN';
  if (locale === 'mr' || locale === 'mr-IN') return 'mr-IN';
  return 'en-IN';
}

function getInrFormatter(maximumFractionDigits: number): Intl.NumberFormat {
  const cacheKey = `en-IN:${maximumFractionDigits}`;
  let formatter = INR_FORMATTER_CACHE.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      numberingSystem: 'latn',
      maximumFractionDigits,
    });
    INR_FORMATTER_CACHE.set(cacheKey, formatter);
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
  options: { maximumFractionDigits?: number; compact?: boolean; locale?: string | null } = {}
): string {
  const { maximumFractionDigits = 0, compact = false } = options;
  const amount = parseNumericValue(value);

  // Always use en-IN grouping (lakh/crore: ₹1,25,000) across en/hi/mr because
  // CLDR mr-IN defaults to Western 3-digit grouping in Node/ICU.
  if (compact) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      numberingSystem: 'latn',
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
    numberingSystem: 'latn',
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
  },
  locale?: string | null
): string {
  if (!dateInput) return '—';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(resolveIntlTag(locale), {
    numberingSystem: 'latn',
    ...options,
  });
}

export function formatRelativeTime(
  dateInput: string | Date | null | undefined,
  options?: {
    locale?: string | null;
    t?: (key: string, varsOrFallback?: Record<string, string | number> | string, fallback?: string) => string;
  }
): string {
  if (!dateInput) return '';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const translate = options?.t;
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) {
    return translate ? translate('relativeTime.justNow', 'Just now') : 'Just now';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return translate
      ? translate('relativeTime.minutesAgo', { count: diffMinutes }, `${diffMinutes}m ago`)
      : `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return translate
      ? translate('relativeTime.hoursAgo', { count: diffHours }, `${diffHours}h ago`)
      : `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return translate
      ? translate('relativeTime.daysAgo', { count: diffDays }, `${diffDays}d ago`)
      : `${diffDays}d ago`;
  }
  return formatDate(date, { month: 'short', day: 'numeric' }, options?.locale);
}
