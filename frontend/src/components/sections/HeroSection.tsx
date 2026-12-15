import { Container } from '@/components/ui';
import { FarmerBuyerStoryStage } from '@/components/stageshow';
import { HeroBenefits, HeroEditorialContent } from './hero';

export interface HeroSectionProps {
  stats?: {
    farmers?: number;
    ordersFulfilled?: number;
  };
}

export const HeroSection = ({ stats }: HeroSectionProps) => {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative w-full overflow-hidden border-b border-outline-variant bg-background"
    >
      {/* Subtle Top Botanical Ambient Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[280px] opacity-65 dark:opacity-25"
        style={{
          background:
            'radial-gradient(ellipse 75% 80% at 25% 0%, var(--color-primary-container) 0%, transparent 72%)',
        }}
      />

      <Container className="relative z-10 pt-[var(--space-4)] pb-[var(--space-5)] min-[600px]:pt-[var(--space-5)] min-[600px]:pb-[var(--space-5)] min-[1200px]:pt-[var(--space-6)] min-[1200px]:pb-[var(--space-6)]">
        {/* Horizontal Editorial Masthead & Lead Copy */}
        <HeroEditorialContent stats={stats} />

        {/* Full-Width StageShow Farmer -> Farmket -> Buyer Choreography */}
        <div className="mt-[var(--space-4)] min-[600px]:mt-[var(--space-5)]">
          <FarmerBuyerStoryStage />
        </div>

        {/* Supporting Highlights Strip */}
        <div className="mt-[var(--space-4)] min-[600px]:mt-[var(--space-5)]">
          <HeroBenefits />
        </div>
      </Container>
    </section>
  );
};
