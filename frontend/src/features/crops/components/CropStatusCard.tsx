import React from 'react';
import { Icon } from '@/components/ui';
import type { CropGrowth } from '@/types/crops';
import { CropStageBadge } from './CropStageBadge';
import { CropProgressBar } from './CropProgressBar';

interface Props {
  crop: CropGrowth;
  className?: string;
}

export const CropStatusCard: React.FC<Props> = ({ crop, className = '' }) => {
  return (
    <div className={`bg-surface rounded-[var(--radius-card)] border border-outline-variant p-5 ${className}`}>
      <div className="flex justify-between items-start gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="[font:var(--type-subtitle)] text-on-surface truncate">
            {crop.crop_name}
          </h3>
          <p className="[font:var(--type-body)] text-on-surface-variant truncate">
            Farmer: {crop.farmer_name}
          </p>
        </div>
        <CropStageBadge stage={crop.stage} />
      </div>

      <CropProgressBar progress={crop.progress} className="mb-5" />

      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-outline-variant">
        <div>
          <p className="[font:var(--type-caption)] text-on-surface-variant mb-1 flex items-center gap-1">
            <Icon name="calendar_month" size="sm" aria-hidden="true" />
            Expected Harvest
          </p>
          <p className="[font:var(--type-label)] text-on-surface tabular-nums">
            {crop.expected_harvest_date ? new Date(crop.expected_harvest_date).toLocaleDateString() : 'N/A'}
          </p>
        </div>
        <div>
          <p className="[font:var(--type-caption)] text-on-surface-variant mb-1">
            Available Quantity
          </p>
          <p className="[font:var(--type-label)] text-on-surface tabular-nums">
            {crop.available_quantity} {crop.product_details?.unit || 'Units'}
          </p>
        </div>
      </div>
    </div>
  );
};
