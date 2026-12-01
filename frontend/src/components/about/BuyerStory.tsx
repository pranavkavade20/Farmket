import { motion, useReducedMotion } from 'framer-motion';
import { SearchInterfaceMock } from './ui-mocks/SearchInterfaceMock';
import { ProductCardMock } from './ui-mocks/ProductCardMock';
import { Container, Icon } from '@/components/ui';

export const BuyerStory = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="buyer-story-title"
      className="relative w-full bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <div className="grid grid-cols-1 items-center gap-[var(--space-10)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-12)]">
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
            className="min-[840px]:col-span-6 min-w-0"
          >
            <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] [font:var(--type-label)] text-on-secondary-container">
              <Icon name="search" size="sm" className="text-primary shrink-0" />
              <span>The Buyer Experience</span>
            </div>

            <h2
              id="buyer-story-title"
              className="max-w-xl [font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface"
            >
              Find the produce you need.
            </h2>

            <p className="mt-[var(--space-4)] max-w-xl [font:var(--type-body-large)] text-on-surface-variant">
              Search Farmket for fresh listings, compare useful details, and connect with farmers directly—without the extra steps.
            </p>

            <div className="mt-[var(--space-8)] flex flex-col gap-[var(--space-5)]">
              <div className="flex items-start gap-[var(--space-4)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-secondary-container text-on-secondary-container">
                  <Icon name="auto_awesome" size="md" />
                </span>
                <div className="min-w-0">
                  <h3 className="[font:var(--type-subtitle)] text-on-surface">
                    Clear product listings
                  </h3>
                  <p className="mt-[var(--space-1)] [font:var(--type-body)] text-on-surface-variant">
                    Review availability, price, and source details together.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-[var(--space-4)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-primary-container text-on-primary-container">
                  <Icon name="verified_user" size="md" />
                </span>
                <div className="min-w-0">
                  <h3 className="[font:var(--type-subtitle)] text-on-surface">
                    Connect with growers
                  </h3>
                  <p className="mt-[var(--space-1)] [font:var(--type-body)] text-on-surface-variant">
                    Choose an option that fits and reach the farmer directly.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Product Flow Presentation */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.28, delay: 0.08, ease: [0.2, 0, 0, 1] }
            }
            className="min-[840px]:col-span-6 min-w-0"
          >
            <div className="flex w-full min-w-0 flex-col items-center gap-[var(--space-4)] rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-5)]">
              <SearchInterfaceMock className="w-full max-w-2xl" />

              <div
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-outline-variant bg-surface text-primary"
              >
                <Icon name="expand_more" size="sm" />
              </div>

              <ProductCardMock className="border-primary/40 ring-1 ring-primary/20" />
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
