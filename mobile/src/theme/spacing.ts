import { spaceTokens } from './tokens';
export { radius, radii } from './radius';
export { shadows, lightShadows, darkShadows, type ThemeShadows } from './shadows';

/**
 * 4px spacing scale synchronized with Farmket web design tokens (`tokens.json`).
 */
export const spacing = {
  none: spaceTokens[0],
  xxs: spaceTokens['0_5'], // 2
  xs: spaceTokens[1],      // 4
  sm: spaceTokens[2],      // 8
  md: spaceTokens[3],      // 12
  lg: spaceTokens[4],      // 16
  xl: spaceTokens[5],      // 20
  xxl: spaceTokens[6],     // 24
  xxxl: spaceTokens[8],    // 32
  huge: spaceTokens[12],   // 48
  section: spaceTokens[16], // 64
} as const;
