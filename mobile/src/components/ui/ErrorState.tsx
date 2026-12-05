import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { AlertCircle, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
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
  title = 'Something went wrong',
  description = 'We could not load this data right now. Please check your connection and try again.',
  retryLabel = 'Try Again',
  onRetry,
  retrying = false,
  style,
}: ErrorStateProps) {
  const { colors } = useTheme();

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
        {title}
      </AppText>

      <AppText
        variant="body"
        color={colors.text.secondary}
        align="center"
        style={styles.description}
      >
        {description}
      </AppText>

      {onRetry && (
        <AppButton
          title={retryLabel}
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
