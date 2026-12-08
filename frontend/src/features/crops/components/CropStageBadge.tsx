import React from 'react';
import { AppIcon, Badge, type BadgeVariant } from '@/components/ui';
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
    icon: <AppIcon name="leaf" size="xs" />,
  },
  GROWING: {
    label: 'Growing',
    variant: 'success',
    icon: <AppIcon name="trending-up" size="xs" />,
  },
  NEAR_HARVEST: {
    label: 'Near Harvest',
    variant: 'pending',
    icon: <AppIcon name="clock" size="xs" />,
  },
  HARVESTED: {
    label: 'Harvested',
    variant: 'success',
    icon: <AppIcon name="package" size="xs" />,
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
