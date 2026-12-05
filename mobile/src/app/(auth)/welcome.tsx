import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { useRouter } from 'expo-router';
import { AppText, AppButton } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';
import { WelcomeIllustration } from '../../components/illustrations/WelcomeIllustration';
import { ArrowRight, Sprout, ShieldCheck, Calendar } from 'lucide-react-native';

const HIGHLIGHTS = [
  {
    headline: 'Fresh Food.\nFair Trade.\nA Greener Tomorrow.',
    subtitle:
      'Connecting local farmers and conscious buyers directly for fresher harvests and fairer prices.',
    badge: 'Direct Farm Commerce',
    icon: Sprout,
  },
  {
    headline: 'Track Crops.\nPre-Book\nNext Harvests.',
    subtitle:
      'Follow real-time cultivation milestones from planting to harvest and reserve batch quotas early.',
    badge: 'Live Crop Lifecycle',
    icon: Calendar,
  },
  {
    headline: 'Verified Growers.\nDirect Chat\n& Orders.',
    subtitle:
      'Message verified producers directly, inspect farm storefronts, and track doorstep delivery.',
    badge: '100% Traceable',
    icon: ShieldCheck,
  },
] as const;

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const safeTopInset = useSafeTopInset();
  const router = useRouter();
  const { colors, radius } = useTheme();
  const [slideIndex, setSlideIndex] = useState(0);

  const activeSlide = HIGHLIGHTS[slideIndex];
  const SlideIcon = activeSlide.icon;

  const handleGetStarted = () => {
    router.replace('/(tabs)');
  };

  const handleLoginPress = () => {
    router.push('/(auth)/login');
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.main,
          paddingTop: safeTopInset,
          paddingBottom: insets.bottom + 16,
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.header}>
          <FarmketLogo size={34} wordmarkSize="lg" />
          <View
            style={[
              styles.tagPill,
              {
                backgroundColor: colors.semantic.primaryContainer,
                borderRadius: radius.pill,
              },
            ]}
          >
            <SlideIcon size={13} color={colors.semantic.onPrimaryContainer} />
            <AppText
              variant="label"
              weight="bold"
              color={colors.semantic.onPrimaryContainer}
              style={{ marginLeft: 5 }}
            >
              {activeSlide.badge}
            </AppText>
          </View>
        </View>

        <View style={styles.textSection}>
          <AppText
            variant="display"
            weight="bold"
            color={colors.text.primary}
            style={styles.headline}
          >
            {activeSlide.headline}
          </AppText>
          <AppText
            variant="bodyLarge"
            color={colors.text.secondary}
            style={styles.subtitle}
          >
            {activeSlide.subtitle}
          </AppText>
        </View>

        <TouchableOpacity
          activeOpacity={0.95}
          onPress={() => setSlideIndex((prev) => (prev + 1) % HIGHLIGHTS.length)}
          style={styles.illustrationContainer}
          accessibilityLabel="Next Farmket highlight"
        >
          <WelcomeIllustration />
        </TouchableOpacity>

        <View style={styles.dotsContainer}>
          {HIGHLIGHTS.map((item, idx) => {
            const isActive = idx === slideIndex;
            return (
              <TouchableOpacity
                key={item.badge}
                onPress={() => setSlideIndex(idx)}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityLabel={`Highlight ${idx + 1}`}
                style={[
                  styles.dot,
                  {
                    width: isActive ? 24 : 8,
                    backgroundColor: isActive
                      ? colors.brand.primary
                      : colors.border.subtle,
                  },
                ]}
              />
            );
          })}
        </View>

        <View style={styles.actionsSection}>
          <AppButton
            title="Explore Marketplace"
            variant="primary"
            size="lg"
            shape="pill"
            fullWidth
            rightIcon={
              <ArrowRight
                size={18}
                color={colors.text.onPrimary}
                strokeWidth={2.4}
              />
            }
            onPress={handleGetStarted}
          />

          <AppButton
            title="Sign In / Create Account"
            variant="outline"
            size="lg"
            shape="pill"
            fullWidth
            onPress={handleLoginPress}
            style={{ marginTop: 10 }}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  header: {
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  textSection: {
    marginTop: 8,
    marginBottom: 10,
  },
  headline: {
    fontSize: 30,
    lineHeight: 37,
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 10,
    lineHeight: 22,
    fontSize: 15,
  },
  illustrationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 14,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  actionsSection: {
    marginTop: 6,
    marginBottom: 8,
  },
});
