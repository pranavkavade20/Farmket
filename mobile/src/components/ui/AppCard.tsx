import React from 'react';
import {
  View,
  StyleSheet,
  ViewProps,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { spacing, radius } from '../../theme';
import { useTheme } from '../../context/ThemeContext';

export type CardVariant = 'default' | 'elevated' | 'tinted' | 'interactive' | 'flat';

export interface AppCardProps extends ViewProps {
  children: React.ReactNode;
  variant?: CardVariant;
  elevated?: boolean;
  padding?: keyof typeof spacing | number;
  borderRadius?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function AppCard({
  children,
  variant = 'default',
  elevated = false,
  padding = 'lg',
  borderRadius = radius.panel,
  style,
  onPress,
  ...props
}: AppCardProps) {
  const { colors, shadows } = useTheme();
  const paddingValue =
    typeof padding === 'number' ? padding : spacing[padding] ?? spacing.lg;
  const effectiveVariant: CardVariant = elevated ? 'elevated' : variant;

  const getVariantStyles = (): ViewStyle => {
    switch (effectiveVariant) {
      case 'elevated':
        return {
          backgroundColor: colors.background.surface,
          borderWidth: 1,
          borderColor: colors.border.subtle,
          ...shadows.card,
        };
      case 'tinted':
        return {
          backgroundColor: colors.background.elevated,
          borderWidth: 1,
          borderColor: colors.semantic.primaryContainer,
        };
      case 'flat':
        return {
          backgroundColor: colors.background.container,
          borderWidth: 0,
        };
      case 'interactive':
        return {
          backgroundColor: colors.background.surface,
          borderWidth: 1,
          borderColor: colors.border.subtle,
          ...shadows.xs,
        };
      case 'default':
      default:
        return {
          backgroundColor: colors.background.surface,
          borderWidth: 1,
          borderColor: colors.border.subtle,
        };
    }
  };

  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    {
      borderRadius,
      padding: paddingValue,
    },
    getVariantStyles(),
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.84}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={props.accessibilityLabel}
        testID={props.testID}
        style={cardStyle}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyle} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
  },
});
