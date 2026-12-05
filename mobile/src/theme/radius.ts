/**
 * Corner radius tokens aligned with Farmket web design tokens (`tokens.json`).
 */
export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 28,
  pill: 999,
  full: 999,
  // Component aliases
  button: 999,
  search: 999,
  card: 12,
  media: 12,
  chip: 8,
  input: 12,
  panel: 16,
  fab: 16,
  dialog: 28,
  sheet: 28,
} as const;

// Backwards-compatible alias
export const radii = radius;
