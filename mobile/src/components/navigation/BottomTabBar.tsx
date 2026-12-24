import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { fetchConversations } from '../../api/chat';
import { getDashboardStatsApi } from '../../api/auth';
import { AppText } from '../ui/AppText';
import { Avatar } from '../ui/Avatar';
import {
  Home,
  Store,
  Package,
  ClipboardList,
  MessageSquare,
  User,
  LayoutDashboard,
} from 'lucide-react-native';

type BottomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

const BUYER_TABS = new Set(['index', 'search', 'orders', 'chat', 'profile']);
const FARMER_TABS = new Set([
  'index',
  'farmer-products',
  'orders',
  'chat',
  'profile',
]);

export function BottomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, shadows } = useTheme();
  const { user } = useAuth();
  const { t } = useI18n();
  const isFarmer = user?.user_type === 'farmer';

  // Fetch unread chat count for authenticated users
  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: fetchConversations,
    enabled: Boolean(user),
    staleTime: 20000,
  });

  // Fetch pending orders count for Farmer Orders badge
  const { data: dashboardStats } = useQuery({
    queryKey: ['dashboard-stats', user?.id],
    queryFn: getDashboardStatsApi,
    enabled: Boolean(user && isFarmer),
    staleTime: 30000,
  });

  const unreadChatCount = conversations.reduce(
    (sum, c) => sum + (Number(c.unread_count) || 0),
    0
  );
  const pendingOrdersCount = isFarmer
    ? Number(dashboardStats?.pending_orders || 0)
    : 0;

  const allowedTabs = isFarmer ? FARMER_TABS : BUYER_TABS;
  const visibleRoutes = state.routes.filter((route) => allowedTabs.has(route.name));

  const renderIcon = (routeName: string, focused: boolean, iconColor: string) => {
    const strokeWidth = focused ? 2.3 : 1.8;
    const size = 21;

    switch (routeName) {
      case 'index':
        return <Home size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'farmer-dashboard':
        return (
          <LayoutDashboard
            size={size}
            color={iconColor}
            strokeWidth={strokeWidth}
          />
        );
      case 'search':
        return <Store size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'farmer-products':
        return <Package size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'orders':
        return (
          <ClipboardList
            size={size}
            color={iconColor}
            strokeWidth={strokeWidth}
          />
        );
      case 'chat':
        return (
          <MessageSquare
            size={size}
            color={iconColor}
            strokeWidth={strokeWidth}
          />
        );
      case 'profile':
      default:
        if (isFarmer && user?.profile_picture) {
          return (
            <View
              style={[
                styles.avatarTabRing,
                {
                  borderColor: focused ? colors.brand.primary : colors.border.subtle,
                },
              ]}
            >
              <Avatar
                src={user.profile_picture}
                name={user.first_name || user.username || 'Farmer'}
                size={21}
              />
            </View>
          );
        }
        return <User size={size} color={iconColor} strokeWidth={strokeWidth} />;
    }
  };

  const getLabel = (routeName: string, fallbackTitle?: string) => {
    switch (routeName) {
      case 'index':
        return t('nav.home');
      case 'farmer-dashboard':
        return t('nav.dashboard');
      case 'search':
        return t('nav.marketplace');
      case 'farmer-products':
        return t('nav.products');
      case 'orders':
        return t('nav.orders');
      case 'chat':
        return t('nav.chat');
      case 'profile':
        return t('nav.profileTab');
      default:
        return fallbackTitle || routeName;
    }
  };

  const getBadgeCount = (routeName: string): number => {
    if (routeName === 'chat') return unreadChatCount;
    if (routeName === 'orders' && isFarmer) return pendingOrdersCount;
    return 0;
  };

  const activeIconColor = isFarmer ? colors.brand.primary : colors.brand.text;
  const activeLabelColor = colors.brand.text; // #075E45 light / #16C85A dark (high-contrast accessible label)
  const inactiveColor = colors.text.secondary;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background.surface,
          borderTopColor: colors.border.subtle,
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 10 : 8),
        },
        shadows.card,
      ]}
    >
      {visibleRoutes.map((route) => {
        const descriptor = descriptors[route.key];
        const options = descriptor?.options;
        const routeIndex = state.routes.findIndex((r) => r.key === route.key);
        const isFocused = state.index === routeIndex;
        const label = getLabel(route.name, options?.title);
        const badgeCount = getBadgeCount(route.name);

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        const iconColor = isFocused ? activeIconColor : inactiveColor;
        const labelColor = isFocused ? activeLabelColor : inactiveColor;

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options?.tabBarAccessibilityLabel || label}
            onPress={onPress}
            onLongPress={onLongPress}
            activeOpacity={0.75}
            style={styles.tabItem}
          >
            <View
              style={[
                styles.pill,
                { borderRadius: 12 },
                isFocused && {
                  backgroundColor: colors.semantic.secondaryContainer,
                },
              ]}
            >
              {renderIcon(route.name, isFocused, iconColor)}
              {badgeCount > 0 && (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: colors.status.danger,
                      borderColor: colors.background.surface,
                    },
                  ]}
                >
                  <AppText
                    variant="label"
                    weight="bold"
                    color="#FFFFFF"
                    style={styles.badgeText}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </AppText>
                </View>
              )}
            </View>
            <AppText
              variant="label"
              weight={isFocused ? 'bold' : 'medium'}
              color={labelColor}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={styles.label}
            >
              {label}
            </AppText>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    minWidth: 56,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 12,
  },
  avatarTabRing: {
    padding: 1.5,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  badgeText: {
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 0,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    marginTop: 3,
    letterSpacing: 0.1,
  },
});
