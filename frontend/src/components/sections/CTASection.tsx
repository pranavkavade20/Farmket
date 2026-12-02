import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Container, Icon } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { MOTION_DURATION, MOTION_EASE, VIEWPORT_ONCE } from '@/styles/motion';
import farmerImg from '@/assets/images/farmer_product.png';

export const CTASection = () => {
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();

  return (
    <section
      aria-labelledby="final-cta-heading"
      className="w-full bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <motion.div
          initial={shouldReduceMotion ? false : { y: 12 }}
          whileInView={{ y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: MOTION_DURATION.base, ease: MOTION_EASE.standard }
          }
          className="rounded-[var(--radius-panel)] bg-surface border border-outline-variant p-[var(--space-6)] min-[840px]:p-[var(--space-12)] overflow-hidden"
        >
          <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)] items-center">
            {/* Left Content Area */}
            <div className="min-[840px]:col-span-7 flex flex-col items-start min-w-0">
              <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-label mb-[var(--space-5)]">
                <Icon name="verified_user" size="sm" />
                <span>Ready to Get Started</span>
              </div>

              <h2
                id="final-cta-heading"
                className="type-display text-on-surface mb-[var(--space-4)] m-0"
              >
                Start buying or selling on{' '}
                <span className="text-primary">Farmket today.</span>
              </h2>

              <p className="type-body-large text-on-surface-variant mb-[var(--space-8)] max-w-xl m-0">
                Whether you are a farmer ready to list your latest harvest or a
                buyer looking for dependable agricultural produce with clear unit
                pricing, you can get started in minutes.
              </p>

              {/* Primary & Secondary Web Actions */}
              <div className="flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center gap-[var(--space-3)] w-full min-[600px]:w-auto mb-[var(--space-8)]">
                <Link
                  to="/marketplace"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-search-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
                >
                  <Icon name="storefront" size="sm" />
                  <span>Explore Marketplace</span>
                  <Icon name="arrow_forward" size="sm" />
                </Link>

                <Link
                  to={
                    !user
                      ? '/register'
                      : user.user_type === 'farmer'
                        ? '/dashboard/products/new'
                        : user.user_type === 'admin'
                          ? '/dashboard/admin/executive'
                          : '/dashboard'
                  }
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-search-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-surface border border-outline text-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
                >
                  <Icon
                    name={!user || user.user_type === 'farmer' ? 'eco' : 'dashboard'}
                    size="sm"
                  />
                  <span>
                    {!user
                      ? 'Create an Account'
                      : user.user_type === 'farmer'
                        ? 'List Produce Now'
                        : 'Go to Dashboard'}
                  </span>
                  <Icon name="arrow_forward" size="sm" />
                </Link>
              </div>

              {/* Practical Role Checkpoints */}
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-3)] pt-[var(--space-6)] border-t border-outline-variant w-full">
                <div className="flex items-center gap-[var(--space-2)] type-body text-on-surface-variant">
                  <Icon
                    name="check_circle"
                    size="sm"
                    className="text-primary shrink-0"
                  />
                  <span>Direct producer listings &amp; unit prices</span>
                </div>
                <div className="flex items-center gap-[var(--space-2)] type-body text-on-surface-variant">
                  <Icon
                    name="check_circle"
                    size="sm"
                    className="text-primary shrink-0"
                  />
                  <span>Accessible on mobile, tablet &amp; desktop web</span>
                </div>
              </div>
            </div>

            {/* Right Visual Card */}
            <div className="min-[840px]:col-span-5 flex justify-center min-[840px]:justify-end min-w-0">
              <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-outline-variant bg-surface-container overflow-hidden">
                <img
                  src={farmerImg}
                  alt="Farmer showcasing freshly harvested agricultural produce"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-64 min-[600px]:h-72 object-cover block"
                />
                <div className="p-[var(--space-4)] bg-surface border-t border-outline-variant flex items-center justify-between gap-[var(--space-4)]">
                  <div className="min-w-0">
                    <span className="block type-overline text-primary mb-0.5">
                      Direct Farm Sourcing
                    </span>
                    <span className="block type-subtitle text-on-surface truncate">
                      Transparent Harvest Listings
                    </span>
                  </div>
                  <Link
                    to="/marketplace"
                    className="relative inline-flex items-center justify-center h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full bg-surface-container border border-outline-variant text-on-surface transition-standard state focus-ring touch-target shrink-0"
                    aria-label="Browse marketplace listings"
                  >
                    <Icon name="arrow_forward" size="sm" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  );
};
