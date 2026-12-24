import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AppIcon, Badge, Button, ErrorState, PageHeader, WorkspacePage } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { chatService } from '@/features/chat/services/chatService';
import { orderService } from '@/features/orders';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { getOrderStatusLabel } from '@/i18n/labels';
import { extractApiErrorMessage, formatCurrencyINR, parseNumericValue } from '@/lib/utils';
import type { Order } from '@/types';
import { OrderStatsStrip, type OrderStatItem } from '../components/OrderStatsStrip';
import { OrdersFilterBar } from '../components/OrdersFilterBar';
import { OrderTable } from '../components/OrderTable';
import {
  computeOrderStats,
  countOrdersByTab,
  filterOrders,
  ORDER_FILTER_TABS,
  type OrderFilterTab,
} from '../utils/orderHelpers';

const Orders: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, locale } = useI18n();
  const isFarmer = user?.user_type === 'farmer';
  const isAdmin = user?.user_type === 'admin';

  useSEO({
    title: isAdmin
      ? t('orders.seoTitleAdmin', 'Platform Orders & Refunds | Farmket')
      : isFarmer
      ? t('orders.seoTitleFarmer', 'Received Orders | Farmket')
      : t('orders.seoTitleBuyer', 'My Orders | Farmket'),
    description: isAdmin
      ? t('orders.seoDescAdmin', 'Monitor platform orders, COD settlement status, and failed refund retries.')
      : isFarmer
      ? t('orders.seoDescFarmer', 'Manage, accept, and fulfill incoming orders from your buyers on Farmket.')
      : t('orders.seoDescBuyer', 'Track your Farmket purchases and delivery status.'),
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [retryCount, setRetryCount] = useState(0);
  const [settledKey, setSettledKey] = useState('');
  const [fetchErrorState, setFetchErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<OrderFilterTab>('all');
  const [failedRefundsOnly, setFailedRefundsOnly] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);
  const [liveSyncCount, setLiveSyncCount] = useState(0);

  const requestKey = `orders:${user?.id ?? 'guest'}:${failedRefundsOnly ? 'rf_failed' : 'all'}:${retryCount}`;
  const loading = settledKey !== requestKey;
  const fetchError =
    fetchErrorState?.key === requestKey ? fetchErrorState.message : null;

  useEffect(() => {
    const handleOrdersUpdated = () => {
      setLiveSyncCount((prev) => prev + 1);
    };
    window.addEventListener('farmket:orders-updated', handleOrdersUpdated);
    return () => {
      window.removeEventListener('farmket:orders-updated', handleOrdersUpdated);
    };
  }, []);

  const searchQuery = searchParams.get('search') ?? '';
  const setSearchQuery = useCallback(
    (value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set('search', value);
          else next.delete('search');
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    let cancelled = false;

    const loadOrders = async () => {
      try {
        const res = await orderService.getOrders(
          isAdmin && failedRefundsOnly ? { refund_status: 'failed' } : undefined
        );
        if (!cancelled) {
          setOrders(res.results || []);
          setFetchErrorState(null);
        }
      } catch (err) {
        if (!cancelled) {
          const message = extractApiErrorMessage(err, t('orders.loadErrorFallback', 'Failed to load orders.'));
          setFetchErrorState({ key: requestKey, message });
          toast.error(message);
        }
      } finally {
        if (!cancelled) {
          setSettledKey(requestKey);
        }
      }
    };

    void loadOrders();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, isAdmin, failedRefundsOnly, liveSyncCount]);

  const handleItemTransition = async (
    itemId: number,
    newStatus: string,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    setUpdatingItemId(itemId);
    try {
      await orderService.updateItemStatus(itemId, newStatus);
      toast.success(
        newStatus === 'processing'
          ? t('orders.itemAcceptedToast', 'Order accepted and marked for fulfillment.')
          : newStatus === 'shipped'
          ? t('orders.itemShippedToast', 'Item marked as shipped.')
          : newStatus === 'delivered'
          ? t('orders.itemDeliveredToast', 'Delivery confirmed.')
          : t('orders.itemUpdatedToast', { status: getOrderStatusLabel(t, newStatus) })
      );
      setRetryCount((prev) => prev + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('orders.itemUpdateError', 'Failed to update item status.')));
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleStartChat = async (targetUserId?: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!targetUserId) {
      navigate('/messages');
      return;
    }
    try {
      const conv = await chatService.getOrCreateConversation(targetUserId);
      navigate(`/messages?conversation=${conv.id}`);
    } catch {
      navigate(`/messages?user=${targetUserId}`);
    }
  };

  const stats = useMemo(() => computeOrderStats(orders), [orders]);
  const tabCounts = useMemo(() => countOrdersByTab(orders), [orders]);
  const filteredOrders = useMemo(
    () => filterOrders(orders, activeTab, searchQuery),
    [orders, activeTab, searchQuery]
  );

  const farmerMetricItems = useMemo<OrderStatItem[]>(
    () => [
      {
        key: 'total',
        title: t('orders.kpiTotalOrders', 'Total Orders'),
        value: stats.total,
        icon: 'bag',
        variant: 'brand',
        onClick: () => setActiveTab('all'),
      },
      {
        key: 'needs_action',
        title: t('orders.kpiNeedsAction', 'Needs Action'),
        value: stats.pending,
        icon: 'clock',
        variant: 'warning',
        onClick: () => setActiveTab('pending'),
      },
      {
        key: 'fulfilling',
        title: t('orders.kpiFulfilling', 'Fulfilling'),
        value: stats.processing,
        icon: 'truck',
        variant: 'info',
        onClick: () => setActiveTab('processing'),
      },
      {
        key: 'delivered_revenue',
        title: t('orders.kpiDeliveredRevenue', 'Delivered Revenue'),
        value: formatCurrencyINR(stats.deliveredRevenue, { locale }),
        icon: 'trending-up',
        variant: 'emerald',
        onClick: () => setActiveTab('delivered'),
      },
    ],
    [stats, t, locale]
  );

  const failedRefundOrdersCount = useMemo(
    () => orders.filter((o) => o.refunds?.some((r) => r.status === 'failed')).length,
    [orders]
  );

  const settledRevenueTotal = useMemo(
    () =>
      orders.reduce((sum, o) => {
        if (
          o.status === 'delivered' &&
          ['paid', 'partially_refunded'].includes(
            (o.payment_status || '').toLowerCase()
          )
        ) {
          return sum + Math.max(0, parseNumericValue(o.total_amount) - parseNumericValue(o.refunded_amount));
        }
        return sum;
      }, 0),
    [orders]
  );

  const adminMetricItems = useMemo<OrderStatItem[]>(
    () => [
      {
        key: 'loaded',
        title: t('orders.kpiLoadedOrders', 'Loaded Orders'),
        value: orders.length,
        icon: 'bag',
        variant: 'brand',
        onClick: () => {
          setFailedRefundsOnly(false);
          setActiveTab('all');
        },
      },
      {
        key: 'failed_refunds',
        title: t('orders.kpiFailedRefunds', 'Failed Refunds'),
        value: failedRefundOrdersCount,
        icon: 'alert-circle',
        variant: 'warning',
        onClick: () => setFailedRefundsOnly((prev) => !prev),
      },
      {
        key: 'awaiting_payment',
        title: t('orders.kpiAwaitingPayment', 'Awaiting Payment'),
        value: orders.filter((o) => ['pending_payment', 'failed'].includes(o.payment_status || '')).length,
        icon: 'credit-card',
        variant: 'info',
        onClick: () => setActiveTab('pending'),
      },
      {
        key: 'net_revenue',
        title: t('orders.kpiNetRevenue', 'Verified Net Revenue'),
        value: formatCurrencyINR(settledRevenueTotal, { locale }),
        icon: 'trending-up',
        variant: 'emerald',
        onClick: () => setActiveTab('delivered'),
      },
    ],
    [orders, failedRefundOrdersCount, settledRevenueTotal, t, locale]
  );

  const filterTabs = useMemo(
    () =>
      ORDER_FILTER_TABS.map((tab) => ({
        key: tab,
        label: tab === 'all' ? t('common.all', 'All') : getOrderStatusLabel(t, tab),
        count: tabCounts[tab],
      })),
    [tabCounts, t]
  );

  const detailUrlPrefix = isAdmin
    ? '/dashboard/admin/orders'
    : isFarmer
    ? '/farmer/orders'
    : '/dashboard/orders';

  return (
    <WorkspacePage>
      <PageHeader
        title={
          isAdmin
            ? t('orders.titleAdmin', 'Platform Orders & Refunds')
            : isFarmer
            ? t('orders.titleFarmer', 'Received Orders')
            : t('orders.titleBuyer', 'My Orders')
        }
        description={
          isAdmin
            ? t(
                'orders.subtitleAdmin',
                'Inspect buyer orders, verified payment statuses, COD cash collection, and retry failed refunds.'
              )
            : isFarmer
            ? t(
                'orders.subtitleFarmer',
                'Review incoming buyer requests, accept items for harvest packing, and advance shipment milestones.'
              )
            : t(
                'orders.subtitleBuyer',
                'Track your Farmket produce orders, monitor fulfillment progress, and contact growers.'
              )
        }
        badge={
          <Badge variant={isAdmin ? 'info' : isFarmer ? 'brand' : 'default'} size="sm" autoIcon={false}>
            {isAdmin
              ? t('orders.badgeAdmin', 'Admin Console')
              : isFarmer
              ? t('orders.badgeFarmer', 'Farmer Portal')
              : t('orders.badgeBuyer', 'Buyer Account')}
          </Badge>
        }
        actions={
          isAdmin ? (
            <div className="flex items-center gap-[var(--space-2)] flex-wrap">
              <Button
                variant={failedRefundsOnly ? 'danger' : 'outline'}
                size="md"
                onClick={() => setFailedRefundsOnly((prev) => !prev)}
                leftIcon={<AppIcon name="alert-circle" size="sm" />}
              >
                {failedRefundsOnly
                  ? t('refunds.showingFailedBtn', 'Showing Failed Refunds')
                  : t('refunds.filterFailedBtn', 'Filter Failed Refunds')}
              </Button>
              <Link
                to="/dashboard/admin/revenue"
                className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline bg-transparent text-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
              >
                <AppIcon name="chart-bar" size="sm" />
                <span>{t('orders.revenueAnalyticsLink', 'Revenue Analytics')}</span>
              </Link>
            </div>
          ) : isFarmer ? (
            <Link
              to="/farmer/crops"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline bg-transparent text-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
            >
              <AppIcon name="leaf" size="sm" />
              <span>{t('orders.cropLifecyclesLink', 'Crop Lifecycles')}</span>
            </Link>
          ) : (
            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
            >
              <AppIcon name="bag" size="sm" />
              <span>{t('orders.browseMarketplace', 'Browse Marketplace')}</span>
            </Link>
          )
        }
      />

      {isAdmin && <OrderStatsStrip items={adminMetricItems} loading={loading} />}
      {isFarmer && <OrderStatsStrip items={farmerMetricItems} loading={loading} />}

      <OrdersFilterBar
        tabs={filterTabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabListLabel={t('orders.filterAria', 'Order status filter')}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          isFarmer
            ? t('orders.searchFarmerPlaceholder', 'Search buyer, order #, crop...')
            : t('orders.searchBuyerPlaceholder', 'Search by order # or product...')
        }
        searchAriaLabel={t('orders.searchAria', 'Search orders')}
      />

      {fetchError && orders.length === 0 ? (
        <ErrorState
          tone="error"
          title={t('orders.loadErrorTitle', 'Could not load orders')}
          description={fetchError}
          onRetry={() => setRetryCount((prev) => prev + 1)}
        />
      ) : (
        <OrderTable
          orders={filteredOrders}
          loading={loading}
          isFarmer={isFarmer}
          isAdmin={isAdmin}
          detailUrlPrefix={detailUrlPrefix}
          updatingItemId={updatingItemId}
          onItemTransition={handleItemTransition}
          onStartChat={handleStartChat}
          emptyState={{
            icon: <AppIcon name="package" size="2xl" />,
            title:
              activeTab !== 'all' || searchQuery.trim()
                ? t('orders.emptyFilteredTitle', 'No matching orders')
                : t('orders.emptyTitle', 'No orders yet'),
            description:
              activeTab !== 'all' || searchQuery.trim()
                ? t(
                    'orders.emptyFilteredDesc',
                    'Try clearing your search or switching order status filters.'
                  )
                : isFarmer
                ? t(
                    'orders.emptyFarmerDesc',
                    'Incoming buyer purchases and crop pre-booking orders will appear here.'
                  )
                : t(
                    'orders.emptyBuyerDesc',
                    'You have not placed any orders yet. Explore fresh harvest produce on the marketplace.'
                  ),
            action:
              activeTab !== 'all' || searchQuery.trim()
                ? {
                    label: t('orders.resetFilters', 'Reset Filters'),
                    onClick: () => {
                      setActiveTab('all');
                      setSearchQuery('');
                    },
                  }
                : isFarmer
                ? {
                    label: t('orders.addProductsToSell', 'Add Products to Sell'),
                    onClick: () => navigate('/dashboard/products/new'),
                    icon: <AppIcon name="plus" size="sm" />,
                  }
                : {
                    label: t('orders.browseMarketplace', 'Browse Marketplace'),
                    onClick: () => navigate('/marketplace'),
                    icon: <AppIcon name="bag" size="sm" />,
                  },
          }}
        />
      )}
    </WorkspacePage>
  );
};

export default Orders;
