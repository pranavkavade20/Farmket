import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppIcon, Button, Container, IconButton } from '@/components/ui';
import { FarmerBuyerStoryStage } from '@/components/stageshow';
import { formatNumber } from '@/lib/utils/format';

/* ───────────── Config & Constants ───────────── */

const MARKETPLACE_PATH = '/marketplace';
const SEARCH_PARAM = 'search';

export interface HeroSectionProps {
  stats?: {
    farmers?: number;
    ordersFulfilled?: number;
  };
  onTrack?: (event: string, props?: Record<string, unknown>) => void;
}

/* ───────────── Search Component ───────────── */

interface HeroSearchProps {
  onTrack?: (event: string, props?: Record<string, unknown>) => void;
}

const HeroSearch = ({ onTrack }: HeroSearchProps) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    onTrack?.('hero_search', { query: trimmed });
    navigate(
      trimmed
        ? `${MARKETPLACE_PATH}?${SEARCH_PARAM}=${encodeURIComponent(trimmed)}`
        : MARKETPLACE_PATH
    );
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="group flex items-center w-full max-w-[580px] min-w-0 min-h-[48px] min-[600px]:min-h-[52px] min-[840px]:min-h-[var(--size-field-h)] rounded-[var(--radius-search)] bg-surface border border-outline pl-3.5 min-[600px]:pl-[var(--space-5)] pr-1.5 min-[600px]:pr-[var(--space-2)] gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] shadow-e1 transition-standard hover:border-on-surface focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
    >
      <label htmlFor="hero-farmer-search" className="sr-only">
        Search produce or farmers
      </label>

      <AppIcon
        name="search"
        size="md"
        className="text-on-surface-variant shrink-0 group-focus-within:text-primary"
      />

      <input
        id="hero-farmer-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search produce or a farmer by name"
        autoComplete="off"
        enterKeyHint="search"
        className="flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none type-body min-[600px]:type-body-large text-on-surface placeholder:text-on-surface-variant"
      />

      {query.length > 0 && (
        <IconButton
          icon="close"
          size="sm"
          label="Clear search"
          onClick={() => setQuery('')}
          className="shrink-0"
        />
      )}

      <Button
        type="submit"
        variant="primary"
        className="rounded-[var(--radius-button)] px-3.5 min-[600px]:px-[var(--space-5)] shrink-0"
        rightIcon={<AppIcon name="arrow-right" size="sm" />}
      >
        Search
      </Button>
    </form>
  );
};

/* ───────────── Marketplace Value Strip ───────────── */

const TrustIndicators = () => (
  <dl className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-3)] min-[600px]:gap-[var(--space-5)] border-t border-outline-variant pt-[var(--space-4)] min-[600px]:pt-[var(--space-5)] m-0">
    <div>
      <dt className="type-subtitle text-on-surface">Direct farm pricing</dt>
      <dd className="mt-0.5 type-body-small min-[600px]:type-body text-on-surface-variant m-0">
        Grower-set rates, zero broker markups
      </dd>
    </div>

    <div>
      <dt className="type-subtitle text-on-surface">Crop pre-booking</dt>
      <dd className="mt-0.5 type-body-small min-[600px]:type-body text-on-surface-variant m-0">
        Reserve upcoming lots before harvest
      </dd>
    </div>

    <div>
      <dt className="type-subtitle text-on-surface">Direct farm chat</dt>
      <dd className="mt-0.5 type-body-small min-[600px]:type-body text-on-surface-variant m-0">
        Confirm grade and pickup directly
      </dd>
    </div>
  </dl>
);

/* ───────────── Main Hero Section Export ───────────── */

export const HeroSection = ({ stats, onTrack }: HeroSectionProps) => {
  const proof = [
    stats?.farmers
      ? `${formatNumber(stats.farmers, 0)}+ farmers selling direct`
      : null,
    stats?.ordersFulfilled
      ? `${formatNumber(stats.ordersFulfilled, 0)}+ orders fulfilled`
      : null,
  ].filter(Boolean) as string[];

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative w-full overflow-hidden border-b border-outline-variant bg-background min-[840px]:min-h-[calc(100dvh-var(--size-topbar-h))] min-[840px]:flex min-[840px]:items-center"
    >
      <Container className="py-[var(--space-6)] min-[600px]:py-[var(--space-8)] min-[840px]:py-[var(--space-6)] min-[1200px]:py-[var(--space-8)]">
        <div className="grid items-center gap-[var(--space-6)] min-[600px]:gap-[var(--space-8)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-8)] min-[1200px]:gap-[var(--space-10)]">
          {/* Left Section: Hero Content */}
          <div className="min-[840px]:col-span-6 flex flex-col min-w-0">
            <p className="mb-[var(--space-3)] inline-flex items-center gap-[var(--space-3)] type-overline text-primary m-0">
              <span className="h-0.5 w-6 bg-primary shrink-0" aria-hidden="true" />
              <span>Direct farm-to-buyer exchange</span>
            </p>

            <h1
              id="hero-heading"
              className="type-display-small min-[600px]:type-display-medium min-[1200px]:type-display-large max-w-[16ch] text-on-surface m-0"
            >
              Buy it from{' '}
              <span className="text-primary">the farmer</span>{' '}
              who grew it.
            </h1>

            <p className="mt-[var(--space-3)] min-[600px]:mt-[var(--space-4)] max-w-[46ch] type-body-large min-[600px]:type-body-lead text-on-surface-variant m-0">
              Farmers set their own price. You order fresh produce straight from
              the field, or pre-book a crop while it&apos;s still growing.
            </p>

            <div className="mt-[var(--space-5)] min-[840px]:mt-[var(--space-6)]">
              <HeroSearch onTrack={onTrack} />
            </div>

            <div className="mt-[var(--space-6)]">
              <TrustIndicators />
            </div>

            {proof.length > 0 && (
              <p className="mt-[var(--space-3)] type-body-small min-[600px]:type-body text-on-surface-variant tabular-nums m-0">
                {proof.join('  ·  ')}
              </p>
            )}
          </div>

          {/* Right Section: StageShow Farmer-to-Buyer Visual Experience */}
          <div className="min-[840px]:col-span-6 flex items-center justify-center w-full min-w-0">
            <FarmerBuyerStoryStage />
          </div>
        </div>
      </Container>
    </section>
  );
};
