import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Card, type AppIconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { getFadeUpMotion } from '@/styles/motion';

export interface DashboardQuickAction {
  key?: string;
  to: string;
  label: string;
  icon: AppIconName;
  toneClass: string;
}

export interface DashboardQuickActionsProps {
  title: string;
  items: DashboardQuickAction[];
}

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({
  title,
  items,
}) => {
  const shouldReduceMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      {...getFadeUpMotion(shouldReduceMotion, 0.08)}
      className="min-[840px]:col-span-2 flex flex-col gap-[var(--space-3)] min-w-0"
    >
      <div className="flex items-center justify-between">
        <h2 className="type-subtitle text-on-surface m-0">{title}</h2>
      </div>
      <div className="grid grid-cols-2 min-[600px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)] flex-1">
        {items.map((item, idx) => (
          <Link
            key={item.key ?? `${item.to}-${idx}`}
            to={item.to}
            className="block min-w-0 focus-ring rounded-[var(--radius-card)]"
          >
            <Card
              variant="interactive"
              className="h-full p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex flex-col items-center justify-center gap-[var(--space-3)] text-center touch-target"
            >
              <div
                className={cn(
                  'h-11 w-11 rounded-full flex items-center justify-center shrink-0 transition-standard',
                  item.toneClass
                )}
              >
                <AppIcon name={item.icon} size="lg" />
              </div>
              <span className="type-label text-on-surface">{item.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </motion.div>
  );
};

export default DashboardQuickActions;
