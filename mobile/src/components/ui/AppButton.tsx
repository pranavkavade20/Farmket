import React from 'react';
import {
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacityProps,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';

export interface AppButtonProps extends TouchableOpacityProps {
  title: string;
  variant?:
    | 'primary'
    | 'secondary'
    | 'tonal'
    | 'outline'
    | 'ghost'
    | 'danger'
    | 'accent'
    | 'forest';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'pill';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export function AppButton({
  title,
  variant = 'primary',
  size = 'md',
  shape = 'pill',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
  disabled,
  accessibilityLabel,
  ...props
}: AppButtonProps) {
  const { colors, shadows, spacing, radius } = useTheme();
  const isDisabled = Boolean(disabled || loading);

  const getBackgroundColor = () => {
    if (isDisabled) {
      if (variant === 'ghost' || variant === 'outline') return 'transparent';
      return colors.background.variant;
    }
    switch (variant) {
      case 'forest':
        return colors.brand.deep;
      case 'primary':
        return colors.brand.primary;
      case 'secondary':
      case 'tonal':
        return colors.semantic.secondaryContainer;
      case 'accent':
        return colors.brand.yellow;
      case 'danger':
        return colors.status.danger;
      case 'outline':
      case 'ghost':
      default:
        return 'transparent';
    }
  };

  const getBorderColor = () => {
    if (isDisabled) {
      return variant === 'outline' ? colors.border.subtle : 'transparent';
    }
    if (variant === 'outline') return colors.border.outline;
    return 'transparent';
  };

  const getTextColor = () => {
    if (isDisabled) return colors.text.muted;
    switch (variant) {
      case 'forest':
        return '#FFFFFF';
      case 'primary':
        return colors.text.onPrimary;
      case 'accent':
        return '#0F172A';
      case 'danger':
        return '#FFFFFF';
      case 'secondary':
      case 'tonal':
        return colors.semantic.onSecondaryContainer;
      case 'ghost':
      case 'outline':
        return colors.brand.text;
      default:
        return colors.text.primary;
    }
  };

  const getHeight = () => {
    if (size === 'xs') return 34;
    if (size === 'sm') return 40;
    if (size === 'lg') return 52;
    return 46;
  };

  const getPaddingHorizontal = () => {
    if (size === 'xs') return spacing.md;
    if (size === 'sm') return spacing.lg;
    if (size === 'lg') return spacing.xxl;
    return spacing.xl;
  };

  const getBorderRadius = () => {
    if (shape === 'pill') return radius.button;
    if (size === 'xs') return radius.sm;
    if (size === 'sm') return radius.md;
    return radius.lg;
  };

  const isElevated = (variant === 'primary' || variant === 'forest') && !isDisabled;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      hitSlop={size === 'xs' || size === 'sm' ? { top: 6, bottom: 6, left: 4, right: 4 } : undefined}
      style={[
        styles.button,
        isElevated && shadows.xs,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderWidth: variant === 'outline' ? 1 : 0,
          minHeight: getHeight(),
          paddingHorizontal: getPaddingHorizontal(),
          borderRadius: getBorderRadius(),
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor()} />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon && <View style={styles.leftIconWrapper}>{leftIcon}</View>}
          <AppText
            weight="bold"
            color={getTextColor()}
            numberOfLines={1}
            style={[
              styles.text,
              size === 'xs' && styles.textXs,
              size === 'sm' && styles.textSmall,
              size === 'lg' && styles.textLarge,
            ]}
          >
            {title}
          </AppText>
          {rightIcon && <View style={styles.rightIconWrapper}>{rightIcon}</View>}
        </View>
      )}
    </TouchableOpacity>
  );
}

export function PrimaryButton(props: Omit<AppButtonProps, 'variant'>) {
  return <AppButton variant="primary" {...props} />;
}

export function SecondaryButton(props: Omit<AppButtonProps, 'variant'>) {
  return <AppButton variant="secondary" {...props} />;
}

export interface IconButtonProps extends TouchableOpacityProps {
  icon: React.ReactNode;
  variant?: 'surface' | 'container' | 'tinted' | 'ghost' | 'primary';
  size?: number;
  badgeCount?: number;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  variant = 'container',
  size = 44,
  badgeCount,
  style,
  accessibilityLabel,
  ...props
}: IconButtonProps) {
  const { colors, shadows } = useTheme();

  const getColors = () => {
    switch (variant) {
      case 'surface':
        return { bg: colors.background.surface, border: colors.border.subtle };
      case 'tinted':
        return { bg: colors.semantic.primaryContainer, border: colors.brand.greenSoft };
      case 'primary':
        return { bg: colors.brand.primary, border: 'transparent' };
      case 'ghost':
        return { bg: 'transparent', border: 'transparent' };
      case 'container':
      default:
        return { bg: colors.background.container, border: colors.border.subtle };
    }
  };

  const palette = getColors();

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={[
        styles.iconButton,
        variant === 'surface' && shadows.xs,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'ghost' || variant === 'primary' ? 0 : 1,
        },
        style,
      ]}
      {...props}
    >
      {icon}
      {badgeCount !== undefined && badgeCount > 0 && (
        <View
          style={[
            styles.iconBadge,
            {
              backgroundColor: colors.status.danger,
              borderColor: colors.background.surface,
            },
          ]}
        >
          <AppText variant="label" weight="bold" color="#FFFFFF" style={styles.iconBadgeText}>
            {badgeCount > 99 ? '99+' : badgeCount}
          </AppText>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    flexShrink: 1,
  },
  leftIconWrapper: {
    marginRight: 8,
    flexShrink: 0,
  },
  rightIconWrapper: {
    marginLeft: 8,
    flexShrink: 0,
  },
  text: {
    textAlign: 'center',
    fontSize: 14,
    flexShrink: 1,
  },
  textXs: {
    fontSize: 12,
  },
  textSmall: {
    fontSize: 13,
  },
  textLarge: {
    fontSize: 15,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  iconBadgeText: {
    fontSize: 9,
    lineHeight: 11,
  },
});
