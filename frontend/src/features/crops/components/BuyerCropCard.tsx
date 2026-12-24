import React, { useState } from 'react';
import type { CropGrowth } from '@/types/crops';
import { CropLifecycleStepper } from './CropLifecycleStepper';
import { useAppDispatch } from '@/app/hooks';
import { openReservationModal } from '../cropsSlice';
import { useFollowCropMutation, useUnfollowCropMutation } from '../cropsApi';
import { useAuth } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Button, Badge, QualityBadge, IconButton } from '@/components/ui';
import { extractApiErrorMessage, formatCurrencyINR, resolveMediaUrl } from '@/lib/utils';
import { CropStageBadge } from './CropStageBadge';

interface BuyerCropCardProps {
  crop: CropGrowth;
}

export const BuyerCropCard: React.FC<BuyerCropCardProps> = ({ crop }) => {
  const { t, plural, locale } = useI18n();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [followCrop, { isLoading: isFollowing }] = useFollowCropMutation();
  const [unfollowCrop, { isLoading: isUnfollowing }] = useUnfollowCropMutation();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const handleReserve = () => {
    dispatch(openReservationModal(crop.id));
  };

  const handleToggleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const cropLabel = crop.product_details?.name || t('crops.farmCropDefault');
    try {
      if (crop.is_followed) {
        await unfollowCrop(crop.id).unwrap();
        toast.success(t('reservations.buyerCropUnfollowedToast', { name: cropLabel }));
      } else {
        await followCrop(crop.id).unwrap();
        toast.success(t('reservations.buyerCropFollowedToast', { name: cropLabel }));
      }
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('product.followError')));
    }
  };

  // Calculate days remaining
  const daysRemaining = Math.ceil(
    (new Date(crop.expected_harvest_date).getTime() - new Date().getTime()) / (1000 * 3600 * 24)
  );

  const rawImageUrl = crop.product_details?.images?.[0]?.image;
  const resolvedImageUrl = rawImageUrl ? resolveMediaUrl(rawImageUrl) : null;
  const showImage = Boolean(resolvedImageUrl && failedSrc !== resolvedImageUrl);
  const isAvailable = Number(crop.available_quantity) > 0;
  const unit = getUnitLabel(t, crop.product_details?.unit || 'unit');

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
      className="group relative flex flex-col h-full rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden hover:border-primary/40 hover:shadow-e1 transition-colors"
    >
      {/* Top: Image Hero */}
      <div className="relative h-44 w-full overflow-hidden bg-surface-container border-b border-outline-variant shrink-0">
        {showImage && resolvedImageUrl ? (
          <img
            src={resolvedImageUrl}
            alt={crop.product_details?.name || t('crops.farmCropDefault')}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            loading="lazy"
            onError={() => setFailedSrc(resolvedImageUrl)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-surface-container-low text-on-surface-variant p-4 text-center">
            <AppIcon name="leaf" size="lg" className="text-on-surface-variant mb-1" />
            <span className="type-caption font-medium text-on-surface-variant">
              {t('reservations.buyerCropPhotoUnavailable')}
            </span>
          </div>
        )}

        {/* Floating Badges */}
        <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between gap-1.5 flex-wrap pointer-events-none">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant={daysRemaining <= 3 ? 'pending' : 'in-progress'} size="sm">
              {daysRemaining > 0
                ? plural('product.harvestInDays', daysRemaining)
                : t('product.harvestReadyBadge')}
            </Badge>
            <CropStageBadge stage={crop.stage} size="sm" />
          </div>

          {crop.organic && <QualityBadge size="sm" />}
        </div>
      </div>

      {/* Middle: Content */}
      <div className="flex-1 flex flex-col p-4 min-[600px]:p-5 bg-surface justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="type-caption font-medium text-on-surface-variant truncate">
              {crop.farmer_name || t('marketplace.localFarm')}
            </p>
            {crop.product_details?.category && (
              <span className="type-caption font-medium px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant border border-outline-variant shrink-0">
                {crop.product_details.category}
              </span>
            )}
          </div>

          <h3 className="type-subtitle text-on-surface group-hover:text-primary transition-colors line-clamp-1">
            {crop.product_details?.name || t('reservations.buyerCropSeasonalDefault')}
          </h3>

          <p className="type-caption text-on-surface-variant mt-1 line-clamp-2 leading-relaxed">
            {crop.product_details?.description || crop.notes || t('reservations.buyerCropDescDefault')}
          </p>

          <div className="mt-3">
            <CropLifecycleStepper currentStage={crop.stage} variant="segmented" />
          </div>
        </div>

        {/* Metrics Grid */}
        <div>
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant mb-3">
            <div>
              <p className="type-overline text-on-surface-variant mb-0.5">
                {t('reservations.buyerCropAvailable')}
              </p>
              <p className="type-label text-on-surface truncate tabular-nums">
                {crop.available_quantity}{' '}
                <span className="type-caption font-medium text-on-surface-variant">{unit}</span>
              </p>
            </div>
            <div className="border-l border-outline-variant pl-2.5">
              <p className="type-overline text-on-surface-variant mb-0.5">
                {t('reservations.buyerCropTargetPrice')}
              </p>
              <p className="type-label text-primary truncate tabular-nums">
                {crop.product_details?.price
                  ? formatCurrencyINR(crop.product_details.price, { maximumFractionDigits: 2, locale })
                  : t('reservations.buyerCropMarketRate')}{' '}
                <span className="type-caption font-medium text-on-surface-variant">/{unit}</span>
              </p>
            </div>
          </div>

          {/* Actions Footer */}
          <div className="flex items-center gap-2">
            <IconButton
              variant={crop.is_followed ? 'tonal' : 'outlined'}
              icon="bell"
              selected={crop.is_followed}
              onClick={handleToggleFollow}
              disabled={isFollowing || isUnfollowing}
              title={crop.is_followed ? t('reservations.buyerCropUnfollowTitle') : t('reservations.buyerCropFollowTitle')}
              label={crop.is_followed ? t('reservations.buyerCropUnfollow') : t('reservations.buyerCropFollow')}
            />

            {user?.user_type === 'farmer' || user?.user_type === 'admin' ? null : (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleReserve}
                disabled={!isAvailable}
                leftIcon={<AppIcon name="cart" size="sm" />}
                className="flex-1"
              >
                {isAvailable ? t('reservations.buyerCropPrebookBtn') : t('reservations.buyerCropFullyReserved')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default BuyerCropCard;
