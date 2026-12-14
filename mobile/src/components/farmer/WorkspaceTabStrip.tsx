import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from '../ui/AppText';

export interface WorkspaceTabItem<T extends string = string> {
  key: T;
  label: string;
  icon: (color: string, active: boolean) => React.ReactNode;
}

export interface WorkspaceTabStripProps<T extends string> {
  tabs: WorkspaceTabItem<T>[];
  activeTab: T;
  onSelect: (key: T) => void;
}

/**
 * Instagram-inspired horizontal workspace tab bar with outline icons
 * and a primary Farmket green (#16C85A) active bottom indicator.
 */
export function WorkspaceTabStrip<T extends string>({
  tabs,
  activeTab,
  onSelect,
}: WorkspaceTabStripProps<T>) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.surface,
          borderTopColor: colors.border.subtle,
          borderBottomColor: colors.border.subtle,
        },
      ]}
      accessibilityRole="tablist"
    >
      {tabs.map((tab) => {
        const isActive = tab.key === activeTab;
        const iconColor = isActive ? colors.brand.primary : colors.text.secondary;

        return (
          <TouchableOpacity
            key={tab.key}
            onPress={() => onSelect(tab.key)}
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
            style={styles.tabButton}
          >
            <View style={styles.tabInner}>
              {tab.icon(iconColor, isActive)}
              <AppText
                variant="label"
                weight={isActive ? 'bold' : 'medium'}
                color={isActive ? colors.brand.text : colors.text.secondary}
                numberOfLines={1}
                style={styles.tabLabel}
              >
                {tab.label}
              </AppText>
            </View>
            <View
              style={[
                styles.indicator,
                {
                  backgroundColor: isActive ? colors.brand.primary : 'transparent',
                },
              ]}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  tabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 9,
  },
  tabLabel: {
    fontSize: 12,
    lineHeight: 15,
  },
  indicator: {
    width: '72%',
    height: 2.5,
    borderRadius: 2,
  },
});
