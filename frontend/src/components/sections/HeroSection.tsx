import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';

import { Button, Container, Icon, IconButton } from '@/components/ui';
import { formatNumber } from '@/lib/utils/format';
import farmerImg from '@/assets/images/hero/indian_farmer.png';
import buyerImg from '@/assets/images/hero/young_buyer.png';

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
      className="flex items-center w-full max-w-[600px] min-w-0 min-h-[52px] min-[840px]:min-h-[var(--size-field-h)] rounded-[var(--radius-search)] bg-surface border border-outline pl-[var(--space-4)] min-[600px]:pl-[var(--space-5)] pr-[var(--space-2)] gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] shadow-e1 transition-standard hover:border-on-surface focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
    >
      <label htmlFor="hero-farmer-search" className="sr-only">
        Search produce or farmers
      </label>

      <Icon
        name="search"
        className="text-on-surface-variant shrink-0"
      />

      <input
        id="hero-farmer-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search produce or a farmer by name"
        autoComplete="off"
        enterKeyHint="search"
        className="flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none type-body-large min-[600px]:type-body-lead text-on-surface placeholder:text-on-surface-variant"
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
        className="px-[var(--space-4)] min-[600px]:px-[var(--space-6)] shrink-0"
        rightIcon={<Icon name="arrow_forward" size="sm" />}
      >
        Search
      </Button>
    </form>
  );
};

/* ───────────── Marketplace Value Strip ───────────── */

const TrustIndicators = () => (
  <dl className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)] border-t border-outline-variant pt-[var(--space-5)] m-0">
    <div>
      <dt className="type-subtitle text-on-surface">Direct farm pricing</dt>
      <dd className="mt-[var(--space-1)] type-body text-on-surface-variant m-0">
        Grower-set rates, zero broker markups
      </dd>
    </div>

    <div>
      <dt className="type-subtitle text-on-surface">Crop pre-booking</dt>
      <dd className="mt-[var(--space-1)] type-body text-on-surface-variant m-0">
        Reserve upcoming lots before harvest
      </dd>
    </div>

    <div>
      <dt className="type-subtitle text-on-surface">Direct farm chat</dt>
      <dd className="mt-[var(--space-1)] type-body text-on-surface-variant m-0">
        Confirm grade and pickup directly
      </dd>
    </div>
  </dl>
);

/* ───────────── Visual Storytelling & Animation Section ───────────── */

type AnimationPhase =
  | 'ready'
  | 'to_platform'
  | 'processing'
  | 'to_buyer'
  | 'delivered'
  | 'reset';

const PHASE_DURATIONS: Record<AnimationPhase, number> = {
  ready: 1400,
  to_platform: 1800,
  processing: 1600,
  to_buyer: 1800,
  delivered: 2600,
  reset: 350,
};

const NEXT_PHASE: Record<AnimationPhase, AnimationPhase> = {
  ready: 'to_platform',
  to_platform: 'processing',
  processing: 'to_buyer',
  to_buyer: 'delivered',
  delivered: 'reset',
  reset: 'ready',
};

const FarmerBuyerStory = () => {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<AnimationPhase>('ready');
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (reduceMotion || isPaused) return;

    const timer = window.setTimeout(() => {
      setPhase((prev) => NEXT_PHASE[prev]);
    }, PHASE_DURATIONS[phase]);

    return () => window.clearTimeout(timer);
  }, [phase, isPaused, reduceMotion]);

  const cartLeft = reduceMotion
    ? '50%'
    : phase === 'ready' || phase === 'reset'
      ? '0%'
      : phase === 'to_platform' || phase === 'processing'
        ? '50%'
        : '100%';

  const cartOpacity = reduceMotion ? 1 : phase === 'reset' ? 0 : 1;

  const cartTransition = reduceMotion
    ? { duration: 0 }
    : phase === 'reset'
      ? { duration: 0.3 }
      : phase === 'to_platform' || phase === 'to_buyer'
        ? { duration: 1.6, ease: 'easeInOut' as const }
        : { duration: 0.4 };

  const isPlatformActive = phase === 'processing';
  const isBuyerDelivered = phase === 'delivered';
  const isOrderedActive = phase !== 'reset';
  const isPackedActive =
    phase === 'processing' || phase === 'to_buyer' || phase === 'delivered';
  const isOnTheWayActive = phase === 'delivered';

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      aria-label="Illustrative farm-to-buyer marketplace workflow"
      className="relative w-full max-w-xl mx-auto flex flex-col items-center select-none min-w-0"
    >
      {/* ── Main Horizontal Journey Flow: Farmer -> Platform -> Buyer ── */}
      <div className="relative z-10 w-full flex items-start justify-between gap-[var(--space-2)] min-[600px]:gap-[var(--space-4)] min-w-0">
        {/* 1. Farmer Column */}
        <div className="flex flex-col items-center w-[36%] max-w-64 shrink-0 min-w-0">
          <div className="relative w-full h-44 min-[600px]:h-72 min-[840px]:h-80 rounded-[var(--radius-lg)] overflow-hidden bg-primary-container border border-outline-variant">
            <div className="absolute top-[var(--space-2)] left-[var(--space-2)] min-[600px]:top-[var(--space-3)] min-[600px]:left-[var(--space-3)] z-20 whitespace-nowrap px-[var(--space-2)] py-0.5 rounded-full bg-surface text-on-surface border border-outline-variant shadow-e1 flex items-center gap-[var(--space-1)] type-caption font-medium">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="animate-ping motion-reduce:hidden absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              <span>Farmer</span>
            </div>

            <img
              src={farmerImg}
              alt="Farmer holding fresh vegetables"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="w-full mt-[var(--space-2)] p-[var(--space-2)] min-[600px]:p-[var(--space-3)] rounded-[var(--radius-card)] bg-surface border border-outline-variant flex items-center gap-[var(--space-2)] min-w-0">
            <div className="w-5 h-5 min-[600px]:w-6 min-[600px]:h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Icon name="check" size="xs" />
            </div>
            <div className="min-w-0">
              <p className="type-caption min-[600px]:type-label text-on-surface m-0 truncate">
                Fresh Vegetables
              </p>
              <p className="type-caption font-medium text-primary m-0 tabular-nums truncate">
                Sample · Direct Rate
              </p>
            </div>
          </div>
        </div>

        {/* 2. Connection Line & Platform Hub */}
        <div className="relative flex-1 flex flex-col items-center justify-center px-[var(--space-1)] min-w-0 self-start mt-16 min-[600px]:mt-28 min-[840px]:mt-32">
          <div className="relative w-full flex items-center justify-center">
            <div
              className="w-full h-0 border-t-2 border-dashed border-outline"
              aria-hidden="true"
            />

            <div className="absolute -right-1 text-primary pointer-events-none" aria-hidden="true">
              <Icon name="arrow_forward" size="sm" />
            </div>

            <motion.div
              className="absolute -top-4 z-30 pointer-events-none"
              initial={false}
              animate={{
                left: cartLeft,
                x: '-50%',
                opacity: cartOpacity,
              }}
              transition={cartTransition}
            >
              <div className="w-7 h-7 min-[600px]:w-8 min-[600px]:h-8 rounded-full bg-surface border-2 border-primary text-primary shadow-e1 flex items-center justify-center">
                <Icon name="shopping_cart" size="sm" />
              </div>
            </motion.div>
          </div>

          <motion.div
            className={`relative z-10 mt-[var(--space-5)] min-[600px]:mt-[var(--space-6)] w-11 h-11 min-[600px]:w-14 min-[600px]:h-14 rounded-[var(--radius-panel)] bg-surface border flex items-center justify-center p-[var(--space-2)] transition-standard overflow-hidden ${
              isPlatformActive
                ? 'border-primary bg-primary-container shadow-e1 text-on-primary-container'
                : 'border-outline-variant text-primary'
            }`}
            animate={
              isPlatformActive && !reduceMotion
                ? { scale: [1, 1.06, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 0.6, repeat: isPlatformActive ? Infinity : 0 }}
          >
            <Icon name="eco" size="md" />
          </motion.div>
          <span className="type-caption text-on-surface-variant mt-[var(--space-1)] whitespace-nowrap">
            Farmket Hub
          </span>
        </div>

        {/* 3. Buyer Column */}
        <div className="flex flex-col items-center w-[36%] max-w-60 shrink-0 min-w-0">
          <div
            className={`relative w-full h-44 min-[600px]:h-72 min-[840px]:h-80 rounded-[var(--radius-lg)] overflow-hidden bg-primary-container transition-colors duration-[var(--motion-slow)] ${
              isBuyerDelivered
                ? 'border-2 border-primary'
                : 'border border-outline-variant'
            }`}
          >
            <div className="absolute top-[var(--space-2)] left-[var(--space-2)] min-[600px]:top-[var(--space-3)] min-[600px]:left-[var(--space-3)] z-20 whitespace-nowrap px-[var(--space-2)] py-0.5 rounded-full bg-surface text-on-surface border border-outline-variant shadow-e1 flex items-center gap-[var(--space-1)] type-caption font-medium">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="animate-ping motion-reduce:hidden absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              <span>Buyer</span>
            </div>

            <img
              src={buyerImg}
              alt="Customer ordering produce on smartphone"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <motion.div
            initial={false}
            animate={{
              opacity: isBuyerDelivered || reduceMotion ? 1 : 0.6,
              scale: isBuyerDelivered && !reduceMotion ? [1, 1.02, 1] : 1,
            }}
            transition={{ duration: 0.35 }}
            className={`w-full mt-[var(--space-2)] p-[var(--space-2)] min-[600px]:p-[var(--space-3)] rounded-[var(--radius-card)] bg-surface border flex items-center gap-[var(--space-2)] min-w-0 ${
              isBuyerDelivered
                ? 'border-primary bg-secondary-container'
                : 'border-outline-variant'
            }`}
          >
            <div className="w-5 h-5 min-[600px]:w-6 min-[600px]:h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Icon name="check" size="xs" />
            </div>
            <div className="min-w-0">
              <p className="type-caption min-[600px]:type-label text-on-surface m-0 truncate">
                Order Placed
              </p>
              <p className="type-caption text-on-surface-variant m-0 truncate">
                Direct farm fulfillment
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* 4. Sequential Delivery Progress Bar */}
      <div className="w-full mt-[var(--space-6)] pt-[var(--space-4)] border-t border-outline-variant grid grid-cols-3 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]">
        <div className="flex flex-col min-w-0">
          <div className="relative h-1 w-full rounded-full overflow-hidden bg-surface-variant mb-[var(--space-2)]">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: isOrderedActive ? '100%' : '0%' }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>
          <span
            className={`type-caption min-[600px]:type-label transition-colors ${
              isOrderedActive ? 'text-on-surface' : 'text-on-surface-variant'
            }`}
          >
            1. Ordered
          </span>
          <p className="type-caption text-on-surface-variant mt-0.5 hidden min-[600px]:block truncate m-0">
            Direct from grower
          </p>
        </div>

        <div className="flex flex-col min-w-0">
          <div className="relative h-1 w-full rounded-full overflow-hidden bg-surface-variant mb-[var(--space-2)]">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: isPackedActive ? '100%' : '0%' }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>
          <span
            className={`type-caption min-[600px]:type-label transition-colors ${
              isPackedActive ? 'text-on-surface' : 'text-on-surface-variant'
            }`}
          >
            2. Packed
          </span>
          <p className="type-caption text-on-surface-variant mt-0.5 hidden min-[600px]:block truncate m-0">
            Prepared at farm
          </p>
        </div>

        <div className="flex flex-col min-w-0">
          <div className="relative h-1 w-full rounded-full overflow-hidden bg-surface-variant mb-[var(--space-2)]">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: isOnTheWayActive ? '100%' : '0%' }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>
          <span
            className={`type-caption min-[600px]:type-label transition-colors ${
              isOnTheWayActive ? 'text-on-surface' : 'text-on-surface-variant'
            }`}
          >
            3. Fulfilled
          </span>
          <p className="type-caption text-on-surface-variant mt-0.5 hidden min-[600px]:block truncate m-0">
            Tracked in orders
          </p>
        </div>
      </div>
    </div>
  );
};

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
      className="relative w-full overflow-hidden border-b border-outline-variant bg-background"
    >
      <Container className="py-[var(--space-10)] min-[600px]:py-[var(--space-12)] min-[840px]:py-[var(--space-16)]">
        <div className="grid items-center gap-[var(--space-10)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)]">
          {/* Left Section: Hero Content */}
          <div className="min-[840px]:col-span-6 flex flex-col min-w-0">
            <p className="mb-[var(--space-4)] inline-flex items-center gap-[var(--space-3)] type-overline text-primary m-0">
              <span className="h-0.5 w-6 bg-primary shrink-0" aria-hidden="true" />
              <span>Direct farm-to-buyer exchange</span>
            </p>

            <h1
              id="hero-heading"
              className="type-display-small min-[600px]:type-display-medium min-[1200px]:type-display-large max-w-[15ch] text-on-surface m-0"
            >
              Buy it from{' '}
              <span className="text-primary">the farmer</span>{' '}
              who grew it.
            </h1>

            <p className="mt-[var(--space-5)] max-w-[46ch] type-body-lead min-[600px]:type-body-lead-large text-on-surface-variant m-0">
              Farmers set their own price. You order fresh produce straight from
              the field, or pre-book a crop while it&apos;s still growing.
            </p>

            <div className="mt-[var(--space-6)] min-[840px]:mt-[var(--space-8)]">
              <HeroSearch onTrack={onTrack} />
            </div>

            <div className="mt-[var(--space-8)]">
              <TrustIndicators />
            </div>

            {proof.length > 0 && (
              <p className="mt-[var(--space-4)] type-body text-on-surface-variant tabular-nums m-0">
                {proof.join('  ·  ')}
              </p>
            )}
          </div>

          {/* Right Section: Farmer-to-Buyer Visual Experience */}
          <div className="min-[840px]:col-span-6 flex items-center justify-center w-full min-w-0">
            <FarmerBuyerStory />
          </div>
        </div>
      </Container>
    </section>
  );
};
