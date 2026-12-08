import React from 'react';
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { useTheme } from '../../context/ThemeContext';
import { typography } from '../../theme';
import { AppText } from './AppText';

export interface HeaderIconButtonProps {
  icon: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel: string;
  badgeCount?: number;
  badgeColor?: string;
  badgeTextColor?: string;
  badgeCutoutColor?: string;
  tinted?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Unified 40x40 borderless Meta-style header action button with 48dp hit area
 * and crisp cutout pill badge support.
 */
export function HeaderIconButton({
  icon,
  onPress,
  accessibilityLabel,
  badgeCount,
  badgeColor,
  badgeTextColor,
  badgeCutoutColor,
  tinted = false,
  disabled = false,
  style,
}: HeaderIconButtonProps) {
  const { colors } = useTheme();
  const resolvedBadgeBg = badgeColor ?? colors.status.danger;
  const resolvedBadgeText = badgeTextColor ?? '#FFFFFF';
  const resolvedCutout = badgeCutoutColor ?? colors.background.surface;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      activeOpacity={0.6}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      style={[
        styles.iconButton,
        tinted && { backgroundColor: colors.semantic.primaryContainer },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {icon}
      {badgeCount !== undefined && badgeCount > 0 ? (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: resolvedBadgeBg,
              borderColor: resolvedCutout,
            },
          ]}
        >
          <AppText
            variant="label"
            weight="bold"
            color={resolvedBadgeText}
            style={styles.badgeText}
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </AppText>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

export interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  subtitleTone?: 'default' | 'brand';
  variant?: 'auto' | 'tab' | 'stack';
  showBack?: boolean;
  onBack?: () => void;
  leftElement?: React.ReactNode;
  avatar?: React.ReactNode;
  onTitlePress?: () => void;
  titlePressAccessibilityLabel?: string;
  rightElement?: React.ReactNode;
  rightActions?: React.ReactNode;
  transparent?: boolean;
  showDivider?: boolean;
  includeSafeTop?: boolean;
  backgroundColor?: string;
}

export function AppHeader({
  title,
  subtitle,
  subtitleTone = 'default',
  variant = 'auto',
  showBack = false,
  onBack,
  leftElement,
  avatar,
  onTitlePress,
  titlePressAccessibilityLabel,
  rightElement,
  rightActions,
  transparent = false,
  showDivider = true,
  includeSafeTop = true,
  backgroundColor,
}: AppHeaderProps) {
  const safeTopInset = useSafeTopInset();
  const router = useRouter();
  const { colors, spacing } = useTheme();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const resolvedVariant = variant === 'auto' ? (showBack ? 'stack' : 'tab') : variant;
  const effectiveRight = rightActions ?? rightElement;
  const topInset = includeSafeTop ? safeTopInset : 0;
  const resolvedBg =
    backgroundColor ?? (transparent ? 'transparent' : colors.background.surface);
  const subtitleColor =
    subtitleTone === 'brand' ? colors.brand.text : colors.text.muted;

  const renderIdentity = () => {
    if (resolvedVariant === 'tab') {
      if (leftElement && !title) {
        return <View style={styles.tabLeftSlot}>{leftElement}</View>;
      }
      return (
        <View style={styles.tabLeftCluster}>
          {leftElement ? <View style={styles.leftSlotWrap}>{leftElement}</View> : null}
          <View style={styles.titleBlock}>
            {title ? (
              <AppText
                color={colors.text.primary}
                numberOfLines={1}
                style={styles.tabTitle}
              >
                {title}
              </AppText>
            ) : null}
            {subtitle ? (
              <AppText
                variant="caption"
                color={subtitleColor}
                weight={subtitleTone === 'brand' ? 'semibold' : 'medium'}
                numberOfLines={1}
                style={styles.subtitle}
              >
                {subtitle}
              </AppText>
            ) : null}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.stackIdentityRow}>
        {avatar ? <View style={styles.avatarWrap}>{avatar}</View> : null}
        <View style={styles.titleBlock}>
          {title ? (
            <AppText
              color={colors.text.primary}
              numberOfLines={1}
              style={styles.stackTitle}
            >
              {title}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText
              variant="caption"
              color={subtitleColor}
              weight={subtitleTone === 'brand' ? 'semibold' : 'medium'}
              numberOfLines={1}
              style={styles.subtitle}
            >
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.header,
        topInset > 0 ? { paddingTop: topInset } : undefined,
        { backgroundColor: resolvedBg },
        !transparent && showDivider
          ? {
              borderBottomWidth: 1,
              borderBottomColor: colors.border.subtle,
            }
          : undefined,
      ]}
    >
      <View style={[styles.container, { paddingHorizontal: spacing.lg }]}>
        <View style={styles.leftRegion}>
          {showBack ? (
            <TouchableOpacity
              onPress={handleBack}
              style={styles.backButton}
              hitSlop={{ top: 8, bottom: 8, left: 10, right: 6 }}
              activeOpacity={0.6}
              accessibilityLabel="Go back"
              accessibilityRole="button"
            >
              <ArrowLeft size={22} color={colors.text.primary} strokeWidth={2.2} />
            </TouchableOpacity>
          ) : null}

          {onTitlePress ? (
            <TouchableOpacity
              onPress={onTitlePress}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={titlePressAccessibilityLabel || title}
              style={styles.tappableIdentity}
            >
              {renderIdentity()}
            </TouchableOpacity>
          ) : (
            <View style={styles.tappableIdentity}>{renderIdentity()}</View>
          )}
        </View>

        {effectiveRight ? (
          <View style={styles.rightContainer}>{effectiveRight}</View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    zIndex: 10,
  },
  container: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  leftRegion: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: -8,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tappableIdentity: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  tabLeftSlot: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabLeftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  leftSlotWrap: {
    marginRight: 10,
  },
  stackIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  avatarWrap: {
    marginRight: 10,
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  tabTitle: {
    fontFamily: typography.family.displayBold,
    fontSize: 23,
    lineHeight: 28,
    letterSpacing: -0.45,
  },
  stackTitle: {
    fontFamily: typography.family.displayBold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 1,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    marginLeft: 10,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  badgeText: {
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 0,
  },
});
