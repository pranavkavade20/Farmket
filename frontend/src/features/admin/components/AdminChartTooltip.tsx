import React from 'react';

export interface AdminChartTooltipProps {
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

export const AdminChartTooltip: React.FC<AdminChartTooltipProps> = ({
  active,
  payload,
  label,
  prefix = '',
  suffix = '',
  valueFormatter,
}) => {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-3 shadow-e2 [font:var(--type-caption)] min-w-[148px] pointer-events-none">
      {label && (
        <p className="font-medium text-on-surface-variant mb-2 pb-1.5 border-b border-outline-variant">
          {label}
        </p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          const displayVal = valueFormatter
            ? valueFormatter(entry.value)
            : `${prefix}${entry.value.toLocaleString('en-IN')}${suffix}`;

          return (
            <div key={idx} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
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

export default AdminChartTooltip;

