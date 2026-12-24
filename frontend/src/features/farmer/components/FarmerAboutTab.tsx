import React from 'react';
import { AppIcon, Button, type AppIconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import type { FarmerProfileData } from '../services/farmerService';
import { formatNumber, parseNumericValue } from '@/lib/utils/format';

export interface FarmerAboutTabProps {
  profile: FarmerProfileData;
  onMessageFarmer: () => void;
}

export const FarmerAboutTab: React.FC<FarmerAboutTabProps> = ({
  profile,
  onMessageFarmer,
}) => {
  const { t } = useI18n();
  const parsedFarmSize = parseNumericValue(profile.farm_size);
  const hasFarmSize = parsedFarmSize > 0;

  const highlightItems: {
    icon: AppIconName;
    toneClass: string;
    title: string;
    description: string;
  }[] = [
    {
      icon: 'leaf',
      toneClass: 'bg-primary-container text-on-primary-container',
      title: t('farmerProfile.practiceTitle'),
      description: profile.organic_certified
        ? t('farmerProfile.practiceOrganic')
        : t('farmerProfile.practiceDirect'),
    },
    {
      icon: 'layers',
      toneClass: 'bg-secondary-container text-on-secondary-container',
      title: t('farmerProfile.scaleTitle'),
      description: hasFarmSize
        ? t('farmerProfile.scaleRegistered', { size: formatNumber(parsedFarmSize, 1) })
        : t('farmerProfile.scaleNotSpecified'),
    },
    {
      icon: 'calendar',
      toneClass: 'bg-warning-container text-warning',
      title: t('farmerProfile.seasonalTitle'),
      description: t('farmerProfile.seasonalDesc'),
    },
    {
      icon: 'shield-check',
      toneClass: 'bg-success-container text-success',
      title: t('farmerProfile.directProducerTitle'),
      description: t('farmerProfile.directProducerDesc'),
    },
  ];

  return (
    <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)]">
      {/* Left 2 Cols: Detailed Farm Narrative */}
      <div className="min-[840px]:col-span-2 space-y-[var(--space-6)]">
        <div className="bg-surface rounded-[var(--radius-lg)] p-[var(--space-6)] min-[600px]:p-[var(--space-8)] border border-outline-variant space-y-[var(--space-5)]">
          <h2 className="type-title text-on-surface m-0">
            {t('farmerProfile.aboutHeading', { name: profile.farm_name })}
          </h2>
          <p className="type-body text-on-surface-variant leading-relaxed whitespace-pre-line max-w-[75ch] m-0">
            {profile.description || t('farmerProfile.defaultStory')}
          </p>

          {/* 4 Cultivation Highlight Cards */}
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)] pt-[var(--space-5)] border-t border-outline-variant">
            {highlightItems.map((item) => (
              <div
                key={item.title}
                className="p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-start gap-[var(--space-3)]"
              >
                <div
                  className={`h-9 w-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 ${item.toneClass}`}
                  aria-hidden="true"
                >
                  <AppIcon name={item.icon} size="sm" />
                </div>
                <div className="min-w-0">
                  <h3 className="type-label text-on-surface m-0">{item.title}</h3>
                  <p className="type-caption text-on-surface-variant mt-0.5 m-0">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right 1 Col: Contact & Location */}
      <div className="space-y-[var(--space-6)]">
        <div className="bg-surface rounded-[var(--radius-lg)] p-[var(--space-6)] border border-outline-variant space-y-[var(--space-4)]">
          <h2 className="type-subtitle text-on-surface m-0">
            {t('farmerProfile.contactTitle')}
          </h2>
          <p className="type-caption text-on-surface-variant m-0">
            {t('farmerProfile.contactDesc')}
          </p>

          <div className="space-y-[var(--space-3)] pt-[var(--space-1)] type-body">
            <div className="flex items-center gap-[var(--space-3)] text-on-surface">
              <AppIcon name="map-pin" size="sm" className="text-primary shrink-0" />
              <span className="truncate">
                {profile.location || t('farmerProfile.locationNotSpecified')}
              </span>
            </div>
            {profile.user.phone_number && (
              <div className="flex items-center gap-[var(--space-3)] text-on-surface tabular-nums">
                <AppIcon
                  name="phone"
                  size="sm"
                  className="text-on-surface-variant shrink-0"
                />
                <span>{profile.user.phone_number}</span>
              </div>
            )}
            {profile.user.email && (
              <div className="flex items-center gap-[var(--space-3)] text-on-surface">
                <AppIcon
                  name="mail"
                  size="sm"
                  className="text-on-surface-variant shrink-0"
                />
                <span className="truncate">{profile.user.email}</span>
              </div>
            )}
          </div>

          <div className="pt-[var(--space-4)] border-t border-outline-variant">
            <Button
              type="button"
              variant="primary"
              size="sm"
              fullWidth
              onClick={onMessageFarmer}
              leftIcon={<AppIcon name="chat" size="sm" />}
            >
              {t('farmerProfile.startDirectChat')}
            </Button>
          </div>
        </div>

        {/* Producer Storefront Note */}
        <div className="p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-start gap-[var(--space-3)] text-on-surface-variant">
          <AppIcon name="info" size="sm" className="text-primary shrink-0 mt-0.5" />
          <p className="type-caption m-0">
            {t('farmerProfile.storefrontNote', { name: profile.farm_name })}
          </p>
        </div>
      </div>
    </div>
  );
};

export default FarmerAboutTab;
