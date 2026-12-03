import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, ErrorState, Icon, PageHeader } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { chatService } from '@/features/chat/services/chatService';
import { orderService } from '@/features/orders';
import { useSEO } from '@/hooks';
import { extractApiErrorMessage, formatCurrencyINR } from '@/lib/utils';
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

const TAB_LABELS: Record<OrderFilterTab, string> = {
  all: 'All',
  pending: 'Pending',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const Orders: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isFarmer = user?.user_type === 'farmer';

  useSEO({
    title: isFarmer ? 'Received Orders | Farmket' : 'My Orders | Farmket',
    description: isFarmer
      ? 'Manage, accept, and fulfill incoming orders from your buyers on Farmket.'
      : 'Track your Farmket purchases and delivery status.',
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
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);

  const requestKey = `orders:${user?.id ?? 'guest'}:${retryCount}`;
  const loading = settledKey !== requestKey;
  const fetchError =
    fetchErrorState?.key === requestKey ? fetchErrorState.message : null;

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
        const res = await orderService.getOrders();
        if (!cancelled) {
          setOrders(res.results || []);
          setFetchErrorState(null);
        }
      } catch (err) {
        if (!cancelled) {
          const message = extractApiErrorMessage(err, 'Failed to load orders.');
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
  }, [requestKey]);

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
          ? 'Order accepted and marked for fulfillment.'
          : newStatus === 'shipped'
          ? 'Item marked as shipped.'
          : newStatus === 'delivered'
          ? 'Delivery confirmed.'
          : `Item status updated to ${newStatus}.`
      );
      setRetryCount((prev) => prev + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to update item status.'));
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
        title: 'Total Orders',
        value: stats.total,
        icon: 'shopping_bag',
        variant: 'brand',
        onClick: () => setActiveTab('all'),
      },
      {
        title: 'Needs Action',
        value: stats.pending,
        icon: 'schedule',
        variant: 'warning',
        onClick: () => setActiveTab('pending'),
      },
      {
        title: 'Fulfilling',
        value: stats.processing,
        icon: 'local_shipping',
        variant: 'info',
        onClick: () => setActiveTab('processing'),
      },
      {
        title: 'Delivered Revenue',
        value: formatCurrencyINR(stats.deliveredRevenue),
        icon: 'trending_up',
        variant: 'emerald',
        onClick: () => setActiveTab('delivered'),
      },
    ],
    [stats]
  );

  const filterTabs = useMemo(
    () =>
      ORDER_FILTER_TABS.map((tab) => ({
        key: tab,
        label: TAB_LABELS[tab],
        count: tabCounts[tab],
      })),
    [tabCounts]
  );

  const detailUrlPrefix = isFarmer ? '/farmer/orders' : '/dashboard/orders';

  return (
    <div className="w-full min-w-0 space-y-[var(--space-6)] min-[600px]:space-y-[var(--space-8)]">
      <PageHeader
        title={isFarmer ? 'Received Orders' : 'My Orders'}
        description={
          isFarmer
            ? 'Review incoming buyer requests, accept items for harvest packing, and advance shipment milestones.'
            : 'Track your Farmket produce orders, monitor fulfillment progress, and contact growers.'
        }
        badge={
          <Badge variant={isFarmer ? 'brand' : 'default'} size="sm" autoIcon={false}>
            {isFarmer ? 'Farmer Portal' : 'Buyer Account'}
          </Badge>
        }
        actions={
          isFarmer ? (
            <Link
              to="/farmer/crops"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline bg-transparent text-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
            >
              <Icon name="eco" size="sm" />
              <span>Crop Lifecycles</span>
            </Link>
          ) : (
            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard state focus-ring touch-target whitespace-nowrap"
            >
              <Icon name="shopping_bag" size="sm" />
              <span>Browse Marketplace</span>
            </Link>
          )
        }
      />

      {isFarmer && <OrderStatsStrip items={farmerMetricItems} loading={loading} />}

      <OrdersFilterBar
        tabs={filterTabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabListLabel="Order status filter"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          isFarmer
            ? 'Search buyer, order #, crop...'
            : 'Search by order # or product...'
        }
        searchAriaLabel="Search orders"
      />

      {fetchError && orders.length === 0 ? (
        <ErrorState
          tone="error"
          title="Could not load orders"
          description={fetchError}
          onRetry={() => setRetryCount((prev) => prev + 1)}
        />
      ) : (
        <OrderTable
          orders={filteredOrders}
          loading={loading}
          isFarmer={isFarmer}
          detailUrlPrefix={detailUrlPrefix}
          updatingItemId={updatingItemId}
          onItemTransition={handleItemTransition}
          onStartChat={handleStartChat}
          emptyState={{
            icon: <Icon name="inventory_2" className="w-12 h-12" />,
            title:
              activeTab !== 'all' || searchQuery.trim()
                ? 'No matching orders'
                : 'No orders yet',
            description:
              activeTab !== 'all' || searchQuery.trim()
                ? 'Try clearing your search or switching order status filters.'
                : isFarmer
                ? 'Incoming buyer purchases and crop pre-booking orders will appear here.'
                : 'You have not placed any orders yet. Explore fresh harvest produce on the marketplace.',
            action:
              activeTab !== 'all' || searchQuery.trim()
                ? {
                    label: 'Reset Filters',
                    onClick: () => {
                      setActiveTab('all');
                      setSearchQuery('');
                    },
                  }
                : isFarmer
                ? {
                    label: 'Add Products to Sell',
                    onClick: () => navigate('/dashboard/products/new'),
                    icon: <Icon name="add" size="sm" />,
                  }
                : {
                    label: 'Browse Marketplace',
                    onClick: () => navigate('/marketplace'),
                    icon: <Icon name="shopping_bag" size="sm" />,
                  },
          }}
        />
      )}
    </div>
  );
};

export default Orders;
