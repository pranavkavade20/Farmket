import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { AppText } from './AppText';
import { AppCard } from './AppCard';
import { AppBadge } from './AppBadge';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getCropStageLabel } from '../../i18n/labels';
import { formatDate } from '../../utils/format';
import type { CropGrowth } from '../../api/crops';
import { Sprout, Calendar, Package, CheckCircle2 } from 'lucide-react-native';

const STAGES = [
  { key: 'PLANTED', label: 'Planted', index: 0 },
  { key: 'GROWING', label: 'Growing', index: 1 },
  { key: 'NEAR_HARVEST', label: 'Near Harvest', index: 2 },
  { key: 'HARVESTED', label: 'Harvested', index: 3 },
] as const;

interface AppCropCardProps {
  crop: CropGrowth;
  onPress?: (crop: CropGrowth) => void;
  action?: React.ReactNode;
  showTimeline?: boolean;
  style?: ViewStyle;
}

export const AppCropCard: React.FC<AppCropCardProps> = ({
  crop,
  onPress,
  action,
  showTimeline = true,
  style,
}) => {
  const { colors, radius, shadows } = useTheme();
  const { t, locale } = useI18n();
  const primaryImage =
    crop.product_details?.images?.find((i) => i.is_primary)?.image ||
    crop.product_details?.images?.[0]?.image;

  const currentStageIndex = STAGES.findIndex(
    (s) => s.key === crop.stage?.toUpperCase()
  );
  const effectiveIndex = currentStageIndex >= 0 ? currentStageIndex : 0;
  const availableQty = Number(crop.available_quantity || 0);

  const stageColorKeyMap: Record<string, keyof typeof colors.cropStage> = {
    PLANTED: 'planted',
    GROWING: 'growing',
    NEAR_HARVEST: 'nearHarvest',
    HARVESTED: 'harvested',
  };

  const content = (
    <AppCard
      variant="elevated"
      padding="lg"
      borderRadius={radius.lg}
      style={[styles.card, style]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.imageContainer,
            { backgroundColor: colors.background.container },
          ]}
        >
          {primaryImage ? (
            <Image
              source={{ uri: primaryImage }}
              style={styles.image}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View
              style={[
                styles.placeholderImage,
                { backgroundColor: colors.semantic.primaryContainer },
              ]}
            >
              <Sprout size={26} color={colors.brand.primary} />
            </View>
          )}
        </View>

        <View style={styles.mainInfo}>
          <View style={styles.badgeRow}>
            <AppBadge stage={crop.stage} size="xs" label="" />
            {crop.organic && (
              <AppBadge
                label={t('marketplace.organic')}
                variant="organic"
                size="xs"
                style={{ marginLeft: 6 }}
              />
            )}
          </View>

          <AppText
            variant="h3"
            weight="bold"
            numberOfLines={1}
            style={styles.cropTitle}
          >
            {crop.crop_name || crop.product_details?.name || t('crops.farmCropDefault')}
          </AppText>

          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
            {t('crops.cultivatedBy', { farmer: crop.farmer_name || t('crops.partnerFarm') })}
          </AppText>
        </View>
      </View>

      {showTimeline && (
        <View style={styles.timelineContainer}>
          <View style={styles.timelineNodesRow}>
            {STAGES.map((s, idx) => {
              const isPast = idx < effectiveIndex;
              const isCurrent = idx === effectiveIndex;
              const stageKey = stageColorKeyMap[s.key] || 'growing';
              const stageColor = isCurrent
                ? colors.cropStage[stageKey].color
                : isPast
                ? colors.brand.primary
                : colors.border.subtle;

              return (
                <React.Fragment key={s.key}>
                  {idx > 0 && (
                    <View
                      style={[
                        styles.connectorBar,
                        {
                          backgroundColor:
                            idx <= effectiveIndex
                              ? colors.brand.primary
                              : colors.border.subtle,
                        },
                      ]}
                    />
                  )}
                  <View style={styles.stageNodeWrapper}>
                    <View
                      style={[
                        styles.stageNode,
                        {
                          borderColor: stageColor,
                          backgroundColor: colors.background.surface,
                        },
                        (isPast || isCurrent) && { backgroundColor: stageColor },
                        isCurrent && [styles.stageNodeCurrent, shadows.xs],
                      ]}
                    >
                      {isPast ? (
                        <CheckCircle2 size={10} color="#FFFFFF" />
                      ) : (
                        <View
                          style={[
                            styles.innerDot,
                            {
                              backgroundColor: isCurrent
                                ? '#FFFFFF'
                                : 'transparent',
                            },
                          ]}
                        />
                      )}
                    </View>
                    <AppText
                      variant="label"
                      color={isCurrent ? colors.text.primary : colors.text.muted}
                      weight={isCurrent ? 'bold' : 'normal'}
                      style={styles.stageLabel}
                    >
                      {getCropStageLabel(t, s.key)}
                    </AppText>
                  </View>
                </React.Fragment>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <AppText variant="caption" weight="medium" color={colors.text.secondary}>
            {t('crops.growthCycle')}
          </AppText>
          <AppText
            variant="caption"
            weight="bold"
            color={colors.brand.text}
            tabularNums
          >
            {t('crops.pctComplete', { pct: crop.progress || 0 })}
          </AppText>
        </View>
        <View
          style={[
            styles.progressBarBg,
            { backgroundColor: colors.background.containerHigh },
          ]}
        >
          <View
            style={[
              styles.progressBarFill,
              {
                backgroundColor: colors.brand.primary,
                width: `${Math.min(100, Math.max(6, crop.progress || 0))}%`,
              },
            ]}
          />
        </View>
      </View>

      <View
        style={[styles.metaRow, { borderTopColor: colors.border.subtle }]}
      >
        <View style={styles.metaItem}>
          <Calendar size={14} color={colors.brand.primary} />
          <View style={{ marginLeft: 6 }}>
            <AppText variant="label" color={colors.text.muted}>
              {t('crops.targetHarvestCaps')}
            </AppText>
            <AppText variant="caption" weight="semibold" color={colors.text.primary}>
              {formatDate(crop.expected_harvest_date, locale)}
            </AppText>
          </View>
        </View>

        <View style={styles.metaItem}>
          <Package size={14} color={colors.brand.yellow} />
          <View style={{ marginLeft: 6 }}>
            <AppText variant="label" color={colors.text.muted}>
              {t('crops.availableYieldCaps')}
            </AppText>
            <AppText
              variant="caption"
              weight="semibold"
              color={colors.text.primary}
              tabularNums
            >
              {availableQty} {t('units.kg')}
            </AppText>
          </View>
        </View>
      </View>

      {action && <View style={styles.actionContainer}>{action}</View>}
    </AppCard>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={() => onPress(crop)} activeOpacity={0.86}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageContainer: {
    width: 60,
    height: 60,
    borderRadius: 12,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  cropTitle: {
    fontSize: 16,
    marginBottom: 2,
  },
  timelineContainer: {
    marginTop: 14,
    paddingTop: 8,
    paddingBottom: 4,
  },
  timelineNodesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  connectorBar: {
    flex: 1,
    height: 2,
    marginHorizontal: 2,
    marginBottom: 16,
  },
  stageNodeWrapper: {
    alignItems: 'center',
    width: 60,
  },
  stageNode: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageNodeCurrent: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
  },
  innerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  stageLabel: {
    fontSize: 9,
    marginTop: 4,
    textAlign: 'center',
  },
  progressSection: {
    marginTop: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionContainer: {
    marginTop: 14,
  },
});
