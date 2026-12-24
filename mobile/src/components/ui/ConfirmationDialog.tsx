import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableWithoutFeedback,
} from 'react-native';
import { AlertTriangle, Info } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AppText } from './AppText';
import { AppButton } from './AppButton';

export interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const { colors, radius, shadows } = useTheme();
  const { t } = useI18n();
  const resolvedConfirmLabel = confirmLabel ?? t('common.confirm');
  const resolvedCancelLabel = cancelLabel ?? t('common.cancel');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <TouchableWithoutFeedback onPress={loading ? undefined : onCancel}>
        <View style={[styles.overlay, { backgroundColor: colors.state.scrim }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.background.surface,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.dialog,
                },
                shadows.e3,
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: destructive
                      ? colors.status.dangerMuted
                      : colors.semantic.primaryContainer,
                  },
                ]}
              >
                {destructive ? (
                  <AlertTriangle size={24} color={colors.status.dangerText} />
                ) : (
                  <Info size={24} color={colors.brand.text} />
                )}
              </View>

              <AppText variant="h2" weight="bold" align="center" style={styles.title}>
                {title}
              </AppText>

              <AppText
                variant="body"
                color={colors.text.secondary}
                align="center"
                style={styles.description}
              >
                {description}
              </AppText>

              <View style={styles.actions}>
                <AppButton
                  title={resolvedCancelLabel}
                  variant="outline"
                  onPress={onCancel}
                  disabled={loading}
                  style={styles.actionBtn}
                />
                <AppButton
                  title={resolvedConfirmLabel}
                  variant={destructive ? 'danger' : 'primary'}
                  onPress={onConfirm}
                  loading={loading}
                  style={styles.actionBtn}
                />
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    marginBottom: 8,
  },
  description: {
    lineHeight: 20,
    marginBottom: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
  },
});
