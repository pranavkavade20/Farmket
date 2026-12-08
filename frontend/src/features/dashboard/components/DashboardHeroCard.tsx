import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Card, type AppIconName } from '@/components/ui';
import { getFadeUpMotion } from '@/styles/motion';

export interface DashboardHeroCardProps {
  icon: AppIconName;
  title: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  ctaIcon: AppIconName;
}

export const DashboardHeroCard: React.FC<DashboardHeroCardProps> = ({
  icon,
  title,
  description,
  ctaLabel,
  ctaTo,
  ctaIcon,
}) => {
  const shouldReduceMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      {...getFadeUpMotion(shouldReduceMotion, 0.04)}
      className="min-[840px]:col-span-1 flex"
    >
      <Card
        variant="flat"
        className="w-full bg-primary-container text-on-primary-container border border-outline-variant p-[var(--space-6)] flex flex-col justify-between gap-[var(--space-6)]"
      >
        <div>
          <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary text-on-primary flex items-center justify-center mb-[var(--space-4)]">
            <AppIcon name={icon} size="lg" />
          </div>
          <h2 className="type-headline text-on-primary-container mb-[var(--space-2)] m-0">
            {title}
          </h2>
          <p className="type-body text-on-primary-container m-0">{description}</p>
        </div>
        <Link
          to={ctaTo}
          className="relative w-fit inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
        >
          <span>{ctaLabel}</span>
          <AppIcon name={ctaIcon} size="sm" />
        </Link>
      </Card>
    </motion.div>
  );
};

export default DashboardHeroCard;
