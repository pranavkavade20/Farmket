import { motion, useReducedMotion } from 'framer-motion';
import { Badge, Container, Icon } from '@/components/ui';

export const ProblemSolutionSection = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative w-full bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)] overflow-hidden border-b border-outline-variant">
      <Container>
        <div className="text-center max-w-[75ch] mx-auto mb-[var(--space-12)]">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-warning-container text-on-surface border border-outline-variant [font:var(--type-label)] mb-[var(--space-4)]"
          >
            <Icon name="warning" size="sm" className="text-warning" />
            <span>The Problem</span>
          </motion.div>

          <motion.h2
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.1 }}
            className="[font:var(--type-display)] text-on-surface mb-[var(--space-4)] m-0"
          >
            The Traditional Supply Chain is <span className="text-error">Broken.</span>
          </motion.h2>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: shouldReduceMotion ? 0 : 0.15 }}
            className="[font:var(--type-body-large)] text-on-surface-variant m-0"
          >
            Multiple middlemen inflate prices for consumers while squeezing farmers&apos; profits. Produce loses freshness, and transparency is non-existent.
          </motion.p>
        </div>

        {/* Comparison Layout */}
        <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)] items-stretch">
          {/* Traditional Way */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.4, ease: 'easeOut' }}
            className="relative bg-surface border border-outline-variant rounded-[var(--radius-card)] p-[var(--space-6)] min-[600px]:p-[var(--space-8)] flex flex-col justify-between min-w-0"
          >
            <div className="flex items-center justify-between gap-[var(--space-3)] mb-[var(--space-6)]">
              <span className="[font:var(--type-title)] text-on-surface-variant">
                Traditional Channel
              </span>
              <Badge variant="danger">Old Way</Badge>
            </div>

            <div className="flex flex-col gap-[var(--space-5)]">
              <div className="flex items-center gap-[var(--space-3)] text-on-surface-variant">
                <div className="w-12 h-12 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                  <Icon name="eco" />
                </div>
                <div className="flex-1 border-t-2 border-dashed border-outline-variant" aria-hidden="true" />
                <div className="[font:var(--type-label)] text-on-surface bg-surface-container px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-sm)] border border-outline-variant tabular-nums shrink-0">
                  Farmer gets ₹10
                </div>
              </div>

              <div className="w-full bg-error-container rounded-[var(--radius-card)] p-[var(--space-4)] border border-outline-variant text-center">
                <p className="[font:var(--type-label)] text-on-surface m-0">
                  3-4 Middlemen Involved
                </p>
                <p className="[font:var(--type-caption)] text-on-surface mt-[var(--space-1)] m-0">
                  Quality drops · Prices soar · Delays happen
                </p>
              </div>

              <div className="flex items-center gap-[var(--space-3)] text-on-surface-variant">
                <div className="w-12 h-12 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                  <Icon name="person" />
                </div>
                <div className="flex-1 border-t-2 border-dashed border-outline-variant" aria-hidden="true" />
                <div className="[font:var(--type-label)] text-on-surface bg-surface-container px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-sm)] border border-outline-variant tabular-nums shrink-0">
                  Buyer pays ₹50
                </div>
              </div>
            </div>
          </motion.div>

          {/* Farmket Way */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.4, ease: 'easeOut', delay: shouldReduceMotion ? 0 : 0.1 }}
            className="relative bg-surface-container border-2 border-primary rounded-[var(--radius-card)] p-[var(--space-6)] min-[600px]:p-[var(--space-8)] flex flex-col justify-between min-w-0"
          >
            <div className="flex items-center justify-between gap-[var(--space-3)] mb-[var(--space-6)]">
              <span className="[font:var(--type-title)] text-on-surface">
                Direct Marketplace
              </span>
              <Badge variant="success" icon={<Icon name="check_circle" size="sm" />}>
                Farmket
              </Badge>
            </div>

            <div className="flex flex-col gap-[var(--space-6)]">
              <div className="flex items-center gap-[var(--space-3)] min-w-0">
                <div className="w-12 h-12 rounded-[var(--radius-card)] bg-primary-container text-on-primary-container flex items-center justify-center border border-outline-variant shrink-0">
                  <Icon name="eco" />
                </div>

                <div className="flex-1 flex flex-col items-center gap-[var(--space-2)] min-w-0">
                  <span className="bg-inverse-surface text-inverse-on-surface [font:var(--type-caption)] font-medium px-[var(--space-3)] py-0.5 rounded-full whitespace-nowrap">
                    0% Commission
                  </span>
                  <div className="w-full h-2 bg-surface-variant rounded-full overflow-hidden relative">
                    <motion.div
                      className="absolute inset-y-0 left-0 bg-primary rounded-full"
                      initial={shouldReduceMotion ? { width: '100%' } : { width: '0%' }}
                      animate={shouldReduceMotion ? { width: '100%' } : { width: ['0%', '100%'] }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </div>
                </div>

                <div className="w-12 h-12 rounded-[var(--radius-card)] bg-primary-container text-on-primary-container flex items-center justify-center border border-outline-variant shrink-0">
                  <Icon name="person" />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-[var(--space-4)]">
                <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-4)] border border-outline-variant min-w-0 space-y-[var(--space-2)]">
                  <Icon name="trending_up" className="text-primary" />
                  <p className="[font:var(--type-subtitle)] text-on-surface m-0 tabular-nums">
                    Farmer gets ₹30
                  </p>
                  <Badge variant="success">+200% Profit</Badge>
                </div>

                <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-4)] border border-outline-variant min-w-0 space-y-[var(--space-2)]">
                  <Icon name="trending_down" className="text-primary" />
                  <p className="[font:var(--type-subtitle)] text-on-surface m-0 tabular-nums">
                    Buyer pays ₹35
                  </p>
                  <Badge variant="brand">-30% Cost</Badge>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
};
