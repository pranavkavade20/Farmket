import React, { useMemo, useState } from 'react';
import type { CropGrowth } from '@/types/crops';
import { useAppDispatch } from '@/app/hooks';
import { openStageUpdateModal, openCropDetail } from '../cropsSlice';
import { getHarvestTiming, formatCropQuantity } from '../utils/cropUtils';
import { AppIcon, Badge, Card, EmptyState, IconButton } from '@/components/ui';
import { Calendar, type CalendarEvent } from '@/components/ui/Calendar';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getUnitLabel } from '@/i18n/labels';
import { cn, formatDate } from '@/lib/utils';

interface CropCalendarProps {
  crops: CropGrowth[];
  emptyAction?: React.ReactNode;
}

export const CropCalendar: React.FC<CropCalendarProps> = ({ crops, emptyAction }) => {
  const { t, locale } = useI18n();
  const dispatch = useAppDispatch();
  const [scheduleMode, setScheduleMode] = useState<'agenda' | 'grid'>('agenda');

  // 1. Agenda Groups (Grouped by Month)
  const groupedHarvests = useMemo(() => {
    const sorted = [...crops].sort(
      (a, b) => new Date(a.expected_harvest_date).getTime() - new Date(b.expected_harvest_date).getTime()
    );

    const groups: Record<string, CropGrowth[]> = {};

    sorted.forEach((crop) => {
      const monthYear = formatDate(
        crop.expected_harvest_date,
        { month: 'long', year: 'numeric' },
        locale
      );
      const groupKey = monthYear === '—' ? t('cropPlanning.unscheduledHarvests') : monthYear;
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(crop);
    });

    return groups;
  }, [crops, locale, t]);

  // 2. Calendar Grid Events
  const events = useMemo(() => {
    const calendarEvents: CalendarEvent[] = [];
    crops.forEach((crop) => {
      const name = crop.product_details?.name || crop.crop_name || t('crops.farmCropDefault');
      const unit = getUnitLabel(t, crop.product_details?.unit) || t('units.unit');
      calendarEvents.push({
        id: `${crop.id}-harvest`,
        title: t('cropPlanning.harvestEventTitle', { name }),
        description: t('cropPlanning.expectedQtyLine', {
          qty: `${crop.expected_quantity} ${unit}`,
        }),
        startDate: new Date(crop.expected_harvest_date),
        endDate: new Date(crop.expected_harvest_date),
        color:
          crop.stage === 'HARVESTED'
            ? 'bg-primary-container text-on-primary-container'
            : 'bg-warning-container text-warning',
      });
    });
    return calendarEvents;
  }, [crops, t]);

  if (!crops || crops.length === 0) {
    return (
      <Card variant="outline" className="bg-surface">
        <EmptyState
          icon={<AppIcon name="calendar" size="xl" className="text-on-surface-variant" />}
          iconVariant="neutral"
          title={t('cropPlanning.noHarvestsTitle')}
          description={t('cropPlanning.noHarvestsDesc')}
          action={emptyAction}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* View Mode Toggle Header */}
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-3 bg-surface p-3 rounded-[var(--radius-card)] border border-outline-variant">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <AppIcon name="calendar" size="sm" className="text-primary shrink-0" />
          <span className="type-label text-on-surface">{t('cropPlanning.scheduleOverview')}</span>
          <span className="type-caption text-on-surface-variant tabular-nums">
            {t('cropPlanning.scheduledCount', { count: crops.length })}
          </span>
        </div>

        <div
          role="group"
          aria-label={t('cropPlanning.scheduleModeAria')}
          className="inline-flex items-center gap-1 bg-surface-container p-1 rounded-[var(--radius-button)] border border-outline-variant self-start min-[600px]:self-auto"
        >
          <button
            type="button"
            onClick={() => setScheduleMode('agenda')}
            aria-pressed={scheduleMode === 'agenda'}
            className={cn(
              'state focus-ring flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-chip)] type-caption font-medium transition-colors cursor-pointer',
              scheduleMode === 'agenda'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <AppIcon name="list" size="sm" />
            {t('cropPlanning.agendaView')}
          </button>
          <button
            type="button"
            onClick={() => setScheduleMode('grid')}
            aria-pressed={scheduleMode === 'grid'}
            className={cn(
              'state focus-ring flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-chip)] type-caption font-medium transition-colors cursor-pointer',
              scheduleMode === 'grid'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <AppIcon name="calendar" size="sm" />
            {t('cropPlanning.calendarGrid')}
          </button>
        </div>
      </div>

      {scheduleMode === 'agenda' ? (
        /* Farmer-Centric Chronological Harvest Agenda */
        <div className="space-y-6">
          {Object.entries(groupedHarvests).map(([monthYear, monthCrops]) => (
            <div key={monthYear} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="type-subtitle text-on-surface">{monthYear}</span>
                <div className="flex-1 h-px bg-outline-variant" />
                <span className="type-caption font-medium text-on-surface-variant tabular-nums">
                  {t('cropPlanning.harvestWord', { count: monthCrops.length })}
                </span>
              </div>

              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
                {monthCrops.map((crop) => {
                  const harvestDate = new Date(crop.expected_harvest_date);
                  const timing = getHarvestTiming(
                    crop.expected_harvest_date,
                    crop.stage,
                    crop.actual_harvest_date,
                    new Date(),
                    t,
                    locale
                  );
                  const cropName = crop.product_details?.name || crop.crop_name || t('crops.farmCropDefault');
                  const unit = getUnitLabel(t, crop.product_details?.unit) || t('units.unit');
                  const timingVariant = timing.isHarvested
                    ? 'success'
                    : timing.isOverdue
                    ? 'danger'
                    : timing.isToday || timing.daysRemaining <= 7
                    ? 'warning'
                    : 'default';

                  return (
                    <div
                      key={crop.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => dispatch(openCropDetail(crop.id))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          dispatch(openCropDetail(crop.id));
                        }
                      }}
                      className="p-4 rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-primary/50 transition-colors flex items-start justify-between gap-3 cursor-pointer group focus-ring"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {/* Day Box */}
                        <div className="w-12 h-14 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant flex flex-col items-center justify-center shrink-0 group-hover:border-primary/40 transition-colors">
                          <span className="type-caption uppercase font-medium text-on-surface-variant">
                            {formatDate(harvestDate, { weekday: 'short' }, locale)}
                          </span>
                          <span className="type-title text-on-surface tabular-nums">
                            {Number.isNaN(harvestDate.getTime()) ? '—' : harvestDate.getDate()}
                          </span>
                        </div>

                        {/* Crop & Timing Info */}
                        <div className="min-w-0">
                          <h4 className="type-label text-on-surface group-hover:text-primary transition-colors truncate">
                            {cropName}
                          </h4>

                          <p className="type-caption text-on-surface-variant mt-0.5">
                            {t('cropPlanning.expectedQtyLine', {
                              qty: formatCropQuantity(crop.expected_quantity, unit, t),
                            })}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <Badge variant={timingVariant} size="sm">
                              {timing.label}
                            </Badge>

                            <span className="inline-flex items-center gap-1 type-caption font-medium text-on-surface-variant">
                              {crop.stage === 'PLANTED' && (
                                <>
                                  <AppIcon name="leaf" size="sm" className="text-primary" />
                                  <span>{getCropStageLabel(t, 'PLANTED')}</span>
                                </>
                              )}
                              {crop.stage === 'GROWING' && (
                                <>
                                  <AppIcon name="trending-up" size="sm" className="text-primary" />
                                  <span>{getCropStageLabel(t, 'GROWING')}</span>
                                </>
                              )}
                              {crop.stage === 'NEAR_HARVEST' && (
                                <>
                                  <AppIcon name="clock" size="sm" className="text-warning" />
                                  <span>{t('cropPlanning.harvestReadyBadge')}</span>
                                </>
                              )}
                              {crop.stage === 'HARVESTED' && (
                                <>
                                  <AppIcon name="package" size="sm" className="text-primary" />
                                  <span>{t('cropPlanning.stripCompleted')}</span>
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Actions */}
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {crop.stage !== 'HARVESTED' && (
                          <IconButton
                            icon="trending-up"
                            label={t('cropPlanning.updateStageTitle')}
                            variant="tonal"
                            onClick={() => dispatch(openStageUpdateModal(crop.id))}
                          />
                        )}
                        <IconButton
                          icon="arrow-right"
                          label={t('cropPlanning.viewCropDetailsAria', { name: cropName })}
                          variant="standard"
                          onClick={() => dispatch(openCropDetail(crop.id))}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Monthly Calendar Grid */
        <Calendar events={events} />
      )}
    </div>
  );
};
