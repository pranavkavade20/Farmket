import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';
import { ArrowLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightElement?: React.ReactNode;
  rightActions?: React.ReactNode;
  transparent?: boolean;
  includeSafeTop?: boolean;
}

export function AppHeader({
  title,
  subtitle,
  showBack = false,
  onBack,
  rightElement,
  rightActions,
  transparent = false,
  includeSafeTop = true,
}: AppHeaderProps) {
  const safeTopInset = useSafeTopInset();
  const router = useRouter();
  const { colors, spacing } = useTheme();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const effectiveRight = rightActions || rightElement;
  const topInset = includeSafeTop ? safeTopInset : 0;

  return (
    <View
      style={[
        styles.header,
        topInset > 0 ? { paddingTop: topInset } : undefined,
        transparent
          ? { backgroundColor: 'transparent' }
          : {
              backgroundColor: colors.background.surface,
              borderBottomWidth: 1,
              borderBottomColor: colors.border.subtle,
            },
      ]}
    >
      <View style={[styles.container, { paddingHorizontal: spacing.lg }]}>
        <View style={styles.leftContainer}>
          {showBack ? (
            <TouchableOpacity
              onPress={handleBack}
              style={[
                styles.backButton,
                { backgroundColor: colors.background.container },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.75}
              accessibilityLabel="Go back"
              accessibilityRole="button"
            >
              <ArrowLeft size={20} color={colors.text.primary} strokeWidth={2.2} />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.titleContainer}>
          <AppText
            variant="h3"
            weight="bold"
            color={colors.text.primary}
            align="center"
            numberOfLines={1}
          >
            {title}
          </AppText>
          {subtitle ? (
            <AppText
              variant="caption"
              color={colors.text.muted}
              align="center"
              numberOfLines={1}
              style={styles.subtitle}
            >
              {subtitle}
            </AppText>
          ) : null}
        </View>

        <View style={styles.rightContainer}>{effectiveRight}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    zIndex: 10,
  },
  container: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  leftContainer: {
    minWidth: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  subtitle: {
    marginTop: 2,
  },
  rightContainer: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
