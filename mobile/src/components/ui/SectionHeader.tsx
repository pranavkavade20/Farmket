import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';
import { ArrowRight } from 'lucide-react-native';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionTitle?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

export function SectionHeader({
  title,
  subtitle,
  actionTitle,
  onAction,
  style,
}: SectionHeaderProps) {
  const { colors, spacing } = useTheme();

  return (
    <View
      style={[
        styles.container,
        { marginBottom: spacing.md, marginTop: spacing.lg },
        style,
      ]}
    >
      <View style={[styles.titleGroup, { marginRight: spacing.md }]}>
        <AppText variant="h3" weight="bold" color={colors.text.primary}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText
            variant="caption"
            color={colors.text.muted}
            style={styles.subtitle}
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {actionTitle && onAction && (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={onAction}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={actionTitle}
        >
          <AppText variant="caption" weight="bold" color={colors.brand.text}>
            {actionTitle}
          </AppText>
          <ArrowRight size={14} color={colors.brand.text} strokeWidth={2.3} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flex: 1,
  },
  subtitle: {
    marginTop: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
});
