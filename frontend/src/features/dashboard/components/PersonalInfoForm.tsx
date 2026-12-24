import React, { useId, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import { authService } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import type { User } from '@/types';
import {
  changeEmailSchema,
  extractApiErrorMessage,
  GENDER_OPTIONS,
  personalProfileSchema,
  type ChangeEmailFormValues,
  type PersonalProfileFormValues,
} from '../schemas/profileSchemas';
import { ProfileSectionHeader } from './ProfileSectionHeader';

export interface PersonalInfoFormProps {
  user: User;
  onUserUpdate: (updatedUser: User) => void;
}

/**
 * Account holder personal details editor with async user sync and verified email-change modal.
 */
export const PersonalInfoForm: React.FC<PersonalInfoFormProps> = ({
  user,
  onUserUpdate,
}) => {
  const { t } = useI18n();
  const emailFormId = useId();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailSubmitError, setEmailSubmitError] = useState<string | null>(null);

  const syncedValues = useMemo<PersonalProfileFormValues>(
    () => ({
      first_name: user.first_name ?? '',
      last_name: user.last_name ?? '',
      phone_number: user.phone_number ?? '',
      address: user.address ?? '',
      gender: user.gender ?? '',
    }),
    [user.address, user.first_name, user.gender, user.last_name, user.phone_number]
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PersonalProfileFormValues>({
    resolver: zodResolver(personalProfileSchema),
    values: syncedValues,
    resetOptions: {
      keepDirtyValues: true,
    },
  });

  const {
    register: registerEmail,
    handleSubmit: handleEmailSubmit,
    reset: resetEmailForm,
    formState: { errors: emailErrors, isSubmitting: isSubmittingEmail },
  } = useForm<ChangeEmailFormValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: {
      new_email: '',
      password: '',
    },
  });

  const handleSavePersonalInfo = async (values: PersonalProfileFormValues) => {
    setSubmitError(null);
    try {
      const updatedUser = await authService.updateProfile(values);
      onUserUpdate(updatedUser);
      reset({
        first_name: updatedUser.first_name ?? values.first_name,
        last_name: updatedUser.last_name ?? values.last_name,
        phone_number: updatedUser.phone_number ?? values.phone_number,
        address: updatedUser.address ?? values.address,
        gender: updatedUser.gender ?? values.gender,
      });
      toast.success(t('profile.personalUpdatedToast'));
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.personalUpdateError'));
      setSubmitError(message);
      toast.error(message);
    }
  };

  const handleOpenEmailModal = () => {
    setEmailSubmitError(null);
    resetEmailForm({ new_email: '', password: '' });
    setIsEmailModalOpen(true);
  };

  const handleCloseEmailModal = () => {
    if (isSubmittingEmail) return;
    setIsEmailModalOpen(false);
    setEmailSubmitError(null);
    resetEmailForm({ new_email: '', password: '' });
  };

  const handleRequestEmailChange = async (values: ChangeEmailFormValues) => {
    setEmailSubmitError(null);
    try {
      const response = await authService.requestEmailChange({
        new_email: values.new_email,
        password: values.password,
      });
      toast.success(response.detail || t('profile.changeEmailSuccess'));
      setIsEmailModalOpen(false);
      resetEmailForm({ new_email: '', password: '' });
    } catch (err) {
      const message = extractApiErrorMessage(err, t('profile.changeEmailError'));
      setEmailSubmitError(message);
    }
  };

  return (
    <>
      <Card
        variant="outline"
        className="bg-surface-container-lowest p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
      >
        <ProfileSectionHeader
          icon="user"
          title={t('profile.tabEditProfile')}
          description={t('profile.editProfileDesc')}
        />

        <form
          onSubmit={handleSubmit(handleSavePersonalInfo)}
          noValidate
          className="mt-[var(--space-5)] flex flex-col gap-[var(--space-5)]"
        >
          {submitError && (
            <Alert variant="danger" onClose={() => setSubmitError(null)}>
              {submitError}
            </Alert>
          )}

          {/* Group 1: Name & Contact */}
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex flex-col gap-[var(--space-4)]">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label-medium font-semibold text-on-surface">
                {t('profile.identityContact')}
              </span>
              <span className="type-caption text-on-surface-variant">
                {t('profile.visibleOnOrders')}
              </span>
            </div>

            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
              <Input
                label={t('auth.firstNameLabel')}
                autoComplete="given-name"
                leftElement={<AppIcon name="user" size="sm" />}
                error={errors.first_name?.message ? t(errors.first_name.message, errors.first_name.message) : undefined}
                {...register('first_name')}
              />
              <Input
                label={t('auth.lastNameLabel')}
                autoComplete="family-name"
                leftElement={<AppIcon name="user" size="sm" />}
                error={errors.last_name?.message ? t(errors.last_name.message, errors.last_name.message) : undefined}
                {...register('last_name')}
              />
            </div>

            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
              <Input
                label={t('auth.phoneLabel')}
                type="tel"
                autoComplete="tel"
                placeholder={t('auth.phonePlaceholder')}
                leftElement={<AppIcon name="phone" size="sm" />}
                error={errors.phone_number?.message ? t(errors.phone_number.message, errors.phone_number.message) : undefined}
                {...register('phone_number')}
              />

              <Controller
                name="gender"
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('gender.label')}
                    options={GENDER_OPTIONS.map((opt) => ({
                      value: opt.value,
                      label:
                        opt.value === ''
                          ? t('gender.preferNotToSay')
                          : opt.value === 'male'
                          ? t('gender.male')
                          : opt.value === 'female'
                          ? t('gender.female')
                          : t('gender.others'),
                    }))}
                    value={field.value}
                    onChange={(e) =>
                      field.onChange(e.target.value as PersonalProfileFormValues['gender'])
                    }
                    onBlur={field.onBlur}
                    name={field.name}
                    error={errors.gender?.message ? t(errors.gender.message, errors.gender.message) : undefined}
                  />
                )}
              />
            </div>
          </div>

          {/* Group 2: Meta-style Interactive Email Settings Row */}
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:px-[var(--space-5)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)]">
            <div className="flex items-start gap-[var(--space-3)] min-w-0 flex-1">
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0 mt-0.5"
              >
                <AppIcon name="mail" size="sm" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="type-label text-on-surface">{t('profile.emailAddressLabel')}</span>
                  <span
                    className={
                      user.is_verified
                        ? 'inline-flex items-center gap-1 rounded-full bg-success-container px-2 py-0.5 type-caption font-medium text-on-success-container'
                        : 'inline-flex items-center gap-1 rounded-full bg-warning-container px-2 py-0.5 type-caption font-medium text-on-warning-container'
                    }
                  >
                    <span
                      className={
                        user.is_verified
                          ? 'w-1.5 h-1.5 rounded-full bg-success'
                          : 'w-1.5 h-1.5 rounded-full bg-warning'
                      }
                    />
                    {user.is_verified ? t('profile.verifiedLabel') : t('profile.unverifiedLabel')}
                  </span>
                </div>
                <div className="mt-0.5 type-body font-medium text-on-surface break-all">
                  {user.email}
                </div>
                <p className="type-caption text-on-surface-variant m-0 mt-1">
                  {t('profile.emailUsageHint')}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="tonal"
              size="sm"
              rightIcon={<AppIcon name="chevron-right" size="sm" />}
              onClick={handleOpenEmailModal}
              className="shrink-0 self-start min-[600px]:self-center"
            >
              {t('profile.changeBtn')}
            </Button>
          </div>

          {/* Group 3: Primary Address */}
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
            <Textarea
              label={t('profile.primaryAddressLabel')}
              placeholder={t('profile.primaryAddressPlaceholder')}
              rows={3}
              error={errors.address?.message ? t(errors.address.message, errors.address.message) : undefined}
              {...register('address')}
            />
          </div>

          {/* Action Bar */}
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
                {t('common.saveChanges')}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <Modal
        isOpen={isEmailModalOpen}
        onClose={handleCloseEmailModal}
        title={t('profile.changeEmailModalTitle')}
        description={t('profile.changeEmailModalDesc')}
        size="sm"
        closeOnBackdropClick={!isSubmittingEmail}
        footer={
          <>
            <Button
              type="button"
              variant="tonal"
              disabled={isSubmittingEmail}
              onClick={handleCloseEmailModal}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form={emailFormId}
              variant="primary"
              isLoading={isSubmittingEmail}
              disabled={isSubmittingEmail}
            >
              {t('profile.sendVerificationLinkBtn')}
            </Button>
          </>
        }
      >
        <form
          id={emailFormId}
          onSubmit={handleEmailSubmit(handleRequestEmailChange)}
          noValidate
          className="flex flex-col gap-[var(--space-4)]"
        >
          {emailSubmitError && (
            <Alert variant="danger" onClose={() => setEmailSubmitError(null)}>
              {emailSubmitError}
            </Alert>
          )}

          <Input
            label={t('profile.newEmailLabel')}
            type="email"
            autoComplete="email"
            placeholder={t('profile.newEmailPlaceholder')}
            leftElement={<AppIcon name="mail" size="sm" />}
            error={emailErrors.new_email?.message ? t(emailErrors.new_email.message, emailErrors.new_email.message) : undefined}
            {...registerEmail('new_email')}
          />

          <Input
            label={t('profile.currentPasswordLabel')}
            type="password"
            autoComplete="current-password"
            placeholder={t('profile.confirmCurrentPasswordPlaceholder')}
            leftElement={<AppIcon name="lock" size="sm" />}
            error={emailErrors.password?.message ? t(emailErrors.password.message, emailErrors.password.message) : undefined}
            {...registerEmail('password')}
          />
        </form>
      </Modal>
    </>
  );
};
