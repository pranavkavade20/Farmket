import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getCropStageLabel, getOrderStatusLabel, getReservationStatusLabel } from '../../i18n/labels';
import { Leaf } from 'lucide-react-native';

export interface AppBadgeProps {
  label: string;
  variant?:
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'brand'
    | 'neutral'
    | 'cropStage'
    | 'orderStatus'
    | 'marketState'
    | 'organic';
  stage?: 'PLANTED' | 'GROWING' | 'NEAR_HARVEST' | 'HARVESTED' | string;
  status?: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | string;
  marketState?:
    | 'AVAILABLE_NOW'
    | 'READY_FOR_PREBOOKING'
    | 'READY_TO_HARVEST'
    | 'LOW_STOCK'
    | 'SOLD_OUT'
    | string;
  size?: 'xs' | 'sm' | 'md';
  shape?: 'chip' | 'pill';
  icon?: React.ReactNode;
  showDot?: boolean;
  style?: ViewStyle;
}

export const AppBadge: React.FC<AppBadgeProps> = ({
  label,
  variant = 'neutral',
  stage,
  status,
  marketState,
  size = 'md',
  shape = 'pill',
  icon,
  showDot = false,
  style,
}) => {
  const { colors, radius } = useTheme();
  const { t } = useI18n();

  let badgeColor = colors.text.secondary;
  let badgeBg = colors.background.variant;
  let borderColor = colors.border.subtle;
  let displayLabel = label;
  let effectiveIcon = icon;

  if (variant === 'organic') {
    badgeColor = colors.status.successText;
    badgeBg = colors.status.successMuted;
    borderColor = 'transparent';
    displayLabel = label || t('marketplace.organic');
    effectiveIcon =
      effectiveIcon || (
        <Leaf size={11} color={colors.status.successText} strokeWidth={2.4} />
      );
  } else if (stage || variant === 'cropStage') {
    const s = (stage || label).toUpperCase();
    if (s === 'PLANTED') {
      badgeColor = colors.cropStage.planted.color;
      badgeBg = colors.cropStage.planted.bg;
      borderColor = colors.cropStage.planted.border;
      displayLabel = getCropStageLabel(t, 'PLANTED');
    } else if (s === 'GROWING') {
      badgeColor = colors.cropStage.growing.color;
      badgeBg = colors.cropStage.growing.bg;
      borderColor = colors.cropStage.growing.border;
      displayLabel = getCropStageLabel(t, 'GROWING');
    } else if (s === 'NEAR_HARVEST') {
      badgeColor = colors.cropStage.nearHarvest.color;
      badgeBg = colors.cropStage.nearHarvest.bg;
      borderColor = colors.cropStage.nearHarvest.border;
      displayLabel = getCropStageLabel(t, 'NEAR_HARVEST');
    } else if (s === 'HARVESTED') {
      badgeColor = colors.cropStage.harvested.color;
      badgeBg = colors.cropStage.harvested.bg;
      borderColor = colors.cropStage.harvested.border;
      displayLabel = getCropStageLabel(t, 'HARVESTED');
    }
  } else if (status || variant === 'orderStatus') {
    const st = (status || label).toLowerCase();
    if (st === 'pending') {
      badgeColor = colors.orderStatus.pending.color;
      badgeBg = colors.orderStatus.pending.bg;
      borderColor = colors.orderStatus.pending.border;
      displayLabel = getOrderStatusLabel(t, 'pending');
    } else if (st === 'processing') {
      badgeColor = colors.orderStatus.processing.color;
      badgeBg = colors.orderStatus.processing.bg;
      borderColor = colors.orderStatus.processing.border;
      displayLabel = getOrderStatusLabel(t, 'processing');
    } else if (st === 'shipped') {
      badgeColor = colors.orderStatus.shipped.color;
      badgeBg = colors.orderStatus.shipped.bg;
      borderColor = colors.orderStatus.shipped.border;
      displayLabel = getOrderStatusLabel(t, 'shipped');
    } else if (st === 'delivered' || st === 'confirmed' || st === 'completed') {
      badgeColor = colors.orderStatus.delivered.color;
      badgeBg = colors.orderStatus.delivered.bg;
      borderColor = colors.orderStatus.delivered.border;
      displayLabel =
        st === 'confirmed'
          ? getOrderStatusLabel(t, 'confirmed')
          : st === 'completed'
          ? getReservationStatusLabel(t, 'COMPLETED')
          : getOrderStatusLabel(t, 'delivered');
    } else if (st === 'cancelled' || st === 'rejected') {
      badgeColor = colors.orderStatus.cancelled.color;
      badgeBg = colors.orderStatus.cancelled.bg;
      borderColor = colors.orderStatus.cancelled.border;
      displayLabel =
        st === 'rejected'
          ? getReservationStatusLabel(t, 'REJECTED')
          : getOrderStatusLabel(t, 'cancelled');
    }
  } else if (marketState || variant === 'marketState') {
    const ms = (marketState || label).toUpperCase();
    if (ms === 'AVAILABLE_NOW') {
      badgeColor = colors.marketState.availableNow.color;
      badgeBg = colors.marketState.availableNow.bg;
      borderColor = colors.marketState.availableNow.border;
      displayLabel = t('marketplace.stateAvailableNow');
    } else if (ms === 'READY_FOR_PREBOOKING') {
      badgeColor = colors.marketState.readyForPrebooking.color;
      badgeBg = colors.marketState.readyForPrebooking.bg;
      borderColor = colors.marketState.readyForPrebooking.border;
      displayLabel = t('marketplace.statePrebookOpen');
    } else if (ms === 'READY_TO_HARVEST') {
      badgeColor = colors.marketState.readyToHarvest.color;
      badgeBg = colors.marketState.readyToHarvest.bg;
      borderColor = colors.marketState.readyToHarvest.border;
      displayLabel = t('marketplace.stateHarvestSoon');
    } else if (ms === 'LOW_STOCK') {
      badgeColor = colors.marketState.lowStock.color;
      badgeBg = colors.marketState.lowStock.bg;
      borderColor = colors.marketState.lowStock.border;
      displayLabel = t('marketplace.stateLowStock');
    } else if (ms === 'SOLD_OUT') {
      badgeColor = colors.marketState.soldOut.color;
      badgeBg = colors.marketState.soldOut.bg;
      borderColor = colors.marketState.soldOut.border;
      displayLabel = t('marketplace.stateSoldOut');
    }
  } else {
    switch (variant) {
      case 'success':
        badgeColor = colors.status.successText;
        badgeBg = colors.status.successMuted;
        borderColor = 'transparent';
        break;
      case 'warning':
        badgeColor = colors.status.warningText;
        badgeBg = colors.status.warningMuted;
        borderColor = 'transparent';
        break;
      case 'danger':
        badgeColor = colors.status.dangerText;
        badgeBg = colors.status.dangerMuted;
        borderColor = 'transparent';
        break;
      case 'info':
        badgeColor = colors.status.infoText;
        badgeBg = colors.status.infoMuted;
        borderColor = 'transparent';
        break;
      case 'brand':
        badgeColor = colors.semantic.onPrimaryContainer;
        badgeBg = colors.semantic.primaryContainer;
        borderColor = 'transparent';
        break;
      case 'neutral':
      default:
        badgeColor = colors.text.secondary;
        badgeBg = colors.background.variant;
        borderColor = colors.border.subtle;
        break;
    }
  }

  const getPadding = () => {
    if (size === 'xs') return { paddingHorizontal: 8, paddingVertical: 2 };
    if (size === 'sm') return { paddingHorizontal: 10, paddingVertical: 4 };
    return { paddingHorizontal: 12, paddingVertical: 5 };
  };

  const getFontSize = () => {
    if (size === 'xs') return 10;
    if (size === 'sm') return 11;
    return 12;
  };

  return (
    <View
      style={[
        styles.badge,
        getPadding(),
        {
          backgroundColor: badgeBg,
          borderColor,
          borderWidth: borderColor === 'transparent' ? 0 : 1,
          borderRadius: shape === 'chip' ? radius.chip : radius.pill,
        },
        style,
      ]}
    >
      {showDot && (
        <View style={[styles.dot, { backgroundColor: badgeColor }]} />
      )}
      {effectiveIcon && <View style={styles.iconContainer}>{effectiveIcon}</View>}
      <AppText
        weight="bold"
        color={badgeColor}
        style={[styles.text, { fontSize: getFontSize() }]}
      >
        {displayLabel}
      </AppText>
    </View>
  );
};

export const StatusBadge = AppBadge;

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  iconContainer: {
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    letterSpacing: 0.25,
  },
});
