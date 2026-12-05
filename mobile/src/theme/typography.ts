/**
 * Typography scale synchronized with Farmket web design tokens (`tokens.json`)
 * adapted with Manrope (display/headings) & Inter (body/controls) native fonts.
 */
export const typography = {
  family: {
    sans: 'Inter_400Regular',
    sansMedium: 'Inter_500Medium',
    sansSemiBold: 'Inter_600SemiBold',
    sansBold: 'Inter_700Bold',
    displayMedium: 'Manrope_500Medium',
    displaySemiBold: 'Manrope_600SemiBold',
    displayBold: 'Manrope_700Bold',
  },

  size: {
    xs: 11,      // labelSmall
    sm: 12,      // bodySmall / caption / labelMedium
    md: 14,      // body / label
    lg: 16,      // subtitle / titleMedium / bodyLarge
    xl: 22,      // title / titleLarge
    xxl: 24,     // headline
    display: 36, // display
  },

  lineHeight: {
    tight: 1.2,
    snug: 1.3,
    normal: 1.45,
    relaxed: 1.55,
  },

  presets: {
    display: {
      fontSize: 32,
      lineHeight: 38,
      fontFamily: 'Manrope_700Bold',
    },
    h1: {
      fontSize: 24,
      lineHeight: 32,
      fontFamily: 'Manrope_700Bold',
    },
    h2: {
      fontSize: 20,
      lineHeight: 28,
      fontFamily: 'Manrope_600SemiBold',
    },
    h3: {
      fontSize: 16,
      lineHeight: 24,
      fontFamily: 'Manrope_600SemiBold',
    },
    bodyLarge: {
      fontSize: 16,
      lineHeight: 24,
      fontFamily: 'Inter_400Regular',
    },
    body: {
      fontSize: 14,
      lineHeight: 20,
      fontFamily: 'Inter_400Regular',
    },
    bodySmall: {
      fontSize: 12,
      lineHeight: 16,
      fontFamily: 'Inter_400Regular',
    },
    caption: {
      fontSize: 12,
      lineHeight: 16,
      fontFamily: 'Inter_500Medium',
    },
    label: {
      fontSize: 11,
      lineHeight: 16,
      fontFamily: 'Inter_600SemiBold',
      letterSpacing: 0.4,
    },
  },
} as const;
