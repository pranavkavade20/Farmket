import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Badge, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

export const ProductCardMock = ({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      style={style}
      className={cn(
        'flex w-full max-w-[320px] min-w-0 flex-col overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Card Image Area */}
      <div className="relative flex h-40 items-center justify-center overflow-hidden border-b border-outline-variant bg-primary-container">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-primary shadow-e1">
          <Icon name="eco" size="md" />
        </span>
        <div className="absolute left-[var(--space-3)] top-[var(--space-3)] flex items-center gap-[var(--space-2)]">
          <span className="inline-flex h-6 items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] [font:var(--type-caption)] font-medium text-on-surface">
            Organic
          </span>
          <Badge variant="brand" size="sm" icon={null}>
            Harvesting
          </Badge>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-[var(--space-4)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
        <div className="min-w-0">
          <h3 className="[font:var(--type-title)] font-medium text-on-surface">
            Premium Tomatoes
          </h3>
          <div className="mt-[var(--space-1)] flex items-center gap-[var(--space-1)] [font:var(--type-caption)] text-on-surface-variant">
            <Icon name="location_on" size="sm" className="shrink-0" />
            <span className="truncate">Green Valley Farms</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[var(--space-3)]">
          <div className="flex min-w-0 flex-col gap-[var(--space-1)] rounded-[var(--radius-sm)] border border-outline-variant bg-surface-container p-[var(--space-2)]">
            <span className="[font:var(--type-caption)] uppercase tracking-wider text-on-surface-variant">
              Available
            </span>
            <div className="flex items-center gap-[var(--space-1)] [font:var(--type-body)] font-medium tabular-nums text-on-surface">
              <Icon name="inventory_2" size="sm" className="shrink-0 text-primary" />
              <span>500 kg</span>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-[var(--space-1)] rounded-[var(--radius-sm)] border border-outline-variant bg-surface-container p-[var(--space-2)]">
            <span className="[font:var(--type-caption)] uppercase tracking-wider text-on-surface-variant">
              Price
            </span>
            <div className="[font:var(--type-body)] font-medium tabular-nums text-on-surface">
              ₹40 / kg
            </div>
          </div>
        </div>

        {/* Quality Score Bar */}
        <div className="flex flex-col gap-[var(--space-2)]">
          <div className="flex items-center justify-between [font:var(--type-caption)]">
            <span className="flex items-center gap-[var(--space-1)] text-on-surface-variant">
              <Icon name="eco" size="sm" className="shrink-0" />
              <span>Quality Score</span>
            </span>
            <span className="font-medium tabular-nums text-primary">98%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-variant">
            <motion.div
              style={{ width: '98%' }}
              initial={prefersReducedMotion ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.36, delay: 0.12, ease: [0.2, 0, 0, 1] }
              }
              className="h-full origin-left rounded-full bg-primary"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
