import {
  getActiveLocale,
  translateActive,
  type SupportedLocale,
  type TranslateFn,
} from '../../../i18n/I18nContext.tsx';
import { getUnitLabel } from '../../../i18n/labels.ts';
import { formatDate, formatNumber } from '../../../lib/utils/format.ts';
import type { CropGrowth, CropStage } from '../../../types/crops.ts';

export interface HarvestTiming {
  label: string;
  badgeClass: string;
  daysRemaining: number;
  isOverdue: boolean;
  isToday: boolean;
  isHarvested: boolean;
  formattedDate: string;
}

/**
 * Calculates human-friendly contextual harvest timing.
 */
export function getHarvestTiming(
  expectedDateStr?: string | null,
  stage?: CropStage | string,
  actualDateStr?: string | null,
  referenceDate: Date = new Date(),
  t: TranslateFn = translateActive,
  locale: SupportedLocale = getActiveLocale()
): HarvestTiming {
  if (stage === 'HARVESTED') {
    const dateSource = actualDateStr || expectedDateStr;
    const dateFormatted = dateSource
      ? formatDate(dateSource, undefined, locale)
      : t('crops.harvested', 'Harvested');
    return {
      label: dateSource
        ? t('cropPlanning.harvestedOn', { date: dateFormatted })
        : t('crops.harvested', 'Harvested'),
      badgeClass: 'text-success bg-success-container border-outline-variant',
      daysRemaining: 0,
      isOverdue: false,
      isToday: false,
      isHarvested: true,
      formattedDate: dateFormatted,
    };
  }

  if (!expectedDateStr) {
    return {
      label: t('cropPlanning.dateNotSet', 'Date not set'),
      badgeClass: 'text-on-surface-variant bg-surface-container border-outline-variant',
      daysRemaining: 999,
      isOverdue: false,
      isToday: false,
      isHarvested: false,
      formattedDate: t('cropPlanning.tbd', 'TBD'),
    };
  }

  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const harvestDate = new Date(expectedDateStr);
  if (Number.isNaN(harvestDate.getTime())) {
    return {
      label: t('cropPlanning.dateNotSet', 'Date not set'),
      badgeClass: 'text-on-surface-variant bg-surface-container border-outline-variant',
      daysRemaining: 999,
      isOverdue: false,
      isToday: false,
      isHarvested: false,
      formattedDate: t('cropPlanning.tbd', 'TBD'),
    };
  }

  harvestDate.setHours(0, 0, 0, 0);

  const diffMs = harvestDate.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  const formattedDate = formatDate(
    harvestDate,
    {
      month: 'short',
      day: 'numeric',
      year: harvestDate.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    },
    locale
  );

  if (diffDays === 0) {
    return {
      label: t('cropPlanning.harvestToday', 'Harvest today'),
      badgeClass: 'text-warning bg-warning-container border-warning/30 font-semibold',
      daysRemaining: 0,
      isOverdue: false,
      isToday: true,
      isHarvested: false,
      formattedDate,
    };
  }

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      label: t('cropPlanning.overdueDays', { count: overdueDays }),
      badgeClass: 'text-error bg-error-container border-error/30 font-semibold',
      daysRemaining: diffDays,
      isOverdue: true,
      isToday: false,
      isHarvested: false,
      formattedDate,
    };
  }

  if (diffDays <= 7) {
    return {
      label: t('cropPlanning.remainingDays', { count: diffDays }),
      badgeClass: 'text-warning bg-warning-container border-warning/30 font-semibold',
      daysRemaining: diffDays,
      isOverdue: false,
      isToday: false,
      isHarvested: false,
      formattedDate,
    };
  }

  return {
    label: t('cropPlanning.remainingDays', { count: diffDays }),
    badgeClass: 'text-on-surface-variant bg-surface-container border-outline-variant',
    daysRemaining: diffDays,
    isOverdue: false,
    isToday: false,
    isHarvested: false,
    formattedDate,
  };
}

/**
 * Cleanly formats quantities with comma separators and fallback unit.
 */
export function formatCropQuantity(
  quantity?: string | number | null,
  unit?: string | null,
  t: TranslateFn = translateActive
): string {
  if (quantity === undefined || quantity === null || quantity === '') {
    return t('cropPlanning.qtyNotAdded', 'Quantity not added');
  }

  const unitLabel = unit ? getUnitLabel(t, unit) : t('orders.unitsDefault', 'units');
  const num = typeof quantity === 'string' ? parseFloat(quantity) : quantity;
  if (!Number.isFinite(num)) {
    return `${quantity} ${unitLabel}`.trim();
  }

  return `${formatNumber(num, 2)} ${unitLabel}`.trim();
}

export interface AttentionItem {
  id: number;
  crop: CropGrowth;
  type: 'OVERDUE' | 'NEAR_HARVEST' | 'PENDING_RESERVATIONS' | 'LOW_STOCK';
  title: string;
  subtitle: string;
  badgeLabel: string;
  badgeClass: string;
  actionType: 'UPDATE_STAGE' | 'VIEW_RESERVATIONS' | 'VIEW_DETAILS';
}

/**
 * Surfaces actionable crops requiring immediate farmer attention.
 */
export function getCropAttentionItems(
  crops: CropGrowth[] = [],
  referenceDate: Date = new Date(),
  t: TranslateFn = translateActive,
  locale: SupportedLocale = getActiveLocale()
): AttentionItem[] {
  const items: AttentionItem[] = [];

  crops.forEach((crop) => {
    if (crop.stage === 'HARVESTED') return;

    const timing = getHarvestTiming(
      crop.expected_harvest_date,
      crop.stage,
      crop.actual_harvest_date,
      referenceDate,
      t,
      locale
    );
    const pendingReservations = crop.reservations?.filter((r) => r.reservation_status === 'PENDING') || [];
    const cropName = crop.product_details?.name || crop.crop_name || 'Crop';

    // 1. Pending buyer reservations waiting for farmer confirmation
    if (pendingReservations.length > 0) {
      items.push({
        id: crop.id,
        crop,
        type: 'PENDING_RESERVATIONS',
        title: cropName,
        subtitle: t('cropPlanning.attPendingRes', { count: pendingReservations.length }),
        badgeLabel: t('cropPlanning.attPendingBadge', { count: pendingReservations.length }),
        badgeClass: 'text-warning bg-warning-container border-warning/30',
        actionType: 'VIEW_RESERVATIONS',
      });
      return;
    }

    // 2. Harvest Overdue
    if (timing.isOverdue) {
      items.push({
        id: crop.id,
        crop,
        type: 'OVERDUE',
        title: cropName,
        subtitle: t('cropPlanning.attOverdueSub', { date: timing.formattedDate }),
        badgeLabel: timing.label,
        badgeClass: 'text-error bg-error-container border-error/30',
        actionType: 'UPDATE_STAGE',
      });
      return;
    }

    // 3. Harvest today or within 7 days
    if (timing.isToday || (timing.daysRemaining <= 7 && timing.daysRemaining >= 0)) {
      items.push({
        id: crop.id,
        crop,
        type: 'NEAR_HARVEST',
        title: cropName,
        subtitle: timing.isToday
          ? t('cropPlanning.attTodaySub', 'Harvest expected today! Update stage when harvest begins.')
          : t('cropPlanning.attSoonSub', {
              days: timing.daysRemaining,
              date: timing.formattedDate,
            }),
        badgeLabel: timing.label,
        badgeClass: 'text-warning bg-warning-container border-warning/30',
        actionType: 'UPDATE_STAGE',
      });
      return;
    }

    // 4. Crop in NEAR_HARVEST stage
    if (crop.stage === 'NEAR_HARVEST') {
      items.push({
        id: crop.id,
        crop,
        type: 'NEAR_HARVEST',
        title: cropName,
        subtitle: t(
          'cropPlanning.attNearSub',
          'Crop is near harvest. Prepare packing and update stage once harvested.'
        ),
        badgeLabel: t('cropPlanning.harvestReadyBadge', 'Harvest Ready'),
        badgeClass: 'text-warning bg-warning-container border-warning/30',
        actionType: 'UPDATE_STAGE',
      });
    }
  });

  return items;
}
