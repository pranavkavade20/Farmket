import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Container, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

const faqs = [
  {
    q: 'How does Farmket verify farmers?',
    a: 'Every farmer undergoes a comprehensive onboarding process. This includes verifying their government IDs, land ownership documents, and often an on-site visit by our local field partners to ensure they are legitimate growers.',
  },
  {
    q: 'Are there any hidden fees?',
    a: 'No. We believe in absolute transparency. Farmket charges a small, flat platform fee per transaction which is clearly shown before you complete any purchase. Farmers pay 0% commission.',
  },
  {
    q: 'How is logistics and delivery handled?',
    a: 'Farmket partners with trusted national and regional logistics providers. Once an order is confirmed, our system automatically dispatches a truck to the farm, and you can track it live until it reaches your doorstep.',
  },
  {
    q: 'What if the produce quality is not as described?',
    a: 'We have a strict quality assurance policy. If the delivered produce does not match the specifications agreed upon, our escrow system pauses the payment, and our support team steps in to resolve the issue or process a refund.',
  },
];

export const FAQSection = () => {
  const shouldReduceMotion = useReducedMotion();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="w-full bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)] border-b border-outline-variant">
      <Container maxWidth="narrow">
        <div className="text-center mb-[var(--space-10)] flex flex-col items-center">
          <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] mb-[var(--space-4)]">
            <Icon name="help" size="sm" />
            <span>Support</span>
          </div>

          <h2 className="[font:var(--type-display)] text-on-surface mb-[var(--space-3)] m-0">
            Frequently Asked <span className="text-primary">Questions</span>
          </h2>
          <p className="[font:var(--type-body-large)] text-on-surface-variant m-0">
            Everything you need to know about the platform.
          </p>
        </div>

        <div className="space-y-[var(--space-3)]">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            const triggerId = `faq-trigger-${idx}`;
            const panelId = `faq-panel-${idx}`;

            return (
              <motion.div
                key={faq.q}
                initial={shouldReduceMotion ? false : { y: 8 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { delay: idx * 0.05, duration: 0.24, ease: [0.2, 0, 0, 1] }
                }
                className={cn(
                  'bg-surface border rounded-[var(--radius-card)] overflow-hidden transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
                  isOpen ? 'border-primary' : 'border-outline-variant'
                )}
              >
                <button
                  type="button"
                  id={triggerId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="relative w-full min-h-[var(--size-list-row-tall)] flex items-center justify-between gap-[var(--space-4)] p-[var(--space-5)] text-left cursor-pointer state focus-ring"
                >
                  <span
                    className={cn(
                      '[font:var(--type-subtitle)] transition-colors duration-[var(--motion-fast)]',
                      isOpen ? 'text-primary' : 'text-on-surface'
                    )}
                  >
                    {faq.q}
                  </span>
                  <div
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-[var(--motion-fast)]',
                      isOpen
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-surface-container text-on-surface-variant'
                    )}
                  >
                    <Icon
                      name="expand_more"
                      size="sm"
                      className={cn(
                        'transition-transform duration-[var(--motion-base)] ease-[var(--ease-standard)]',
                        isOpen && 'rotate-180'
                      )}
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      initial={
                        shouldReduceMotion ? false : { height: 0, opacity: 0 }
                      }
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.24,
                        ease: [0.2, 0, 0, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <div className="px-[var(--space-5)] pb-[var(--space-5)] pt-0 [font:var(--type-body-large)] text-on-surface-variant">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </Container>
    </section>
  );
};
