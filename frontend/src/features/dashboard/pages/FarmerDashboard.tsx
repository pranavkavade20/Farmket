import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, authService } from '@/features/auth';
import { useSEO } from '@/hooks';
import {
  AppIcon,
  Badge,
  ErrorState,
  PageHeader,
  RoleBadge,
  StatCardSkeleton,
  WorkspacePage,
} from '@/components/ui';
import { KPICard } from '@/components/charts';
import { motion, useReducedMotion } from 'framer-motion';
import type { Order, DashboardStats } from '@/types';
import { orderService } from '@/features/orders';
import {
  formatCurrencyINR,
  formatNumber,
  parseNumericValue,
} from '@/lib/utils/format';
import { getFadeUpMotion } from '@/styles/motion';
import { DashboardHeroCard } from '../components/DashboardHeroCard';
import {
  DashboardQuickActions,
  type DashboardQuickAction,
} from '../components/DashboardQuickActions';
import { DashboardRecentOrders } from '../components/DashboardRecentOrders';

const FARMER_QUICK_ACTIONS: DashboardQuickAction[] = [
  {
    to: '/farmer/crops',
    label: 'Crop Tracking',
    icon: 'leaf',
    toneClass: 'bg-primary-container text-on-primary-container',
  },
  {
    to: '/farmer/prebookings',
    label: 'Pre-Bookings',
    icon: 'calendar-check',
    toneClass: 'bg-secondary-container text-on-secondary-container',
  },
  {
    to: '/dashboard/analytics',
    label: 'Analytics',
    icon: 'trending-up',
    toneClass: 'bg-warning-container text-warning',
  },
  {
    to: '/farmer/posts',
    label: 'Community Posts',
    icon: 'feed',
    toneClass: 'bg-surface-variant text-on-surface-variant',
  },
];

const FarmerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = Boolean(useReducedMotion());
  useSEO({
    title: 'Farmer Dashboard | Farmket',
    description: 'Manage your farm catalog, crops, pre-bookings, and buyer orders.',
  });

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [statsRetry, setStatsRetry] = useState(0);
  const [ordersRetry, setOrdersRetry] = useState(0);
  const [liveSyncCount, setLiveSyncCount] = useState(0);
  const [settledStatsKey, setSettledStatsKey] = useState('');
  const [settledOrdersKey, setSettledOrdersKey] = useState('');
  const [statsErrorState, setStatsErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [ordersErrorState, setOrdersErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const handleOrdersUpdated = () => {
      setLiveSyncCount((prev) => prev + 1);
    };
    window.addEventListener('farmket:orders-updated', handleOrdersUpdated);
    return () => {
      window.removeEventListener('farmket:orders-updated', handleOrdersUpdated);
    };
  }, []);

  const statsKey = `farmer-stats:${statsRetry}`;
  const ordersKey = `farmer-orders:${ordersRetry}`;
  const statsLoading = settledStatsKey !== statsKey;
  const ordersLoading = settledOrdersKey !== ordersKey;
  const statsError =
    statsErrorState?.key === statsKey ? statsErrorState.message : null;
  const ordersError =
    ordersErrorState?.key === ordersKey ? ordersErrorState.message : null;

  useEffect(() => {
    let active = true;
    authService
      .getDashboardStats()
      .then((data) => {
        if (!active) return;
        setStats(data);
        setStatsErrorState(null);
      })
      .catch(() => {
        if (!active) return;
        setStatsErrorState({
          key: statsKey,
          message: 'Could not load store metrics right now.',
        });
      })
      .finally(() => {
        if (active) setSettledStatsKey(statsKey);
      });

    return () => {
      active = false;
    };
  }, [statsKey, liveSyncCount]);

  useEffect(() => {
    let active = true;
    orderService
      .getOrders()
      .then((res) => {
        if (!active) return;
        setRecentOrders(Array.isArray(res.results) ? res.results.slice(0, 4) : []);
        setOrdersErrorState(null);
      })
      .catch(() => {
        if (!active) return;
        setOrdersErrorState({
          key: ordersKey,
          message: 'Could not fetch recent incoming orders. Please try again.',
        });
      })
      .finally(() => {
        if (active) setSettledOrdersKey(ordersKey);
      });

    return () => {
      active = false;
    };
  }, [ordersKey, liveSyncCount]);

  const displayName = user?.first_name || user?.username || 'Grower';

  return (
    <WorkspacePage>
      {/* Header */}
      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0)}>
        <PageHeader
          title={
            <>
              Welcome back, <span className="text-primary">{displayName}</span>
            </>
          }
          description="Manage your harvest catalog, monitor crop growth milestones, and fulfill buyer orders."
          badge={<RoleBadge role={user?.user_type || 'farmer'} size="sm" />}
          actions={
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              {Boolean(stats?.pending_orders && stats.pending_orders > 0) && (
                <Link
                  to="/farmer/orders"
                  className="inline-flex items-center focus-ring rounded-[var(--radius-chip)]"
                >
                  <Badge variant="pending" size="md">
                    {formatNumber(stats?.pending_orders ?? 0, 0)} pending order
                    {stats?.pending_orders === 1 ? '' : 's'}
                  </Badge>
                </Link>
              )}
              <Link
                to="/dashboard/products/new"
                className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap"
              >
                <AppIcon name="plus" size="sm" />
                <span>Add Product</span>
              </Link>
            </div>
          }
        />
      </motion.div>

      {/* Top Section: Hero Card + 4 Balanced Quick Actions */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]">
        <DashboardHeroCard
          icon="leaf"
          title="List Fresh Harvests"
          description="Publish produce listings with clear unit pricing, stock quantities, and harvest dates."
          ctaLabel="Add Product"
          ctaTo="/dashboard/products/new"
          ctaIcon="plus"
        />

        <DashboardQuickActions
          title="Quick Services"
          items={FARMER_QUICK_ACTIONS}
        />
      </div>

      {/* Store KPI Overview */}
      <div className="flex flex-col gap-[var(--space-3)] min-w-0">
        <div className="flex items-center justify-between gap-[var(--space-2)]">
          <h2 className="type-subtitle text-on-surface m-0">Store Overview</h2>
          <Link
            to="/dashboard/analytics"
            className="relative inline-flex items-center min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target whitespace-nowrap"
          >
            Sales Analytics
          </Link>
        </div>

        {statsLoading ? (
          <div
            className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]"
            aria-busy="true"
            aria-label="Loading store metrics"
          >
            {[1, 2, 3, 4].map((i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : statsError ? (
          <ErrorState
            size="sm"
            tone="error"
            title="Store Metrics Unavailable"
            description={statsError}
            retryLabel="Try Again"
            onRetry={() => setStatsRetry((n) => n + 1)}
          />
        ) : (
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]">
            <KPICard
              title="Total Orders"
              value={formatNumber(stats?.total_orders ?? 0, 0)}
              icon={<AppIcon name="bag" size="md" />}
              variant="brand"
              description="Manage incoming orders"
              delay={0.04}
              onClick={() => navigate('/farmer/orders')}
            />
            <KPICard
              title="Revenue"
              value={formatCurrencyINR(parseNumericValue(stats?.total_revenue ?? 0))}
              icon={<AppIcon name="trending-up" size="md" />}
              variant="emerald"
              description="Open revenue breakdown"
              delay={0.08}
              onClick={() => navigate('/dashboard/analytics')}
            />
            <KPICard
              title="Active Products"
              value={formatNumber(stats?.total_products ?? 0, 0)}
              icon={<AppIcon name="package" size="md" />}
              variant="purple"
              description="Manage farm listings"
              delay={0.12}
              onClick={() => navigate('/dashboard/products')}
            />
            <KPICard
              title="Pending Orders"
              value={formatNumber(stats?.pending_orders ?? 0, 0)}
              icon={<AppIcon name="clock" size="md" />}
              variant="warning"
              description={
                stats?.pending_orders ? 'Needs fulfillment review' : 'Queue cleared'
              }
              delay={0.16}
              onClick={() => navigate('/farmer/orders')}
            />
          </div>
        )}
      </div>

      {/* Recent Incoming Orders */}
      <DashboardRecentOrders
        orders={recentOrders}
        isLoading={ordersLoading}
        error={ordersError}
        onRetry={() => setOrdersRetry((n) => n + 1)}
        viewAllTo="/farmer/orders"
        getOrderHref={(id) => `/farmer/orders/${id}`}
        emptyTitle="No orders received yet"
        emptyDescription="Publish produce listings or share a harvest update in the community feed to start receiving buyer orders."
        emptyAction={{
          label: 'Add New Product',
          to: '/dashboard/products/new',
          icon: 'plus',
        }}
        delay={0.2}
      />
    </WorkspacePage>
  );
};

export default FarmerDashboard;
