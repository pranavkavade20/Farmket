import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
} from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAuth } from '../../context/AuthContext';
import { verifyEmailChangeApi } from '../../api/auth';
import { normalizeApiError } from '../../api/client';

export function extractEmailChangeToken(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (trimmed.includes('://') || trimmed.includes('token=')) {
    try {
      const queryPart = trimmed.split('?')[1] ?? trimmed;
      const params = new URLSearchParams(queryPart);
      const tokenParam = params.get('token');
      if (tokenParam && tokenParam.trim()) {
        return tokenParam.trim();
      }
    } catch {
      // Fall back to raw trimmed input
    }
  }
  return trimmed;
}

export default function VerifyEmailChangeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { t } = useI18n();
  const { clearLocalSession } = useAuth();
  const params = useLocalSearchParams<{ token?: string }>();

  const initialRawToken = typeof params.token === 'string' ? params.token.trim() : '';
  const [tokenInput, setTokenInput] = useState(initialRawToken);
  const [verifying, setVerifying] = useState(Boolean(initialRawToken));
  const [verified, setVerified] = useState(false);
  const [successMessage, setSuccessMessage] = useState(
    t('auth.verifyChangeSuccessDefault')
  );
  const [error, setError] = useState<string | null>(null);

  // Guard single-use token verification against duplicate execution on mount
  const attemptedTokenRef = useRef<string | null>(null);

  const performVerify = useCallback(
    async (rawInput: string) => {
      const extracted = extractEmailChangeToken(rawInput);
      if (!extracted) {
        setError(t('auth.mobileVerifyChangeEmptyError'));
        return;
      }

      setVerifying(true);
      setError(null);
      try {
        const res = await verifyEmailChangeApi(extracted);
        await clearLocalSession().catch(() => {});
        setSuccessMessage(res.detail || t('auth.verifyChangeSuccessDefault'));
        setVerified(true);
      } catch (err: unknown) {
        setError(normalizeApiError(err, t('auth.mobileVerifyChangeInvalid')));
      } finally {
        setVerifying(false);
      }
    },
    [clearLocalSession, t]
  );

  useEffect(() => {
    const incoming = initialRawToken;
    if (!incoming || attemptedTokenRef.current === incoming) {
      return;
    }
    attemptedTokenRef.current = incoming;
    void performVerify(incoming);
  }, [initialRawToken, performVerify]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader title={t('auth.mobileVerifyChangeHeader')} showBack />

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
            {verified ? t('auth.mobileVerifyChangeUpdatedTitle') : t('auth.mobileVerifyChangeTitle')}
          </AppText>
          <AppText variant="body" color={colors.text.secondary}>
            {verified
              ? t('auth.mobileVerifyChangeUpdatedDesc')
              : t('auth.mobileVerifyChangeFormDesc')}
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
                {t('auth.mobileVerifyChangeConfirmed')}
              </AppText>
              <AppText
                variant="bodySmall"
                color={colors.text.secondary}
                align="center"
                style={{ marginBottom: 20, lineHeight: 20 }}
              >
                {successMessage}
              </AppText>
              <AppButton
                title={t('auth.mobileVerifyChangeSignInNew')}
                onPress={() => router.replace('/(auth)/login')}
                fullWidth
                size="lg"
                shape="pill"
              />
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.infoBanner,
                  {
                    backgroundColor: colors.background.container,
                    borderColor: colors.border.subtle,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <MailCheck size={18} color={colors.brand.text} />
                <AppText variant="caption" color={colors.text.secondary} style={{ flex: 1 }}>
                  {t('auth.mobileVerifyChangeInfoBanner')}
                </AppText>
              </View>

              {error ? (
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
              ) : null}

              <AppInput
                label={t('auth.mobileVerifyChangeHeader')}
                placeholder={t('auth.verifyChangeTokenPlaceholder')}
                value={tokenInput}
                onChangeText={(text) => {
                  setTokenInput(text);
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                leftIcon={<KeyRound size={18} color={colors.text.muted} />}
              />

              <AppButton
                title={t('auth.mobileVerifyChangeHeader')}
                onPress={() => performVerify(tokenInput)}
                loading={verifying}
                disabled={verifying}
                fullWidth
                size="lg"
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
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorBanner: {
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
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
