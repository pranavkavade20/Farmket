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
      toast.success('Personal information updated.');
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not update personal details. Please review your entries and try again.'
      );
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
      toast.success(
        response.detail || 'Verification link sent to your new email address.'
      );
      setIsEmailModalOpen(false);
      resetEmailForm({ new_email: '', password: '' });
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not request email change. Verify your current password and try again.'
      );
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
          title="Edit Profile"
          description="Keep your personal identity, phone contact, and primary address up to date."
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
                Identity &amp; Contact
              </span>
              <span className="type-caption text-on-surface-variant">
                Visible on orders &amp; receipts
              </span>
            </div>

            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
              <Input
                label="First Name"
                autoComplete="given-name"
                leftElement={<AppIcon name="user" size="sm" />}
                error={errors.first_name?.message}
                {...register('first_name')}
              />
              <Input
                label="Last Name"
                autoComplete="family-name"
                leftElement={<AppIcon name="user" size="sm" />}
                error={errors.last_name?.message}
                {...register('last_name')}
              />
            </div>

            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)]">
              <Input
                label="Phone Number"
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                leftElement={<AppIcon name="phone" size="sm" />}
                error={errors.phone_number?.message}
                {...register('phone_number')}
              />

              <Controller
                name="gender"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Gender"
                    options={[...GENDER_OPTIONS]}
                    value={field.value}
                    onChange={(e) =>
                      field.onChange(e.target.value as PersonalProfileFormValues['gender'])
                    }
                    onBlur={field.onBlur}
                    name={field.name}
                    error={errors.gender?.message}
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
                  <span className="type-label text-on-surface">Email Address</span>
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
                    {user.is_verified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
                <div className="mt-0.5 type-body font-medium text-on-surface break-all">
                  {user.email}
                </div>
                <p className="type-caption text-on-surface-variant m-0 mt-1">
                  Used for sign-in, security alerts, and receipts. Switching sends a confirmation link.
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
              Change
            </Button>
          </div>

          {/* Group 3: Primary Address */}
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low/40 p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
            <Textarea
              label="Primary Address"
              placeholder="Street, village or locality, city, state, PIN code"
              rows={3}
              error={errors.address?.message}
              {...register('address')}
            />
          </div>

          {/* Action Bar */}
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
                Save Changes
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <Modal
        isOpen={isEmailModalOpen}
        onClose={handleCloseEmailModal}
        title="Change Account Email"
        description="Enter your new email address and confirm with your current password. We will email a verification link before switching your address."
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
              Cancel
            </Button>
            <Button
              type="submit"
              form={emailFormId}
              variant="primary"
              isLoading={isSubmittingEmail}
              disabled={isSubmittingEmail}
            >
              Send Verification Link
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
            label="New Email Address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            leftElement={<AppIcon name="mail" size="sm" />}
            error={emailErrors.new_email?.message}
            {...registerEmail('new_email')}
          />

          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            placeholder="Confirm your current password"
            leftElement={<AppIcon name="lock" size="sm" />}
            error={emailErrors.password?.message}
            {...registerEmail('password')}
          />
        </form>
      </Modal>
    </>
  );
};
