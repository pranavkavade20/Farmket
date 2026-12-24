function resolveIntlTag(locale?: string | null): string {
  if (locale === 'hi' || locale === 'hi-IN') return 'hi-IN';
  if (locale === 'mr' || locale === 'mr-IN') return 'mr-IN';
  return 'en-IN';
}

/**
 * Formats a numeric value or numeric string into Indian Rupee format (₹).
 * Matches the Web frontend `fmt` utility while preserving Latin numerals across locales.
 */
export function formatCurrency(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || amount === '') return '₹0';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '₹0';

  // Always use en-IN grouping (lakh/crore: ₹1,25,000) across en/hi/mr because
  // CLDR mr-IN defaults to Western 3-digit grouping in Node/ICU.
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    numberingSystem: 'latn',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Formats an ISO date string into standard human-readable format.
 * Example: '15 Aug 2026'
 */
export function formatDate(
  dateString: string | undefined | null,
  locale?: string | null
): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(resolveIntlTag(locale), {
      numberingSystem: 'latn',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

/**
 * Formats time from ISO string.
 * Example: '10:30 AM'
 */
export function formatTime(
  dateString: string | undefined | null,
  locale?: string | null
): string {
  if (!dateString) return '';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(resolveIntlTag(locale), {
      numberingSystem: 'latn',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
