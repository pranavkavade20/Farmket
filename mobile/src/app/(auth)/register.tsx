import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useRouter, Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, AppInput, AppButton, AppCard, AppHeader } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  Mail,
  Lock,
  Phone,
  User,
  ShoppingBag,
  Sprout,
  Check,
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { registerApi } from '../../api/auth';
import { normalizeApiError } from '../../api/client';

const GENDER_OPTIONS: { label: string; value: 'female' | 'male' | 'others' }[] = [
  { label: 'Female', value: 'female' },
  { label: 'Male', value: 'male' },
  { label: 'Others', value: 'others' },
];

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { t } = useI18n();
  const { login } = useAuth();

  const genderOptions = GENDER_OPTIONS.map((opt) => ({
    ...opt,
    label: t(`gender.${opt.value}`, opt.label),
  }));

  const [userType, setUserType] = useState<'buyer' | 'farmer'>('buyer');
  const [gender, setGender] = useState<'female' | 'male' | 'others'>('male');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formik = useFormik({
    initialValues: {
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
      password: '',
      confirmPassword: '',
    },
    validationSchema: Yup.object({
      firstName: Yup.string().required('validation.firstNameRequired'),
      lastName: Yup.string().required('validation.lastNameRequired'),
      email: Yup.string()
        .email('validation.emailInvalid')
        .required('validation.emailRequired'),
      phoneNumber: Yup.string().required('auth.mobileRegPhoneRequired'),
      password: Yup.string()
        .min(8, 'auth.mobileRegPasswordShort')
        .required('validation.passwordRequired'),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref('password')], 'auth.mobileRegPasswordsMatch')
        .required('auth.mobileRegConfirmRequired'),
    }),
    onSubmit: async (values) => {
      setLoading(true);
      setError(null);

      try {
        const username = values.email.split('@')[0];
        const payload = {
          first_name: values.firstName.trim(),
          last_name: values.lastName.trim(),
          email: values.email.trim().toLowerCase(),
          phone_number: values.phoneNumber.trim(),
          password: values.password,
          confirm_password: values.confirmPassword,
          user_type: userType,
          username,
          gender,
        };

        const data = await registerApi(payload);
        await login(data.token, data.refresh_token, data.user);
        router.replace('/(tabs)');
      } catch (err: unknown) {
        setError(normalizeApiError(err, t('auth.mobileRegFailed')));
      } finally {
        setLoading(false);
      }
    },
  });

  const passwordVal = formik.values.password;
  const strengthScore =
    (passwordVal.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(passwordVal) ? 1 : 0) +
    (/[0-9]/.test(passwordVal) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(passwordVal) ? 1 : 0);

  const strengthLabel =
    strengthScore <= 1
      ? t('auth.pwWeak')
      : strengthScore === 2
      ? t('auth.pwFair')
      : strengthScore === 3
      ? t('auth.pwGood')
      : t('auth.mobileRegPwStrong');
  const strengthColor =
    strengthScore <= 1
      ? colors.status.danger
      : strengthScore === 2
      ? colors.status.warning
      : colors.brand.primary;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader title={t('auth.createAccountSubmit')} showBack />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <AppText variant="h1" weight="bold" style={styles.title}>
            {t('auth.mobileRegJoin')}
          </AppText>
          <AppText
            variant="body"
            color={colors.text.secondary}
            style={styles.subtitle}
          >
            {t('auth.mobileRegSubtitle')}
          </AppText>
        </View>

        <AppCard variant="elevated" padding="xl" borderRadius={radius.xxl}>
          {error && (
            <View
              style={[
                styles.errorContainer,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderColor: colors.status.danger,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText
                variant="caption"
                weight="semibold"
                color={colors.status.dangerText}
              >
                {error}
              </AppText>
            </View>
          )}

          {/* Role Selection */}
          <View style={styles.roleSection}>
            <AppText
              variant="label"
              weight="bold"
              color={colors.text.secondary}
              style={styles.roleLabel}
            >
              {t('auth.mobileRegChooseType')}
            </AppText>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[
                  styles.roleCard,
                  {
                    borderRadius: radius.lg,
                    borderColor:
                      userType === 'buyer'
                        ? colors.brand.primary
                        : colors.border.subtle,
                    backgroundColor:
                      userType === 'buyer'
                        ? colors.semantic.primaryContainer
                        : colors.background.surface,
                  },
                ]}
                onPress={() => setUserType('buyer')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.roleIconWrapper,
                    {
                      backgroundColor:
                        userType === 'buyer'
                          ? colors.brand.primary
                          : colors.background.container,
                    },
                  ]}
                >
                  <ShoppingBag
                    size={20}
                    color={
                      userType === 'buyer'
                        ? colors.text.onPrimary
                        : colors.text.muted
                    }
                  />
                </View>
                <AppText
                  variant="bodySmall"
                  weight="bold"
                  color={
                    userType === 'buyer'
                      ? colors.semantic.onPrimaryContainer
                      : colors.text.primary
                  }
                >
                  {t('auth.mobileRegBuyerTitle')}
                </AppText>
                <AppText
                  variant="label"
                  color={colors.text.muted}
                  align="center"
                  style={{ marginTop: 2 }}
                >
                  {t('auth.mobileRegBuyerSub')}
                </AppText>
                {userType === 'buyer' && (
                  <View
                    style={[
                      styles.roleCheckBadge,
                      { backgroundColor: colors.brand.primary },
                    ]}
                  >
                    <Check
                      size={10}
                      color={colors.text.onPrimary}
                      strokeWidth={3}
                    />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.roleCard,
                  {
                    borderRadius: radius.lg,
                    borderColor:
                      userType === 'farmer'
                        ? colors.brand.primary
                        : colors.border.subtle,
                    backgroundColor:
                      userType === 'farmer'
                        ? colors.semantic.primaryContainer
                        : colors.background.surface,
                  },
                ]}
                onPress={() => setUserType('farmer')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.roleIconWrapper,
                    {
                      backgroundColor:
                        userType === 'farmer'
                          ? colors.brand.primary
                          : colors.background.container,
                    },
                  ]}
                >
                  <Sprout
                    size={20}
                    color={
                      userType === 'farmer'
                        ? colors.text.onPrimary
                        : colors.text.muted
                    }
                  />
                </View>
                <AppText
                  variant="bodySmall"
                  weight="bold"
                  color={
                    userType === 'farmer'
                      ? colors.semantic.onPrimaryContainer
                      : colors.text.primary
                  }
                >
                  {t('auth.mobileRegFarmerTitle')}
                </AppText>
                <AppText
                  variant="label"
                  color={colors.text.muted}
                  align="center"
                  style={{ marginTop: 2 }}
                >
                  {t('auth.mobileRegFarmerSub')}
                </AppText>
                {userType === 'farmer' && (
                  <View
                    style={[
                      styles.roleCheckBadge,
                      { backgroundColor: colors.brand.primary },
                    ]}
                  >
                    <Check
                      size={10}
                      color={colors.text.onPrimary}
                      strokeWidth={3}
                    />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.flexHalf}>
              <AppInput
                label={t('auth.firstNameLabel')}
                placeholder={t('auth.firstNamePlaceholder')}
                value={formik.values.firstName}
                onChangeText={formik.handleChange('firstName')}
                onBlur={formik.handleBlur('firstName')}
                error={
                  formik.touched.firstName && formik.errors.firstName
                    ? t(formik.errors.firstName, formik.errors.firstName)
                    : undefined
                }
                leftIcon={<User size={16} color={colors.text.muted} />}
              />
            </View>
            <View style={styles.flexHalf}>
              <AppInput
                label={t('auth.lastNameLabel')}
                placeholder={t('auth.lastNamePlaceholder')}
                value={formik.values.lastName}
                onChangeText={formik.handleChange('lastName')}
                onBlur={formik.handleBlur('lastName')}
                error={
                  formik.touched.lastName && formik.errors.lastName
                    ? t(formik.errors.lastName, formik.errors.lastName)
                    : undefined
                }
              />
            </View>
          </View>

          <AppInput
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailPlaceholder')}
            value={formik.values.email}
            onChangeText={formik.handleChange('email')}
            onBlur={formik.handleBlur('email')}
            error={
              formik.touched.email && formik.errors.email
                ? t(formik.errors.email, formik.errors.email)
                : undefined
            }
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<Mail size={16} color={colors.text.muted} />}
          />

          <AppInput
            label={t('auth.phoneLabel')}
            placeholder={t('auth.phonePlaceholder')}
            value={formik.values.phoneNumber}
            onChangeText={formik.handleChange('phoneNumber')}
            onBlur={formik.handleBlur('phoneNumber')}
            error={
              formik.touched.phoneNumber && formik.errors.phoneNumber
                ? t(formik.errors.phoneNumber, formik.errors.phoneNumber)
                : undefined
            }
            keyboardType="phone-pad"
            leftIcon={<Phone size={16} color={colors.text.muted} />}
          />

          {/* Gender */}
          <View style={styles.genderSection}>
            <AppText
              variant="label"
              weight="semibold"
              color={colors.text.secondary}
              style={{ marginBottom: 6 }}
            >
              {t('gender.label')}
            </AppText>
            <View style={styles.genderRow}>
              {genderOptions.map((opt) => {
                const selected = gender === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.genderChip,
                      {
                        borderRadius: radius.pill,
                        backgroundColor: selected
                          ? colors.semantic.primaryContainer
                          : colors.background.container,
                        borderColor: selected
                          ? colors.brand.primary
                          : colors.border.subtle,
                      },
                    ]}
                    onPress={() => setGender(opt.value)}
                  >
                    <AppText
                      variant="caption"
                      weight={selected ? 'bold' : 'medium'}
                      color={
                        selected
                          ? colors.semantic.onPrimaryContainer
                          : colors.text.secondary
                      }
                    >
                      {opt.label}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <AppInput
            label={t('auth.passwordLabel')}
            placeholder={t('auth.newPasswordPlaceholder')}
            value={formik.values.password}
            onChangeText={formik.handleChange('password')}
            onBlur={formik.handleBlur('password')}
            error={
              formik.touched.password && formik.errors.password
                ? t(formik.errors.password, formik.errors.password)
                : undefined
            }
            secureTextEntry
            leftIcon={<Lock size={16} color={colors.text.muted} />}
          />

          {passwordVal.length > 0 && (
            <View style={styles.strengthRow}>
              <View
                style={[
                  styles.strengthTrack,
                  { backgroundColor: colors.background.container },
                ]}
              >
                <View
                  style={[
                    styles.strengthFill,
                    {
                      backgroundColor: strengthColor,
                      width: `${Math.max(25, strengthScore * 25)}%`,
                    },
                  ]}
                />
              </View>
              <AppText variant="label" weight="bold" color={strengthColor}>
                {strengthLabel}
              </AppText>
            </View>
          )}

          <AppInput
            label={t('auth.confirmPasswordLabel')}
            placeholder={t('auth.mobileRegRepeatPw')}
            value={formik.values.confirmPassword}
            onChangeText={formik.handleChange('confirmPassword')}
            onBlur={formik.handleBlur('confirmPassword')}
            error={
              formik.touched.confirmPassword && formik.errors.confirmPassword
                ? t(formik.errors.confirmPassword, formik.errors.confirmPassword)
                : undefined
            }
            secureTextEntry
            leftIcon={<Lock size={16} color={colors.text.muted} />}
          />

          <AppButton
            title={t('auth.mobileRegSubmit', {
              role: userType === 'farmer' ? t('roles.farmer') : t('roles.buyer'),
            })}
            onPress={() => formik.handleSubmit()}
            loading={loading}
            fullWidth
            size="lg"
            shape="pill"
            style={styles.submitButton}
          />

          <View style={styles.footer}>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              {t('auth.haveAccountPrompt')}{' '}
            </AppText>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity activeOpacity={0.7}>
                <AppText variant="bodySmall" weight="bold" color={colors.brand.text}>
                  {t('auth.signInBtn')}
                </AppText>
              </TouchableOpacity>
            </Link>
          </View>
        </AppCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  header: {
    marginBottom: 16,
  },
  title: {
    marginBottom: 4,
  },
  subtitle: {
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  flexHalf: {
    flex: 1,
  },
  roleSection: {
    marginBottom: 18,
  },
  roleLabel: {
    marginBottom: 8,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleCard: {
    flex: 1,
    position: 'relative',
    borderWidth: 1.5,
    padding: 14,
    alignItems: 'center',
  },
  roleIconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  roleCheckBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderSection: {
    marginBottom: 16,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderWidth: 1,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: -8,
    marginBottom: 14,
  },
  strengthTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 3,
  },
  errorContainer: {
    marginBottom: 14,
    padding: 12,
    borderWidth: 1,
  },
  submitButton: {
    marginTop: 6,
    marginBottom: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
