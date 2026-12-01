import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, authService } from '@/features/auth';
import { useSEO } from '@/hooks';
import {
  Badge,
  EmptyState,
  Icon,
  OrderStatusBadge,
  PageHeader,
  Skeleton,
  type IconName,
} from '@/components/ui';
import { motion, useReducedMotion } from 'framer-motion';
import type { Order, DashboardStats } from '@/types';
import { orderService } from '@/features/orders';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import { toast } from 'sonner';
import { cn } from '@/lib/utils/cn';

interface QuickActionItem {
  to: string;
  label: string;
  icon: IconName;
  toneClass: string;
}

const BUYER_QUICK_ACTIONS: QuickActionItem[] = [
  {
    to: '/dashboard/orders',
    label: 'Track Orders',
    icon: 'schedule',
    toneClass: 'bg-primary-container text-on-primary-container',
  },
  {
    to: '/dashboard/prebookings',
    label: 'Pre-Bookings',
    icon: 'event_available',
    toneClass: 'bg-secondary-container text-on-secondary-container',
  },
  {
    to: '/marketplace',
    label: 'Discover Farmers',
    icon: 'search',
    toneClass: 'bg-warning-container text-warning',
  },
  {
    to: '/dashboard/profile',
    label: 'Profile Settings',
    icon: 'person',
    toneClass: 'bg-surface-variant text-on-surface-variant',
  },
];

const BuyerDashboard = () => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  useSEO({ title: 'Buyer Dashboard', description: 'Manage your orders.' });

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const { data: reservations, isLoading: isReservationsLoading } = useGetReservationsQuery();
  const activePrebookings =
    reservations?.filter(
      (r) => r.reservation_status === 'PENDING' || r.reservation_status === 'CONFIRMED'
    ) || [];

  useEffect(() => {
    authService
      .getDashboardStats()
      .then(setStats)
      .catch(() => toast.error('Could not load dashboard stats'))
      .finally(() => setStatsLoading(false));
    orderService
      .getOrders()
      .then((res) => setRecentOrders(res.results.slice(0, 4)))
      .catch(() => {})
      .finally(() => setOrdersLoading(false));
  }, []);

  const fmt = (n: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(typeof n === 'string' ? parseFloat(n) : n);
  const fmtDate = (s: string) =>
    new Date(s).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  const motionTransition = (delay = 0) =>
    shouldReduceMotion
      ? { duration: 0 }
      : { duration: 0.24, delay, ease: [0.2, 0, 0, 1] as const };

  return (
    <div className="w-full space-y-[var(--space-6)] min-[600px]:space-y-[var(--space-8)] min-w-0">
      {/* Header */}
      <motion.div
        initial={shouldReduceMotion ? false : { y: 8 }}
        animate={{ y: 0 }}
        transition={motionTransition(0)}
      >
        <PageHeader
          title={
            <>
              Welcome back, <span className="text-primary">{user?.first_name || user?.username}</span> 👋
            </>
          }
          description="Discover fresh produce and manage your orders seamlessly."
        />
      </motion.div>

      {/* Top Section: Hero + Quick Links */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]">
        {/* Hero Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { y: 8 }}
          animate={{ y: 0 }}
          transition={motionTransition(0.05)}
          className="min-[840px]:col-span-1 rounded-[var(--radius-card)] bg-primary-container text-on-primary-container border border-outline-variant p-[var(--space-6)] flex flex-col justify-between gap-[var(--space-6)] min-w-0"
        >
          <div>
            <div className="w-[var(--size-avatar)] h-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary text-on-primary flex items-center justify-center mb-[var(--space-4)]">
              <Icon name="shopping_bag" size="sm" />
            </div>
            <h2 className="[font:var(--type-headline)] text-on-primary-container mb-[var(--space-2)] m-0">
              Explore Fresh Produce
            </h2>
            <p className="[font:var(--type-body)] text-on-primary-container m-0">
              Browse the marketplace for the best local farm products available today.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="relative w-fit inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
          >
            <span>Go to Marketplace</span>
            <Icon name="arrow_forward" size="sm" />
          </Link>
        </motion.div>

        {/* Quick Services */}
        <motion.div
          initial={shouldReduceMotion ? false : { y: 8 }}
          animate={{ y: 0 }}
          transition={motionTransition(0.08)}
          className="min-[840px]:col-span-2 flex flex-col gap-[var(--space-3)] min-w-0"
        >
          <div className="flex items-center justify-between">
            <h3 className="[font:var(--type-subtitle)] text-on-surface m-0">
              Quick Actions
            </h3>
          </div>
          <div className="grid grid-cols-2 min-[600px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)] flex-1">
            {BUYER_QUICK_ACTIONS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="relative rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex flex-col items-center justify-center gap-[var(--space-3)] text-center transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline state focus-ring touch-target min-w-0"
              >
                <div
                  className={cn(
                    'h-11 w-11 rounded-full flex items-center justify-center shrink-0',
                    item.toneClass
                  )}
                >
                  <Icon name={item.icon} />
                </div>
                <span className="[font:var(--type-label)] text-on-surface">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Main Grid: Orders & Activity */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]">
        {/* Recent Orders List */}
        <motion.div
          initial={shouldReduceMotion ? false : { y: 8 }}
          animate={{ y: 0 }}
          transition={motionTransition(0.1)}
          className="min-[840px]:col-span-2 flex flex-col gap-[var(--space-3)] min-w-0"
        >
          <div className="flex items-center justify-between gap-[var(--space-2)]">
            <h3 className="[font:var(--type-subtitle)] text-on-surface m-0">
              Recent Orders
            </h3>
            <Link
              to="/dashboard/orders"
              className="relative inline-flex items-center min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target whitespace-nowrap"
            >
              View all
            </Link>
          </div>
          <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden flex flex-col">
            {ordersLoading ? (
              <div className="divide-y divide-outline-variant">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-[var(--space-4)] px-[var(--space-4)] min-[600px]:px-[var(--space-5)] py-[var(--space-4)] min-h-[var(--size-list-row-tall)]"
                  >
                    <div className="flex items-center gap-[var(--space-3)] flex-1 min-w-0">
                      <Skeleton
                        rounded="sm"
                        className="h-[var(--size-avatar)] w-[var(--size-avatar)] shrink-0"
                      />
                      <div className="space-y-[var(--space-2)] flex-1 min-w-0">
                        <Skeleton rounded="sm" className="h-4 w-32" />
                        <Skeleton rounded="sm" className="h-3 w-20" />
                      </div>
                    </div>
                    <Skeleton rounded="chip" className="h-6 w-20 shrink-0" />
                  </div>
                ))}
              </div>
            ) : recentOrders.length === 0 ? (
              <EmptyState
                size="sm"
                className="border-0 rounded-none"
                icon={<Icon name="shopping_bag" className="w-10 h-10" />}
                title="No orders yet."
                action={
                  <Link
                    to="/marketplace"
                    className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] state focus-ring touch-target"
                  >
                    <span>Shop now</span>
                    <Icon name="arrow_forward" size="sm" />
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-outline-variant">
                {recentOrders.map((order) => (
                  <Link
                    to={`/dashboard/orders/${order.id}`}
                    key={order.id}
                    className="relative flex items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] min-[600px]:px-[var(--space-5)] py-[var(--space-3)] min-h-[var(--size-list-row-tall)] state focus-ring min-w-0"
                  >
                    <div className="flex items-center gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)] min-w-0 flex-1">
                      <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                        <Icon name="shopping_bag" size="sm" />
                      </div>
                      <div className="min-w-0">
                        <p className="[font:var(--type-subtitle)] text-on-surface truncate m-0">
                          {(order as Order & { order_number?: string }).order_number ??
                            `ORD-${String(order.id).padStart(4, '0')}`}
                        </p>
                        <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 m-0">
                          {fmtDate(order.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)] shrink-0">
                      <div className="hidden min-[600px]:block">
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <span className="[font:var(--type-label)] tabular-nums text-on-surface text-right">
                        {fmt(order.total_amount)}
                      </span>
                      <Icon
                        name="chevron_right"
                        size="sm"
                        className="text-on-surface-variant shrink-0"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        {/* Stats Overview */}
        <motion.div
          initial={shouldReduceMotion ? false : { y: 8 }}
          animate={{ y: 0 }}
          transition={motionTransition(0.12)}
          className="flex flex-col gap-[var(--space-3)] min-w-0"
        >
          <h3 className="[font:var(--type-subtitle)] text-on-surface m-0">
            Order Statistics
          </h3>
          <div className="flex flex-col gap-[var(--space-3)]">
            {[
              {
                label: 'Total Orders',
                value: stats?.total_orders,
                icon: 'shopping_bag' as IconName,
                toneClass: 'bg-primary-container text-on-primary-container',
                loading: statsLoading,
              },
              {
                label: 'Pending Orders',
                value: stats?.pending_orders,
                icon: 'schedule' as IconName,
                toneClass: 'bg-warning-container text-warning',
                loading: statsLoading,
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex items-center justify-between gap-[var(--space-3)] min-w-0"
              >
                <div className="min-w-0">
                  <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-1)] m-0">
                    {s.label}
                  </p>
                  {s.loading ? (
                    <Skeleton rounded="sm" className="h-7 w-16" />
                  ) : (
                    <p className="[font:var(--type-headline)] tabular-nums text-on-surface m-0">
                      {s.value ?? 0}
                    </p>
                  )}
                </div>
                <div
                  className={cn(
                    'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full flex items-center justify-center shrink-0',
                    s.toneClass
                  )}
                >
                  <Icon name={s.icon} size="sm" />
                </div>
              </div>
            ))}
          </div>

          {/* Active Pre-Bookings Card */}
          <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] min-[600px]:p-[var(--space-5)] space-y-[var(--space-3)] mt-[var(--space-2)] min-w-0">
            <div className="flex items-center justify-between gap-[var(--space-2)]">
              <div className="flex items-center gap-[var(--space-2)] min-w-0">
                <div className="h-8 w-8 rounded-[var(--radius-sm)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <Icon name="event_available" size="sm" />
                </div>
                <h4 className="[font:var(--type-label)] text-on-surface truncate m-0">
                  Active Pre-Bookings
                </h4>
              </div>
              <Link
                to="/dashboard/prebookings"
                className="relative inline-flex items-center min-h-[var(--size-control-h)] px-[var(--space-2)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target whitespace-nowrap"
              >
                View all
              </Link>
            </div>

            {isReservationsLoading ? (
              <Skeleton rounded="card" className="h-16 w-full" />
            ) : activePrebookings.length === 0 ? (
              <div className="text-center py-[var(--space-3)]">
                <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                  No active pre-bookings
                </p>
                <Link
                  to="/marketplace?prebookable=true"
                  className="relative inline-flex items-center gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-primary state focus-ring touch-target mt-[var(--space-1)]"
                >
                  <span>Pre-book fresh harvests</span>
                  <Icon name="arrow_forward" size="sm" />
                </Link>
              </div>
            ) : (
              <div className="space-y-[var(--space-2)]">
                {activePrebookings.slice(0, 3).map((res) => (
                  <Link
                    key={res.id}
                    to="/dashboard/prebookings"
                    className="relative p-[var(--space-3)] rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant flex items-center justify-between gap-[var(--space-2)] hover:border-outline state focus-ring min-w-0"
                  >
                    <div className="min-w-0 pr-[var(--space-2)]">
                      <p className="[font:var(--type-label)] text-on-surface truncate m-0">
                        {res.crop_name}
                      </p>
                      <p className="[font:var(--type-caption)] text-on-surface-variant truncate m-0">
                        {res.quantity_reserved} {res.unit || 'units'} • {res.farmer_name || 'Farmer'}
                      </p>
                    </div>
                    <Badge
                      variant={res.reservation_status === 'CONFIRMED' ? 'success' : 'pending'}
                      size="sm"
                    >
                      {res.reservation_status === 'CONFIRMED' ? 'Confirmed' : 'Pending'}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default BuyerDashboard;
