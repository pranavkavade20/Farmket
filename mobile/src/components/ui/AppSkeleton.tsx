import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle, DimensionValue } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { radius, spacing } from '../../theme';
import { useTheme } from '../../context/ThemeContext';
import { AppCard } from './AppCard';

export interface AppSkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: ViewStyle;
}

export function AppSkeleton({
  width = '100%',
  height = 20,
  borderRadius = radius.sm,
  style,
}: AppSkeletonProps) {
  const { colors, isReduceMotionEnabled } = useTheme();
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    if (isReduceMotionEnabled) {
      opacity.value = 0.65;
      return;
    }
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 750 }),
        withTiming(0.45, { duration: 750 })
      ),
      -1,
      true
    );
  }, [isReduceMotionEnabled, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          backgroundColor: colors.background.containerHigh,
          width,
          height,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

export const SkeletonLoader = AppSkeleton;

export function ProductCardSkeleton({
  layout = 'horizontal',
}: {
  layout?: 'horizontal' | 'vertical';
}) {
  if (layout === 'vertical') {
    return (
      <AppCard
        variant="default"
        padding={0}
        borderRadius={radius.lg}
        style={styles.verticalSkeletonCard}
      >
        <AppSkeleton width="100%" height={124} borderRadius={0} />
        <View style={{ padding: spacing.md }}>
          <AppSkeleton
            width="75%"
            height={14}
            borderRadius={radius.xs}
            style={{ marginBottom: 8 }}
          />
          <AppSkeleton
            width="45%"
            height={12}
            borderRadius={radius.xs}
            style={{ marginBottom: 12 }}
          />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <AppSkeleton width="42%" height={18} borderRadius={radius.xs} />
            <AppSkeleton width={32} height={32} borderRadius={16} />
          </View>
        </View>
      </AppCard>
    );
  }

  return (
    <AppCard
      variant="default"
      padding="sm"
      borderRadius={radius.lg}
      style={styles.horizontalSkeletonCard}
    >
      <AppSkeleton width={88} height={88} borderRadius={radius.md} />
      <View style={{ flex: 1, marginLeft: spacing.md, justifyContent: 'center' }}>
        <AppSkeleton
          width="65%"
          height={16}
          borderRadius={radius.xs}
          style={{ marginBottom: 8 }}
        />
        <AppSkeleton
          width="40%"
          height={12}
          borderRadius={radius.xs}
          style={{ marginBottom: 12 }}
        />
        <AppSkeleton width="50%" height={18} borderRadius={radius.xs} />
      </View>
    </AppCard>
  );
}

export function CropCardSkeleton() {
  return (
    <AppCard
      variant="default"
      padding="lg"
      borderRadius={radius.lg}
      style={{ marginBottom: spacing.md }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <AppSkeleton width={60} height={60} borderRadius={radius.md} />
        <View style={{ flex: 1, marginLeft: spacing.md, justifyContent: 'center' }}>
          <AppSkeleton
            width="30%"
            height={14}
            borderRadius={radius.pill}
            style={{ marginBottom: 8 }}
          />
          <AppSkeleton
            width="70%"
            height={18}
            borderRadius={radius.xs}
            style={{ marginBottom: 6 }}
          />
          <AppSkeleton width="45%" height={12} borderRadius={radius.xs} />
        </View>
      </View>
      <View style={{ marginTop: spacing.md }}>
        <AppSkeleton
          width="100%"
          height={6}
          borderRadius={3}
          style={{ marginBottom: 12 }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppSkeleton width="40%" height={14} borderRadius={radius.xs} />
          <AppSkeleton width="35%" height={14} borderRadius={radius.xs} />
        </View>
      </View>
    </AppCard>
  );
}

export function OrderCardSkeleton() {
  return (
    <AppCard
      variant="default"
      padding="lg"
      borderRadius={radius.lg}
      style={{ marginBottom: spacing.md }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <AppSkeleton width="35%" height={16} borderRadius={radius.xs} />
        <AppSkeleton width={80} height={22} borderRadius={radius.pill} />
      </View>
      <AppSkeleton
        width="60%"
        height={14}
        borderRadius={radius.xs}
        style={{ marginBottom: 8 }}
      />
      <AppSkeleton width="40%" height={18} borderRadius={radius.xs} />
    </AppCard>
  );
}

export function FeedPostSkeleton() {
  return (
    <AppCard
      variant="default"
      padding="lg"
      borderRadius={radius.lg}
      style={{ marginBottom: spacing.lg }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <AppSkeleton width={44} height={44} borderRadius={22} />
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <AppSkeleton
            width="50%"
            height={16}
            borderRadius={radius.xs}
            style={{ marginBottom: 6 }}
          />
          <AppSkeleton width="30%" height={12} borderRadius={radius.xs} />
        </View>
      </View>
      <AppSkeleton
        width="100%"
        height={200}
        borderRadius={radius.md}
        style={{ marginBottom: 12 }}
      />
      <AppSkeleton
        width="90%"
        height={14}
        borderRadius={radius.xs}
        style={{ marginBottom: 6 }}
      />
      <AppSkeleton width="60%" height={14} borderRadius={radius.xs} />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  horizontalSkeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  verticalSkeletonCard: {
    marginBottom: 12,
  },
});
