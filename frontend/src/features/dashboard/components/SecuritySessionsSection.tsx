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
import { useI18n } from '@/i18n/I18nContext';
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
  const { t } = useI18n();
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
      toast.success(response.detail || t('profile.passwordUpdatedToast'));
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.passwordUpdateError'));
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
          title={t('profile.changePasswordTitle')}
          description={t('profile.changePasswordDesc')}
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
            label={t('profile.currentPasswordLabel')}
            type="password"
            autoComplete="current-password"
            placeholder={t('profile.currentPasswordPlaceholder')}
            leftElement={<AppIcon name="key" size="sm" />}
            error={errors.old_password?.message ? t(errors.old_password.message, errors.old_password.message) : undefined}
            {...register('old_password')}
          />

          <div className="flex flex-col gap-[var(--space-2)]">
            <Input
              label={t('auth.newPasswordLabel')}
              type="password"
              autoComplete="new-password"
              placeholder={t('auth.newPasswordPlaceholder')}
              leftElement={<AppIcon name="lock" size="sm" />}
              error={errors.new_password?.message ? t(errors.new_password.message, errors.new_password.message) : undefined}
              {...register('new_password')}
            />
            <PasswordStrengthMeter password={watchedNewPassword} />
          </div>

          <Input
            label={t('auth.confirmNewPasswordLabel')}
            type="password"
            autoComplete="new-password"
            placeholder={t('auth.reenterNewPasswordPlaceholder')}
            leftElement={<AppIcon name="lock" size="sm" />}
            error={errors.confirm_password?.message ? t(errors.confirm_password.message, errors.confirm_password.message) : undefined}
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
              {t('auth.resetUpdateBtn')}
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
          title={t('profile.accountProtectionTitle')}
          description={t('profile.accountProtectionDesc')}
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
                <div className="type-label text-on-surface">{t('profile.sessionAuthTitle')}</div>
                <p className="type-caption text-on-surface-variant m-0 mt-0.5">
                  {t('profile.sessionAuthDesc')}
                </p>
              </div>
            </div>
            <Badge variant="info" size="sm" className="shrink-0">
              {t('profile.jwtActive')}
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
                <div className="type-label text-on-surface">{t('profile.recoveryEmailTitle')}</div>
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
              {user.is_verified ? t('profile.verifiedLabel') : t('profile.unverifiedLabel')}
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
  const { t, locale } = useI18n();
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
      toast.success(t('profile.revokedAllToast'));
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('profile.revokedAllError')));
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
      toast.success(response.detail || t('profile.accountDeletedToast'));
      navigate('/login', { replace: true });
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.deleteAccountFallbackError'));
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
            title={t('profile.loggedInTitle')}
            description={t('profile.loggedInDesc')}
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
                  <span className="type-label text-on-surface">{t('profile.webBrowserSession')}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 type-caption font-medium text-on-success-container">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" />
                    {t('common.activeNow')}
                  </span>
                </div>
                <p className="type-caption text-on-surface-variant m-0 mt-1 break-all">
                  {t('profile.signedInAsMeta', {
                    username: user.username,
                    email: user.email,
                    date: formatDate(user.created_at, undefined, locale),
                  })}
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
            title={t('profile.signOutEverywhereTitle')}
            description={t('profile.signOutEverywhereDesc')}
          />

          <div className="mt-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
            <p className="type-body-small text-on-surface-variant m-0 max-w-2xl">
              {t('profile.signOutEverywhereBody')}
            </p>
            <Button
              type="button"
              variant="danger"
              leftIcon={<AppIcon name="logout" size="sm" />}
              onClick={() => setIsConfirmOpen(true)}
              className="shrink-0 self-start min-[600px]:self-center"
            >
              {t('profile.revokeAllBtn')}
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
              title={t('profile.deleteAccountTitle')}
              description={t('profile.deleteAccountDesc')}
            />

            <div className="mt-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
              <p className="type-body-small text-on-surface-variant m-0 max-w-2xl">
                {t('profile.deleteAccountComplianceBody')}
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
                {t('profile.deleteAccountTitle')}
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
              title={t('profile.adminProtectionTitle')}
              description={t('profile.adminProtectionDesc')}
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
        title={t('profile.revokeConfirmTitle')}
        description={t('profile.revokeConfirmDesc')}
        confirmLabel={t('profile.revokeConfirmLabel')}
        cancelLabel={t('common.cancel')}
        isLoading={isRevokingAll}
      />

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        closeOnBackdropClick={!isDeleting}
        title={t('profile.deleteModalWebTitle')}
        description={t('profile.deleteModalWebDesc')}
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
            label={t('profile.currentPasswordLabel')}
            type="password"
            autoComplete="current-password"
            placeholder={t('profile.enterPasswordPlaceholder')}
            leftElement={<AppIcon name="lock" size="sm" />}
            error={deleteErrors.password?.message ? t(deleteErrors.password.message, deleteErrors.password.message) : undefined}
            {...registerDelete('password')}
          />

          <Input
            label={t('profile.typeDeleteLabel')}
            type="text"
            autoComplete="off"
            placeholder={t('common.deleteKeyword')}
            error={deleteErrors.confirmation?.message ? t(deleteErrors.confirmation.message, deleteErrors.confirmation.message) : undefined}
            {...registerDelete('confirmation')}
          />

          <Textarea
            label={t('profile.reasonOptionalLabel')}
            rows={2}
            placeholder={t('profile.reasonWebPlaceholder')}
            error={deleteErrors.reason?.message ? t(deleteErrors.reason.message, deleteErrors.reason.message) : undefined}
            {...registerDelete('reason')}
          />

          <div className="flex items-center justify-end gap-[var(--space-3)] pt-[var(--space-3)] border-t border-outline-variant">
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseDeleteModal}
              disabled={isDeleting}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isDeleting}
              disabled={isDeleting}
              leftIcon={<AppIcon name="trash" size="sm" />}
            >
              {t('profile.permanentlyDeleteBtn')}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
