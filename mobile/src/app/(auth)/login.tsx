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
import { AppText, AppInput, AppButton, AppCard } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { Mail, Lock, ArrowRight } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { loginApi } from '../../api/auth';
import { normalizeApiError } from '../../api/client';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();

  const formik = useFormik({
    initialValues: { email: '', password: '' },
    validationSchema: Yup.object({
      email: Yup.string()
        .email('Invalid email address')
        .required('Email is required'),
      password: Yup.string().required('Password is required'),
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
          setError(
            'Farmket Mobile supports Buyer and Farmer accounts only. Please use the Farmket web console for Admin access.'
          );
          return;
        }

        await login(data.access, data.refresh);
        if (returnedRole === 'farmer') {
          router.replace('/(tabs)/farmer-dashboard');
        } else {
          router.replace('/(tabs)');
        }
      } catch (err: unknown) {
        setError(
          normalizeApiError(err, 'Invalid credentials or server unreachable.')
        );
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
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 24,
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
            Direct from farm to table. Fresh, seasonal, and completely traceable.
          </AppText>
        </View>

        <AppCard
          variant="elevated"
          padding="xl"
          borderRadius={radius.xxl}
          style={styles.card}
        >
          <AppText variant="h2" weight="bold" style={styles.cardHeading}>
            Sign In
          </AppText>
          <AppText
            variant="caption"
            color={colors.text.muted}
            style={styles.cardSubheading}
          >
            Enter your email and password to access your Buyer or Farmer workspace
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
            label="EMAIL ADDRESS"
            placeholder="name@example.com"
            value={formik.values.email}
            onChangeText={formik.handleChange('email')}
            onBlur={formik.handleBlur('email')}
            error={formik.touched.email ? formik.errors.email : undefined}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            leftIcon={<Mail size={18} color={colors.text.muted} />}
          />

          <AppInput
            label="PASSWORD"
            placeholder="Enter your password"
            value={formik.values.password}
            onChangeText={formik.handleChange('password')}
            onBlur={formik.handleBlur('password')}
            error={formik.touched.password ? formik.errors.password : undefined}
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
                  Forgot Password?
                </AppText>
              </TouchableOpacity>
            </Link>
          </View>

          <AppButton
            title="Sign In"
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
              OR
            </AppText>
            <View
              style={[styles.dividerLine, { backgroundColor: colors.border.subtle }]}
            />
          </View>

          <View style={styles.footer}>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              Don&apos;t have an account?{' '}
            </AppText>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <AppText variant="bodySmall" weight="bold" color={colors.brand.text}>
                  Create an account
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
