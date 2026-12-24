import React from 'react';
import { View, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  VegetablesCategorySvg,
  FruitsCategorySvg,
  GrainsCategorySvg,
  DairyCategorySvg,
} from '../illustrations/ProduceIllustrations';
import { Tag, Flower, Flame } from 'lucide-react-native';

export interface CategoryCardProps {
  name: string;
  slug?: string;
  icon?: 'vegetables' | 'fruits' | 'grains' | 'dairy' | string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  active?: boolean;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({
  name,
  slug = '',
  icon,
  onPress,
  style,
  active = false,
}) => {
  const { colors, isDark, radius, shadows } = useTheme();
  const { t } = useI18n();
  const normalizedKey = (icon || slug || name).toLowerCase();

  const getCategoryTheme = () => {
    if (normalizedKey.includes('veg') || normalizedKey.includes('greens')) {
      return {
        bg: isDark ? colors.semantic.primaryContainer : colors.brand.soft,
        border: isDark ? colors.border.subtle : colors.brand.greenSoft,
        renderIcon: () => <VegetablesCategorySvg size={30} />,
      };
    }
    if (
      normalizedKey.includes('fruit') ||
      normalizedKey.includes('citrus') ||
      normalizedKey.includes('berry')
    ) {
      return {
        bg: isDark ? colors.status.warningMuted : colors.brand.yellowSoft,
        border: isDark ? colors.border.subtle : '#FDE68A',
        renderIcon: () => <FruitsCategorySvg size={30} />,
      };
    }
    if (
      normalizedKey.includes('grain') ||
      normalizedKey.includes('wheat') ||
      normalizedKey.includes('pulse') ||
      normalizedKey.includes('cereal')
    ) {
      return {
        bg: isDark ? colors.status.warningMuted : '#FEF9C3',
        border: isDark ? colors.border.subtle : '#FEF08A',
        renderIcon: () => <GrainsCategorySvg size={30} />,
      };
    }
    if (
      normalizedKey.includes('dairy') ||
      normalizedKey.includes('milk') ||
      normalizedKey.includes('animal')
    ) {
      return {
        bg: isDark ? colors.status.infoMuted : '#E0F2FE',
        border: isDark ? colors.border.subtle : '#BAE6FD',
        renderIcon: () => <DairyCategorySvg size={30} />,
      };
    }
    if (
      normalizedKey.includes('flower') ||
      normalizedKey.includes('floral') ||
      normalizedKey.includes('blossom')
    ) {
      return {
        bg: isDark ? colors.status.dangerMuted : colors.brand.coralSoft,
        border: isDark ? colors.border.subtle : '#FECACA',
        renderIcon: () => <Flower size={26} color={colors.brand.coral} strokeWidth={2.2} />,
      };
    }
    if (
      normalizedKey.includes('spice') ||
      normalizedKey.includes('cash') ||
      normalizedKey.includes('herb') ||
      normalizedKey.includes('chili')
    ) {
      return {
        bg: isDark ? colors.status.warningMuted : '#FFEDD5',
        border: isDark ? colors.border.subtle : '#FED7AA',
        renderIcon: () => <Flame size={26} color={colors.brand.coral} strokeWidth={2.2} />,
      };
    }
    return {
      bg: colors.background.surface,
      border: colors.border.subtle,
      renderIcon: () => <Tag size={24} color={colors.brand.primary} />,
    };
  };

  const categoryTheme = getCategoryTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('marketplace.browseCategoryAria', { name })}
      style={[
        styles.container,
        {
          borderRadius: radius.lg,
          backgroundColor: active
            ? colors.semantic.primaryContainer
            : categoryTheme.bg,
          borderColor: active ? colors.brand.primary : categoryTheme.border,
        },
        shadows.xs,
        style,
      ]}
    >
      <View style={styles.iconContainer}>{categoryTheme.renderIcon()}</View>
      <AppText
        variant="caption"
        weight="semibold"
        color={active ? colors.brand.text : colors.text.primary}
        numberOfLines={1}
        style={styles.label}
      >
        {name}
      </AppText>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 82,
    height: 88,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  label: {
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 14,
  },
});
