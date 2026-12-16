import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { useAuth } from '@/features/auth';
import {
  useNotificationWebSocket,
  type NotificationItem,
  type NotificationWsEvent,
} from '@/hooks/useNotificationWebSocket';
import { cn } from '@/lib/utils/cn';
import { formatDate, formatRelativeTime } from '@/lib/utils/format';
import {
  AppIcon,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  type AppIconName,
} from '@/components/ui';
import { toast } from 'sonner';

const POLL_INTERVAL_MS = 60_000;
const MIN_OPEN_REFETCH_INTERVAL_MS = 10_000;

const getNotificationVisual = (
  type?: string
): { icon: AppIconName; containerClass: string } => {
  switch (type) {
    case 'chat_message':
      return {
        icon: 'chat',
        containerClass: 'bg-secondary-container text-on-secondary-container',
      };
    case 'harvest_reminder':
      return {
        icon: 'leaf',
        containerClass: 'bg-success-container text-success',
      };
    case 'buyer_alert':
      return {
        icon: 'warning',
        containerClass: 'bg-warning-container text-warning',
      };
    case 'order_update':
      return {
        icon: 'package',
        containerClass: 'bg-primary-container text-primary',
      };
    case 'payment_update':
      return {
        icon: 'credit-card',
        containerClass: 'bg-success-container text-success',
      };
    case 'refund_update':
      return {
        icon: 'refresh',
        containerClass: 'bg-warning-container text-warning',
      };
    case 'system':
    default:
      return {
        icon: 'bell',
        containerClass: 'bg-surface-variant text-on-surface-variant',
      };
  }
};

const SAFE_SEGMENT_RE = /^[A-Za-z0-9_-]+$/;

function toSafePositiveId(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

function toSafeRouteSegment(value: unknown): string | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (SAFE_SEGMENT_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return null;
}

function resolveOrderDestination(orderId: number | null, userType?: string): string {
  if (userType === 'admin') {
    return orderId ? `/dashboard/admin/orders/${orderId}` : '/dashboard/admin/orders';
  }
  if (userType === 'farmer') {
    return orderId ? `/farmer/orders/${orderId}` : '/farmer/orders';
  }
  return orderId ? `/dashboard/orders/${orderId}` : '/dashboard/orders';
}

function resolvePrebookingDestination(userType?: string): string | null {
  if (userType === 'farmer') return '/farmer/prebookings';
  if (userType === 'buyer') return '/dashboard/prebookings';
  return null;
}

function getNotificationTarget(notif: NotificationItem, userType?: string): string | null {
  const data = notif.data || {};
  const kind = typeof data.kind === 'string' ? data.kind.trim().toLowerCase() : null;
  const orderId = toSafePositiveId(data.order_id);
  const productSlugOrId =
    toSafeRouteSegment(data.product_slug) ?? toSafeRouteSegment(data.product_id);

  // 1. Prefer structured metadata (data.kind + validated IDs) over title text
  if (kind) {
    switch (kind) {
      case 'chat_message':
        return '/messages';
      case 'order_placed':
      case 'order_cancelled':
      case 'item_status':
      case 'item_delivered':
      case 'item_cancelled':
      case 'reservation_cancelled':
      case 'payment_pending':
      case 'payment_verified':
      case 'payment_failed':
      case 'cod_collected':
      case 'cod_collected_by_admin':
      case 'refund_processed':
      case 'refund_failed':
      case 'late_capture_refund':
        return resolveOrderDestination(orderId, userType);
      case 'reservation':
        return resolvePrebookingDestination(userType);
      case 'harvest_reminder':
        return userType === 'farmer'
          ? '/farmer/crops'
          : productSlugOrId
          ? `/marketplace/${productSlugOrId}`
          : '/marketplace';
      case 'waitlist':
      case 'crop_stage':
      case 'harvest_alert':
        if (userType === 'buyer') {
          return productSlugOrId ? `/marketplace/${productSlugOrId}` : '/marketplace';
        }
        return userType === 'farmer' ? '/farmer/crops' : null;
      case 'farmer_profile':
        return '/dashboard/profile';
      case 'farmer_post':
        return userType === 'farmer' ? '/farmer/posts' : null;
      default:
        break;
    }
  }

  // 2. Fallback by notification_type for legacy notifications lacking structured kind
  switch (notif.notification_type) {
    case 'chat_message':
      return '/messages';
    case 'order_update':
    case 'payment_update':
    case 'refund_update':
      return resolveOrderDestination(orderId, userType);
    case 'harvest_reminder':
      return userType === 'farmer' ? '/farmer/crops' : '/marketplace';
    case 'buyer_alert':
      if (userType === 'buyer') {
        return productSlugOrId ? `/marketplace/${productSlugOrId}` : '/marketplace';
      }
      return userType === 'farmer' ? '/farmer/crops' : null;
    case 'system': {
      const titleLower = notif.title.toLowerCase();
      if (titleLower.includes('pre-booking') || titleLower.includes('reservation')) {
        return resolvePrebookingDestination(userType);
      }
      return null;
    }
    default:
      return null;
  }
}

export default function NotificationCenter() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const navigate = useNavigate();

  const [notifState, setNotifState] = useState<{
    ownerId: number | null;
    items: NotificationItem[];
    unread: number;
  }>({ ownerId: null, items: [], unread: 0 });
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [markingIds, setMarkingIds] = useState<number[]>([]);

  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const requestSeqRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);
  const lastFetchAtRef = useRef(0);
  const isOpenRef = useRef(false);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const fetchLatestNotifications = useCallback(async () => {
    const [listRes, unreadRes] = await Promise.all([
      api.get('/notifications/'),
      api.get('/notifications/unread-count/'),
    ]);
    const items = (listRes.data?.results || listRes.data || []) as NotificationItem[];
    const count =
      typeof unreadRes.data?.unread_count === 'number'
        ? unreadRes.data.unread_count
        : items.filter((n) => !n.is_read).length;
    return { items, count };
  }, []);

  const refreshNotifications = useCallback(
    async ({ silent = false, force = false }: { silent?: boolean; force?: boolean } = {}) => {
      if (!userId) return;
      if (
        !force &&
        hasLoadedOnceRef.current &&
        Date.now() - lastFetchAtRef.current < MIN_OPEN_REFETCH_INTERVAL_MS
      ) {
        return;
      }

      const requestId = ++requestSeqRef.current;

      if (hasLoadedOnceRef.current) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      if (!silent) {
        setError(null);
      }

      try {
        const { items, count } = await fetchLatestNotifications();
        if (requestId !== requestSeqRef.current) return;
        hasLoadedOnceRef.current = true;
        lastFetchAtRef.current = Date.now();
        setNotifState({ ownerId: userId, items, unread: count });
        setError(null);
      } catch (err) {
        console.error('Failed to fetch notifications', err);
        if (requestId !== requestSeqRef.current) return;
        if (!hasLoadedOnceRef.current) {
          setError('Unable to load notifications right now.');
        } else if (!silent) {
          toast.error('Failed to refresh notifications.');
        }
      } finally {
        if (requestId === requestSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [userId, fetchLatestNotifications]
  );

  const handleWsEvent = useCallback(
    (event: NotificationWsEvent) => {
      if (!userId) return;
      if (event.type === 'notification.created') {
        const incoming = event.notification;
        setNotifState((prev) => {
          const baseItems = prev.ownerId === userId ? prev.items : [];
          if (baseItems.some((n) => n.id === incoming.id)) {
            return { ownerId: userId, items: baseItems, unread: event.unread_count };
          }
          return {
            ownerId: userId,
            items: [incoming, ...baseItems],
            unread: event.unread_count,
          };
        });
        const shouldToast =
          !isOpenRef.current &&
          (incoming.notification_type === 'order_update' ||
            incoming.notification_type === 'payment_update' ||
            incoming.notification_type === 'refund_update' ||
            incoming.data?.kind === 'waitlist');
        if (shouldToast) {
          toast.info(incoming.title, {
            description: incoming.message,
          });
        }
        if (
          incoming.notification_type === 'order_update' ||
          incoming.notification_type === 'payment_update' ||
          incoming.notification_type === 'refund_update'
        ) {
          window.dispatchEvent(new CustomEvent('farmket:orders-updated'));
        }
        return;
      }

      if (event.type === 'notification.read') {
        setNotifState((prev) => {
          const baseItems = prev.ownerId === userId ? prev.items : [];
          return {
            ownerId: userId,
            items: baseItems.map((n) =>
              n.id === event.notification_id ? { ...n, is_read: true } : n
            ),
            unread: event.unread_count,
          };
        });
        return;
      }

      if (event.type === 'notification.all_read') {
        setNotifState((prev) => {
          const baseItems = prev.ownerId === userId ? prev.items : [];
          return {
            ownerId: userId,
            items: baseItems.map((n) => ({ ...n, is_read: true })),
            unread: event.unread_count,
          };
        });
      }
    },
    [userId]
  );

  const handleWsReconnectSync = useCallback(() => {
    void refreshNotifications({ silent: true, force: true });
    window.dispatchEvent(new CustomEvent('farmket:orders-updated'));
  }, [refreshNotifications]);

  const { isConnected: isWsConnected } = useNotificationWebSocket({
    enabled: Boolean(userId),
    onEvent: handleWsEvent,
    onOpenSync: handleWsReconnectSync,
  });

  useEffect(() => {
    if (!userId) {
      hasLoadedOnceRef.current = false;
      return;
    }
    let active = true;
    const requestId = ++requestSeqRef.current;

    fetchLatestNotifications()
      .then(({ items, count }) => {
        if (!active || requestId !== requestSeqRef.current) return;
        hasLoadedOnceRef.current = true;
        lastFetchAtRef.current = Date.now();
        setNotifState({ ownerId: userId, items, unread: count });
        setError(null);
      })
      .catch((err) => {
        console.error('Failed to fetch notifications', err);
        if (active && requestId === requestSeqRef.current) {
          setError('Unable to load notifications right now.');
        }
      })
      .finally(() => {
        if (active && requestId === requestSeqRef.current) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [userId, fetchLatestNotifications]);

  // Fallback polling only while WebSocket is disconnected
  useEffect(() => {
    if (!userId || isWsConnected) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications({ silent: true, force: true });
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [userId, isWsConnected, refreshNotifications]);

  if (!user) return null;

  const notifications = notifState.ownerId === user.id ? notifState.items : [];
  const unreadCount = notifState.ownerId === user.id ? notifState.unread : 0;

  const handleOpenChange = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    if (nextOpen) {
      void refreshNotifications({ silent: true });
    }
  };

  const handleCloseFromHeader = () => {
    setIsOpen(false);
    triggerButtonRef.current?.focus();
  };

  const markAsRead = async (id: number) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.is_read || markingIds.includes(id)) return;

    setMarkingIds((prev) => [...prev, id]);
    try {
      await api.patch(`/notifications/${id}/`, { is_read: true });
      setNotifState((prev) => {
        const baseItems = prev.ownerId === user.id ? prev.items : [];
        const baseUnread = prev.ownerId === user.id ? prev.unread : 0;
        return {
          ownerId: user.id,
          items: baseItems.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
          unread: Math.max(0, baseUnread - 1),
        };
      });
    } catch (err) {
      console.error('Failed to mark notification as read', err);
      toast.error('Could not mark notification as read.');
    } finally {
      setMarkingIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const markAllAsRead = async () => {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);
    try {
      await api.post('/notifications/mark_all_read/');
      setNotifState((prev) => {
        const baseItems = prev.ownerId === user.id ? prev.items : [];
        return {
          ownerId: user.id,
          items: baseItems.map((n) => ({ ...n, is_read: true })),
          unread: 0,
        };
      });
    } catch (err) {
      console.error('Failed to mark all notifications as read', err);
      toast.error('Failed to mark all notifications as read.');
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = (notif: NotificationItem) => {
    if (!notif.is_read) {
      void markAsRead(notif.id);
    }
    const target = getNotificationTarget(notif, user.user_type);
    if (target) {
      setIsOpen(false);
      navigate(target);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger>
        <button
          ref={triggerButtonRef}
          type="button"
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
          className={cn(
            'relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center transition-standard state focus-ring touch-target cursor-pointer',
            isOpen
              ? 'bg-secondary-container text-on-secondary-container'
              : 'text-on-surface-variant hover:text-on-surface'
          )}
        >
          <AppIcon
            name="bell"
            size="nav"
            active={isOpen || unreadCount > 0}
            className={cn(!isOpen && unreadCount > 0 && 'text-on-surface')}
          />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 type-caption font-bold tabular-nums text-on-error">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" maxWidthPx={384} ariaLabel="Notifications">
        {/* Header */}
        <div className="px-4 py-3 border-b border-outline-variant bg-surface flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="type-subtitle text-on-surface m-0 truncate">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <Badge variant="info" size="sm" autoIcon={false} className="tabular-nums">
                {unreadCount} new
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="text"
                size="sm"
                onClick={markAllAsRead}
                disabled={isMarkingAll}
                leftIcon={<AppIcon name="check-circle" size="sm" />}
              >
                Mark all
              </Button>
            )}

            <IconButton
              icon="refresh"
              label="Refresh notifications"
              onClick={() => void refreshNotifications({ silent: false, force: true })}
              disabled={isLoading || isRefreshing}
              className={cn(isRefreshing && '[&_svg]:animate-spin motion-reduce:[&_svg]:animate-none')}
            />

            <IconButton
              icon="close"
              label="Close notifications"
              onClick={handleCloseFromHeader}
              className="min-[600px]:hidden -mr-1"
            />
          </div>
        </div>

        {/* Body States: Loading / Error / Empty / List */}
        <div className="max-h-[24rem] overflow-y-auto custom-scrollbar bg-surface-container flex-1 min-h-0">
          {isLoading ? (
            <div
              className="p-4 flex flex-col gap-4"
              role="status"
              aria-busy="true"
              aria-label="Loading notifications"
            >
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full shrink-0 skeleton-pulse" />
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="h-4 w-3/4 rounded-[var(--radius-xs)] skeleton-pulse" />
                    <div className="h-3 w-full rounded-[var(--radius-xs)] skeleton-pulse" />
                    <div className="h-3 w-1/3 rounded-[var(--radius-xs)] skeleton-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState
              size="sm"
              tone="error"
              title="Couldn't load notifications"
              description={error}
              onRetry={() => void refreshNotifications({ silent: false, force: true })}
              retrying={isLoading || isRefreshing}
              className="border-0 rounded-none bg-transparent"
            />
          ) : notifications.length === 0 ? (
            <EmptyState
              size="sm"
              icon={<AppIcon name="bell" size="xl" className="text-on-surface-variant" />}
              title="You're all caught up"
              description="No new notifications right now."
              className="border-0 rounded-none bg-transparent"
            />
          ) : (
            <ul className="divide-y divide-outline-variant m-0 p-0 list-none">
              {notifications.map((notif) => {
                const visual = getNotificationVisual(notif.notification_type);
                const targetPath = getNotificationTarget(notif, user.user_type);
                const isMarkingItem = markingIds.includes(notif.id);
                const relativeLabel = formatRelativeTime(notif.created_at);
                const fullDate = formatDate(notif.created_at);

                return (
                  <li
                    key={notif.id}
                    className={cn(
                      'flex items-start gap-2 transition-standard',
                      !notif.is_read ? 'bg-primary-container/25' : 'bg-surface'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleNotificationClick(notif)}
                      className="flex-1 min-w-0 flex items-start gap-3 p-4 text-left state focus-ring cursor-pointer"
                    >
                      <div
                        className={cn(
                          'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full grid place-items-center shrink-0',
                          visual.containerClass
                        )}
                        aria-hidden="true"
                      >
                        <AppIcon name={visual.icon} size="md" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4
                            className={cn(
                              'type-label leading-snug m-0',
                              !notif.is_read ? 'text-on-surface' : 'text-on-surface-variant'
                            )}
                          >
                            {notif.title}
                          </h4>
                          {targetPath && (
                            <AppIcon
                              name="chevron-right"
                              size="sm"
                              className="text-on-surface-variant shrink-0 mt-0.5"
                            />
                          )}
                        </div>

                        <p className="type-body-small text-on-surface-variant mt-1 break-words m-0">
                          {notif.message}
                        </p>

                        <span
                          title={fullDate}
                          className="type-caption text-on-surface-variant mt-1.5 block tabular-nums"
                        >
                          {relativeLabel || fullDate}
                        </span>
                      </div>
                    </button>

                    {!notif.is_read && (
                      <div className="pt-3 pr-2 shrink-0">
                        <IconButton
                          icon="check"
                          title="Mark as read"
                          label={`Mark "${notif.title}" as read`}
                          onClick={() => void markAsRead(notif.id)}
                          disabled={isMarkingItem}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
