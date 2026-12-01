import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Container, Icon, type IconName } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { cn } from '@/lib/utils/cn';

type RoleView = 'buyer' | 'farmer';

interface JourneyStep {
  step: string;
  icon: IconName;
  title: string;
  description: string;
  highlight: string;
}

const BUYER_STEPS: JourneyStep[] = [
  {
    step: '01',
    icon: 'search',
    title: 'Discover Produce by Category',
    description:
      'Browse fresh vegetables, fruits, grains, and staples or filter directly by crop category to inspect current farm listings.',
    highlight: 'Category & keyword filtering',
  },
  {
    step: '02',
    icon: 'balance',
    title: 'Evaluate Price, Unit & Stock',
    description:
      'Review clear per-unit pricing, available harvest quantities, and product details published directly by the seller.',
    highlight: 'Transparent unit rates',
  },
  {
    step: '03',
    icon: 'shopping_bag',
    title: 'Add to Cart & Place Order',
    description:
      'Select the quantities you need, add produce items to your buyer cart, and complete your order through your account.',
    highlight: 'Direct digital checkout flow',
  },
];

const FARMER_STEPS: JourneyStep[] = [
  {
    step: '01',
    icon: 'eco',
    title: 'Create Your Producer Account',
    description:
      'Register on Farmket and access your dedicated farmer dashboard designed for straightforward inventory management.',
    highlight: 'Simple onboarding',
  },
  {
    step: '02',
    icon: 'assignment',
    title: 'List Harvest Lots & Units',
    description:
      'Add product photos, select the appropriate crop category, and specify your selling unit and available stock quantity.',
    highlight: 'Full catalog control',
  },
  {
    step: '03',
    icon: 'sell',
    title: 'Set Your Own Selling Price',
    description:
      'Publish listings at your chosen price per unit so buyers across the marketplace can discover and purchase your produce.',
    highlight: 'No middleman price cuts',
  },
];

const ROLE_BENEFITS = {
  buyer: [
    'Compare unit prices and available quantities before adding items to cart',
    'Browse structured agricultural categories without intermediary markups',
    'Manage your selected produce items cleanly from a single buyer cart',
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

  return (
    <section
      id="how-farmket-works"
      aria-labelledby="how-it-works-heading"
      className="w-full bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)] border-b border-outline-variant"
    >
      <Container>
        {/* Section Header & Role Switcher */}
        <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-end justify-between gap-[var(--space-6)] mb-[var(--space-10)]">
          <div className="max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] mb-[var(--space-4)]">
              <Icon name="check_circle" size="sm" />
              <span>How Farmket Works</span>
            </div>
            <h2
              id="how-it-works-heading"
              className="[font:var(--type-display)] text-on-surface m-0"
            >
              Built for both <span className="text-primary">farmers and buyers.</span>
            </h2>
            <p className="[font:var(--type-body-large)] text-on-surface-variant mt-[var(--space-3)] mb-0">
              A clear, predictable workflow whether you are listing a fresh
              harvest from your farm or sourcing agricultural produce for your
              business or household.
            </p>
          </div>

          {/* Interactive Role Switcher */}
          <div
            role="tablist"
            aria-label="Choose workflow view"
            className="inline-flex flex-wrap p-[var(--space-1)] rounded-[var(--radius-button)] bg-surface-container border border-outline-variant self-start min-[840px]:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'buyer'}
              onClick={() => setSelectedRole('buyer')}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] cursor-pointer state focus-ring touch-target whitespace-nowrap',
                selectedRole === 'buyer'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              )}
            >
              <Icon name="storefront" size="sm" />
              <span>Buyer Journey</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'farmer'}
              onClick={() => setSelectedRole('farmer')}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] cursor-pointer state focus-ring touch-target whitespace-nowrap',
                selectedRole === 'farmer'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              )}
            >
              <Icon name="eco" size="sm" />
              <span>Farmer Journey</span>
            </button>
          </div>
        </div>

        {/* 3-Step Journey Grid */}
        <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[1200px]:gap-[var(--space-6)] mb-[var(--space-8)]">
          {activeSteps.map((item, idx) => (
            <motion.div
              key={`${selectedRole}-${item.step}`}
              initial={shouldReduceMotion ? false : { y: 8 }}
              animate={{ y: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.24, delay: idx * 0.05, ease: [0.2, 0, 0, 1] }
              }
              className="bg-background rounded-[var(--radius-card)] p-[var(--space-6)] border border-outline-variant flex flex-col justify-between min-w-0"
            >
              <div>
                <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-5)]">
                  <div className="w-12 h-12 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <Icon name={item.icon} />
                  </div>
                  <span className="inline-flex items-center h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] bg-surface border border-outline-variant [font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant">
                    Step {item.step}
                  </span>
                </div>

                <h3 className="[font:var(--type-title)] text-on-surface mb-[var(--space-2)] m-0">
                  {item.title}
                </h3>

                <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] m-0">
                  {item.description}
                </p>
              </div>

              <div className="pt-[var(--space-4)] border-t border-outline-variant mt-auto flex items-center gap-[var(--space-2)]">
                <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                <span className="[font:var(--type-caption)] font-medium text-on-surface">
                  {item.highlight}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Role Summary Bar with Concrete Benefits & Direct Action */}
        <div className="rounded-[var(--radius-card)] bg-surface-container border border-outline-variant p-[var(--space-6)] flex flex-col min-[840px]:flex-row items-start min-[840px]:items-center justify-between gap-[var(--space-6)]">
          <div className="space-y-[var(--space-3)] min-w-0">
            <h3 className="[font:var(--type-subtitle)] uppercase tracking-wider text-primary m-0">
              {selectedRole === 'buyer'
                ? 'Why Buyers Source on Farmket'
                : 'Why Farmers Sell on Farmket'}
            </h3>
            <ul className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-4)] pt-[var(--space-1)]">
              {activeBenefits.map((benefit) => (
                <li
                  key={benefit}
                  className="flex items-start gap-[var(--space-2)] [font:var(--type-body)] text-on-surface min-w-0"
                >
                  <Icon
                    name="check_circle"
                    size="sm"
                    className="text-primary shrink-0 mt-0.5"
                  />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="shrink-0 w-full min-[840px]:w-auto">
            {selectedRole === 'buyer' ? (
              <Link
                to="/marketplace"
                className="relative w-full min-[840px]:w-auto inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
              >
                <span>Explore Available Produce</span>
                <Icon name="arrow_forward" size="sm" />
              </Link>
            ) : (
              <Link
                to={user ? '/dashboard/products/add' : '/register'}
                className="relative w-full min-[840px]:w-auto inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
              >
                <span>{user ? 'Add New Product Listing' : 'Create Farmer Account'}</span>
                <Icon name="arrow_forward" size="sm" />
              </Link>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
};
