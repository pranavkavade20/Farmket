import React from 'react';
import { View, ActivityIndicator, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';

export interface LoadingStateProps {
  message?: string;
  size?: 'small' | 'large';
  style?: ViewStyle;
}

export function LoadingState({
  message,
  size = 'large',
  style,
}: LoadingStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]} accessibilityRole="progressbar">
      <ActivityIndicator size={size} color={colors.brand.primary} />
      {message ? (
        <AppText
          variant="bodySmall"
          color={colors.text.secondary}
          align="center"
          style={styles.message}
        >
          {message}
        </AppText>
      ) : null}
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
  message: {
    marginTop: 12,
  },
});
