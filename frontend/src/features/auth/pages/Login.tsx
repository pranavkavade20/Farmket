import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { getFadeUpMotion } from '@/styles/motion';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import {
  AuthCard,
  AuthCompanionCard,
  AuthDivider,
  AuthTrustFooter,
} from '../components/AuthCard';
import { AuthSocialShowcase } from '../components/AuthSocialShowcase';
import { loginSchema, type LoginFormValues } from '../schemas/authSchemas';

function extractLoginError(err: unknown, fallback: string): string {
  if (typeof err === 'string' && err.trim()) {
    return err;
  }
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) return detail;
    return fallback;
  }
  if (err && typeof err === 'object' && 'detail' in err) {
    const detail = (err as { detail?: unknown }).detail;
    if (typeof detail === 'string' && detail.trim()) return detail;
  }
  return fallback;
}

const Login = () => {
  const { t } = useI18n();
  useSEO({
    title: t('auth.seoLoginTitle'),
    description: t('auth.seoLoginDesc'),
  });

  const shouldReduceMotion = useReducedMotion();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const from =
    (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/dashboard';

  const onSubmit = async (data: LoginFormValues) => {
    setFormError(null);
    try {
      await login(data.email, data.password);
      toast.success(t('auth.welcomeBackToast'));
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const message = extractLoginError(err, t('auth.invalidCredentials'));
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <div className="w-full max-w-[960px] mx-auto grid grid-cols-1 min-[920px]:grid-cols-[1.08fr_420px] items-center gap-10 min-[1100px]:gap-14">
      {/* Desktop Left Showcase: Instagram Feed + WhatsApp Direct Chat Preview */}
      <AuthSocialShowcase />

      {/* Right Column: Meta / Instagram Stacked Sign-In Cards */}
      <motion.div
        {...getFadeUpMotion(shouldReduceMotion)}
        className="w-full max-w-[420px] mx-auto"
      >
        <AuthCard showLogo>
          <div className="text-center mb-6">
            <h1 className="text-[22px] min-[600px]:text-[24px] leading-[1.25] font-semibold tracking-[-0.02em] text-on-surface mb-1.5 m-0">
              {t('auth.signInTitle')}
            </h1>
            <p className="type-body text-on-surface-variant m-0">
              {t('auth.signInSubtitle')}
            </p>
          </div>

          {formError && (
            <Alert variant="danger" className="mb-5">
              {formError}
            </Alert>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4 text-left"
            noValidate
          >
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

            <Input
              id="password"
              label={t('auth.passwordLabel')}
              type="password"
              autoComplete="current-password"
              placeholder={t('auth.passwordPlaceholder')}
              className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
              {...register('password')}
              error={errors.password?.message ? t(errors.password.message, errors.password.message) : undefined}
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
                {t('auth.signInBtn')}
              </Button>
            </div>
          </form>

          <AuthDivider label={t('common.or')} />

          <div className="text-center">
            <Link
              to="/forgot-password"
              className="inline-flex items-center justify-center min-h-9 px-3 rounded-full type-label text-brand-text hover:text-primary hover:underline underline-offset-4 focus-ring transition-standard"
            >
              {t('auth.forgotPassword')}
            </Link>
          </div>

          <AuthTrustFooter text={t('auth.encryptedSignIn')} />
        </AuthCard>

        <AuthCompanionCard
          prompt={t('auth.noAccountPrompt')}
          actionLabel={t('auth.signUpLink')}
          to="/register"
        />
      </motion.div>
    </div>
  );
};

export default Login;
