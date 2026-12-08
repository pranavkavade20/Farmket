import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { authService } from '@/features/auth/api/authService';
import { getFadeUpMotion } from '@/styles/motion';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import axios from 'axios';
import { AuthCardHeader } from '../components/AuthCardHeader';
import { BackToSignInLink } from '../components/BackToSignInLink';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '../schemas/authSchemas';

const ForgotPassword = () => {
  useSEO({
    title: 'Forgot Password | Farmket',
    description: 'Reset your Farmket account password with a secure single-use link.',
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
      toast.success('Password reset instructions sent!');
    } catch (err: unknown) {
      let message = 'Something went wrong. Please try again.';
      if (axios.isAxiosError(err)) {
        message =
          (err.response?.data?.detail as string | undefined) ??
          'Unable to request password reset. Please try again.';
      }
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <motion.div {...getFadeUpMotion(shouldReduceMotion)} className="w-full">
      <AuthCardHeader
        badgeLabel="Account Recovery"
        badgeIcon="key"
        heroIcon="mail"
        title={submittedEmail ? 'Check Your Email' : 'Forgot Password?'}
        description={
          submittedEmail ? (
            <>
              If an account exists for{' '}
              <span className="font-medium text-on-surface">{submittedEmail}</span>, we sent
              a secure reset link. Check your inbox and spam folders.
            </>
          ) : (
            "Enter the email associated with your Farmket account and we'll send you a single-use link to reset your password."
          )
        }
      />

      {submittedEmail ? (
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
            onClick={() => setSubmittedEmail(null)}
          >
            Resend or try another email
          </Button>

          <BackToSignInLink />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-[var(--space-5)] text-left" noValidate>
          {formError && <Alert variant="danger">{formError}</Alert>}

          <Input
            id="email"
            label="Email Address"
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
              Send Reset Link
            </Button>
          </div>

          <div className="text-center type-caption text-on-surface-variant">
            Remembered it?{' '}
            <Link
              to="/login"
              className="text-link font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
            >
              Sign in here
            </Link>
          </div>

          <BackToSignInLink />
        </form>
      )}
    </motion.div>
  );
};

export default ForgotPassword;
