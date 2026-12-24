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
import { Mail, Lock, ArrowRight } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { loginApi } from '../../api/auth';
import { normalizeApiError } from '../../api/client';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { t } = useI18n();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();

  const formik = useFormik({
    initialValues: { email: '', password: '' },
    validationSchema: Yup.object({
      email: Yup.string()
        .email('validation.emailInvalid')
        .required('validation.emailRequired'),
      password: Yup.string().required('validation.passwordRequired'),
    }),
    onSubmit: async (values) => {
      setLoading(true);
      setError(null);

      try {
        const data = await loginApi({
          email: values.email.trim(),
          password: values.password,
        });

        const returnedRole = (data.user?.user_type as string)?.toLowerCase();
        if (returnedRole && returnedRole !== 'buyer' && returnedRole !== 'farmer') {
          setError(t('auth.mobileAdminBlocked'));
          return;
        }

        await login(data.access, data.refresh, data.user);
        router.replace('/(tabs)');
      } catch (err: unknown) {
        setError(normalizeApiError(err, t('auth.mobileInvalidCredentials')));
      } finally {
        setLoading(false);
      }
    },
  });

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader showBack transparent />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: 8,
            paddingBottom: insets.bottom + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <FarmketLogo
            size={40}
            wordmarkSize="xl"
            style={{ justifyContent: 'center', marginBottom: 8 }}
          />
          <AppText
            variant="body"
            color={colors.text.secondary}
            align="center"
            style={styles.subtitle}
          >
            {t('auth.mobileLoginTagline')}
          </AppText>
        </View>

        <AppCard
          variant="elevated"
          padding="xl"
          borderRadius={radius.xxl}
          style={styles.card}
        >
          <AppText variant="h2" weight="bold" style={styles.cardHeading}>
            {t('auth.signInBtn')}
          </AppText>
          <AppText
            variant="caption"
            color={colors.text.muted}
            style={styles.cardSubheading}
          >
            {t('auth.mobileLoginCardSub')}
          </AppText>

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

          <AppInput
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailPlaceholder')}
            value={formik.values.email}
            onChangeText={formik.handleChange('email')}
            onBlur={formik.handleBlur('email')}
            error={formik.touched.email && formik.errors.email ? t(formik.errors.email, formik.errors.email) : undefined}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            leftIcon={<Mail size={18} color={colors.text.muted} />}
          />

          <AppInput
            label={t('auth.passwordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            value={formik.values.password}
            onChangeText={formik.handleChange('password')}
            onBlur={formik.handleBlur('password')}
            error={formik.touched.password && formik.errors.password ? t(formik.errors.password, formik.errors.password) : undefined}
            secureTextEntry
            autoComplete="password"
            leftIcon={<Lock size={18} color={colors.text.muted} />}
          />

          <View style={styles.forgotPassword}>
            <Link href="/(auth)/forgot-password" asChild>
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <AppText
                  variant="caption"
                  weight="bold"
                  color={colors.brand.text}
                >
                  {t('auth.forgotPassword')}
                </AppText>
              </TouchableOpacity>
            </Link>
          </View>

          <AppButton
            title={t('auth.signInBtn')}
            onPress={() => formik.handleSubmit()}
            loading={loading}
            fullWidth
            size="lg"
            shape="pill"
            rightIcon={
              <ArrowRight
                size={18}
                color={colors.text.onPrimary}
                strokeWidth={2.3}
              />
            }
            style={styles.submitButton}
          />

          <View style={styles.dividerRow}>
            <View
              style={[styles.dividerLine, { backgroundColor: colors.border.subtle }]}
            />
            <AppText
              variant="label"
              color={colors.text.muted}
              style={styles.dividerText}
            >
              {t('common.or')}
            </AppText>
            <View
              style={[styles.dividerLine, { backgroundColor: colors.border.subtle }]}
            />
          </View>

          <View style={styles.footer}>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              {t('auth.noAccountPrompt')}{' '}
            </AppText>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <AppText variant="bodySmall" weight="bold" color={colors.brand.text}>
                  {t('auth.createAccountBtn')}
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
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  subtitle: {
    maxWidth: 300,
    lineHeight: 20,
  },
  card: {
    marginBottom: 16,
  },
  cardHeading: {
    marginBottom: 4,
  },
  cardSubheading: {
    marginBottom: 18,
  },
  forgotPassword: {
    alignItems: 'flex-end',
    marginTop: -6,
    marginBottom: 18,
  },
  submitButton: {
    marginBottom: 18,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 12,
  },
  errorContainer: {
    marginBottom: 14,
    padding: 12,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
