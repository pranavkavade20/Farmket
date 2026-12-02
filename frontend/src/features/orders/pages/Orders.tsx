import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { useAuth } from '@/features/auth';
import { orderService } from '@/features/orders';
import { chatService } from '@/features/chat/services/chatService';
import {
  OrderStatusBadge,
  QualityBadge,
  Button,
  Badge,
  PageHeader,
  EmptyState,
  Icon,
  Skeleton,
  type IconName,
} from '@/components/ui';
import { motion, useReducedMotion } from 'framer-motion';
import type { Order } from '@/types';
import { toast } from 'sonner';
import { MEDIA_BASE_URL } from '@/config/env';
import { cn } from '@/lib/utils/cn';

type FilterTab = 'all' | 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

const FILTER_TABS: FilterTab[] = ['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'];

const OrdersSkeleton = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading orders"
    className="space-y-[var(--space-4)] py-[var(--space-2)]"
  >
    {[1, 2, 3].map((i) => (
      <div
        key={i}
        className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-4)] min-w-0"
      >
        <div className="flex justify-between items-center pb-[var(--space-4)] border-b border-outline-variant gap-[var(--space-3)]">
          <Skeleton rounded="sm" className="h-6 w-48 max-w-full" />
          <Skeleton rounded="chip" className="h-6 w-24 shrink-0" />
        </div>
        <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-4)] py-[var(--space-2)]">
          <Skeleton rounded="card" className="min-[840px]:col-span-4 h-32 w-full" />
          <Skeleton rounded="card" className="min-[840px]:col-span-8 h-32 w-full" />
        </div>
        <div className="flex justify-between items-center pt-[var(--space-3)] border-t border-outline-variant gap-[var(--space-3)]">
          <Skeleton rounded="sm" className="h-8 w-32" />
          <Skeleton rounded="button" className="h-[var(--size-control-h)] w-36 shrink-0" />
        </div>
      </div>
    ))}
  </div>
);

const Orders: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const isFarmer = user?.user_type === 'farmer';

  useSEO({
    title: isFarmer ? 'Received Orders | Farmket' : 'My Orders | Farmket',
    description: isFarmer
      ? 'Manage, accept, and fulfill incoming orders from your buyers on Farmket.'
      : 'Track your Farmket purchases and delivery status.',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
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
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);

  const [currentTime] = useState(() => Date.now());

  const reloadOrders = useCallback(async () => {
    try {
      const res = await orderService.getOrders();
      setOrders(res.results || []);
    } catch {
      toast.error('Failed to reload orders');
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    orderService
      .getOrders()
      .then((res) => {
        if (isMounted) {
          setOrders(res.results || []);
        }
      })
      .catch(() => {
        toast.error('Failed to load orders');
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const fmt = useCallback(
    (n: string | number) =>
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(typeof n === 'string' ? parseFloat(n) || 0 : n),
    []
  );

  const fmtDate = (s: string) =>
    new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const getRelativeTime = (s: string) => {
    const diff = Math.max(0, currentTime - new Date(s).getTime());
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const resolveImg = (url?: string | null) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${MEDIA_BASE_URL}${url}`;
  };

  // Farmer fast-action transitions
  const handleItemTransition = async (itemId: number, newStatus: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setUpdatingItemId(itemId);
    try {
      await orderService.updateItemStatus(itemId, newStatus);
      toast.success(
        newStatus === 'processing'
          ? 'Order accepted and marked for fulfillment!'
          : `Item status updated to ${newStatus}`
      );
      reloadOrders();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      toast.error(error.response?.data?.error || 'Failed to update status');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleStartChat = async (buyerId?: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!buyerId) {
      navigate('/messages');
      return;
    }
    try {
      const conv = await chatService.getOrCreateConversation(buyerId);
      navigate(`/messages?conversation=${conv.id}`);
    } catch {
      navigate('/messages');
    }
  };

  // Stats calculations for Farmer
  const stats = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((o) => o.status === 'pending').length;
    const processing = orders.filter((o) => o.status === 'processing' || o.status === 'shipped').length;
    const delivered = orders.filter((o) => o.status === 'delivered');
    const revenue = delivered.reduce((acc, o) => acc + (parseFloat(o.total_amount) || 0), 0);

    return { total, pending, processing, revenue };
  }, [orders]);

  const metricCards: {
    label: string;
    value: string | number;
    icon: IconName;
    valueClass: string;
    toneClass: string;
  }[] = useMemo(
    () => [
      {
        label: 'Total Orders',
        value: stats.total,
        icon: 'shopping_bag',
        valueClass: 'text-on-surface',
        toneClass: 'bg-primary-container text-on-primary-container',
      },
      {
        label: 'Needs Action',
        value: stats.pending,
        icon: 'schedule',
        valueClass: 'text-warning',
        toneClass: 'bg-warning-container text-warning',
      },
      {
        label: 'Fulfilling',
        value: stats.processing,
        icon: 'local_shipping',
        valueClass: 'text-primary',
        toneClass: 'bg-secondary-container text-on-secondary-container',
      },
      {
        label: 'Delivered Revenue',
        value: fmt(stats.revenue),
        icon: 'trending_up',
        valueClass: 'text-success',
        toneClass: 'bg-success-container text-success',
      },
    ],
    [stats, fmt]
  );

  // Tab counts
  const tabCounts = useMemo(() => {
    return {
      all: orders.length,
      pending: orders.filter((o) => o.status === 'pending').length,
      processing: orders.filter((o) => o.status === 'processing').length,
      shipped: orders.filter((o) => o.status === 'shipped').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
    };
  }, [orders]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Tab filter
      if (activeTab !== 'all' && order.status !== activeTab) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesNumber = (order.order_number || `ORD-${order.id}`).toLowerCase().includes(q);
        const matchesBuyer = (
          order.buyer_details?.full_name ||
          order.buyer_details?.username ||
          ''
        )
          .toLowerCase()
          .includes(q);
        const matchesAddress = (order.delivery_address || '').toLowerCase().includes(q);
        const matchesProduct = order.items.some((it) => (it.product_name || '').toLowerCase().includes(q));
        return matchesNumber || matchesBuyer || matchesAddress || matchesProduct;
      }
      return true;
    });
  }, [orders, activeTab, searchQuery]);

  const detailUrlPrefix = isFarmer ? '/farmer/orders' : '/dashboard/orders';

  return (
    <div className="w-full min-w-0 space-y-[var(--space-6)] min-[600px]:space-y-[var(--space-8)]">
      {/* 1. Header with PageHeader Primitive */}
      <PageHeader
        title={isFarmer ? 'Received Orders' : 'My Orders'}
        description={
          isFarmer
            ? 'Review and manage incoming buyer purchase requests. Accept orders, prepare harvest allocations, and dispatch shipments.'
            : 'Track your Farmket farm-to-table purchases, monitor live fulfillment milestones, and review your order history.'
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
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline bg-transparent text-primary [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
            >
              <Icon name="eco" size="sm" />
              <span>Crop Lifecycles</span>
            </Link>
          ) : (
            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
            >
              <Icon name="shopping_bag" size="sm" />
              <span>Browse Marketplace</span>
            </Link>
          )
        }
      />

      {/* 2. Farmer Performance Metric Cards */}
      {isFarmer && (
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]">
          {metricCards.map((card, idx) => (
            <motion.div
              key={card.label}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? { duration: 0 } : { delay: idx * 0.04, duration: 0.2 }}
              className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] min-[600px]:p-[var(--space-5)] flex items-center justify-between gap-[var(--space-3)] min-w-0"
            >
              <div className="min-w-0">
                <p className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider mb-[var(--space-1)] m-0">
                  {card.label}
                </p>
                <p className={cn('[font:var(--type-headline)] tabular-nums m-0 truncate', card.valueClass)}>
                  {card.value}
                </p>
              </div>
              <div
                className={cn(
                  'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full flex items-center justify-center shrink-0',
                  card.toneClass
                )}
              >
                <Icon name={card.icon} size="sm" />
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* 3. Filter Chips & Search Controls */}
      <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-center justify-between gap-[var(--space-3)]">
        {/* Status Filter Chips */}
        <div
          role="tablist"
          aria-label="Order status filter"
          className="flex items-center gap-[var(--space-2)] overflow-x-auto py-[var(--space-2)] custom-scrollbar select-none min-w-0"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target cursor-pointer',
                  isActive
                    ? 'bg-secondary-container text-on-secondary-container border-transparent'
                    : 'bg-surface text-on-surface-variant border-outline hover:text-on-surface'
                )}
              >
                <span className="capitalize">{tab}</span>
                <span
                  className={cn(
                    'inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full [font:var(--type-caption)] font-medium tabular-nums',
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-variant text-on-surface-variant'
                  )}
                >
                  {tabCounts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input (Contract Search Bar 48dp / pill) */}
        <div className="relative w-full min-[840px]:w-80 shrink-0">
          <div
            className="pointer-events-none absolute left-[var(--space-4)] top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center justify-center"
            aria-hidden="true"
          >
            <Icon name="search" size="sm" />
          </div>
          <input
            type="text"
            aria-label="Search orders"
            placeholder={isFarmer ? 'Search buyer, order #, crop...' : 'Search by order # or product...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-[var(--size-search-h)] pl-11 pr-11 [font:var(--type-body)] bg-surface-container border border-outline rounded-[var(--radius-search)] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
          />
          {searchQuery && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2">
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="relative h-8 w-8 rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface state focus-ring touch-target cursor-pointer"
                aria-label="Clear search"
              >
                <Icon name="close" size="sm" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4. Orders Listing */}
      {loading ? (
        <OrdersSkeleton />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Icon name="inventory_2" className="w-12 h-12" />}
          iconVariant="neutral"
          title={activeTab !== 'all' ? `No ${activeTab} orders` : 'No orders found'}
          description={
            isFarmer
              ? activeTab !== 'all'
                ? `You have no orders currently in "${activeTab}" status.`
                : 'Incoming orders from buyers who purchase your products or pre-book your crops will appear here.'
              : activeTab !== 'all'
              ? `You have no purchases currently in "${activeTab}" status.`
              : 'You have not placed any orders yet. Discover fresh produce directly from local farms.'
          }
          action={
            isFarmer
              ? {
                  label: 'Add Products to Sell',
                  onClick: () => navigate('/dashboard/products/new'),
                  icon: <Icon name="add" size="sm" />,
                }
              : {
                  label: 'Start Shopping',
                  onClick: () => navigate('/marketplace'),
                  icon: <Icon name="shopping_bag" size="sm" />,
                }
          }
          className="max-w-md mx-auto py-[var(--space-16)]"
        />
      ) : (
        <div className="space-y-[var(--space-4)]">
          {filteredOrders.map((order, index) => {
            const buyer = order.buyer_details;

            return (
              <motion.div
                key={order.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { delay: index * 0.03, duration: 0.2 }}
                className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] min-[600px]:p-[var(--space-6)] hover:border-outline transition-colors duration-[var(--motion-fast)] relative group overflow-hidden min-w-0"
              >
                {/* Top Bar: Order ID, Date, Relative time & Status */}
                <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)] pb-[var(--space-4)] border-b border-outline-variant">
                  <div className="flex items-center gap-[var(--space-3)] min-w-0">
                    <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <Icon name="shopping_bag" size="sm" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                        <Link
                          to={`${detailUrlPrefix}/${order.id}`}
                          className="[font:var(--type-subtitle)] text-on-surface hover:text-primary transition-colors focus-ring rounded-[var(--radius-xs)]"
                        >
                          {order.order_number ?? `ORD-${String(order.id).padStart(4, '0')}`}
                        </Link>
                        <span className="[font:var(--type-caption)] font-medium text-on-surface-variant bg-surface-container px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] border border-outline-variant">
                          {getRelativeTime(order.created_at)}
                        </span>
                      </div>
                      <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 mb-0">
                        Placed on {fmtDate(order.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-[var(--space-3)] self-start min-[600px]:self-center shrink-0">
                    <OrderStatusBadge status={order.status} />
                  </div>
                </div>

                {/* Body Grid: Buyer Info (for Farmer) + Order Items */}
                <div className="py-[var(--space-5)] grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-5)]">
                  {/* Buyer Information Section (if Farmer) */}
                  {isFarmer && (
                    <div className="min-[840px]:col-span-4 rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant p-[var(--space-4)] flex flex-col justify-between gap-[var(--space-3)] min-w-0">
                      <div>
                        <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-3)]">
                          <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant">
                            Buyer Details
                          </span>
                          {buyer && (
                            <Button
                              type="button"
                              variant="text"
                              size="sm"
                              onClick={(e) => handleStartChat(buyer.id, e)}
                              leftIcon={<Icon name="chat" className="w-3.5 h-3.5" />}
                              className="min-h-8 h-8 px-[var(--space-2)]"
                            >
                              Message
                            </Button>
                          )}
                        </div>

                        <div className="flex items-center gap-[var(--space-3)] min-w-0">
                          <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container border border-outline-variant flex items-center justify-center [font:var(--type-label)] overflow-hidden shrink-0">
                            {buyer?.profile_picture ? (
                              <img
                                src={resolveImg(buyer.profile_picture) || ''}
                                alt={buyer.full_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              (buyer?.full_name || buyer?.username || 'B').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="[font:var(--type-label)] text-on-surface truncate m-0">
                              {buyer?.full_name || buyer?.username || `Buyer #${order.buyer}`}
                            </p>
                            {buyer?.company_name && (
                              <p className="[font:var(--type-caption)] text-on-surface-variant truncate m-0">
                                {buyer.company_name}
                              </p>
                            )}
                            <p className="[font:var(--type-caption)] text-on-surface-variant truncate m-0">
                              @{buyer?.username || 'buyer'}
                            </p>
                          </div>
                        </div>

                        {/* Buyer Contact / Address summary */}
                        <div className="mt-[var(--space-3)] space-y-1.5 [font:var(--type-caption)] text-on-surface-variant border-t border-outline-variant pt-[var(--space-3)]">
                          {buyer?.phone_number && (
                            <div className="flex items-center gap-[var(--space-2)]">
                              <Icon name="call" className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{buyer.phone_number}</span>
                            </div>
                          )}
                          {order.delivery_address && (
                            <div className="flex items-start gap-[var(--space-2)]">
                              <Icon name="location_on" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{order.delivery_address}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {order.notes && (
                        <div className="p-[var(--space-2)] rounded-[var(--radius-sm)] bg-surface border border-outline-variant [font:var(--type-caption)] text-on-surface-variant">
                          <span className="font-medium text-on-surface">Note: </span>
                          {order.notes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Ordered Items List */}
                  <div className={cn(isFarmer ? 'min-[840px]:col-span-8' : 'min-[840px]:col-span-12', 'min-w-0')}>
                    <div className="space-y-[var(--space-2)]">
                      <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant">
                        Ordered Harvest Items ({order.items.length})
                      </span>

                      <div className="divide-y divide-outline-variant rounded-[var(--radius-panel)] border border-outline-variant bg-surface overflow-hidden">
                        {order.items.map((item) => {
                          const productImg = item.product_details?.images?.[0]?.image;
                          const isPrebooking = item.is_prebooking;

                          return (
                            <div
                              key={item.id}
                              className="p-[var(--space-3)] min-[600px]:p-[var(--space-4)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)] hover:bg-surface-container transition-colors"
                            >
                              <div className="flex items-center gap-[var(--space-3)] min-w-0">
                                <div className="h-12 w-12 rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center shrink-0">
                                  {productImg ? (
                                    <img
                                      src={resolveImg(productImg) || ''}
                                      alt={item.product_name}
                                      className="h-full w-full object-cover"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <Icon name="inventory_2" className="text-on-surface-variant" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-[var(--space-2)] flex-wrap">
                                    <p className="[font:var(--type-label)] text-on-surface truncate m-0">
                                      {item.product_name || `Product #${item.product}`}
                                    </p>
                                    {isPrebooking && (
                                      <Badge variant="submitted" size="sm" autoIcon={false}>
                                        Pre-booking
                                      </Badge>
                                    )}
                                    <QualityBadge isOrganic={Boolean(item.product_details?.is_organic)} />
                                  </div>
                                  <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 mb-0">
                                    Qty:{' '}
                                    <strong className="font-medium text-on-surface">
                                      {item.quantity}
                                    </strong>{' '}
                                    × {fmt(item.price_at_purchase || item.price)}
                                  </p>
                                </div>
                              </div>

                              {/* Item Status & Fast Action for Farmer */}
                              <div className="flex items-center justify-between min-[600px]:justify-end gap-[var(--space-3)] shrink-0">
                                <div className="min-[600px]:text-right">
                                  <p className="[font:var(--type-label)] text-on-surface tabular-nums m-0">
                                    {fmt(
                                      item.subtotal ||
                                        item.quantity *
                                          parseFloat(item.price_at_purchase || item.price || '0')
                                    )}
                                  </p>
                                  <span className="[font:var(--type-caption)] capitalize text-on-surface-variant">
                                    Status:{' '}
                                    <strong className="font-medium text-on-surface">
                                      {item.status}
                                    </strong>
                                  </span>
                                </div>

                                {isFarmer && item.status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    isLoading={updatingItemId === item.id}
                                    onClick={(e) => handleItemTransition(item.id, 'processing', e)}
                                    leftIcon={<Icon name="check" size="sm" />}
                                  >
                                    Accept
                                  </Button>
                                )}

                                {isFarmer && item.status === 'processing' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    isLoading={updatingItemId === item.id}
                                    onClick={(e) => handleItemTransition(item.id, 'shipped', e)}
                                    leftIcon={<Icon name="local_shipping" size="sm" />}
                                  >
                                    Ship
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Bar: Total Amount, Payment Method, View Details Link */}
                <div className="pt-[var(--space-4)] border-t border-outline-variant flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center justify-between gap-[var(--space-4)]">
                  <div className="flex items-center gap-[var(--space-4)]">
                    <div>
                      <p className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant m-0">
                        {isFarmer ? 'Total Earnings' : 'Order Total'}
                      </p>
                      <p className="[font:var(--type-headline)] text-on-surface mt-0.5 mb-0 tabular-nums">
                        {fmt(order.total_amount)}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-outline-variant hidden min-[600px]:block" />
                    <div className="hidden min-[600px]:flex items-center gap-1.5 [font:var(--type-caption)] text-on-surface-variant font-medium">
                      <Icon name="credit_card" size="sm" />
                      <span className="uppercase font-medium">{order.payment_method || 'COD'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-[var(--space-3)]">
                    <Link
                      to={`${detailUrlPrefix}/${order.id}`}
                      className="relative inline-flex items-center justify-center gap-[var(--space-2)] w-full min-[600px]:w-auto min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline bg-transparent text-primary group-hover:border-primary [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
                    >
                      <span>View Full Details</span>
                      <Icon name="arrow_forward" size="sm" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Orders;
