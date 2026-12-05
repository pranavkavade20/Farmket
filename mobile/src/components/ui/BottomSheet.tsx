import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  DimensionValue,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerLeft?: React.ReactNode;
  footer?: React.ReactNode;
  maxHeight?: DimensionValue;
  children: React.ReactNode;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  headerLeft,
  footer,
  maxHeight = '88%',
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, shadows } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.keyboardRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={[styles.overlay, { backgroundColor: colors.state.scrim }]}>
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.sheet,
                  {
                    maxHeight,
                    backgroundColor: colors.background.surface,
                    borderTopLeftRadius: radius.sheet,
                    borderTopRightRadius: radius.sheet,
                    paddingBottom: Math.max(insets.bottom, 16),
                    borderTopColor: colors.border.subtle,
                  },
                  shadows.e3,
                ]}
              >
                <View style={styles.handleRow}>
                  <View
                    style={[
                      styles.handle,
                      { backgroundColor: colors.border.strong },
                    ]}
                  />
                </View>

                {(title || headerLeft) && (
                  <View
                    style={[
                      styles.header,
                      { borderBottomColor: colors.border.subtle },
                    ]}
                  >
                    <View style={styles.headerLeft}>
                      {headerLeft}
                      <View style={{ flex: 1 }}>
                        {title ? (
                          <AppText variant="h3" weight="bold" numberOfLines={1}>
                            {title}
                          </AppText>
                        ) : null}
                        {subtitle ? (
                          <AppText
                            variant="caption"
                            color={colors.text.muted}
                            numberOfLines={1}
                          >
                            {subtitle}
                          </AppText>
                        ) : null}
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={onClose}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      accessibilityLabel="Close sheet"
                      style={[
                        styles.closeBtn,
                        { backgroundColor: colors.background.container },
                      ]}
                    >
                      <X size={18} color={colors.text.secondary} />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.body}>{children}</View>

                {footer ? (
                  <View
                    style={[
                      styles.footer,
                      { borderTopColor: colors.border.subtle },
                    ]}
                  >
                    {footer}
                  </View>
                ) : null}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardRoot: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    opacity: 0.45,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    marginRight: 12,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexShrink: 1,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
  },
});
