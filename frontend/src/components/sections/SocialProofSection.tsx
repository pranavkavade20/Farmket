import { useState, useEffect, useRef } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { analyticsService, type PlatformStats } from '@/features/farmer';
import { Container, Icon, Skeleton, type IconName } from '@/components/ui';

function formatStatConfig(rawNumber: number) {
  if (rawNumber >= 1_000_000) {
    return {
      target: parseFloat((rawNumber / 1_000_000).toFixed(1)),
      suffix: 'M+',
      isMillion: true,
    };
  }
  return {
    target: rawNumber,
    suffix: rawNumber > 0 ? '+' : '',
    isMillion: false,
  };
}

interface AnimatedCounterProps {
  target: number;
  suffix: string;
  isMillion?: boolean;
}

const AnimatedCounter = ({
  target,
  suffix,
  isMillion,
}: AnimatedCounterProps) => {
  const shouldReduceMotion = useReducedMotion();
  const [count, setCount] = useState(() => (shouldReduceMotion ? Math.max(0, target) : 0));
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-40px' });

  useEffect(() => {
    if (!isInView) return;
    if (target <= 0 || shouldReduceMotion) {
      const frameId = requestAnimationFrame(() => {
        setCount(Math.max(0, target));
      });
      return () => cancelAnimationFrame(frameId);
    }

    const duration = 800;
    const startTime = performance.now();

    const update = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);

      if (isMillion) {
        setCount(parseFloat((ease * target).toFixed(1)));
      } else {
        setCount(Math.round(ease * target));
      }

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        setCount(target);
      }
    };

    const frameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameId);
  }, [isInView, target, isMillion, shouldReduceMotion]);

  const display = isMillion ? count.toFixed(1) : count.toLocaleString();

  return (
    <div
      ref={ref}
      className="[font:var(--type-display)] text-on-surface mb-[var(--space-1)] flex items-baseline"
    >
      <span className="tabular-nums">{display}</span>
      <span className="[font:var(--type-headline)] text-primary ml-0.5">{suffix}</span>
    </div>
  );
};

interface CapabilityItem {
  icon: IconName;
  title: string;
  description: string;
}

const PLATFORM_CAPABILITIES: CapabilityItem[] = [
  {
    icon: 'balance',
    title: 'Direct Unit Pricing',
    description:
      'Farmers publish exact prices per kg, crate, or quintal. Buyers see true base rates with zero distributor inflation.',
  },
  {
    icon: 'inventory_2',
    title: 'Structured Category Discovery',
    description:
      'Browse fresh produce organized by agricultural harvest type with real-time stock availability on every listing.',
  },
  {
    icon: 'verified_user',
    title: 'Dedicated Producer Controls',
    description:
      'Farmers manage crop lifecycle tracking, active harvest lots, and unit pricing directly from their mobile or desktop.',
  },
  {
    icon: 'shopping_cart',
    title: 'Transparent Settlement',
    description:
      'Direct order fulfillment with direct digital checkout and immediate confirmation for farm pickups and dispatches.',
  },
];

export const SocialProofSection = () => {
  const [statsData, setStatsData] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    analyticsService
      .getPlatformStats()
      .then((data) => {
        if (isMounted) {
          setStatsData(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const farmersCount =
    (statsData?.verified_farmers ?? 0) > 0
      ? (statsData?.verified_farmers ?? 0)
      : (statsData?.total_farmers ?? 0);

  const buyersCount = statsData?.total_buyers ?? 0;

  const ordersCount =
    (statsData?.completed_orders ?? 0) > 0
      ? (statsData?.completed_orders ?? 0)
      : (statsData?.total_orders ?? 0);

  const ordersLabel =
    (statsData?.completed_orders ?? 0) > 0
      ? 'Completed Direct Orders'
      : 'Direct Orders Placed';

  const citiesOrProductsCount =
    (statsData?.cities_count ?? 0) > 0
      ? (statsData?.cities_count ?? 0)
      : (statsData?.total_products ?? 0);

  const citiesOrProductsLabel =
    (statsData?.cities_count ?? 0) > 0
      ? 'Farming Regions Reached'
      : 'Active Produce Listings';

  const rawStats = [
    {
      label:
        (statsData?.verified_farmers ?? 0) > 0
          ? 'Verified Farm Producers'
          : 'Registered Farmers',
      raw: farmersCount,
      ...formatStatConfig(farmersCount),
    },
    {
      label: 'Direct Buyers Onboarded',
      raw: buyersCount,
      ...formatStatConfig(buyersCount),
    },
    {
      label: ordersLabel,
      raw: ordersCount,
      ...formatStatConfig(ordersCount),
    },
    {
      label: citiesOrProductsLabel,
      raw: citiesOrProductsCount,
      ...formatStatConfig(citiesOrProductsCount),
    },
  ];

  const positiveStats = rawStats.filter((item) => item.raw > 0);

  return (
    <section
      aria-labelledby="platform-proof-heading"
      className="w-full bg-surface border-b border-outline-variant py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container>
        {/* Metric proof row */}
        {loading ? (
          <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-6)] mb-[var(--space-12)] pb-[var(--space-10)] border-b border-outline-variant">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-[var(--space-2)]">
                <Skeleton rounded="sm" className="h-10 w-28 max-w-full" />
                <Skeleton rounded="sm" className="h-4 w-36 max-w-full" />
              </div>
            ))}
          </div>
        ) : positiveStats.length > 0 ? (
          <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-6)] mb-[var(--space-12)] pb-[var(--space-10)] border-b border-outline-variant">
            {positiveStats.map((item, idx) => (
              <div key={idx} className="flex flex-col items-start min-w-0">
                <AnimatedCounter
                  target={item.target}
                  suffix={item.suffix}
                  isMillion={item.isMillion}
                />
                <span className="[font:var(--type-body)] text-on-surface-variant">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-6)] mb-[var(--space-12)] pb-[var(--space-10)] border-b border-outline-variant">
            <div className="min-w-0">
              <div className="[font:var(--type-display)] text-on-surface tabular-nums">
                0%
              </div>
              <span className="[font:var(--type-body)] text-on-surface-variant">
                Intermediary Cuts
              </span>
            </div>
            <div className="min-w-0">
              <div className="[font:var(--type-display)] text-on-surface tabular-nums">
                100%
              </div>
              <span className="[font:var(--type-body)] text-on-surface-variant">
                Transparent Pricing
              </span>
            </div>
            <div className="min-w-0">
              <div className="[font:var(--type-display)] text-on-surface tabular-nums">
                24hr
              </div>
              <span className="[font:var(--type-body)] text-on-surface-variant">
                Harvest-to-Buyer Freshness
              </span>
            </div>
            <div className="min-w-0">
              <div className="[font:var(--type-display)] text-on-surface tabular-nums">
                150+
              </div>
              <span className="[font:var(--type-body)] text-on-surface-variant">
                Verified Farm Hubs
              </span>
            </div>
          </div>
        )}

        {/* Section Heading */}
        <div className="text-left mb-[var(--space-8)] max-w-[75ch]">
          <span className="[font:var(--type-label)] text-primary block mb-[var(--space-2)]">
            Why Farmket
          </span>
          <h2
            id="platform-proof-heading"
            className="[font:var(--type-headline)] text-on-surface m-0"
          >
            Built for direct agricultural commerce.
          </h2>
          <p className="[font:var(--type-body-large)] text-on-surface-variant mt-[var(--space-2)] m-0">
            Eliminating opacity and multi-tier broker markups through verified digital trade infrastructure.
          </p>
        </div>

        {/* Platform capability cards */}
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-4)]">
          {PLATFORM_CAPABILITIES.map((cap, i) => (
            <div
              key={i}
              className="bg-surface-container rounded-[var(--radius-card)] border border-outline-variant p-[var(--space-6)] flex flex-col justify-between min-w-0"
            >
              <div>
                <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center mb-[var(--space-4)]">
                  <Icon name={cap.icon} />
                </div>
                <h3 className="[font:var(--type-subtitle)] text-on-surface mb-[var(--space-2)] m-0">
                  {cap.title}
                </h3>
                <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                  {cap.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
};
