import { useState, useEffect, useRef } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { analyticsService, type PlatformStats } from '@/features/farmer';
import { Container, Skeleton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatNumber } from '@/lib/utils/format';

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
  const [count, setCount] = useState(() =>
    shouldReduceMotion ? Math.max(0, target) : 0
  );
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

  const display = isMillion ? count.toFixed(1) : formatNumber(count, 0);

  return (
    <div
      ref={ref}
      className="type-display text-on-surface mb-[var(--space-1)] flex items-baseline"
    >
      <span className="tabular-nums">{display}</span>
      <span className="type-headline text-primary ml-0.5">{suffix}</span>
    </div>
  );
};

interface CapabilitySpec {
  index: string;
  titleKey: string;
  descKey: string;
}

const PLATFORM_CAPABILITIES: CapabilitySpec[] = [
  { index: '01', titleKey: 'home.cap1Title', descKey: 'home.cap1Desc' },
  { index: '02', titleKey: 'home.cap2Title', descKey: 'home.cap2Desc' },
  { index: '03', titleKey: 'home.cap3Title', descKey: 'home.cap3Desc' },
  { index: '04', titleKey: 'home.cap4Title', descKey: 'home.cap4Desc' },
];

export const SocialProofSection = () => {
  const { t } = useI18n();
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
      ? t('home.statCompletedOrders')
      : t('home.statDirectOrdersPlaced');

  const citiesOrProductsCount =
    (statsData?.cities_count ?? 0) > 0
      ? (statsData?.cities_count ?? 0)
      : (statsData?.total_products ?? 0);

  const citiesOrProductsLabel =
    (statsData?.cities_count ?? 0) > 0
      ? t('home.statFarmingRegions')
      : t('home.statActiveListings');

  const rawStats = [
    {
      label:
        (statsData?.verified_farmers ?? 0) > 0
          ? t('home.statVerifiedProducers')
          : t('home.statRegisteredFarmers'),
      raw: farmersCount,
      ...formatStatConfig(farmersCount),
    },
    {
      label: t('home.statDirectBuyers'),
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
        {/* Live API Metric Strip (suppressed when counts are zero) */}
        {loading ? (
          <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-6)] mb-[var(--space-12)] pb-[var(--space-10)] border-b border-outline-variant">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-[var(--space-2)]">
                <Skeleton rounded="sm" className="h-10 w-28 max-w-full" />
                <Skeleton rounded="sm" className="h-4 w-36 max-w-full" />
              </div>
            ))}
          </div>
        ) : (
          positiveStats.length > 0 && (
            <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-6)] mb-[var(--space-12)] pb-[var(--space-10)] border-b border-outline-variant">
              {positiveStats.map((item) => (
                <div key={item.label} className="flex flex-col items-start min-w-0">
                  <AnimatedCounter
                    target={item.target}
                    suffix={item.suffix}
                    isMillion={item.isMillion}
                  />
                  <span className="type-body text-on-surface-variant">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          )
        )}

        {/* Editorial Split Header */}
        <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-4)] min-[840px]:gap-[var(--space-8)] items-end mb-[var(--space-10)]">
          <div className="min-[840px]:col-span-7 min-w-0">
            <span className="type-overline text-primary block mb-[var(--space-2)]">
              {t('home.whyFarmket')}
            </span>
            <h2
              id="platform-proof-heading"
              className="type-headline min-[600px]:type-display text-on-surface m-0 max-w-[24ch]"
            >
              {t('home.proofHeading')}
            </h2>
          </div>
          <p className="min-[840px]:col-span-5 type-body-large text-on-surface-variant m-0 max-w-[42ch]">
            {t('home.proofDesc')}
          </p>
        </div>

        {/* Hairline-Ruled Architectural Specification Strip */}
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-y-[var(--space-6)] gap-x-[var(--space-8)] border-t border-outline-variant pt-[var(--space-8)]">
          {PLATFORM_CAPABILITIES.map((cap) => (
            <div key={cap.index} className="flex flex-col min-w-0">
              <span className="font-mono type-caption text-primary tabular-nums mb-[var(--space-2)]">
                {cap.index}
              </span>
              <h3 className="type-subtitle text-on-surface mb-[var(--space-2)] m-0">
                {t(cap.titleKey)}
              </h3>
              <p className="type-body text-on-surface-variant m-0">
                {t(cap.descKey)}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
};
