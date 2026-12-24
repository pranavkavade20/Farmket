import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Button } from '@/components/ui';
import { authService, useAuth } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import { AuthCard, AuthCompanionCard, AuthTrustFooter } from '../components/AuthCard';
import { AuthCardHeader } from '../components/AuthCardHeader';

type VerifyState = 'verifying' | 'success' | 'error';

const extractErrorMessage = (err: unknown, fallback: string): string => {
  const data = (err as { response?: { data?: { detail?: string; error?: string } } })?.response?.data;
  return data?.detail || data?.error || fallback;
};

const VerifyEmailChange: React.FC = () => {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const token = searchParams.get('token')?.trim() ?? '';
  const shouldReduceMotion = useReducedMotion();

  const [state, setState] = useState<VerifyState>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState<string>(
    token ? '' : t('auth.verifyChangeNoToken')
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
        setMessage(res.detail || t('auth.verifyChangeSuccessDefault'));
      } catch (err) {
        if (!isActive) return;
        setState('error');
        setMessage(extractErrorMessage(err, t('auth.verifyChangeErrorDefault')));
      }
    };

    verify();

    return () => {
      isActive = false;
    };
  }, [token, logout, t]);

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
              badgeLabel={t('auth.verifyChangeBadge')}
              badgeIcon="shield-check"
              heroIcon="loader"
              heroTone="primary"
              title={t('auth.verifyChangeVerifyingTitle')}
              description={t('auth.verifyChangeVerifyingDesc')}
            />
            <div className="flex items-center justify-center gap-2 py-2 text-on-surface-variant type-body">
              <AppIcon name="loader" size="md" className="text-primary" />
              <span>{t('auth.verifyChangeVerifyingToken')}</span>
            </div>
            <AuthTrustFooter text={t('auth.verifyChangeSingleUse')} />
          </>
        )}

        {state === 'success' && (
          <>
            <AuthCardHeader
              badgeLabel={t('auth.verifyChangeSuccessBadge')}
              badgeIcon="check-circle"
              heroIcon="verified"
              heroTone="success"
              title={t('auth.verifyChangeSuccessTitle')}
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
                {t('auth.verifyContinueTo', { target: t('auth.signInBtn') })}
              </Button>
            </div>
            <AuthTrustFooter text={t('auth.verifyChangeSuccessFooter')} />
          </>
        )}

        {state === 'error' && (
          <>
            <AuthCardHeader
              badgeLabel={t('auth.verifyChangeErrorBadge')}
              badgeIcon="alert-circle"
              badgeVariant="warning"
              heroIcon="alert-circle"
              heroTone="error"
              title={t('auth.verifyChangeErrorTitle')}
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
                {t('auth.verifyChangeGoSignIn')}
              </Button>
              <Link
                to="/marketplace"
                className="flex items-center justify-center w-full py-2.5 type-label font-medium text-on-surface-variant hover:text-on-surface transition-standard rounded-xl focus-ring"
              >
                {t('nav.browseMarketplace')}
              </Link>
            </div>
            <AuthTrustFooter />
          </>
        )}
      </AuthCard>

      <AuthCompanionCard
        prompt={t('auth.verifyChangeRequestPrompt')}
        actionLabel={t('auth.verifyChangeRequestAction')}
        to="/login"
      />
    </motion.div>
  );
};

export default VerifyEmailChange;
