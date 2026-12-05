import {
  brandTokens,
  lightThemeColors,
  darkThemeColors,
  SemanticThemeColors,
} from './tokens';

export interface StatusStyle {
  color: string;
  bg: string;
  border: string;
  label: string;
}

export interface FarmketPalette {
  mode: 'light' | 'dark';
  brand: {
    primary: string;
    secondary: string;
    deep: string;
    soft: string;
    lime: string;
    yellow: string;
    coral: string;
    sky: string;
    greenLight: string;
    greenSoft: string;
    yellowSoft: string;
    coralSoft: string;
    // Compatibility aliases mapped strictly to web tokens
    dark: string;
    forest: string;
    hover: string;
    active: string;
    muted: string;
    tint: string;
    foreground: string;
    text: string;
  };
  background: {
    main: string;
    surface: string;
    elevated: string;
    subtle: string;
    containerLowest: string;
    containerLow: string;
    container: string;
    containerHigh: string;
    containerHighest: string;
    variant: string;
    card: string;
    dark: string;
    hero: string;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
    inverse: string;
    brand: string;
    onPrimary: string;
    onPrimaryContainer: string;
    link: string;
  };
  border: {
    subtle: string;
    strong: string;
    focus: string;
    outline: string;
  };
  status: {
    success: string;
    successText: string;
    successMuted: string;
    onSuccess: string;
    warning: string;
    warningText: string;
    warningMuted: string;
    onWarning: string;
    danger: string;
    dangerText: string;
    dangerMuted: string;
    onDanger: string;
    info: string;
    infoText: string;
    infoMuted: string;
    onInfo: string;
  };
  accent: {
    amber: string;
    amberLight: string;
    yellow: string;
    lime: string;
    coral: string;
    coralLight: string;
    sky: string;
    skyLight: string;
    terracotta: string;
    terracottaLight: string;
    sage: string;
    sageLight: string;
    purple: string;
    purpleLight: string;
    blue: string;
    blueLight: string;
  };
  cropStage: {
    planted: StatusStyle;
    growing: StatusStyle;
    nearHarvest: StatusStyle;
    harvested: StatusStyle;
  };
  orderStatus: {
    pending: StatusStyle;
    processing: StatusStyle;
    shipped: StatusStyle;
    delivered: StatusStyle;
    cancelled: StatusStyle;
  };
  marketState: {
    availableNow: StatusStyle;
    readyForPrebooking: StatusStyle;
    readyToHarvest: StatusStyle;
    lowStock: StatusStyle;
    soldOut: StatusStyle;
  };
  state: {
    hover: string;
    active: string;
    disabled: string;
    scrim: string;
  };
  semantic: SemanticThemeColors;
}

const buildPalette = (
  mode: 'light' | 'dark',
  sem: SemanticThemeColors
): FarmketPalette => {
  const isDark = mode === 'dark';

  return {
    mode,
    brand: {
      primary: brandTokens.primary,
      secondary: brandTokens.secondary,
      deep: brandTokens.deep,
      soft: brandTokens.soft,
      lime: brandTokens.lime,
      yellow: brandTokens.yellow,
      coral: brandTokens.coral,
      sky: brandTokens.sky,
      greenLight: brandTokens.greenLight,
      greenSoft: brandTokens.greenSoft,
      yellowSoft: brandTokens.yellowSoft,
      coralSoft: brandTokens.coralSoft,
      dark: brandTokens.deep,
      forest: brandTokens.deep,
      hover: sem.primaryHover,
      active: sem.primaryActive,
      muted: sem.primaryContainer,
      tint: sem.surfaceElevated,
      foreground: sem.onPrimary,
      text: sem.brandText,
    },
    background: {
      main: sem.background,
      surface: sem.surface,
      elevated: sem.surfaceElevated,
      subtle: sem.surfaceContainer,
      containerLowest: sem.surfaceContainerLowest,
      containerLow: sem.surfaceContainerLow,
      container: sem.surfaceContainer,
      containerHigh: sem.surfaceContainerHigh,
      containerHighest: sem.surfaceContainerHighest,
      variant: sem.surfaceVariant,
      card: sem.surface,
      dark: '#0B1220',
      hero: brandTokens.deep,
    },
    text: {
      primary: sem.textPrimary,
      secondary: sem.textSecondary,
      muted: sem.textMuted,
      inverse: sem.inverseOnSurface,
      brand: sem.brandText,
      onPrimary: sem.onPrimary,
      onPrimaryContainer: sem.onPrimaryContainer,
      link: sem.link,
    },
    border: {
      subtle: sem.border,
      strong: sem.outline,
      focus: sem.focus,
      outline: sem.outline,
    },
    status: {
      success: sem.success,
      successText: sem.successText,
      successMuted: sem.successContainer,
      onSuccess: sem.onSuccess,
      warning: sem.warning,
      warningText: sem.warningText,
      warningMuted: sem.warningContainer,
      onWarning: sem.onWarning,
      danger: sem.error,
      dangerText: sem.errorText,
      dangerMuted: sem.errorContainer,
      onDanger: sem.onError,
      info: sem.info,
      infoText: sem.infoText,
      infoMuted: sem.infoContainer,
      onInfo: sem.onInfo,
    },
    accent: {
      amber: sem.warning,
      amberLight: sem.warningContainer,
      yellow: brandTokens.yellow,
      lime: brandTokens.lime,
      coral: brandTokens.coral,
      coralLight: isDark ? sem.errorContainer : brandTokens.coralSoft,
      sky: brandTokens.sky,
      skyLight: sem.infoContainer,
      terracotta: brandTokens.coral,
      terracottaLight: isDark ? sem.errorContainer : brandTokens.coralSoft,
      sage: brandTokens.secondary,
      sageLight: sem.primaryContainer,
      purple: '#8B5CF6',
      purpleLight: isDark ? '#2E1065' : '#EDE9FE',
      blue: brandTokens.sky,
      blueLight: sem.infoContainer,
    },
    cropStage: {
      planted: {
        color: sem.infoText,
        bg: sem.infoContainer,
        border: isDark ? '#1E4E73' : '#BAE6FD',
        label: 'Planted',
      },
      growing: {
        color: sem.successText,
        bg: sem.successContainer,
        border: isDark ? '#14532D' : brandTokens.greenSoft,
        label: 'Growing',
      },
      nearHarvest: {
        color: sem.warningText,
        bg: sem.warningContainer,
        border: isDark ? '#78350F' : '#FDE68A',
        label: 'Near Harvest',
      },
      harvested: {
        color: sem.brandText,
        bg: sem.primaryContainer,
        border: isDark ? '#14532D' : brandTokens.greenSoft,
        label: 'Harvested',
      },
    },
    orderStatus: {
      pending: {
        color: sem.warningText,
        bg: sem.warningContainer,
        border: isDark ? '#78350F' : '#FDE68A',
        label: 'Pending',
      },
      processing: {
        color: isDark ? brandTokens.coral : '#C2410C',
        bg: isDark ? '#431407' : '#FFEDD5',
        border: isDark ? '#7C2D12' : '#FED7AA',
        label: 'Processing',
      },
      shipped: {
        color: sem.infoText,
        bg: sem.infoContainer,
        border: isDark ? '#1E4E73' : '#BAE6FD',
        label: 'Shipped',
      },
      delivered: {
        color: sem.successText,
        bg: sem.successContainer,
        border: isDark ? '#14532D' : brandTokens.greenSoft,
        label: 'Delivered',
      },
      cancelled: {
        color: sem.errorText,
        bg: sem.errorContainer,
        border: isDark ? '#7F1D1D' : '#FECACA',
        label: 'Cancelled',
      },
    },
    marketState: {
      availableNow: {
        color: sem.successText,
        bg: sem.successContainer,
        border: isDark ? '#14532D' : brandTokens.greenSoft,
        label: 'In Stock',
      },
      readyForPrebooking: {
        color: sem.infoText,
        bg: sem.infoContainer,
        border: isDark ? '#1E4E73' : '#BAE6FD',
        label: 'Pre-book',
      },
      readyToHarvest: {
        color: sem.warningText,
        bg: sem.warningContainer,
        border: isDark ? '#78350F' : '#FDE68A',
        label: 'Harvest Ready',
      },
      lowStock: {
        color: isDark ? brandTokens.coral : '#C2410C',
        bg: isDark ? '#431407' : '#FFEDD5',
        border: isDark ? '#7C2D12' : '#FED7AA',
        label: 'Low Stock',
      },
      soldOut: {
        color: sem.textMuted,
        bg: sem.surfaceVariant,
        border: sem.border,
        label: 'Sold Out',
      },
    },
    state: {
      hover: isDark ? 'rgba(249, 250, 251, 0.08)' : 'rgba(15, 23, 42, 0.06)',
      active: isDark ? 'rgba(249, 250, 251, 0.12)' : 'rgba(15, 23, 42, 0.10)',
      disabled: isDark ? 'rgba(249, 250, 251, 0.38)' : 'rgba(15, 23, 42, 0.38)',
      scrim: sem.scrim,
    },
    semantic: sem,
  };
};

export const lightPalette = buildPalette('light', lightThemeColors);
export const darkPalette = buildPalette('dark', darkThemeColors);

// Backwards-compatible default exports updated to the exact web light & dark tokens
export const colors = lightPalette;
export const darkColors = darkPalette;
