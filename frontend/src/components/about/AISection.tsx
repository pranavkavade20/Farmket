import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AIMock } from './ui-mocks/AIMock';
import { AppIcon, Container } from '@/components/ui';
import { MOTION_DURATION, MOTION_EASE, VIEWPORT_ONCE } from '@/styles/motion';

export const AISection = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="intelligence-title"
      className="relative w-full border-t border-outline-variant bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <div className="grid grid-cols-1 items-center gap-[var(--space-10)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-12)]">
          {/* Guided Discovery Stage */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : {
                    duration: MOTION_DURATION.base,
                    delay: 0.08,
                    ease: MOTION_EASE.standard,
                  }
            }
            className="order-2 min-[840px]:order-1 min-[840px]:col-span-6 min-w-0"
          >
            <div className="flex w-full min-w-0 flex-col items-center justify-center rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-4)] min-[600px]:p-[var(--space-8)]">
              <AIMock className="border-primary/35 ring-1 ring-primary/15" />
            </div>
          </motion.div>

          {/* Copy Column */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard }
            }
            className="order-1 min-[840px]:order-2 min-[840px]:col-span-6 min-w-0"
          >
            <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] type-label text-on-secondary-container">
              <AppIcon name="sparkles" size="sm" className="text-primary shrink-0" />
              <span>Guided Discovery</span>
            </div>

            <h2
              id="intelligence-title"
              className="max-w-xl type-headline min-[600px]:type-display text-on-surface"
            >
              Structured discovery built into the catalog.
            </h2>

            <p className="mt-[var(--space-4)] max-w-xl type-body-large text-on-surface-variant">
              Farmket combines category filtering, availability tracking, and crop pre-booking signals to help buyers evaluate produce and connect with growers cleanly.
            </p>

            <div className="mt-[var(--space-8)] flex flex-col gap-[var(--space-5)]">
              <div className="flex items-start gap-[var(--space-4)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-primary-container text-on-primary-container">
                  <AppIcon name="layers" size="lg" />
                </span>
                <div className="min-w-0">
                  <h3 className="type-subtitle text-on-surface">
                    Relevant catalog matching
                  </h3>
                  <p className="mt-[var(--space-1)] type-body text-on-surface-variant">
                    Filter produce by crop category, organic label, and live availability.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-[var(--space-4)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-warning-container text-warning">
                  <AppIcon name="chart-bar" size="lg" />
                </span>
                <div className="min-w-0">
                  <h3 className="type-subtitle text-on-surface">
                    Useful listing comparison
                  </h3>
                  <p className="mt-[var(--space-1)] type-body text-on-surface-variant">
                    Inspect unit pricing, harvest timing, and farmer details in one view.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-[var(--space-8)]">
              <Link
                to="/marketplace"
                className="relative inline-flex min-h-[var(--size-control-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary px-[var(--space-5)] type-label text-on-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
              >
                <span>Explore Marketplace</span>
                <AppIcon name="arrow-right" size="sm" />
              </Link>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
