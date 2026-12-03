import { formatCurrencyINR, formatDate, formatNumber } from '../../lib/utils/format.ts';

/**
 * Unified theme-reactive chart tokens synchronized with CSS custom properties
 * in `styles/tokens.css` (Light & Dark themes).
 */
export const CHART_SERIES_COLORS = [
  'var(--color-chart-1)',
  'var(--color-chart-2)',
  'var(--color-chart-3)',
  'var(--color-chart-4)',
  'var(--color-chart-5)',
] as const;

export const CHART_AXIS_TICK_STYLE = {
  fontSize: 12,
  fontFamily: 'var(--font-sans)',
  fill: 'var(--color-on-surface-variant)',
} as const;

export const CHART_AXIS_LABEL_TICK_STYLE = {
  fontSize: 12,
  fontFamily: 'var(--font-sans)',
  fill: 'var(--color-on-surface)',
} as const;

export const CHART_GRID_PROPS = {
  strokeDasharray: '3 3',
  stroke: 'var(--color-outline-variant)',
  strokeOpacity: 0.55,
  vertical: false,
} as const;

export const CHART_VERTICAL_GRID_PROPS = {
  strokeDasharray: '3 3',
  horizontal: false,
  vertical: true,
  stroke: 'var(--color-outline-variant)',
  strokeOpacity: 0.55,
} as const;

export const CHART_BAR_CURSOR = {
  fill: 'var(--color-surface-variant)',
  opacity: 0.4,
} as const;

export const CHART_LINE_CURSOR = {
  stroke: 'var(--color-primary)',
  strokeWidth: 1,
  strokeDasharray: '3 3',
} as const;

export const CHART_LEGEND_STYLE = {
  paddingBottom: '12px',
  fontSize: '12px',
  fontFamily: 'var(--font-sans)',
  color: 'var(--color-on-surface-variant)',
} as const;

export type AnalyticsDateRange = '30d' | '90d' | '6m';

export function sliceTrendByRange<T>(trend: T[] = [], range: AnalyticsDateRange): T[] {
  if (range === '30d') return trend.slice(-2);
  if (range === '90d') return trend.slice(-3);
  return trend;
}

export function formatAxisINR(value: number): string {
  if (!Number.isFinite(value)) return '₹0';
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (Math.abs(value) >= 1000) {
    return `₹${(value / 1000).toFixed(0)}k`;
  }
  return `₹${Math.round(value)}`;
}

export function truncateChartLabel(label: string, maxLength = 10): string {
  if (!label) return '';
  return label.length > maxLength ? `${label.slice(0, maxLength - 1)}…` : label;
}

export function getChartSeriesColor(index: number): string {
  return CHART_SERIES_COLORS[index % CHART_SERIES_COLORS.length];
}

export function computeAverageOrderValue(totalRevenue: number, totalOrders: number): number {
  if (!Number.isFinite(totalRevenue) || !Number.isFinite(totalOrders) || totalOrders <= 0) {
    return 0;
  }
  return Math.round(totalRevenue / totalOrders);
}

export { formatCurrencyINR, formatDate, formatNumber };
