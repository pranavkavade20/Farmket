import { motion, useReducedMotion } from 'framer-motion';
import { DashboardMock } from './ui-mocks/DashboardMock';
import { AppIcon, Container } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

export const AboutHero = () => {
  const { t } = useI18n();
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="relative w-full overflow-hidden border-b border-outline-variant bg-background py-[var(--space-12)] min-[600px]:py-[var(--space-16)]">
      <Container className="flex flex-col items-center justify-center text-center">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard }
          }
          className="max-w-4xl min-w-0"
        >
          <div className="mb-[var(--space-5)] inline-flex min-h-[var(--size-chip-h)] items-center gap-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container px-[var(--space-3)] type-label text-on-secondary-container">
            <AppIcon name="leaf" size="sm" className="text-primary shrink-0" />
            <span>{t('about.heroBadge')}</span>
          </div>

          <h1 className="mb-[var(--space-5)] text-4xl min-[600px]:text-5xl min-[840px]:text-6xl font-normal leading-[1.1] tracking-tight text-on-surface">
            {t('about.heroTitleLine1')}
            <br className="hidden min-[600px]:block" />{' '}
            <span className="font-medium text-primary">
              {t('about.heroTitleLine2')}
            </span>
          </h1>

          <p className="mx-auto max-w-2xl type-body-large text-on-surface-variant">
            {t('about.heroDesc')}
          </p>

          <div className="mt-[var(--space-8)] flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center justify-center gap-[var(--space-3)] w-full min-[600px]:w-auto">
            <a
              href="#how-it-works"
              className="relative inline-flex min-h-[var(--size-search-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary px-[var(--space-6)] py-[var(--space-3)] type-label text-on-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
            >
              <span>{t('about.seeHowItWorksBtn')}</span>
              <AppIcon name="chevron-down" size="sm" />
            </a>
            <a
              href="#farmer-experience"
              className="relative inline-flex min-h-[var(--size-search-h)] items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] border border-outline bg-surface px-[var(--space-6)] py-[var(--space-3)] type-label text-primary transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
            >
              <span>{t('about.explorePlatformBtn')}</span>
              <AppIcon name="arrow-right" size="sm" />
            </a>
          </div>
        </motion.div>

        {/* Product Showcase Frame */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  duration: MOTION_DURATION.slow,
                  delay: 0.08,
                  ease: MOTION_EASE.standard,
                }
          }
          className="mt-[var(--space-10)] min-[600px]:mt-[var(--space-12)] flex w-full max-w-4xl min-w-0 justify-center"
        >
          <div className="flex w-full min-w-0 justify-center rounded-[var(--radius-panel)] border border-outline-variant bg-surface-container p-[var(--space-2)] min-[600px]:p-[var(--space-3)]">
            <DashboardMock />
          </div>
        </motion.div>
      </Container>
    </section>
  );
};
