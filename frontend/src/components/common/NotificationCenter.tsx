import { useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { Icon, type IconName } from '@/components/ui/Icon';

interface Notification {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  notification_type?: string;
}

const getNotificationVisual = (
  type?: string
): { icon: IconName; containerClass: string } => {
  switch (type) {
    case 'chat_message':
      return {
        icon: 'chat',
        containerClass: 'bg-secondary-container text-on-secondary-container',
      };
    case 'harvest_reminder':
      return {
        icon: 'eco',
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
        icon: 'notifications',
        containerClass: 'bg-surface-variant text-on-surface-variant',
      };
  }
};

export default function NotificationCenter() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const fetchLatestNotifications = async () => {
    const res = await api.get('/notifications/');
    return (res.data?.results || res.data || []) as Notification[];
  };

  useEffect(() => {
    let active = true;
    fetchLatestNotifications()
      .then((items) => {
        if (!active) return;
        setNotifications(items);
        setError(null);
      })
      .catch((e) => {
        console.error('Failed to fetch notifications', e);
        if (active) setError('Unable to load notifications right now.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleRetry = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const items = await fetchLatestNotifications();
      setNotifications(items);
    } catch (e) {
      console.error('Failed to fetch notifications', e);
      setError('Unable to load notifications right now.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllAsRead = async () => {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);
    try {
      await api.post('/notifications/mark_all_read/');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (e) {
      console.error('Failed to mark all as read', e);
    } finally {
      setIsMarkingAll(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={cn(
          'relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center transition-colors state focus-ring touch-target cursor-pointer',
          isOpen
            ? 'bg-secondary-container text-on-secondary-container'
            : 'text-on-surface-variant hover:text-on-surface'
        )}
      >
        <Icon name="notifications" filled={isOpen} />
        {unreadCount > 0 && (
          <span
            style={{ font: 'var(--type-caption)', fontWeight: 700 }}
            className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-on-error"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="max-[599px]:fixed max-[599px]:inset-x-4 max-[599px]:top-[calc(var(--size-topbar-h)+var(--space-2))] min-[600px]:absolute min-[600px]:right-0 min-[600px]:top-full min-[600px]:mt-2 min-[600px]:w-96 bg-surface-container rounded-[var(--radius-lg)] shadow-e2 border border-outline-variant z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-outline-variant bg-surface flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="order-1 flex items-center gap-2 min-w-0">
              <h3 style={{ font: 'var(--type-subtitle)' }} className="text-on-surface">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span
                  style={{ font: 'var(--type-caption)', fontWeight: 500 }}
                  className="bg-secondary-container text-on-secondary-container h-6 px-2 rounded-[var(--radius-chip)] inline-flex items-center shrink-0"
                >
                  {unreadCount} new
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Close notifications"
              className="order-2 min-[600px]:hidden h-[var(--size-control-h)] w-[var(--size-control-h)] -mr-2 rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target cursor-pointer"
            >
              <Icon name="close" />
            </button>

            {unreadCount > 0 && (
              <div className="order-3 min-[600px]:order-2 w-full min-[600px]:w-auto flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={markAllAsRead}
                  disabled={isMarkingAll}
                  style={{ font: 'var(--type-label)' }}
                  className="inline-flex items-center gap-1.5 h-[var(--size-chip-h)] px-3 -mr-2 min-[600px]:mr-0 rounded-[var(--radius-button)] text-primary state focus-ring touch-target disabled:opacity-[var(--state-disabled)] disabled:pointer-events-none cursor-pointer"
                >
                  <Icon name="check_circle" size="sm" />
                  <span>Mark all read</span>
                </button>
              </div>
            )}
          </div>

          {/* Body States: Loading / Error / Empty / List */}
          <div className="max-h-[24rem] overflow-y-auto custom-scrollbar bg-surface-container">
            {isLoading ? (
              <div className="p-4 flex flex-col gap-4" role="status" aria-busy="true" aria-label="Loading notifications">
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
              <div className="flex flex-col items-center justify-center py-10 px-6 text-center gap-3">
                <Icon name="error" className="w-12 h-12 text-error" />
                <div>
                  <p style={{ font: 'var(--type-subtitle)' }} className="text-on-surface">
                    Something went wrong
                  </p>
                  <p style={{ font: 'var(--type-body)' }} className="text-on-surface-variant mt-1 line-clamp-2">
                    {error}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetry}
                  style={{ font: 'var(--type-label)' }}
                  className="inline-flex items-center justify-center h-[var(--size-control-h)] px-6 rounded-[var(--radius-button)] bg-primary text-on-primary state focus-ring touch-target cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-6 text-center gap-3">
                <Icon name="notifications" className="w-12 h-12 text-on-surface-variant" />
                <div>
                  <p style={{ font: 'var(--type-subtitle)' }} className="text-on-surface">
                    You&apos;re all caught up!
                  </p>
                  <p style={{ font: 'var(--type-body)' }} className="text-on-surface-variant mt-1 line-clamp-2">
                    No new notifications right now.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-outline-variant">
                {notifications.map((notif) => {
                  const visual = getNotificationVisual(notif.notification_type);
                  return (
                    <div
                      key={notif.id}
                      className={cn(
                        'p-4 transition-colors',
                        !notif.is_read ? 'bg-primary-container/30' : 'bg-surface'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full grid place-items-center shrink-0',
                            visual.containerClass
                          )}
                        >
                          <Icon name={visual.icon} size="sm" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4
                              style={{ font: 'var(--type-label)' }}
                              className={cn(
                                'leading-snug',
                                !notif.is_read ? 'text-on-surface' : 'text-on-surface-variant'
                              )}
                            >
                              {notif.title}
                            </h4>
                            {!notif.is_read && (
                              <span
                                className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0"
                                aria-label="Unread notification"
                              />
                            )}
                          </div>
                          <p
                            style={{ font: 'var(--type-body)' }}
                            className="text-on-surface-variant mt-1 break-words"
                          >
                            {notif.message}
                          </p>
                          <span
                            style={{ font: 'var(--type-caption)' }}
                            className="text-on-surface-variant mt-2 block"
                          >
                            {new Date(notif.created_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
