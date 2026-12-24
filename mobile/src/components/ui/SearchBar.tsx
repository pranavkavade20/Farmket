import React from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { typography } from '../../theme';
import { AppText } from './AppText';

export interface SearchBarProps {
  value: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onPress?: () => void;
  onFilterPress?: () => void;
  activeFilterCount?: number;
  editable?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onSubmit,
  onPress,
  onFilterPress,
  activeFilterCount = 0,
  editable = true,
  style,
}: SearchBarProps) {
  const { colors, radius, shadows } = useTheme();
  const { t } = useI18n();
  const resolvedPlaceholder = placeholder ?? t('marketplace.searchPlaceholderSimple');

  const inner = (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.surface,
          borderColor: colors.border.subtle,
          borderRadius: radius.search,
        },
        shadows.xs,
        style,
      ]}
    >
      <Search size={18} color={colors.text.muted} style={styles.searchIcon} />

      {editable ? (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={resolvedPlaceholder}
          placeholderTextColor={colors.text.muted}
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          accessibilityLabel={resolvedPlaceholder}
          style={[
            styles.input,
            {
              color: colors.text.primary,
              fontFamily: typography.family.sans,
            },
          ]}
        />
      ) : (
        <AppText
          variant="body"
          color={value ? colors.text.primary : colors.text.muted}
          numberOfLines={1}
          style={styles.readOnlyText}
        >
          {value || resolvedPlaceholder}
        </AppText>
      )}

      {editable && value.length > 0 && onChangeText && (
        <TouchableOpacity
          onPress={() => onChangeText('')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.clearSearchAria')}
          style={styles.clearBtn}
        >
          <X size={16} color={colors.text.muted} />
        </TouchableOpacity>
      )}

      {onFilterPress && (
        <TouchableOpacity
          onPress={onFilterPress}
          activeOpacity={0.75}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityLabel={t('marketplace.filterResultsAria')}
          style={[
            styles.filterBtn,
            {
              backgroundColor:
                activeFilterCount > 0
                  ? colors.semantic.primaryContainer
                  : colors.background.container,
            },
          ]}
        >
          <SlidersHorizontal
            size={16}
            color={activeFilterCount > 0 ? colors.brand.text : colors.text.secondary}
          />
          {activeFilterCount > 0 && (
            <View
              style={[
                styles.filterBadge,
                { backgroundColor: colors.brand.primary },
              ]}
            >
              <AppText
                variant="label"
                weight="bold"
                color={colors.text.onPrimary}
                style={styles.filterBadgeText}
              >
                {activeFilterCount}
              </AppText>
            </View>
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  if (!editable && onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} accessibilityRole="search">
        {inner}
      </TouchableOpacity>
    );
  }

  return inner;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: 16,
    paddingRight: 8,
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    minHeight: 46,
    fontSize: 14,
  },
  readOnlyText: {
    flex: 1,
  },
  clearBtn: {
    padding: 8,
  },
  filterBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginLeft: 4,
  },
  filterBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    fontSize: 9,
    lineHeight: 11,
  },
});
