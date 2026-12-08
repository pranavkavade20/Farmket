import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { Alert, AppIcon, Button, Input, type AppIconName } from '@/components/ui';
import { useSEO } from '@/hooks';
import { getFadeUpMotion } from '@/styles/motion';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';
import { AuthCardHeader } from '../components/AuthCardHeader';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';
import {
  registerDraftSchema,
  registerSchema,
  type RegisterFormValues,
} from '../schemas/authSchemas';

const REGISTER_DRAFT_KEY = 'farmket:register:draft';

function loadSavedRegisterDraft(): Partial<RegisterFormValues> {
  try {
    const raw = sessionStorage.getItem(REGISTER_DRAFT_KEY);
    if (!raw) return {};
    const parsed = registerDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function clearSavedRegisterDraft(): void {
  try {
    sessionStorage.removeItem(REGISTER_DRAFT_KEY);
  } catch {
    // Ignore storage access restrictions
  }
}

interface RoleOption {
  id: 'buyer' | 'farmer';
  title: string;
  tagline: string;
  icon: AppIconName;
}

const roles: RoleOption[] = [
  {
    id: 'buyer',
    title: 'Buyer',
    tagline: 'Source fresh harvest produce directly',
    icon: 'bag',
  },
  {
    id: 'farmer',
    title: 'Farmer',
    tagline: 'List harvests and track buyer demand',
    icon: 'leaf',
  },
];

const Register = () => {
  useSEO({
    title: 'Create Account | Farmket',
    description: 'Join Farmket to buy fresh produce directly from farmers or sell your harvest.',
  });

  const shouldReduceMotion = useReducedMotion();
  const { register: registerAuth } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const savedDraft = loadSavedRegisterDraft();

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: savedDraft.first_name ?? '',
      last_name: savedDraft.last_name ?? '',
      email: savedDraft.email ?? '',
      phone_number: savedDraft.phone_number ?? '',
      password: '',
      confirm_password: '',
      user_type: savedDraft.user_type ?? 'buyer',
    },
  });

  const watchedFirstName = useWatch({ control, name: 'first_name' });
  const watchedLastName = useWatch({ control, name: 'last_name' });
  const watchedEmail = useWatch({ control, name: 'email' });
  const watchedPhone = useWatch({ control, name: 'phone_number' });
  const watchedPassword = useWatch({ control, name: 'password', defaultValue: '' });
  const selectedUserType = useWatch({
    control,
    name: 'user_type',
    defaultValue: savedDraft.user_type ?? 'buyer',
  });

  useEffect(() => {
    try {
      const hasContent = Boolean(
        watchedFirstName ||
          watchedLastName ||
          watchedEmail ||
          watchedPhone ||
          selectedUserType !== 'buyer'
      );
      if (!hasContent && sessionStorage.getItem(REGISTER_DRAFT_KEY) === null) {
        return;
      }
      sessionStorage.setItem(
        REGISTER_DRAFT_KEY,
        JSON.stringify({
          first_name: watchedFirstName ?? '',
          last_name: watchedLastName ?? '',
          email: watchedEmail ?? '',
          phone_number: watchedPhone ?? '',
          user_type: selectedUserType ?? 'buyer',
        })
      );
    } catch {
      // Ignore storage quota or private mode failures
    }
  }, [watchedFirstName, watchedLastName, watchedEmail, watchedPhone, selectedUserType]);

  const onSubmit = async (data: RegisterFormValues) => {
    setFormError(null);
    try {
      const username = data.email.split('@')[0];
      const payload = { ...data, username, gender: '' as const };

      await registerAuth(payload);
      clearSavedRegisterDraft();
      toast.success('Account created! Welcome to Farmket.');
      navigate('/dashboard');
    } catch (err: unknown) {
      let message = 'Registration failed. Please try again.';
      if (axios.isAxiosError(err) && err.response?.data) {
        const responseData = err.response.data as Record<string, string[] | string>;
        const firstKey = Object.keys(responseData)[0];
        if (firstKey) {
          const firstVal = responseData[firstKey];
          message = String(Array.isArray(firstVal) ? firstVal[0] : firstVal);
        }
      }
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <motion.div {...getFadeUpMotion(shouldReduceMotion)} className="w-full">
      <AuthCardHeader
        badgeLabel="Join Farmket"
        badgeIcon="user-plus"
        title="Create Your Account"
        description={
          <>
            Already a member?{' '}
            <Link
              to="/login"
              className="font-medium text-link hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
            >
              Sign in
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
        className="space-y-[var(--space-6)] text-left"
        noValidate
      >
        {/* 1. Role Selection */}
        <section aria-label="Account role">
          <p className="type-overline text-on-surface-variant mb-[var(--space-2)] m-0">
            1. Select Account Role
          </p>
          <div
            className="grid grid-cols-2 gap-[var(--space-3)]"
            role="radiogroup"
            aria-label="Select account type"
          >
            {roles.map((role) => {
              const isSelected = selectedUserType === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setValue('user_type', role.id, { shouldValidate: true })}
                  className={cn(
                    'relative flex flex-col items-start p-[var(--space-3)] min-[600px]:p-[var(--space-4)] rounded-[var(--radius-card)] border text-left transition-standard cursor-pointer state focus-ring min-w-0',
                    isSelected
                      ? 'border-primary bg-secondary-container text-on-secondary-container ring-1 ring-primary'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                  )}
                >
                  <div className="flex items-center justify-between w-full mb-[var(--space-2)]">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center transition-standard',
                        isSelected
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                      )}
                    >
                      <AppIcon name={role.icon} size="sm" active={isSelected} />
                    </div>
                    <div
                      className={cn(
                        'w-5 h-5 rounded-full flex items-center justify-center border transition-standard',
                        isSelected
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-outline bg-transparent'
                      )}
                    >
                      {isSelected && <AppIcon name="check" size="xs" />}
                    </div>
                  </div>
                  <span className="type-subtitle text-inherit">
                    {role.title}
                  </span>
                  <span
                    className={cn(
                      'type-caption mt-0.5 line-clamp-2',
                      isSelected ? 'text-on-secondary-container' : 'text-on-surface-variant'
                    )}
                  >
                    {role.tagline}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.user_type && (
            <p className="type-caption text-error mt-[var(--space-1)] m-0" role="alert">
              {errors.user_type.message}
            </p>
          )}
        </section>

        {/* 2. Personal Information */}
        <section
          aria-label="Personal information"
          className="pt-[var(--space-4)] border-t border-outline-variant space-y-[var(--space-4)]"
        >
          <p className="type-overline text-on-surface-variant m-0">
            2. Personal Details
          </p>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-3)]">
            <Input
              id="first_name"
              label="First Name"
              type="text"
              autoComplete="given-name"
              placeholder="e.g. Aarav"
              {...register('first_name')}
              error={errors.first_name?.message}
              leftElement={<AppIcon name="user" size="sm" />}
            />
            <Input
              id="last_name"
              label="Last Name"
              type="text"
              autoComplete="family-name"
              placeholder="e.g. Patel"
              {...register('last_name')}
              error={errors.last_name?.message}
              leftElement={<AppIcon name="user" size="sm" />}
            />
          </div>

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

          <Input
            id="phone_number"
            label="Phone Number"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            {...register('phone_number')}
            error={errors.phone_number?.message}
            helperText={
              !errors.phone_number
                ? 'Optional • for order updates & delivery coordination'
                : undefined
            }
            leftElement={<AppIcon name="phone" size="sm" />}
          />
        </section>

        {/* 3. Security */}
        <section
          aria-label="Account security"
          className="pt-[var(--space-4)] border-t border-outline-variant space-y-[var(--space-4)]"
        >
          <p className="type-overline text-on-surface-variant m-0">
            3. Security Credentials
          </p>

          <div>
            <Input
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              {...register('password')}
              error={errors.password?.message}
              leftElement={<AppIcon name="lock" size="sm" />}
              showPasswordToggle
            />
            <PasswordStrengthMeter password={watchedPassword ?? ''} />
          </div>

          <Input
            id="confirm_password"
            label="Confirm Password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            {...register('confirm_password')}
            error={errors.confirm_password?.message}
            leftElement={<AppIcon name="lock" size="sm" />}
            showPasswordToggle
          />
        </section>

        <div className="pt-[var(--space-1)]">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            rightIcon={!isSubmitting ? <AppIcon name="arrow-right" size="sm" /> : undefined}
          >
            Create {selectedUserType === 'farmer' ? 'Farmer' : 'Buyer'} Account
          </Button>
        </div>

        <p className="type-caption text-center text-on-surface-variant pt-[var(--space-1)] m-0">
          By creating an account, you agree to Farmket&apos;s{' '}
          <Link
            to="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
          >
            Terms of Service
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>{' '}
          and{' '}
          <Link
            to="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
          >
            Privacy Policy
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
          .
        </p>
      </form>
    </motion.div>
  );
};

export default Register;
