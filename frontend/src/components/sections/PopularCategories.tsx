import { Link } from 'react-router-dom';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { EmptyState, Icon, Skeleton } from '@/components/ui';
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
          <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-label mb-[var(--space-3)]">
            <Icon name="category" size="sm" />
            <span>Browse by Category</span>
          </div>
          <h2
            id="categories-heading"
            className="type-headline text-on-surface m-0"
          >
            Explore Agricultural Categories
          </h2>
          <p className="type-body text-on-surface-variant mt-[var(--space-1)] max-w-[75ch] m-0">
            Filter marketplace listings by crop type and product category to find
            what you need faster.
          </p>
        </div>

        <Link
          to="/marketplace"
          className="state touch-target focus-ring self-start min-[600px]:self-auto inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline type-label text-primary whitespace-nowrap shrink-0"
        >
          <span>All Categories</span>
          <Icon name="chevron_right" size="sm" />
        </Link>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className="grid grid-cols-2 min-[600px]:grid-cols-3 min-[840px]:grid-cols-6 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]"
          aria-busy="true"
          aria-label="Loading product categories"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col items-center justify-center p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface border border-outline-variant"
            >
              <Skeleton rounded="card" className="h-14 w-14 mb-[var(--space-3)]" />
              <Skeleton rounded="sm" className="h-4 w-24 max-w-full mb-[var(--space-2)]" />
              <Skeleton rounded="sm" className="h-3 w-16 max-w-full" />
            </div>
          ))}
        </div>
      ) : visibleCategories.length > 0 ? (
        <motion.div
          variants={shouldReduceMotion ? undefined : containerVariants}
          initial={shouldReduceMotion ? undefined : 'hidden'}
          whileInView={shouldReduceMotion ? undefined : 'visible'}
          viewport={VIEWPORT_ONCE}
          className="grid grid-cols-2 min-[600px]:grid-cols-3 min-[840px]:grid-cols-6 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]"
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
                className="h-full min-w-0"
              >
                <Link
                  to={`/marketplace?category=${encodeURIComponent(c.slug)}`}
                  className="state focus-ring group flex flex-col items-center text-center p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface border border-outline-variant transition-colors duration-[var(--motion-fast)] hover:border-outline h-full min-w-0"
                >
                  <div className="h-14 w-14 overflow-hidden flex items-center justify-center mb-[var(--space-3)] rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-10 object-contain"
                      />
                    ) : (
                      <Icon name="eco" className="text-primary" />
                    )}
                  </div>

                  <h3 className="type-label text-on-surface mb-[var(--space-1)] m-0 group-hover:text-primary transition-colors">
                    {c.name}
                  </h3>

                  <span className="inline-flex items-center gap-[var(--space-1)] type-caption text-on-surface-variant mt-auto pt-[var(--space-1)]">
                    <span>{countLabel}</span>
                    <Icon
                      name="north_east"
                      size="sm"
                      className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary"
                    />
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        <EmptyState
          icon={<Icon name="eco" className="w-12 h-12" />}
          title="Browse the full Farmket catalog"
          description="Explore all available agricultural produce directly in the marketplace."
          size="sm"
          action={
            <Link
              to="/marketplace"
              className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label whitespace-nowrap"
            >
              <span>Go to Marketplace</span>
              <Icon name="chevron_right" size="sm" />
            </Link>
          }
        />
      )}
    </section>
  );
};
