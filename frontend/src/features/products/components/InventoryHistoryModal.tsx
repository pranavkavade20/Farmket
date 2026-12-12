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
import { extractApiErrorMessage } from '@/lib/utils';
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

const REASON_LABELS: Record<string, string> = {
  initial_listing: 'Initial listing',
  quick_restock: 'Quick restock',
  manual_adjustment: 'Manual stock edit',
  harvest_credited: 'Harvest credited',
  order_reserved: 'Order placed',
  order_cancelled: 'Order cancelled',
  duplicate_listing: 'Listing duplicated',
};

export const InventoryHistoryModal: React.FC<InventoryHistoryModalProps> = ({
  product,
  isOpen,
  onClose,
}) => {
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
        setError(extractApiErrorMessage(err, 'Unable to load inventory history.'));
        setSettledSlug(activeSlug);
      });

    return () => {
      active = false;
    };
  }, [activeSlug]);

  if (!product) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Inventory History · ${product.name}`}
      description={`Audit trail of stock updates and harvest lot additions (${product.unit}).`}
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
            title="No inventory changes recorded yet"
            description="Quick restocks, manual stock adjustments, and harvest credits appear here automatically."
          />
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {entries.map((entry) => {
              const isPositive = entry.delta > 0;
              const isNegative = entry.delta < 0;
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
                        {isPositive ? `+${entry.delta}` : entry.delta} {product.unit}
                      </Badge>
                      <span className="type-label text-on-surface">
                        {REASON_LABELS[entry.reason] || entry.reason}
                      </span>
                      {entry.lot_code && (
                        <Badge variant="neutral" size="sm">
                          Lot {entry.lot_code}
                        </Badge>
                      )}
                    </div>
                    <p className="type-caption text-on-surface-variant">
                      {new Date(entry.created_at).toLocaleString()}
                      {entry.actor_username ? ` · by ${entry.actor_username}` : ''}
                    </p>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="type-label-medium text-on-surface">
                      {entry.previous_stock} → {entry.new_stock} {product.unit}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end border-t border-outline-variant pt-[var(--space-3)]">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
