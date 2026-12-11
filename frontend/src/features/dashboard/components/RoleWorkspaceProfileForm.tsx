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
      toast.success('Farm profile updated.');
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not update farm details. Please try again.'
      );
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
        title="Farm &amp; Grower Profile"
        description="Showcase your farm location, acreage, and self-declared organic practices to buyers on Farmket."
      />

      <div className="mt-[var(--space-4)]">
        {profile.verification_status === 'verified' ? (
          <Alert variant="success" title="Verified Farmket Producer">
            Your farm profile has been verified by Farmket administrators. Buyers see your
            Verified Producer badge across storefronts and posts.
          </Alert>
        ) : profile.verification_status === 'rejected' ? (
          <Alert variant="danger" title="Farmket Producer Verification Rejected">
            {profile.verification_notes ||
              'Your farmer verification requires updates before approval.'}
          </Alert>
        ) : (
          <Alert variant="info" title="Farmket Producer Verification Pending">
            Your farm profile is awaiting administrator review. Email verification does not grant
            a producer verification badge.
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
              label="Farm Name"
              placeholder="e.g., Sahyadri Organic Farms"
              leftElement={<AppIcon name="leaf" size="sm" />}
              error={errors.farm_name?.message}
              {...register('farm_name')}
            />

            <Input
              label="Farm Size (Acres)"
              type="number"
              step="0.1"
              min="0"
              placeholder="0.0"
              helperText="Total cultivated or harvestable land in acres."
              error={errors.farm_size?.message}
              {...register('farm_size')}
            />
          </div>

          <Input
            label="Farm Location"
            placeholder="District, region, or town"
            leftElement={<AppIcon name="map-pin" size="sm" />}
            error={errors.location?.message}
            {...register('location')}
          />

          <div className="space-y-[var(--space-2)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-caption text-on-surface-variant">
                Optional GPS coordinates for buyer distance discovery (never shown publicly as exact coords)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={detectingGps}
                leftIcon={<AppIcon name="map-pin" size="xs" />}
                onClick={() => {
                  if (!navigator.geolocation) {
                    toast.error('Browser geolocation is unavailable. Enter latitude & longitude manually.');
                    return;
                  }
                  setDetectingGps(true);
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setDetectingGps(false);
                      setValue('latitude', pos.coords.latitude.toFixed(6), { shouldDirty: true, shouldValidate: true });
                      setValue('longitude', pos.coords.longitude.toFixed(6), { shouldDirty: true, shouldValidate: true });
                      toast.success('Farm coordinates populated.');
                    },
                    () => {
                      setDetectingGps(false);
                      toast.error('Could not read GPS position. Enter coordinates manually if needed.');
                    },
                    { enableHighAccuracy: false, timeout: 10000 }
                  );
                }}
              >
                Use Current GPS
              </Button>
            </div>
            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
              <Input
                label="Latitude (Optional)"
                type="number"
                step="0.000001"
                placeholder="e.g., 19.997500"
                error={errors.latitude?.message}
                {...register('latitude')}
              />
              <Input
                label="Longitude (Optional)"
                type="number"
                step="0.000001"
                placeholder="e.g., 73.789800"
                error={errors.longitude?.message}
                {...register('longitude')}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
          <Textarea
            label="Farm Story & Crop Specialties"
            placeholder="Describe your growing practices, seasonal crops, and harvest quality."
            rows={4}
            error={errors.description?.message}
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
                label="Organic Certification (Self-Declared Claim)"
                description="Self-declared organic farming claim displayed for buyers filtering organic produce (distinct from Farmket Admin verification)."
              />
            )}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-4)] border-t border-outline-variant">
          <div className="type-caption text-on-surface-variant">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                <span className="w-2 h-2 rounded-full bg-primary" />
                You have unsaved changes
              </span>
            ) : (
              <span>All changes saved</span>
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
                Discard
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || !isDirty}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              Save Farm Profile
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
      toast.success('Buyer profile updated.');
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not update buyer preferences. Please try again.'
      );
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
        title="Buyer &amp; Delivery Preferences"
        description="Configure your default delivery destination, business name, and produce sourcing preferences."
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
            label="Company or Household Name"
            placeholder="Optional for personal buyers"
            leftElement={<AppIcon name="building" size="sm" />}
            error={errors.company_name?.message}
            {...register('company_name')}
          />
        </div>

        <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex flex-col gap-[var(--space-4)]">
          <Textarea
            label="Default Delivery Address"
            placeholder="Receiving dock, apartment, landmarks, and contact instructions"
            rows={3}
            error={errors.delivery_address?.message}
            {...register('delivery_address')}
          />

          <Textarea
            label="Sourcing & Produce Preferences"
            placeholder="Preferred organic crops, ripeness windows, or recurring volume notes"
            helperText="Helps farmers understand your quality and scheduling preferences."
            rows={3}
            error={errors.preferences?.message}
            {...register('preferences')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-4)] border-t border-outline-variant">
          <div className="type-caption text-on-surface-variant">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                <span className="w-2 h-2 rounded-full bg-primary" />
                You have unsaved changes
              </span>
            ) : (
              <span>All changes saved</span>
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
                Discard
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || !isDirty}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              Save Buyer Profile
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
                errorMessage:
                  'We could not retrieve your buyer workspace record. Please try again.',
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
            errorMessage: extractApiErrorMessage(
              err,
              'Could not load role profile details. Please try again.'
            ),
          });
        }
      }
    };

    void loadRoleProfile();
    return () => {
      cancelled = true;
    };
  }, [requestKey, user.id, user.user_type]);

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
            ? 'Could not load farm profile'
            : 'Buyer profile unavailable'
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
        title="Administrator Workspace"
        description="Administrative permissions and moderation scopes are managed centrally."
      />
    </Card>
  );
};
