import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Avatar } from '@/components/ui';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';
import farmerAvatar from '@/assets/images/hero/indian_farmer.png';
import buyerAvatar from '@/assets/images/hero/young_buyer.png';
import harvestPhoto from '@/assets/images/farmer_product.png';

/**
 * Desktop left-column Meta Web showcase for Sign In:
 * Pairs an Instagram-style verified farm harvest story card with an overlapping
 * WhatsApp-style direct grower-to-buyer chat card using Farmket's existing palette.
 */
export const AuthSocialShowcase: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <aside
      aria-label="Farmket community and direct trade preview"
      className="hidden min-[920px]:flex flex-col justify-center gap-7 pr-4 select-none"
    >
      {/* Editorial Headline */}
      <div className="space-y-3 max-w-[460px]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container text-on-primary-container border border-primary/20 type-label-medium">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
          <span>Direct Farm Social &amp; Commerce</span>
        </div>

        <h2 className="type-display-small text-on-surface tracking-[-0.025em] m-0">
          Fresh harvests,{' '}
          <span className="text-brand-text">direct conversations.</span>
        </h2>

        <p className="type-body-large text-on-surface-variant m-0">
          Follow real-time crop updates from verified local growers and message farms directly—no middlemen.
        </p>
      </div>

      {/* Layered Instagram + WhatsApp Web Preview Stage */}
      <div className="relative w-full max-w-[460px] pb-12">
        {/* Background Instagram-style Harvest Post Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION_DURATION.slow, ease: MOTION_EASE.decelerate }}
          className="w-[335px] rounded-[20px] bg-surface border border-outline-variant shadow-e2 overflow-hidden"
        >
          {/* Post Header */}
          <div className="flex items-center justify-between px-3.5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-[2px] rounded-full bg-gradient-to-tr from-brand-deep via-primary to-brand-lime shrink-0">
                <div className="p-[2px] rounded-full bg-surface">
                  <Avatar
                    src={farmerAvatar}
                    alt="Ramesh Patel"
                    size="sm"
                    className="h-8 w-8"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="type-label text-on-surface truncate">
                    Ramesh Patel
                  </span>
                  <AppIcon
                    name="verified"
                    size="xs"
                    filled
                    className="text-primary shrink-0"
                    label="Verified farmer"
                  />
                </div>
                <p className="type-label-small text-on-surface-variant truncate m-0">
                  Nashik Farms • Just now
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container type-label-small font-semibold">
              Harvest Ready
            </span>
          </div>

          {/* Post Media */}
          <div className="relative mx-3 rounded-[14px] overflow-hidden bg-surface-container aspect-[16/10] border border-outline-variant/60">
            <img
              src={harvestPhoto}
              alt="Fresh farm harvest crates ready for direct order"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-inverse-surface/85 backdrop-blur-sm text-inverse-on-surface type-label-small flex items-center gap-1.5">
              <AppIcon name="leaf" size="xs" className="text-primary" />
              <span>Grade-A Organic • ₹38/kg</span>
            </div>
          </div>

          {/* Instagram-style Action Bar & Caption */}
          <div className="px-3.5 pt-2.5 pb-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-on-surface">
              <div className="flex items-center gap-3">
                <AppIcon
                  name="heart"
                  size="md"
                  filled
                  className="text-brand-coral"
                />
                <AppIcon name="comment" size="md" className="text-on-surface-variant" />
                <AppIcon name="send" size="md" className="text-on-surface-variant" />
              </div>
              <AppIcon
                name="bookmark"
                size="md"
                filled
                className="text-brand-text"
              />
            </div>

            <p className="type-caption text-on-surface m-0">
              <span className="font-semibold">148 likes</span>{' '}
              <span className="text-on-surface-variant">
                • Morning lot packed &amp; ready for local dispatch.
              </span>
            </p>
          </div>
        </motion.div>

        {/* Overlapping WhatsApp-style Direct Chat Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: MOTION_DURATION.slow,
            delay: shouldReduceMotion ? 0 : 0.12,
            ease: MOTION_EASE.decelerate,
          }}
          className="absolute right-0 bottom-0 w-[272px] rounded-[18px] bg-surface border border-outline-variant shadow-e3 p-3.5"
        >
          {/* Mini Chat Header */}
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-outline-variant/70">
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative shrink-0">
                <Avatar
                  src={buyerAvatar}
                  alt="Ananya Verma"
                  size="sm"
                  className="h-7 w-7"
                />
                <span
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-surface"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <p className="type-label-medium font-semibold text-on-surface truncate m-0">
                  Ananya Verma
                </p>
                <p className="text-[11px] leading-tight text-brand-text font-medium m-0">
                  Active now
                </p>
              </div>
            </div>
            <AppIcon name="chat" size="sm" className="text-brand-text shrink-0" />
          </div>

          {/* Chat Bubbles */}
          <div className="space-y-2">
            <div className="max-w-[88%] rounded-[14px] rounded-tl-[4px] bg-surface-container px-3 py-2 text-on-surface type-caption">
              Are 25 kg fresh crates available for pickup today?
            </div>

            <div className="ml-auto max-w-[90%] rounded-[14px] rounded-tr-[4px] bg-primary-container text-on-primary-container px-3 py-2 type-caption">
              <span>Yes! Packed &amp; reserved at farm rate.</span>
              <span className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-80 tabular-nums">
                <span>14:42</span>
                <AppIcon name="check-double" size={12} className="text-brand-text" />
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Subtle Trust Highlights Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-on-surface-variant type-caption">
        <span className="inline-flex items-center gap-1.5">
          <AppIcon name="shield-check" size="sm" className="text-brand-text" />
          <span>Verified growers</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <AppIcon name="chat" size="sm" className="text-brand-text" />
          <span>Direct farm chat</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <AppIcon name="leaf" size="sm" className="text-brand-text" />
          <span>Zero middlemen</span>
        </span>
      </div>
    </aside>
  );
};
