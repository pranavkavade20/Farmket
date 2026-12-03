import { Container } from '@/components/ui';
import { FarmketBentoGrid } from '@/components/stageshow';

export const FeaturesBentoSection = () => {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="relative w-full bg-background border-b border-outline-variant py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        {/* Asymmetric Editorial Section Header */}
        <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-4)] min-[840px]:gap-[var(--space-8)] items-end mb-[var(--space-10)]">
          <div className="min-[840px]:col-span-7 min-w-0">
            <span className="type-overline text-primary block mb-[var(--space-2)]">
              Platform Architecture
            </span>
            <h2
              id="features-heading"
              className="type-headline min-[600px]:type-display text-on-surface m-0 max-w-[22ch]"
            >
              Everything needed for farm-direct trade.
            </h2>
          </div>
          <p className="min-[840px]:col-span-5 type-body-large text-on-surface-variant m-0 max-w-[44ch]">
            Purpose-built tools for agricultural commerce — from crop growth
            tracking and pre-bookings to direct grower messaging and insights.
          </p>
        </div>

        {/* StageShow 5-Tile Bento */}
        <FarmketBentoGrid />
      </Container>
    </section>
  );
};
