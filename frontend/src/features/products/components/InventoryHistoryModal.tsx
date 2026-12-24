import React, { useEffect, useState } from 'react';
import type { Product } from '@/types';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  EmptyState,
  Modal,
  Skeleton,
} from '@/components/ui';
import { getIntlLocale, useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { extractApiErrorMessage, formatDate } from '@/lib/utils';
import { productService } from '../services/productService';

export interface InventoryHistoryEntry {
  id: number;
  actor_username?: string | null;
  delta: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  lot_code: string;
  created_at: string;
}

export interface InventoryHistoryModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

const REASON_KEYS: Record<string, string> = {
  initial_listing: 'inventory.reasonInitial',
  quick_restock: 'inventory.reasonQuickRestock',
  manual_adjustment: 'inventory.reasonManual',
  harvest_credited: 'inventory.reasonHarvest',
  order_reserved: 'inventory.reasonOrderReserved',
  order_cancelled: 'inventory.reasonOrderCancelled',
  duplicate_listing: 'inventory.reasonDuplicate',
};

export const InventoryHistoryModal: React.FC<InventoryHistoryModalProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const { t, locale } = useI18n();
  const [entries, setEntries] = useState<InventoryHistoryEntry[]>([]);
  const [settledSlug, setSettledSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeSlug = product && isOpen ? product.slug : null;
  const loading = Boolean(activeSlug && settledSlug !== activeSlug);

  useEffect(() => {
    if (!activeSlug) return;
    let active = true;

    productService
      .getInventoryHistory(activeSlug)
      .then((rows) => {
        if (!active) return;
        setEntries(rows);
        setError(null);
        setSettledSlug(activeSlug);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          extractApiErrorMessage(err, t('inventory.historyError', 'Unable to load inventory history.'))
        );
        setSettledSlug(activeSlug);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug]);

  if (!product) return null;

  const unitLabel = getUnitLabel(t, product.unit);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('inventory.historyTitle', { name: product.name })}
      description={t('inventory.historyDesc', { unit: unitLabel })}
      size="lg"
    >
      <div className="space-y-[var(--space-4)]">
        {error && <Alert variant="danger" title={error} />}

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={<AppIcon name="clock" size="xl" />}
            title={t('inventory.historyEmptyTitle', 'No inventory changes recorded yet')}
            description={t(
              'inventory.historyEmptyDesc',
              'Quick restocks, manual stock adjustments, and harvest credits appear here automatically.'
            )}
          />
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {entries.map((entry) => {
              const isPositive = entry.delta > 0;
              const isNegative = entry.delta < 0;
              const reasonKey = REASON_KEYS[entry.reason];
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low px-3.5 py-2.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={isPositive ? 'success' : isNegative ? 'warning' : 'neutral'}
                        size="sm"
                      >
                        {isPositive ? `+${entry.delta}` : entry.delta} {unitLabel}
                      </Badge>
                      <span className="type-label text-on-surface">
                        {reasonKey ? t(reasonKey, entry.reason) : entry.reason}
                      </span>
                      {entry.lot_code && (
                        <Badge variant="neutral" size="sm">
                          {t('inventory.lotBadge', { code: entry.lot_code })}
                        </Badge>
                      )}
                    </div>
                    <p className="type-caption text-on-surface-variant">
                      {t('orders.dateAtTime', {
                        date: formatDate(entry.created_at, undefined, locale),
                        time: new Date(entry.created_at).toLocaleTimeString(getIntlLocale(locale), {
                          numberingSystem: 'latn',
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                      })}
                      {entry.actor_username
                        ? t('inventory.historyByActor', { actor: entry.actor_username })
                        : ''}
                    </p>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="type-label-medium text-on-surface">
                      {entry.previous_stock} → {entry.new_stock} {unitLabel}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end border-t border-outline-variant pt-[var(--space-3)]">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.close', 'Close')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
