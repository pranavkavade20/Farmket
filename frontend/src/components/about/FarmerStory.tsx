import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { DashboardMock } from './ui-mocks/DashboardMock';
import { ProductCardMock } from './ui-mocks/ProductCardMock';
import {
  AppIcon,
  Container,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type AppIconName,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

interface StoryStep {
  id: string;
  title: string;
  description: string;
  icon: AppIconName;
}

const steps: StoryStep[] = [
  {
    id: 'digital-production',
    title: 'Digital Production',
    description:
      'Farmers organize harvest inventory, crop growth stages, and farm updates to maintain a clear view of operations directly on the platform.',
    icon: 'leaf',
  },
  {
    id: 'product-generation',
    title: 'Product Generation',
    description:
      'Create clear harvest listings with per-unit pricing, crop milestone progress, and live available quantity ready for buyers.',
    icon: 'chart-bar',
  },
  {
    id: 'direct-marketplace',
    title: 'Direct Marketplace',
    description:
      'Listings appear directly in the Farmket catalog so retail and wholesale buyers can inspect produce and connect without middlemen.',
    icon: 'trending-up',
  },
];

export const FarmerStory = () => {
  const [activeStepId, setActiveStepId] = useState<string>(steps[0].id);
  const prefersReducedMotion = useReducedMotion();
  const { user } = useAuth();

  const currentIndex = Math.max(
    0,
    steps.findIndex((step) => step.id === activeStepId)
  );
  const activeStep = steps[currentIndex];

  const farmerCta = !user
    ? { to: '/register', label: 'Create Farmer Account' }
    : user.user_type === 'farmer'
      ? { to: '/dashboard/products/new', label: 'Add New Product Listing' }
      : user.user_type === 'admin'
        ? { to: '/dashboard/admin/executive', label: 'Open Admin Dashboard' }
        : { to: '/dashboard', label: 'Go to Dashboard' };

  return (
    <section
      id="farmer-experience"
      aria-labelledby="farmer-story-title"
      className="w-full border-b border-outline-variant bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container className="flex flex-col items-center">
        {/* Eyebrow & Active Step Description */}
        <div className="mb-[var(--space-6)] flex max-w-2xl flex-col items-center text-center min-w-0">
          <div className="mb-[var(--space-4)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] type-label text-on-secondary-container">
            <AppIcon name={activeStep.icon} size="sm" className="text-primary shrink-0" />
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
                  : { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard }
              }
              aria-live="polite"
              aria-atomic="true"
              className="flex flex-col items-center"
            >
              <h2
                id="farmer-story-title"
                className="type-headline min-[600px]:type-display text-on-surface"
              >
                {activeStep.title}
              </h2>
              <p className="mt-[var(--space-3)] max-w-xl type-body-large text-on-surface-variant">
                {activeStep.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Accessible Step Switcher & Visual Stage Tray */}
        <Tabs
          value={activeStep.id}
          onValueChange={setActiveStepId}
          className="flex flex-col items-center w-full"
        >
          <TabsList
            aria-label="Farmer experience steps"
            className="w-auto min-h-0 border-b-0 mb-[var(--space-8)] flex-wrap justify-center gap-[var(--space-2)] overflow-visible"
          >
            {steps.map((step) => (
              <TabsTrigger
                key={step.id}
                value={step.id}
                className="min-h-[var(--size-control-h)] rounded-[var(--radius-button)] px-[var(--space-4)] py-[var(--space-2)] type-label border border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-on-primary"
              >
                <AppIcon name={step.icon} size="sm" />
                <span>{step.title}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="w-full max-w-5xl min-w-0 rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-6)]">
            <TabsContent
              value={activeStep.id}
              className="mt-0 flex w-full min-w-0 justify-center"
            >
              <motion.div
                key={activeStep.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard }
                }
                className="flex w-full min-w-0 justify-center"
              >
                {currentIndex === 0 && <DashboardMock className="w-full max-w-4xl" />}

                {currentIndex === 1 && (
                  <div className="flex w-full justify-center py-[var(--space-2)]">
                    <ProductCardMock className="border-primary/40 ring-1 ring-primary/20" />
                  </div>
                )}

                {currentIndex === 2 && (
                  <div className="w-full min-w-0 rounded-[var(--radius-panel)] border border-outline-variant bg-surface p-[var(--space-4)] min-[600px]:p-[var(--space-6)]">
                    <div className="mb-[var(--space-6)] flex flex-wrap items-center justify-between gap-[var(--space-3)] border-b border-outline-variant pb-[var(--space-4)]">
                      <div className="min-w-0">
                        <h3 className="type-title font-medium text-on-surface">
                          Live Marketplace
                        </h3>
                        <p className="type-caption text-on-surface-variant">
                          Real-time direct listings
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                        <span className="inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container px-[var(--space-3)] type-caption font-medium text-on-surface-variant">
                          Direct Price
                        </span>
                        <span className="inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container px-[var(--space-3)] type-caption font-medium text-on-surface-variant">
                          Harvest Ready
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-[var(--space-4)] min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[840px]:gap-[var(--space-5)] min-w-0">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex min-w-0 justify-center">
                          <ProductCardMock
                            className={
                              i === 2
                                ? 'border-primary ring-2 ring-primary/25'
                                : 'opacity-85'
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </TabsContent>

            <div className="mt-[var(--space-5)] flex justify-center">
              <Link
                to={farmerCta.to}
                className="relative inline-flex min-h-[var(--size-control-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary px-[var(--space-5)] type-label text-on-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
              >
                <span>{farmerCta.label}</span>
                <AppIcon name="arrow-right" size="sm" />
              </Link>
            </div>
          </div>
        </Tabs>
      </Container>
    </section>
  );
};