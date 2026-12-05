import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';

export interface SegmentTab {
  key?: string;
  id?: string;
  label: string;
  count?: number;
}

export interface SegmentedControlProps {
  tabs: SegmentTab[];
  activeTab: string;
  onTabChange: (key: string) => void;
  style?: ViewStyle;
}

export function SegmentedControl({
  tabs,
  activeTab,
  onTabChange,
  style,
}: SegmentedControlProps) {
  const { colors, radius, shadows } = useTheme();

  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: colors.background.container,
          borderRadius: radius.pill,
          borderColor: colors.border.subtle,
        },
        style,
      ]}
    >
      {tabs.map((tab) => {
        const tabKey = tab.key || tab.id || tab.label;
        const isActive = tabKey === activeTab;

        return (
          <TouchableOpacity
            key={tabKey}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            style={[
              styles.tab,
              { borderRadius: radius.pill },
              isActive && {
                backgroundColor: colors.background.surface,
                ...shadows.xs,
              },
            ]}
            onPress={() => onTabChange(tabKey)}
            activeOpacity={0.8}
          >
            <AppText
              variant="caption"
              weight={isActive ? 'bold' : 'medium'}
              color={isActive ? colors.text.primary : colors.text.secondary}
              numberOfLines={1}
            >
              {tab.label}
            </AppText>
            {tab.count !== undefined && tab.count > 0 && (
              <View
                style={[
                  styles.countBadge,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: isActive
                      ? colors.semantic.primaryContainer
                      : colors.background.variant,
                  },
                ]}
              >
                <AppText
                  variant="label"
                  weight="bold"
                  color={
                    isActive
                      ? colors.semantic.onPrimaryContainer
                      : colors.text.muted
                  }
                  style={styles.countText}
                >
                  {tab.count}
                </AppText>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 4,
    borderWidth: 1,
  },
  tab: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 8,
    gap: 6,
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countText: {
    fontSize: 10,
  },
});
