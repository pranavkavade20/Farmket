import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';
import { Alert, AppIcon, Button, Input, type AppIconName } from '@/components/ui';
import { useSEO } from '@/hooks';
import { getFadeUpMotion, MOTION_DURATION, MOTION_EASE } from '@/styles/motion';
import { toast } from 'sonner';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';
import { AuthCard, AuthCompanionCard, AuthTrustFooter } from '../components/AuthCard';
import { AuthRegisterShowcase } from '../components/AuthRegisterShowcase';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';
import {
  registerDraftSchema,
  registerSchema,
  type RegisterFormValues,
} from '../schemas/authSchemas';

const REGISTER_DRAFT_KEY = 'farmket:register:draft';
const STEP_ONE_FIELDS = [
  'user_type',
  'first_name',
  'last_name',
  'email',
  'phone_number',
] as const;

type StepOneField = (typeof STEP_ONE_FIELDS)[number];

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

function extractRegisterError(err: unknown, fallback: string): {
  message: string;
  field?: keyof RegisterFormValues;
} {
  if (typeof err === 'string' && err.trim()) return { message: err };
  const responseData = axios.isAxiosError(err)
    ? (err.response?.data as Record<string, string[] | string> | undefined)
    : err && typeof err === 'object'
      ? (err as Record<string, string[] | string>)
      : undefined;

  if (responseData) {
    const firstKey = Object.keys(responseData)[0];
    if (firstKey) {
      const firstVal = responseData[firstKey];
      const msg = Array.isArray(firstVal) ? firstVal[0] : firstVal;
      if (typeof msg === 'string' && msg.trim()) {
        const knownFields: Array<keyof RegisterFormValues> = [
          'first_name',
          'last_name',
          'email',
          'phone_number',
          'password',
          'confirm_password',
          'user_type',
        ];
        const matchedField = knownFields.find((f) => f === firstKey);
        return { message: msg, field: matchedField };
      }
    }
  }
  return { message: fallback };
}

interface RoleOption {
  id: 'buyer' | 'farmer';
  title: string;
  tagline: string;
  icon: AppIconName;
}

const Register = () => {
  const { t } = useI18n();
  useSEO({
    title: t('auth.seoRegisterTitle'),
    description: t('auth.seoRegisterDesc'),
  });

  const roles: RoleOption[] = [
    {
      id: 'buyer',
      title: t('roles.buyer'),
      tagline: t('auth.buyerTagline'),
      icon: 'bag',
    },
    {
      id: 'farmer',
      title: t('roles.farmer'),
      tagline: t('auth.farmerTagline'),
      icon: 'leaf',
    },
  ];

  const shouldReduceMotion = useReducedMotion();
  const { register: registerAuth } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [formError, setFormError] = useState<string | null>(null);

  const savedDraft = loadSavedRegisterDraft();

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    trigger,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    shouldUnregister: false,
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
  const watchedConfirmPassword = useWatch({
    control,
    name: 'confirm_password',
    defaultValue: '',
  });
  const selectedUserType = useWatch({
    control,
    name: 'user_type',
    defaultValue: savedDraft.user_type ?? 'buyer',
  });

  const passwordsMatch =
    Boolean(watchedConfirmPassword) &&
    watchedPassword.length >= 8 &&
    watchedPassword === watchedConfirmPassword;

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

  const handleStepOneContinue = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const isStepOneValid = await trigger([...STEP_ONE_FIELDS]);
    if (isStepOneValid) {
      setStep(2);
    }
  };

  const onSubmit = async (data: RegisterFormValues) => {
    setFormError(null);
    try {
      const username = data.email.split('@')[0];
      const payload = { ...data, username, gender: '' as const };

      await registerAuth(payload);
      clearSavedRegisterDraft();
      toast.success(t('auth.accountCreatedToast'));
      navigate('/dashboard');
    } catch (err: unknown) {
      const { message, field } = extractRegisterError(err, t('auth.registrationFailed'));
      if (field) {
        setError(field, { type: 'server', message });
        if ((STEP_ONE_FIELDS as readonly string[]).includes(field as StepOneField)) {
          setStep(1);
        }
      }
      setFormError(message);
      toast.error(message);
    }
  };

  const fullName = [watchedFirstName, watchedLastName].filter(Boolean).join(' ').trim();
  const initials = [watchedFirstName?.[0], watchedLastName?.[0]]
    .filter(Boolean)
    .join('')
    .toUpperCase();

  const stepMotion = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, x: step === 1 ? -10 : 10 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: step === 1 ? 10 : -10 },
        transition: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard },
      };

  return (
    <div className="w-full max-w-[960px] mx-auto grid grid-cols-1 min-[920px]:grid-cols-[1.05fr_440px] items-center gap-10 min-[1100px]:gap-14">
      {/* Desktop Left Showcase: Role-reactive Meta preview */}
      <AuthRegisterShowcase selectedRole={selectedUserType ?? 'buyer'} />

      {/* Right Column: Meta Accounts Center 2-Step Card Stack */}
      <motion.div
        {...getFadeUpMotion(shouldReduceMotion)}
        className="w-full max-w-[440px] mx-auto"
      >
        <AuthCard showLogo>
          {/* Meta Step Progress Bar */}
          <div className="mb-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="type-label-small font-semibold uppercase tracking-[0.06em] text-brand-text">
                {t('auth.stepProgress', { step })}
              </span>
              <span className="type-caption text-on-surface-variant">
                {step === 1 ? t('auth.step1Label') : t('auth.step2Label')}
              </span>
            </div>
            <div
              className="grid grid-cols-2 gap-1.5"
              role="progressbar"
              aria-label={t('auth.registrationProgressAria')}
              aria-valuemin={1}
              aria-valuemax={2}
              aria-valuenow={step}
            >
              <span className="h-1.5 rounded-full bg-primary transition-all duration-[var(--motion-base)]" />
              <span
                className={cn(
                  'h-1.5 rounded-full transition-all duration-[var(--motion-base)]',
                  step === 2 ? 'bg-primary' : 'bg-surface-container-high dark:bg-surface-variant'
                )}
              />
            </div>
          </div>

          <div className="text-center mb-5">
            <h1 className="text-[22px] min-[600px]:text-[24px] leading-[1.25] font-semibold tracking-[-0.02em] text-on-surface mb-1 m-0">
              {step === 1 ? t('auth.createAccountTitle') : t('auth.secureAccountTitle')}
            </h1>
            <p className="type-body text-on-surface-variant m-0">
              {step === 1 ? t('auth.createAccountDesc') : t('auth.secureAccountDesc')}
            </p>
          </div>

          {formError && (
            <Alert variant="danger" className="mb-4">
              {formError}
            </Alert>
          )}

          <form
            onSubmit={step === 1 ? handleStepOneContinue : handleSubmit(onSubmit)}
            className="text-left"
            noValidate
          >
            <AnimatePresence mode="wait">
              {step === 1 ? (
                <motion.div key="register-step-1" {...stepMotion} className="space-y-4">
                  {/* Role Selector — Meta Accounts Center interactive cards */}
                  <section aria-label={t('auth.accountRoleAria')}>
                    <p className="type-label-medium font-semibold text-on-surface-variant mb-2 px-0.5 m-0">
                      {t('auth.joiningAs')}
                    </p>
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label={t('auth.selectAccountTypeAria')}
                    >
                      {roles.map((role) => {
                        const isSelected = selectedUserType === role.id;
                        return (
                          <button
                            key={role.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() =>
                              setValue('user_type', role.id, { shouldValidate: true })
                            }
                            className={cn(
                              'relative flex flex-col items-start p-3 rounded-[16px] border text-left transition-standard cursor-pointer state focus-ring min-w-0',
                              isSelected
                                ? 'border-primary bg-primary-container/60 text-on-surface ring-1 ring-primary'
                                : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline hover:bg-surface'
                            )}
                          >
                            <div className="flex items-center justify-between w-full mb-2">
                              <div
                                className={cn(
                                  'w-8 h-8 rounded-[10px] flex items-center justify-center transition-standard',
                                  isSelected
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface text-on-surface-variant border border-outline-variant'
                                )}
                              >
                                <AppIcon name={role.icon} size="sm" active={isSelected} />
                              </div>
                              <div
                                className={cn(
                                  'w-5 h-5 rounded-full flex items-center justify-center border transition-standard',
                                  isSelected
                                    ? 'border-primary bg-primary text-on-primary'
                                    : 'border-outline bg-surface'
                                )}
                              >
                                {isSelected && <AppIcon name="check" size="xs" />}
                              </div>
                            </div>
                            <span className="type-subtitle font-semibold text-on-surface">
                              {role.title}
                            </span>
                            <span className="type-caption text-on-surface-variant mt-0.5 line-clamp-2">
                              {role.tagline}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {errors.user_type && (
                      <p className="type-caption text-error mt-1 m-0" role="alert">
                        {errors.user_type.message}
                      </p>
                    )}
                  </section>

                  {/* Personal & Contact Details */}
                  <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                    <Input
                      id="first_name"
                      label={t('auth.firstNameLabel')}
                      type="text"
                      autoComplete="given-name"
                      placeholder={t('auth.firstNamePlaceholder')}
                      className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                      {...register('first_name')}
                      error={errors.first_name?.message ? t(errors.first_name.message, errors.first_name.message) : undefined}
                      leftElement={<AppIcon name="user" size="sm" />}
                    />
                    <Input
                      id="last_name"
                      label={t('auth.lastNameLabel')}
                      type="text"
                      autoComplete="family-name"
                      placeholder={t('auth.lastNamePlaceholder')}
                      className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                      {...register('last_name')}
                      error={errors.last_name?.message ? t(errors.last_name.message, errors.last_name.message) : undefined}
                      leftElement={<AppIcon name="user" size="sm" />}
                    />
                  </div>

                  <Input
                    id="email"
                    label={t('auth.emailLabel')}
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder')}
                    className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                    {...register('email')}
                    error={errors.email?.message ? t(errors.email.message, errors.email.message) : undefined}
                    leftElement={<AppIcon name="mail" size="sm" />}
                  />

                  <Input
                    id="phone_number"
                    label={t('auth.phoneOptionalLabel')}
                    type="tel"
                    autoComplete="tel"
                    placeholder={t('auth.phonePlaceholder')}
                    className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                    {...register('phone_number')}
                    error={errors.phone_number?.message ? t(errors.phone_number.message, errors.phone_number.message) : undefined}
                    helperText={
                      !errors.phone_number ? t('auth.phoneHelper') : undefined
                    }
                    leftElement={<AppIcon name="phone" size="sm" />}
                  />

                  <div className="pt-1.5">
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      className="rounded-[14px] font-semibold"
                      rightIcon={<AppIcon name="arrow-right" size="sm" />}
                    >
                      {t('auth.continueAsRole', {
                        role: selectedUserType === 'farmer' ? t('roles.farmer') : t('roles.buyer'),
                      })}
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="register-step-2" {...stepMotion} className="space-y-4">
                  {/* Meta Accounts Center Profile Summary Pill */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-[14px] bg-surface-container border border-outline-variant/80">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-primary-container text-on-primary-container font-semibold type-label flex items-center justify-center shrink-0">
                        {initials || <AppIcon name="user" size="sm" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="type-label font-semibold text-on-surface truncate m-0">
                            {fullName || t('auth.newMember')}
                          </p>
                          <span className="px-1.5 py-0.5 rounded-full bg-surface border border-outline-variant type-label-small text-brand-text font-semibold shrink-0">
                            {selectedUserType === 'farmer' ? t('roles.farmer') : t('roles.buyer')}
                          </span>
                        </div>
                        <p className="type-caption text-on-surface-variant truncate m-0">
                          {watchedEmail}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setStep(1);
                      }}
                      className="shrink-0 h-8 px-2.5 rounded-full type-label-medium font-semibold text-brand-text hover:bg-surface state focus-ring cursor-pointer transition-standard"
                    >
                      {t('common.edit')}
                    </button>
                  </div>

                  {/* Password + Strength Meter */}
                  <div>
                    <Input
                      id="password"
                      label={t('auth.passwordLabel')}
                      type="password"
                      autoComplete="new-password"
                      placeholder={t('auth.newPasswordPlaceholder')}
                      className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                      {...register('password')}
                      error={errors.password?.message ? t(errors.password.message, errors.password.message) : undefined}
                      leftElement={<AppIcon name="lock" size="sm" />}
                      showPasswordToggle
                    />
                    <PasswordStrengthMeter password={watchedPassword ?? ''} />
                  </div>

                  {/* Confirm Password + Instant Match Feedback */}
                  <div>
                    <Input
                      id="confirm_password"
                      label={t('auth.confirmPasswordLabel')}
                      type="password"
                      autoComplete="new-password"
                      placeholder={t('auth.reenterPasswordPlaceholder')}
                      isSuccess={passwordsMatch}
                      className="h-12 text-[15px] rounded-[14px] bg-surface-container-low"
                      {...register('confirm_password')}
                      error={errors.confirm_password?.message ? t(errors.confirm_password.message, errors.confirm_password.message) : undefined}
                      leftElement={<AppIcon name="lock" size="sm" />}
                      showPasswordToggle
                    />
                    {!errors.confirm_password && passwordsMatch && (
                      <p className="mt-1.5 px-0.5 flex items-center gap-1 type-caption font-medium text-success-text m-0">
                        <AppIcon name="check-circle" size="xs" />
                        <span>{t('auth.passwordsMatch')}</span>
                      </p>
                    )}
                  </div>

                  {/* Action Row */}
                  <div className="pt-1.5 flex items-center gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setFormError(null);
                        setStep(1);
                      }}
                      className="rounded-[14px] px-4 shrink-0"
                      leftIcon={<AppIcon name="arrow-left" size="sm" />}
                      aria-label={t('auth.backToProfileAria')}
                    >
                      {t('auth.backBtn')}
                    </Button>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      className="rounded-[14px] font-semibold"
                      isLoading={isSubmitting}
                      rightIcon={
                        !isSubmitting ? <AppIcon name="arrow-right" size="sm" /> : undefined
                      }
                    >
                      {t('auth.createRoleAccount', {
                        role: selectedUserType === 'farmer' ? t('roles.farmer') : t('roles.buyer'),
                      })}
                    </Button>
                  </div>

                  <p className="type-caption text-center text-on-surface-variant pt-0.5 m-0 leading-relaxed">
                    {t('auth.termsAgreementPrefix')}{' '}
                    <Link
                      to="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-text font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
                    >
                      {t('auth.termsLinkLabel')}
                      <span className="sr-only"> {t('auth.opensNewTab')}</span>
                    </Link>{' '}
                    {t('auth.termsAgreementAnd')}{' '}
                    <Link
                      to="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-text font-medium hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
                    >
                      {t('footer.privacyPolicy')}
                      <span className="sr-only"> {t('auth.opensNewTab')}</span>
                    </Link>
                    .
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </form>

          <AuthTrustFooter text={t('auth.protectedSetup')} />
        </AuthCard>

        <AuthCompanionCard
          prompt={t('auth.haveAccountPrompt')}
          actionLabel={t('auth.signInBtn')}
          to="/login"
        />
      </motion.div>
    </div>
  );
};

export default Register;
