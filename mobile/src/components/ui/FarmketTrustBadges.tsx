import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { Leaf, Sprout, ShieldCheck } from 'lucide-react-native';

interface FarmketTrustBadgesProps {
  style?: StyleProp<ViewStyle>;
  isOrganic?: boolean;
}

export const FarmketTrustBadges: React.FC<FarmketTrustBadgesProps> = ({
  style,
  isOrganic = true,
}) => {
  const { colors, radius } = useTheme();
  const { t } = useI18n();

  const badges = [
    {
      id: 'organic',
      label: isOrganic ? t('product.badgeOrganic100') : t('product.badgePesticideSafe'),
      icon: <Leaf size={16} color={colors.brand.text} strokeWidth={2.2} />,
    },
    {
      id: 'fresh',
      label: t('product.badgeFarmFresh'),
      icon: <Sprout size={16} color={colors.brand.text} strokeWidth={2.2} />,
    },
    {
      id: 'traceable',
      label: t('product.badgeTraceable'),
      icon: <ShieldCheck size={16} color={colors.brand.text} strokeWidth={2.2} />,
    },
  ];

  return (
    <View style={[styles.container, style]}>
      {badges.map((badge) => (
        <View
          key={badge.id}
          style={[
            styles.badgeItem,
            {
              backgroundColor: colors.background.container,
              borderColor: colors.border.subtle,
              borderRadius: radius.lg,
            },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: colors.semantic.primaryContainer },
            ]}
          >
            {badge.icon}
          </View>
          <AppText
            variant="caption"
            weight="semibold"
            color={colors.text.primary}
            style={styles.label}
          >
            {badge.label}
          </AppText>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeItem: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
});
