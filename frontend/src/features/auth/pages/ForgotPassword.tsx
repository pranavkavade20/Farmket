import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { authService } from '@/features/auth/api/authService';
import { getFadeUpMotion } from '@/styles/motion';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import axios from 'axios';
import {
  AuthCard,
  AuthCompanionCard,
  AuthDivider,
  AuthTrustFooter,
} from '../components/AuthCard';
import { AuthCardHeader } from '../components/AuthCardHeader';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '../schemas/authSchemas';

const ForgotPassword = () => {
  const { t } = useI18n();
  useSEO({
    title: t('auth.seoForgotTitle'),
    description: t('auth.seoForgotDesc'),
  });

  const shouldReduceMotion = useReducedMotion();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotPasswordFormValues) => {
    setFormError(null);
    try {
      await authService.requestPasswordReset(data.email);
      setSubmittedEmail(data.email);
      toast.success(t('auth.forgotSentToast'));
    } catch (err: unknown) {
      let message = t('auth.genericError');
      if (axios.isAxiosError(err)) {
        message =
          (err.response?.data?.detail as string | undefined) ??
          t('auth.forgotError');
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
          heroIcon={submittedEmail ? 'mail' : 'key'}
          heroTone={submittedEmail ? 'success' : 'primary'}
          badgeLabel={submittedEmail ? t('auth.forgotSentBadge') : undefined}
          badgeIcon={submittedEmail ? 'check-circle' : undefined}
          badgeVariant={submittedEmail ? 'success' : 'brand'}
          title={submittedEmail ? t('auth.forgotSentTitle') : t('auth.forgotTitle')}
          description={
            submittedEmail
              ? t('auth.forgotSentDesc', { email: submittedEmail })
              : t('auth.forgotDesc')
          }
        />

        {submittedEmail ? (
          <div className="space-y-4 text-left">
            <Alert variant="success">
              {t('auth.forgotSentAlert')}
            </Alert>

            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              className="rounded-[14px]"
              onClick={() => setSubmittedEmail(null)}
            >
              {t('auth.forgotResendBtn')}
            </Button>

            <AuthTrustFooter text={t('auth.forgotTrustFooter')} />
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4 text-left"
              noValidate
            >
              {formError && <Alert variant="danger">{formError}</Alert>}

              <Input
                id="email"
                label={t('auth.emailLabel')}
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                {...register('email')}
                error={errors.email?.message ? t(errors.email.message, errors.email.message) : undefined}
                leftElement={<AppIcon name="mail" size="sm" />}
              />

              <div className="pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  className="rounded-[14px] font-semibold"
                  isLoading={isSubmitting}
                  rightIcon={!isSubmitting ? <AppIcon name="arrow-right" size="sm" /> : undefined}
                >
                  {t('auth.forgotSendBtn')}
                </Button>
              </div>
            </form>

            <AuthDivider label={t('common.or')} />

            <div className="text-center">
              <Link
                to="/register"
                className="inline-flex items-center justify-center min-h-9 px-3 rounded-full type-label text-on-surface hover:text-brand-text hover:underline underline-offset-4 focus-ring transition-standard"
              >
                {t('auth.createNewAccountLink')}
              </Link>
            </div>
          </>
        )}
      </AuthCard>

      <AuthCompanionCard
        prompt={t('auth.rememberedPasswordPrompt')}
        actionLabel={t('auth.backToSignIn')}
        to="/login"
      />
    </motion.div>
  );
};

export default ForgotPassword;
