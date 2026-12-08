import { Link } from 'react-router-dom';
import { AppIcon, Container } from '@/components/ui';
import { useAuth } from '@/features/auth';
import farmerImg from '@/assets/images/farmer_product.png';

export const CTASection = () => {
  const { user } = useAuth();

  const secondaryRoute = !user
    ? '/register'
    : user.user_type === 'farmer'
      ? '/dashboard/products/new'
      : user.user_type === 'admin'
        ? '/dashboard/admin/executive'
        : '/dashboard';

  const secondaryLabel = !user
    ? 'Create an Account'
    : user.user_type === 'farmer'
      ? 'List Produce Now'
      : 'Go to Dashboard';

  return (
    <section
      aria-labelledby="final-cta-heading"
      className="w-full bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)] items-center">
          {/* Left Editorial Content */}
          <div className="min-[840px]:col-span-7 flex flex-col items-start min-w-0">
            <span className="type-overline text-primary block mb-[var(--space-3)]">
              Get Started
            </span>

            <h2
              id="final-cta-heading"
              className="type-headline min-[600px]:type-display max-w-[18ch] text-on-surface mb-[var(--space-4)] m-0"
            >
              Start buying or selling on Farmket today.
            </h2>

            <p className="type-body-lead text-on-surface-variant mb-[var(--space-8)] max-w-[46ch] m-0">
              Whether you are a farmer ready to publish your latest harvest or a
              buyer sourcing produce with transparent unit pricing, you can begin
              in minutes.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center gap-[var(--space-3)] w-full min-[600px]:w-auto mb-[var(--space-8)]">
              <Link
                to="/marketplace"
                className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-search-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
              >
                <span>Explore Marketplace</span>
                <AppIcon name="arrow-right" size="sm" />
              </Link>

              <Link
                to={secondaryRoute}
                className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-search-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-surface border border-outline text-on-surface type-label transition-standard state focus-ring touch-target whitespace-nowrap"
              >
                <span>{secondaryLabel}</span>
                <AppIcon name="arrow-up-right" size="sm" />
              </Link>
            </div>

            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-3)] pt-[var(--space-5)] border-t border-outline-variant w-full max-w-xl">
              <div className="flex items-center gap-[var(--space-2)] type-body text-on-surface-variant">
                <AppIcon
                  name="check"
                  size="sm"
                  className="text-primary shrink-0"
                />
                <span>Direct producer listings &amp; unit prices</span>
              </div>
              <div className="flex items-center gap-[var(--space-2)] type-body text-on-surface-variant">
                <AppIcon
                  name="check"
                  size="sm"
                  className="text-primary shrink-0"
                />
                <span>Accessible on mobile, tablet &amp; desktop</span>
              </div>
            </div>
          </div>

          {/* Right Editorial Photography */}
          <div className="min-[840px]:col-span-5 min-w-0">
            <figure className="m-0">
              <div className="overflow-hidden rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                <img
                  src={farmerImg}
                  alt="Farmer showcasing freshly harvested agricultural produce"
                  decoding="async"
                  className="w-full h-72 min-[600px]:h-80 object-cover block"
                />
              </div>
              <figcaption className="mt-[var(--space-3)] flex items-center justify-between gap-[var(--space-4)] type-caption text-on-surface-variant">
                <span>Direct Farm Sourcing · Transparent Harvest Listings</span>
                <Link
                  to="/marketplace"
                  className="type-label-small text-primary hover:underline whitespace-nowrap focus-ring rounded-[var(--radius-xs)]"
                >
                  Browse catalog
                </Link>
              </figcaption>
            </figure>
          </div>
        </div>
      </Container>
    </section>
  );
};
