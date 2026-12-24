import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, authService } from '@/features/auth';
import { useSEO } from '@/hooks';
import {
  AppIcon,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  RoleBadge,
  Skeleton,
  StatCardSkeleton,
  WorkspacePage,
} from '@/components/ui';
import { KPICard } from '@/components/charts';
import { motion, useReducedMotion } from 'framer-motion';
import type { Order, DashboardStats } from '@/types';
import { orderService } from '@/features/orders';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { formatNumber } from '@/lib/utils/format';
import { getFadeUpMotion } from '@/styles/motion';
import { DashboardHeroCard } from '../components/DashboardHeroCard';
import {
  DashboardQuickActions,
  type DashboardQuickAction,
} from '../components/DashboardQuickActions';
import { DashboardRecentOrders } from '../components/DashboardRecentOrders';

const BuyerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, plural } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  useSEO({
    title: t('dashboard.buyerSeoTitle'),
    description: t('dashboard.buyerSeoDesc'),
  });

  const buyerQuickActions: DashboardQuickAction[] = [
    {
      to: '/dashboard/orders',
      label: t('dashboard.actionTrackOrders'),
      icon: 'clock',
      toneClass: 'bg-primary-container text-on-primary-container',
    },
    {
      to: '/dashboard/prebookings',
      label: t('dashboard.actionPrebookings'),
      icon: 'calendar-check',
      toneClass: 'bg-secondary-container text-on-secondary-container',
    },
    {
      to: '/marketplace',
      label: t('dashboard.actionDiscoverFarmers'),
      icon: 'search',
      toneClass: 'bg-warning-container text-warning',
    },
    {
      to: '/dashboard/profile',
      label: t('dashboard.actionProfileSettings'),
      icon: 'user',
      toneClass: 'bg-surface-variant text-on-surface-variant',
    },
  ];

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [statsRetry, setStatsRetry] = useState(0);
  const [ordersRetry, setOrdersRetry] = useState(0);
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

  const statsKey = `buyer-stats:${statsRetry}`;
  const ordersKey = `buyer-orders:${ordersRetry}`;
  const statsLoading = settledStatsKey !== statsKey;
  const ordersLoading = settledOrdersKey !== ordersKey;
  const statsError =
    statsErrorState?.key === statsKey ? statsErrorState.message : null;
  const ordersError =
    ordersErrorState?.key === ordersKey ? ordersErrorState.message : null;

  const {
    data: reservations,
    isLoading: isReservationsLoading,
    isError: isReservationsError,
    refetch: refetchReservations,
  } = useGetReservationsQuery(undefined, {
    skip: user?.user_type !== 'buyer',
  });

  const activePrebookings =
    reservations?.filter(
      (r) => r.reservation_status === 'PENDING' || r.reservation_status === 'CONFIRMED'
    ) || [];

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
          message: t('dashboard.metricsErrorMsg'),
        });
      })
      .finally(() => {
        if (active) setSettledStatsKey(statsKey);
      });

    return () => {
      active = false;
    };
  }, [statsKey, t]);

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
          message: t('dashboard.recentOrdersErrorMsg'),
        });
      })
      .finally(() => {
        if (active) setSettledOrdersKey(ordersKey);
      });

    return () => {
      active = false;
    };
  }, [ordersKey, t]);

  const displayName = user?.first_name || user?.username || t('roles.buyer');

  return (
    <WorkspacePage>
      {/* Header */}
      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0)}>
        <PageHeader
          title={
            <>
              {t('dashboard.welcomeBack', { name: displayName })}
            </>
          }
          description={t('dashboard.buyerDesc')}
          badge={<RoleBadge role={user?.user_type || 'buyer'} size="sm" />}
          actions={
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              {Boolean(stats?.pending_orders && stats.pending_orders > 0) && (
                <Link
                  to="/dashboard/orders"
                  className="inline-flex items-center focus-ring rounded-[var(--radius-chip)]"
                >
                  <Badge variant="pending" size="md">
                    {plural('dashboard.activeOrdersBadge', stats?.pending_orders ?? 0)}
                  </Badge>
                </Link>
              )}
              <Link
                to="/marketplace"
                className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap"
              >
                <AppIcon name="store" size="sm" />
                <span>{t('dashboard.browseMarketplace')}</span>
              </Link>
            </div>
          }
        />
      </motion.div>

      {/* Top Section: Hero Card + Balanced Quick Actions */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]">
        <DashboardHeroCard
          icon="bag"
          title={t('dashboard.heroExploreTitle')}
          description={t('dashboard.heroExploreDesc')}
          ctaLabel={t('dashboard.goToMarketplace')}
          ctaTo="/marketplace"
          ctaIcon="arrow-right"
        />

        <DashboardQuickActions
          title={t('dashboard.quickActions')}
          items={buyerQuickActions}
        />
      </div>

      {/* Main Grid: Recent Orders & KPI Summary */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]">
        <DashboardRecentOrders
          orders={recentOrders}
          isLoading={ordersLoading}
          error={ordersError}
          onRetry={() => setOrdersRetry((n) => n + 1)}
          viewAllTo="/dashboard/orders"
          getOrderHref={(id) => `/dashboard/orders/${id}`}
          emptyTitle={t('dashboard.noOrdersYetTitle')}
          emptyDescription={t('dashboard.noOrdersYetDesc')}
          emptyAction={{
            label: t('dashboard.browseMarketplace'),
            to: '/marketplace',
          }}
          className="min-[840px]:col-span-2"
        />

        {/* Order Statistics & Pre-Bookings Sidebar */}
        <motion.div
          {...getFadeUpMotion(shouldReduceMotion, 0.12)}
          className="flex flex-col gap-[var(--space-3)] min-w-0"
        >
          <div className="flex items-center justify-between gap-[var(--space-2)]">
            <h2 className="type-subtitle text-on-surface m-0">{t('dashboard.orderStatistics')}</h2>
            <Link
              to="/buyer/analytics"
              className="relative inline-flex items-center gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-2)] rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target whitespace-nowrap"
            >
              <span>{t('dashboard.spendAnalytics')}</span>
              <AppIcon name="arrow-right" size="sm" />
            </Link>
          </div>

          {statsLoading ? (
            <div className="flex flex-col gap-[var(--space-3)]" aria-busy="true">
              <StatCardSkeleton />
              <StatCardSkeleton />
            </div>
          ) : statsError ? (
            <ErrorState
              size="sm"
              tone="error"
              title={t('dashboard.metricsUnavailable')}
              description={statsError}
              retryLabel={t('common.tryAgain')}
              onRetry={() => setStatsRetry((n) => n + 1)}
            />
          ) : (
            <div className="flex flex-col gap-[var(--space-3)]">
              <KPICard
                title={t('dashboard.totalOrders')}
                value={formatNumber(stats?.total_orders ?? 0, 0)}
                icon={<AppIcon name="bag" size="md" />}
                variant="brand"
                description={t('dashboard.viewOrderHistory')}
                delay={0.04}
                onClick={() => navigate('/dashboard/orders')}
              />
              <KPICard
                title={t('dashboard.pendingOrders')}
                value={formatNumber(stats?.pending_orders ?? 0, 0)}
                icon={<AppIcon name="clock" size="md" />}
                variant="warning"
                description={
                  stats?.pending_orders
                    ? t('dashboard.awaitingFulfillment')
                    : t('dashboard.allOrdersFulfilled')
                }
                delay={0.08}
                onClick={() => navigate('/dashboard/orders')}
              />
            </div>
          )}

          {/* Active Pre-Bookings Card */}
          <Card
            variant="default"
            className="p-[var(--space-4)] min-[600px]:p-[var(--space-5)] space-y-[var(--space-3)] mt-[var(--space-2)]"
          >
            <div className="flex items-center justify-between gap-[var(--space-2)]">
              <div className="flex items-center gap-[var(--space-2)] min-w-0">
                <div className="h-8 w-8 rounded-[var(--radius-sm)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <AppIcon name="calendar-check" size="sm" />
                </div>
                <h3 className="type-label text-on-surface truncate m-0">
                  {t('dashboard.activePrebookings')}
                </h3>
              </div>
              <Link
                to="/dashboard/prebookings"
                className="relative inline-flex items-center min-h-[var(--size-control-h)] px-[var(--space-2)] rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target whitespace-nowrap"
              >
                {t('dashboard.viewAll')}
              </Link>
            </div>

            {isReservationsLoading ? (
              <Skeleton rounded="card" className="h-16 w-full" />
            ) : isReservationsError ? (
              <ErrorState
                size="sm"
                tone="error"
                className="border-0 p-[var(--space-3)]"
                title={t('dashboard.prebookingsLoadError')}
                retryLabel={t('common.retry')}
                onRetry={() => refetchReservations()}
              />
            ) : activePrebookings.length === 0 ? (
              <EmptyState
                size="sm"
                className="border-0 py-[var(--space-4)] px-[var(--space-2)]"
                icon={null}
                title={t('dashboard.noActivePrebookings')}
                description={t('dashboard.noActivePrebookingsDesc')}
                action={
                  <Link
                    to="/marketplace?prebookable=true"
                    className="relative inline-flex items-center gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] bg-secondary-container text-on-secondary-container type-label state focus-ring touch-target"
                  >
                    <span>{t('dashboard.explorePrebooks')}</span>
                    <AppIcon name="arrow-right" size="sm" />
                  </Link>
                }
              />
            ) : (
              <div className="space-y-[var(--space-2)]">
                {activePrebookings.slice(0, 3).map((res) => (
                  <Link
                    key={res.id}
                    to="/dashboard/prebookings"
                    className="relative p-[var(--space-3)] rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant flex items-center justify-between gap-[var(--space-2)] hover:border-outline state focus-ring min-w-0"
                  >
                    <div className="min-w-0 pr-[var(--space-2)]">
                      <p className="type-label text-on-surface truncate m-0">
                        {res.crop_name}
                      </p>
                      <p className="type-caption text-on-surface-variant truncate m-0 tabular-nums">
                        {t('dashboard.unitsBullet', {
                          qty: res.quantity_reserved,
                          unit: getUnitLabel(t, res.unit || 'unit'),
                          farmer: res.farmer_name || t('dashboard.growerFallback'),
                        })}
                      </p>
                    </div>
                    <Badge
                      variant={
                        res.reservation_status === 'CONFIRMED'
                          ? 'success'
                          : 'pending'
                      }
                      size="sm"
                    >
                      {res.reservation_status === 'CONFIRMED'
                        ? t('reservations.confirmed')
                        : t('reservations.pending')}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </motion.div>
      </div>
    </WorkspacePage>
  );
};

export default BuyerDashboard;
