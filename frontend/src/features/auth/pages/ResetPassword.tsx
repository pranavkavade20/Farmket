import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { authService } from '@/features/auth/api/authService';
import { getFadeUpMotion } from '@/styles/motion';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import axios from 'axios';
import {
  AuthCard,
  AuthCompanionCard,
  AuthTrustFooter,
} from '../components/AuthCard';
import { AuthCardHeader } from '../components/AuthCardHeader';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '../schemas/authSchemas';

const ResetPassword = () => {
  useSEO({
    title: 'Reset Password | Farmket',
    description: 'Set a new secure password for your Farmket account.',
  });

  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const navigate = useNavigate();
  const [success, setSuccess] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: urlToken,
      new_password: '',
      confirm_password: '',
    },
  });

  const watchedNewPassword = useWatch({
    control,
    name: 'new_password',
    defaultValue: '',
  });

  const onSubmit = async (data: ResetPasswordFormValues) => {
    setFormError(null);
    try {
      await authService.confirmPasswordReset({
        token: data.token.trim(),
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      });
      setSuccess(true);
      toast.success('Password successfully reset! You can now sign in.');
    } catch (err: unknown) {
      let message = 'Something went wrong. Please try again.';
      if (axios.isAxiosError(err)) {
        const resData = err.response?.data as
          | { detail?: string; new_password?: string[] }
          | undefined;
        if (resData?.detail) {
          message = resData.detail;
        } else if (resData?.new_password?.[0]) {
          message = resData.new_password[0];
        } else {
          message = 'Failed to reset password. The link may have expired or been used.';
        }
      }
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <motion.div
      {...getFadeUpMotion(shouldReduceMotion)}
      className="w-full max-w-[420px] mx-auto"
    >
      <AuthCard showLogo>
        <AuthCardHeader
          heroIcon={success ? 'check-circle' : 'lock'}
          heroTone={success ? 'success' : 'primary'}
          badgeLabel={success ? 'Updated' : undefined}
          badgeIcon={success ? 'shield-check' : undefined}
          badgeVariant={success ? 'success' : 'brand'}
          title={success ? 'Password updated' : 'Create a strong password'}
          description={
            success
              ? 'Your password has been securely updated. You can now sign in with your new credentials.'
              : "Choose a new password you haven't recently used on Farmket."
          }
        />

        {success ? (
          <div className="space-y-4 text-left">
            <Alert variant="success">
              You are all set! For your protection, any other active sessions have been safely
              signed out.
            </Alert>

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              className="rounded-[14px] font-semibold"
              onClick={() => navigate('/login')}
              rightIcon={<AppIcon name="arrow-right" size="sm" />}
            >
              Sign in now
            </Button>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4 text-left"
              noValidate
            >
              {formError && <Alert variant="danger">{formError}</Alert>}

              {!urlToken && (
                <Input
                  id="token"
                  label="Reset token"
                  type="text"
                  placeholder="Paste token from email link"
                  {...register('token')}
                  error={errors.token?.message}
                  leftElement={<AppIcon name="key" size="sm" />}
                  className="h-12 text-[15px] rounded-[14px] bg-surface-container-low font-mono"
                />
              )}

              <div>
                <Input
                  id="new_password"
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                  {...register('new_password')}
                  error={errors.new_password?.message}
                  leftElement={<AppIcon name="lock" size="sm" />}
                  showPasswordToggle
                />
                <PasswordStrengthMeter password={watchedNewPassword ?? ''} />
              </div>

              <Input
                id="confirm_password"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                {...register('confirm_password')}
                error={errors.confirm_password?.message}
                leftElement={<AppIcon name="lock" size="sm" />}
                showPasswordToggle
              />

              <div className="pt-1.5">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  className="rounded-[14px] font-semibold"
                  isLoading={isSubmitting}
                  rightIcon={!isSubmitting ? <AppIcon name="arrow-right" size="sm" /> : undefined}
                >
                  Update password
                </Button>
              </div>
            </form>

            <AuthTrustFooter text="Other active sessions will be signed out" />
          </>
        )}
      </AuthCard>

      {!success && (
        <AuthCompanionCard
          prompt="Need to sign in?"
          actionLabel="Back to sign in"
          to="/login"
        />
      )}
    </motion.div>
  );
};

export default ResetPassword;
