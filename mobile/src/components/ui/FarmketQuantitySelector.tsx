import React from 'react';
import { View, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getUnitLabel } from '../../i18n/labels';
import { Minus, Plus } from 'lucide-react-native';

interface FarmketQuantitySelectorProps {
  quantity: number;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  onChange: (qty: number) => void;
  style?: StyleProp<ViewStyle>;
}

export const FarmketQuantitySelector: React.FC<FarmketQuantitySelectorProps> = ({
  quantity,
  unit = 'kg',
  min = 1,
  max = 99,
  step = 1,
  onChange,
  style,
}) => {
  const { colors, radius } = useTheme();
  const { t } = useI18n();
  const displayUnit = getUnitLabel(t, unit);

  const handleDecrement = () => {
    if (quantity > min) {
      onChange(Math.max(min, quantity - step));
    }
  };

  const handleIncrement = () => {
    if (quantity < max) {
      onChange(Math.min(max, quantity + step));
    }
  };

  return (
    <View style={[styles.wrapper, style]}>
      <AppText
        variant="bodySmall"
        weight="bold"
        color={colors.text.primary}
        style={styles.title}
      >
        {t('common.selectQuantity')}
      </AppText>

      <View
        style={[
          styles.selectorRow,
          {
            backgroundColor: colors.background.container,
            borderRadius: radius.pill,
            borderColor: colors.border.subtle,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.stepBtn,
            {
              backgroundColor: colors.background.surface,
              borderColor: colors.border.subtle,
            },
            quantity <= min && styles.stepBtnDisabled,
          ]}
          onPress={handleDecrement}
          disabled={quantity <= min}
          activeOpacity={0.7}
          accessibilityLabel={t('common.decreaseQtyAria')}
        >
          <Minus
            size={18}
            color={quantity <= min ? colors.text.muted : colors.text.primary}
            strokeWidth={2.4}
          />
        </TouchableOpacity>

        <View style={styles.quantityDisplay}>
          <AppText
            variant="h2"
            weight="bold"
            color={colors.text.primary}
            tabularNums
          >
            {quantity}{' '}
            <AppText
              variant="body"
              weight="medium"
              color={colors.text.secondary}
            >
              {displayUnit}
            </AppText>
          </AppText>
        </View>

        <TouchableOpacity
          style={[
            styles.stepBtn,
            {
              backgroundColor: colors.background.surface,
              borderColor: colors.border.subtle,
            },
            quantity >= max && styles.stepBtnDisabled,
          ]}
          onPress={handleIncrement}
          disabled={quantity >= max}
          activeOpacity={0.7}
          accessibilityLabel={t('common.increaseQtyAria')}
        >
          <Plus
            size={18}
            color={quantity >= max ? colors.text.muted : colors.text.primary}
            strokeWidth={2.4}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 12,
  },
  title: {
    marginBottom: 8,
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderWidth: 1,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stepBtnDisabled: {
    opacity: 0.45,
  },
  quantityDisplay: {
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
