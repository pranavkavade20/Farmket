import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { authService } from '@/features/auth/api/authService';
import { useAuth } from '@/features/auth';
import { getFadeUpMotion } from '@/styles/motion';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';
import { AuthCardHeader } from '../components/AuthCardHeader';
import { BackToSignInLink } from '../components/BackToSignInLink';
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
  useSEO({
    title: 'Verify Email | Farmket',
    description: 'Confirm your Farmket account email address.',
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
        toast.success('Email successfully verified!');
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setStatus('error');
        if (axios.isAxiosError(err)) {
          setErrorMessage(
            (err.response?.data?.detail as string | undefined) ||
              'This verification link is invalid or has expired.'
          );
        } else {
          setErrorMessage('Verification failed. Please try again or request a new link.');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token, updateUser]);

  const onResendSubmit = async (data: ResendVerificationFormValues) => {
    setResendError(null);
    try {
      await authService.resendVerification(data.email);
      setSentToEmail(data.email);
      toast.success('Verification link dispatched to your email.');
    } catch (err: unknown) {
      let message = 'Failed to resend verification link';
      if (axios.isAxiosError(err) && err.response?.data?.detail) {
        message = String(err.response.data.detail);
      }
      setResendError(message);
      toast.error(message);
    }
  };

  return (
    <motion.div {...getFadeUpMotion(shouldReduceMotion)} className="w-full">
      {status === 'verifying' && (
        <div className="py-[var(--space-6)] flex flex-col items-center text-center">
          <div className="mb-[var(--space-4)] flex justify-center">
            <div
              className="h-14 w-14 rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container flex items-center justify-center"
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
          <h1 className="type-headline text-on-surface mb-[var(--space-2)] m-0">
            Verifying Your Email
          </h1>
          <p className="type-body text-on-surface-variant max-w-sm m-0">
            Please wait a moment while we securely confirm your account credentials...
          </p>
        </div>
      )}

      {status === 'success' && (
        <div>
          <AuthCardHeader
            badgeLabel="Verified"
            badgeIcon="sparkles"
            heroIcon="check-circle"
            title="Email Confirmed"
            description="Your Farmket email is verified. You now have full access to create crop listings, transact in the marketplace, and message farmers and buyers directly."
          />

          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => navigate(user ? '/dashboard' : '/login')}
            rightIcon={<AppIcon name="arrow-right" size="sm" />}
          >
            Continue to {user ? 'Dashboard' : 'Sign In'}
          </Button>
        </div>
      )}

      {status === 'error' && (
        <div>
          <AuthCardHeader
            badgeLabel="Verification Failed"
            badgeIcon="x-circle"
            badgeVariant="danger"
            heroIcon="x-circle"
            heroTone="error"
            title="Link Invalid or Expired"
            description={errorMessage}
          />

          <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-5)] text-left mb-[var(--space-4)]">
            <h2 className="type-overline text-on-surface-variant mb-[var(--space-3)] flex items-center gap-[var(--space-2)] m-0">
              <AppIcon name="refresh" size="sm" className="text-primary" />
              <span>Request New Verification Link</span>
            </h2>
            {sentToEmail ? (
              <Alert variant="success">
                A fresh verification link was sent to{' '}
                <span className="font-medium text-on-surface">{sentToEmail}</span>. Please check
                your inbox.
              </Alert>
            ) : (
              <form
                onSubmit={handleSubmit(onResendSubmit)}
                className="space-y-[var(--space-4)]"
                noValidate
              >
                {resendError && <Alert variant="danger">{resendError}</Alert>}
                <Input
                  id="resend-email"
                  label="Account Email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  {...register('email')}
                  error={errors.email?.message}
                  leftElement={<AppIcon name="mail" size="sm" />}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  isLoading={isSubmitting}
                >
                  Send New Link
                </Button>
              </form>
            )}
          </div>

          <BackToSignInLink />
        </div>
      )}

      {status === 'idle' && (
        <div>
          <AuthCardHeader
            badgeLabel="Email Verification"
            badgeIcon="mail"
            heroIcon="mail"
            title="Verify Your Email"
            description="Enter your account email below to receive a secure link to confirm your address."
          />

          {sentToEmail ? (
            <div className="space-y-[var(--space-4)] text-left">
              <Alert variant="success">
                Verification email sent to{' '}
                <span className="font-medium text-on-surface">{sentToEmail}</span>. Please check
                your inbox and click the link to confirm your account.
              </Alert>
              <BackToSignInLink />
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(onResendSubmit)}
              className="space-y-[var(--space-4)] text-left"
              noValidate
            >
              {resendError && <Alert variant="danger">{resendError}</Alert>}
              <Input
                id="email"
                label="Account Email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                {...register('email')}
                error={errors.email?.message}
                leftElement={<AppIcon name="mail" size="sm" />}
              />

              <div className="pt-[var(--space-1)]">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isSubmitting}
                  rightIcon={!isSubmitting ? <AppIcon name="arrow-right" size="sm" /> : undefined}
                >
                  Send Verification Link
                </Button>
              </div>

              <BackToSignInLink />
            </form>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default VerifyEmail;
