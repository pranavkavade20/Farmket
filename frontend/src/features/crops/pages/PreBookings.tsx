import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  Skeleton,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  OrderStatsStrip,
  type OrderStatItem,
} from '@/features/orders/components/OrderStatsStrip';
import { OrdersFilterBar } from '@/features/orders/components/OrdersFilterBar';
import {
  computeReservationStats,
  filterReservations,
  RESERVATION_FILTER_TABS,
  type ReservationStatusFilter,
} from '@/features/orders/utils/orderHelpers';
import { useSEO } from '@/hooks';
import { extractApiErrorMessage } from '@/lib/utils';
import type { CropReservation } from '@/types/crops';
import { ReservationCard } from '../components/ReservationCard';
import {
  useApproveReservationMutation,
  useCancelReservationMutation,
  useGetReservationsQuery,
  useRejectReservationMutation,
} from '../cropsApi';

export default function PreBookings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isFarmer = user?.user_type === 'farmer';

  useSEO({
    title: isFarmer
      ? 'Pre-Bookings & Harvest Allocations | Farmket'
      : 'My Pre-Bookings | Farmket',
    description: isFarmer
      ? 'Manage buyer pre-booking requests and harvest allocations across your crop cycles.'
      : 'Track your pre-booked crop reservations directly with verified farmers.',
  });

  const {
    data: reservations,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetReservationsQuery();
  const [approveReservation, { isLoading: isApproving }] = useApproveReservationMutation();
  const [rejectReservation, { isLoading: isRejecting }] = useRejectReservationMutation();
  const [cancelReservation, { isLoading: isCancelling }] = useCancelReservationMutation();

  const [statusFilter, setStatusFilter] = useState<ReservationStatusFilter>('ALL');
  const [confirmCancelModal, setConfirmCancelModal] = useState<CropReservation | null>(null);
  const [confirmRejectModal, setConfirmRejectModal] = useState<CropReservation | null>(null);
  const [actionInProgressId, setActionInProgressId] = useState<number | null>(null);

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

  const stats = useMemo(
    () => computeReservationStats(reservations ?? [], isFarmer),
    [reservations, isFarmer]
  );

  const filteredReservations = useMemo(
    () => filterReservations(reservations ?? [], statusFilter, searchQuery),
    [reservations, statusFilter, searchQuery]
  );

  const handleApprove = async (res: CropReservation) => {
    try {
      setActionInProgressId(res.id);
      await approveReservation(res.id).unwrap();
      toast.success(`Pre-booking for ${res.buyer_name} approved.`);
    } catch (err) {
      toast.error(
        extractApiErrorMessage(err, 'Failed to approve reservation. Please try again.')
      );
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!confirmRejectModal) return;
    try {
      setActionInProgressId(confirmRejectModal.id);
      await rejectReservation(confirmRejectModal.id).unwrap();
      toast.success(`Pre-booking for ${confirmRejectModal.buyer_name} rejected.`);
      setConfirmRejectModal(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to reject reservation.'));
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
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to cancel reservation.'));
    } finally {
      setActionInProgressId(null);
    }
  };

  const metricItems = useMemo<OrderStatItem[]>(
    () => [
      {
        title: isFarmer ? 'Pending Approvals' : 'Awaiting Approval',
        value: stats.pending,
        icon: 'schedule',
        variant: 'warning',
        onClick: () => setStatusFilter('PENDING'),
      },
      {
        title: 'Confirmed Harvests',
        value: stats.confirmed,
        icon: 'check_circle',
        variant: 'emerald',
        onClick: () => setStatusFilter('CONFIRMED'),
      },
      {
        title: isFarmer ? 'Reserved Allocation' : 'Reserved Quantity',
        value: `${stats.totalQuantity} units`,
        icon: 'inventory_2',
        variant: 'brand',
        onClick: () => setStatusFilter('ALL'),
      },
      {
        title: isFarmer ? 'Connected Buyers' : 'Connected Farmers',
        value: stats.uniqueContacts,
        icon: 'layers',
        variant: 'info',
      },
    ],
    [isFarmer, stats]
  );

  const filterTabs = useMemo(
    () =>
      RESERVATION_FILTER_TABS.map((tab) => ({
        key: tab.key,
        label: tab.label,
        count:
          tab.key === 'ALL'
            ? stats.total
            : tab.key === 'PENDING'
            ? stats.pending
            : tab.key === 'CONFIRMED'
            ? stats.confirmed
            : stats.cancelled,
      })),
    [stats]
  );

  const isAnyMutationBusy = isApproving || isRejecting || isCancelling;

  return (
    <div className="space-y-[var(--space-6)] min-[600px]:space-y-[var(--space-8)] max-w-7xl mx-auto pb-12">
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
          isFarmer ? (
            <Link
              to="/farmer/crops"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 type-label transition-standard state focus-ring touch-target"
            >
              <Icon name="eco" size="sm" aria-hidden="true" />
              <span>Crop Lifecycle</span>
            </Link>
          ) : (
            <Link
              to="/marketplace?prebookable=true"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] bg-primary text-on-primary hover:bg-primary/90 type-label transition-standard state focus-ring touch-target"
            >
              <Icon name="storefront" size="sm" aria-hidden="true" />
              <span>Browse Pre-Bookable Crops</span>
            </Link>
          )
        }
      />

      <OrderStatsStrip items={metricItems} loading={isLoading} />

      <OrdersFilterBar
        tabs={filterTabs}
        activeTab={statusFilter}
        onTabChange={setStatusFilter}
        tabListLabel="Filter by reservation status"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          isFarmer
            ? 'Search by buyer or crop name...'
            : 'Search by farmer or crop name...'
        }
        searchAriaLabel={
          isFarmer ? 'Search by buyer or crop name' : 'Search by farmer or crop name'
        }
      />

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading pre-booking reservations"
          className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-5"
        >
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
      ) : isError ? (
        <ErrorState
          tone="error"
          title="Could not load pre-booking reservations"
          description={extractApiErrorMessage(
            error,
            'Something interrupted loading your harvest reservations. Please try again.'
          )}
          onRetry={() => void refetch()}
        />
      ) : filteredReservations.length === 0 ? (
        stats.total === 0 ? (
          <EmptyState
            icon={<Icon name="event_available" size="md" className="h-8 w-8 text-primary" />}
            iconVariant="brand"
            title={isFarmer ? 'No pre-booking requests yet' : 'No pre-booked crops yet'}
            description={
              isFarmer
                ? 'When buyers reserve your upcoming crops before harvest day, requests will appear here for your approval.'
                : 'Pre-booking lets you reserve upcoming harvests directly from local growers.'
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
          <EmptyState
            icon={
              <Icon
                name="auto_awesome"
                size="md"
                className="h-7 w-7 text-on-surface-variant"
              />
            }
            iconVariant="neutral"
            title="No pre-bookings match your search or filter"
            description="Try adjusting your status filter or search term to view matching reservations."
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
          {filteredReservations.map((reservation) => (
            <ReservationCard
              key={reservation.id}
              reservation={reservation}
              isFarmer={isFarmer}
              isActionLoading={actionInProgressId === reservation.id}
              isActionBusy={isAnyMutationBusy}
              onApprove={handleApprove}
              onRequestReject={setConfirmRejectModal}
              onRequestCancel={setConfirmCancelModal}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmCancelModal)}
        onClose={() => {
          if (!isCancelling) setConfirmCancelModal(null);
        }}
        onConfirm={handleConfirmCancel}
        variant="danger"
        title="Cancel Pre-Booking Reservation?"
        description={
          confirmCancelModal
            ? `Cancelling releases your reserved ${confirmCancelModal.quantity_reserved} ${
                confirmCancelModal.unit || 'units'
              } of ${confirmCancelModal.crop_name} back to ${
                confirmCancelModal.farmer_name || 'the farmer'
              }.`
            : ''
        }
        confirmLabel="Yes, Cancel Reservation"
        cancelLabel="Keep Reservation"
        isLoading={isCancelling}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmRejectModal)}
        onClose={() => {
          if (!isRejecting) setConfirmRejectModal(null);
        }}
        onConfirm={handleConfirmReject}
        variant="danger"
        title="Reject Pre-Booking Request?"
        description={
          confirmRejectModal
            ? `Rejecting declines ${confirmRejectModal.buyer_name}'s request and returns ${
                confirmRejectModal.quantity_reserved
              } ${confirmRejectModal.unit || 'units'} of ${
                confirmRejectModal.crop_name
              } to your available allocation.`
            : ''
        }
        confirmLabel="Yes, Reject Request"
        cancelLabel="Dismiss"
        isLoading={isRejecting}
      />
    </div>
  );
}
