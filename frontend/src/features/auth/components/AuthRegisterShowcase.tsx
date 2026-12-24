import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Avatar } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyINR } from '@/lib/utils/format';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';
import farmerAvatar from '@/assets/images/hero/indian_farmer.png';
import buyerAvatar from '@/assets/images/hero/young_buyer.png';
import harvestPhoto from '@/assets/images/farmer_product.png';

export interface AuthRegisterShowcaseProps {
  selectedRole: 'buyer' | 'farmer';
}

/**
 * Role-reactive desktop left-column showcase for Registration.
 * Dynamically adapts between Buyer and Farmer Meta Web previews when the user switches roles.
 */
export const AuthRegisterShowcase: React.FC<AuthRegisterShowcaseProps> = ({
  selectedRole,
}) => {
  const { t, locale } = useI18n();
  const shouldReduceMotion = useReducedMotion();
  const isFarmer = selectedRole === 'farmer';

  const motionProps = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -8 },
        transition: { duration: MOTION_DURATION.base, ease: MOTION_EASE.standard },
      };

  return (
    <aside
      aria-label={
        isFarmer
          ? t('authShowcase.regFarmerAria')
          : t('authShowcase.regBuyerAria')
      }
      className="hidden min-[920px]:flex flex-col justify-center gap-7 pr-4 select-none"
    >
      <AnimatePresence mode="wait">
        {isFarmer ? (
          <motion.div key="farmer" {...motionProps} className="space-y-7">
            {/* Farmer Editorial Headline */}
            <div className="space-y-3 max-w-[460px]">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container text-on-primary-container border border-primary/20 type-label-medium">
                <AppIcon name="leaf" size="xs" className="text-brand-text" />
                <span>{t('authShowcase.farmerBadge')}</span>
              </div>

              <h2 className="type-display-small text-on-surface tracking-[-0.025em] m-0">
                {t('authShowcase.farmerHeading1')}{' '}
                <span className="text-brand-text">{t('authShowcase.farmerHeading2')}</span>
              </h2>

              <p className="type-body-large text-on-surface-variant m-0">
                {t('authShowcase.farmerDesc')}
              </p>
            </div>

            {/* Farmer Studio Meta Preview Card */}
            <div className="relative w-full max-w-[450px] pb-10">
              <div className="w-[345px] rounded-[20px] bg-surface border border-outline-variant shadow-e2 overflow-hidden">
                {/* Profile Strip */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant/70">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      src={farmerAvatar}
                      alt={t('authShowcase.farmerAvatarAlt')}
                      size="sm"
                      className="h-9 w-9"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="type-label text-on-surface truncate">
                          {t('authShowcase.farmStudioTitle')}
                        </span>
                        <AppIcon
                          name="verified"
                          size="xs"
                          filled
                          className="text-primary shrink-0"
                        />
                      </div>
                      <p className="type-label-small text-brand-text font-medium m-0">
                        {t('authShowcase.verifiedGrowerAccount')}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container type-label-small font-semibold">
                    {t('authShowcase.zeroBrokerFee')}
                  </span>
                </div>

                {/* Harvest Listing Preview */}
                <div className="p-3.5 space-y-3">
                  <div className="relative rounded-[14px] overflow-hidden bg-surface-container aspect-[16/9] border border-outline-variant/60">
                    <img
                      src={harvestPhoto}
                      alt={t('authShowcase.farmerPhotoAlt')}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-surface/90 backdrop-blur-sm text-on-surface type-label-small font-semibold shadow-e1 flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-primary" />
                      <span>{t('authShowcase.prebookingOpen')}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-[12px] bg-surface-container p-2">
                      <p className="type-subtitle font-semibold text-on-surface tabular-nums m-0">
                        120 {t('units.kg')}
                      </p>
                      <p className="type-label-small text-on-surface-variant m-0">
                        {t('authShowcase.listedLotLabel')}
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-surface-container p-2">
                      <p className="type-subtitle font-semibold text-brand-text tabular-nums m-0">
                        18
                      </p>
                      <p className="type-label-small text-on-surface-variant m-0">
                        {t('authShowcase.preOrdersLabel')}
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-surface-container p-2">
                      <p className="type-subtitle font-semibold text-on-surface tabular-nums m-0">
                        {t('authShowcase.directValue')}
                      </p>
                      <p className="type-label-small text-on-surface-variant m-0">
                        {t('authShowcase.buyerChatLabel')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating WhatsApp-style Buyer Inquiry Pill */}
              <div className="absolute right-0 bottom-0 w-[268px] rounded-[18px] bg-surface border border-outline-variant shadow-e3 p-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="relative shrink-0">
                    <Avatar src={buyerAvatar} alt={t('authShowcase.buyerInquiryAlt')} size="sm" className="h-8 w-8" />
                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-surface" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="type-label-medium font-semibold text-on-surface truncate m-0">
                        {t('authShowcase.newBuyerMsg')}
                      </p>
                      <span className="text-[10px] text-brand-text font-semibold">{t('authShowcase.nowShort')}</span>
                    </div>
                    <p className="type-caption text-on-surface-variant truncate m-0">
                      {t('authShowcase.buyerQuote')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Farmer Perks */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-on-surface-variant type-caption">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="sprout" size="sm" className="text-brand-text" />
                <span>{t('authShowcase.perkMilestones')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="calendar-check" size="sm" className="text-brand-text" />
                <span>{t('authShowcase.perkPrebookings')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="wallet" size="sm" className="text-brand-text" />
                <span>{t('authShowcase.perkPricing')}</span>
              </span>
            </div>
          </motion.div>
        ) : (
          <motion.div key="buyer" {...motionProps} className="space-y-7">
            {/* Buyer Editorial Headline */}
            <div className="space-y-3 max-w-[460px]">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container text-on-primary-container border border-primary/20 type-label-medium">
                <AppIcon name="bag" size="xs" className="text-brand-text" />
                <span>{t('authShowcase.buyerBadge')}</span>
              </div>

              <h2 className="type-display-small text-on-surface tracking-[-0.025em] m-0">
                {t('authShowcase.buyerHeading1')}{' '}
                <span className="text-brand-text">{t('authShowcase.buyerHeading2')}</span>
              </h2>

              <p className="type-body-large text-on-surface-variant m-0">
                {t('authShowcase.buyerDesc')}
              </p>
            </div>

            {/* Buyer WhatsApp + Instagram Preview */}
            <div className="relative w-full max-w-[450px] pb-11">
              <div className="w-[340px] rounded-[20px] bg-surface border border-outline-variant shadow-e2 p-4 space-y-3">
                {/* Chat Header */}
                <div className="flex items-center justify-between pb-3 border-b border-outline-variant/70">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar src={farmerAvatar} alt={t('authShowcase.verifiedFarmAlt')} size="sm" className="h-9 w-9" />
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-surface" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="type-label text-on-surface truncate">
                          {t('authShowcase.greenValleyOrchards')}
                        </span>
                        <AppIcon name="verified" size="xs" filled className="text-primary shrink-0" />
                      </div>
                      <p className="type-label-small text-brand-text font-medium m-0">
                        {t('authShowcase.onlineReplies')}
                      </p>
                    </div>
                  </div>
                  <AppIcon name="shield-check" size="sm" className="text-brand-text shrink-0" />
                </div>

                {/* Product Attachment Snippet inside Chat */}
                <div className="flex items-center gap-3 p-2.5 rounded-[14px] bg-surface-container border border-outline-variant/60">
                  <img
                    src={harvestPhoto}
                    alt={t('authShowcase.organicCrateAlt')}
                    className="h-12 w-12 rounded-[10px] object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="type-label-medium font-semibold text-on-surface truncate m-0">
                      {t('authShowcase.organicCrateTitle')}
                    </p>
                    <p className="type-caption text-brand-text font-medium m-0">
                      {t('authShowcase.organicCrateRate', { price: formatCurrencyINR(38, { locale }) })}
                    </p>
                  </div>
                </div>

                {/* Conversation Bubbles */}
                <div className="space-y-2 pt-0.5">
                  <div className="ml-auto max-w-[84%] rounded-[14px] rounded-tr-[4px] bg-primary-container text-on-primary-container px-3 py-2 type-caption">
                    {t('authShowcase.buyerMsgBubble')}
                  </div>
                  <div className="max-w-[88%] rounded-[14px] rounded-tl-[4px] bg-surface-container px-3 py-2 text-on-surface type-caption">
                    <span>{t('authShowcase.farmerMsgBubble')}</span>
                    <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-on-surface-variant tabular-nums">
                      <span>{t('relativeTime.justNow')}</span>
                      <AppIcon name="check-double" size={12} className="text-brand-text" />
                    </span>
                  </div>
                </div>
              </div>

              {/* Floating Trust Chip */}
              <div className="absolute right-0 bottom-0 rounded-[16px] bg-surface border border-outline-variant shadow-e3 px-4 py-3 flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                  <AppIcon name="check-circle" size="sm" />
                </div>
                <div>
                  <p className="type-label-medium font-semibold text-on-surface m-0">
                    {t('authShowcase.traceableHarvests')}
                  </p>
                  <p className="type-caption text-on-surface-variant m-0">
                    {t('authShowcase.directRatesZeroMiddlemen')}
                  </p>
                </div>
              </div>
            </div>

            {/* Buyer Perks */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-on-surface-variant type-caption">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="shield-check" size="sm" className="text-brand-text" />
                <span>{t('authShowcase.perkLocalFarms')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="chat" size="sm" className="text-brand-text" />
                <span>{t('authShowcase.perkGrowerChat')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="truck" size="sm" className="text-brand-text" />
                <span>{t('authShowcase.perkHarvestTracking')}</span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
};
