import React from 'react';
import { cn } from '@/lib/utils/cn';
import { getChartSeriesColor } from './chartTheme';

export interface ChartSwatchProps {
  index?: number;
  color?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const ChartSwatch: React.FC<ChartSwatchProps> = ({
  index = 0,
  color,
  size = 'sm',
  className,
}) => {
  const swatchColor = color || getChartSeriesColor(index);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block rounded-full shrink-0',
        size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5',
        className
      )}
      style={{ backgroundColor: swatchColor }}
    />
  );
};
