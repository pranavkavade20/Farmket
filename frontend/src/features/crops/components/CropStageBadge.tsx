import React from 'react';
import { AppIcon, Badge, type BadgeVariant } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel } from '@/i18n/labels';
import type { CropStage } from '@/types/crops';

interface Props {
  stage: CropStage | string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const STAGE_CONFIG: Record<string, { variant: BadgeVariant; icon: React.ReactNode }> = {
  PLANTED: { variant: 'in-progress', icon: <AppIcon name="leaf" size="xs" /> },
  GROWING: { variant: 'success', icon: <AppIcon name="trending-up" size="xs" /> },
  NEAR_HARVEST: { variant: 'pending', icon: <AppIcon name="clock" size="xs" /> },
  HARVESTED: { variant: 'success', icon: <AppIcon name="package" size="xs" /> },
};

export const CropStageBadge: React.FC<Props> = ({ stage, className = '', size = 'sm' }) => {
  const { t } = useI18n();
  const config = STAGE_CONFIG[stage] || STAGE_CONFIG.PLANTED;

  return (
    <Badge variant={config.variant} size={size} icon={config.icon} className={className}>
      {getCropStageLabel(t, stage || 'PLANTED')}
    </Badge>
  );
};

export default CropStageBadge;
