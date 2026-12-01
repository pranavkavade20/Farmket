import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';

import { Button, Container, Icon } from '@/components/ui';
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

/* ───────────── Hand-Drawn Underline SVG Curve ───────────── */

const CurvedUnderline = ({ animated = true }: { animated?: boolean }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 170 14"
    fill="none"
    className="absolute -bottom-1.5 left-0 w-full h-3 text-primary overflow-visible pointer-events-none"
  >
    <motion.path
      d="M 3 8 C 38 2, 74 12, 118 6 C 142 2.5, 158 5, 167 8"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      initial={animated ? { pathLength: 0, opacity: 0 } : false}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 0.8, delay: 0.35, ease: 'easeOut' }}
    />
  </svg>
);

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
      className="flex items-center w-full max-w-[720px] min-w-0 h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-variant border border-outline-variant pl-[var(--space-3)] min-[600px]:pl-[var(--space-4)] pr-[var(--space-1)] gap-[var(--space-2)] transition-colors duration-[var(--motion-fast)] hover:bg-surface-container focus-within:bg-surface focus-within:border-primary focus-within:outline-[var(--focus-ring)] focus-within:outline-offset-[var(--focus-offset)]"
    >
      <label htmlFor="hero-farmer-search" className="sr-only">
        Search a farmer by name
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
        placeholder="Search a farmer by name"
        autoComplete="off"
        enterKeyHint="search"
        className="w-full min-w-0 bg-transparent [font:var(--type-body)] min-[600px]:[font:var(--type-body-large)] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
      />

      <Button
        type="submit"
        variant="filled"
        className="px-[var(--space-4)] min-[600px]:px-[var(--space-6)] shrink-0"
        rightIcon={<Icon name="arrow_forward" size="sm" />}
      >
        Search
      </Button>
    </form>
  );
};

/* ───────────── Trust Indicators ───────────── */

const TrustIndicators = () => (
  <div className="flex flex-wrap min-[600px]:flex-nowrap items-center gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)] pt-[var(--space-2)]">
    {/* 1. 100% Fresh Produce */}
    <div className="flex items-center gap-[var(--space-3)]">
      <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
        <Icon name="eco" size="sm" />
      </div>
      <div>
        <p className="[font:var(--type-label)] text-on-surface m-0">100%</p>
        <p className="[font:var(--type-caption)] text-on-surface-variant m-0">Fresh Produce</p>
      </div>
    </div>

    <div className="hidden min-[600px]:block h-8 w-px bg-outline-variant shrink-0" aria-hidden="true" />

    {/* 2. Fair Price Direct from Farmer */}
    <div className="flex items-center gap-[var(--space-3)]">
      <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
        <Icon name="verified_user" size="sm" />
      </div>
      <div>
        <p className="[font:var(--type-label)] text-on-surface m-0">Fair Price</p>
        <p className="[font:var(--type-caption)] text-on-surface-variant m-0">Direct from Farmer</p>
      </div>
    </div>

    <div className="hidden min-[600px]:block h-8 w-px bg-outline-variant shrink-0" aria-hidden="true" />

    {/* 3. Local & Fast Delivery */}
    <div className="flex items-center gap-[var(--space-3)]">
      <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
        <Icon name="local_shipping" size="sm" />
      </div>
      <div>
        <p className="[font:var(--type-label)] text-on-surface m-0">Local &amp; Fast</p>
        <p className="[font:var(--type-caption)] text-on-surface-variant m-0">Delivery</p>
      </div>
    </div>
  </div>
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
  const [liked, setLiked] = useState(false);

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
      className="relative w-full max-w-xl mx-auto flex flex-col items-center select-none min-w-0"
    >
      {/* ── Main Horizontal Journey Flow: Farmer -> Platform -> Buyer ── */}
      <div className="relative z-10 w-full flex items-start justify-between gap-[var(--space-2)] min-[600px]:gap-[var(--space-4)] min-w-0">
        {/* ───────────── 1. Farmer Column ───────────── */}
        <div className="flex flex-col items-center w-[36%] max-w-64 shrink-0 min-w-0">
          <div className="relative w-full h-44 min-[600px]:h-72 min-[840px]:h-80 rounded-[var(--radius-lg)] overflow-hidden bg-primary-container border border-outline-variant">
            <div className="absolute top-[var(--space-2)] left-[var(--space-2)] min-[600px]:top-[var(--space-3)] min-[600px]:left-[var(--space-3)] z-20 whitespace-nowrap px-[var(--space-2)] py-0.5 rounded-full bg-surface text-on-surface border border-outline-variant shadow-e1 flex items-center gap-[var(--space-1)] [font:var(--type-caption)] font-medium">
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

          <div className="w-full mt-[var(--space-2)] p-[var(--space-2)] min-[600px]:p-[var(--space-3)] rounded-[var(--radius-card)] bg-surface border border-outline-variant flex items-center justify-between gap-[var(--space-1)] min-w-0">
            <div className="flex items-center gap-[var(--space-2)] min-w-0">
              <div className="w-5 h-5 min-[600px]:w-6 min-[600px]:h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                <Icon name="check" size="sm" />
              </div>
              <div className="min-w-0">
                <p className="[font:var(--type-caption)] min-[600px]:[font:var(--type-label)] text-on-surface m-0 truncate">
                  Fresh Vegetables
                </p>
                <p className="[font:var(--type-caption)] font-medium text-primary m-0 tabular-nums truncate">
                  ₹34/kg · direct
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Add to favorites"
              aria-pressed={liked}
              onClick={() => setLiked((prev) => !prev)}
              className="state focus-ring w-7 h-7 rounded-full hidden min-[400px]:inline-flex items-center justify-center text-on-surface-variant hover:text-error shrink-0 cursor-pointer"
            >
              <Icon
                name="favorite"
                filled={liked}
                size="sm"
                className={liked ? 'text-error' : undefined}
              />
            </button>
          </div>
        </div>

        {/* ───────────── 2. Connection Line & Platform Hub ───────────── */}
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
            className={`relative z-10 mt-[var(--space-5)] min-[600px]:mt-[var(--space-6)] w-11 h-11 min-[600px]:w-14 min-[600px]:h-14 rounded-[var(--radius-panel)] bg-surface border flex items-center justify-center p-[var(--space-2)] transition-colors duration-[var(--motion-base)] overflow-hidden ${
              isPlatformActive
                ? 'border-primary bg-primary-container shadow-e1'
                : 'border-outline-variant'
            }`}
            animate={
              isPlatformActive && !reduceMotion
                ? { scale: [1, 1.06, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 0.6, repeat: isPlatformActive ? Infinity : 0 }}
          >
            <img
              src="/logo.png"
              alt="Farmket Logo"
              className="w-full h-full object-contain select-none"
            />
          </motion.div>
          <span className="[font:var(--type-caption)] text-on-surface-variant mt-[var(--space-1)] whitespace-nowrap">
            Our Platform
          </span>
        </div>

        {/* ───────────── 3. Buyer Column ───────────── */}
        <div className="flex flex-col items-center w-[36%] max-w-60 shrink-0 min-w-0">
          <div
            className={`relative w-full h-44 min-[600px]:h-72 min-[840px]:h-80 rounded-[var(--radius-lg)] overflow-hidden bg-primary-container transition-colors duration-[var(--motion-slow)] ${
              isBuyerDelivered
                ? 'border-2 border-primary'
                : 'border border-outline-variant'
            }`}
          >
            <div className="absolute top-[var(--space-2)] left-[var(--space-2)] min-[600px]:top-[var(--space-3)] min-[600px]:left-[var(--space-3)] z-20 whitespace-nowrap px-[var(--space-2)] py-0.5 rounded-full bg-surface text-on-surface border border-outline-variant shadow-e1 flex items-center gap-[var(--space-1)] [font:var(--type-caption)] font-medium">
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
              <Icon name="check" size="sm" />
            </div>
            <div className="min-w-0">
              <p className="[font:var(--type-caption)] min-[600px]:[font:var(--type-label)] text-on-surface m-0 truncate">
                Order Placed!
              </p>
              <p className="[font:var(--type-caption)] text-on-surface-variant m-0 truncate">
                Fresh produce on the way
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ───────────── 4. Sequential Delivery Progress Bar ───────────── */}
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
            className={`[font:var(--type-caption)] min-[600px]:[font:var(--type-label)] transition-colors ${
              isOrderedActive ? 'text-on-surface' : 'text-on-surface-variant'
            }`}
          >
            1. Ordered
          </span>
          <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 hidden min-[600px]:block truncate m-0">
            Direct from farmer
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
            className={`[font:var(--type-caption)] min-[600px]:[font:var(--type-label)] transition-colors ${
              isPackedActive ? 'text-on-surface' : 'text-on-surface-variant'
            }`}
          >
            2. Packed
          </span>
          <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 hidden min-[600px]:block truncate m-0">
            Quality confirmed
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
            className={`[font:var(--type-caption)] min-[600px]:[font:var(--type-label)] transition-colors ${
              isOnTheWayActive ? 'text-on-surface' : 'text-on-surface-variant'
            }`}
          >
            3. On the way
          </span>
          <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 hidden min-[600px]:block truncate m-0">
            Straight to buyer
          </p>
        </div>
      </div>
    </div>
  );
};

/* ───────────── Main Hero Section Export ───────────── */

export const HeroSection = ({ stats, onTrack }: HeroSectionProps) => {
  const reduceMotion = useReducedMotion();

  const proof = [
    stats?.farmers
      ? `${stats.farmers.toLocaleString('en-IN')}+ farmers selling direct`
      : null,
    stats?.ordersFulfilled
      ? `${stats.ordersFulfilled.toLocaleString('en-IN')}+ orders delivered`
      : null,
  ].filter(Boolean) as string[];

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative w-full overflow-hidden border-b border-outline-variant bg-background"
    >
      <Container className="py-[var(--space-10)] min-[600px]:py-[var(--space-12)] min-[840px]:py-[var(--space-16)]">
        <div className="grid items-center gap-[var(--space-10)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)]">
          {/* ───────────── Left Section: Hero Content ───────────── */}
          <div className="min-[840px]:col-span-6 flex flex-col min-w-0">
            <div className="mb-[var(--space-4)]">
              <span className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)]">
                Farm-to-buyer marketplace
              </span>
            </div>

            <h1
              id="hero-heading"
              className="[font:var(--type-display)] text-on-surface m-0"
            >
              Buy it from
              <br />
              the{' '}
              <span className="relative inline-block text-primary font-medium">
                farmer
                <CurvedUnderline animated={!reduceMotion} />
              </span>
              <br />
              who grew it.
            </h1>

            <p className="mt-[var(--space-5)] max-w-[75ch] [font:var(--type-body-large)] text-on-surface-variant m-0">
              Farmers set their own price. You order fresh produce straight from
              the field, or reserve a crop while it&apos;s still growing.
            </p>

            <div className="mt-[var(--space-6)]">
              <HeroSearch onTrack={onTrack} />
            </div>

            <div className="mt-[var(--space-6)]">
              <TrustIndicators />
            </div>

            {proof.length > 0 && (
              <p className="mt-[var(--space-4)] [font:var(--type-body)] text-on-surface-variant m-0">
                {proof.join('  ·  ')}
              </p>
            )}
          </div>

          {/* ───────────── Right Section: Farmer-to-Buyer Visual Experience ───────────── */}
          <div className="min-[840px]:col-span-6 flex items-center justify-center w-full min-w-0">
            <FarmerBuyerStory />
          </div>
        </div>
      </Container>
    </section>
  );
};
