import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  DataTable,
  OrderStatusBadge,
  QualityBadge,
  type ColumnDef,
  type DataTableProps,
} from '@/components/ui';
import type { Order } from '@/types';
import {
  formatCurrencyINR,
  formatDate,
  parseNumericValue,
  resolveMediaUrl,
} from '@/lib/utils';
import {
  formatRelativeHoursOrDays,
  getOrderDisplayNumber,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
  getPrimaryFarmerUserId,
  isFarmerAcceptBlocked,
} from '../utils/orderHelpers';

export interface OrderTableProps {
  orders: Order[];
  loading: boolean;
  isFarmer: boolean;
  isAdmin?: boolean;
  detailUrlPrefix: string;
  updatingItemId: number | null;
  onItemTransition: (itemId: number, newStatus: string, e?: React.MouseEvent) => void;
  onStartChat: (userId?: number, e?: React.MouseEvent) => void;
  emptyState: NonNullable<DataTableProps<Order>['emptyState']>;
}

const PAGE_SIZE = 10;

const OrderItemThumb: React.FC<{ src?: string | null; alt: string }> = ({ src, alt }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolved = resolveMediaUrl(src);
  const showImage = Boolean(resolved) && failedUrl !== resolved;

  return (
    <div className="h-11 w-11 rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center shrink-0">
      {showImage && resolved ? (
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          onError={() => setFailedUrl(resolved)}
          className="h-full w-full object-cover"
        />
      ) : (
        <AppIcon name="package" size="sm" className="text-on-surface-variant" />
      )}
    </div>
  );
};

const BuyerMiniAvatar: React.FC<{ src?: string | null; name: string }> = ({ src, name }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolved = resolveMediaUrl(src);
  const showImage = Boolean(resolved) && failedUrl !== resolved;

  return (
    <div className="h-9 w-9 rounded-full bg-primary-container text-on-primary-container border border-outline-variant flex items-center justify-center type-label overflow-hidden shrink-0">
      {showImage && resolved ? (
        <img
          src={resolved}
          alt={name}
          onError={() => setFailedUrl(resolved)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{(name || 'B').charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
};

/**
 * Desktop DataTable + <600px mobile cards for Buyer and Farmer order management.
 */
export const OrderTable: React.FC<OrderTableProps> = ({
  orders,
  loading,
  isFarmer,
  isAdmin = false,
  detailUrlPrefix,
  updatingItemId,
  onItemTransition,
  onStartChat,
  emptyState,
}) => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(orders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return orders.slice(start, start + PAGE_SIZE);
  }, [orders, safePage]);

  const columns: ColumnDef<Order>[] = [
    {
      key: 'order_number',
      header: 'Order',
      render: (order) => {
        const hasPrebooking = order.items.some((item) => item.is_prebooking);
        return (
          <div className="space-y-1 min-w-[140px]">
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              <Link
                to={`${detailUrlPrefix}/${order.id}`}
                onClick={(e) => e.stopPropagation()}
                className="type-label text-on-surface hover:text-primary transition-standard focus-ring rounded-[var(--radius-xs)]"
              >
                {getOrderDisplayNumber(order)}
              </Link>
              {hasPrebooking && (
                <Badge variant="submitted" size="sm" autoIcon={false}>
                  Pre-Book
                </Badge>
              )}
            </div>
            <p className="type-caption text-on-surface-variant m-0 tabular-nums">
              {formatDate(order.created_at)} · {formatRelativeHoursOrDays(order.created_at)}
            </p>
          </div>
        );
      },
    },
    {
      key: 'summary',
      header: isFarmer ? 'Buyer & Destination' : 'Produce Items',
      render: (order) => {
        if (isFarmer) {
          const buyer = order.buyer_details;
          const buyerName =
            buyer?.full_name || buyer?.username || `Buyer #${order.buyer}`;
          return (
            <div className="flex items-start gap-[var(--space-3)] max-w-[260px] min-w-0">
              <BuyerMiniAvatar src={buyer?.profile_picture} name={buyerName} />
              <div className="min-w-0">
                <p className="type-label text-on-surface m-0 truncate">{buyerName}</p>
                <p className="type-caption text-on-surface-variant m-0 line-clamp-1">
                  {order.delivery_address || 'Standard address'}
                </p>
              </div>
            </div>
          );
        }

        const primaryItem = order.items[0];
        const extraCount = Math.max(0, order.items.length - 1);
        const primaryThumb = primaryItem?.product_details?.images?.[0]?.image;
        const hasOrganic = order.items.some((i) => i.product_details?.is_organic);

        return (
          <div className="flex items-center gap-[var(--space-3)] max-w-[300px] min-w-0">
            <OrderItemThumb
              src={primaryThumb}
              alt={primaryItem?.product_name || 'Produce'}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="type-label text-on-surface truncate max-w-[190px]">
                  {primaryItem?.product_name || `Order #${order.id}`}
                </span>
                {extraCount > 0 && (
                  <Badge variant="neutral" size="sm" autoIcon={false}>
                    +{extraCount} more
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-[var(--space-2)] mt-0.5">
                <span className="type-caption text-on-surface-variant tabular-nums">
                  {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                </span>
                <QualityBadge isOrganic={hasOrganic} />
              </div>
            </div>
          </div>
        );
      },
    },
    ...(isFarmer
      ? [
          {
            key: 'items',
            header: 'Harvest Items',
            render: (order: Order) => (
              <div className="space-y-1 max-w-[260px]">
                {order.items.slice(0, 2).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-[var(--space-2)] type-caption"
                  >
                    <span className="text-on-surface truncate">
                      {item.product_name} ×{item.quantity}
                    </span>
                    <span className="text-on-surface-variant capitalize shrink-0">
                      {item.status}
                    </span>
                  </div>
                ))}
                {order.items.length > 2 && (
                  <span className="type-caption text-primary">
                    +{order.items.length - 2} additional item(s)
                  </span>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'total_amount',
      header: isFarmer ? 'Earnings' : 'Total',
      align: 'right',
      render: (order) => {
        const paymentMeta = getPaymentStatusMeta(order.payment_status, order.payment_method);
        const hasFailedRefund = Boolean(order.refunds?.some((r) => r.status === 'failed'));
        return (
          <div className="text-right space-y-1">
            <p className="type-label text-on-surface tabular-nums m-0">
              {formatCurrencyINR(order.total_amount)}
            </p>
            <div className="flex items-center justify-end gap-1.5 flex-wrap">
              <span className="type-caption text-on-surface-variant uppercase">
                {order.payment_method || 'COD'}
              </span>
              <Badge variant={paymentMeta.variant} size="sm" autoIcon={false}>
                {paymentMeta.label}
              </Badge>
              {hasFailedRefund && (
                <Badge variant="danger" size="sm" autoIcon={false}>
                  Refund Failed
                </Badge>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (order) => <OrderStatusBadge status={order.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (order) => {
        const pendingItem = isFarmer
          ? order.items.find((item) => item.status === 'pending')
          : undefined;
        const processingItem = isFarmer
          ? order.items.find((item) => item.status === 'processing')
          : undefined;
        const shippedItem = !isFarmer
          ? order.items.find((item) => item.status === 'shipped')
          : undefined;
        const chatTargetId = isFarmer
          ? order.buyer_details?.id || order.buyer
          : getPrimaryFarmerUserId(order);

        const acceptBlocked = isFarmer && isFarmerAcceptBlocked(order);
        return (
          <div
            className="flex items-center justify-end gap-[var(--space-2)]"
            onClick={(e) => e.stopPropagation()}
          >
            {isFarmer && pendingItem && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={acceptBlocked}
                title={
                  acceptBlocked
                    ? 'Awaiting verified buyer digital payment before acceptance'
                    : undefined
                }
                isLoading={updatingItemId === pendingItem.id}
                onClick={(e) => onItemTransition(pendingItem.id, 'processing', e)}
                leftIcon={<AppIcon name="check" size="sm" />}
              >
                Accept
              </Button>
            )}

            {isFarmer && !pendingItem && processingItem && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                isLoading={updatingItemId === processingItem.id}
                onClick={(e) => onItemTransition(processingItem.id, 'shipped', e)}
                leftIcon={<AppIcon name="truck" size="sm" />}
              >
                Ship
              </Button>
            )}

            {!isFarmer && !isAdmin && shippedItem && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                isLoading={updatingItemId === shippedItem.id}
                onClick={(e) => onItemTransition(shippedItem.id, 'delivered', e)}
                leftIcon={<AppIcon name="check-circle" size="sm" />}
              >
                Confirm
              </Button>
            )}

            {chatTargetId && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={(e) => onStartChat(chatTargetId, e)}
                aria-label={isFarmer ? 'Message buyer' : 'Message farmer'}
                title={isFarmer ? 'Message buyer' : 'Message farmer'}
              >
                <AppIcon name="chat" size="sm" />
              </Button>
            )}

            <Link
              to={`${detailUrlPrefix}/${order.id}`}
              className="inline-flex items-center justify-center gap-1 h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] border border-outline text-primary type-label hover:border-primary state focus-ring whitespace-nowrap"
            >
              <span>Details</span>
              <AppIcon name="arrow-right" size="sm" />
            </Link>
          </div>
        );
      },
    },
  ];

  const renderMobileCard = (order: Order) => {
    const buyer = order.buyer_details;
    const buyerName = buyer?.full_name || buyer?.username || `Buyer #${order.buyer}`;
    const chatTargetId = isFarmer
      ? buyer?.id || order.buyer
      : getPrimaryFarmerUserId(order);

    return (
      <Card
        variant="default"
        className="p-[var(--space-4)] space-y-[var(--space-4)] hover:border-outline"
      >
        <div className="flex items-start justify-between gap-[var(--space-3)] pb-[var(--space-3)] border-b border-outline-variant">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              <span className="type-subtitle text-on-surface">
                {getOrderDisplayNumber(order)}
              </span>
              <span className="type-caption text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-[var(--radius-chip)] border border-outline-variant">
                {formatRelativeHoursOrDays(order.created_at)}
              </span>
            </div>
            <p className="type-caption text-on-surface-variant m-0 mt-0.5 tabular-nums">
              Placed on {formatDate(order.created_at)}
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        {isFarmer && (
          <div className="rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant p-[var(--space-3)] flex items-center justify-between gap-[var(--space-3)]">
            <div className="flex items-center gap-[var(--space-2)] min-w-0">
              <BuyerMiniAvatar src={buyer?.profile_picture} name={buyerName} />
              <div className="min-w-0">
                <p className="type-label text-on-surface truncate m-0">{buyerName}</p>
                {order.delivery_address && (
                  <p className="type-caption text-on-surface-variant truncate m-0">
                    {order.delivery_address}
                  </p>
                )}
              </div>
            </div>
            {chatTargetId && (
              <Button
                type="button"
                size="sm"
                variant="tonal"
                onClick={(e) => onStartChat(chatTargetId, e)}
                leftIcon={<AppIcon name="chat" size="sm" />}
                className="shrink-0"
              >
                Chat
              </Button>
            )}
          </div>
        )}

        <div className="divide-y divide-outline-variant rounded-[var(--radius-panel)] border border-outline-variant bg-surface overflow-hidden">
          {order.items.map((item) => {
            const thumb = item.product_details?.images?.[0]?.image;
            const unitPrice = parseNumericValue(item.price_at_purchase || item.price);
            const itemTotal =
              item.subtotal > 0 ? item.subtotal : item.quantity * unitPrice;

            return (
              <div
                key={item.id}
                className="p-[var(--space-3)] flex items-center justify-between gap-[var(--space-3)]"
              >
                <div className="flex items-center gap-[var(--space-3)] min-w-0">
                  <OrderItemThumb src={thumb} alt={item.product_name} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="type-label text-on-surface truncate">
                        {item.product_name || `Product #${item.product}`}
                      </span>
                      {item.is_prebooking && (
                        <Badge variant="submitted" size="sm" autoIcon={false}>
                          Pre-Book
                        </Badge>
                      )}
                      <QualityBadge
                        isOrganic={Boolean(item.product_details?.is_organic)}
                      />
                    </div>
                    <p className="type-caption text-on-surface-variant m-0 mt-0.5 tabular-nums">
                      Qty: {item.quantity} × {formatCurrencyINR(unitPrice)} ·{' '}
                      <span className="capitalize text-on-surface font-medium">
                        {item.status}
                      </span>
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-center gap-[var(--space-2)] shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="type-label text-on-surface tabular-nums">
                    {formatCurrencyINR(itemTotal)}
                  </span>

                  {isFarmer && item.status === 'pending' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={isFarmerAcceptBlocked(order)}
                      title={
                        isFarmerAcceptBlocked(order)
                          ? 'Awaiting verified buyer digital payment before acceptance'
                          : undefined
                      }
                      isLoading={updatingItemId === item.id}
                      onClick={(e) => onItemTransition(item.id, 'processing', e)}
                    >
                      Accept
                    </Button>
                  )}

                  {isFarmer && item.status === 'processing' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      isLoading={updatingItemId === item.id}
                      onClick={(e) => onItemTransition(item.id, 'shipped', e)}
                    >
                      Ship
                    </Button>
                  )}

                  {!isFarmer && !isAdmin && item.status === 'shipped' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      isLoading={updatingItemId === item.id}
                      onClick={(e) => onItemTransition(item.id, 'delivered', e)}
                    >
                      Received
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-3)] border-t border-outline-variant"
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <p className="type-caption text-on-surface-variant uppercase tracking-wider m-0">
              {isFarmer ? 'Total Earnings' : 'Order Total'}
            </p>
            <p className="type-title text-on-surface tabular-nums m-0">
              {formatCurrencyINR(order.total_amount)}
            </p>
            <p className="type-caption text-on-surface-variant m-0">
              {getPaymentMethodLabel(order.payment_method)}
            </p>
            <div className="mt-1">
              <Badge
                variant={getPaymentStatusMeta(order.payment_status, order.payment_method).variant}
                size="sm"
                autoIcon={false}
              >
                {getPaymentStatusMeta(order.payment_status, order.payment_method).label}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-[var(--space-2)]">
            {!isFarmer && !isAdmin && chatTargetId && (
              <Button
                type="button"
                size="sm"
                variant="tonal"
                onClick={(e) => onStartChat(chatTargetId, e)}
                leftIcon={<AppIcon name="chat" size="sm" />}
              >
                Message
              </Button>
            )}
            <Link
              to={`${detailUrlPrefix}/${order.id}`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] border border-outline text-primary type-label hover:border-primary state focus-ring whitespace-nowrap"
            >
              <span>View Details</span>
              <AppIcon name="arrow-right" size="sm" />
            </Link>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <DataTable
      columns={columns}
      data={paginatedOrders}
      isLoading={loading}
      skeletonRows={5}
      onRowClick={(order) => navigate(`${detailUrlPrefix}/${order.id}`)}
      renderMobileRow={renderMobileCard}
      emptyState={emptyState}
      pagination={
        totalPages > 1
          ? {
              currentPage: safePage,
              totalPages,
              totalCount: orders.length,
              pageSize: PAGE_SIZE,
              onPageChange: setPage,
            }
          : undefined
      }
    />
  );
};
