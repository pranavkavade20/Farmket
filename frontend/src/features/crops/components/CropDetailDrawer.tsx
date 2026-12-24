import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { closeCropDetail, openStageUpdateModal } from '../cropsSlice';
import {
  useGetCropDetailsQuery,
  useApproveReservationMutation,
  useRejectReservationMutation,
} from '../cropsApi';
import { toast } from 'sonner';
import { CropLifecycleStepper } from './CropLifecycleStepper';
import { getHarvestTiming, formatCropQuantity } from '../utils/cropUtils';
import {
  AppIcon,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Sheet,
  StatusBadge,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getReservationStatusLabel, getUnitLabel } from '@/i18n/labels';
import { extractApiErrorMessage, formatDate, resolveMediaUrl } from '@/lib/utils';

export const CropDetailDrawer: React.FC = () => {
  const { t, locale } = useI18n();
  const dispatch = useAppDispatch();
  const { isDetailDrawerOpen, selectedDetailCropId } = useAppSelector((state) => state.crops);

  const {
    data: crop,
    isLoading,
    isError,
    refetch,
  } = useGetCropDetailsQuery(selectedDetailCropId ?? 0, {
    skip: !selectedDetailCropId || !isDetailDrawerOpen,
  });

  const [approveReservation, { isLoading: isApproving }] = useApproveReservationMutation();
  const [rejectReservation, { isLoading: isRejecting }] = useRejectReservationMutation();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: number; buyerName: string } | null>(null);

  const handleClose = useCallback(() => {
    setRejectTarget(null);
    dispatch(closeCropDetail());
  }, [dispatch]);

  const handleOpenStageModal = () => {
    if (selectedDetailCropId) {
      dispatch(openStageUpdateModal(selectedDetailCropId));
    }
  };

  const handleApprove = async (resId: number, buyerName: string) => {
    try {
      await approveReservation(resId).unwrap();
      toast.success(t('cropPlanning.resApprovedToast', { name: buyerName }));
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('cropPlanning.resApproveErr')));
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    try {
      await rejectReservation(rejectTarget.id).unwrap();
      toast.success(t('cropPlanning.resRejectedToast', { name: rejectTarget.buyerName }));
      setRejectTarget(null);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('cropPlanning.resRejectErr')));
    }
  };

  const timing = crop
    ? getHarvestTiming(
        crop.expected_harvest_date,
        crop.stage,
        crop.actual_harvest_date,
        new Date(),
        t,
        locale
      )
    : null;

  const unit = getUnitLabel(t, crop?.product_details?.unit) || t('units.unit');
  const cropName = crop?.product_details?.name || crop?.crop_name || t('cropPlanning.drawerFallbackTitle');
  const rawImageUrl = crop?.product_details?.images?.[0]?.image;
  const resolvedImageUrl = rawImageUrl ? resolveMediaUrl(rawImageUrl) : null;
  const showImage = Boolean(resolvedImageUrl && failedSrc !== resolvedImageUrl);

  const pendingReservations = crop?.reservations?.filter((r) => r.reservation_status === 'PENDING') || [];
  const processedReservations = crop?.reservations?.filter((r) => r.reservation_status !== 'PENDING') || [];

  return (
    <>
      <Sheet
        isOpen={isDetailDrawerOpen}
        onClose={handleClose}
        side="right"
        size="lg"
        ariaLabel={cropName}
        className="bg-surface"
        headerClassName="bg-surface p-4 min-[600px]:p-6"
        bodyClassName="p-4 min-[600px]:p-6 space-y-6"
        footerClassName="bg-surface p-4 min-[600px]:p-5"
        header={
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon name="leaf" size="sm" />
            </div>
            <div className="min-w-0">
              <h2 className="type-title text-on-surface truncate">{cropName}</h2>
              <p className="type-caption text-on-surface-variant truncate tabular-nums">
                {crop
                  ? t('cropPlanning.drawerSubtitle', {
                      id: crop.id,
                      farm: crop.farmer_name || t('cropPlanning.yourFarmFallback'),
                    })
                  : t('cropPlanning.loadingCycleDetails')}
              </p>
            </div>
          </div>
        }
        footer={
          <div className="flex items-center gap-3 w-full">
            <Button type="button" variant="outline" onClick={handleClose}>
              {t('common.close')}
            </Button>

            {crop && crop.stage !== 'HARVESTED' && (
              <Button
                type="button"
                variant="primary"
                onClick={handleOpenStageModal}
                leftIcon={<AppIcon name="trending-up" size="sm" />}
                rightIcon={<AppIcon name="sparkles" size="sm" className="opacity-80" />}
                className="flex-1"
              >
                {t('cropPlanning.updateGrowthStageBtn')}
              </Button>
            )}
          </div>
        }
      >
        {isError ? (
          <ErrorState
            title={t('cropPlanning.drawerErrorTitle')}
            description={t('cropPlanning.drawerErrorDesc')}
            onRetry={() => refetch()}
            retrying={isLoading}
          />
        ) : isLoading || !crop ? (
          <div className="space-y-4">
            <div className="h-44 bg-surface-container rounded-[var(--radius-card)] skeleton-pulse" />
            <div className="h-20 bg-surface-container rounded-[var(--radius-card)] skeleton-pulse" />
            <div className="h-40 bg-surface-container rounded-[var(--radius-card)] skeleton-pulse" />
          </div>
        ) : (
          <>
            {/* 1. Hero Image & Overview Status Banner */}
            <div className="relative rounded-[var(--radius-card)] overflow-hidden bg-surface-container border border-outline-variant">
              <div className="h-48 w-full relative">
                {showImage && resolvedImageUrl ? (
                  <img
                    src={resolvedImageUrl}
                    alt={cropName}
                    className="w-full h-full object-cover"
                    onError={() => setFailedSrc(resolvedImageUrl)}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-surface-container-low p-4 text-center">
                    <AppIcon name="leaf" size="lg" className="text-on-surface-variant mb-1" />
                    <span className="type-caption font-medium text-on-surface-variant">
                      {t('cropPlanning.noPhoto')}
                    </span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-scrim/60 via-transparent to-transparent pointer-events-none" />

                <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-[var(--radius-full)] type-caption font-medium bg-surface text-on-surface border border-outline-variant inline-flex items-center gap-1.5">
                    {crop.stage === 'PLANTED' && (
                      <>
                        <AppIcon name="leaf" size="sm" className="text-primary" />
                        <span>{t('cropPlanning.stageSeededLabel')}</span>
                      </>
                    )}
                    {crop.stage === 'GROWING' && (
                      <>
                        <AppIcon name="trending-up" size="sm" className="text-primary" />
                        <span>{t('cropPlanning.stripGrowing')}</span>
                      </>
                    )}
                    {crop.stage === 'NEAR_HARVEST' && (
                      <>
                        <AppIcon name="clock" size="sm" className="text-warning" />
                        <span>{t('cropPlanning.harvestReadyBadge')}</span>
                      </>
                    )}
                    {crop.stage === 'HARVESTED' && (
                      <>
                        <AppIcon name="package" size="sm" className="text-primary" />
                        <span>{t('cropPlanning.stageHarvestedStocked')}</span>
                      </>
                    )}
                  </span>

                  {crop.organic && (
                    <Badge variant="brand" size="sm">
                      {t('marketplace.organic')}
                    </Badge>
                  )}
                </div>
              </div>

              {timing && (
                <div className="p-3.5 bg-surface flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant">
                  <div className="flex items-center gap-2 min-w-0">
                    {timing.isOverdue ? (
                      <AppIcon name="alert-circle" size="sm" className="text-error shrink-0" />
                    ) : (
                      <AppIcon name="clock" size="sm" className="text-primary shrink-0" />
                    )}
                    <span className="type-caption font-medium text-on-surface">{timing.label}</span>
                  </div>
                  <span className="type-caption text-on-surface-variant font-medium">
                    {t('cropPlanning.targetDate', { date: timing.formattedDate })}
                  </span>
                </div>
              )}
            </div>

            {/* 2. Lifecycle Stepper Section */}
            <div className="p-4 min-[600px]:p-5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="type-overline text-on-surface-variant">
                  {t('cropPlanning.growthLifecycleProgress')}
                </h3>
                <span className="type-caption font-medium text-primary tabular-nums">
                  {t('cropPlanning.pctStageComplete', { pct: crop.progress })}
                </span>
              </div>
              <CropLifecycleStepper currentStage={crop.stage} />
            </div>

            {/* 3. Farm & Yield Metrics */}
            <div className="space-y-2">
              <h3 className="type-overline text-on-surface-variant">
                {t('cropPlanning.productionYieldMetrics')}
              </h3>
              <div className="grid grid-cols-2 min-[600px]:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                  <p className="type-caption text-on-surface-variant mb-0.5">{t('cropPlanning.sowingDateLabel')}</p>
                  <p className="type-label text-on-surface tabular-nums">
                    {formatDate(crop.sowing_date, undefined, locale)}
                  </p>
                </div>

                <div className="p-3.5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                  <p className="type-caption text-on-surface-variant mb-0.5">{t('cropPlanning.expectedYieldLabel')}</p>
                  <p className="type-label text-on-surface tabular-nums">
                    {formatCropQuantity(crop.expected_quantity, unit, t)}
                  </p>
                </div>

                <div className="p-3.5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant col-span-2 min-[600px]:col-span-1">
                  <p className="type-caption text-on-surface-variant mb-0.5">{t('cropPlanning.availYield')}</p>
                  <p className="type-label text-primary tabular-nums">
                    {formatCropQuantity(crop.available_quantity, unit, t)}
                  </p>
                </div>
              </div>
            </div>

            {/* 4. Notes if available */}
            {crop.notes && (
              <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                <p className="type-caption font-medium text-on-surface-variant mb-1 flex items-center gap-1.5">
                  <AppIcon name="file-text" size="sm" className="text-primary" /> {t('cropPlanning.fieldObservations')}
                </p>
                <p className="type-body text-on-surface leading-relaxed whitespace-pre-wrap">
                  {crop.notes}
                </p>
              </div>
            )}

            {/* 5. Integrated Buyer Reservations */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AppIcon name="users" size="sm" className="text-primary" />
                  <h3 className="type-subtitle text-on-surface">{t('cropPlanning.buyerReservationsTitle')}</h3>
                  <Badge variant="brand" size="sm" className="tabular-nums">
                    {crop.reservations?.length || 0}
                  </Badge>
                </div>

                <div className="flex items-center gap-3">
                  {pendingReservations.length > 0 && (
                    <span className="type-caption font-medium text-warning inline-flex items-center gap-1 tabular-nums">
                      <AppIcon name="alert-circle" size="sm" />
                      {t('cropPlanning.actionRequiredCount', {
                        count: pendingReservations.length,
                      })}
                    </span>
                  )}
                  <Link
                    to="/farmer/prebookings"
                    onClick={handleClose}
                    className="type-caption font-medium text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <span>{t('cropPlanning.allPreBookingsLink')}</span>
                    <AppIcon name="arrow-up-right" size="xs" />
                  </Link>
                </div>
              </div>

              {crop.reservations && crop.reservations.length > 0 ? (
                <div className="space-y-2.5">
                  {pendingReservations.map((res) => (
                    <div
                      key={res.id}
                      className="p-3.5 rounded-[var(--radius-card)] bg-surface border border-warning/40 flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="type-label text-on-surface">{res.buyer_name}</span>
                          <Badge variant="pending" size="sm">
                            {t('reservations.pendingApproval')}
                          </Badge>
                        </div>
                        <p className="type-caption text-on-surface-variant mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            {t('reservations.reservedQtyLabel')}:{' '}
                            <strong className="font-medium text-on-surface tabular-nums">
                              {res.quantity_reserved} {unit}
                            </strong>
                          </span>
                          <span aria-hidden="true" className="hidden min-[600px]:inline">
                            ·
                          </span>
                          <span>{t('reservations.requestedOnDate', { date: formatDate(res.reserved_at, undefined, locale) })}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 w-full min-[600px]:w-auto shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRejectTarget({ id: res.id, buyerName: res.buyer_name })}
                          disabled={isRejecting || isApproving}
                          leftIcon={<AppIcon name="x-circle" size="sm" />}
                          className="flex-1 min-[600px]:flex-none text-error border-error/40 hover:bg-error-container/40"
                        >
                          {t('reservations.rejectBtn')}
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => handleApprove(res.id, res.buyer_name)}
                          disabled={isRejecting || isApproving}
                          leftIcon={<AppIcon name="check-circle" size="sm" />}
                          className="flex-1 min-[600px]:flex-none"
                        >
                          {t('reservations.approveBtn')}
                        </Button>
                      </div>
                    </div>
                  ))}

                  {processedReservations.map((res) => (
                    <div
                      key={res.id}
                      className="p-3 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="type-label text-on-surface truncate">{res.buyer_name}</p>
                        <p className="text-on-surface-variant type-caption tabular-nums">
                          {res.quantity_reserved} {unit} · {formatDate(res.reserved_at, undefined, locale)}
                        </p>
                      </div>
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
                        label={getReservationStatusLabel(t, res.reservation_status)}
                        size="sm"
                        className="shrink-0"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                  <EmptyState
                    icon={<AppIcon name="package" size="xl" />}
                    size="sm"
                    title={t('cropPlanning.emptyResTitle')}
                    description={t('cropPlanning.emptyResDesc')}
                  />
                </div>
              )}
            </div>

            {/* 6. Timeline / Stage Journey */}
            <div className="space-y-3 pt-2">
              <h3 className="type-subtitle text-on-surface flex items-center gap-2">
                <AppIcon name="clock" size="sm" className="text-primary" />
                {t('cropPlanning.lifecycleTimelineTitle')}
              </h3>

              {crop.stage_history && crop.stage_history.length > 0 ? (
                <div className="relative border-l-2 border-outline-variant ml-3 space-y-4 pl-4 py-1">
                  {crop.stage_history.map((entry) => (
                    <div key={entry.id} className="relative">
                      <div className="absolute -left-[23px] top-0.5 w-3 h-3 rounded-[var(--radius-full)] bg-primary border-2 border-surface" />
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="type-label text-on-surface">
                          {t('cropPlanning.stageUpdatedTo', {
                            stage: getCropStageLabel(t, entry.current_stage),
                          })}
                        </p>
                        <span className="type-caption text-on-surface-variant shrink-0 tabular-nums">
                          {formatDate(entry.timestamp, undefined, locale)}
                        </span>
                      </div>
                      {entry.remarks && (
                        <p className="type-caption text-on-surface-variant mt-1 bg-surface-container p-2.5 rounded-[var(--radius-chip)] border border-outline-variant">
                          &ldquo;{entry.remarks}&rdquo;
                        </p>
                      )}
                      {entry.updated_by_name && (
                        <p className="type-caption text-on-surface-variant mt-0.5">
                          {t('cropPlanning.updatedBy', { name: entry.updated_by_name })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="type-caption text-on-surface-variant italic">
                  {t('cropPlanning.noHistoryYet')}
                </p>
              )}
            </div>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
        title={t('cropPlanning.rejectModalTitle')}
        description={
          rejectTarget
            ? t('cropPlanning.rejectModalDesc', { name: rejectTarget.buyerName })
            : ''
        }
        confirmLabel={t('reservations.rejectRequestBtn')}
        variant="danger"
        isLoading={isRejecting}
      />
    </>
  );
};

export default CropDetailDrawer;
