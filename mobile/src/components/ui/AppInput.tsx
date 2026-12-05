import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TextInputProps,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { typography } from '../../theme';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';
import { Eye, EyeOff, XCircle } from 'lucide-react-native';

export interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  containerStyle?: ViewStyle;
}

export function AppInput({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  clearable = false,
  onClear,
  secureTextEntry,
  style,
  containerStyle,
  value,
  onChangeText,
  editable = true,
  multiline = false,
  ...props
}: AppInputProps) {
  const { colors, spacing, radius } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(!secureTextEntry);

  const hasValue = Boolean(value && value.length > 0);

  const getBorderColor = () => {
    if (error) return colors.status.danger;
    if (isFocused) return colors.brand.primary;
    return colors.border.subtle;
  };

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else if (onChangeText) {
      onChangeText('');
    }
  };

  return (
    <View style={[{ marginBottom: spacing.lg }, containerStyle]}>
      {label && (
        <AppText
          variant="label"
          weight="semibold"
          color={error ? colors.status.dangerText : colors.text.secondary}
          style={styles.label}
        >
          {label}
        </AppText>
      )}

      <View
        style={[
          styles.inputContainer,
          multiline && styles.inputContainerMultiline,
          {
            borderRadius: radius.input,
            borderColor: getBorderColor(),
            backgroundColor: error
              ? colors.status.dangerMuted
              : editable
              ? colors.background.surface
              : colors.background.container,
          },
        ]}
      >
        {leftIcon && <View style={styles.leftIcon}>{leftIcon}</View>}

        <TextInput
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            {
              fontFamily: typography.family.sans,
              color: editable ? colors.text.primary : colors.text.muted,
            },
            style,
          ]}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          multiline={multiline}
          placeholderTextColor={colors.text.muted}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          secureTextEntry={secureTextEntry && !isPasswordVisible}
          accessibilityLabel={props.accessibilityLabel || label || props.placeholder}
          {...props}
        />

        {clearable && hasValue && editable && (
          <TouchableOpacity
            style={styles.actionIcon}
            onPress={handleClear}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Clear input"
          >
            <XCircle size={18} color={colors.text.muted} />
          </TouchableOpacity>
        )}

        {secureTextEntry ? (
          <TouchableOpacity
            style={styles.actionIcon}
            onPress={() => setIsPasswordVisible(!isPasswordVisible)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
          >
            {isPasswordVisible ? (
              <EyeOff size={20} color={colors.text.muted} />
            ) : (
              <Eye size={20} color={colors.text.muted} />
            )}
          </TouchableOpacity>
        ) : rightIcon ? (
          <View style={styles.actionIcon}>{rightIcon}</View>
        ) : null}
      </View>

      {error ? (
        <AppText
          variant="caption"
          color={colors.status.dangerText}
          style={styles.helper}
        >
          {error}
        </AppText>
      ) : helperText ? (
        <AppText
          variant="caption"
          color={colors.text.muted}
          style={styles.helper}
        >
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    minHeight: 50,
  },
  inputContainerMultiline: {
    alignItems: 'flex-start',
    paddingVertical: 10,
    minHeight: 96,
  },
  input: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  inputMultiline: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  leftIcon: {
    paddingLeft: 14,
  },
  actionIcon: {
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  helper: {
    marginTop: 4,
  },
});
