import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { AppButton } from './AppButton';
import { useTheme } from '../../context/ThemeContext';
import { Sprout } from 'lucide-react-native';

export interface AppEmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionTitle?: string;
  onAction?: () => void;
  secondaryActionTitle?: string;
  onSecondaryAction?: () => void;
  style?: ViewStyle;
}

export function AppEmptyState({
  title,
  description,
  icon,
  actionTitle,
  onAction,
  secondaryActionTitle,
  onSecondaryAction,
  style,
}: AppEmptyStateProps) {
  const { colors, spacing } = useTheme();

  return (
    <View style={[styles.container, { padding: spacing.xxl }, style]}>
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: colors.semantic.primaryContainer,
            borderColor: colors.border.subtle,
          },
        ]}
      >
        {icon || <Sprout size={40} color={colors.brand.primary} strokeWidth={1.8} />}
      </View>

      <AppText variant="h2" weight="bold" align="center" style={styles.title}>
        {title}
      </AppText>

      {description && (
        <AppText
          variant="body"
          color={colors.text.secondary}
          align="center"
          style={styles.description}
        >
          {description}
        </AppText>
      )}

      {actionTitle && onAction && (
        <AppButton
          title={actionTitle}
          onPress={onAction}
          variant="primary"
          shape="pill"
          style={styles.actionButton}
        />
      )}

      {secondaryActionTitle && onSecondaryAction && (
        <AppButton
          title={secondaryActionTitle}
          onPress={onSecondaryAction}
          variant="ghost"
          style={{ marginTop: spacing.sm }}
        />
      )}
    </View>
  );
}

export const EmptyState = AppEmptyState;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: 18,
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    marginBottom: 8,
  },
  description: {
    marginBottom: 24,
    maxWidth: 300,
    lineHeight: 21,
  },
  actionButton: {
    minWidth: 180,
  },
});
