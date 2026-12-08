import React from 'react';
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';

export interface SettingsSectionProps {
  title?: string;
  children: React.ReactNode;
  showTopDivider?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Full-width Meta-style settings section block on surface canvas,
 * separated by subtle canvas bands just like Instagram "Settings and activity".
 */
export function SettingsSection({
  title,
  children,
  showTopDivider = true,
  style,
}: SettingsSectionProps) {
  const { colors } = useTheme();

  return (
    <View style={style}>
      {showTopDivider ? (
        <View
          style={[
            styles.bandDivider,
            {
              backgroundColor: colors.background.main,
              borderTopColor: colors.border.subtle,
              borderBottomColor: colors.border.subtle,
            },
          ]}
        />
      ) : null}

      <View
        style={[
          styles.sectionSurface,
          { backgroundColor: colors.background.surface },
        ]}
      >
        {title ? (
          <View style={styles.sectionHeader}>
            <AppText
              variant="bodySmall"
              weight="semibold"
              color={colors.text.muted}
              style={styles.sectionTitle}
            >
              {title}
            </AppText>
          </View>
        ) : null}
        <View>{children}</View>
      </View>
    </View>
  );
}

export interface SettingsRowProps {
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
  value?: string;
  badge?: React.ReactNode;
  rightElement?: React.ReactNode;
  showChevron?: boolean;
  tone?: 'default' | 'brand' | 'danger';
  onPress?: () => void;
  disabled?: boolean;
  showDivider?: boolean;
  accessibilityLabel?: string;
}

/**
 * Clean 54dp+ Meta-style settings row with unboxed left icon,
 * label + optional subtitle, right status value, and subtle chevron.
 */
export function SettingsRow({
  label,
  subtitle,
  icon,
  value,
  badge,
  rightElement,
  showChevron = true,
  tone = 'default',
  onPress,
  disabled = false,
  showDivider = false,
  accessibilityLabel,
}: SettingsRowProps) {
  const { colors } = useTheme();

  const labelColor =
    tone === 'danger'
      ? colors.status.dangerText
      : tone === 'brand'
      ? colors.brand.text
      : colors.text.primary;

  const content = (
    <View
      style={[
        styles.row,
        showDivider && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border.subtle,
        },
        disabled && { opacity: 0.5 },
      ]}
    >
      {icon ? <View style={styles.leftIcon}>{icon}</View> : null}

      <View style={styles.labelCol}>
        <AppText
          variant="body"
          weight={tone === 'default' ? 'medium' : 'semibold'}
          color={labelColor}
          style={styles.rowLabel}
          numberOfLines={1}
        >
          {label}
        </AppText>
        {subtitle ? (
          <AppText
            variant="caption"
            color={colors.text.muted}
            numberOfLines={1}
            style={styles.rowSubtitle}
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>

      <View style={styles.rightCluster}>
        {badge}
        {value ? (
          <AppText
            variant="bodySmall"
            color={colors.text.muted}
            numberOfLines={1}
            style={styles.rightValue}
          >
            {value}
          </AppText>
        ) : null}
        {rightElement}
        {showChevron && onPress ? (
          <ChevronRight size={18} color={colors.text.muted} strokeWidth={2} />
        ) : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.65}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  bandDivider: {
    height: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionSurface: {
    paddingVertical: 4,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  sectionTitle: {
    fontSize: 13,
    letterSpacing: 0.1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 54,
    gap: 14,
  },
  leftIcon: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 15,
    lineHeight: 20,
  },
  rowSubtitle: {
    marginTop: 1,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 8,
  },
  rightValue: {
    maxWidth: 110,
  },
});
