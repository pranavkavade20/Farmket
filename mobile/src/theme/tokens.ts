/**
 * Farmket Design System Tokens
 * Exact single-source-of-truth parity with frontend/src/styles/tokens.json
 */

export const brandTokens = {
  primary: '#16C85A',
  secondary: '#0E9F5F',
  deep: '#075E45',
  soft: '#E6F9F0',
  lime: '#D8F56A',
  yellow: '#FFC857',
  coral: '#FF765A',
  sky: '#38BDF8',
  greenLight: '#DCFCE7',
  greenSoft: '#BBF7D0',
  yellowSoft: '#FEF3C7',
  coralSoft: '#FEE2E2',
} as const;

export const spaceTokens = {
  0: 0,
  '0_5': 2,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const sizeTokens = {
  targetMin: 48,
  controlH: 40,
  controlSmH: 36,
  fieldH: 52,
  searchH: 48,
  chipH: 32,
  topbarH: 56,
  tabbarH: 64,
  avatar: 40,
  iconXs: 14,
  iconSm: 18,
  icon: 24,
  iconLg: 32,
  iconXl: 48,
  listRow: 56,
  fab: 56,
} as const;

export const motionTokens = {
  fast: 120,
  base: 240,
  slow: 360,
} as const;

export const lightThemeColors = {
  // Core Canvas & Surfaces (Exact match to frontend/src/styles/tokens.json)
  background: '#F7FAF7',
  surface: '#FFFFFF',
  surfaceElevated: '#F0FDF4',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F7FAF7',
  surfaceContainer: '#F1F5F3',
  surfaceContainerHigh: '#E6F9F0',
  surfaceContainerHighest: '#DCFCE7',
  surfaceVariant: '#EDF2EE',

  // Typography & Borders
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  onSurface: '#0F172A',
  onSurfaceVariant: '#475569',
  border: '#E2E8F0',
  outline: '#64748B',
  outlineVariant: '#E2E8F0',

  // Primary & Brand Actions
  primary: '#16C85A',
  primaryHover: '#12B551',
  primaryActive: '#0E9F5F',
  onPrimary: '#0F172A',
  brandText: '#075E45',
  primaryContainer: '#E6F9F0',
  onPrimaryContainer: '#075E45',
  secondaryContainer: '#E6F9F0',
  onSecondaryContainer: '#075E45',
  link: '#075E45',
  focus: '#075E45',

  // Semantic Statuses
  success: '#16C85A',
  successText: '#075E45',
  onSuccess: '#0F172A',
  successContainer: '#DCFCE7',
  onSuccessContainer: '#075E45',

  warning: '#F59E0B',
  warningText: '#B45309',
  onWarning: '#0F172A',
  warningContainer: '#FEF3C7',
  onWarningContainer: '#78350F',

  error: '#EF4444',
  errorText: '#B91C1C',
  errorHover: '#F87171',
  onError: '#0B1220',
  errorContainer: '#FEE2E2',
  onErrorContainer: '#991B1B',

  info: '#38BDF8',
  infoText: '#0369A1',
  onInfo: '#0F172A',
  infoContainer: '#E0F2FE',
  onInfoContainer: '#075985',

  // Inverse & Overlay
  inverseSurface: '#0F172A',
  inverseOnSurface: '#F9FAFB',
  inversePrimary: '#16C85A',
  scrim: 'rgba(15, 23, 42, 0.45)',

  // Charts
  chart1: '#16C85A',
  chart2: '#38BDF8',
  chart3: '#F59E0B',
  chart4: '#FF765A',
  chart5: '#075E45',
} as const;

export const darkThemeColors = {
  // Core Canvas & Surfaces (Exact match to frontend/src/styles/tokens.json)
  background: '#0B1220',
  surface: '#111827',
  surfaceElevated: '#1F2937',
  surfaceContainerLowest: '#0B1220',
  surfaceContainerLow: '#111827',
  surfaceContainer: '#161F30',
  surfaceContainerHigh: '#1F2937',
  surfaceContainerHighest: '#283548',
  surfaceVariant: '#1F2937',

  // Typography & Borders
  textPrimary: '#F9FAFB',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  onSurface: '#F9FAFB',
  onSurfaceVariant: '#94A3B8',
  border: '#334155',
  outline: '#64748B',
  outlineVariant: '#334155',

  // Primary & Brand Actions
  primary: '#16C85A',
  primaryHover: '#12B551',
  primaryActive: '#0E9F5F',
  onPrimary: '#0B1220',
  brandText: '#16C85A',
  primaryContainer: '#0D3528',
  onPrimaryContainer: '#E6F9F0',
  secondaryContainer: '#0D3528',
  onSecondaryContainer: '#E6F9F0',
  link: '#16C85A',
  focus: '#16C85A',

  // Semantic Statuses
  success: '#16C85A',
  successText: '#16C85A',
  onSuccess: '#0B1220',
  successContainer: '#0D3528',
  onSuccessContainer: '#BBF7D0',

  warning: '#F59E0B',
  warningText: '#F59E0B',
  onWarning: '#0B1220',
  warningContainer: '#3D2808',
  onWarningContainer: '#FEF3C7',

  error: '#EF4444',
  errorText: '#F87171',
  errorHover: '#F87171',
  onError: '#0B1220',
  errorContainer: '#45151B',
  onErrorContainer: '#FEE2E2',

  info: '#38BDF8',
  infoText: '#38BDF8',
  onInfo: '#0B1220',
  infoContainer: '#0D314A',
  onInfoContainer: '#E0F2FE',

  // Inverse & Overlay
  inverseSurface: '#F9FAFB',
  inverseOnSurface: '#0F172A',
  inversePrimary: '#075E45',
  scrim: 'rgba(11, 18, 32, 0.72)',

  // Charts
  chart1: '#16C85A',
  chart2: '#38BDF8',
  chart3: '#FFC857',
  chart4: '#FF765A',
  chart5: '#D8F56A',
} as const;

export type SemanticThemeColors = {
  [K in keyof typeof lightThemeColors]: string;
};
