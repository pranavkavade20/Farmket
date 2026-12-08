import React from 'react';
import type { AttentionItem } from '../utils/cropUtils';
import { AppIcon } from '@/components/icons';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/lib/utils';

interface CropNeedsAttentionProps {
  items: AttentionItem[];
  onUpdateStage: (cropId: number) => void;
  onViewDetails: (cropId: number) => void;
}

export const CropNeedsAttention: React.FC<CropNeedsAttentionProps> = ({
  items,
  onUpdateStage,
  onViewDetails,
}) => {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-[var(--radius-card)] bg-primary-container/35 border border-outline-variant text-on-surface">
        <div className="w-8 h-8 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
          <AppIcon name="sparkles" size="sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="type-label text-on-surface">
            You&apos;re all caught up
          </p>
          <p className="type-caption text-on-surface-variant">
            All your crops are on schedule and there are no pending buyer requests.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex rounded-[var(--radius-full)] h-2.5 w-2.5 bg-warning shrink-0" />
          <h2 className="type-subtitle text-on-surface truncate">
            Needs Attention
          </h2>
          <Badge variant="warning" size="sm" className="shrink-0 tabular-nums">
            {items.length} {items.length === 1 ? 'action' : 'actions'}
          </Badge>
        </div>
        <span className="type-caption text-on-surface-variant hidden min-[600px]:inline-block shrink-0">
          Crops requiring updates or reservation reviews
        </span>
      </div>

      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-3">
        {items.map((item) => {
          const isOverdue = item.type === 'OVERDUE';
          const isReservation = item.type === 'PENDING_RESERVATIONS';

          return (
            <div
              key={`${item.id}-${item.type}`}
              className={cn(
                'p-4 rounded-[var(--radius-card)] bg-surface border transition-colors flex flex-col justify-between',
                isOverdue
                  ? 'border-error/40 hover:border-error/70'
                  : isReservation
                  ? 'border-warning/40 hover:border-warning/70'
                  : 'border-outline-variant hover:border-primary/50'
              )}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2 min-w-[min(100%,150px)] flex-1">
                    <div
                      className={cn(
                        'w-7 h-7 rounded-[var(--radius-chip)] flex items-center justify-center shrink-0',
                        isOverdue
                          ? 'bg-error-container text-error'
                          : isReservation
                          ? 'bg-warning-container text-warning'
                          : 'bg-primary-container text-on-primary-container'
                      )}
                    >
                      <AppIcon
                        name={isReservation ? 'users' : isOverdue ? 'alert-circle' : 'clock'}
                        size="sm"
                      />
                    </div>
                    <h3 className="type-label text-on-surface truncate min-w-0">
                      {item.title}
                    </h3>
                  </div>

                  <Badge
                    variant={isOverdue ? 'danger' : isReservation ? 'warning' : 'default'}
                    size="sm"
                    className="shrink-0 whitespace-nowrap"
                  >
                    {item.badgeLabel}
                  </Badge>
                </div>

                <p className="type-caption text-on-surface-variant line-clamp-2 mb-4 leading-relaxed">
                  {item.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-outline-variant">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onViewDetails(item.id)}
                  className="flex-1 gap-1"
                >
                  View Details
                  <AppIcon name="chevron-right" size="sm" />
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant={isOverdue ? 'danger' : 'primary'}
                  onClick={() => {
                    if (isReservation) {
                      onViewDetails(item.id);
                    } else {
                      onUpdateStage(item.id);
                    }
                  }}
                  className="flex-1 gap-1"
                >
                  <AppIcon name="trending-up" size="sm" />
                  {isReservation ? 'Review' : 'Update Stage'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
