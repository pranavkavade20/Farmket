import React from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { ArrowRight } from 'lucide-react-native';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';
import { AppButton, AppText } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { storage } from '../../utils/storage';

const WELCOME_HERO_IMAGE = require('../../../assets/images/welcome-hero.jpg');

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const safeTopInset = useSafeTopInset();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { colors, radius, isReduceMotionEnabled } = useTheme();
  const { t } = useI18n();

  const heroSize = Math.max(200, Math.min(width - 64, Math.round(height * 0.34), 300));

  const handleSignIn = async () => {
    await storage.setOnboardingCompleted(true);
    router.push('/(auth)/login');
  };

  const handleCreateAccount = async () => {
    await storage.setOnboardingCompleted(true);
    router.push('/(auth)/register');
  };

  const handleBrowseGuest = async () => {
    await storage.setOnboardingCompleted(true);
    router.replace('/(tabs)');
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.main,
          paddingTop: safeTopInset,
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Top Brand Lockup */}
        <Animated.View
          entering={isReduceMotionEnabled ? undefined : FadeIn.duration(320)}
          style={styles.brandHeader}
        >
          <FarmketLogo size={34} wordmarkSize="lg" />
        </Animated.View>

        {/* Minimal Hero Visual + Welcoming Copy */}
        <View style={styles.centerSection}>
          <Animated.View
            entering={
              isReduceMotionEnabled ? undefined : FadeInDown.duration(380).delay(60)
            }
            style={[
              styles.heroFrame,
              {
                width: heroSize,
                height: heroSize,
                borderRadius: radius.xxl + 4,
                borderColor: colors.border.subtle,
                backgroundColor: colors.background.elevated,
              },
            ]}
          >
            <Image
              source={WELCOME_HERO_IMAGE}
              style={styles.heroImage}
              contentFit="cover"
              transition={220}
              accessibilityLabel={t('auth.welcomeHeroAlt')}
            />
          </Animated.View>

          <Animated.View
            entering={
              isReduceMotionEnabled ? undefined : FadeInDown.duration(380).delay(140)
            }
            style={styles.copySection}
          >
            <AppText
              variant="display"
              weight="bold"
              align="center"
              color={colors.text.primary}
              style={styles.headline}
            >
              {t('auth.welcomeHeadline')}
            </AppText>

            <AppText
              variant="body"
              align="center"
              color={colors.text.secondary}
              style={styles.description}
            >
              {t('auth.welcomeDesc')}
            </AppText>
          </Animated.View>
        </View>

        {/* Bottom Auth Actions */}
        <Animated.View
          entering={
            isReduceMotionEnabled ? undefined : FadeInDown.duration(380).delay(220)
          }
          style={styles.actionsSection}
        >
          <AppButton
            title={t('auth.signInBtn')}
            variant="primary"
            size="lg"
            shape="pill"
            fullWidth
            onPress={handleSignIn}
            rightIcon={
              <ArrowRight
                size={18}
                color={colors.text.onPrimary}
                strokeWidth={2.4}
              />
            }
          />

          <AppButton
            title={t('auth.createAccountSubmit')}
            variant="outline"
            size="lg"
            shape="pill"
            fullWidth
            onPress={handleCreateAccount}
          />

          <TouchableOpacity
            onPress={handleBrowseGuest}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 16, right: 16 }}
            accessibilityRole="button"
            accessibilityLabel={t('auth.welcomeBrowseGuest')}
            style={styles.guestLink}
          >
            <AppText variant="bodySmall" weight="semibold" color={colors.brand.text}>
              {t('auth.welcomeBrowseGuest')}
            </AppText>
          </TouchableOpacity>
        </Animated.View>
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
    paddingBottom: 8,
  },
  brandHeader: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 8,
  },
  centerSection: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 12,
  },
  heroFrame: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  copySection: {
    alignItems: 'center',
    maxWidth: 330,
    gap: 10,
  },
  headline: {
    fontSize: 30,
    lineHeight: 37,
    letterSpacing: -0.7,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
  },
  actionsSection: {
    gap: 12,
    paddingTop: 8,
  },
  guestLink: {
    alignSelf: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
