import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { BottomSheet } from './BottomSheet';
import { AppText } from './AppText';
import { AppEmptyState } from './AppEmptyState';
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type Notification,
} from '../../api/notifications';
import { resolveNotificationRoute } from '../../services/pushNotifications';
import { formatDate } from '../../utils/format';
import {
  Bell,
  Package,
  Calendar,
  Sprout,
  Tag,
  CheckCheck,
  MessageSquare,
  CreditCard,
  RotateCcw,
} from 'lucide-react-native';

interface NotificationsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function NotificationsModal({
  visible,
  onClose,
}: NotificationsModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { locale, t } = useI18n();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: visible && Boolean(user),
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.setQueryData<number>(['notifications-unread-count'], 0);
    },
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const handleNotificationPress = (item: Notification) => {
    if (!item.is_read) {
      markReadMutation.mutate(item.id);
    }
    onClose();
    const targetRoute = resolveNotificationRoute(
      item.notification_type,
      item.data,
      item.title,
      user?.user_type
    );
    if (targetRoute) {
      router.push(targetRoute as any);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'order_update':
      case 'order':
        return <Package size={18} color={colors.accent.coral} />;
      case 'payment_update':
        return <CreditCard size={18} color={colors.status.successText} />;
      case 'refund_update':
        return <RotateCcw size={18} color={colors.status.warningText} />;
      case 'reservation':
        return <Calendar size={18} color={colors.brand.text} />;
      case 'stage_update':
      case 'harvest_reminder':
      case 'buyer_alert':
        return <Sprout size={18} color={colors.status.successText} />;
      case 'chat_message':
        return <MessageSquare size={18} color={colors.status.infoText} />;
      case 'price_alert':
        return <Tag size={18} color={colors.status.warningText} />;
      default:
        return <Bell size={18} color={colors.brand.text} />;
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('notifications.title')}
      subtitle={
        unreadCount > 0
          ? t('notifications.unreadUpdates', { count: unreadCount })
          : t('notifications.allCaughtUp')
      }
      headerLeft={<Bell size={20} color={colors.brand.primary} />}
      maxHeight="85%"
    >
      <View style={styles.sheetBody}>
        {unreadCount > 0 && (
          <View
            style={[
              styles.toolbarRow,
              { borderBottomColor: colors.border.subtle },
            ]}
          >
            <TouchableOpacity
              onPress={() => markAllMutation.mutate()}
              style={[
                styles.markAllButton,
                {
                  backgroundColor: colors.semantic.primaryContainer,
                  borderRadius: radius.pill,
                },
              ]}
              activeOpacity={0.75}
              disabled={markAllMutation.isPending}
            >
              <CheckCheck size={15} color={colors.semantic.onPrimaryContainer} />
              <AppText
                variant="caption"
                weight="bold"
                color={colors.semantic.onPrimaryContainer}
                style={{ marginLeft: 6 }}
              >
                {t('notifications.markAllAsRead')}
              </AppText>
            </TouchableOpacity>
          </View>
        )}

        {!user ? (
          <AppEmptyState
            icon={<Bell size={38} color={colors.brand.primary} />}
            title={t('notifications.signInTitle')}
            description={t('notifications.signInDesc')}
            actionTitle={t('auth.signInBtn')}
            onAction={() => {
              onClose();
              router.push('/(auth)/login');
            }}
          />
        ) : isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
          </View>
        ) : notifications.length === 0 ? (
          <AppEmptyState
            icon={<Bell size={38} color={colors.brand.primary} />}
            title={t('notifications.allCaughtUp')}
            description={t('notifications.allCaughtUpMobileDesc')}
            actionTitle={t('notifications.backToApp')}
            onAction={onClose}
          />
        ) : (
          <FlatList
            data={notifications}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.notificationItem,
                  {
                    borderBottomColor: colors.border.subtle,
                    backgroundColor: !item.is_read
                      ? colors.background.elevated
                      : colors.background.surface,
                  },
                ]}
                onPress={() => handleNotificationPress(item)}
                activeOpacity={0.75}
              >
                <View
                  style={[
                    styles.iconWrapper,
                    {
                      backgroundColor: !item.is_read
                        ? colors.semantic.primaryContainer
                        : colors.background.container,
                    },
                  ]}
                >
                  {getNotificationIcon(item.notification_type)}
                </View>

                <View style={styles.contentWrapper}>
                  <View style={styles.itemHeader}>
                    <AppText
                      variant="body"
                      weight={!item.is_read ? 'bold' : 'medium'}
                      numberOfLines={1}
                      style={{ flex: 1 }}
                    >
                      {item.title}
                    </AppText>
                    <AppText
                      variant="label"
                      color={colors.text.muted}
                      style={{ marginLeft: 8 }}
                    >
                      {formatDate(item.created_at, locale)}
                    </AppText>
                  </View>

                  <AppText
                    variant="caption"
                    color={colors.text.secondary}
                    numberOfLines={2}
                    style={styles.message}
                  >
                    {item.message}
                  </AppText>
                </View>

                {!item.is_read && (
                  <View
                    style={[
                      styles.unreadDot,
                      { backgroundColor: colors.brand.primary },
                    ]}
                  />
                )}
              </TouchableOpacity>
            )}
          />
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetBody: {
    height: 460,
  },
  toolbarRow: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    alignItems: 'flex-end',
  },
  markAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 20,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWrapper: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  message: {
    marginTop: 3,
    lineHeight: 18,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
