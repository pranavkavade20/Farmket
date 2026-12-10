import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Button } from '@/components/ui';
import { authService, useAuth } from '@/features/auth';
import { AuthCard, AuthCompanionCard, AuthTrustFooter } from '../components/AuthCard';
import { AuthCardHeader } from '../components/AuthCardHeader';

type VerifyState = 'verifying' | 'success' | 'error';

const extractErrorMessage = (err: unknown): string => {
  const data = (err as { response?: { data?: { detail?: string; error?: string } } })?.response?.data;
  return data?.detail || data?.error || 'This email change link is invalid or has expired.';
};

const VerifyEmailChange: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const token = searchParams.get('token')?.trim() ?? '';
  const shouldReduceMotion = useReducedMotion();

  const [state, setState] = useState<VerifyState>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState<string>(
    token ? '' : 'No email change verification token was found in this link.'
  );

  // Guard single-use token verification against React StrictMode double invocation.
  const attemptedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token || attemptedTokenRef.current === token) return;
    attemptedTokenRef.current = token;

    let isActive = true;

    const verify = async () => {
      try {
        const res = await authService.verifyEmailChange(token);
        if (!isActive) return;

        // Backend revokes all active sessions when an email change is finalized; clear client auth cleanly.
        try {
          await logout();
        } catch {
          // Local storage tokens are already cleared in logoutThunk finally block.
        }

        if (!isActive) return;
        setState('success');
        setMessage(res.detail || 'Your email address has been updated. Please sign in with your new email.');
      } catch (err) {
        if (!isActive) return;
        setState('error');
        setMessage(extractErrorMessage(err));
      }
    };

    verify();

    return () => {
      isActive = false;
    };
  }, [token, logout]);

  const cardMotion = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <motion.div {...cardMotion} className="w-full">
      <AuthCard>
        {state === 'verifying' && (
          <>
            <AuthCardHeader
              badgeLabel="Security verification"
              badgeIcon="shield-check"
              heroIcon="loader"
              heroTone="primary"
              title="Updating your email"
              description="Please wait while we confirm your new email address."
            />
            <div className="flex items-center justify-center gap-2 py-2 text-on-surface-variant type-body">
              <AppIcon name="loader" size="md" className="text-primary" />
              <span>Verifying token...</span>
            </div>
            <AuthTrustFooter text="Single-use security confirmation" />
          </>
        )}

        {state === 'success' && (
          <>
            <AuthCardHeader
              badgeLabel="Email updated"
              badgeIcon="check-circle"
              heroIcon="verified"
              heroTone="success"
              title="Email address verified"
              description={message}
            />
            <div className="space-y-3">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => navigate('/login', { replace: true })}
              >
                Continue to Sign In
              </Button>
            </div>
            <AuthTrustFooter text="Existing sessions signed out for your security" />
          </>
        )}

        {state === 'error' && (
          <>
            <AuthCardHeader
              badgeLabel="Link unavailable"
              badgeIcon="alert-circle"
              badgeVariant="warning"
              heroIcon="alert-circle"
              heroTone="error"
              title="Could not verify email change"
              description={message}
            />
            <div className="space-y-3">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => navigate('/login', { replace: true })}
              >
                Go to Sign In
              </Button>
              <Link
                to="/marketplace"
                className="flex items-center justify-center w-full py-2.5 type-label font-medium text-on-surface-variant hover:text-on-surface transition-standard rounded-xl focus-ring"
              >
                Browse Marketplace
              </Link>
            </div>
            <AuthTrustFooter />
          </>
        )}
      </AuthCard>

      <AuthCompanionCard
        prompt="Need to request a new email change link?"
        actionLabel="Sign in to account settings"
        to="/login"
      />
    </motion.div>
  );
};

export default VerifyEmailChange;
