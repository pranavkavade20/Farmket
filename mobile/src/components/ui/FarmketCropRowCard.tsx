import React from 'react';
import { View, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { AppText } from './AppText';
import { AppBadge } from './AppBadge';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  TomatoesIllustration,
  SpinachIllustration,
  CarrotsIllustration,
} from '../illustrations/ProduceIllustrations';
import { ChevronRight, Sprout } from 'lucide-react-native';

export interface FarmketCropRowCardProps {
  id: number | string;
  name: string;
  stage: 'Growing' | 'Harvest Ready' | 'Planted' | 'Harvested' | string;
  expectedDate?: string;
  imageUrl?: string | null;
  progress?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const FarmketCropRowCard: React.FC<FarmketCropRowCardProps> = ({
  name,
  stage,
  expectedDate,
  imageUrl,
  progress,
  onPress,
  style,
}) => {
  const { colors, radius, shadows } = useTheme();
  const { t } = useI18n();
  const normalizedName = name.toLowerCase();
  const stageUpper = stage.toUpperCase();
  const mappedStage = stageUpper.includes('HARVEST READY')
    ? 'NEAR_HARVEST'
    : stageUpper.includes('PLANTED')
    ? 'PLANTED'
    : stageUpper.includes('HARVESTED')
    ? 'HARVESTED'
    : 'GROWING';

  const renderThumbnail = () => {
    if (imageUrl) {
      return (
        <Image
          source={{ uri: imageUrl }}
          style={styles.thumbnail}
          contentFit="cover"
          transition={200}
        />
      );
    }
    if (normalizedName.includes('tomato')) {
      return <TomatoesIllustration size={44} />;
    }
    if (
      normalizedName.includes('spinach') ||
      normalizedName.includes('palak') ||
      normalizedName.includes('green')
    ) {
      return <SpinachIllustration size={44} />;
    }
    if (normalizedName.includes('carrot')) {
      return <CarrotsIllustration size={44} />;
    }
    return (
      <View style={styles.placeholder}>
        <Sprout size={24} color={colors.brand.primary} />
      </View>
    );
  };

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: colors.background.surface,
          borderColor: colors.border.subtle,
          borderRadius: radius.lg,
        },
        shadows.xs,
        style,
      ]}
    >
      <View
        style={[
          styles.thumbContainer,
          { backgroundColor: colors.background.container },
        ]}
      >
        {renderThumbnail()}
      </View>

      <View style={styles.infoCol}>
        <View style={styles.titleBadgeRow}>
          <AppText
            variant="body"
            weight="bold"
            color={colors.text.primary}
            numberOfLines={1}
            style={styles.title}
          >
            {name}
          </AppText>
          <AppBadge stage={mappedStage} label={stage} size="xs" />
        </View>

        {progress !== undefined ? (
          <View style={styles.progressRow}>
            <View
              style={[
                styles.progressTrack,
                { backgroundColor: colors.background.containerHigh },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.brand.primary,
                    width: `${Math.min(100, Math.max(8, progress))}%`,
                  },
                ]}
              />
            </View>
            <AppText
              variant="label"
              weight="bold"
              color={colors.brand.text}
              tabularNums
            >
              {progress}%
            </AppText>
          </View>
        ) : expectedDate ? (
          <AppText
            variant="caption"
            color={colors.text.muted}
            style={styles.dateText}
          >
            {t('crops.expectedPrefix', { date: expectedDate })}
          </AppText>
        ) : null}
      </View>

      <ChevronRight size={18} color={colors.text.muted} strokeWidth={2} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  thumbContainer: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  thumbnail: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  placeholder: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    flex: 1,
    marginRight: 8,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flexShrink: 1,
  },
  dateText: {
    marginTop: 4,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
