import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AppIcon,
  Container,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

type RoleView = 'buyer' | 'farmer';

interface JourneyStep {
  step: string;
  title: string;
  description: string;
  highlight: string;
}

const BUYER_STEPS: JourneyStep[] = [
  {
    step: '01',
    title: 'Discover Produce by Category',
    description:
      'Browse fresh vegetables, fruits, grains, and staples or filter directly by crop category to inspect current farm listings.',
    highlight: 'Category & keyword filtering',
  },
  {
    step: '02',
    title: 'Evaluate Price, Unit & Stock',
    description:
      'Review clear per-unit pricing, available harvest quantities, and product details published directly by the seller.',
    highlight: 'Transparent unit rates',
  },
  {
    step: '03',
    title: 'Add to Cart & Place Order',
    description:
      'Select the quantities you need, add produce items to your buyer cart, and complete your order through your account.',
    highlight: 'Direct digital checkout flow',
  },
];

const FARMER_STEPS: JourneyStep[] = [
  {
    step: '01',
    title: 'Create Your Producer Account',
    description:
      'Register on Farmket and access your dedicated farmer dashboard designed for straightforward inventory management.',
    highlight: 'Simple onboarding',
  },
  {
    step: '02',
    title: 'List Harvest Lots & Units',
    description:
      'Add product photos, select the appropriate crop category, and specify your selling unit and available stock quantity.',
    highlight: 'Full catalog control',
  },
  {
    step: '03',
    title: 'Set Your Own Selling Price',
    description:
      'Publish listings at your chosen price per unit so buyers across the marketplace can discover and purchase your produce.',
    highlight: 'No middleman price cuts',
  },
];

const ROLE_BENEFITS: Record<RoleView, string[]> = {
  buyer: [
    'Compare unit prices and available quantities before adding items to cart',
    'Browse structured agricultural categories without intermediary markups',
    'Manage selected produce items cleanly from a single buyer cart',
  ],
  farmer: [
    'List produce with clear units, photos, and descriptions from any device',
    'Update prices and available stock as new harvests become ready',
    'Reach retail and wholesale buyers directly through a central catalog',
  ],
};

export const SuccessStoriesSection = () => {
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const [selectedRole, setSelectedRole] = useState<RoleView>('buyer');

  const activeSteps = selectedRole === 'buyer' ? BUYER_STEPS : FARMER_STEPS;
  const activeBenefits = ROLE_BENEFITS[selectedRole];

  const farmerRoute = !user
    ? '/register'
    : user.user_type === 'farmer'
      ? '/dashboard/products/new'
      : user.user_type === 'admin'
        ? '/dashboard/admin/executive'
        : '/dashboard';

  const farmerLabel = !user
    ? 'Create Farmer Account'
    : user.user_type === 'farmer'
      ? 'Add New Product Listing'
      : 'Go to Dashboard';

  return (
    <section
      id="how-farmket-works"
      aria-labelledby="how-it-works-heading"
      className="w-full bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)] border-b border-outline-variant"
    >
      <Container>
        <Tabs
          value={selectedRole}
          onValueChange={(value) => setSelectedRole(value as RoleView)}
        >
          <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)] items-start">
            {/* Left Column: Context, Role Toggle, Benefits & Primary Action */}
            <div className="min-[840px]:col-span-5 flex flex-col items-start min-w-0">
              <span className="type-overline text-primary block mb-[var(--space-2)]">
                How Farmket Works
              </span>
              <h2
                id="how-it-works-heading"
                className="type-headline min-[600px]:type-display text-on-surface m-0 max-w-[16ch]"
              >
                Built for both farmers and buyers.
              </h2>
              <p className="type-body-large text-on-surface-variant mt-[var(--space-3)] mb-[var(--space-6)] max-w-[42ch]">
                A predictable workflow whether you are listing a fresh harvest
                or sourcing agricultural produce directly.
              </p>

              {/* Segmented Role Switcher */}
              <TabsList
                aria-label="Choose workflow view"
                className="w-auto min-h-0 border-b-0 inline-flex flex-wrap p-[var(--space-1)] rounded-[var(--radius-button)] bg-surface-container border border-outline-variant mb-[var(--space-6)] overflow-visible"
              >
                <TabsTrigger
                  value="buyer"
                  className="min-h-[var(--size-control-h)] rounded-[var(--radius-button)] type-label text-on-surface-variant hover:text-on-surface data-[state=active]:bg-primary data-[state=active]:text-on-primary"
                >
                  <AppIcon name="store" size="sm" />
                  <span>Buyer Journey</span>
                </TabsTrigger>
                <TabsTrigger
                  value="farmer"
                  className="min-h-[var(--size-control-h)] rounded-[var(--radius-button)] type-label text-on-surface-variant hover:text-on-surface data-[state=active]:bg-primary data-[state=active]:text-on-primary"
                >
                  <AppIcon name="leaf" size="sm" />
                  <span>Farmer Journey</span>
                </TabsTrigger>
              </TabsList>

              {/* Role Benefits List */}
              <ul className="space-y-[var(--space-3)] m-0 p-0 list-none mb-[var(--space-8)] w-full">
                {activeBenefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-[var(--space-2)] type-body text-on-surface-variant min-w-0"
                  >
                    <AppIcon
                      name="check"
                      size="sm"
                      className="text-primary shrink-0 mt-0.5"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              {selectedRole === 'buyer' ? (
                <Link
                  to="/marketplace"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
                >
                  <span>Explore Available Produce</span>
                  <AppIcon name="arrow-right" size="sm" />
                </Link>
              ) : (
                <Link
                  to={farmerRoute}
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
                >
                  <span>{farmerLabel}</span>
                  <AppIcon name="arrow-right" size="sm" />
                </Link>
              )}
            </div>

            {/* Right Column: Hairline-Ruled 3-Step Editorial Sequence */}
            <div className="min-[840px]:col-span-7 min-w-0">
              <TabsContent value={selectedRole} className="mt-0">
                <div className="border-t border-outline-variant">
                  {activeSteps.map((item, idx) => (
                    <motion.div
                      key={`${selectedRole}-${item.step}`}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              duration: MOTION_DURATION.fast,
                              delay: idx * 0.05,
                              ease: MOTION_EASE.standard,
                            }
                      }
                      className="grid grid-cols-1 min-[600px]:grid-cols-12 gap-[var(--space-3)] min-[600px]:gap-[var(--space-6)] py-[var(--space-6)] border-b border-outline-variant items-start"
                    >
                      <div className="min-[600px]:col-span-2 flex items-center gap-[var(--space-2)]">
                        <span className="font-mono type-label text-primary tabular-nums">
                          {item.step}
                        </span>
                      </div>

                      <div className="min-[600px]:col-span-10 min-w-0">
                        <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-baseline justify-between gap-[var(--space-2)] mb-[var(--space-2)]">
                          <h3 className="type-title text-on-surface m-0">
                            {item.title}
                          </h3>
                          <span className="type-caption font-medium text-on-surface-variant shrink-0">
                            {item.highlight}
                          </span>
                        </div>
                        <p className="type-body-large text-on-surface-variant m-0 max-w-[54ch]">
                          {item.description}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </TabsContent>
            </div>
          </div>
        </Tabs>
      </Container>
    </section>
  );
};
