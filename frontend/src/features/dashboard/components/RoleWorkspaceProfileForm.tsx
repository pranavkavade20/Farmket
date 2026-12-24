import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Button,
  Card,
  ErrorState,
  Input,
  Skeleton,
  Switch,
  Textarea,
} from '@/components/ui';
import { buyerService, type BuyerProfileData } from '@/features/buyer';
import {
  farmerService,
  type FarmerProfileData,
} from '@/features/farmer/services/farmerService';
import { useI18n } from '@/i18n/I18nContext';
import type { User } from '@/types';
import {
  buyerProfileSchema,
  extractApiErrorMessage,
  farmerProfileSchema,
  type BuyerProfileFormValues,
  type FarmerProfileFormValues,
} from '../schemas/profileSchemas';
import { ProfileSectionHeader } from './ProfileSectionHeader';

export interface RoleWorkspaceProfileFormProps {
  user: User;
}

type RoleLoadState =
  | {
      key: string;
      status: 'loaded';
      farmer: FarmerProfileData | null;
      buyer: BuyerProfileData | null;
    }
  | {
      key: string;
      status: 'error';
      errorMessage: string;
    };

interface FarmerWorkspaceFormProps {
  profile: FarmerProfileData;
  onProfileSaved: (updated: FarmerProfileData) => void;
}

const FarmerWorkspaceForm: React.FC<FarmerWorkspaceFormProps> = ({
  profile,
  onProfileSaved,
}) => {
  const { t } = useI18n();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  const syncedValues = useMemo<FarmerProfileFormValues>(
    () => ({
      farm_name: profile.farm_name ?? '',
      farm_size:
        profile.farm_size === null || profile.farm_size === undefined
          ? '0'
          : String(profile.farm_size),
      location: profile.location ?? '',
      latitude:
        profile.latitude === null || profile.latitude === undefined
          ? ''
          : String(profile.latitude),
      longitude:
        profile.longitude === null || profile.longitude === undefined
          ? ''
          : String(profile.longitude),
      organic_certified: Boolean(profile.organic_certified),
      description: profile.description ?? '',
    }),
    [
      profile.description,
      profile.farm_name,
      profile.farm_size,
      profile.latitude,
      profile.location,
      profile.longitude,
      profile.organic_certified,
    ]
  );

  const {
    register,
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FarmerProfileFormValues>({
    resolver: zodResolver(farmerProfileSchema),
    values: syncedValues,
    resetOptions: {
      keepDirtyValues: true,
    },
  });

  const handleSave = async (values: FarmerProfileFormValues) => {
    setSubmitError(null);
    try {
      const updated = await farmerService.updateFarmerProfile(profile.id, {
        farm_name: values.farm_name,
        farm_size: Number(values.farm_size),
        location: values.location,
        latitude: values.latitude ? Number(values.latitude) : null,
        longitude: values.longitude ? Number(values.longitude) : null,
        organic_certified: values.organic_certified,
        description: values.description,
      });
      onProfileSaved(updated);
      reset({
        farm_name: updated.farm_name ?? values.farm_name,
        farm_size:
          updated.farm_size === null || updated.farm_size === undefined
            ? values.farm_size
            : String(updated.farm_size),
        location: updated.location ?? values.location,
        latitude:
          updated.latitude === null || updated.latitude === undefined
            ? ''
            : String(updated.latitude),
        longitude:
          updated.longitude === null || updated.longitude === undefined
            ? ''
            : String(updated.longitude),
        organic_certified: Boolean(updated.organic_certified),
        description: updated.description ?? values.description,
      });
      toast.success(t('profile.farmUpdatedToast'));
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.farmUpdateError'));
      setSubmitError(message);
      toast.error(message);
    }
  };

  return (
    <Card
      variant="outline"
      className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
    >
      <ProfileSectionHeader
        icon="leaf"
        title={t('profile.farmProfileTitle')}
        description={t('profile.farmProfileDesc')}
      />

      <div className="mt-[var(--space-4)]">
        {profile.verification_status === 'verified' ? (
          <Alert variant="success" title={t('profile.farmerVerifiedTitle')}>
            {t('profile.farmerVerifiedDesc')}
          </Alert>
        ) : profile.verification_status === 'rejected' ? (
          <Alert variant="danger" title={t('profile.farmerRejectedTitle')}>
            {profile.verification_notes || t('profile.farmerRejectedFallback')}
          </Alert>
        ) : (
          <Alert variant="info" title={t('profile.farmerPendingTitle')}>
            {t('profile.farmerPendingDesc')}
          </Alert>
        )}
      </div>

      <form
        onSubmit={handleSubmit(handleSave)}
        noValidate
        className="mt-[var(--space-5)] flex flex-col gap-[var(--space-5)]"
      >
        {submitError && (
          <Alert variant="danger" onClose={() => setSubmitError(null)}>
            {submitError}
          </Alert>
        )}

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex flex-col gap-[var(--space-4)]">
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
            <Input
              label={t('profile.farmNameLabel')}
              placeholder={t('profile.farmNamePlaceholder')}
              leftElement={<AppIcon name="leaf" size="sm" />}
              error={errors.farm_name?.message ? t(errors.farm_name.message, errors.farm_name.message) : undefined}
              {...register('farm_name')}
            />

            <Input
              label={t('profile.farmSizeLabel')}
              type="number"
              step="0.1"
              min="0"
              placeholder="0.0"
              helperText={t('profile.farmSizeHelper')}
              error={errors.farm_size?.message ? t(errors.farm_size.message, errors.farm_size.message) : undefined}
              {...register('farm_size')}
            />
          </div>

          <Input
            label={t('profile.farmLocationLabel')}
            placeholder={t('profile.farmLocationPlaceholder')}
            leftElement={<AppIcon name="map-pin" size="sm" />}
            error={errors.location?.message ? t(errors.location.message, errors.location.message) : undefined}
            {...register('location')}
          />

          <div className="space-y-[var(--space-2)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-caption text-on-surface-variant">
                {t('profile.farmGpsHelper')}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={detectingGps}
                leftIcon={<AppIcon name="map-pin" size="xs" />}
                onClick={() => {
                  if (!navigator.geolocation) {
                    toast.error(t('profile.gpsUnavailableError'));
                    return;
                  }
                  setDetectingGps(true);
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setDetectingGps(false);
                      setValue('latitude', pos.coords.latitude.toFixed(6), { shouldDirty: true, shouldValidate: true });
                      setValue('longitude', pos.coords.longitude.toFixed(6), { shouldDirty: true, shouldValidate: true });
                      toast.success(t('profile.gpsPopulatedSuccess'));
                    },
                    () => {
                      setDetectingGps(false);
                      toast.error(t('profile.gpsReadError'));
                    },
                    { enableHighAccuracy: false, timeout: 10000 }
                  );
                }}
              >
                {t('profile.useCurrentGpsBtn')}
              </Button>
            </div>
            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
              <Input
                label={t('profile.latitudeOptionalLabel')}
                type="number"
                step="0.000001"
                placeholder={t('profile.latitudePlaceholder')}
                error={errors.latitude?.message ? t(errors.latitude.message, errors.latitude.message) : undefined}
                {...register('latitude')}
              />
              <Input
                label={t('profile.longitudeOptionalLabel')}
                type="number"
                step="0.000001"
                placeholder={t('profile.longitudePlaceholder')}
                error={errors.longitude?.message ? t(errors.longitude.message, errors.longitude.message) : undefined}
                {...register('longitude')}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
          <Textarea
            label={t('profile.farmStoryLabel')}
            placeholder={t('profile.farmStoryPlaceholder')}
            rows={4}
            error={errors.description?.message ? t(errors.description.message, errors.description.message) : undefined}
            {...register('description')}
          />
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:px-[var(--space-5)]">
          <Controller
            name="organic_certified"
            control={control}
            render={({ field }) => (
              <Switch
                checked={field.value}
                onChange={field.onChange}
                label={t('profile.organicCertLabel')}
                description={t('profile.organicCertDesc')}
              />
            )}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-4)] border-t border-outline-variant">
          <div className="type-caption text-on-surface-variant">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                <span className="w-2 h-2 rounded-full bg-primary" />
                {t('common.unsavedChanges')}
              </span>
            ) : (
              <span>{t('common.allChangesSaved')}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-[var(--space-2)] ml-auto">
            {isDirty && (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => {
                  setSubmitError(null);
                  reset(syncedValues);
                }}
              >
                {t('common.discard')}
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || !isDirty}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              {t('profile.saveFarmProfileBtn')}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
};

interface BuyerWorkspaceFormProps {
  profile: BuyerProfileData;
  onProfileSaved: (updated: BuyerProfileData) => void;
}

const BuyerWorkspaceForm: React.FC<BuyerWorkspaceFormProps> = ({
  profile,
  onProfileSaved,
}) => {
  const { t } = useI18n();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const syncedValues = useMemo<BuyerProfileFormValues>(
    () => ({
      company_name: profile.company_name ?? '',
      delivery_address: profile.delivery_address ?? '',
      preferences: profile.preferences ?? '',
    }),
    [profile.company_name, profile.delivery_address, profile.preferences]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<BuyerProfileFormValues>({
    resolver: zodResolver(buyerProfileSchema),
    values: syncedValues,
    resetOptions: {
      keepDirtyValues: true,
    },
  });

  const handleSave = async (values: BuyerProfileFormValues) => {
    setSubmitError(null);
    try {
      const updated = await buyerService.updateBuyerProfile(profile.id, values);
      onProfileSaved(updated);
      reset({
        company_name: updated.company_name ?? values.company_name,
        delivery_address: updated.delivery_address ?? values.delivery_address,
        preferences: updated.preferences ?? values.preferences,
      });
      toast.success(t('profile.buyerUpdatedToast'));
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.buyerUpdateError'));
      setSubmitError(message);
      toast.error(message);
    }
  };

  return (
    <Card
      variant="outline"
      className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
    >
      <ProfileSectionHeader
        icon="truck"
        title={t('profile.buyerPrefsTitle')}
        description={t('profile.buyerPrefsDesc')}
      />

      <form
        onSubmit={handleSubmit(handleSave)}
        noValidate
        className="mt-[var(--space-5)] flex flex-col gap-[var(--space-5)]"
      >
        {submitError && (
          <Alert variant="danger" onClose={() => setSubmitError(null)}>
            {submitError}
          </Alert>
        )}

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
          <Input
            label={t('profile.companyOrHouseholdLabel')}
            placeholder={t('profile.companyOrHouseholdPlaceholder')}
            leftElement={<AppIcon name="building" size="sm" />}
            error={errors.company_name?.message ? t(errors.company_name.message, errors.company_name.message) : undefined}
            {...register('company_name')}
          />
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex flex-col gap-[var(--space-4)]">
          <Textarea
            label={t('profile.defaultDeliveryAddressLabel')}
            placeholder={t('profile.defaultDeliveryAddressPlaceholder')}
            rows={3}
            error={errors.delivery_address?.message ? t(errors.delivery_address.message, errors.delivery_address.message) : undefined}
            {...register('delivery_address')}
          />

          <Textarea
            label={t('profile.sourcingPrefsLabel')}
            placeholder={t('profile.sourcingPrefsPlaceholder')}
            helperText={t('profile.sourcingPrefsHelper')}
            rows={3}
            error={errors.preferences?.message ? t(errors.preferences.message, errors.preferences.message) : undefined}
            {...register('preferences')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-4)] border-t border-outline-variant">
          <div className="type-caption text-on-surface-variant">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                <span className="w-2 h-2 rounded-full bg-primary" />
                {t('common.unsavedChanges')}
              </span>
            ) : (
              <span>{t('common.allChangesSaved')}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-[var(--space-2)] ml-auto">
            {isDirty && (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => {
                  setSubmitError(null);
                  reset(syncedValues);
                }}
              >
                {t('common.discard')}
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || !isDirty}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              {t('profile.saveBuyerProfileBtn')}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
};

/**
 * Loads and manages the authenticated user's role-specific Farmer or Buyer workspace profile.
 */
export const RoleWorkspaceProfileForm: React.FC<RoleWorkspaceProfileFormProps> = ({
  user,
}) => {
  const { t } = useI18n();
  const [reloadCount, setReloadCount] = useState(0);
  const [loadState, setLoadState] = useState<RoleLoadState | null>(null);

  const requestKey = `${user.id}:${user.user_type}:${reloadCount}`;
  const isLoading = loadState?.key !== requestKey;

  useEffect(() => {
    let cancelled = false;

    const loadRoleProfile = async () => {
      try {
        if (user.user_type === 'farmer') {
          const farmer = await farmerService.getFarmerProfile(user.id);
          if (!cancelled) {
            setLoadState({
              key: requestKey,
              status: 'loaded',
              farmer,
              buyer: null,
            });
          }
          return;
        }

        if (user.user_type === 'buyer') {
          const buyer = await buyerService.getBuyerProfile(user.id);
          if (!cancelled) {
            if (!buyer) {
              setLoadState({
                key: requestKey,
                status: 'error',
                errorMessage: t('profile.buyerWorkspaceLoadError'),
              });
            } else {
              setLoadState({
                key: requestKey,
                status: 'loaded',
                farmer: null,
                buyer,
              });
            }
          }
          return;
        }

        if (!cancelled) {
          setLoadState({
            key: requestKey,
            status: 'loaded',
            farmer: null,
            buyer: null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            status: 'error',
            errorMessage: extractApiErrorMessage(err, t('profile.roleProfileLoadError')),
          });
        }
      }
    };

    void loadRoleProfile();
    return () => {
      cancelled = true;
    };
  }, [requestKey, t, user.id, user.user_type]);

  if (isLoading) {
    return (
      <Card
        variant="outline"
        className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
      >
        <div className="flex flex-col gap-[var(--space-4)]">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </Card>
    );
  }

  if (loadState.status === 'error') {
    return (
      <ErrorState
        tone="error"
        title={
          user.user_type === 'farmer'
            ? t('profile.farmProfileLoadErrorTitle')
            : t('profile.buyerProfileUnavailableTitle')
        }
        description={loadState.errorMessage}
        onRetry={() => setReloadCount((prev) => prev + 1)}
      />
    );
  }

  if (user.user_type === 'farmer' && loadState.farmer) {
    return (
      <FarmerWorkspaceForm
        profile={loadState.farmer}
        onProfileSaved={(updatedFarmer) =>
          setLoadState({
            key: requestKey,
            status: 'loaded',
            farmer: updatedFarmer,
            buyer: null,
          })
        }
      />
    );
  }

  if (user.user_type === 'buyer' && loadState.buyer) {
    return (
      <BuyerWorkspaceForm
        profile={loadState.buyer}
        onProfileSaved={(updatedBuyer) =>
          setLoadState({
            key: requestKey,
            status: 'loaded',
            farmer: null,
            buyer: updatedBuyer,
          })
        }
      />
    );
  }

  return (
    <Card
      variant="outline"
      className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
    >
      <ProfileSectionHeader
        icon="shield-check"
        title={t('profile.adminWorkspaceTitle')}
        description={t('profile.adminWorkspaceDesc')}
      />
    </Card>
  );
};
