import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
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
  const { t } = useI18n();
  useSEO({
    title: t('auth.seoResetTitle'),
    description: t('auth.seoResetDesc'),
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
      toast.success(t('auth.resetSuccessToast'));
    } catch (err: unknown) {
      let message = t('auth.genericError');
      if (axios.isAxiosError(err)) {
        const resData = err.response?.data as
          | { detail?: string; new_password?: string[] }
          | undefined;
        if (resData?.detail) {
          message = resData.detail;
        } else if (resData?.new_password?.[0]) {
          message = resData.new_password[0];
        } else {
          message = t('auth.resetFailed');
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
          badgeLabel={success ? t('auth.resetUpdatedBadge') : undefined}
          badgeIcon={success ? 'shield-check' : undefined}
          badgeVariant={success ? 'success' : 'brand'}
          title={success ? t('auth.resetUpdatedTitle') : t('auth.resetTitle')}
          description={success ? t('auth.resetUpdatedDesc') : t('auth.resetDesc')}
        />

        {success ? (
          <div className="space-y-4 text-left">
            <Alert variant="success">{t('auth.resetUpdatedAlert')}</Alert>

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              className="rounded-[14px] font-semibold"
              onClick={() => navigate('/login')}
              rightIcon={<AppIcon name="arrow-right" size="sm" />}
            >
              {t('auth.resetSignInNow')}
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
                  label={t('auth.resetTokenLabel')}
                  type="text"
                  placeholder={t('auth.resetTokenPlaceholder')}
                  {...register('token')}
                  error={errors.token?.message ? t(errors.token.message, errors.token.message) : undefined}
                  leftElement={<AppIcon name="key" size="sm" />}
                  className="h-12 text-[15px] rounded-[14px] bg-surface-container-low font-mono"
                />
              )}

              <div>
                <Input
                  id="new_password"
                  label={t('auth.newPasswordLabel')}
                  type="password"
                  autoComplete="new-password"
                  placeholder={t('auth.newPasswordPlaceholder')}
                  className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                  {...register('new_password')}
                  error={errors.new_password?.message ? t(errors.new_password.message, errors.new_password.message) : undefined}
                  leftElement={<AppIcon name="lock" size="sm" />}
                  showPasswordToggle
                />
                <PasswordStrengthMeter password={watchedNewPassword ?? ''} />
              </div>

              <Input
                id="confirm_password"
                label={t('auth.confirmNewPasswordLabel')}
                type="password"
                autoComplete="new-password"
                placeholder={t('auth.reenterNewPasswordPlaceholder')}
                className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                {...register('confirm_password')}
                error={errors.confirm_password?.message ? t(errors.confirm_password.message, errors.confirm_password.message) : undefined}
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
                  {t('auth.resetUpdateBtn')}
                </Button>
              </div>
            </form>

            <AuthTrustFooter text={t('auth.resetTrustFooter')} />
          </>
        )}
      </AuthCard>

      {!success && (
        <AuthCompanionCard
          prompt={t('auth.needToSignInPrompt')}
          actionLabel={t('auth.backToSignIn')}
          to="/login"
        />
      )}
    </motion.div>
  );
};

export default ResetPassword;
