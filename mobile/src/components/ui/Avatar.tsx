import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';
import { resolveMediaUrl } from '../../api/config';

export interface AvatarProps {
  src?: string | null;
  name?: string;
  size?: number;
  isOnline?: boolean;
  badge?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Avatar({
  src,
  name = 'User',
  size = 40,
  isOnline = false,
  badge,
  style,
}: AvatarProps) {
  const { colors } = useTheme();
  const resolved = resolveMediaUrl(src);
  const initial = (name || 'U').trim().charAt(0).toUpperCase() || 'U';
  const fontSize = Math.max(12, Math.round(size * 0.4));

  return (
    <View style={[{ width: size, height: size, position: 'relative' }, style]}>
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.semantic.primaryContainer,
            borderColor: colors.border.subtle,
          },
        ]}
      >
        {resolved ? (
          <Image
            source={{ uri: resolved }}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <AppText
            weight="bold"
            color={colors.semantic.onPrimaryContainer}
            style={{ fontSize, lineHeight: fontSize + 4 }}
          >
            {initial}
          </AppText>
        )}
      </View>

      {isOnline && (
        <View
          style={[
            styles.onlineDot,
            {
              backgroundColor: colors.status.success,
              borderColor: colors.background.surface,
              width: Math.max(10, Math.round(size * 0.25)),
              height: Math.max(10, Math.round(size * 0.25)),
              borderRadius: Math.max(5, Math.round(size * 0.125)),
            },
          ]}
        />
      )}

      {badge && <View style={styles.badgeSlot}>{badge}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderWidth: 2,
  },
  badgeSlot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
  },
});
