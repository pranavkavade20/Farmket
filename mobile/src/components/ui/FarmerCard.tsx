import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { MapPin, Star, CheckCircle2, ChevronRight, Leaf } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import type { FarmerProfile } from '../../api/farmers';
import { AppCard } from './AppCard';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { AppBadge } from './AppBadge';

export interface FarmerCardProps {
  farmer: FarmerProfile;
  onPress?: (farmer: FarmerProfile) => void;
  style?: ViewStyle;
}

export function FarmerCard({ farmer, onPress, style }: FarmerCardProps) {
  const { colors, radius } = useTheme();
  const { t } = useI18n();
  const fullName = farmer.user?.first_name
    ? `${farmer.user.first_name} ${farmer.user.last_name || ''}`.trim()
    : farmer.user?.username || t('marketplace.farmProducer');
  const farmTitle = farmer.farm_name || t('marketplace.farmersFarm', { name: fullName });
  const ratingValue = farmer.rating ? Number(farmer.rating).toFixed(1) : null;

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={() => onPress?.(farmer)}
      accessibilityRole="button"
      accessibilityLabel={t('marketplace.viewFarmAria', { name: farmTitle })}
    >
      <AppCard
        variant="default"
        padding="md"
        borderRadius={radius.lg}
        style={[styles.card, style]}
      >
        <View style={styles.row}>
          <Avatar
            src={farmer.user?.profile_picture}
            name={farmTitle}
            size={52}
            isOnline={Boolean(farmer.user?.is_online)}
          />

          <View style={styles.info}>
            <View style={styles.titleRow}>
              <AppText
                variant="body"
                weight="bold"
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {farmTitle}
              </AppText>
              {Boolean(farmer.is_farmer_verified || farmer.user?.is_farmer_verified) && (
                <CheckCircle2
                  size={15}
                  color={colors.brand.primary}
                  style={{ marginLeft: 5 }}
                />
              )}
            </View>

            <View style={styles.metaRow}>
              <MapPin size={12} color={colors.text.muted} />
              <AppText
                variant="caption"
                color={colors.text.secondary}
                numberOfLines={1}
                style={{ marginLeft: 4, flexShrink: 1 }}
              >
                {farmer.location || t('marketplace.localFarm')}
              </AppText>
            </View>

            <View style={styles.badgesRow}>
              {farmer.organic_certified && (
                <AppBadge
                  label={t('marketplace.organicClaimBadge')}
                  variant="organic"
                  size="xs"
                  icon={<Leaf size={10} color={colors.status.successText} />}
                />
              )}
              {ratingValue && (
                <View style={styles.ratingPill}>
                  <Star
                    size={12}
                    color={colors.brand.yellow}
                    fill={colors.brand.yellow}
                  />
                  <AppText
                    variant="caption"
                    weight="bold"
                    color={colors.text.primary}
                    style={{ marginLeft: 3 }}
                  >
                    {ratingValue}
                  </AppText>
                </View>
              )}
              {farmer.total_sales > 0 && (
                <AppText variant="caption" color={colors.text.muted}>
                  {t('marketplace.salesCount', { count: farmer.total_sales })}
                </AppText>
              )}
            </View>
          </View>

          <ChevronRight size={18} color={colors.text.muted} />
        </View>
      </AppCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
