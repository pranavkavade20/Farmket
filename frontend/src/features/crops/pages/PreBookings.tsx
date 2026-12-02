import React, { useState, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useSEO } from '@/hooks';
import {
  useGetReservationsQuery,
  useApproveReservationMutation,
  useRejectReservationMutation,
  useCancelReservationMutation,
} from '../cropsApi';
import type { CropReservation } from '@/types/crops';
import {
  Button,
  StatusBadge,
  Badge,
  PageHeader,
  EmptyState,
  Modal,
  Alert,
  Avatar,
  Icon,
  IconButton,
  Skeleton,
} from '@/components/ui';
import { CropStageBadge } from '../components/CropStageBadge';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';

type StatusFilter = 'ALL' | 'PENDING' | 'CONFIRMED' | 'CANCELLED';

function getInitials(name?: string | null): string {
  const clean = (name || 'Farmer').trim();
  if (!clean) return 'F';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function PreBookings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const isFarmer = user?.user_type === 'farmer';

  useSEO({
    title: isFarmer ? 'Pre-Bookings & Harvest Allocations | Farmket' : 'My Pre-Bookings | Farmket',
    description: isFarmer
      ? 'Manage buyer pre-booking requests and harvest allocations across your crop cycles.'
      : 'Track your pre-booked crop reservations directly with verified farmers.',
  });

  const { data: reservations, isLoading } = useGetReservationsQuery();
  const [approveReservation, { isLoading: isApproving }] = useApproveReservationMutation();
  const [rejectReservation, { isLoading: isRejecting }] = useRejectReservationMutation();
  const [cancelReservation, { isLoading: isCancelling }] = useCancelReservationMutation();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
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

  // Confirmation dialogs
  const [confirmCancelModal, setConfirmCancelModal] = useState<CropReservation | null>(null);
  const [confirmRejectModal, setConfirmRejectModal] = useState<CropReservation | null>(null);
  const [actionInProgressId, setActionInProgressId] = useState<number | null>(null);

  // Statistics Calculation
  const stats = useMemo(() => {
    if (!reservations) return { total: 0, pending: 0, confirmed: 0, cancelled: 0, totalQuantity: 0, uniqueUsers: 0 };
    const pending = reservations.filter((r) => r.reservation_status === 'PENDING').length;
    const confirmed = reservations.filter((r) => r.reservation_status === 'CONFIRMED').length;
    const cancelled = reservations.filter((r) => r.reservation_status === 'CANCELLED').length;
    const totalQuantity = reservations
      .filter((r) => r.reservation_status !== 'CANCELLED')
      .reduce((sum, r) => sum + parseFloat(r.quantity_reserved || '0'), 0);
    const uniqueUsers = new Set(
      reservations.map((r) => (isFarmer ? r.buyer : r.farmer_id || r.crop_growth))
    ).size;

    return {
      total: reservations.length,
      pending,
      confirmed,
      cancelled,
      totalQuantity: Math.round(totalQuantity * 10) / 10,
      uniqueUsers,
    };
  }, [reservations, isFarmer]);

  // Filtered reservations
  const filteredReservations = useMemo(() => {
    if (!reservations) return [];
    return reservations.filter((item) => {
      // 1. Status Filter
      if (statusFilter !== 'ALL' && item.reservation_status !== statusFilter) {
        return false;
      }
      // 2. Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesCrop = item.crop_name?.toLowerCase().includes(query);
        const matchesBuyer = item.buyer_name?.toLowerCase().includes(query);
        const matchesFarmer = item.farmer_name?.toLowerCase().includes(query);
        if (!matchesCrop && !matchesBuyer && !matchesFarmer) {
          return false;
        }
      }
      return true;
    });
  }, [reservations, statusFilter, searchQuery]);

  // Actions
  const handleApprove = async (res: CropReservation) => {
    try {
      setActionInProgressId(res.id);
      await approveReservation(res.id).unwrap();
      toast.success(`Pre-booking for ${res.buyer_name} approved!`);
    } catch {
      toast.error('Failed to approve reservation. Please try again.');
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!confirmRejectModal) return;
    try {
      setActionInProgressId(confirmRejectModal.id);
      await rejectReservation(confirmRejectModal.id).unwrap();
      toast.success(`Pre-booking for ${confirmRejectModal.buyer_name} has been rejected.`);
      setConfirmRejectModal(null);
    } catch {
      toast.error('Failed to reject reservation.');
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!confirmCancelModal) return;
    try {
      setActionInProgressId(confirmCancelModal.id);
      await cancelReservation(confirmCancelModal.id).unwrap();
      toast.success('Your pre-booking reservation has been cancelled.');
      setConfirmCancelModal(null);
    } catch {
      toast.error('Failed to cancel reservation.');
    } finally {
      setActionInProgressId(null);
    }
  };

  const formatPrice = (priceStr?: string, qtyStr?: string) => {
    if (!priceStr) return null;
    const price = parseFloat(priceStr);
    const qty = parseFloat(qtyStr || '1');
    if (isNaN(price)) return null;
    const total = price * (isNaN(qty) ? 1 : qty);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(total);
  };

  const metricCards = [
    {
      label: isFarmer ? 'Pending Approvals' : 'Awaiting Approval',
      value: stats.pending,
      icon: 'schedule' as const,
      iconBoxClass: 'bg-warning-container text-warning',
    },
    {
      label: 'Confirmed Harvests',
      value: stats.confirmed,
      icon: 'check_circle' as const,
      iconBoxClass: 'bg-success-container text-success',
    },
    {
      label: isFarmer ? 'Total Reserved Produce' : 'Reserved Produce',
      value: stats.totalQuantity,
      unitLabel: 'units',
      icon: 'inventory_2' as const,
      iconBoxClass: 'bg-primary-container text-on-primary-container',
    },
    {
      label: isFarmer ? 'Connected Buyers' : 'Connected Farmers',
      value: stats.uniqueUsers,
      icon: 'layers' as const,
      iconBoxClass: 'bg-secondary-container text-on-secondary-container',
    },
  ];

  const statusTabs = [
    { key: 'ALL', label: 'All', count: stats.total },
    { key: 'PENDING', label: 'Pending', count: stats.pending },
    { key: 'CONFIRMED', label: 'Confirmed', count: stats.confirmed },
    { key: 'CANCELLED', label: 'Cancelled', count: stats.cancelled },
  ] as const;

  return (
    <div className="space-y-6 min-[600px]:space-y-8 max-w-7xl mx-auto pb-12">
      {/* 1. Header */}
      <PageHeader
        title={isFarmer ? 'Harvest Pre-Bookings' : 'My Pre-Bookings'}
        description={
          isFarmer
            ? 'Review and manage buyer reservations for your active growing crops before harvest.'
            : 'Track crops reserved directly from farmers before harvest to secure the freshest produce.'
        }
        badge={
          <Badge
            variant={isFarmer ? 'brand' : 'submitted'}
            icon={<Icon name="event_available" size="sm" aria-hidden="true" />}
          >
            {isFarmer ? 'Farmer Allocations' : 'Buyer Reservations'}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2.5">
            {isFarmer ? (
              <Link
                to="/farmer/crops"
                className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 [font:var(--type-label)] transition-colors state focus-ring touch-target"
              >
                <Icon name="eco" size="sm" aria-hidden="true" />
                <span>Crop Lifecycle</span>
              </Link>
            ) : (
              <Link
                to="/marketplace?prebookable=true"
                className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] bg-primary text-on-primary hover:bg-primary/90 [font:var(--type-label)] transition-colors state focus-ring touch-target"
              >
                <Icon name="storefront" size="sm" aria-hidden="true" />
                <span>Browse Pre-Bookable Crops</span>
              </Link>
            )}
          </div>
        }
      />

      {/* 2. Key Metrics Bar */}
      <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-3 min-[600px]:gap-4">
        {metricCards.map((card) => (
          <div
            key={card.label}
            className="bg-surface rounded-[var(--radius-card)] border border-outline-variant p-3.5 min-[600px]:p-5 flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[length:var(--type-caption-size)] leading-[var(--type-caption-line)] font-medium text-on-surface-variant uppercase tracking-wider">
                {card.label}
              </p>
              <div
                className={cn(
                  'w-8 h-8 min-[600px]:w-9 min-[600px]:h-9 rounded-[var(--radius-md)] flex items-center justify-center shrink-0',
                  card.iconBoxClass
                )}
              >
                <Icon name={card.icon} size="sm" aria-hidden="true" />
              </div>
            </div>
            <p className="text-[length:var(--type-title-size)] min-[600px]:text-[length:var(--type-headline-size)] leading-tight font-bold tabular-nums text-on-surface">
              {card.value}{' '}
              {card.unitLabel && (
                <span className="[font:var(--type-caption)] text-on-surface-variant">
                  {card.unitLabel}
                </span>
              )}
            </p>
          </div>
        ))}
      </div>

      {/* 3. Controls & Filter Tabs */}
      <div className="space-y-3">
        <div className="flex flex-col min-[840px]:flex-row items-stretch min-[840px]:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-[840px]:max-w-md w-full flex items-center h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container border border-outline-variant focus-within:border-primary px-3.5 gap-2 transition-colors">
            <Icon name="search" size="sm" className="text-on-surface-variant shrink-0 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              placeholder={isFarmer ? 'Search by buyer or crop name...' : 'Search by farmer or crop name...'}
              aria-label={isFarmer ? 'Search by buyer or crop name' : 'Search by farmer or crop name'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-0 bg-transparent [font:var(--type-body)] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
            {searchQuery && (
              <IconButton
                icon="close"
                label="Clear search"
                onClick={() => setSearchQuery('')}
              />
            )}
          </div>

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter by reservation status"
            className="flex items-center gap-1 bg-surface-container border border-outline-variant p-0.5 rounded-[var(--radius-chip)] overflow-x-auto custom-scrollbar"
          >
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'min-h-[var(--size-chip-h)] px-3 rounded-[var(--radius-sm)] [font:var(--type-label)] transition-colors whitespace-nowrap inline-flex items-center gap-1.5 state focus-ring touch-target cursor-pointer',
                    isActive
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      '[font:var(--type-caption)] px-1.5 py-0.5 rounded-full font-medium tabular-nums',
                      isActive
                        ? 'bg-primary/15 text-primary'
                        : 'bg-surface text-on-surface-variant'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Main Reservations Grid / List */}
      {isLoading ? (
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-surface rounded-[var(--radius-card)] border border-outline-variant p-5 space-y-4"
            >
              <Skeleton className="h-32 w-full rounded-[var(--radius-md)]" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-10 w-full rounded-[var(--radius-button)]" />
            </div>
          ))}
        </div>
      ) : filteredReservations.length === 0 ? (
        stats.total === 0 ? (
          /* Total Empty State */
          <EmptyState
            icon={<Icon name="event_available" size="md" className="h-8 w-8 text-primary" />}
            iconVariant="brand"
            title={isFarmer ? 'No pre-booking requests yet' : 'No pre-booked crops yet'}
            description={
              isFarmer
                ? 'When buyers browse your active crops and place pre-booking reservations before harvest day, they will appear here for your approval.'
                : 'Pre-booking allows you to reserve upcoming crops directly from verified local farmers while they are still growing, ensuring guaranteed fresh deliveries.'
            }
            action={
              isFarmer
                ? {
                    label: 'View Crop Lifecycle',
                    icon: <Icon name="eco" size="sm" aria-hidden="true" />,
                    onClick: () => navigate('/farmer/crops'),
                  }
                : {
                    label: 'Explore Pre-Bookable Harvests',
                    icon: <Icon name="storefront" size="sm" aria-hidden="true" />,
                    onClick: () => navigate('/marketplace?prebookable=true'),
                  }
            }
            className="max-w-xl mx-auto py-16"
          />
        ) : (
          /* Filter Empty State */
          <EmptyState
            icon={<Icon name="auto_awesome" size="md" className="h-7 w-7 text-on-surface-variant" />}
            iconVariant="neutral"
            title="No pre-bookings match your search or filter"
            description="Try adjusting your filter status or search term to view matching reservations."
            action={{
              label: 'Reset Filters',
              variant: 'outline',
              onClick: () => {
                setStatusFilter('ALL');
                setSearchQuery('');
              },
            }}
            className="max-w-md mx-auto py-12"
          />
        )
      ) : (
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-5 items-stretch">
          {filteredReservations.map((res) => {
            const isActionLoading = actionInProgressId === res.id;
            const estimatedTotal = formatPrice(res.price, res.quantity_reserved);
            const contactName = isFarmer ? res.buyer_name : res.farmer_name || 'Verified Grower';

            return (
              <motion.div
                key={res.id}
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
                className="bg-surface rounded-[var(--radius-card)] border border-outline-variant overflow-hidden flex flex-col justify-between hover:border-primary/40 hover:shadow-e1 transition-colors group"
              >
                <div>
                  {/* Header Image / Thumbnail Banner */}
                  <div className="relative h-36 bg-surface-container border-b border-outline-variant overflow-hidden">
                    {res.image ? (
                      <img
                        src={res.image}
                        alt={res.crop_name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-primary-container/35 text-on-surface-variant gap-1">
                        <Icon name="eco" size="md" className="h-8 w-8 text-primary" aria-hidden="true" />
                        <span className="[font:var(--type-caption)] font-medium text-on-surface-variant">
                          Farm Harvest Allocation
                        </span>
                      </div>
                    )}

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
                      <StatusBadge
                        status={
                          res.reservation_status === 'CONFIRMED'
                            ? 'success'
                            : res.reservation_status === 'CANCELLED'
                            ? 'failed'
                            : res.reservation_status === 'PENDING'
                            ? 'pending'
                            : 'expired'
                        }
                        label={
                          res.reservation_status === 'PENDING'
                            ? 'Pending Approval'
                            : res.reservation_status === 'CONFIRMED'
                            ? 'Confirmed'
                            : res.reservation_status === 'CANCELLED'
                            ? 'Cancelled'
                            : res.reservation_status
                        }
                        size="sm"
                      />

                      {res.crop_stage && (
                        <CropStageBadge
                          stage={res.crop_stage}
                          size="sm"
                        />
                      )}
                    </div>
                  </div>

                  {/* Card Content Details */}
                  <div className="p-4 min-[600px]:p-5 space-y-4">
                    {/* Crop Heading & Harvest Date */}
                    <div>
                      <h3
                        className="[font:var(--type-subtitle)] text-on-surface truncate"
                        title={res.crop_name}
                      >
                        {res.crop_name}
                      </h3>
                      <p className="[font:var(--type-caption)] text-on-surface-variant flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <Icon name="calendar_month" size="sm" className="text-on-surface-variant shrink-0" aria-hidden="true" />
                        <span>
                          Est. Harvest:{' '}
                          {res.expected_harvest_date || res.expected_delivery_date
                            ? new Date(
                                res.expected_harvest_date || res.expected_delivery_date!
                              ).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : 'Upcoming'}
                        </span>
                      </p>
                    </div>

                    {/* Person Details (Buyer or Farmer) */}
                    <div className="flex items-center justify-between gap-3 p-3 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          fallback={getInitials(contactName)}
                          alt={contactName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="[font:var(--type-caption)] text-on-surface-variant">
                            {isFarmer ? 'Requested by Buyer' : 'Farm Producer'}
                          </p>
                          <p className="[font:var(--type-label)] text-on-surface truncate">
                            {contactName}
                          </p>
                        </div>
                      </div>

                      {/* Direct Chat / Contact */}
                      {(() => {
                        const chatTargetId = isFarmer ? res.buyer : res.farmer_id;
                        return chatTargetId ? (
                          <Link
                            to={`/messages?user=${chatTargetId}`}
                            aria-label={`Message ${isFarmer ? res.buyer_name : res.farmer_name || 'Grower'}`}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] bg-surface border border-outline-variant hover:border-primary text-on-surface-variant hover:text-primary transition-colors state focus-ring touch-target shrink-0"
                            title="Send Message"
                          >
                            <Icon name="chat" size="sm" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span
                            role="img"
                            aria-label="Direct chat unavailable"
                            title="Direct chat unavailable"
                            className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] bg-surface-variant border border-outline-variant text-on-surface-variant opacity-50 shrink-0"
                          >
                            <Icon name="chat" size="sm" aria-hidden="true" />
                          </span>
                        );
                      })()}
                    </div>

                    {/* Quantity & Estimated Total Summary */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                        <span className="text-[length:var(--type-caption-size)] leading-[var(--type-caption-line)] text-on-surface-variant font-medium uppercase tracking-wider block">
                          Reserved Quantity
                        </span>
                        <span className="[font:var(--type-label)] text-on-surface tabular-nums">
                          {res.quantity_reserved} {res.unit || 'units'}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                        <span className="text-[length:var(--type-caption-size)] leading-[var(--type-caption-line)] text-on-surface-variant font-medium uppercase tracking-wider block">
                          Estimated Total
                        </span>
                        <span className="[font:var(--type-label)] text-primary tabular-nums">
                          {estimatedTotal || 'TBD at Harvest'}
                        </span>
                      </div>
                    </div>

                    {/* Reservation Timestamp */}
                    <div className="flex items-center justify-between [font:var(--type-caption)] text-on-surface-variant pt-2 border-t border-outline-variant">
                      <span>Requested on</span>
                      <span className="font-medium text-on-surface tabular-nums">
                        {new Date(res.reserved_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="p-4 min-[600px]:p-5 pt-0">
                  {/* FARMER ACTIONS */}
                  {isFarmer ? (
                    res.reservation_status === 'PENDING' ? (
                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmRejectModal(res)}
                          disabled={isActionLoading || isRejecting || isApproving}
                          leftIcon={<Icon name="cancel" size="sm" aria-hidden="true" />}
                          className="flex-1 text-error shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-error)_35%,transparent)] hover:bg-error-container/40"
                        >
                          Reject
                        </Button>
                        <Button
                          type="button"
                          variant="filled"
                          size="sm"
                          onClick={() => handleApprove(res)}
                          disabled={isActionLoading || isRejecting || isApproving}
                          isLoading={isActionLoading && isApproving}
                          leftIcon={<Icon name="check_circle" size="sm" aria-hidden="true" />}
                          className="flex-1"
                        >
                          Approve
                        </Button>
                      </div>
                    ) : res.reservation_status === 'CONFIRMED' ? (
                      <div className="w-full text-center py-2 px-3 bg-success-container rounded-[var(--radius-md)] [font:var(--type-caption)] font-medium text-success flex items-center justify-center gap-1.5">
                        <Icon name="check_circle" size="sm" aria-hidden="true" />
                        <span>Harvest allocation secured</span>
                      </div>
                    ) : (
                      <div className="w-full text-center py-2 px-3 bg-surface-container border border-outline-variant rounded-[var(--radius-md)] [font:var(--type-caption)] font-medium text-on-surface-variant">
                        Reservation {res.reservation_status.toLowerCase()}
                      </div>
                    )
                  ) : (
                    /* BUYER ACTIONS */
                    res.reservation_status === 'PENDING' ? (
                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmCancelModal(res)}
                          disabled={isActionLoading || isCancelling}
                          className="w-full text-error shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-error)_35%,transparent)] hover:bg-error-container/40 gap-1.5"
                        >
                          <Icon name="cancel" size="sm" aria-hidden="true" />
                          <span>Cancel Reservation</span>
                        </Button>
                      </div>
                    ) : res.reservation_status === 'CONFIRMED' ? (
                      <div className="space-y-2 pt-2">
                        <div className="w-full text-center py-2 px-3 bg-success-container rounded-[var(--radius-md)] [font:var(--type-caption)] font-medium text-success flex items-center justify-center gap-1.5">
                          <Icon name="check_circle" size="sm" aria-hidden="true" />
                          <span>Confirmed by Farmer</span>
                        </div>
                        {res.product_slug && (
                          <Link
                            to={`/marketplace/${res.product_slug}`}
                            className="w-full inline-flex items-center justify-center min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 [font:var(--type-label)] transition-colors state focus-ring touch-target"
                          >
                            View Marketplace Listing
                          </Link>
                        )}
                      </div>
                    ) : (
                      <div className="w-full text-center py-2 px-3 bg-surface-container border border-outline-variant rounded-[var(--radius-md)] [font:var(--type-caption)] font-medium text-on-surface-variant">
                        Pre-booking {res.reservation_status.toLowerCase()}
                      </div>
                    )
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* 5. Confirmation Modals */}
      {/* Buyer Cancel Reservation Modal */}
      <Modal
        isOpen={Boolean(confirmCancelModal)}
        onClose={() => setConfirmCancelModal(null)}
        title="Cancel Pre-Booking Reservation"
        description="Are you sure you want to cancel this harvest pre-booking?"
        size="sm"
      >
        <div className="space-y-4">
          <Alert variant="warning" icon={<Icon name="schedule" size="sm" className="text-warning" aria-hidden="true" />}>
            <p className="[font:var(--type-caption)] text-on-surface font-medium">
              Cancelling will release your reserved{' '}
              <strong>
                {confirmCancelModal?.quantity_reserved} {confirmCancelModal?.unit || 'units'}
              </strong>{' '}
              of <strong>{confirmCancelModal?.crop_name}</strong> back to the farmer for other buyers to claim.
            </p>
          </Alert>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmCancelModal(null)}
              disabled={isCancelling}
            >
              Keep Reservation
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmCancel}
              isLoading={isCancelling}
            >
              Yes, Cancel Reservation
            </Button>
          </div>
        </div>
      </Modal>

      {/* Farmer Reject Reservation Modal */}
      <Modal
        isOpen={Boolean(confirmRejectModal)}
        onClose={() => setConfirmRejectModal(null)}
        title="Reject Pre-Booking Request"
        description="Decline this reservation request from buyer?"
        size="sm"
      >
        <div className="space-y-4">
          <Alert variant="warning" icon={<Icon name="cancel" size="sm" className="text-warning" aria-hidden="true" />}>
            <p className="[font:var(--type-caption)] text-on-surface font-medium">
              Rejecting will notify <strong>{confirmRejectModal?.buyer_name}</strong> and return{' '}
              <strong>
                {confirmRejectModal?.quantity_reserved} {confirmRejectModal?.unit || 'units'}
              </strong>{' '}
              back to your available harvest stock.
            </p>
          </Alert>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRejectModal(null)}
              disabled={isRejecting}
            >
              Dismiss
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmReject}
              isLoading={isRejecting}
            >
              Yes, Reject Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
