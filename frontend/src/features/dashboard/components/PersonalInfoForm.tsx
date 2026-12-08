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
      <Card variant="elevated" className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]">
        <ProfileSectionHeader
          icon="user"
          title="Personal Information"
          description="Keep your contact identity and primary address accurate across orders and deliveries."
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

          <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)]">
            <div className="min-w-0 flex-1">
              <div className="type-label-medium text-on-surface-variant">
                Account Email Address
              </div>
              <div className="mt-1 flex items-center gap-[var(--space-2)] type-body-large text-on-surface break-all">
                <AppIcon name="mail" size="sm" className="text-on-surface-variant shrink-0" />
                <span>{user.email}</span>
              </div>
              <p className="type-caption text-on-surface-variant m-0 mt-1">
                Used for sign-in, security alerts, and order receipts. Changing your email sends a confirmation link.
              </p>
            </div>
            <Button
              type="button"
              variant="tonal"
              size="sm"
              leftIcon={<AppIcon name="edit" size="sm" />}
              onClick={handleOpenEmailModal}
              className="shrink-0"
            >
              Change Email
            </Button>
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

          <Textarea
            label="Primary Address"
            placeholder="Street, village or locality, city, state, PIN code"
            rows={3}
            error={errors.address?.message}
            {...register('address')}
          />

          <div className="flex flex-wrap items-center justify-end gap-[var(--space-3)] pt-[var(--space-3)] border-t border-outline-variant">
            {isDirty && (
              <Button
                type="button"
                variant="tonal"
                disabled={isSubmitting}
                onClick={() => {
                  setSubmitError(null);
                  reset(syncedValues);
                }}
              >
                Discard Changes
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              Save Personal Details
            </Button>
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
