import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface CropProgressBarProps {
  progress: number;
  stage?: string | null;
  className?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const CropProgressBar: React.FC<CropProgressBarProps> = ({
  progress,
  stage,
  className = '',
  showLabel = true,
  size = 'md',
}) => {
  const safeProgress = Math.min(100, Math.max(0, Math.round(progress)));

  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  };

  const formattedStage = stage
    ? stage.replace(/_/g, ' ').toLowerCase()
    : 'In Progress';

  return (
    <div className={cn('w-full space-y-[var(--space-2)]', className)}>
      {showLabel && (
        <div className="flex justify-between items-center gap-[var(--space-2)] [font:var(--type-caption)]">
          <span className="font-medium text-on-surface capitalize">
            {stage ? formattedStage : 'Growth Progress'}
          </span>
          <span className="font-medium text-primary tabular-nums">
            {safeProgress}%
          </span>
        </div>
      )}
      <div
        className={cn(
          'w-full bg-surface-variant rounded-full overflow-hidden',
          heightClasses[size]
        )}
        role="progressbar"
        aria-valuenow={safeProgress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={stage ? `${formattedStage} progress` : 'Crop growth progress'}
      >
        <div
          className="h-full bg-primary rounded-full transition-all duration-[var(--motion-base)] ease-[var(--ease-standard)]"
          style={{ width: `${safeProgress}%` }}
        />
      </div>
    </div>
  );
};

export default CropProgressBar;
