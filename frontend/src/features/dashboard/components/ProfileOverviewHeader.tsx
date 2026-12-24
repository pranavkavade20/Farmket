import React, { useId, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AppIcon, Badge, Card, RoleBadge } from '@/components/ui';
import { authService } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import type { FarmerVerificationStatus, User } from '@/types';
import { formatDate, resolveMediaUrl } from '@/lib/utils';
import { cn } from '@/lib/utils/cn';
import { extractApiErrorMessage, validateAvatarFile } from '../schemas/profileSchemas';

export interface ProfileOverviewHeaderProps {
  user: User;
  onUserUpdate: (updatedUser: User) => void;
  farmerVerificationStatus?: FarmerVerificationStatus | null;
}

/**
 * Identity summary banner with accessible profile photo upload, email verification status,
 * role badge, and truthful JWT session protection indicator.
 */
export const ProfileOverviewHeader: React.FC<ProfileOverviewHeaderProps> = ({
  user,
  onUserUpdate,
  farmerVerificationStatus,
}) => {
  const { t } = useI18n();
  const uploadInputId = useId();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const resolvedAvatarUrl = resolveMediaUrl(user.profile_picture);
  const showAvatarImage = Boolean(resolvedAvatarUrl) && failedAvatarUrl !== resolvedAvatarUrl;

  const displayName =
    user.full_name?.trim() ||
    `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() ||
    user.username;

  const initials =
    `${user.first_name?.trim().charAt(0) ?? ''}${user.last_name?.trim().charAt(0) ?? ''}`
      .trim()
      .toUpperCase() ||
    user.username?.charAt(0)?.toUpperCase() ||
    'U';

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value immediately so selecting the same file again still triggers onChange.
    e.target.value = '';
    if (!file) return;

    const validation = validateAvatarFile(file);
    if (!validation.valid) {
      const errorMessage = validation.error ?? 'Invalid image file.';
      setUploadError(errorMessage);
      toast.error(errorMessage);
      return;
    }

    setUploadError(null);
    setIsUploadingAvatar(true);

    try {
      const updatedUser = await authService.updateProfilePicture(file);
      onUserUpdate(updatedUser);
      setFailedAvatarUrl(null);
      toast.success(t('profile.photoUpdatedToast'));
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.photoUploadError'));
      setUploadError(message);
      toast.error(message);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <Card
      variant="outline"
      className="bg-surface-container-lowest overflow-hidden"
    >
      {/* Top Identity Block (Instagram / WhatsApp Web Profile Style) */}
      <div className="p-[var(--space-5)] flex flex-col min-[600px]:flex-row min-[840px]:flex-col items-start min-[600px]:items-center min-[840px]:items-start gap-[var(--space-4)]">
        <div className="flex items-center gap-[var(--space-4)] min-w-0 w-full">
          <label
            htmlFor={uploadInputId}
            title={t('profile.changePhotoTitle')}
            className={cn(
              'group relative w-[76px] h-[76px] shrink-0 rounded-full cursor-pointer select-none focus-within:outline-none focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-surface',
              isUploadingAvatar && 'opacity-[var(--state-disabled)] pointer-events-none'
            )}
          >
            <div className="w-full h-full rounded-full overflow-hidden ring-2 ring-primary/20 ring-offset-2 ring-offset-surface bg-primary-container flex items-center justify-center">
              {showAvatarImage && resolvedAvatarUrl ? (
                <img
                  src={resolvedAvatarUrl}
                  alt={displayName}
                  onError={() => setFailedAvatarUrl(resolvedAvatarUrl)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="type-headline text-on-primary-container select-none">
                  {initials}
                </span>
              )}
            </div>

            {/* WhatsApp-style Hover Scrim */}
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-scrim/60 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex flex-col items-center justify-center gap-0.5"
            >
              <AppIcon name={isUploadingAvatar ? 'loader' : 'camera'} size="sm" />
              <span className="text-[10px] font-medium uppercase tracking-wider">
                {isUploadingAvatar ? t('profile.savingLabel') : t('profile.photoLabel')}
              </span>
            </span>

            {/* Floating Camera Action Pill */}
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-primary text-on-primary ring-2 ring-surface shadow-e1 flex items-center justify-center"
            >
              {isUploadingAvatar ? (
                <AppIcon name="loader" size="xs" />
              ) : (
                <AppIcon name="camera" size="xs" />
              )}
            </span>

            <input
              id={uploadInputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarChange}
              disabled={isUploadingAvatar}
              aria-label={t('profile.uploadPhotoAria')}
              className="sr-only"
            />
          </label>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="type-title font-semibold text-on-surface m-0 truncate">
                {displayName}
              </h2>
                {user.is_verified && (
                  <AppIcon
                    name="verified"
                    size="sm"
                    filled
                    className="text-primary shrink-0"
                    aria-label={t('nav.emailVerified')}
                  />
                )}
              </div>
              <p className="type-body-small text-on-surface-variant m-0 mt-0.5 truncate">
                @{user.username}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <RoleBadge role={user.user_type} size="sm" />
                <Badge
                  variant={user.is_verified ? 'info' : 'pending'}
                  size="sm"
                >
                  {user.is_verified ? t('profile.emailVerifiedBadge') : t('profile.emailUnverifiedBadge')}
                </Badge>
                {user.user_type === 'farmer' && farmerVerificationStatus && (
                  <Badge
                    variant={
                      farmerVerificationStatus === 'verified'
                        ? 'success'
                        : farmerVerificationStatus === 'rejected'
                        ? 'danger'
                        : 'pending'
                    }
                    size="sm"
                  >
                    {farmerVerificationStatus === 'verified'
                      ? 'Farmket Verified'
                      : farmerVerificationStatus === 'rejected'
                      ? 'Verification Rejected'
                      : 'Verification Pending'}
                  </Badge>
                )}
              </div>
          </div>
        </div>
      </div>

      {/* Hairline-Divided Account Meta Rows (Meta Accounts Center Style) */}
      <div className="border-t border-outline-variant divide-y divide-outline-variant bg-surface-container-low/50">
        <div className="px-[var(--space-5)] py-[var(--space-3)] flex items-center gap-[var(--space-3)] min-w-0">
          <AppIcon name="mail" size="sm" className="text-on-surface-variant shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="type-caption text-on-surface-variant">Email</div>
            <div className="type-body-small font-medium text-on-surface truncate">
              {user.email}
            </div>
          </div>
        </div>

        <div className="px-[var(--space-5)] py-[var(--space-3)] flex items-center justify-between gap-[var(--space-3)]">
          <div className="flex items-center gap-[var(--space-3)] min-w-0">
            <AppIcon name="calendar" size="sm" className="text-on-surface-variant shrink-0" />
            <div className="min-w-0">
              <div className="type-caption text-on-surface-variant">Member since</div>
              <div className="type-body-small font-medium text-on-surface">
                {formatDate(user.created_at)}
              </div>
            </div>
          </div>
          <span
            title="Protected by JWT Sessions"
            className="inline-flex items-center gap-1 rounded-full bg-info-container px-2.5 py-1 type-caption font-medium text-on-info-container shrink-0"
          >
            <AppIcon name="shield-check" size="xs" />
            <span>JWT</span>
          </span>
        </div>
      </div>

      {uploadError && (
        <div className="p-[var(--space-4)] border-t border-outline-variant">
          <Alert variant="danger" onClose={() => setUploadError(null)}>
            {uploadError}
          </Alert>
        </div>
      )}
    </Card>
  );
};
