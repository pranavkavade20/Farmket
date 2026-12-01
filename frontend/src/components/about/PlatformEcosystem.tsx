import { motion, useReducedMotion } from 'framer-motion';
import { DashboardMock } from './ui-mocks/DashboardMock';
import { ProductCardMock } from './ui-mocks/ProductCardMock';
import { SearchInterfaceMock } from './ui-mocks/SearchInterfaceMock';
import { AIMock } from './ui-mocks/AIMock';
import { Container, Icon } from '@/components/ui';

export const PlatformEcosystem = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="ecosystem-title"
      className="w-full border-t border-outline-variant bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, ease: [0.2, 0, 0, 1] }
          }
          className="mx-auto mb-[var(--space-10)] min-[600px]:mb-[var(--space-12)] max-w-2xl text-center"
        >
          <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] [font:var(--type-label)] text-on-secondary-container">
            <Icon name="layers" size="sm" className="text-primary shrink-0" />
            <span>Platform Architecture</span>
          </div>
          <h2
            id="ecosystem-title"
            className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface"
          >
            One unified ecosystem.
          </h2>
          <p className="mx-auto mt-[var(--space-4)] max-w-2xl [font:var(--type-body-large)] text-on-surface-variant">
            Every component works together seamlessly to bring the farm directly to the buyer, optimized at every step.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-6)]">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.2, 0, 0, 1] }
            }
            className="min-[840px]:col-span-7 flex min-w-0 items-center justify-center rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-5)]"
          >
            <DashboardMock className="w-full" />
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, delay: 0.06, ease: [0.2, 0, 0, 1] }
            }
            className="min-[840px]:col-span-5 flex min-w-0 items-center justify-center rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-5)]"
          >
            <SearchInterfaceMock className="w-full" />
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, delay: 0.1, ease: [0.2, 0, 0, 1] }
            }
            className="min-[840px]:col-span-5 flex min-w-0 items-center justify-center rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-5)]"
          >
            <AIMock />
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, delay: 0.14, ease: [0.2, 0, 0, 1] }
            }
            className="min-[840px]:col-span-7 flex min-w-0 items-center justify-center rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-5)]"
          >
            <ProductCardMock className="border-primary/40 ring-1 ring-primary/20" />
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
