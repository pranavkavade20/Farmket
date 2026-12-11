import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Textarea,
} from '@/components/ui';
import { authService } from '@/features/auth';
import { PasswordStrengthMeter } from '@/features/auth/components/PasswordStrengthMeter';
import type { User } from '@/types';
import { formatDate } from '@/lib/utils';
import {
  changePasswordSchema,
  deleteAccountSchema,
  extractApiErrorMessage,
  type ChangePasswordFormValues,
  type DeleteAccountFormValues,
} from '../schemas/profileSchemas';
import { ProfileSectionHeader } from './ProfileSectionHeader';

export interface SecurityCredentialsPanelProps {
  user: User;
}

/**
 * Password update form with strength feedback, JWT token rotation preservation,
 * and accurate account security overview.
 */
export const SecurityCredentialsPanel: React.FC<SecurityCredentialsPanelProps> = ({
  user,
}) => {
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      old_password: '',
      new_password: '',
      confirm_password: '',
    },
  });

  const watchedNewPassword = useWatch({
    control,
    name: 'new_password',
    defaultValue: '',
  });

  const handleChangePassword = async (values: ChangePasswordFormValues) => {
    setSubmitError(null);
    try {
      const response = await authService.changePassword({
        old_password: values.old_password,
        new_password: values.new_password,
        confirm_password: values.confirm_password,
      });

      if (response.access) {
        localStorage.setItem('access_token', response.access);
      }
      if (response.refresh) {
        localStorage.setItem('refresh_token', response.refresh);
      }

      reset({
        old_password: '',
        new_password: '',
        confirm_password: '',
      });
      toast.success(response.detail || 'Password updated successfully.');
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not update password. Verify your current password and try again.'
      );
      setSubmitError(message);
      toast.error(message);
    }
  };

  return (
    <div className="flex flex-col gap-[var(--space-5)]">
      <Card
        variant="outline"
        className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
      >
        <ProfileSectionHeader
          icon="lock"
          title="Change Password"
          description="Use a strong, unique password to keep your Farmket account secure."
        />

        <form
          onSubmit={handleSubmit(handleChangePassword)}
          noValidate
          className="mt-[var(--space-5)] flex flex-col gap-[var(--space-4)] max-w-xl"
        >
          {submitError && (
            <Alert variant="danger" onClose={() => setSubmitError(null)}>
              {submitError}
            </Alert>
          )}

          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your current password"
            leftElement={<AppIcon name="key" size="sm" />}
            error={errors.old_password?.message}
            {...register('old_password')}
          />

          <div className="flex flex-col gap-[var(--space-2)]">
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              leftElement={<AppIcon name="lock" size="sm" />}
              error={errors.new_password?.message}
              {...register('new_password')}
            />
            <PasswordStrengthMeter password={watchedNewPassword} />
          </div>

          <Input
            label="Confirm New Password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            leftElement={<AppIcon name="lock" size="sm" />}
            error={errors.confirm_password?.message}
            {...register('confirm_password')}
          />

          <div className="flex justify-end pt-[var(--space-4)] border-t border-outline-variant">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      <Card
        variant="outline"
        className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
      >
        <ProfileSectionHeader
          icon="shield-check"
          title="Account Protection Overview"
          description="Authentication safeguards currently active on your account."
        />

        <div className="mt-[var(--space-4)] rounded-2xl border border-outline-variant bg-surface-container-low/40 divide-y divide-outline-variant overflow-hidden">
          <div className="p-[var(--space-4)] flex items-center justify-between gap-[var(--space-3)]">
            <div className="flex items-start gap-[var(--space-3)] min-w-0">
              <div
                aria-hidden="true"
                className="w-9 h-9 rounded-full bg-info-container text-on-info-container flex items-center justify-center shrink-0 mt-0.5"
              >
                <AppIcon name="shield-check" size="sm" />
              </div>
              <div className="min-w-0">
                <div className="type-label text-on-surface">Session Authentication</div>
                <p className="type-caption text-on-surface-variant m-0 mt-0.5">
                  Signed JWT access and rotating refresh tokens protect API requests.
                </p>
              </div>
            </div>
            <Badge variant="info" size="sm" className="shrink-0">
              JWT Active
            </Badge>
          </div>

          <div className="p-[var(--space-4)] flex items-center justify-between gap-[var(--space-3)]">
            <div className="flex items-start gap-[var(--space-3)] min-w-0">
              <div
                aria-hidden="true"
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0 mt-0.5"
              >
                <AppIcon name="mail" size="sm" />
              </div>
              <div className="min-w-0">
                <div className="type-label text-on-surface">Recovery Email</div>
                <p className="type-caption text-on-surface-variant m-0 mt-0.5 break-all">
                  {user.email}
                </p>
              </div>
            </div>
            <Badge
              variant={user.is_verified ? 'success' : 'pending'}
              size="sm"
              className="shrink-0"
            >
              {user.is_verified ? 'Verified' : 'Unverified'}
            </Badge>
          </div>
        </div>
      </Card>
    </div>
  );
};

export interface ActiveSessionsPanelProps {
  user: User;
  onLogoutAll: () => Promise<void>;
}

/**
 * Displays active browser session details and safe multi-device sign-out via ConfirmDialog.
 */
export const ActiveSessionsPanel: React.FC<ActiveSessionsPanelProps> = ({
  user,
  onLogoutAll,
}) => {
  const navigate = useNavigate();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isRevokingAll, setIsRevokingAll] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canSelfDelete = user.user_type === 'buyer' || user.user_type === 'farmer';

  const {
    register: registerDelete,
    handleSubmit: handleDeleteSubmit,
    reset: resetDeleteForm,
    formState: { errors: deleteErrors, isSubmitting: isDeleting },
  } = useForm<DeleteAccountFormValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: {
      password: '',
      confirmation: '',
      reason: '',
    },
  });

  const handleConfirmLogoutAll = async () => {
    setIsRevokingAll(true);
    try {
      await onLogoutAll();
      toast.success('Signed out across all active sessions.');
    } catch (err) {
      toast.error(
        extractApiErrorMessage(err, 'Signed out locally, but server session cleanup reported an error.')
      );
    } finally {
      setIsRevokingAll(false);
      setIsConfirmOpen(false);
    }
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setIsDeleteModalOpen(false);
    setDeleteError(null);
    resetDeleteForm({ password: '', confirmation: '', reason: '' });
  };

  const handleDeleteAccount = async (values: DeleteAccountFormValues) => {
    setDeleteError(null);
    try {
      const response = await authService.deleteAccount({
        password: values.password,
        confirmation: values.confirmation,
        reason: values.reason || undefined,
      });
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:logout'));
      setIsDeleteModalOpen(false);
      toast.success(
        response.detail || 'Your account has been permanently deleted.'
      );
      navigate('/login', { replace: true });
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Unable to delete account right now. Please verify your password and active orders.'
      );
      setDeleteError(message);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-[var(--space-5)]">
        <Card
          variant="outline"
          className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
        >
          <ProfileSectionHeader
            icon="smartphone"
            title="Where You're Logged In"
            description="Details of the authenticated web session currently in use."
          />

          <div className="mt-[var(--space-4)] rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
            <div className="flex items-start gap-[var(--space-3)] min-w-0">
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0"
              >
                <AppIcon name="globe" size="sm" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                  <span className="type-label text-on-surface">Web Browser Session</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 type-caption font-medium text-on-success-container">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" />
                    Active now
                  </span>
                </div>
                <p className="type-caption text-on-surface-variant m-0 mt-1 break-all">
                  Signed in as @{user.username} ({user.email}) · Member since{' '}
                  {formatDate(user.created_at)}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card
          variant="outline"
          className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)] border-error/25"
        >
          <ProfileSectionHeader
            icon="logout"
            tone="danger"
            title="Sign Out Everywhere"
            description="Immediately invalidate every active session and refresh token on all browsers and devices."
          />

          <div className="mt-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
            <p className="type-body-small text-on-surface-variant m-0 max-w-2xl">
              Use this option if you notice unfamiliar activity, updated your password after sharing a device, or signed in on a public terminal.
            </p>
            <Button
              type="button"
              variant="danger"
              leftIcon={<AppIcon name="logout" size="sm" />}
              onClick={() => setIsConfirmOpen(true)}
              className="shrink-0 self-start min-[600px]:self-center"
            >
              Revoke All Active Sessions
            </Button>
          </div>
        </Card>

        {canSelfDelete ? (
          <Card
            variant="outline"
            className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)] border-error/40"
          >
            <ProfileSectionHeader
              icon="trash"
              tone="danger"
              title="Delete Account"
              description="Permanently deactivate your Farmket account and anonymize personal details."
            />

            <div className="mt-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
              <p className="type-body-small text-on-surface-variant m-0 max-w-2xl">
                Completed order invoices and financial records remain archived for legal and accounting compliance, while your name, email, phone, address, and listings are permanently deactivated.
              </p>
              <Button
                type="button"
                variant="danger"
                leftIcon={<AppIcon name="trash" size="sm" />}
                onClick={() => {
                  setDeleteError(null);
                  resetDeleteForm({ password: '', confirmation: '', reason: '' });
                  setIsDeleteModalOpen(true);
                }}
                className="shrink-0 self-start min-[600px]:self-center"
              >
                Delete Account
              </Button>
            </div>
          </Card>
        ) : (
          <Card
            variant="outline"
            className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
          >
            <ProfileSectionHeader
              icon="shield-check"
              title="Administrator Account Protection"
              description="Platform administrator accounts cannot be deleted through self-service."
            />
          </Card>
        )}
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => {
          if (!isRevokingAll) setIsConfirmOpen(false);
        }}
        onConfirm={handleConfirmLogoutAll}
        variant="danger"
        title="Revoke all active sessions?"
        description="You will be signed out immediately on this browser and every other device where your Farmket account is logged in."
        confirmLabel="Revoke All Sessions"
        cancelLabel="Cancel"
        isLoading={isRevokingAll}
      />

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        closeOnBackdropClick={!isDeleting}
        title="Delete your Farmket account?"
        description="This permanently deactivates your account, revokes all active devices, and cannot be undone."
        size="sm"
      >
        <form
          onSubmit={handleDeleteSubmit(handleDeleteAccount)}
          noValidate
          className="flex flex-col gap-[var(--space-4)]"
        >
          {deleteError && (
            <Alert variant="danger" onClose={() => setDeleteError(null)}>
              {deleteError}
            </Alert>
          )}

          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            leftElement={<AppIcon name="lock" size="sm" />}
            error={deleteErrors.password?.message}
            {...registerDelete('password')}
          />

          <Input
            label='Type "DELETE" to confirm'
            type="text"
            autoComplete="off"
            placeholder="DELETE"
            error={deleteErrors.confirmation?.message}
            {...registerDelete('confirmation')}
          />

          <Textarea
            label="Reason (Optional)"
            rows={2}
            placeholder="Tell us briefly why you are leaving..."
            error={deleteErrors.reason?.message}
            {...registerDelete('reason')}
          />

          <div className="flex items-center justify-end gap-[var(--space-3)] pt-[var(--space-3)] border-t border-outline-variant">
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseDeleteModal}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isDeleting}
              disabled={isDeleting}
              leftIcon={<AppIcon name="trash" size="sm" />}
            >
              Permanently Delete
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
