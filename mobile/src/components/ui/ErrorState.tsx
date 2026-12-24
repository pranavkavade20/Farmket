import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { AlertCircle, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AppText } from './AppText';
import { AppButton } from './AppButton';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  retrying?: boolean;
  style?: ViewStyle;
}

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
  retrying = false,
  style,
}: ErrorStateProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const resolvedTitle = title ?? t('common.somethingWentWrong');
  const resolvedDescription = description ?? t('common.loadErrorMobileDesc');
  const resolvedRetryLabel = retryLabel ?? t('common.tryAgain');

  return (
    <View style={[styles.container, style]} accessibilityRole="alert">
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: colors.status.dangerMuted },
        ]}
      >
        <AlertCircle size={32} color={colors.status.dangerText} />
      </View>

      <AppText variant="h2" weight="bold" align="center" style={styles.title}>
        {resolvedTitle}
      </AppText>

      <AppText
        variant="body"
        color={colors.text.secondary}
        align="center"
        style={styles.description}
      >
        {resolvedDescription}
      </AppText>

      {onRetry && (
        <AppButton
          title={resolvedRetryLabel}
          onPress={onRetry}
          loading={retrying}
          variant="primary"
          shape="pill"
          leftIcon={<RefreshCw size={16} color={colors.text.onPrimary} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    marginBottom: 8,
  },
  description: {
    maxWidth: 300,
    lineHeight: 21,
    marginBottom: 22,
  },
});
