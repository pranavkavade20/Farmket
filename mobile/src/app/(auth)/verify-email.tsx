import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppText,
  AppInput,
  AppButton,
  AppCard,
  AppHeader,
} from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { resendVerificationApi, verifyEmailApi } from '../../api/auth';
import { normalizeApiError } from '../../api/client';
import { CheckCircle2, KeyRound, Mail } from 'lucide-react-native';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { user, refreshProfile } = useAuth();
  const params = useLocalSearchParams<{ token?: string }>();

  const [token, setToken] = useState(params.token || '');
  const [email, setEmail] = useState(user?.email || '');
  const [verifying, setVerifying] = useState(Boolean(params.token));
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = useCallback(
    async (rawToken: string) => {
      if (!rawToken.trim()) {
        setError('Enter the verification token sent to your email.');
        return;
      }
      setVerifying(true);
      setError(null);
      try {
        await verifyEmailApi(rawToken.trim());
        setVerified(true);
        if (user) {
          await refreshProfile().catch(() => {});
        }
      } catch (err: unknown) {
        setError(
          normalizeApiError(
            err,
            'Verification token is invalid or has expired.'
          )
        );
      } finally {
        setVerifying(false);
      }
    },
    [refreshProfile, user]
  );

  useEffect(() => {
    const initialToken = params.token?.trim();
    if (!initialToken) return;
    let active = true;
    verifyEmailApi(initialToken)
      .then(async () => {
        if (!active) return;
        setVerified(true);
        if (user) {
          await refreshProfile().catch(() => {});
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          normalizeApiError(
            err,
            'Verification token is invalid or has expired.'
          )
        );
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, [params.token, refreshProfile, user]);

  const handleResend = async () => {
    if (!email.trim()) {
      Alert.alert('Required', 'Please enter your email address.');
      return;
    }
    setResending(true);
    try {
      const res = await resendVerificationApi(email.trim());
      Alert.alert(
        'Email Sent',
        res.detail || 'Check your inbox for a fresh verification link.'
      );
    } catch (err: unknown) {
      Alert.alert(
        'Error',
        normalizeApiError(err, 'Could not resend verification email.')
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader title="Email Verification" showBack />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <AppText variant="h1" weight="bold" style={styles.title}>
            {verified ? 'Email Verified' : 'Verify Your Email'}
          </AppText>
          <AppText variant="body" color={colors.text.secondary}>
            {verified
              ? 'Your email address is verified and your Farmket account is ready.'
              : 'Paste the verification code from your email or request a new link.'}
          </AppText>
        </View>

        <AppCard variant="elevated" padding="xl" borderRadius={radius.xxl}>
          {verified ? (
            <View style={styles.successBox}>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: colors.status.successMuted },
                ]}
              >
                <CheckCircle2 size={34} color={colors.status.successText} />
              </View>
              <AppText variant="h2" weight="bold" style={{ marginBottom: 8 }}>
                Verification Complete
              </AppText>
              <AppText
                variant="bodySmall"
                color={colors.text.secondary}
                align="center"
                style={{ marginBottom: 20, lineHeight: 20 }}
              >
                You can now receive critical order updates and recover account access anytime.
              </AppText>
              <AppButton
                title={user ? 'Continue to Farmket' : 'Sign In'}
                onPress={() =>
                  router.replace(
                    user
                      ? user.user_type === 'farmer'
                        ? '/(tabs)/farmer-dashboard'
                        : '/(tabs)'
                      : '/(auth)/login'
                  )
                }
                fullWidth
                size="lg"
                shape="pill"
              />
            </View>
          ) : (
            <>
              {error && (
                <View
                  style={[
                    styles.errorBanner,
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
                label="VERIFICATION CODE / TOKEN"
                placeholder="Paste token from email"
                value={token}
                onChangeText={setToken}
                autoCapitalize="none"
                leftIcon={<KeyRound size={18} color={colors.text.muted} />}
              />

              <AppButton
                title="Verify Email"
                onPress={() => handleVerify(token)}
                loading={verifying}
                fullWidth
                size="lg"
                shape="pill"
              />

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.border.subtle },
                ]}
              />

              <AppInput
                label="RESEND VERIFICATION LINK"
                placeholder="name@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                leftIcon={<Mail size={18} color={colors.text.muted} />}
              />

              <AppButton
                title="Resend Verification Email"
                variant="outline"
                onPress={handleResend}
                loading={resending}
                fullWidth
                shape="pill"
              />
            </>
          )}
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
    paddingTop: 20,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    marginBottom: 4,
  },
  errorBanner: {
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  divider: {
    height: 1,
    marginVertical: 20,
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
});
