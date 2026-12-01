import React from 'react';
import { Badge, Icon, type BadgeVariant } from '@/components/ui';
import type { CropStage } from '@/types/crops';

interface Props {
  stage: CropStage | string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const STAGE_CONFIG: Record<string, { label: string; variant: BadgeVariant; icon: React.ReactNode }> = {
  PLANTED: {
    label: 'Planted',
    variant: 'in-progress',
    icon: <Icon name="eco" size="sm" aria-hidden="true" />,
  },
  GROWING: {
    label: 'Growing',
    variant: 'success',
    icon: <Icon name="trending_up" size="sm" aria-hidden="true" />,
  },
  NEAR_HARVEST: {
    label: 'Near Harvest',
    variant: 'pending',
    icon: <Icon name="schedule" size="sm" aria-hidden="true" />,
  },
  HARVESTED: {
    label: 'Harvested',
    variant: 'success',
    icon: <Icon name="inventory_2" size="sm" aria-hidden="true" />,
  },
};

export const CropStageBadge: React.FC<Props> = ({ stage, className = '', size = 'sm' }) => {
  const config = STAGE_CONFIG[stage] || STAGE_CONFIG.PLANTED;

  return (
    <Badge
      variant={config.variant}
      size={size}
      icon={config.icon}
      className={className}
    >
      {config.label}
    </Badge>
  );
};

export default CropStageBadge;
