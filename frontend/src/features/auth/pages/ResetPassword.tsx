import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Input, Badge, Icon } from '@/components/ui';
import { useSEO } from '@/hooks';
import { authService } from '@/features/auth/api/authService';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';

const ResetPassword = () => {
  useSEO({
    title: 'Reset Password | Farmket',
    description: 'Set a new secure password for your Farmket account.',
  });

  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [token, setToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const calculateStrength = (pass: string) => {
    let score = 0;
    if (pass.length >= 8) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;
    return score;
  };

  const strength = calculateStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token.trim()) {
      toast.error('Reset token is missing. Please click the link in your email.');
      return;
    }

    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await authService.confirmPasswordReset({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccess(true);
      toast.success('Password successfully reset! You can now sign in.');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        if (data?.detail) {
          toast.error(data.detail);
        } else if (data?.new_password) {
          toast.error(data.new_password[0]);
        } else {
          toast.error('Failed to reset password. The link may have expired or been used.');
        }
      } else {
        toast.error('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const getStrengthMeta = () => {
    if (strength <= 1) return { label: 'Weak', color: 'bg-error', width: 'w-1/4' };
    if (strength === 2) return { label: 'Fair', color: 'bg-warning', width: 'w-2/4' };
    if (strength === 3) return { label: 'Good', color: 'bg-warning', width: 'w-3/4' };
    return { label: 'Strong password', color: 'bg-primary', width: 'w-full' };
  };

  const strengthMeta = getStrengthMeta();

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
      <div className="flex justify-center mb-[var(--space-3)]">
        <Badge
          variant="brand"
          size="md"
          icon={<Icon name="lock" size="sm" />}
        >
          Set New Password
        </Badge>
      </div>

      <div className="mb-[var(--space-4)] flex justify-center">
        <div className="h-14 w-14 rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container flex items-center justify-center">
          <Icon name="lock" />
        </div>
      </div>

      <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
        {success ? 'Password Reset Complete' : 'Create New Password'}
      </h1>

      <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] max-w-sm mx-auto">
        {success
          ? 'Your password has been securely updated. You can now sign in with your new credentials.'
          : 'Please create a strong new password that you have not recently used on Farmket.'}
      </p>

      {success ? (
        <div className="space-y-[var(--space-4)] text-left">
          <Alert variant="success">
            You are all set! For your security, any other active sessions have been safely logged
            out.
          </Alert>

          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => navigate('/login')}
            rightIcon={<Icon name="arrow_forward" size="sm" />}
          >
            Sign In Now
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-[var(--space-4)] text-left" noValidate>
          {!urlToken && (
            <div>
              <Input
                id="token"
                label="Reset Token"
                type="text"
                placeholder="Paste token from email link"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                leftElement={<Icon name="key" size="sm" />}
                className="font-mono"
                required
              />
            </div>
          )}

          <div>
            <Input
              id="newPassword"
              label="New Password"
              type="password"
              placeholder="Min. 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              leftElement={<Icon name="lock" size="sm" />}
              showPasswordToggle
              required
            />
            {newPassword && (
              <div className="mt-[var(--space-2)] space-y-[var(--space-2)]">
                <div className="flex h-1.5 w-full bg-surface-variant rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full transition-all duration-[var(--motion-base)] ease-[var(--ease-standard)]',
                      strengthMeta.width,
                      strengthMeta.color
                    )}
                  />
                </div>
                <p className="[font:var(--type-caption)] font-medium text-on-surface-variant flex items-center gap-[var(--space-1)] m-0">
                  <Icon name="verified_user" size="sm" className="text-primary" />
                  <span>{strengthMeta.label}</span>
                </p>
              </div>
            )}
          </div>

          <div>
            <Input
              id="confirmPassword"
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              leftElement={<Icon name="lock" size="sm" />}
              showPasswordToggle
              required
            />
          </div>

          <div className="pt-[var(--space-2)]">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={loading}
              rightIcon={!loading ? <Icon name="arrow_forward" size="sm" /> : undefined}
            >
              Update Password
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
    </motion.div>
  );
};

export default ResetPassword;
