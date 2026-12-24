import { Container } from '@/components/ui';
import { FarmketBentoGrid } from '@/components/stageshow';
import { useI18n } from '@/i18n/I18nContext';

export const FeaturesBentoSection = () => {
  const { t } = useI18n();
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
              {t('home.featuresEyebrow')}
            </span>
            <h2
              id="features-heading"
              className="type-headline min-[600px]:type-display text-on-surface m-0 max-w-[22ch]"
            >
              {t('home.featuresHeading')}
            </h2>
          </div>
          <p className="min-[840px]:col-span-5 type-body-large text-on-surface-variant m-0 max-w-[44ch]">
            {t('home.featuresDesc')}
          </p>
        </div>

        {/* StageShow 5-Tile Bento */}
        <FarmketBentoGrid />
      </Container>
    </section>
  );
};
