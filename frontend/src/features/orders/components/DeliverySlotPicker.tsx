import React, { useEffect, useMemo, useState } from 'react';
import { Alert, AppIcon, Badge, Button } from '@/components/ui';
import {
  deliverySlotService,
  formatSlotWindow,
  type DeliverySlot,
} from '@/features/orders/services/deliverySlotService';
import { useI18n } from '@/i18n/I18nContext';
import { cn, formatDate } from '@/lib/utils';

export interface DeliverySlotPickerProps {
  selectedSlotId: number | null;
  onSelectSlot: (slot: DeliverySlot | null) => void;
  hasPrebookingItems?: boolean;
}

export const DeliverySlotPicker: React.FC<DeliverySlotPickerProps> = ({
  selectedSlotId,
  onSelectSlot,
  hasPrebookingItems = false,
}) => {
  const { t, locale } = useI18n();
  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [settledKey, setSettledKey] = useState(-1);
  const [loadError, setLoadError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const loading = settledKey !== reloadTick;

  useEffect(() => {
    let cancelled = false;

    deliverySlotService
      .getAvailableSlots({ include_full: true })
      .then((res) => {
        if (!cancelled) {
          setSlots(res.results || []);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setSlots([]);
        }
      })
      .finally(() => {
        if (!cancelled) setSettledKey(reloadTick);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, DeliverySlot[]>();
    for (const slot of slots) {
      const list = groups.get(slot.slot_date) ?? [];
      list.push(slot);
      groups.set(slot.slot_date, list);
    }
    return Array.from(groups.entries());
  }, [slots]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-[var(--space-3)]">
          <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <AppIcon name="calendar" size="sm" />
          </div>
          <div>
            <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
              {t('deliverySlots.title')}
            </span>
            <p className="type-caption text-on-surface-variant m-0">
              {t('deliverySlots.subtitle')}
            </p>
          </div>
        </div>

        {selectedSlotId !== null ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onSelectSlot(null)}>
            {t('deliverySlots.skipSlot')}
          </Button>
        ) : null}
      </div>

      {hasPrebookingItems ? (
        <Alert variant="warning">{t('deliverySlots.prebookingNote')}</Alert>
      ) : null}

      <p className="type-caption text-on-surface-variant m-0">{t('deliverySlots.capacityNote')}</p>

      {loading ? (
        <div className="p-4 rounded-[var(--radius-card)] border border-outline-variant bg-surface-container type-caption text-on-surface-variant">
          {t('deliverySlots.loading')}
        </div>
      ) : loadError ? (
        <Alert variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{t('deliverySlots.loadError')}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((p) => p + 1)}>
              {t('deliverySlots.retry')}
            </Button>
          </div>
        </Alert>
      ) : groupedByDate.length === 0 ? (
        <div className="p-4 rounded-[var(--radius-card)] border border-outline-variant bg-surface-container type-caption text-on-surface-variant">
          {t('deliverySlots.empty')}
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.slice(0, 5).map(([dateKey, daySlots]) => (
            <div key={dateKey} className="space-y-2">
              <div className="type-caption font-medium text-on-surface tabular-nums">
                {formatDate(
                  `${dateKey}T12:00:00+05:30`,
                  { weekday: 'short', day: 'numeric', month: 'short' },
                  locale
                )}{' '}
                <span className="text-on-surface-variant">({t('deliverySlots.istLabel')})</span>
              </div>
              <div className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-2">
                {daySlots.map((slot) => {
                  const isSelected = selectedSlotId === slot.id;
                  const disabled = !slot.is_available;
                  const windowLabel =
                    slot.window_code === 'custom' && slot.label
                      ? slot.label
                      : t(`deliverySlots.windows.${slot.window_code}`, slot.label || slot.window_code);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelectSlot(isSelected ? null : slot)}
                      className={cn(
                        'p-3 rounded-[var(--radius-card)] border text-left transition-colors focus-ring',
                        isSelected
                          ? 'border-primary bg-primary-container text-on-primary-container'
                          : disabled
                          ? 'border-outline-variant bg-surface-container/60 text-on-surface-variant opacity-60 cursor-not-allowed'
                          : 'border-outline-variant bg-surface text-on-surface hover:border-outline cursor-pointer'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="type-label">{windowLabel}</span>
                        <Badge
                          variant={disabled ? 'danger' : isSelected ? 'success' : 'neutral'}
                          size="sm"
                        >
                          {disabled
                            ? t('deliverySlots.full')
                            : t('deliverySlots.remaining', { count: slot.remaining_capacity })}
                        </Badge>
                      </div>
                      <div className="type-caption text-on-surface-variant tabular-nums mt-1">
                        {formatSlotWindow(slot.start_time, slot.end_time)} {t('deliverySlots.istLabel')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DeliverySlotPicker;
