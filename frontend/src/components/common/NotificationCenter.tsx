import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { useAuth } from '@/features/auth';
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

interface Notification {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  notification_type?: string;
}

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
    case 'system':
    default:
      return {
        icon: 'bell',
        containerClass: 'bg-surface-variant text-on-surface-variant',
      };
  }
};

function getNotificationTarget(notif: Notification, userType?: string): string | null {
  const titleLower = notif.title.toLowerCase();
  switch (notif.notification_type) {
    case 'chat_message':
      return '/messages';
    case 'harvest_reminder':
      return userType === 'farmer' ? '/farmer/crops' : '/marketplace';
    case 'buyer_alert':
      return userType === 'buyer' ? '/marketplace' : '/farmer/crops';
    case 'system':
      if (titleLower.includes('pre-booking') || titleLower.includes('reservation')) {
        return userType === 'farmer'
          ? '/farmer/prebookings'
          : userType === 'buyer'
          ? '/dashboard/prebookings'
          : null;
      }
      return null;
    default:
      return null;
  }
}

export default function NotificationCenter() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<Notification[]>([]);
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

  const fetchLatestNotifications = useCallback(async () => {
    const res = await api.get('/notifications/');
    return (res.data?.results || res.data || []) as Notification[];
  }, []);

  const refreshNotifications = useCallback(
    async ({ silent = false, force = false }: { silent?: boolean; force?: boolean } = {}) => {
      if (!user?.id) return;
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
        const items = await fetchLatestNotifications();
        if (requestId !== requestSeqRef.current) return;
        hasLoadedOnceRef.current = true;
        lastFetchAtRef.current = Date.now();
        setNotifications(items);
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
    [user?.id, fetchLatestNotifications]
  );

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const requestId = ++requestSeqRef.current;

    fetchLatestNotifications()
      .then((items) => {
        if (!active || requestId !== requestSeqRef.current) return;
        hasLoadedOnceRef.current = true;
        lastFetchAtRef.current = Date.now();
        setNotifications(items);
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

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications({ silent: true, force: true });
      }
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [user?.id, fetchLatestNotifications, refreshNotifications]);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.is_read).length;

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
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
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
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all notifications as read', err);
      toast.error('Failed to mark all notifications as read.');
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = (notif: Notification) => {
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
