import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { Alert, AppIcon, Button, Input } from '@/components/ui';
import { useSEO } from '@/hooks';
import { getFadeUpMotion } from '@/styles/motion';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { AuthCardHeader } from '../components/AuthCardHeader';
import { loginSchema, type LoginFormValues } from '../schemas/authSchemas';

const Login = () => {
  useSEO({
    title: 'Sign In | Farmket',
    description: 'Sign in to access your direct agricultural marketplace dashboard.',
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
      toast.success('Welcome back to Farmket!');
      navigate(from, { replace: true });
    } catch (err: unknown) {
      let message = 'Unable to sign in. Please verify your connection.';
      if (axios.isAxiosError(err)) {
        const detail = err.response?.data?.detail as string | undefined;
        message = detail ?? 'Invalid email or password';
      }
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <motion.div {...getFadeUpMotion(shouldReduceMotion)} className="w-full">
      <AuthCardHeader
        badgeLabel="Secure Sign In"
        badgeIcon="shield-check"
        title="Welcome Back"
        description={
          <>
            New to Farmket?{' '}
            <Link
              to="/register"
              className="font-medium text-link hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
            >
              Create an account
            </Link>
          </>
        }
      />

      {formError && (
        <Alert variant="danger" className="mb-[var(--space-5)]">
          {formError}
        </Alert>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-[var(--space-5)] text-left"
        noValidate
      >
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

        <div>
          <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-1)]">
            <label
              htmlFor="password"
              className="type-label-medium text-on-surface-variant select-none"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="type-caption font-medium text-link hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...register('password')}
            error={errors.password?.message}
            leftElement={<AppIcon name="lock" size="sm" />}
            showPasswordToggle
          />
        </div>

        <div className="pt-[var(--space-2)]">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            rightIcon={!isSubmitting ? <AppIcon name="arrow-right" size="sm" /> : undefined}
          >
            Sign In to Farmket
          </Button>
        </div>
      </form>
    </motion.div>
  );
};

export default Login;
