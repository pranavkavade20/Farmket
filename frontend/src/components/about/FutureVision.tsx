import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Container, type AppIconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { MOTION_DURATION, MOTION_EASE, VIEWPORT_ONCE } from '@/styles/motion';

interface CommunityItem {
  labelKey: string;
  descKey: string;
  icon: AppIconName;
  tintClassName: string;
}

const community: CommunityItem[] = [
  {
    labelKey: 'about.communityFarmers',
    descKey: 'about.communityFarmersDesc',
    icon: 'leaf',
    tintClassName: 'bg-primary-container text-on-primary-container',
  },
  {
    labelKey: 'about.communityBuyers',
    descKey: 'about.communityBuyersDesc',
    icon: 'users',
    tintClassName: 'bg-secondary-container text-on-secondary-container',
  },
  {
    labelKey: 'about.communityOneMarketplace',
    descKey: 'about.communityOneMarketplaceDesc',
    icon: 'store',
    tintClassName: 'bg-warning-container text-warning',
  },
];

export const FutureVision = () => {
  const { t } = useI18n();
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="future-title"
      className="relative border-t border-outline-variant bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)]"
    >
      <Container className="grid items-center gap-[var(--space-10)] min-[840px]:grid-cols-12 min-[840px]:gap-[var(--space-12)]">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard }
          }
          className="min-[840px]:col-span-7 min-w-0"
        >
          <div className="mb-[var(--space-4)] inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] type-label text-on-secondary-container">
            {t('about.futureBadge')}
          </div>
          <h2
            id="future-title"
            className="max-w-xl type-headline min-[600px]:type-display text-on-surface"
          >
            {t('about.futureTitle')}
          </h2>
          <p className="mt-[var(--space-5)] max-w-xl type-body-large text-on-surface-variant">
            {t('about.futureDesc')}
          </p>
          <div className="mt-[var(--space-8)] flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center gap-[var(--space-3)]">
            <Link
              to="/marketplace"
              className="relative inline-flex min-h-[var(--size-search-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary px-[var(--space-6)] py-[var(--space-3)] type-label text-on-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
            >
              <span>{t('home.browseMarketplaceBtn')}</span>
              <AppIcon name="arrow-up-right" size="sm" />
            </Link>
            <a
              href="#how-it-works"
              className="relative inline-flex min-h-[var(--size-search-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] border border-outline bg-surface px-[var(--space-6)] py-[var(--space-3)] type-label text-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
            >
              <span>{t('about.reviewJourneyBtn')}</span>
              <AppIcon name="arrow-right" size="sm" />
            </a>
          </div>
        </motion.div>

        <motion.ul
          aria-label={t('about.communityListAria')}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  duration: MOTION_DURATION.fast,
                  delay: 0.08,
                  ease: MOTION_EASE.standard,
                }
          }
          className="min-[840px]:col-span-5 grid grid-cols-1 gap-[var(--space-3)] min-[600px]:grid-cols-3 min-[840px]:grid-cols-1 min-w-0"
        >
          {community.map(({ labelKey, descKey, icon, tintClassName }) => (
            <li
              key={labelKey}
              className="flex items-center gap-[var(--space-4)] rounded-[var(--radius-panel)] border border-outline-variant bg-background p-[var(--space-4)] min-[600px]:flex-col min-[600px]:items-start min-[600px]:p-[var(--space-5)] min-[840px]:flex-row min-[840px]:items-center transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${tintClassName}`}
              >
                <AppIcon name={icon} size="lg" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="type-subtitle text-on-surface">{t(labelKey)}</p>
                <p className="mt-[var(--space-1)] type-body text-on-surface-variant">
                  {t(descKey)}
                </p>
              </div>
            </li>
          ))}
        </motion.ul>
      </Container>
    </section>
  );
};
