import { motion, useReducedMotion } from 'framer-motion';
import { Container, Icon, type IconName } from '@/components/ui';

interface JourneyStep {
  number: string;
  label: string;
  title: string;
  description: string;
  icon: IconName;
  labelClassName: string;
  tintClassName: string;
}

const steps: JourneyStep[] = [
  {
    number: '01',
    label: 'For farmers',
    title: 'List what you grow',
    description: 'Share available produce, quantity, and harvest details in one place.',
    icon: 'eco',
    labelClassName: 'text-primary',
    tintClassName: 'bg-primary-container text-on-primary-container',
  },
  {
    number: '02',
    label: 'On Farmket',
    title: 'Get discovered',
    description: 'Relevant listings are easier to find with clear details and smart matching.',
    icon: 'storefront',
    labelClassName: 'text-primary',
    tintClassName: 'bg-secondary-container text-on-secondary-container',
  },
  {
    number: '03',
    label: 'For buyers',
    title: 'Source farm-direct',
    description: 'Explore fresh options, compare what matters, and connect with growers.',
    icon: 'manage_search',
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
          viewport={{ once: true, amount: 0.4 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, ease: [0.2, 0, 0, 1] }
          }
          className="mx-auto mb-[var(--space-10)] min-[600px]:mb-[var(--space-12)] max-w-2xl text-center"
        >
          <div className="mb-[var(--space-4)] inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] [font:var(--type-label)] text-on-secondary-container">
            How Farmket works
          </div>
          <h2
            id="journey-title"
            className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface"
          >
            Three steps. A more direct journey.
          </h2>
          <p className="mx-auto mt-[var(--space-4)] max-w-xl [font:var(--type-body-large)] text-on-surface-variant">
            Farmket helps fresh produce move from the people who grow it to the people who need it.
          </p>
        </motion.div>

        <ol className="relative grid grid-cols-1 gap-[var(--space-4)] min-[840px]:grid-cols-3 min-[840px]:gap-[var(--space-6)]">
          {steps.map(({ number, label, title, description, icon, labelClassName, tintClassName }, index) => (
            <motion.li
              key={number}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.24, delay: index * 0.08, ease: [0.2, 0, 0, 1] }
              }
              className="relative flex flex-col rounded-[var(--radius-panel)] border border-outline-variant bg-background p-[var(--space-6)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline"
            >
              <div className="mb-[var(--space-6)] flex items-center justify-between gap-[var(--space-3)]">
                <span className="[font:var(--type-label)] tabular-nums text-on-surface-variant">
                  {number}
                </span>
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${tintClassName}`}
                >
                  <Icon name={icon} size="md" />
                </span>
              </div>
              <p className={`mb-[var(--space-2)] [font:var(--type-label)] ${labelClassName}`}>
                {label}
              </p>
              <h3 className="[font:var(--type-title)] font-medium text-on-surface">
                {title}
              </h3>
              <p className="mt-[var(--space-2)] [font:var(--type-body)] text-on-surface-variant">
                {description}
              </p>
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none hidden min-[840px]:flex absolute -right-6 top-1/2 z-10 h-6 w-6 -translate-y-1/2 items-center justify-center text-outline"
                >
                  <Icon name="arrow_forward" size="sm" />
                </span>
              )}
            </motion.li>
          ))}
        </ol>

        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.8 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, delay: 0.16, ease: [0.2, 0, 0, 1] }
          }
          className="mt-[var(--space-8)] text-center [font:var(--type-body)] text-on-surface-variant"
        >
          Less friction between harvest and the people looking for it.
        </motion.p>
      </Container>
    </section>
  );
};
