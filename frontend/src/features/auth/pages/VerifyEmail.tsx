import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { authService } from '@/features/auth/api/authService';
import { useAuth } from '@/features/auth';
import { getFadeUpMotion } from '@/styles/motion';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';
import {
  AuthCard,
  AuthCompanionCard,
  AuthTrustFooter,
} from '../components/AuthCard';
import { AuthCardHeader } from '../components/AuthCardHeader';
import {
  resendVerificationSchema,
  type ResendVerificationFormValues,
} from '../schemas/authSchemas';

const inFlightVerifications = new Map<string, Promise<void>>();

function verifyEmailTokenOnce(token: string): Promise<void> {
  const existing = inFlightVerifications.get(token);
  if (existing) return existing;

  const request = authService
    .verifyEmail(token)
    .then(() => undefined)
    .finally(() => {
      // Keep single-use result cached briefly only during concurrent StrictMode mounts
      window.setTimeout(() => {
        if (inFlightVerifications.get(token) === request) {
          inFlightVerifications.delete(token);
        }
      }, 2000);
    });

  inFlightVerifications.set(token, request);
  return request;
}

const VerifyEmail = () => {
  const { t } = useI18n();
  useSEO({
    title: t('auth.seoVerifyTitle'),
    description: t('auth.seoVerifyDesc'),
  });

  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();

  const [status, setStatus] = useState<'verifying' | 'success' | 'error' | 'idle'>(
    token ? 'verifying' : 'idle'
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResendVerificationFormValues>({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: { email: user?.email || '' },
  });

  useEffect(() => {
    if (!token) return;
    let isMounted = true;

    verifyEmailTokenOnce(token)
      .then(() => {
        if (!isMounted) return;
        setStatus('success');
        if (userRef.current) {
          updateUser({ ...userRef.current, is_verified: true });
        }
        toast.success(t('auth.verifySuccessToast'));
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setStatus('error');
        if (axios.isAxiosError(err)) {
          setErrorMessage(
            (err.response?.data?.detail as string | undefined) ||
              t('auth.verifyInvalidLink')
          );
        } else {
          setErrorMessage(t('auth.verifyFailed'));
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token, updateUser, t]);

  const onResendSubmit = async (data: ResendVerificationFormValues) => {
    setResendError(null);
    try {
      await authService.resendVerification(data.email);
      setSentToEmail(data.email);
      toast.success(t('auth.verifyResentToast'));
    } catch (err: unknown) {
      let message = t('auth.verifyResendError');
      if (axios.isAxiosError(err) && err.response?.data?.detail) {
        message = String(err.response.data.detail);
      }
      setResendError(message);
      toast.error(message);
    }
  };

  return (
    <motion.div
      {...getFadeUpMotion(shouldReduceMotion)}
      className="w-full max-w-[440px] mx-auto"
    >
      <AuthCard showLogo>
        {status === 'verifying' && (
          <div className="py-6 flex flex-col items-center text-center">
            <div className="mb-4 flex justify-center">
              <div
                className="h-16 w-16 rounded-full bg-primary-container text-on-primary-container border border-primary/20 ring-4 ring-primary/10 flex items-center justify-center"
                aria-hidden="true"
              >
                <AppIcon
                  name="refresh"
                  size="xl"
                  className={cn(
                    !shouldReduceMotion && 'animate-spin motion-reduce:animate-none'
                  )}
                />
              </div>
            </div>
            <h1 className="text-[22px] min-[600px]:text-[24px] leading-[1.25] font-semibold tracking-[-0.02em] text-on-surface mb-2 m-0">
              {t('auth.verifyConfirmingTitle')}
            </h1>
            <p className="type-body text-on-surface-variant max-w-xs m-0">
              {t('auth.verifyConfirmingDesc')}
            </p>
            <div className="mt-6 w-44 h-1.5 rounded-full bg-surface-container-high overflow-hidden">
              <div
                className={cn(
                  'h-full w-1/2 rounded-full bg-primary',
                  !shouldReduceMotion && 'animate-pulse'
                )}
              />
            </div>
          </div>
        )}

        {status === 'success' && (
          <div>
            <AuthCardHeader
              badgeLabel={t('auth.verifySuccessBadge')}
              badgeIcon="sparkles"
              badgeVariant="success"
              heroIcon="verified"
              heroTone="success"
              title={t('auth.verifySuccessTitle')}
              description={t('auth.verifySuccessDesc')}
            />

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              className="rounded-[14px] font-semibold"
              onClick={() => navigate(user ? '/dashboard' : '/login')}
              rightIcon={<AppIcon name="arrow-right" size="sm" />}
            >
              {t('auth.verifyContinueTo', { target: user ? t('nav.dashboard') : t('auth.signInBtn') })}
            </Button>

            <AuthTrustFooter text={t('auth.verifyBadgeActivated')} />
          </div>
        )}

        {status === 'error' && (
          <div>
            <AuthCardHeader
              badgeLabel={t('auth.verifyErrorBadge')}
              badgeIcon="x-circle"
              badgeVariant="danger"
              heroIcon="x-circle"
              heroTone="error"
              title={t('auth.verifyErrorTitle')}
              description={errorMessage}
            />

            <div className="rounded-[16px] border border-outline-variant bg-surface-container-low p-4 min-[600px]:p-5 text-left">
              <h2 className="type-label font-semibold text-on-surface mb-3 flex items-center gap-2 m-0">
                <AppIcon name="refresh" size="sm" className="text-brand-text" />
                <span>{t('auth.verifyRequestNewTitle')}</span>
              </h2>
              {sentToEmail ? (
                <Alert variant="success">
                  {t('auth.verifyResentDesc', { email: sentToEmail })}
                </Alert>
              ) : (
                <form
                  onSubmit={handleSubmit(onResendSubmit)}
                  className="space-y-3.5"
                  noValidate
                >
                  {resendError && <Alert variant="danger">{resendError}</Alert>}
                  <Input
                    id="resend-email"
                    label={t('auth.verifyAccountEmailLabel')}
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder')}
                    className="h-12 text-[15px] rounded-[14px] bg-surface"
                    {...register('email')}
                    error={errors.email?.message ? t(errors.email.message, errors.email.message) : undefined}
                    leftElement={<AppIcon name="mail" size="sm" />}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    className="rounded-[14px] font-semibold"
                    isLoading={isSubmitting}
                  >
                    {t('auth.verifySendNewLinkBtn')}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}

        {status === 'idle' && (
          <div>
            <AuthCardHeader
              heroIcon="mail"
              title={t('auth.verifyIdleTitle')}
              description={t('auth.verifyIdleDesc')}
            />

            {sentToEmail ? (
              <div className="space-y-4 text-left">
                <Alert variant="success">
                  {t('auth.verifyResentDesc', { email: sentToEmail })}
                </Alert>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  fullWidth
                  className="rounded-[14px]"
                  onClick={() => setSentToEmail(null)}
                >
                  {t('auth.forgotResendBtn')}
                </Button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onResendSubmit)}
                className="space-y-4 text-left"
                noValidate
              >
                {resendError && <Alert variant="danger">{resendError}</Alert>}
                <Input
                  id="email"
                  label={t('auth.verifyAccountEmailLabel')}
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
                    {t('auth.verifySendNewLinkBtn')}
                  </Button>
                </div>
              </form>
            )}

            <AuthTrustFooter text={t('auth.registerTrustFooter')} />
          </div>
        )}
      </AuthCard>

      {(status === 'error' || status === 'idle') && (
        <AuthCompanionCard
          prompt={t('auth.rememberedPasswordPrompt')}
          actionLabel={t('auth.backToSignIn')}
          to="/login"
        />
      )}
    </motion.div>
  );
};

export default VerifyEmail;
