import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AppIcon,
  Container,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

type RoleView = 'buyer' | 'farmer';

interface JourneyStep {
  step: string;
  titleKey: string;
  descKey: string;
  highlightKey: string;
}

const BUYER_STEPS: JourneyStep[] = [
  { step: '01', titleKey: 'home.buyerStep1Title', descKey: 'home.buyerStep1Desc', highlightKey: 'home.buyerStep1Highlight' },
  { step: '02', titleKey: 'home.buyerStep2Title', descKey: 'home.buyerStep2Desc', highlightKey: 'home.buyerStep2Highlight' },
  { step: '03', titleKey: 'home.buyerStep3Title', descKey: 'home.buyerStep3Desc', highlightKey: 'home.buyerStep3Highlight' },
];

const FARMER_STEPS: JourneyStep[] = [
  { step: '01', titleKey: 'home.farmerStep1Title', descKey: 'home.farmerStep1Desc', highlightKey: 'home.farmerStep1Highlight' },
  { step: '02', titleKey: 'home.farmerStep2Title', descKey: 'home.farmerStep2Desc', highlightKey: 'home.farmerStep2Highlight' },
  { step: '03', titleKey: 'home.farmerStep3Title', descKey: 'home.farmerStep3Desc', highlightKey: 'home.farmerStep3Highlight' },
];

const ROLE_BENEFITS: Record<RoleView, string[]> = {
  buyer: ['home.buyerBenefit1', 'home.buyerBenefit2', 'home.buyerBenefit3'],
  farmer: ['home.farmerBenefit1', 'home.farmerBenefit2', 'home.farmerBenefit3'],
};

export const SuccessStoriesSection = () => {
  const { t } = useI18n();
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const [selectedRole, setSelectedRole] = useState<RoleView>('buyer');

  const activeSteps = selectedRole === 'buyer' ? BUYER_STEPS : FARMER_STEPS;
  const activeBenefits = ROLE_BENEFITS[selectedRole];

  const farmerRoute = !user
    ? '/register'
    : user.user_type === 'farmer'
      ? '/dashboard/products/new'
      : user.user_type === 'admin'
        ? '/dashboard/admin/executive'
        : '/dashboard';

  const farmerLabel = !user
    ? t('home.createFarmerAccountBtn')
    : user.user_type === 'farmer'
      ? t('home.addNewProductBtn')
      : t('home.goToDashboardBtn');

  return (
    <section
      id="how-farmket-works"
      aria-labelledby="how-it-works-heading"
      className="w-full bg-surface py-[var(--space-12)] min-[840px]:py-[var(--space-16)] border-b border-outline-variant"
    >
      <Container>
        <Tabs
          value={selectedRole}
          onValueChange={(value) => setSelectedRole(value as RoleView)}
        >
          <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-8)] min-[1200px]:gap-[var(--space-12)] items-start">
            {/* Left Column: Context, Role Toggle, Benefits & Primary Action */}
            <div className="min-[840px]:col-span-5 flex flex-col items-start min-w-0">
              <span className="type-overline text-primary block mb-[var(--space-2)]">
                {t('home.howEyebrow')}
              </span>
              <h2
                id="how-it-works-heading"
                className="type-headline min-[600px]:type-display text-on-surface m-0 max-w-[16ch]"
              >
                {t('home.howHeading')}
              </h2>
              <p className="type-body-large text-on-surface-variant mt-[var(--space-3)] mb-[var(--space-6)] max-w-[42ch]">
                {t('home.howDesc')}
              </p>

              {/* Segmented Role Switcher */}
              <TabsList
                aria-label={t('home.chooseWorkflowAria')}
                className="w-auto min-h-0 border-b-0 inline-flex flex-wrap p-[var(--space-1)] rounded-[var(--radius-button)] bg-surface-container border border-outline-variant mb-[var(--space-6)] overflow-visible"
              >
                <TabsTrigger
                  value="buyer"
                  className="min-h-[var(--size-control-h)] rounded-[var(--radius-button)] type-label text-on-surface-variant hover:text-on-surface data-[state=active]:bg-primary data-[state=active]:text-on-primary"
                >
                  <AppIcon name="store" size="sm" />
                  <span>{t('home.buyerJourneyTab')}</span>
                </TabsTrigger>
                <TabsTrigger
                  value="farmer"
                  className="min-h-[var(--size-control-h)] rounded-[var(--radius-button)] type-label text-on-surface-variant hover:text-on-surface data-[state=active]:bg-primary data-[state=active]:text-on-primary"
                >
                  <AppIcon name="leaf" size="sm" />
                  <span>{t('home.farmerJourneyTab')}</span>
                </TabsTrigger>
              </TabsList>

              {/* Role Benefits List */}
              <ul className="space-y-[var(--space-3)] m-0 p-0 list-none mb-[var(--space-8)] w-full">
                {activeBenefits.map((benefitKey) => (
                  <li
                    key={benefitKey}
                    className="flex items-start gap-[var(--space-2)] type-body text-on-surface-variant min-w-0"
                  >
                    <AppIcon
                      name="check"
                      size="sm"
                      className="text-primary shrink-0 mt-0.5"
                    />
                    <span>{t(benefitKey)}</span>
                  </li>
                ))}
              </ul>

              {selectedRole === 'buyer' ? (
                <Link
                  to="/marketplace"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
                >
                  <span>{t('home.exploreAvailableProduceBtn')}</span>
                  <AppIcon name="arrow-right" size="sm" />
                </Link>
              ) : (
                <Link
                  to={farmerRoute}
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
                >
                  <span>{farmerLabel}</span>
                  <AppIcon name="arrow-right" size="sm" />
                </Link>
              )}
            </div>

            {/* Right Column: Hairline-Ruled 3-Step Editorial Sequence */}
            <div className="min-[840px]:col-span-7 min-w-0">
              <TabsContent value={selectedRole} className="mt-0">
                <div className="border-t border-outline-variant">
                  {activeSteps.map((item, idx) => (
                    <motion.div
                      key={`${selectedRole}-${item.step}`}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              duration: MOTION_DURATION.fast,
                              delay: idx * 0.05,
                              ease: MOTION_EASE.standard,
                            }
                      }
                      className="grid grid-cols-1 min-[600px]:grid-cols-12 gap-[var(--space-3)] min-[600px]:gap-[var(--space-6)] py-[var(--space-6)] border-b border-outline-variant items-start"
                    >
                      <div className="min-[600px]:col-span-2 flex items-center gap-[var(--space-2)]">
                        <span className="font-mono type-label text-primary tabular-nums">
                          {item.step}
                        </span>
                      </div>

                      <div className="min-[600px]:col-span-10 min-w-0">
                        <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-baseline justify-between gap-[var(--space-2)] mb-[var(--space-2)]">
                          <h3 className="type-title text-on-surface m-0">
                            {t(item.titleKey)}
                          </h3>
                          <span className="type-caption font-medium text-on-surface-variant shrink-0">
                            {t(item.highlightKey)}
                          </span>
                        </div>
                        <p className="type-body-large text-on-surface-variant m-0 max-w-[54ch]">
                          {t(item.descKey)}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </TabsContent>
            </div>
          </div>
        </Tabs>
      </Container>
    </section>
  );
};
