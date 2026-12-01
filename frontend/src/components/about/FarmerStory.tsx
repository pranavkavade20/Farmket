import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { DashboardMock } from './ui-mocks/DashboardMock';
import { ProductCardMock } from './ui-mocks/ProductCardMock';
import { Container, Icon, type IconName } from '@/components/ui';

interface StoryStep {
  id: string;
  title: string;
  description: string;
  icon: IconName;
}

const steps: StoryStep[] = [
  {
    id: 'digital-production',
    title: 'Digital Production',
    description:
      'Farmers digitize their inventory, crop cycles, and farm data to gain a comprehensive view of their operations directly on the platform.',
    icon: 'eco',
  },
  {
    id: 'product-generation',
    title: 'Product Generation',
    description:
      'Create premium listings with automated quality scoring and real-time inventory tracking, ready for the marketplace.',
    icon: 'bar_chart',
  },
  {
    id: 'direct-marketplace',
    title: 'Direct Marketplace',
    description:
      'Listings flow seamlessly into the algorithm-driven marketplace, bypassing middlemen and maximizing profit.',
    icon: 'trending_up',
  },
];

export const FarmerStory = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const activeStep = steps[currentStep];

  return (
    <section
      id="farmer-experience"
      aria-labelledby="farmer-story-title"
      className="w-full border-b border-outline-variant bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container className="flex flex-col items-center">
        {/* Eyebrow & Active Step Description */}
        <div className="mb-[var(--space-6)] flex max-w-2xl flex-col items-center text-center min-w-0">
          <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] [font:var(--type-label)] text-on-secondary-container">
            <Icon name={activeStep.icon} size="sm" className="text-primary shrink-0" />
            <span>The Farmer Experience</span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.2, ease: [0.2, 0, 0, 1] }
              }
              aria-live="polite"
              aria-atomic="true"
              className="flex flex-col items-center"
            >
              <h2
                id="farmer-story-title"
                className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface"
              >
                {activeStep.title}
              </h2>
              <p className="mt-[var(--space-3)] max-w-xl [font:var(--type-body-large)] text-on-surface-variant">
                {activeStep.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Stationary Step Switcher */}
        <div
          role="tablist"
          aria-label="Farmer experience steps"
          className="mb-[var(--space-8)] flex flex-wrap items-center justify-center gap-[var(--space-2)]"
        >
          {steps.map((step, i) => {
            const isSelected = currentStep === i;
            return (
              <button
                key={step.id}
                id={`farmer-tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`farmer-panel-${step.id}`}
                onClick={() => setCurrentStep(i)}
                className={`relative inline-flex min-h-[var(--size-control-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] px-[var(--space-4)] py-[var(--space-2)] [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                }`}
              >
                <Icon name={step.icon} size="sm" />
                <span>{step.title}</span>
              </button>
            );
          })}
        </div>

        {/* Visual Stage Tray */}
        <div className="w-full max-w-5xl min-w-0 rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-6)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep.id}
              id={`farmer-panel-${activeStep.id}`}
              role="tabpanel"
              aria-labelledby={`farmer-tab-${activeStep.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.24, ease: [0.2, 0, 0, 1] }
              }
              className="flex w-full min-w-0 justify-center"
            >
              {currentStep === 0 && <DashboardMock className="w-full max-w-4xl" />}

              {currentStep === 1 && (
                <div className="flex w-full justify-center py-[var(--space-2)]">
                  <ProductCardMock className="border-primary/40 ring-1 ring-primary/20" />
                </div>
              )}

              {currentStep === 2 && (
                <div className="w-full min-w-0 rounded-[var(--radius-panel)] border border-outline-variant bg-surface p-[var(--space-4)] min-[600px]:p-[var(--space-6)]">
                  <div className="mb-[var(--space-6)] flex flex-wrap items-center justify-between gap-[var(--space-3)] border-b border-outline-variant pb-[var(--space-4)]">
                    <div className="min-w-0">
                      <h3 className="[font:var(--type-title)] font-medium text-on-surface">
                        Live Marketplace
                      </h3>
                      <p className="[font:var(--type-caption)] text-on-surface-variant">
                        Real-time direct listings
                      </p>
                    </div>
                    <div aria-hidden="true" className="flex items-center gap-[var(--space-2)]">
                      <div className="h-[var(--size-chip-h)] w-20 rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container" />
                      <div className="h-[var(--size-chip-h)] w-20 rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-[var(--space-4)] min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[840px]:gap-[var(--space-5)] min-w-0">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex min-w-0 justify-center">
                        <ProductCardMock
                          className={
                            i === 2 ? 'border-primary ring-2 ring-primary/25' : 'opacity-85'
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Container>
    </section>
  );
};