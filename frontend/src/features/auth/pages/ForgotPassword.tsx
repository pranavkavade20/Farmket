import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Input, Badge, Icon } from '@/components/ui';
import { useSEO } from '@/hooks';
import { authService } from '@/features/auth/api/authService';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import axios from 'axios';

const ForgotPassword = () => {
  useSEO({
    title: 'Forgot Password | Farmket',
    description: 'Reset your Farmket account password with a secure single-use link.',
  });

  const shouldReduceMotion = useReducedMotion();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Please enter your email address');
      return;
    }

    setLoading(true);
    try {
      await authService.requestPasswordReset(email.trim());
      setSubmitted(true);
      toast.success('Password reset instructions sent!');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        toast.error(
          err.response?.data?.detail ?? 'Unable to request password reset. Please try again.'
        );
      } else {
        toast.error('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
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
      <div className="flex justify-center mb-[var(--space-3)]">
        <Badge
          variant="brand"
          size="md"
          icon={<Icon name="key" size="sm" />}
        >
          Account Recovery
        </Badge>
      </div>

      <div className="mb-[var(--space-4)] flex justify-center">
        <div className="h-14 w-14 rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container flex items-center justify-center">
          <Icon name="mail" />
        </div>
      </div>

      <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
        {submitted ? 'Check Your Email' : 'Forgot Password?'}
      </h1>

      <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] max-w-sm mx-auto">
        {submitted ? (
          <>
            If an account exists for <span className="font-medium text-on-surface">{email}</span>,
            we sent a secure reset link. Check your inbox and spam folders.
          </>
        ) : (
          "Enter the email associated with your Farmket account and we'll send you a single-use link to reset your password."
        )}
      </p>

      {submitted ? (
        <div className="space-y-[var(--space-4)] text-left">
          <Alert variant="success">
            The reset link will expire in 1 hour. For security reasons, each link can only be used
            once.
          </Alert>

          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            onClick={() => setSubmitted(false)}
          >
            Resend or try another email
          </Button>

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
        <form onSubmit={handleSubmit} className="space-y-[var(--space-5)] text-left" noValidate>
          <div>
            <Input
              id="email"
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
              isLoading={loading}
              rightIcon={!loading ? <Icon name="arrow_forward" size="sm" /> : undefined}
            >
              Send Reset Link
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

export default ForgotPassword;
