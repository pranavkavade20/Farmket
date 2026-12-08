import React from 'react';
import { AppIcon, Button, type AppIconName } from '@/components/ui';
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
      title: 'Farming Practices',
      description: profile.organic_certified
        ? 'Certified Organic listing status'
        : 'Direct farm-managed produce listings',
    },
    {
      icon: 'layers',
      toneClass: 'bg-secondary-container text-on-secondary-container',
      title: 'Cultivation Scale',
      description: hasFarmSize
        ? `${formatNumber(parsedFarmSize, 1)} Acres registered`
        : 'Farm acreage not specified',
    },
    {
      icon: 'calendar',
      toneClass: 'bg-warning-container text-warning',
      title: 'Seasonal Availability',
      description: 'Forward crop pre-bookings when harvests are scheduled',
    },
    {
      icon: 'shield-check',
      toneClass: 'bg-success-container text-success',
      title: 'Direct Producer Listings',
      description: 'Order fulfillment coordinated directly with this producer',
    },
  ];

  return (
    <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)]">
      {/* Left 2 Cols: Detailed Farm Narrative */}
      <div className="min-[840px]:col-span-2 space-y-[var(--space-6)]">
        <div className="bg-surface rounded-[var(--radius-lg)] p-[var(--space-6)] min-[600px]:p-[var(--space-8)] border border-outline-variant space-y-[var(--space-5)]">
          <h2 className="type-title text-on-surface m-0">
            About {profile.farm_name}
          </h2>
          <p className="type-body text-on-surface-variant leading-relaxed whitespace-pre-line max-w-[75ch] m-0">
            {profile.description ||
              'Growing seasonal agricultural produce with transparent unit pricing and direct buyer fulfillment.'}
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
            Contact &amp; Direct Inquiries
          </h2>
          <p className="type-caption text-on-surface-variant m-0">
            Buyers and wholesale institutions can reach out directly to coordinate custom lots or pickup timelines.
          </p>

          <div className="space-y-[var(--space-3)] pt-[var(--space-1)] type-body">
            <div className="flex items-center gap-[var(--space-3)] text-on-surface">
              <AppIcon name="map-pin" size="sm" className="text-primary shrink-0" />
              <span className="truncate">
                {profile.location || 'Location not specified'}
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
              Start Direct Chat
            </Button>
          </div>
        </div>

        {/* Producer Storefront Note */}
        <div className="p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-start gap-[var(--space-3)] text-on-surface-variant">
          <AppIcon name="info" size="sm" className="text-primary shrink-0 mt-0.5" />
          <p className="type-caption m-0">
            Direct produce listings published by {profile.farm_name}. Use direct chat above to confirm harvest schedules or bulk requests.
          </p>
        </div>
      </div>
    </div>
  );
};

export default FarmerAboutTab;
