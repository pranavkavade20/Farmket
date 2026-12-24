import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppIcon, Badge, Button } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import type { FarmerProfileData } from '../services/farmerService';
import { formatNumber, parseNumericValue } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';

export interface FarmerProfileHeaderProps {
  profile: FarmerProfileData;
  isOwner: boolean;
  canSaveFarm?: boolean;
  isSavedFarm?: boolean;
  savingFarm?: boolean;
  receiveUpdates?: boolean;
  togglingUpdates?: boolean;
  onToggleSaveFarm?: () => void;
  onToggleUpdates?: () => void;
  onShare: () => void;
  onMessageFarmer: () => void;
}

export const FarmerProfileHeader: React.FC<FarmerProfileHeaderProps> = ({
  profile,
  isOwner,
  canSaveFarm = false,
  isSavedFarm = false,
  savingFarm = false,
  receiveUpdates = true,
  togglingUpdates = false,
  onToggleSaveFarm,
  onToggleUpdates,
  onShare,
  onMessageFarmer,
}) => {
  const { t } = useI18n();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const avatarUrl = resolveMediaUrl(profile.user.profile_picture);
  const showAvatarImage = Boolean(avatarUrl && failedAvatarUrl !== avatarUrl);

  const initials = profile.user.full_name
    ? profile.user.full_name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'FP';

  const parsedRating = parseNumericValue(profile.rating);
  const hasRating = parsedRating > 0;
  const parsedFarmSize = parseNumericValue(profile.farm_size);
  const hasFarmSize = parsedFarmSize > 0;
  const parsedSales = parseNumericValue(profile.total_sales);
  const memberSinceYear = profile.user.created_at
    ? new Date(profile.user.created_at).getFullYear()
    : null;

  return (
    <div className="bg-surface rounded-[var(--radius-lg)] p-[var(--space-6)] min-[600px]:p-[var(--space-8)] shadow-e1 border border-outline-variant mb-[var(--space-8)] flex flex-col min-[840px]:flex-row gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)] items-start min-[840px]:items-center">
      {/* Avatar with Verified Shield */}
      <div className="relative shrink-0">
        {showAvatarImage && avatarUrl ? (
          <img
            src={avatarUrl}
            alt={profile.farm_name}
            onError={() => setFailedAvatarUrl(avatarUrl)}
            className="w-24 h-24 min-[600px]:w-32 min-[600px]:h-32 rounded-[var(--radius-lg)] border-4 border-surface shadow-e1 object-cover bg-surface-container"
          />
        ) : (
          <div className="w-24 h-24 min-[600px]:w-32 min-[600px]:h-32 rounded-[var(--radius-lg)] border-4 border-surface shadow-e1 bg-primary-container text-on-primary-container flex items-center justify-center type-display select-none">
            {initials}
          </div>
        )}
        {Boolean(profile.is_farmer_verified || profile.user.is_farmer_verified) && (
          <div
            className="absolute -bottom-2 -right-2 bg-primary text-on-primary p-1.5 rounded-[var(--radius-card)] shadow-e1 border-2 border-surface flex items-center justify-center"
            title={t('farmerProfile.verifiedProducer')}
            aria-label={t('farmerProfile.verifiedProducer')}
          >
            <AppIcon name="shield-check" size="sm" />
          </div>
        )}
      </div>

      {/* Identity & Main Info */}
      <div className="w-full min-[840px]:w-auto flex-1 min-w-0">
        <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-center justify-between gap-[var(--space-4)] mb-[var(--space-3)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[var(--space-2)] mb-[var(--space-1)]">
              <h1 className="type-headline min-[600px]:type-display text-on-surface m-0 break-words">
                {profile.farm_name || t('farmerProfile.seoTitleDefault')}
              </h1>
              {profile.organic_certified && (
                <Badge
                  variant="success"
                  size="sm"
                  autoIcon={false}
                  icon={<AppIcon name="leaf" size="xs" />}
                >
                  {t('saved.organicSelfDeclared')}
                </Badge>
              )}
            </div>
            <p className="type-body text-on-surface-variant flex items-center gap-1.5 flex-wrap m-0">
              <span>{t('farmerProfile.operatedBy')}</span>
              <span className="text-on-surface font-medium">
                {profile.user.full_name || profile.user.username}
              </span>
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-[var(--space-2)] shrink-0">
            {isOwner ? (
              <>
                <Link
                  to="/dashboard/products"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label whitespace-nowrap state focus-ring touch-target"
                >
                  <AppIcon name="layers" size="sm" />
                  <span>{t('farmerProfile.manageProduce')}</span>
                </Link>
                <Link
                  to="/dashboard/analytics"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label whitespace-nowrap state focus-ring touch-target"
                >
                  <AppIcon name="trending-up" size="sm" />
                  <span>{t('farmerProfile.salesAnalytics')}</span>
                </Link>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onShare}
                  aria-label={t('farmerProfile.shareLinkAria')}
                  leftIcon={<AppIcon name="share" size="sm" />}
                >
                  <span className="hidden min-[600px]:inline">{t('farmerProfile.share')}</span>
                </Button>
                {canSaveFarm && onToggleSaveFarm && (
                  <Button
                    type="button"
                    variant={isSavedFarm ? 'tonal' : 'outline'}
                    size="sm"
                    isLoading={savingFarm}
                    onClick={onToggleSaveFarm}
                    aria-pressed={isSavedFarm}
                    leftIcon={
                      <AppIcon
                        name="bookmark"
                        filled={isSavedFarm}
                        size="sm"
                        className={isSavedFarm ? 'text-primary' : undefined}
                      />
                    }
                  >
                    {isSavedFarm ? t('farmerProfile.savedFarmBtn') : t('farmerProfile.saveFarmBtn')}
                  </Button>
                )}
                {canSaveFarm && isSavedFarm && onToggleUpdates && (
                  <Button
                    type="button"
                    variant={receiveUpdates ? 'tonal' : 'outline'}
                    size="sm"
                    isLoading={togglingUpdates}
                    onClick={onToggleUpdates}
                    aria-pressed={receiveUpdates}
                  >
                    {receiveUpdates ? t('farmerProfile.alertsOn') : t('farmerProfile.alertsMuted')}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={onMessageFarmer}
                  leftIcon={<AppIcon name="chat" size="sm" />}
                >
                  {t('product.messageFarmer')}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Metadata Pills Strip */}
        <div className="flex flex-wrap items-center gap-[var(--space-2)] type-caption font-medium">
          {profile.location && (
            <div className="inline-flex items-center gap-1.5 bg-surface-container px-[var(--space-3)] py-[var(--space-1)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface">
              <AppIcon name="map-pin" size="sm" className="text-primary" />
              <span>{profile.location}</span>
            </div>
          )}
          {hasRating && (
            <div className="inline-flex items-center gap-1.5 bg-warning-container text-on-warning-container px-[var(--space-3)] py-[var(--space-1)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-warning/20 tabular-nums">
              <AppIcon name="star" filled size="sm" className="text-warning" />
              <span>{t('farmerProfile.storefrontRating', { rating: parsedRating.toFixed(1) })}</span>
            </div>
          )}
          {hasFarmSize && (
            <div className="inline-flex items-center gap-1.5 bg-surface-container px-[var(--space-3)] py-[var(--space-1)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface-variant tabular-nums">
              <AppIcon name="leaf" size="sm" />
              <span>{t('farmerProfile.acresCultivated', { size: formatNumber(parsedFarmSize, 1) })}</span>
            </div>
          )}
          {parsedSales > 0 && (
            <div className="inline-flex items-center gap-1.5 bg-surface-container px-[var(--space-3)] py-[var(--space-1)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface-variant tabular-nums">
              <AppIcon name="bag" size="sm" />
              <span>{t('farmerProfile.ordersFulfilled', { count: formatNumber(parsedSales, 0) })}</span>
            </div>
          )}
          {memberSinceYear && (
            <div className="inline-flex items-center gap-1.5 bg-surface-container px-[var(--space-3)] py-[var(--space-1)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface-variant tabular-nums">
              <AppIcon name="verified" size="sm" filled />
              <span>{t('farmerProfile.memberSince', { year: memberSinceYear })}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FarmerProfileHeader;
