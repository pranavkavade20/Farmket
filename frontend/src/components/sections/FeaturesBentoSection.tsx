import { motion, useReducedMotion } from 'framer-motion';
import { Container, Icon } from '@/components/ui';

const BAR_HEIGHTS = [40, 70, 45, 90, 65, 80, 100, 60, 85];

export const FeaturesBentoSection = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="features"
      className="relative w-full bg-background border-b border-outline-variant py-[var(--space-12)] min-[840px]:py-[var(--space-16)] overflow-hidden"
    >
      <Container>
        {/* Section Header */}
        <div className="text-center max-w-[75ch] mx-auto mb-[var(--space-12)] flex flex-col items-center">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] mb-[var(--space-4)]"
          >
            <Icon name="auto_awesome" size="sm" />
            <span>Platform Features</span>
          </motion.div>

          <motion.h2
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="[font:var(--type-display)] text-on-surface mb-[var(--space-4)] m-0"
          >
            Everything you need to <span className="text-primary">scale.</span>
          </motion.h2>
          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.1 }}
            className="[font:var(--type-body-large)] text-on-surface-variant max-w-2xl m-0"
          >
            Enterprise-grade tools built specifically for modern agricultural commerce. Powerful, reliable, and incredibly easy to use.
          </motion.p>
        </div>

        {/* Bento Grid Layout */}
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-4)] auto-rows-auto min-[840px]:auto-rows-[300px]">
          {/* Feature 1 (Large Span) */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="min-[600px]:col-span-2 min-[840px]:row-span-2 bg-surface border border-outline-variant rounded-[var(--radius-card)] p-[var(--space-6)] relative overflow-hidden flex flex-col min-w-0"
          >
            <div className="relative z-10 flex flex-col h-full min-w-0">
              <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center mb-[var(--space-4)] shrink-0">
                <Icon name="bar_chart" />
              </div>
              <h3 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
                Real-time Demand Forecasting
              </h3>
              <p className="[font:var(--type-body-large)] text-on-surface-variant max-w-md m-0">
                Understand exactly what crops to plant and when. Our intelligence engine analyzes market trends to guarantee you the best possible price at harvest.
              </p>

              {/* Chart Preview Container */}
              <div className="mt-auto pt-[var(--space-6)] w-full flex-1 flex flex-col justify-end relative">
                <div className="w-full h-44 bg-surface-container rounded-t-[var(--radius-card)] border border-b-0 border-outline-variant p-[var(--space-4)] relative overflow-hidden">
                  <div className="w-full h-full flex items-end justify-between gap-[var(--space-2)]">
                    {BAR_HEIGHTS.map((h, i) => (
                      <motion.div
                        key={i}
                        initial={shouldReduceMotion ? { height: `${h}%` } : { height: 0 }}
                        whileInView={{ height: `${h}%` }}
                        viewport={{ once: true }}
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { delay: i * 0.05, duration: 0.6, ease: 'easeOut' }
                        }
                        className={`w-full rounded-t-[var(--radius-xs)] ${
                          i === 6 ? 'bg-primary' : 'bg-outline-variant'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Feature 2 */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.1 }}
            className="min-[600px]:col-span-2 bg-surface border border-outline-variant rounded-[var(--radius-card)] p-[var(--space-6)] flex flex-col justify-between min-w-0"
          >
            <div className="flex items-center justify-between gap-[var(--space-3)] mb-[var(--space-4)]">
              <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Icon name="location_on" />
              </div>
              <span className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] shrink-0">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="animate-ping motion-reduce:hidden absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                </span>
                Live Tracking
              </span>
            </div>
            <div>
              <h3 className="[font:var(--type-title)] text-on-surface mb-[var(--space-2)] m-0">
                Farm to Doorstep Tracking
              </h3>
              <p className="[font:var(--type-body)] text-on-surface-variant max-w-sm m-0">
                Watch your produce travel from the farm directly to your location with precise tracking and real-time updates.
              </p>
            </div>
          </motion.div>

          {/* Feature 3 */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.2 }}
            className="bg-surface border border-outline-variant rounded-[var(--radius-card)] p-[var(--space-6)] flex flex-col justify-between min-w-0"
          >
            <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center mb-[var(--space-4)] shrink-0">
              <Icon name="language" />
            </div>
            <div>
              <h3 className="[font:var(--type-subtitle)] text-on-surface mb-[var(--space-2)] m-0">
                Localized Access
              </h3>
              <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                Available in 12+ regional languages to ensure accessibility for every farmer across the country.
              </p>
            </div>
          </motion.div>

          {/* Feature 4 (Tonal Accent Card) */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.3 }}
            className="bg-primary-container text-on-primary-container border border-outline-variant rounded-[var(--radius-card)] p-[var(--space-6)] flex flex-col justify-between min-w-0"
          >
            <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary text-on-primary flex items-center justify-center mb-[var(--space-4)] shrink-0">
              <Icon name="verified_user" />
            </div>
            <div>
              <h3 className="[font:var(--type-subtitle)] text-on-primary-container mb-[var(--space-2)] m-0">
                100% Secured
              </h3>
              <p className="[font:var(--type-body)] text-on-primary-container m-0">
                Bank-grade security for all payments. Instant settlements directly to farmer accounts with zero hidden fees.
              </p>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
