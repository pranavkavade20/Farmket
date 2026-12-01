import React, { useMemo, useState } from 'react';
import type { CropGrowth } from '@/types/crops';
import { Icon } from '@/components/ui/Icon';
import { Badge } from '@/components/ui/Badge';
import { useAppDispatch } from '@/app/hooks';
import { openStageUpdateModal, openCropDetail } from '../cropsSlice';
import { getHarvestTiming, formatCropQuantity } from '../utils/cropUtils';
import { Calendar, type CalendarEvent } from '@/components/ui/Calendar';

interface CropCalendarProps {
  crops: CropGrowth[];
}

export const CropCalendar: React.FC<CropCalendarProps> = ({ crops }) => {
  const dispatch = useAppDispatch();
  const [scheduleMode, setScheduleMode] = useState<'agenda' | 'grid'>('agenda');

  // 1. Agenda Groups (Grouped by Month)
  const groupedHarvests = useMemo(() => {
    const sorted = [...crops].sort(
      (a, b) => new Date(a.expected_harvest_date).getTime() - new Date(b.expected_harvest_date).getTime()
    );

    const groups: { [key: string]: CropGrowth[] } = {};

    sorted.forEach((crop) => {
      const d = new Date(crop.expected_harvest_date);
      const monthYear = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      if (!groups[monthYear]) {
        groups[monthYear] = [];
      }
      groups[monthYear].push(crop);
    });

    return groups;
  }, [crops]);

  // 2. Calendar Grid Events
  const events = useMemo(() => {
    const calendarEvents: CalendarEvent[] = [];
    crops.forEach((crop) => {
      const name = crop.product_details?.name || crop.crop_name || 'Crop';

      // Harvest Event
      calendarEvents.push({
        id: `${crop.id}-harvest`,
        title: `Harvest: ${name}`,
        description: `Expected: ${crop.expected_quantity} ${crop.product_details?.unit || 'units'}`,
        startDate: new Date(crop.expected_harvest_date),
        endDate: new Date(crop.expected_harvest_date),
        color:
          crop.stage === 'HARVESTED'
            ? 'bg-primary-container text-on-primary-container'
            : 'bg-warning-container text-warning',
      });
    });
    return calendarEvents;
  }, [crops]);

  if (!crops || crops.length === 0) {
    return (
      <div className="py-16 px-4 text-center border-2 border-dashed border-outline rounded-[var(--radius-card)] bg-surface">
        <Icon name="calendar_month" size="md" className="h-10 w-10 text-on-surface-variant mx-auto mb-3" />
        <h3 className="[font:var(--type-subtitle)] text-on-surface">No Harvests Scheduled</h3>
        <p className="[font:var(--type-caption)] text-on-surface-variant mt-1">
          Start tracking crops to populate your harvest schedule.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* View Mode Toggle Header */}
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-3 bg-surface p-3 rounded-[var(--radius-card)] border border-outline-variant">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Icon name="calendar_month" size="sm" className="text-primary shrink-0" />
          <span className="[font:var(--type-label)] text-on-surface">
            Harvest Schedule Overview
          </span>
          <span className="[font:var(--type-caption)] text-on-surface-variant tabular-nums">
            ({crops.length} scheduled)
          </span>
        </div>

        <div
          role="group"
          aria-label="Schedule display mode"
          className="inline-flex items-center gap-1 bg-surface-container p-1 rounded-[var(--radius-button)] border border-outline-variant self-start min-[600px]:self-auto"
        >
          <button
            type="button"
            onClick={() => setScheduleMode('agenda')}
            aria-pressed={scheduleMode === 'agenda'}
            className={`state focus-ring flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-chip)] [font:var(--type-caption)] font-medium transition-colors cursor-pointer ${
              scheduleMode === 'agenda'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="view_list" size="sm" />
            Agenda View
          </button>
          <button
            type="button"
            onClick={() => setScheduleMode('grid')}
            aria-pressed={scheduleMode === 'grid'}
            className={`state focus-ring flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-chip)] [font:var(--type-caption)] font-medium transition-colors cursor-pointer ${
              scheduleMode === 'grid'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name="calendar_month" size="sm" />
            Calendar Grid
          </button>
        </div>
      </div>

      {scheduleMode === 'agenda' ? (
        /* Farmer-Centric Chronological Harvest Agenda */
        <div className="space-y-6">
          {Object.entries(groupedHarvests).map(([monthYear, monthCrops]) => (
            <div key={monthYear} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="[font:var(--type-subtitle)] text-on-surface">
                  {monthYear}
                </span>
                <div className="flex-1 h-px bg-outline-variant" />
                <span className="[font:var(--type-caption)] font-medium text-on-surface-variant tabular-nums">
                  {monthCrops.length} {monthCrops.length === 1 ? 'harvest' : 'harvests'}
                </span>
              </div>

              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
                {monthCrops.map((crop) => {
                  const harvestDate = new Date(crop.expected_harvest_date);
                  const timing = getHarvestTiming(crop.expected_harvest_date, crop.stage, crop.actual_harvest_date);
                  const cropName = crop.product_details?.name || crop.crop_name || 'Crop';
                  const unit = crop.product_details?.unit || 'units';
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
                      onClick={() => dispatch(openCropDetail(crop.id))}
                      className="p-4 rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-primary/50 transition-colors flex items-start justify-between gap-3 cursor-pointer group"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {/* Day Box */}
                        <div className="w-12 h-14 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant flex flex-col items-center justify-center shrink-0 group-hover:border-primary/40 transition-colors">
                          <span className="[font:var(--type-caption)] uppercase font-medium text-on-surface-variant">
                            {harvestDate.toLocaleDateString(undefined, { weekday: 'short' })}
                          </span>
                          <span className="[font:var(--type-title)] text-on-surface tabular-nums">
                            {harvestDate.getDate()}
                          </span>
                        </div>

                        {/* Crop & Timing Info */}
                        <div className="min-w-0">
                          <h4 className="[font:var(--type-label)] text-on-surface group-hover:text-primary transition-colors truncate">
                            {cropName}
                          </h4>

                          <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                            Expected:{' '}
                            <strong className="text-on-surface font-medium tabular-nums">
                              {formatCropQuantity(crop.expected_quantity, unit)}
                            </strong>
                          </p>

                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <Badge variant={timingVariant} size="sm">
                              {timing.label}
                            </Badge>

                            <span className="inline-flex items-center gap-1 [font:var(--type-caption)] font-medium text-on-surface-variant">
                              {crop.stage === 'PLANTED' && (
                                <>
                                  <Icon name="eco" size="sm" className="text-primary" />
                                  <span>Planted</span>
                                </>
                              )}
                              {crop.stage === 'GROWING' && (
                                <>
                                  <Icon name="trending_up" size="sm" className="text-primary" />
                                  <span>Growing</span>
                                </>
                              )}
                              {crop.stage === 'NEAR_HARVEST' && (
                                <>
                                  <Icon name="schedule" size="sm" className="text-warning" />
                                  <span>Harvest Ready</span>
                                </>
                              )}
                              {crop.stage === 'HARVESTED' && (
                                <>
                                  <Icon name="inventory_2" size="sm" className="text-primary" />
                                  <span>Completed</span>
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Actions */}
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {crop.stage !== 'HARVESTED' && (
                          <button
                            type="button"
                            onClick={() => dispatch(openStageUpdateModal(crop.id))}
                            className="state focus-ring w-9 h-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-on-primary-container bg-primary-container hover:bg-primary/20 transition-colors cursor-pointer"
                            title="Update Stage"
                            aria-label="Update Stage"
                          >
                            <Icon name="trending_up" size="sm" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => dispatch(openCropDetail(crop.id))}
                          className="state focus-ring w-9 h-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
                          title="View Details"
                          aria-label="View Details"
                        >
                          <Icon name="arrow_forward" size="sm" />
                        </button>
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
