import type { CSSProperties } from 'react';
import { AppIcon, Badge, ProgressBar } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatNumber } from '@/lib/utils/format';

export const ProductCardMock = ({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  return (
    <div
      style={style}
      aria-label="Illustrative preview of a produce listing card"
      className={cn(
        'flex w-full max-w-[320px] min-w-0 flex-col overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Card Image Area */}
      <div className="relative flex h-40 items-center justify-center overflow-hidden border-b border-outline-variant bg-primary-container">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-primary shadow-e1">
          <AppIcon name="leaf" size="md" />
        </span>
        <div className="absolute left-[var(--space-3)] top-[var(--space-3)] flex items-center gap-[var(--space-2)]">
          <span className="inline-flex h-6 items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] type-caption font-medium text-on-surface">
            Organic
          </span>
          <Badge variant="brand" size="sm" icon={null}>
            Harvesting
          </Badge>
        </div>
        <span className="absolute right-[var(--space-3)] top-[var(--space-3)] inline-flex h-6 items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface/90 px-[var(--space-2)] type-label-small text-on-surface-variant">
          Preview
        </span>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-[var(--space-4)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
        <div className="min-w-0">
          <h3 className="type-title font-medium text-on-surface">
            Premium Tomatoes
          </h3>
          <div className="mt-[var(--space-1)] flex items-center gap-[var(--space-1)] type-caption text-on-surface-variant">
            <AppIcon name="map-pin" size="xs" className="shrink-0" />
            <span className="truncate">Green Valley Farms</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[var(--space-3)]">
          <div className="flex min-w-0 flex-col gap-[var(--space-1)] rounded-[var(--radius-sm)] border border-outline-variant bg-surface-container p-[var(--space-2)]">
            <span className="type-caption uppercase tracking-wider text-on-surface-variant">
              Available
            </span>
            <div className="flex items-center gap-[var(--space-1)] type-body font-medium tabular-nums text-on-surface">
              <AppIcon name="package" size="sm" className="shrink-0 text-primary" />
              <span>{formatNumber(500, 0)} kg</span>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-[var(--space-1)] rounded-[var(--radius-sm)] border border-outline-variant bg-surface-container p-[var(--space-2)]">
            <span className="type-caption uppercase tracking-wider text-on-surface-variant">
              Price
            </span>
            <div className="type-body font-medium tabular-nums text-on-surface">
              {formatCurrencyINR(40)} / kg
            </div>
          </div>
        </div>

        {/* Crop Growth Progress */}
        <ProgressBar
          value={85}
          label="Crop Stage Progress"
          showValue
          size="sm"
          tone="primary"
          ariaLabel="Illustrative crop growth maturity"
        />
      </div>
    </div>
  );
};
