import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { ArrowRight, Calendar, MessageSquare, Sprout } from 'lucide-react-native';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';
import { AppButton, AppText } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { storage } from '../../utils/storage';

interface OnboardingSlideData {
  id: string;
  tag: string;
  title: string;
  description: string;
  image: ImageSourcePropType;
  icon: typeof Sprout;
}

const SLIDES: OnboardingSlideData[] = [
  {
    id: 'marketplace',
    tag: 'Direct Marketplace',
    title: 'Fresh Produce,\nStraight from Farms',
    description:
      'Browse seasonal harvests listed directly by local farmers with transparent pricing and doorstep delivery.',
    image: require('../../../assets/images/onboarding-marketplace.jpg'),
    icon: Sprout,
  },
  {
    id: 'crops',
    tag: 'Live Crop Lifecycle',
    title: 'Track Crops &\nPre-Book Harvests',
    description:
      'Follow real-time cultivation milestones from sowing to harvest and reserve upcoming batches early.',
    image: require('../../../assets/images/onboarding-crops.jpg'),
    icon: Calendar,
  },
  {
    id: 'community',
    tag: 'Direct Connection',
    title: 'Chat Directly with\nVerified Growers',
    description:
      'Message local farmers in real time, explore farm storefronts, and follow community harvest updates.',
    image: require('../../../assets/images/onboarding-community.jpg'),
    icon: MessageSquare,
  },
];

interface SlideCardProps {
  item: OnboardingSlideData;
  index: number;
  width: number;
  illustrationSize: number;
  scrollX: SharedValue<number>;
  reduceMotion: boolean;
}

function OnboardingSlideItem({
  item,
  index,
  width,
  illustrationSize,
  scrollX,
  reduceMotion,
}: SlideCardProps) {
  const { colors, radius } = useTheme();
  const TagIcon = item.icon;

  const visualStyle = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const scale = interpolate(
      scrollX.value,
      inputRange,
      [0.9, 1, 0.9],
      Extrapolation.CLAMP
    );
    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [0.55, 1, 0.55],
      Extrapolation.CLAMP
    );
    const translateX = interpolate(
      scrollX.value,
      inputRange,
      [24, 0, -24],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ scale }, { translateX }],
    };
  });

  const copyStyle = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [0.35, 1, 0.35],
      Extrapolation.CLAMP
    );
    const translateY = interpolate(
      scrollX.value,
      inputRange,
      [14, 0, 14],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  return (
    <View style={[styles.slidePage, { width }]}>
      <Animated.View
        style={[
          styles.illustrationFrame,
          {
            width: illustrationSize,
            height: illustrationSize,
            borderRadius: radius.xxl + 4,
            borderColor: colors.border.subtle,
            backgroundColor: colors.background.elevated,
          },
          visualStyle,
        ]}
      >
        <Image
          source={item.image}
          style={styles.illustrationImage}
          contentFit="cover"
          transition={200}
          accessibilityLabel={item.tag}
        />
      </Animated.View>

      <Animated.View style={[styles.copyBlock, copyStyle]}>
        <View
          style={[
            styles.tagPill,
            {
              backgroundColor: colors.semantic.primaryContainer,
              borderRadius: radius.pill,
            },
          ]}
        >
          <TagIcon
            size={13}
            color={colors.semantic.onPrimaryContainer}
            strokeWidth={2.2}
          />
          <AppText
            variant="label"
            weight="bold"
            color={colors.semantic.onPrimaryContainer}
          >
            {item.tag}
          </AppText>
        </View>

        <AppText
          variant="h1"
          weight="bold"
          align="center"
          color={colors.text.primary}
          style={styles.slideTitle}
        >
          {item.title}
        </AppText>

        <AppText
          variant="body"
          align="center"
          color={colors.text.secondary}
          style={styles.slideDescription}
        >
          {item.description}
        </AppText>
      </Animated.View>
    </View>
  );
}

interface PaginationDotProps {
  index: number;
  width: number;
  scrollX: SharedValue<number>;
  activeColor: string;
  inactiveColor: string;
  onPress: () => void;
}

function PaginationDot({
  index,
  width,
  scrollX,
  activeColor,
  inactiveColor,
  onPress,
}: PaginationDotProps) {
  const dotStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const dotWidth = interpolate(
      scrollX.value,
      inputRange,
      [8, 26, 8],
      Extrapolation.CLAMP
    );
    const backgroundColor = interpolateColor(scrollX.value, inputRange, [
      inactiveColor,
      activeColor,
      inactiveColor,
    ]);
    return {
      width: dotWidth,
      backgroundColor,
    };
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={`Go to slide ${index + 1}`}
    >
      <Animated.View style={[styles.dot, dotStyle]} />
    </TouchableOpacity>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const safeTopInset = useSafeTopInset();
  const { width, height } = useWindowDimensions();
  const { colors, isReduceMotionEnabled } = useTheme();
  const { t } = useI18n();

  const slides: OnboardingSlideData[] = [
    {
      ...SLIDES[0],
      tag: t('auth.onboardingTag1'),
      title: t('auth.onboardingTitle1'),
      description: t('auth.onboardingDesc1'),
    },
    {
      ...SLIDES[1],
      tag: t('auth.onboardingTag2'),
      title: t('auth.onboardingTitle2'),
      description: t('auth.onboardingDesc2'),
    },
    {
      ...SLIDES[2],
      tag: t('auth.onboardingTag3'),
      title: t('auth.onboardingTitle3'),
      description: t('auth.onboardingDesc3'),
    },
  ];

  const listRef = useRef<FlatList<OnboardingSlideData>>(null);
  const scrollX = useSharedValue(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completing, setCompleting] = useState(false);

  const isLastSlide = currentIndex === SLIDES.length - 1;
  const illustrationSize = Math.max(
    210,
    Math.min(width - 56, Math.round(height * 0.37), 336)
  );

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
      if (nextIndex >= 0 && nextIndex < SLIDES.length) {
        setCurrentIndex(nextIndex);
      }
    },
    [width]
  );

  const completeOnboarding = useCallback(async () => {
    if (completing) return;
    setCompleting(true);
    try {
      await storage.setOnboardingCompleted(true);
    } finally {
      router.replace('/(auth)/welcome');
    }
  }, [completing, router]);

  const handleNext = () => {
    if (isLastSlide) {
      completeOnboarding();
      return;
    }
    const nextIdx = currentIndex + 1;
    listRef.current?.scrollToIndex({
      index: nextIdx,
      animated: !isReduceMotionEnabled,
    });
    setCurrentIndex(nextIdx);
  };

  const handleJumpToSlide = (idx: number) => {
    listRef.current?.scrollToIndex({
      index: idx,
      animated: !isReduceMotionEnabled,
    });
    setCurrentIndex(idx);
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
      {/* Minimal Top Bar */}
      <View style={styles.topBar}>
        <FarmketLogo size={26} wordmarkSize="sm" />

        {!isLastSlide ? (
          <TouchableOpacity
            onPress={completeOnboarding}
            disabled={completing}
            activeOpacity={0.65}
            hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel={t('common.skip')}
            style={styles.skipBtn}
          >
            <AppText variant="body" weight="semibold" color={colors.text.secondary}>
              {t('common.skip')}
            </AppText>
          </TouchableOpacity>
        ) : (
          <View style={styles.skipSpacer} />
        )}
      </View>

      {/* Horizontal Swipable Feature Slides */}
      <Animated.FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        renderItem={({ item, index }) => (
          <OnboardingSlideItem
            item={item}
            index={index}
            width={width}
            illustrationSize={illustrationSize}
            scrollX={scrollX}
            reduceMotion={isReduceMotionEnabled}
          />
        )}
        style={styles.carousel}
      />

      {/* Bottom Indicator & Primary Action */}
      <View style={styles.bottomFooter}>
        <View style={styles.dotsRow}>
          {SLIDES.map((slide, idx) => (
            <PaginationDot
              key={slide.id}
              index={idx}
              width={width}
              scrollX={scrollX}
              activeColor={colors.brand.primary}
              inactiveColor={colors.border.subtle}
              onPress={() => handleJumpToSlide(idx)}
            />
          ))}
        </View>

        <AppButton
          title={isLastSlide ? t('auth.onboardingGetStarted') : t('common.next')}
          variant="primary"
          size="lg"
          shape="pill"
          fullWidth
          loading={completing}
          onPress={handleNext}
          rightIcon={
            <ArrowRight
              size={18}
              color={colors.text.onPrimary}
              strokeWidth={2.4}
            />
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
    minHeight: 52,
  },
  skipBtn: {
    minHeight: 40,
    paddingHorizontal: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipSpacer: {
    width: 48,
    height: 40,
  },
  carousel: {
    flex: 1,
  },
  slidePage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 24,
  },
  illustrationFrame: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  illustrationImage: {
    width: '100%',
    height: '100%',
  },
  copyBlock: {
    alignItems: 'center',
    maxWidth: 340,
    gap: 10,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 2,
  },
  slideTitle: {
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  slideDescription: {
    fontSize: 15,
    lineHeight: 22,
  },
  bottomFooter: {
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
});
