import { Link } from 'react-router-dom';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { AppIcon, EmptyState, Skeleton } from '@/components/ui';
import { formatNumber } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';
import { MOTION_DURATION, MOTION_EASE, VIEWPORT_ONCE } from '@/styles/motion';
import type { Category } from '@/types';

interface PopularCategoriesProps {
  categories: Category[];
  isLoading?: boolean;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATION.base, ease: MOTION_EASE.decelerate },
  },
};

export const PopularCategories = ({
  categories,
  isLoading = false,
}: PopularCategoriesProps) => {
  const shouldReduceMotion = useReducedMotion();
  const visibleCategories = categories.slice(0, 6);

  return (
    <section aria-labelledby="categories-heading" className="w-full min-w-0">
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-end justify-between gap-[var(--space-4)] mb-[var(--space-8)]">
        <div className="min-w-0">
          <span className="type-overline text-primary block mb-[var(--space-2)]">
            Catalog Taxonomy
          </span>
          <h2
            id="categories-heading"
            className="type-headline min-[600px]:type-display-small text-on-surface m-0"
          >
            Explore Agricultural Categories
          </h2>
          <p className="type-body-large text-on-surface-variant mt-[var(--space-2)] max-w-[54ch] m-0">
            Filter marketplace listings by crop type and product category to
            find available harvests faster.
          </p>
        </div>

        <Link
          to="/marketplace"
          className="state touch-target focus-ring self-start min-[600px]:self-auto inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline type-label text-primary whitespace-nowrap shrink-0"
        >
          <span>All Categories</span>
          <AppIcon name="chevron-right" size="sm" />
        </Link>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]"
          aria-busy="true"
          aria-label="Loading product categories"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center gap-[var(--space-4)] p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface border border-outline-variant"
            >
              <Skeleton rounded="sm" className="h-12 w-12 shrink-0" />
              <div className="flex-1 min-w-0 space-y-[var(--space-2)]">
                <Skeleton rounded="sm" className="h-4 w-32 max-w-full" />
                <Skeleton rounded="sm" className="h-3 w-20 max-w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleCategories.length > 0 ? (
        <motion.div
          variants={shouldReduceMotion ? undefined : containerVariants}
          initial={shouldReduceMotion ? undefined : 'hidden'}
          whileInView={shouldReduceMotion ? undefined : 'visible'}
          viewport={VIEWPORT_ONCE}
          className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]"
        >
          {visibleCategories.map((c) => {
            const hasCount =
              typeof c.product_count === 'number' && c.product_count > 0;
            const countLabel = hasCount
              ? `${formatNumber(c.product_count, 0)} ${c.product_count === 1 ? 'listing' : 'listings'}`
              : 'Explore listings';
            const imageSrc = resolveMediaUrl(c.image);

            return (
              <motion.div
                key={c.id}
                variants={shouldReduceMotion ? undefined : itemVariants}
                className="min-w-0"
              >
                <Link
                  to={`/marketplace?category=${encodeURIComponent(c.slug)}`}
                  className="state focus-ring group flex items-center gap-[var(--space-4)] p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface border border-outline-variant transition-colors duration-[var(--motion-fast)] hover:border-outline h-full min-w-0"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden flex items-center justify-center rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant">
                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        className="h-9 w-9 object-contain"
                      />
                    ) : (
                      <AppIcon name="leaf" size="nav" className="text-primary" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="type-subtitle text-on-surface m-0 truncate group-hover:text-primary transition-colors">
                      {c.name}
                    </h3>
                    <span className="type-body-small text-on-surface-variant block mt-0.5 tabular-nums">
                      {countLabel}
                    </span>
                  </div>

                  <AppIcon
                    name="arrow-up-right"
                    size="sm"
                    className="text-on-surface-variant group-hover:text-primary transition-colors shrink-0"
                  />
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        <EmptyState
          icon={<AppIcon name="leaf" size="2xl" />}
          title="Browse the full Farmket catalog"
          description="Explore all available agricultural produce directly in the marketplace."
          size="sm"
          action={
            <Link
              to="/marketplace"
              className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label whitespace-nowrap"
            >
              <span>Go to Marketplace</span>
              <AppIcon name="chevron-right" size="sm" />
            </Link>
          }
        />
      )}
    </section>
  );
};
