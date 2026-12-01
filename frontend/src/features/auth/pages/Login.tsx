import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { Button, Input, Badge, Icon } from '@/components/ui';
import { useSEO } from '@/hooks';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import axios from 'axios';

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email address is required')
    .email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const Login = () => {
  useSEO({
    title: 'Sign In | Farmket',
    description: 'Sign in to access your direct agricultural marketplace dashboard.',
  });

  const shouldReduceMotion = useReducedMotion();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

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
    try {
      await login(data.email, data.password);
      toast.success('Welcome back to Farmket! 👋');
      navigate(from, { replace: true });
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const detail = err.response?.data?.detail as string | undefined;
        toast.error(detail ?? 'Invalid email or password');
      } else {
        toast.error('Unable to sign in. Please verify your connection.');
      }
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
          icon={<Icon name="verified_user" size="sm" />}
        >
          Secure Sign In
        </Badge>
      </div>

      <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
        Welcome Back
      </h1>
      <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-8)] m-0">
        New to Farmket?{' '}
        <Link
          to="/register"
          className="font-medium text-link hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          Create an account
        </Link>
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-[var(--space-5)] text-left"
        noValidate
      >
        <div>
          <Input
            id="email"
            label="Email Address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...register('email')}
            error={errors.email?.message}
            leftElement={<Icon name="mail" size="sm" />}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-1)]">
            <label
              htmlFor="password"
              className="[font:var(--type-caption)] font-medium text-on-surface-variant select-none"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="[font:var(--type-caption)] font-medium text-link hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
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
            leftElement={<Icon name="lock" size="sm" />}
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
            rightIcon={!isSubmitting ? <Icon name="arrow_forward" size="sm" /> : undefined}
          >
            Sign In to Farmket
          </Button>
        </div>
      </form>
    </motion.div>
  );
};

export default Login;
