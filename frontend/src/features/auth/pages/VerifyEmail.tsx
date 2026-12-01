import React, { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Alert, Button, Input, Badge, Icon } from '@/components/ui';
import { useSEO } from '@/hooks';
import { authService } from '@/features/auth/api/authService';
import { useAuth } from '@/features/auth';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';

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
  const [resendEmail, setResendEmail] = useState(user?.email || '');
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);

  useEffect(() => {
    if (!token) return;
    let isMounted = true;

    authService
      .verifyEmail(token)
      .then(() => {
        if (isMounted) {
          setStatus('success');
          if (user) {
            updateUser({ ...user, is_verified: true });
          }
          toast.success('Email successfully verified! 🎉');
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setStatus('error');
          if (axios.isAxiosError(err)) {
            setErrorMessage(
              err.response?.data?.detail || 'This verification link is invalid or has expired.'
            );
          } else {
            setErrorMessage('Verification failed. Please try again or request a new link.');
          }
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token, user, updateUser]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) {
      toast.error('Please enter your email');
      return;
    }

    setResending(true);
    try {
      await authService.resendVerification(resendEmail.trim());
      setResendSent(true);
      toast.success('Verification link dispatched to your email.');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.detail || 'Failed to resend verification link');
      } else {
        toast.error('Failed to resend verification link');
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { y: 10 }}
      animate={{ y: 0 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.24, ease: [0.2, 0, 0, 1] }
      }
      className="w-full text-center"
    >
      {status === 'verifying' && (
        <div className="py-[var(--space-6)] flex flex-col items-center">
          <div className="mb-[var(--space-4)] flex justify-center">
            <div className="h-14 w-14 rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container flex items-center justify-center">
              <Icon
                name="refresh"
                className={cn(
                  'w-7 h-7',
                  !shouldReduceMotion && 'animate-spin motion-reduce:animate-none'
                )}
              />
            </div>
          </div>
          <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
            Verifying Your Email
          </h1>
          <p className="[font:var(--type-body)] text-on-surface-variant max-w-sm m-0">
            Please wait a moment while we securely confirm your account credentials...
          </p>
        </div>
      )}

      {status === 'success' && (
        <div>
          <div className="flex justify-center mb-[var(--space-3)]">
            <Badge
              variant="brand"
              size="md"
              icon={<Icon name="auto_awesome" size="sm" />}
            >
              Verified
            </Badge>
          </div>

          <div className="mb-[var(--space-4)] flex justify-center">
            <div className="h-14 w-14 rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container flex items-center justify-center">
              <Icon name="check_circle" />
            </div>
          </div>

          <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
            Email Confirmed!
          </h1>
          <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] max-w-sm mx-auto">
            Your Farmket email is verified. You now have full access to create crop listings,
            transact in the marketplace, and direct message farmers and buyers.
          </p>

          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => navigate(user ? '/dashboard' : '/login')}
            rightIcon={<Icon name="arrow_forward" size="sm" />}
          >
            Continue to {user ? 'Dashboard' : 'Sign In'}
          </Button>
        </div>
      )}

      {status === 'error' && (
        <div>
          <div className="flex justify-center mb-[var(--space-3)]">
            <Badge
              variant="danger"
              size="md"
              icon={<Icon name="cancel" size="sm" />}
            >
              Verification Failed
            </Badge>
          </div>

          <div className="mb-[var(--space-4)] flex justify-center">
            <div className="h-14 w-14 rounded-[var(--radius-panel)] bg-error-container text-error flex items-center justify-center">
              <Icon name="cancel" />
            </div>
          </div>

          <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
            Link Invalid or Expired
          </h1>
          <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] max-w-sm mx-auto">
            {errorMessage}
          </p>

          <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-5)] text-left mb-[var(--space-4)]">
            <h2 className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant mb-[var(--space-3)] flex items-center gap-[var(--space-2)] m-0">
              <Icon name="refresh" size="sm" className="text-primary" />
              <span>Request New Verification Link</span>
            </h2>
            {resendSent ? (
              <Alert variant="success">
                A fresh verification link was sent to{' '}
                <span className="font-medium text-on-surface">{resendEmail}</span>. Please check
                your inbox.
              </Alert>
            ) : (
              <form onSubmit={handleResend} className="space-y-[var(--space-4)]">
                <Input
                  type="email"
                  placeholder="Enter your email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  leftElement={<Icon name="mail" size="sm" />}
                  required
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  isLoading={resending}
                >
                  Send New Link
                </Button>
              </form>
            )}
          </div>

          <div className="text-center">
            <Link
              to="/login"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target"
            >
              <Icon name="arrow_back" size="sm" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      )}

      {status === 'idle' && (
        <div>
          <div className="flex justify-center mb-[var(--space-3)]">
            <Badge
              variant="brand"
              size="md"
              icon={<Icon name="mail" size="sm" />}
            >
              Email Verification
            </Badge>
          </div>

          <div className="mb-[var(--space-4)] flex justify-center">
            <div className="h-14 w-14 rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container flex items-center justify-center">
              <Icon name="mail" />
            </div>
          </div>

          <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
            Verify Your Email
          </h1>
          <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] max-w-sm mx-auto">
            Enter your account email below to receive a secure link to confirm your address.
          </p>

          {resendSent ? (
            <div className="space-y-[var(--space-4)] text-left">
              <Alert variant="success">
                Verification email sent! Please check your inbox and click the link to confirm your
                account.
              </Alert>
              <div className="pt-[var(--space-2)] text-center">
                <Link
                  to="/login"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target"
                >
                  <Icon name="arrow_back" size="sm" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleResend} className="space-y-[var(--space-4)] text-left">
              <div>
                <Input
                  id="email"
                  label="Account Email"
                  type="email"
                  placeholder="you@example.com"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  leftElement={<Icon name="mail" size="sm" />}
                  required
                />
              </div>

              <div className="pt-[var(--space-1)]">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={resending}
                  rightIcon={!resending ? <Icon name="arrow_forward" size="sm" /> : undefined}
                >
                  Send Verification Link
                </Button>
              </div>

              <div className="pt-[var(--space-2)] text-center">
                <Link
                  to="/login"
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target"
                >
                  <Icon name="arrow_back" size="sm" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default VerifyEmail;
