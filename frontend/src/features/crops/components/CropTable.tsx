import React, { useState } from 'react';
import type { CropGrowth } from '@/types/crops';
import { useAppDispatch } from '@/app/hooks';
import { openStageUpdateModal, openCropDetail } from '../cropsSlice';
import { CropLifecycleStepper } from './CropLifecycleStepper';
import { getHarvestTiming, formatCropQuantity } from '../utils/cropUtils';
import {
  AppIcon,
  Badge,
  Button,
  DataTable,
  IconButton,
  type ColumnDef,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { cn, formatDate, resolveMediaUrl } from '@/lib/utils';

export interface CropTableProps {
  crops: CropGrowth[];
  isLoading?: boolean;
  emptyAction?: React.ReactNode;
}

const CropThumb: React.FC<{ crop: CropGrowth }> = ({ crop }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const rawUrl = crop.product_details?.images?.[0]?.image;
  const resolvedUrl = rawUrl ? resolveMediaUrl(rawUrl) : null;
  const showImage = Boolean(resolvedUrl && failedSrc !== resolvedUrl);
  const cropName = crop.product_details?.name || crop.crop_name || 'Crop';

  return (
    <div className="w-10 h-10 rounded-[var(--radius-chip)] overflow-hidden bg-surface-container border border-outline-variant shrink-0 flex items-center justify-center">
      {showImage && resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={cropName}
          className="w-full h-full object-cover"
          onError={() => setFailedSrc(resolvedUrl)}
        />
      ) : (
        <AppIcon name="leaf" size="sm" className="text-primary" />
      )}
    </div>
  );
};

export const CropTable: React.FC<CropTableProps> = ({
  crops,
  isLoading = false,
  emptyAction,
}) => {
  const dispatch = useAppDispatch();
  const { t, locale } = useI18n();

  const columns: ColumnDef<CropGrowth>[] = [
    {
      key: 'crop',
      header: t('cropPlanning.colCropDetails'),
      render: (crop) => {
        const cropName = crop.product_details?.name || crop.crop_name || t('crops.farmCropDefault');
        return (
          <div className="flex items-center gap-3 min-w-[200px]">
            <CropThumb crop={crop} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 type-label text-on-surface">
                <span className="truncate">{cropName}</span>
                {crop.organic && (
                  <Badge variant="brand" size="sm">
                    {t('marketplace.organic')}
                  </Badge>
                )}
              </div>
              <span className="type-caption text-on-surface-variant tabular-nums">
                {t('cropPlanning.sownDate', {
                  date: formatDate(crop.sowing_date, { month: 'short', day: 'numeric' }, locale),
                })}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'stage',
      header: t('cropPlanning.colGrowthLifecycle'),
      render: (crop) => (
        <div className="min-w-[170px] max-w-[190px]">
          <CropLifecycleStepper currentStage={crop.stage} compact />
        </div>
      ),
    },
    {
      key: 'harvest',
      header: t('cropPlanning.colHarvestTiming'),
      render: (crop) => {
        const timing = getHarvestTiming(
          crop.expected_harvest_date,
          crop.stage,
          crop.actual_harvest_date,
          new Date(),
          t,
          locale
        );
        return (
          <div>
            <div className="type-label text-on-surface">{timing.formattedDate}</div>
            <Badge
              variant={
                timing.isOverdue
                  ? 'failed'
                  : timing.isToday
                  ? 'pending'
                  : timing.isHarvested
                  ? 'success'
                  : 'in-progress'
              }
              size="sm"
              className="mt-1"
            >
              {timing.label}
            </Badge>
          </div>
        );
      },
    },
    {
      key: 'yield',
      header: t('cropPlanning.colYield'),
      render: (crop) => {
        const unit = getUnitLabel(t, crop.product_details?.unit) || t('units.unit');
        return (
          <div>
            <span className="type-label text-on-surface tabular-nums">
              {formatCropQuantity(crop.available_quantity, unit, t)}
            </span>
            <span className="type-caption text-on-surface-variant block tabular-nums">
              {t('cropPlanning.ofTotalYield', {
                qty: formatCropQuantity(crop.expected_quantity, unit, t),
              })}
            </span>
          </div>
        );
      },
    },
    {
      key: 'reservations',
      header: t('cropPlanning.colReservations'),
      render: (crop) => {
        const reservationsCount = crop.reservations?.length || 0;
        const pendingCount =
          crop.reservations?.filter((r) => r.reservation_status === 'PENDING').length || 0;

        return (
          <div>
            <div className="flex items-center gap-1.5 type-caption text-on-surface">
              <AppIcon name="users" size="sm" className="text-on-surface-variant" />
              <span className="tabular-nums">
                {t('cropPlanning.ordersCount', { count: reservationsCount })}
              </span>
            </div>
            {pendingCount > 0 && (
              <Badge variant="pending" size="sm" className="mt-1 tabular-nums">
                {t('cropPlanning.pendingCount', { count: pendingCount })}
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: t('inventory.colActions'),
      align: 'right',
      render: (crop) => {
        const cropName = crop.product_details?.name || crop.crop_name || t('crops.farmCropDefault');
        return (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {crop.stage !== 'HARVESTED' && (
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={() => dispatch(openStageUpdateModal(crop.id))}
                leftIcon={<AppIcon name="trending-up" size="sm" />}
              >
                {t('cropPlanning.updateBtn')}
              </Button>
            )}
            <IconButton
              icon="arrow-right"
              label={t('cropPlanning.viewCropDetailsAria', { name: cropName })}
              variant="standard"
              onClick={() => dispatch(openCropDetail(crop.id))}
            />
          </div>
        );
      },
    },
  ];

  const renderMobileRow = (crop: CropGrowth) => {
    const cropName = crop.product_details?.name || crop.crop_name || t('crops.farmCropDefault');
    const unit = getUnitLabel(t, crop.product_details?.unit) || t('units.unit');
    const timing = getHarvestTiming(
      crop.expected_harvest_date,
      crop.stage,
      crop.actual_harvest_date,
      new Date(),
      t,
      locale
    );
    const reservationsCount = crop.reservations?.length || 0;

    return (
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <CropThumb crop={crop} />
            <div className="min-w-0">
              <p className="type-subtitle text-on-surface truncate">{cropName}</p>
              <p className="type-caption text-on-surface-variant tabular-nums">
                {t('cropPlanning.sownDate', {
                  date: formatDate(crop.sowing_date, { month: 'short', day: 'numeric' }, locale),
                })}
              </p>
            </div>
          </div>

          <Badge
            variant={
              timing.isOverdue
                ? 'failed'
                : timing.isToday
                ? 'pending'
                : timing.isHarvested
                ? 'success'
                : 'in-progress'
            }
            size="sm"
          >
            {timing.label}
          </Badge>
        </div>

        <CropLifecycleStepper currentStage={crop.stage} compact />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant">
          <div className="type-caption text-on-surface-variant tabular-nums">
            <strong className="font-medium text-on-surface">
              {formatCropQuantity(crop.available_quantity, unit, t)}
            </strong>
            <span className="mx-1.5">·</span>
            <span>{t('cropPlanning.ordersCount', { count: reservationsCount })}</span>
          </div>

          <div
            className={cn('flex items-center gap-2')}
            onClick={(e) => e.stopPropagation()}
          >
            {crop.stage !== 'HARVESTED' && (
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={() => dispatch(openStageUpdateModal(crop.id))}
                leftIcon={<AppIcon name="trending-up" size="sm" />}
              >
                {t('cropPlanning.updateBtn')}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => dispatch(openCropDetail(crop.id))}
            >
              {t('common.viewDetails')}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DataTable
      columns={columns}
      data={crops}
      isLoading={isLoading}
      skeletonRows={5}
      onRowClick={(crop) => dispatch(openCropDetail(crop.id))}
      renderMobileRow={renderMobileRow}
      emptyState={{
        icon: <AppIcon name="leaf" size="xl" className="text-on-surface-variant" />,
        title: t('cropPlanning.emptyTableTitle'),
        description: t('cropPlanning.emptyTableDesc'),
        action: emptyAction,
      }}
    />
  );
};
