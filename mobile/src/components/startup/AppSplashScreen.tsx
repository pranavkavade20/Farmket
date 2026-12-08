import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FarmketLogoIcon } from '../illustrations/FarmketLogo';
import { AppText } from '../ui/AppText';
import { useTheme } from '../../context/ThemeContext';

export interface AppSplashScreenProps {
  /** True once auth initialization and first-time onboarding check are complete */
  isReady: boolean;
  /** Called after the exit fade transition finishes */
  onTransitionComplete?: () => void;
}

/**
 * Minimal, Meta-inspired animated startup splash screen.
 * Matches native expo-splash-screen polarity and fades smoothly into the initial route.
 */
export function AppSplashScreen({
  isReady,
  onTransitionComplete,
}: AppSplashScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors, isReduceMotionEnabled } = useTheme();

  const containerOpacity = useSharedValue(1);
  const logoScale = useSharedValue(isReduceMotionEnabled ? 1 : 0.88);
  const logoOpacity = useSharedValue(isReduceMotionEnabled ? 1 : 0);
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0.18);
  const pulseProgress = useSharedValue(0);

  useEffect(() => {
    if (isReduceMotionEnabled) {
      logoScale.value = 1;
      logoOpacity.value = 1;
      return;
    }

    logoOpacity.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withSpring(1, {
      damping: 16,
      stiffness: 180,
      mass: 0.8,
    });

    ringScale.value = withRepeat(
      withSequence(
        withTiming(1.22, { duration: 1100, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0.05, { duration: 1100, easing: Easing.out(Easing.ease) }),
        withTiming(0.2, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    pulseProgress.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [
    isReduceMotionEnabled,
    logoOpacity,
    logoScale,
    pulseProgress,
    ringOpacity,
    ringScale,
  ]);

  useEffect(() => {
    if (!isReady) return;

    const complete = () => {
      onTransitionComplete?.();
    };

    if (isReduceMotionEnabled) {
      containerOpacity.value = withTiming(
        0,
        { duration: 140 },
        (finished) => {
          if (finished) runOnJS(complete)();
        }
      );
      return;
    }

    // Brief brand beat so the logo transition settles before fading smoothly
    containerOpacity.value = withDelay(
      420,
      withTiming(
        0,
        { duration: 260, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(complete)();
        }
      )
    );
  }, [containerOpacity, isReady, isReduceMotionEnabled, onTransitionComplete]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const logoWrapStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    opacity: 0.45 + pulseProgress.value * 0.55,
    transform: [{ scaleX: 0.72 + pulseProgress.value * 0.28 }],
  }));

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        { backgroundColor: colors.background.main },
        containerStyle,
      ]}
      accessibilityLabel="Loading Farmket"
    >
      <View style={styles.centerStage}>
        {!isReduceMotionEnabled ? (
          <Animated.View
            style={[
              styles.haloRing,
              {
                backgroundColor: colors.brand.primary,
              },
              haloStyle,
            ]}
          />
        ) : null}

        <Animated.View style={[styles.logoBox, logoWrapStyle]}>
          <FarmketLogoIcon size={88} />
        </Animated.View>
      </View>

      <View
        style={[
          styles.bottomFooter,
          { paddingBottom: Math.max(insets.bottom, 24) + 12 },
        ]}
      >
        <AppText
          variant="h2"
          weight="bold"
          color={colors.brand.text}
          style={styles.wordmark}
        >
          Farmket
        </AppText>

        <View
          style={[
            styles.loaderTrack,
            { backgroundColor: colors.semantic.primaryContainer },
          ]}
        >
          <Animated.View
            style={[
              styles.loaderBar,
              { backgroundColor: colors.brand.primary },
              barStyle,
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloRing: {
    position: 'absolute',
    width: 132,
    height: 132,
    borderRadius: 66,
  },
  logoBox: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomFooter: {
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    letterSpacing: -0.4,
  },
  loaderTrack: {
    width: 56,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderBar: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
  },
});
