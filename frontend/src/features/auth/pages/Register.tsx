import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { Button, Input, Badge, Icon, type IconName } from '@/components/ui';
import { useSEO } from '@/hooks';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';

const registerSchema = z
  .object({
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    email: z
      .string()
      .min(1, 'Email is required')
      .email('Please enter a valid email address'),
    phone_number: z.string().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm_password: z.string().min(1, 'Please confirm your password'),
    user_type: z.enum(['buyer', 'farmer']),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

interface RoleOption {
  id: 'buyer' | 'farmer';
  title: string;
  tagline: string;
  icon: IconName;
}

const roles: RoleOption[] = [
  {
    id: 'buyer',
    title: 'Buyer',
    tagline: 'Buy fresh farm produce',
    icon: 'shopping_bag',
  },
  {
    id: 'farmer',
    title: 'Farmer',
    tagline: 'Sell directly to consumers',
    icon: 'eco',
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

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      phone_number: '',
      password: '',
      confirm_password: '',
      user_type: 'buyer',
    },
  });

  const selectedUserType = useWatch({
    control,
    name: 'user_type',
    defaultValue: 'buyer',
  });

  const onSubmit = async (data: RegisterFormValues) => {
    try {
      // Auto-generate username from email prefix
      const username = data.email.split('@')[0];
      const payload = { ...data, username, gender: '' as const };

      await registerAuth(payload);
      toast.success('Account created! Welcome to Farmket 🌱');
      navigate('/dashboard');
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const responseData = err.response.data as Record<string, string[] | string>;
        const firstKey = Object.keys(responseData)[0];
        const msg = Array.isArray(responseData[firstKey])
          ? responseData[firstKey][0]
          : responseData[firstKey];
        toast.error(String(msg));
      } else {
        toast.error('Registration failed. Please try again.');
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
          icon={<Icon name="person_add" size="sm" />}
        >
          Join Farmket
        </Badge>
      </div>

      <h1 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
        Create Your Account
      </h1>
      <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-6)] m-0">
        Already a member?{' '}
        <Link
          to="/login"
          className="font-medium text-link hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          Sign in
        </Link>
      </p>

      {/* Role selector */}
      <div className="mb-[var(--space-6)] text-left" role="radiogroup" aria-label="Select account type">
        <label className="block [font:var(--type-caption)] font-medium text-on-surface-variant mb-[var(--space-2)] select-none">
          I want to register as
        </label>
        <div className="grid grid-cols-2 gap-[var(--space-3)]">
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
                  'relative flex flex-col items-start p-[var(--space-3)] min-[600px]:p-[var(--space-4)] rounded-[var(--radius-card)] border text-left transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] cursor-pointer state focus-ring min-w-0',
                  isSelected
                    ? 'border-primary bg-secondary-container text-on-secondary-container ring-1 ring-primary'
                    : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                )}
              >
                <div className="flex items-center justify-between w-full mb-[var(--space-2)]">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center transition-colors',
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                    )}
                  >
                    <Icon name={role.icon} size="sm" filled={isSelected} />
                  </div>
                  <div
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center border transition-colors',
                      isSelected
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline bg-transparent'
                    )}
                  >
                    {isSelected && <Icon name="check" className="w-3.5 h-3.5" />}
                  </div>
                </div>
                <span className="[font:var(--type-subtitle)] text-inherit">
                  {role.title}
                </span>
                <span
                  className={cn(
                    '[font:var(--type-caption)] mt-0.5 line-clamp-2',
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
          <p className="[font:var(--type-caption)] text-error mt-[var(--space-1)]" role="alert">
            {errors.user_type.message}
          </p>
        )}
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-[var(--space-4)] text-left"
        noValidate
      >
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-3)]">
          <Input
            id="first_name"
            label="First Name"
            type="text"
            autoComplete="given-name"
            placeholder="e.g. John"
            {...register('first_name')}
            error={errors.first_name?.message}
            leftElement={<Icon name="person" size="sm" />}
          />
          <Input
            id="last_name"
            label="Last Name"
            type="text"
            autoComplete="family-name"
            placeholder="e.g. Doe"
            {...register('last_name')}
            error={errors.last_name?.message}
            leftElement={<Icon name="person" size="sm" />}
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
          leftElement={<Icon name="mail" size="sm" />}
        />

        <Input
          id="phone_number"
          label="Phone Number"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
          {...register('phone_number')}
          error={errors.phone_number?.message}
          helperText={!errors.phone_number ? 'Optional • for order updates & delivery coordination' : undefined}
          leftElement={<Icon name="call" size="sm" />}
        />

        <Input
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          {...register('password')}
          error={errors.password?.message}
          leftElement={<Icon name="lock" size="sm" />}
          showPasswordToggle
        />

        <Input
          id="confirm_password"
          label="Confirm Password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          {...register('confirm_password')}
          error={errors.confirm_password?.message}
          leftElement={<Icon name="lock" size="sm" />}
          showPasswordToggle
        />

        <div className="pt-[var(--space-2)]">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            rightIcon={!isSubmitting ? <Icon name="arrow_forward" size="sm" /> : undefined}
          >
            Create {selectedUserType === 'farmer' ? 'Farmer' : 'Buyer'} Account
          </Button>
        </div>

        <p className="[font:var(--type-caption)] text-center text-on-surface-variant pt-[var(--space-2)] m-0">
          By creating an account, you agree to Farmket's{' '}
          <Link
            to="/terms"
            className="text-link font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
          >
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            to="/privacy"
            className="text-link font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </motion.div>
  );
};

export default Register;
