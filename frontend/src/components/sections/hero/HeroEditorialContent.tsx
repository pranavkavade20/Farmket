import { motion } from 'framer-motion';
import { useI18n } from '@/i18n/I18nContext';
import { formatNumber } from '@/lib/utils/format';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface HeroEditorialContentProps {
  stats?: {
    farmers?: number;
    ordersFulfilled?: number;
  };
}

export const HeroEditorialContent = ({ stats }: HeroEditorialContentProps) => {
  const { t } = useI18n();
  const shouldReduceMotion = usePrefersReducedMotion();

  const enterProps = (delay: number) =>
    shouldReduceMotion
      ? { initial: false as const, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: MOTION_DURATION.base,
            delay,
            ease: MOTION_EASE.decelerate,
          },
        };

  const proof = [
    stats?.farmers
      ? t('home.heroFarmersProof', { count: formatNumber(stats.farmers, 0) })
      : null,
    stats?.ordersFulfilled
      ? t('home.heroOrdersProof', { count: formatNumber(stats.ordersFulfilled, 0) })
      : null,
  ].filter(Boolean) as string[];

  return (
    <div className="w-full min-w-0">
      <motion.p
        {...enterProps(0)}
        className="mb-[var(--space-2)] inline-flex items-center gap-[var(--space-3)] type-overline text-brand-text m-0"
      >
        <span className="h-[2px] w-7 rounded-full bg-primary shrink-0" aria-hidden="true" />
        <span>{t('home.heroEyebrow')}</span>
      </motion.p>

      <motion.h1
        id="hero-heading"
        {...enterProps(0.04)}
        className="w-full text-[2rem] leading-[1.08] tracking-[-0.03em] font-semibold min-[600px]:text-[2.375rem] min-[600px]:leading-[1.06] min-[960px]:text-[2.625rem] min-[1100px]:text-[2.95rem] min-[1280px]:text-[3.375rem] min-[1024px]:leading-[1.05] min-[1280px]:tracking-[-0.032em] min-[1024px]:whitespace-nowrap text-on-surface m-0"
      >
        {t('home.heroLine1')}{' '}
        <br className="min-[600px]:hidden" />{' '}
        <span className="text-brand-secondary dark:text-primary whitespace-nowrap">
          {t('home.heroLine2')}
        </span>
        <br className="min-[600px]:hidden" />{' '}
        <span className="whitespace-nowrap">{t('home.heroLine3')}</span>
      </motion.h1>

      <motion.div
        {...enterProps(0.08)}
        className="mt-[var(--space-2)] min-[600px]:mt-[var(--space-3)] flex flex-col min-[960px]:flex-row min-[960px]:items-baseline min-[960px]:justify-between gap-x-[var(--space-8)] gap-y-[var(--space-2)]"
      >
        <p className="max-w-[88ch] type-body min-[600px]:type-body-large text-on-surface-variant m-0">
          {t('home.heroSubtitle')}
        </p>

        {proof.length > 0 && (
          <p className="type-caption text-on-surface-variant flex flex-wrap items-center gap-x-[var(--space-2)] gap-y-1 m-0 shrink-0">
            {proof.map((item, idx) => (
              <span key={item} className="inline-flex items-center gap-[var(--space-2)]">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-outline">
                    ·
                  </span>
                )}
                <span>{item}</span>
              </span>
            ))}
          </p>
        )}
      </motion.div>
    </div>
  );
};
