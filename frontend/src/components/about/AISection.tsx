import { motion, useReducedMotion } from 'framer-motion';
import { AIMock } from './ui-mocks/AIMock';
import { Container, Icon } from '@/components/ui';

export const AISection = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="intelligence-title"
      className="relative w-full border-t border-outline-variant bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <div className="grid grid-cols-1 items-center gap-[var(--space-10)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-12)]">
          {/* AI Assistant Widget Stage */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.28, delay: 0.08, ease: [0.2, 0, 0, 1] }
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
            viewport={{ once: true, amount: 0.3 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.2, 0, 0, 1] }
            }
            className="order-1 min-[840px]:order-2 min-[840px]:col-span-6 min-w-0"
          >
            <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] [font:var(--type-label)] text-on-secondary-container">
              <Icon name="auto_awesome" size="sm" className="text-primary shrink-0" />
              <span>Intelligence Layer</span>
            </div>

            <h2
              id="intelligence-title"
              className="max-w-xl [font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface"
            >
              Intelligence built into the experience.
            </h2>

            <p className="mt-[var(--space-4)] max-w-xl [font:var(--type-body-large)] text-on-surface-variant">
              Farmket uses AI-assisted discovery to help buyers find relevant produce listings and make more informed sourcing decisions.
            </p>

            <div className="mt-[var(--space-8)] flex flex-col gap-[var(--space-5)]">
              <div className="flex items-start gap-[var(--space-4)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-primary-container text-on-primary-container">
                  <Icon name="layers" size="md" />
                </span>
                <div className="min-w-0">
                  <h3 className="[font:var(--type-subtitle)] text-on-surface">
                    Relevant discovery
                  </h3>
                  <p className="mt-[var(--space-1)] [font:var(--type-body)] text-on-surface-variant">
                    Find listings that better fit what buyers are looking for.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-[var(--space-4)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-warning-container text-warning">
                  <Icon name="bar_chart" size="md" />
                </span>
                <div className="min-w-0">
                  <h3 className="[font:var(--type-subtitle)] text-on-surface">
                    Useful product details
                  </h3>
                  <p className="mt-[var(--space-1)] [font:var(--type-body)] text-on-surface-variant">
                    Compare listings with clearer information in one place.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
