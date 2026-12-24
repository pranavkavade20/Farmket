import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ShoppingBag, Bell, MessageSquare, PlusCircle } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { HeaderIconButton } from '../ui/AppHeader';
import { NotificationsModal } from '../ui/NotificationsModal';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { fetchNotifications, fetchUnreadNotificationCount } from '../../api/notifications';
import { fetchConversations } from '../../api/chat';

export interface TopBarActionsProps {
  showCart?: boolean;
  showNotifications?: boolean;
  showChat?: boolean;
  onAddPress?: () => void;
  addAccessibilityLabel?: string;
  badgeCutoutColor?: string;
  rightExtra?: React.ReactNode;
}

export function TopBarActions({
  showCart = true,
  showNotifications = true,
  showChat = false,
  onAddPress,
  addAccessibilityLabel,
  badgeCutoutColor,
  rightExtra,
}: TopBarActionsProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { colors } = useTheme();
  const { t } = useI18n();
  const [notificationsVisible, setNotificationsVisible] = useState(false);

  const isBuyer = user?.user_type === 'buyer' || !user;

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: Boolean(user && showNotifications),
    staleTime: 30000,
  });

  const { data: unreadCountFromApi } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: fetchUnreadNotificationCount,
    enabled: Boolean(user && showNotifications),
    staleTime: 30000,
  });

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: fetchConversations,
    enabled: Boolean(user && showChat),
    staleTime: 20000,
  });

  const unreadNotificationsCount =
    typeof unreadCountFromApi === 'number'
      ? unreadCountFromApi
      : notifications.filter((n) => !n.is_read).length;
  const unreadChatCount = conversations.reduce(
    (sum, c) => sum + (Number(c.unread_count) || 0),
    0
  );

  return (
    <>
      <View style={styles.container}>
        {onAddPress ? (
          <HeaderIconButton
            icon={<PlusCircle size={22} color={colors.text.primary} strokeWidth={2} />}
            onPress={onAddPress}
            accessibilityLabel={addAccessibilityLabel ?? t('common.createNew')}
          />
        ) : null}

        {showChat ? (
          <HeaderIconButton
            icon={<MessageSquare size={22} color={colors.text.primary} strokeWidth={2} />}
            onPress={() => router.push('/(tabs)/chat')}
            accessibilityLabel={
              unreadChatCount > 0
                ? t('notifications.messagesUnreadAria', { count: unreadChatCount })
                : t('nav.messages')
            }
            badgeCount={unreadChatCount}
            badgeColor={colors.status.danger}
            badgeCutoutColor={badgeCutoutColor}
          />
        ) : null}

        {showNotifications ? (
          <HeaderIconButton
            icon={<Bell size={22} color={colors.text.primary} strokeWidth={2} />}
            onPress={() => setNotificationsVisible(true)}
            accessibilityLabel={
              unreadNotificationsCount > 0
                ? t('notifications.unreadAria', { count: unreadNotificationsCount })
                : t('notifications.title')
            }
            badgeCount={unreadNotificationsCount}
            badgeColor={colors.status.danger}
            badgeCutoutColor={badgeCutoutColor}
          />
        ) : null}

        {showCart && isBuyer ? (
          <HeaderIconButton
            icon={
              <ShoppingBag
                size={22}
                color={itemCount > 0 ? colors.brand.text : colors.text.primary}
                strokeWidth={itemCount > 0 ? 2.2 : 2}
              />
            }
            onPress={() => router.push('/cart')}
            accessibilityLabel={`Shopping cart with ${itemCount} items`}
            badgeCount={itemCount}
            badgeColor={colors.brand.primary}
            badgeTextColor={colors.text.onPrimary}
            badgeCutoutColor={badgeCutoutColor}
          />
        ) : null}

        {rightExtra ? <View style={styles.extraWrap}>{rightExtra}</View> : null}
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
    gap: 2,
  },
  extraWrap: {
    marginLeft: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
