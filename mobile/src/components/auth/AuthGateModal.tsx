import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppText, AppButton } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { Lock, LogIn, UserPlus, X } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';

interface AuthGateModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  visible,
  onClose,
  title,
  description,
}) => {
  const router = useRouter();
  const { colors, radius, shadows } = useTheme();
  const { t } = useI18n();
  const resolvedTitle = title ?? t('auth.gateDefaultTitle');
  const resolvedDescription = description ?? t('auth.gateDefaultDesc');

  const handleLogin = () => {
    onClose();
    router.push('/(auth)/login');
  };

  const handleRegister = () => {
    onClose();
    router.push('/(auth)/register');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.overlay, { backgroundColor: colors.state.scrim }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: colors.background.surface,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.dialog,
                },
                shadows.e3,
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.closeBtn,
                  { backgroundColor: colors.background.container },
                ]}
                onPress={onClose}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel={t('common.closeDialog')}
              >
                <X size={18} color={colors.text.muted} />
              </TouchableOpacity>

              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: colors.semantic.primaryContainer },
                ]}
              >
                <Lock size={26} color={colors.brand.text} />
              </View>

              <AppText variant="h2" weight="bold" align="center" style={styles.title}>
                {resolvedTitle}
              </AppText>

              <AppText
                variant="body"
                color={colors.text.secondary}
                align="center"
                style={styles.description}
              >
                {resolvedDescription}
              </AppText>

              <View style={styles.actionsContainer}>
                <AppButton
                  title={t('auth.signInBtn')}
                  fullWidth
                  leftIcon={<LogIn size={18} color={colors.text.onPrimary} />}
                  onPress={handleLogin}
                  style={{ marginBottom: 10 }}
                />

                <AppButton
                  title={t('auth.createAccountBtn')}
                  variant="outline"
                  fullWidth
                  leftIcon={<UserPlus size={18} color={colors.brand.text} />}
                  onPress={handleRegister}
                  style={{ marginBottom: 8 }}
                />

                <TouchableOpacity
                  style={styles.notNowBtn}
                  onPress={onClose}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <AppText variant="bodySmall" weight="semibold" color={colors.text.muted}>
                    {t('common.notNow')}
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export const useRequireAuth = () => {
  const { user } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [promptConfig, setPromptConfig] = useState<{
    title?: string;
    description?: string;
  }>({});

  const requireAuth = useCallback(
    (title?: string, description?: string): boolean => {
      if (user) {
        return true;
      }
      setPromptConfig({ title, description });
      setModalVisible(true);
      return false;
    },
    [user]
  );

  const AuthGateModalComponent = (
    <AuthGateModal
      visible={modalVisible}
      onClose={() => setModalVisible(false)}
      title={promptConfig.title}
      description={promptConfig.description}
    />
  );

  return {
    isAuthenticated: !!user,
    user,
    requireAuth,
    AuthGateModalComponent,
  };
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    marginTop: 6,
  },
  title: {
    marginBottom: 8,
  },
  description: {
    lineHeight: 20,
    marginBottom: 22,
    paddingHorizontal: 8,
  },
  actionsContainer: {
    width: '100%',
  },
  notNowBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
});
