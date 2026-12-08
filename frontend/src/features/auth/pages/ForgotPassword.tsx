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
    <motion.div
      {...getFadeUpMotion(shouldReduceMotion)}
      className="w-full max-w-[420px] mx-auto"
    >
      <AuthCard showLogo>
        <AuthCardHeader
          heroIcon={submittedEmail ? 'mail' : 'key'}
          heroTone={submittedEmail ? 'success' : 'primary'}
          badgeLabel={submittedEmail ? 'Link Sent' : undefined}
          badgeIcon={submittedEmail ? 'check-circle' : undefined}
          badgeVariant={submittedEmail ? 'success' : 'brand'}
          title={submittedEmail ? 'Check your email' : 'Trouble signing in?'}
          description={
            submittedEmail ? (
              <>
                If an account exists for{' '}
                <span className="font-semibold text-on-surface">{submittedEmail}</span>, we sent
                a reset link. Check your inbox and spam folder.
              </>
            ) : (
              "Enter your email and we'll send you a secure single-use link to get back into your account."
            )
          }
        />

        {submittedEmail ? (
          <div className="space-y-4 text-left">
            <Alert variant="success">
              The reset link expires in 1 hour. For your security, each link can only be used once.
            </Alert>

            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              className="rounded-[14px]"
              onClick={() => setSubmittedEmail(null)}
            >
              Resend or try another email
            </Button>

            <AuthTrustFooter text="Single-use encrypted recovery link" />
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
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                {...register('email')}
                error={errors.email?.message}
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
                  Send reset link
                </Button>
              </div>
            </form>

            <AuthDivider label="OR" />

            <div className="text-center">
              <Link
                to="/register"
                className="inline-flex items-center justify-center min-h-9 px-3 rounded-full type-label text-on-surface hover:text-brand-text hover:underline underline-offset-4 focus-ring transition-standard"
              >
                Create new account
              </Link>
            </div>
          </>
        )}
      </AuthCard>

      <AuthCompanionCard
        prompt="Remembered your password?"
        actionLabel="Back to sign in"
        to="/login"
      />
    </motion.div>
  );
};

export default ForgotPassword;
