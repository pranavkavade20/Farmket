import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Container, type AppIconName } from '@/components/ui';
import { MOTION_DURATION, MOTION_EASE, VIEWPORT_ONCE } from '@/styles/motion';

interface JourneyStep {
  number: string;
  label: string;
  title: string;
  description: string;
  icon: AppIconName;
  labelClassName: string;
  tintClassName: string;
}

const steps: JourneyStep[] = [
  {
    number: '01',
    label: 'For farmers',
    title: 'List what you grow',
    description: 'Share available produce, quantity, and harvest details in one place.',
    icon: 'leaf',
    labelClassName: 'text-primary',
    tintClassName: 'bg-primary-container text-on-primary-container',
  },
  {
    number: '02',
    label: 'On Farmket',
    title: 'Get discovered',
    description:
      'Relevant listings are easier to find with clear product details and category filtering.',
    icon: 'store',
    labelClassName: 'text-primary',
    tintClassName: 'bg-secondary-container text-on-secondary-container',
  },
  {
    number: '03',
    label: 'For buyers',
    title: 'Source farm-direct',
    description: 'Explore fresh options, compare what matters, and connect with growers.',
    icon: 'search-filter',
    labelClassName: 'text-warning',
    tintClassName: 'bg-warning-container text-warning',
  },
];

export const MarketplaceFlow = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="how-it-works"
      aria-labelledby="journey-title"
      className="scroll-mt-20 bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard }
          }
          className="mx-auto mb-[var(--space-10)] min-[600px]:mb-[var(--space-12)] max-w-2xl text-center"
        >
          <div className="mb-[var(--space-4)] inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] type-label text-on-secondary-container">
            How Farmket works
          </div>
          <h2
            id="journey-title"
            className="type-headline min-[600px]:type-display text-on-surface"
          >
            Three steps. A more direct journey.
          </h2>
          <p className="mx-auto mt-[var(--space-4)] max-w-xl type-body-large text-on-surface-variant">
            Farmket helps fresh produce move from the people who grow it to the people who need it.
          </p>
        </motion.div>

        <ol className="relative grid grid-cols-1 gap-[var(--space-4)] min-[840px]:grid-cols-3 min-[840px]:gap-[var(--space-6)]">
          {steps.map(({ number, label, title, description, icon, labelClassName, tintClassName }, index) => (
            <motion.li
              key={number}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: MOTION_DURATION.fast,
                      delay: index * 0.08,
                      ease: MOTION_EASE.standard,
                    }
              }
              className="relative flex flex-col rounded-[var(--radius-panel)] border border-outline-variant bg-background p-[var(--space-6)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline"
            >
              <div className="mb-[var(--space-6)] flex items-center justify-between gap-[var(--space-3)]">
                <span className="type-label tabular-nums text-on-surface-variant">
                  {number}
                </span>
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${tintClassName}`}
                >
                  <AppIcon name={icon} size="lg" />
                </span>
              </div>
              <p className={`mb-[var(--space-2)] type-label ${labelClassName}`}>
                {label}
              </p>
              <h3 className="type-title font-medium text-on-surface">
                {title}
              </h3>
              <p className="mt-[var(--space-2)] type-body text-on-surface-variant">
                {description}
              </p>
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none hidden min-[840px]:flex absolute -right-6 top-1/2 z-10 h-6 w-6 -translate-y-1/2 items-center justify-center text-outline"
                >
                  <AppIcon name="arrow-right" size="sm" />
                </span>
              )}
            </motion.li>
          ))}
        </ol>

        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={VIEWPORT_ONCE}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: MOTION_DURATION.fast, delay: 0.16, ease: MOTION_EASE.standard }
          }
          className="mt-[var(--space-8)] text-center type-body text-on-surface-variant"
        >
          Less friction between harvest and the people looking for it.
        </motion.p>
      </Container>
    </section>
  );
};
