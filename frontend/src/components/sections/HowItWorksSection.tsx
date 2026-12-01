import { motion, useReducedMotion } from 'framer-motion';
import { Container, Icon, type IconName } from '@/components/ui';

interface StepItem {
  id: number;
  icon: IconName;
  title: string;
  desc: string;
}

const farmerSteps: StepItem[] = [
  { id: 1, icon: 'person_add', title: 'Register Profile', desc: 'Create a verified farmer account.' },
  { id: 2, icon: 'add_circle', title: 'List Produce', desc: 'Add current or upcoming crops.' },
  { id: 3, icon: 'eco', title: 'Update Growth', desc: 'Share real-time crop health.' },
  { id: 4, icon: 'local_shipping', title: 'Dispatch', desc: 'Send produce directly to buyer.' },
];

const buyerSteps: StepItem[] = [
  { id: 1, icon: 'search', title: 'Discover', desc: 'Browse local organic farms.' },
  { id: 2, icon: 'credit_card', title: 'Purchase', desc: 'Securely lock in your order.' },
  { id: 3, icon: 'location_on', title: 'Track', desc: 'Follow delivery live.' },
  { id: 4, icon: 'shopping_cart', title: 'Receive', desc: 'Get farm-fresh produce.' },
];

export const HowItWorksSection = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="how-it-works"
      className="relative w-full bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)] border-b border-outline-variant overflow-hidden"
    >
      <Container>
        <div className="text-center max-w-[75ch] mx-auto mb-[var(--space-12)]">
          <motion.h2
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="[font:var(--type-display)] text-on-surface mb-[var(--space-4)] m-0"
          >
            How Farmket <span className="text-primary">Works</span>
          </motion.h2>
          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.1 }}
            className="[font:var(--type-body-large)] text-on-surface-variant m-0"
          >
            A frictionless ecosystem designed for maximum efficiency, whether you are growing the food or buying it.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-[var(--space-10)] min-[840px]:gap-[var(--space-12)] relative">
          {/* Subtle divider between columns on desktop */}
          <div
            className="hidden min-[840px]:block absolute left-1/2 top-0 bottom-0 w-px bg-outline-variant -translate-x-1/2"
            aria-hidden="true"
          />

          {/* Farmer Journey */}
          <div className="relative min-w-0">
            <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-8)]">
              <div className="w-12 h-12 rounded-[var(--radius-card)] bg-primary-container text-on-primary-container flex items-center justify-center border border-outline-variant shrink-0">
                <Icon name="eco" />
              </div>
              <h3 className="[font:var(--type-headline)] text-on-surface m-0">
                For Farmers
              </h3>
            </div>

            <div className="relative">
              <div
                className="absolute left-5 top-5 bottom-5 w-0.5 bg-outline-variant rounded-full overflow-hidden"
                aria-hidden="true"
              >
                {!shouldReduceMotion && (
                  <motion.div
                    className="w-full h-1/3 bg-primary"
                    animate={{ y: ['-100%', '300%'] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                  />
                )}
              </div>

              <div className="space-y-[var(--space-4)]">
                {farmerSteps.map((step, idx) => (
                  <motion.div
                    key={step.id}
                    initial={shouldReduceMotion ? false : { y: 8 }}
                    whileInView={{ y: 0 }}
                    viewport={{ once: true }}
                    transition={{
                      delay: shouldReduceMotion ? 0 : idx * 0.08,
                      duration: shouldReduceMotion ? 0 : 0.35,
                      ease: 'easeOut',
                    }}
                    className="relative flex gap-[var(--space-4)] items-start"
                  >
                    <div className="relative z-10 w-10 h-10 rounded-full bg-surface border border-primary flex items-center justify-center shrink-0 text-primary">
                      <Icon name={step.icon} size="sm" />
                    </div>
                    <div className="flex-1 min-w-0 rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)]">
                      <h4 className="[font:var(--type-subtitle)] text-on-surface mb-[var(--space-1)] m-0">
                        {step.title}
                      </h4>
                      <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                        {step.desc}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* Buyer Journey */}
          <div className="relative min-w-0">
            <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-8)]">
              <div className="w-12 h-12 rounded-[var(--radius-card)] bg-warning-container text-warning flex items-center justify-center border border-outline-variant shrink-0">
                <Icon name="shopping_cart" />
              </div>
              <h3 className="[font:var(--type-headline)] text-on-surface m-0">
                For Buyers
              </h3>
            </div>

            <div className="relative">
              <div
                className="absolute left-5 top-5 bottom-5 w-0.5 bg-outline-variant rounded-full overflow-hidden"
                aria-hidden="true"
              >
                {!shouldReduceMotion && (
                  <motion.div
                    className="w-full h-1/3 bg-warning"
                    animate={{ y: ['-100%', '300%'] }}
                    transition={{ duration: 3, delay: 1.5, repeat: Infinity, ease: 'linear' }}
                  />
                )}
              </div>

              <div className="space-y-[var(--space-4)]">
                {buyerSteps.map((step, idx) => (
                  <motion.div
                    key={step.id}
                    initial={shouldReduceMotion ? false : { y: 8 }}
                    whileInView={{ y: 0 }}
                    viewport={{ once: true }}
                    transition={{
                      delay: shouldReduceMotion ? 0 : idx * 0.08,
                      duration: shouldReduceMotion ? 0 : 0.35,
                      ease: 'easeOut',
                    }}
                    className="relative flex gap-[var(--space-4)] items-start"
                  >
                    <div className="relative z-10 w-10 h-10 rounded-full bg-surface border border-warning flex items-center justify-center shrink-0 text-warning">
                      <Icon name={step.icon} size="sm" />
                    </div>
                    <div className="flex-1 min-w-0 rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)]">
                      <h4 className="[font:var(--type-subtitle)] text-on-surface mb-[var(--space-1)] m-0">
                        {step.title}
                      </h4>
                      <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                        {step.desc}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};
