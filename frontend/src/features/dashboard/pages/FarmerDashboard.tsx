import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, authService } from '@/features/auth';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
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

const FarmerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, locale, plural } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  useSEO({
    title: t('farmerDashboard.seoTitle', 'Farmer Dashboard | Farmket'),
    description: t(
      'farmerDashboard.seoDesc',
      'Manage your farm catalog, crops, pre-bookings, and buyer orders.'
    ),
  });

  const quickActions = useMemo<DashboardQuickAction[]>(
    () => [
      {
        key: 'crops',
        to: '/farmer/crops',
        label: t('farmerDashboard.qaCropTracking', 'Crop Tracking'),
        icon: 'leaf',
        toneClass: 'bg-primary-container text-on-primary-container',
      },
      {
        key: 'prebookings',
        to: '/farmer/prebookings',
        label: t('farmerDashboard.qaPreBookings', 'Pre-Bookings'),
        icon: 'calendar-check',
        toneClass: 'bg-secondary-container text-on-secondary-container',
      },
      {
        key: 'analytics',
        to: '/dashboard/analytics',
        label: t('farmerDashboard.qaAnalytics', 'Analytics'),
        icon: 'trending-up',
        toneClass: 'bg-warning-container text-warning',
      },
      {
        key: 'posts',
        to: '/farmer/posts',
        label: t('farmerDashboard.qaCommunityPosts', 'Community Posts'),
        icon: 'feed',
        toneClass: 'bg-surface-variant text-on-surface-variant',
      },
    ],
    [t]
  );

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
    statsErrorState?.key === statsKey ? t(statsErrorState.message, statsErrorState.message) : null;
  const ordersError =
    ordersErrorState?.key === ordersKey ? t(ordersErrorState.message, ordersErrorState.message) : null;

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
          message: 'farmerDashboard.metricsError',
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
          message: 'farmerDashboard.recentOrdersError',
        });
      })
      .finally(() => {
        if (active) setSettledOrdersKey(ordersKey);
      });

    return () => {
      active = false;
    };
  }, [ordersKey, liveSyncCount]);

  const displayName =
    user?.first_name || user?.username || t('farmerDashboard.growerFallback', 'Grower');

  return (
    <WorkspacePage>
      {/* Header */}
      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0)}>
        <PageHeader
          title={
            <>
              {t('farmerDashboard.welcomeBack', 'Welcome back, ')}
              <span className="text-primary">{displayName}</span>
            </>
          }
          description={t(
            'farmerDashboard.subtitle',
            'Manage your harvest catalog, monitor crop growth milestones, and fulfill buyer orders.'
          )}
          badge={<RoleBadge role={user?.user_type || 'farmer'} size="sm" />}
          actions={
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              {Boolean(stats?.pending_orders && stats.pending_orders > 0) && (
                <Link
                  to="/farmer/orders"
                  className="inline-flex items-center focus-ring rounded-[var(--radius-chip)]"
                >
                  <Badge variant="pending" size="md">
                    {plural('farmerDashboard.pendingOrdersBadge', stats?.pending_orders ?? 0)}
                  </Badge>
                </Link>
              )}
              <Link
                to="/dashboard/products/new"
                className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap"
              >
                <AppIcon name="plus" size="sm" />
                <span>{t('farmerDashboard.addProduct', 'Add Product')}</span>
              </Link>
            </div>
          }
        />
      </motion.div>

      {/* Top Section: Hero Card + 4 Balanced Quick Actions */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]">
        <DashboardHeroCard
          icon="leaf"
          title={t('farmerDashboard.heroTitle', 'List Fresh Harvests')}
          description={t(
            'farmerDashboard.heroDesc',
            'Publish produce listings with clear unit pricing, stock quantities, and harvest dates.'
          )}
          ctaLabel={t('farmerDashboard.addProduct', 'Add Product')}
          ctaTo="/dashboard/products/new"
          ctaIcon="plus"
        />

        <DashboardQuickActions
          title={t('farmerDashboard.quickServices', 'Quick Services')}
          items={quickActions}
        />
      </div>

      {/* Store KPI Overview */}
      <div className="flex flex-col gap-[var(--space-3)] min-w-0">
        <div className="flex items-center justify-between gap-[var(--space-2)]">
          <h2 className="type-subtitle text-on-surface m-0">
            {t('farmerDashboard.storeOverview', 'Store Overview')}
          </h2>
          <Link
            to="/dashboard/analytics"
            className="relative inline-flex items-center min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target whitespace-nowrap"
          >
            {t('farmerDashboard.salesAnalytics', 'Sales Analytics')}
          </Link>
        </div>

        {statsLoading ? (
          <div
            className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]"
            aria-busy="true"
            aria-label={t('farmerDashboard.loadingMetricsAria', 'Loading store metrics')}
          >
            {[1, 2, 3, 4].map((i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : statsError ? (
          <ErrorState
            size="sm"
            tone="error"
            title={t('farmerDashboard.metricsUnavailable', 'Store Metrics Unavailable')}
            description={statsError}
            retryLabel={t('common.tryAgain', 'Try Again')}
            onRetry={() => setStatsRetry((n) => n + 1)}
          />
        ) : (
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]">
            <KPICard
              title={t('farmerDashboard.kpiTotalOrders', 'Total Orders')}
              value={formatNumber(stats?.total_orders ?? 0, 0)}
              icon={<AppIcon name="bag" size="md" />}
              variant="brand"
              description={t('farmerDashboard.kpiTotalOrdersDesc', 'Manage incoming orders')}
              delay={0.04}
              onClick={() => navigate('/farmer/orders')}
            />
            <KPICard
              title={t('farmerDashboard.kpiRevenue', 'Revenue')}
              value={formatCurrencyINR(parseNumericValue(stats?.total_revenue ?? 0), { locale })}
              icon={<AppIcon name="trending-up" size="md" />}
              variant="emerald"
              description={t('farmerDashboard.kpiRevenueDesc', 'Open revenue breakdown')}
              delay={0.08}
              onClick={() => navigate('/dashboard/analytics')}
            />
            <KPICard
              title={t('farmerDashboard.kpiActiveProducts', 'Active Products')}
              value={formatNumber(stats?.total_products ?? 0, 0)}
              icon={<AppIcon name="package" size="md" />}
              variant="purple"
              description={t('farmerDashboard.kpiActiveProductsDesc', 'Manage farm listings')}
              delay={0.12}
              onClick={() => navigate('/dashboard/products')}
            />
            <KPICard
              title={t('farmerDashboard.kpiPendingOrders', 'Pending Orders')}
              value={formatNumber(stats?.pending_orders ?? 0, 0)}
              icon={<AppIcon name="clock" size="md" />}
              variant="warning"
              description={
                stats?.pending_orders
                  ? t('farmerDashboard.kpiNeedsReview', 'Needs fulfillment review')
                  : t('farmerDashboard.kpiQueueCleared', 'Queue cleared')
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
        emptyTitle={t('farmerDashboard.emptyOrdersTitle', 'No orders received yet')}
        emptyDescription={t(
          'farmerDashboard.emptyOrdersDesc',
          'Publish produce listings or share a harvest update in the community feed to start receiving buyer orders.'
        )}
        emptyAction={{
          label: t('farmerDashboard.addNewProduct', 'Add New Product'),
          to: '/dashboard/products/new',
          icon: 'plus',
        }}
        delay={0.2}
      />
    </WorkspacePage>
  );
};

export default FarmerDashboard;
