import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from '../ui/AppText';
import { NotificationsModal } from '../ui/NotificationsModal';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { fetchNotifications } from '../../api/notifications';
import { ShoppingBag, Bell, MessageSquare } from 'lucide-react-native';

export interface TopBarActionsProps {
  showCart?: boolean;
  showNotifications?: boolean;
  showChat?: boolean;
}

export function TopBarActions({
  showCart = true,
  showNotifications = true,
  showChat = false,
}: TopBarActionsProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { colors } = useTheme();
  const [notificationsVisible, setNotificationsVisible] = useState(false);

  const isBuyer = user?.user_type === 'buyer' || !user;

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
    staleTime: 30000,
  });

  const unreadNotificationsCount = notifications.filter((n) => !n.is_read).length;

  return (
    <>
      <View style={styles.container}>
        {showChat && (
          <TouchableOpacity
            style={[
              styles.iconButton,
              {
                backgroundColor: colors.background.container,
                borderColor: colors.border.subtle,
              },
            ]}
            onPress={() => router.push('/(tabs)/chat')}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            activeOpacity={0.75}
            accessibilityLabel="Messages"
            accessibilityRole="button"
          >
            <MessageSquare size={20} color={colors.text.primary} strokeWidth={2} />
          </TouchableOpacity>
        )}

        {showNotifications && (
          <TouchableOpacity
            style={[
              styles.iconButton,
              {
                backgroundColor: colors.background.container,
                borderColor: colors.border.subtle,
              },
            ]}
            onPress={() => setNotificationsVisible(true)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            activeOpacity={0.75}
            accessibilityLabel={
              unreadNotificationsCount > 0
                ? `Notifications, ${unreadNotificationsCount} unread`
                : 'Notifications'
            }
            accessibilityRole="button"
          >
            <Bell size={20} color={colors.text.primary} strokeWidth={2} />
            {unreadNotificationsCount > 0 && (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: colors.status.danger,
                    borderColor: colors.background.surface,
                  },
                ]}
              >
                <AppText variant="label" weight="bold" color="#FFFFFF" style={styles.badgeText}>
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </AppText>
              </View>
            )}
          </TouchableOpacity>
        )}

        {showCart && isBuyer && (
          <TouchableOpacity
            style={[
              styles.iconButton,
              {
                backgroundColor: colors.brand.soft,
                borderColor: colors.brand.greenSoft,
              },
            ]}
            onPress={() => router.push('/cart')}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            activeOpacity={0.75}
            accessibilityLabel={`Shopping cart with ${itemCount} items`}
            accessibilityRole="button"
          >
            <ShoppingBag size={20} color={colors.brand.deep} strokeWidth={2.2} />
            {itemCount > 0 && (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: colors.brand.primary,
                    borderColor: colors.background.surface,
                  },
                ]}
              >
                <AppText
                  variant="label"
                  weight="bold"
                  color={colors.text.onPrimary}
                  style={styles.badgeText}
                >
                  {itemCount > 99 ? '99+' : itemCount}
                </AppText>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>

      <NotificationsModal
        visible={notificationsVisible}
        onClose={() => setNotificationsVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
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
});
