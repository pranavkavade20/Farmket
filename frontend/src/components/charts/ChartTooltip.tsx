import React from 'react';
import { formatNumber } from '@/lib/utils/format';

export interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    name: string;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  prefix?: string;
  suffix?: string;
  valueFormatter?: (val: number) => string;
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
  prefix = '',
  suffix = '',
  valueFormatter,
}) => {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-elevated p-[var(--space-3)] shadow-e2 type-caption min-w-[148px] pointer-events-none">
      {label && (
        <p className="font-medium text-on-surface-variant mb-[var(--space-2)] pb-1.5 border-b border-outline-variant m-0">
          {label}
        </p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          const displayVal = valueFormatter
            ? valueFormatter(entry.value)
            : `${prefix}${formatNumber(entry.value)}${suffix}`;

          return (
            <div key={idx} className="flex items-center justify-between gap-[var(--space-3)]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || 'var(--color-primary)' }}
                />
                <span className="font-medium text-on-surface-variant capitalize truncate">
                  {entry.name}:
                </span>
              </div>
              <span className="font-medium text-on-surface tabular-nums">
                {displayVal}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ChartTooltip;
