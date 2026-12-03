import React, { useId, useState } from 'react';
import { toast } from 'sonner';
import { Alert, Badge, Card, Icon, RoleBadge } from '@/components/ui';
import { authService } from '@/features/auth';
import type { User } from '@/types';
import { formatDate, resolveMediaUrl } from '@/lib/utils';
import { cn } from '@/lib/utils/cn';
import { extractApiErrorMessage, validateAvatarFile } from '../schemas/profileSchemas';

export interface ProfileOverviewHeaderProps {
  user: User;
  onUserUpdate: (updatedUser: User) => void;
}

/**
 * Identity summary banner with accessible profile photo upload, email verification status,
 * role badge, and truthful JWT session protection indicator.
 */
export const ProfileOverviewHeader: React.FC<ProfileOverviewHeaderProps> = ({
  user,
  onUserUpdate,
}) => {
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
      toast.success('Profile photo updated.');
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not upload profile photo. Please try again.'
      );
      setUploadError(message);
      toast.error(message);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <Card variant="elevated" className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]">
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-5)]">
        <div className="flex flex-col min-[480px]:flex-row min-[480px]:items-center gap-[var(--space-4)] min-w-0">
          <div className="relative w-20 h-20 shrink-0">
            <div className="w-20 h-20 rounded-full overflow-hidden border border-outline-variant bg-primary-container flex items-center justify-center">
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

            <label
              htmlFor={uploadInputId}
              title="Upload profile photo"
              className={cn(
                'absolute -bottom-1 -right-1 w-9 h-9 rounded-full border border-outline-variant bg-surface text-on-surface shadow-e1 flex items-center justify-center cursor-pointer transition-standard state focus-within:outline-none focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-surface',
                isUploadingAvatar && 'opacity-[var(--state-disabled)] pointer-events-none'
              )}
            >
              {isUploadingAvatar ? (
                <Icon name="progress_activity" size="sm" className="animate-spin text-primary" />
              ) : (
                <Icon name="photo_camera" size="sm" className="text-on-surface" />
              )}
              <input
                id={uploadInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAvatarChange}
                disabled={isUploadingAvatar}
                aria-label="Upload profile photo"
                className="sr-only"
              />
            </label>
          </div>

          <div className="min-w-0 flex flex-col gap-[var(--space-1)]">
            <div className="flex flex-wrap items-center gap-[var(--space-2)] min-w-0">
              <h2 className="type-headline text-on-surface m-0 break-words">{displayName}</h2>
              <RoleBadge role={user.user_type} size="sm" />
              {user.is_verified ? (
                <Badge
                  variant="success"
                  size="sm"
                  icon={<Icon name="verified" size="sm" />}
                >
                  Verified Email
                </Badge>
              ) : (
                <Badge
                  variant="pending"
                  size="sm"
                  icon={<Icon name="warning" size="sm" />}
                >
                  Email Unverified
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-[var(--space-4)] gap-y-[var(--space-1)] type-body text-on-surface-variant">
              <span className="inline-flex items-center gap-[var(--space-1)] min-w-0 break-all">
                <Icon name="mail" size="sm" className="shrink-0" />
                <span>{user.email}</span>
              </span>
              <span className="inline-flex items-center gap-[var(--space-1)]">
                <Icon name="person" size="sm" className="shrink-0" />
                <span>@{user.username}</span>
              </span>
              <span className="inline-flex items-center gap-[var(--space-1)]">
                <Icon name="calendar_month" size="sm" className="shrink-0" />
                <span>Member since {formatDate(user.created_at)}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-[var(--space-2)]">
          <Badge
            variant="info"
            size="md"
            icon={<Icon name="verified_user" size="sm" />}
          >
            Protected by JWT Sessions
          </Badge>
        </div>
      </div>

      {uploadError && (
        <Alert
          variant="danger"
          className="mt-[var(--space-4)]"
          onClose={() => setUploadError(null)}
        >
          {uploadError}
        </Alert>
      )}
    </Card>
  );
};
