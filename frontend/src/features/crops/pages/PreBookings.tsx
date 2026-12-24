import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AppIcon,
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  WorkspacePage,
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
import { useI18n } from '@/i18n/I18nContext';
import { getReservationStatusLabel, getUnitLabel } from '@/i18n/labels';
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
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const isFarmer = user?.user_type === 'farmer';

  useSEO({
    title: isFarmer
      ? t('reservations.seoTitleFarmer')
      : t('reservations.seoTitleBuyer'),
    description: isFarmer
      ? t('reservations.seoDescFarmer')
      : t('reservations.seoDescBuyer'),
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
      toast.success(t('reservations.approvedToast', { name: res.buyer_name }));
    } catch (err) {
      toast.error(
        extractApiErrorMessage(err, t('reservations.approveError'))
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
      toast.success(t('reservations.rejectedToast', { name: confirmRejectModal.buyer_name }));
      setConfirmRejectModal(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('reservations.rejectError')));
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!confirmCancelModal) return;
    try {
      setActionInProgressId(confirmCancelModal.id);
      await cancelReservation(confirmCancelModal.id).unwrap();
      toast.success(t('reservations.cancelledToast'));
      setConfirmCancelModal(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('reservations.cancelError')));
    } finally {
      setActionInProgressId(null);
    }
  };

  const metricItems = useMemo<OrderStatItem[]>(
    () => [
      {
        title: isFarmer ? t('reservations.pendingApprovals') : t('reservations.awaitingApproval'),
        value: stats.pending,
        icon: 'clock',
        variant: 'warning',
        onClick: () => setStatusFilter('PENDING'),
      },
      {
        title: t('reservations.confirmedHarvests'),
        value: stats.confirmed,
        icon: 'check-circle',
        variant: 'emerald',
        onClick: () => setStatusFilter('CONFIRMED'),
      },
      {
        title: isFarmer ? t('reservations.reservedAllocation') : t('reservations.reservedQuantity'),
        value: t('reservations.unitsSuffix', { qty: stats.totalQuantity }),
        icon: 'package',
        variant: 'brand',
        onClick: () => setStatusFilter('ALL'),
      },
      {
        title: isFarmer ? t('reservations.connectedBuyers') : t('reservations.connectedFarmers'),
        value: stats.uniqueContacts,
        icon: 'layers',
        variant: 'info',
      },
    ],
    [isFarmer, stats, t]
  );

  const filterTabs = useMemo(
    () =>
      RESERVATION_FILTER_TABS.map((tab) => ({
        key: tab.key,
        label: tab.key === 'ALL' ? t('common.all') : getReservationStatusLabel(t, tab.key),
        count:
          tab.key === 'ALL'
            ? stats.total
            : tab.key === 'PENDING'
            ? stats.pending
            : tab.key === 'CONFIRMED'
            ? stats.confirmed
            : stats.cancelled,
      })),
    [stats, t]
  );

  const isAnyMutationBusy = isApproving || isRejecting || isCancelling;

  return (
    <WorkspacePage>
      <PageHeader
        title={isFarmer ? t('reservations.titleFarmer') : t('reservations.titleBuyer')}
        description={
          isFarmer
            ? t('reservations.subtitleFarmer')
            : t('reservations.subtitleBuyer')
        }
        badge={
          <Badge
            variant={isFarmer ? 'brand' : 'submitted'}
            icon={<AppIcon name="calendar-check" size="sm" />}
          >
            {isFarmer ? t('reservations.badgeFarmer') : t('reservations.badgeBuyer')}
          </Badge>
        }
        actions={
          isFarmer ? (
            <Link
              to="/farmer/crops"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 type-label transition-standard state focus-ring touch-target"
            >
              <AppIcon name="leaf" size="sm" />
              <span>{t('reservations.cropLifecycle')}</span>
            </Link>
          ) : (
            <Link
              to="/marketplace?prebookable=true"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] bg-primary text-on-primary hover:bg-primary/90 type-label transition-standard state focus-ring touch-target"
            >
              <AppIcon name="store" size="sm" />
              <span>{t('reservations.browsePrebookable')}</span>
            </Link>
          )
        }
      />

      <OrderStatsStrip items={metricItems} loading={isLoading} />

      <OrdersFilterBar
        tabs={filterTabs}
        activeTab={statusFilter}
        onTabChange={setStatusFilter}
        tabListLabel={t('reservations.filterAria')}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          isFarmer
            ? t('reservations.searchFarmerPlaceholder')
            : t('reservations.searchBuyerPlaceholder')
        }
        searchAriaLabel={
          isFarmer ? t('reservations.searchFarmerPlaceholder') : t('reservations.searchBuyerPlaceholder')
        }
      />

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label={t('reservations.loadingAria')}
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
          title={t('reservations.loadErrorTitle')}
          description={extractApiErrorMessage(
            error,
            t('reservations.loadErrorFallback')
          )}
          onRetry={() => void refetch()}
        />
      ) : filteredReservations.length === 0 ? (
        stats.total === 0 ? (
          <EmptyState
            icon={<AppIcon name="calendar-check" size="xl" className="text-primary" />}
            iconVariant="brand"
            title={isFarmer ? t('reservations.emptyFarmerTitle') : t('reservations.emptyBuyerTitle')}
            description={
              isFarmer
                ? t('reservations.emptyFarmerDesc')
                : t('reservations.emptyBuyerDesc')
            }
            action={
              isFarmer
                ? {
                    label: t('reservations.cropLifecycle'),
                    icon: <AppIcon name="leaf" size="sm" />,
                    onClick: () => navigate('/farmer/crops'),
                  }
                : {
                    label: t('reservations.explorePrebookings'),
                    icon: <AppIcon name="store" size="sm" />,
                    onClick: () => navigate('/marketplace?prebookable=true'),
                  }
            }
            className="max-w-xl mx-auto py-16"
          />
        ) : (
          <EmptyState
            icon={
              <AppIcon
                name="sparkles"
                size="xl"
                className="text-on-surface-variant"
              />
            }
            iconVariant="neutral"
            title={t('reservations.emptyFilteredTitle')}
            description={t('reservations.emptyFilteredDesc')}
            action={{
              label: t('marketplace.resetFilters'),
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
        title={t('reservations.cancelModalTitle')}
        description={
          confirmCancelModal
            ? t('reservations.cancelModalDesc', {
                qty: confirmCancelModal.quantity_reserved,
                unit: getUnitLabel(t, confirmCancelModal.unit || 'unit'),
                crop: confirmCancelModal.crop_name,
                farmer: confirmCancelModal.farmer_name || t('reservations.verifiedGrower'),
              })
            : ''
        }
        confirmLabel={t('reservations.cancelConfirmBtn')}
        cancelLabel={t('reservations.keepReservationBtn')}
        isLoading={isCancelling}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmRejectModal)}
        onClose={() => {
          if (!isRejecting) setConfirmRejectModal(null);
        }}
        onConfirm={handleConfirmReject}
        variant="danger"
        title={t('reservations.rejectModalTitle')}
        description={
          confirmRejectModal
            ? t('reservations.rejectModalDesc', {
                buyer: confirmRejectModal.buyer_name,
                qty: confirmRejectModal.quantity_reserved,
                unit: getUnitLabel(t, confirmRejectModal.unit || 'unit'),
                crop: confirmRejectModal.crop_name,
              })
            : ''
        }
        confirmLabel={t('reservations.rejectConfirmBtn')}
        cancelLabel={t('reservations.dismissBtn')}
        isLoading={isRejecting}
      />
    </WorkspacePage>
  );
}
