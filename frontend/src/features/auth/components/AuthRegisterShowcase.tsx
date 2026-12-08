import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Avatar } from '@/components/ui';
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
          ? 'Farmer studio and direct selling preview'
          : 'Buyer marketplace and direct grower chat preview'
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
                <span>For Farmers &amp; Growers</span>
              </div>

              <h2 className="type-display-small text-on-surface tracking-[-0.025em] m-0">
                Share your harvest,{' '}
                <span className="text-brand-text">sell directly to buyers.</span>
              </h2>

              <p className="type-body-large text-on-surface-variant m-0">
                Publish live crop stories, accept harvest pre-bookings, and set your own farm-gate prices with zero middlemen.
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
                      alt="Farmer profile preview"
                      size="sm"
                      className="h-9 w-9"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="type-label text-on-surface truncate">
                          Your Farm Studio
                        </span>
                        <AppIcon
                          name="verified"
                          size="xs"
                          filled
                          className="text-primary shrink-0"
                        />
                      </div>
                      <p className="type-label-small text-brand-text font-medium m-0">
                        Verified Grower Account
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container type-label-small font-semibold">
                    0% Broker Fee
                  </span>
                </div>

                {/* Harvest Listing Preview */}
                <div className="p-3.5 space-y-3">
                  <div className="relative rounded-[14px] overflow-hidden bg-surface-container aspect-[16/9] border border-outline-variant/60">
                    <img
                      src={harvestPhoto}
                      alt="Fresh produce harvest preview"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-surface/90 backdrop-blur-sm text-on-surface type-label-small font-semibold shadow-e1 flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-primary" />
                      <span>Pre-Booking Open</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-[12px] bg-surface-container p-2">
                      <p className="type-subtitle font-semibold text-on-surface tabular-nums m-0">
                        120 kg
                      </p>
                      <p className="type-label-small text-on-surface-variant m-0">
                        Listed Lot
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-surface-container p-2">
                      <p className="type-subtitle font-semibold text-brand-text tabular-nums m-0">
                        18
                      </p>
                      <p className="type-label-small text-on-surface-variant m-0">
                        Pre-Orders
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-surface-container p-2">
                      <p className="type-subtitle font-semibold text-on-surface tabular-nums m-0">
                        Direct
                      </p>
                      <p className="type-label-small text-on-surface-variant m-0">
                        Buyer Chat
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating WhatsApp-style Buyer Inquiry Pill */}
              <div className="absolute right-0 bottom-0 w-[268px] rounded-[18px] bg-surface border border-outline-variant shadow-e3 p-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="relative shrink-0">
                    <Avatar src={buyerAvatar} alt="Buyer inquiry" size="sm" className="h-8 w-8" />
                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-surface" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="type-label-medium font-semibold text-on-surface truncate m-0">
                        New buyer message
                      </p>
                      <span className="text-[10px] text-brand-text font-semibold">Now</span>
                    </div>
                    <p className="type-caption text-on-surface-variant truncate m-0">
                      &ldquo;Reserved 15 kg for Friday pickup!&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Farmer Perks */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-on-surface-variant type-caption">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="sprout" size="sm" className="text-brand-text" />
                <span>Crop milestone stories</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="calendar-check" size="sm" className="text-brand-text" />
                <span>Harvest pre-bookings</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="wallet" size="sm" className="text-brand-text" />
                <span>Grower-set pricing</span>
              </span>
            </div>
          </motion.div>
        ) : (
          <motion.div key="buyer" {...motionProps} className="space-y-7">
            {/* Buyer Editorial Headline */}
            <div className="space-y-3 max-w-[460px]">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container text-on-primary-container border border-primary/20 type-label-medium">
                <AppIcon name="bag" size="xs" className="text-brand-text" />
                <span>For Buyers &amp; Households</span>
              </div>

              <h2 className="type-display-small text-on-surface tracking-[-0.025em] m-0">
                Source fresh produce,{' '}
                <span className="text-brand-text">straight from the farm.</span>
              </h2>

              <p className="type-body-large text-on-surface-variant m-0">
                Discover verified local growers, follow real crop journeys, and order at transparent farm-gate rates.
              </p>
            </div>

            {/* Buyer WhatsApp + Instagram Preview */}
            <div className="relative w-full max-w-[450px] pb-11">
              <div className="w-[340px] rounded-[20px] bg-surface border border-outline-variant shadow-e2 p-4 space-y-3">
                {/* Chat Header */}
                <div className="flex items-center justify-between pb-3 border-b border-outline-variant/70">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar src={farmerAvatar} alt="Verified farm" size="sm" className="h-9 w-9" />
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-surface" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="type-label text-on-surface truncate">
                          Green Valley Orchards
                        </span>
                        <AppIcon name="verified" size="xs" filled className="text-primary shrink-0" />
                      </div>
                      <p className="type-label-small text-brand-text font-medium m-0">
                        Online • Replies in ~5m
                      </p>
                    </div>
                  </div>
                  <AppIcon name="shield-check" size="sm" className="text-brand-text shrink-0" />
                </div>

                {/* Product Attachment Snippet inside Chat */}
                <div className="flex items-center gap-3 p-2.5 rounded-[14px] bg-surface-container border border-outline-variant/60">
                  <img
                    src={harvestPhoto}
                    alt="Fresh organic produce"
                    className="h-12 w-12 rounded-[10px] object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="type-label-medium font-semibold text-on-surface truncate m-0">
                      Organic Harvest Crate
                    </p>
                    <p className="type-caption text-brand-text font-medium m-0">
                      ₹38/kg • Harvested today
                    </p>
                  </div>
                </div>

                {/* Conversation Bubbles */}
                <div className="space-y-2 pt-0.5">
                  <div className="ml-auto max-w-[84%] rounded-[14px] rounded-tr-[4px] bg-primary-container text-on-primary-container px-3 py-2 type-caption">
                    Hi! Can I reserve a 15 kg crate for tomorrow?
                  </div>
                  <div className="max-w-[88%] rounded-[14px] rounded-tl-[4px] bg-surface-container px-3 py-2 text-on-surface type-caption">
                    <span>Done! Fresh lot reserved directly for you.</span>
                    <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-on-surface-variant tabular-nums">
                      <span>Just now</span>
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
                    100% Traceable Harvests
                  </p>
                  <p className="type-caption text-on-surface-variant m-0">
                    Direct farm rates • Zero middlemen
                  </p>
                </div>
              </div>
            </div>

            {/* Buyer Perks */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-on-surface-variant type-caption">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="shield-check" size="sm" className="text-brand-text" />
                <span>Verified local farms</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="chat" size="sm" className="text-brand-text" />
                <span>Direct grower chat</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="truck" size="sm" className="text-brand-text" />
                <span>Fresh harvest tracking</span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
};
