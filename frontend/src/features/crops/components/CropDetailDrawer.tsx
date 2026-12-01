import React, { useEffect, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { closeCropDetail, openStageUpdateModal } from '../cropsSlice';
import {
  useGetCropDetailsQuery,
  useApproveReservationMutation,
  useRejectReservationMutation,
} from '../cropsApi';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { CropLifecycleStepper } from './CropLifecycleStepper';
import { getHarvestTiming, formatCropQuantity } from '../utils/cropUtils';
import { Button, IconButton, Badge, StatusBadge, Icon } from '@/components/ui';

export const CropDetailDrawer: React.FC = () => {
  const dispatch = useAppDispatch();
  const prefersReducedMotion = useReducedMotion();
  const { isDetailDrawerOpen, selectedDetailCropId } = useAppSelector((state) => state.crops);

  const { data: crop, isLoading } = useGetCropDetailsQuery(selectedDetailCropId ?? 0, {
    skip: !selectedDetailCropId || !isDetailDrawerOpen,
  });

  const [approveReservation, { isLoading: isApproving }] = useApproveReservationMutation();
  const [rejectReservation, { isLoading: isRejecting }] = useRejectReservationMutation();

  const handleClose = useCallback(() => {
    dispatch(closeCropDetail());
  }, [dispatch]);

  const handleOpenStageModal = () => {
    if (selectedDetailCropId) {
      dispatch(openStageUpdateModal(selectedDetailCropId));
    }
  };

  // Keyboard Escape listener
  useEffect(() => {
    if (!isDetailDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDetailDrawerOpen, handleClose]);

  const handleApprove = async (resId: number, buyerName: string) => {
    try {
      await approveReservation(resId).unwrap();
      toast.success(`Reservation for ${buyerName} approved!`);
    } catch {
      toast.error('Failed to approve reservation');
    }
  };

  const handleReject = async (resId: number, buyerName: string) => {
    try {
      await rejectReservation(resId).unwrap();
      toast.success(`Reservation for ${buyerName} rejected`);
    } catch {
      toast.error('Failed to reject reservation');
    }
  };

  if (!isDetailDrawerOpen) return null;

  const timing = crop
    ? getHarvestTiming(crop.expected_harvest_date, crop.stage, crop.actual_harvest_date)
    : null;

  const unit = crop?.product_details?.unit || 'units';
  const cropName = crop?.product_details?.name || crop?.crop_name || 'Crop Details';
  const imageUrl = crop?.product_details?.images?.[0]?.image;

  const pendingReservations = crop?.reservations?.filter((r) => r.reservation_status === 'PENDING') || [];
  const processedReservations = crop?.reservations?.filter((r) => r.reservation_status !== 'PENDING') || [];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-hidden flex justify-end" role="dialog" aria-modal="true" aria-label={cropName}>
        {/* Backdrop */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
          onClick={handleClose}
          className="fixed inset-0 bg-scrim"
          aria-hidden="true"
        />

        {/* Drawer Panel */}
        <motion.div
          initial={prefersReducedMotion ? false : { x: '100%' }}
          animate={{ x: 0 }}
          exit={prefersReducedMotion ? { x: 0 } : { x: '100%' }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', damping: 26, stiffness: 240 }
          }
          className="relative w-full max-w-2xl bg-surface border-l border-outline-variant shadow-e3 h-full flex flex-col z-10 overflow-hidden rounded-none min-[600px]:rounded-l-[var(--radius-sheet)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 p-4 min-[600px]:p-6 border-b border-outline-variant bg-surface shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Icon name="eco" size="sm" />
              </div>
              <div className="min-w-0">
                <h2 className="[font:var(--type-title)] text-on-surface truncate">
                  {cropName}
                </h2>
                <p className="[font:var(--type-caption)] text-on-surface-variant truncate tabular-nums">
                  Crop Cycle #{crop?.id} • Farmer: {crop?.farmer_name || 'You'}
                </p>
              </div>
            </div>

            <IconButton
              icon="close"
              label="Close drawer"
              onClick={handleClose}
              className="shrink-0"
            />
          </div>

          {/* Drawer Body Scroll */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 min-[600px]:p-6 space-y-6">
            {isLoading || !crop ? (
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
                    {imageUrl ? (
                      <img src={imageUrl} alt={cropName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-primary-container/35">
                        <Icon name="eco" size="md" className="h-9 w-9 text-primary mb-1" />
                        <span className="[font:var(--type-caption)] font-medium text-on-surface-variant">
                          Farmket Verified Crop
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-scrim via-transparent to-transparent" />

                    <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-[var(--radius-full)] [font:var(--type-caption)] font-medium bg-surface text-on-surface border border-outline-variant inline-flex items-center gap-1.5">
                        {crop.stage === 'PLANTED' && (
                          <>
                            <Icon name="eco" size="sm" className="text-primary" />
                            <span>Seeded / Planted</span>
                          </>
                        )}
                        {crop.stage === 'GROWING' && (
                          <>
                            <Icon name="trending_up" size="sm" className="text-primary" />
                            <span>Actively Growing</span>
                          </>
                        )}
                        {crop.stage === 'NEAR_HARVEST' && (
                          <>
                            <Icon name="schedule" size="sm" className="text-warning" />
                            <span>Harvest Ready</span>
                          </>
                        )}
                        {crop.stage === 'HARVESTED' && (
                          <>
                            <Icon name="inventory_2" size="sm" className="text-primary" />
                            <span>Harvested & Stocked</span>
                          </>
                        )}
                      </span>

                      {crop.organic && (
                        <span className="px-3 py-1 rounded-[var(--radius-full)] [font:var(--type-caption)] font-medium bg-primary text-on-primary inline-flex items-center gap-1">
                          <Icon name="eco" size="sm" />
                          Organic
                        </span>
                      )}
                    </div>
                  </div>

                  {timing && (
                    <div className="p-3.5 bg-surface flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant">
                      <div className="flex items-center gap-2 min-w-0">
                        {timing.isOverdue ? (
                          <Icon name="error" size="sm" className="text-error shrink-0" />
                        ) : (
                          <Icon name="schedule" size="sm" className="text-primary shrink-0" />
                        )}
                        <span className="[font:var(--type-caption)] font-medium text-on-surface">
                          {timing.label}
                        </span>
                      </div>
                      <span className="[font:var(--type-caption)] text-on-surface-variant font-medium">
                        Target Date: {timing.formattedDate}
                      </span>
                    </div>
                  )}
                </div>

                {/* 2. Lifecycle Stepper Section */}
                <div className="p-4 min-[600px]:p-5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant">
                      Growth Lifecycle Progress
                    </h3>
                    <span className="[font:var(--type-caption)] font-medium text-primary tabular-nums">
                      {crop.progress}% Stage Complete
                    </span>
                  </div>
                  <CropLifecycleStepper currentStage={crop.stage} />
                </div>

                {/* 3. Farm & Yield Metrics */}
                <div className="space-y-2">
                  <h3 className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant">
                    Production & Yield Metrics
                  </h3>
                  <div className="grid grid-cols-2 min-[600px]:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                      <p className="[font:var(--type-caption)] text-on-surface-variant mb-0.5">Sowing Date</p>
                      <p className="[font:var(--type-label)] text-on-surface tabular-nums">
                        {new Date(crop.sowing_date).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                      <p className="[font:var(--type-caption)] text-on-surface-variant mb-0.5">Expected Yield</p>
                      <p className="[font:var(--type-label)] text-on-surface tabular-nums">
                        {formatCropQuantity(crop.expected_quantity, unit)}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant col-span-2 min-[600px]:col-span-1">
                      <p className="[font:var(--type-caption)] text-on-surface-variant mb-0.5">Available Yield</p>
                      <p className="[font:var(--type-label)] text-primary tabular-nums">
                        {formatCropQuantity(crop.available_quantity, unit)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 4. Notes if available */}
                {crop.notes && (
                  <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                    <p className="[font:var(--type-caption)] font-medium text-on-surface-variant mb-1 flex items-center gap-1.5">
                      <Icon name="description" size="sm" className="text-primary" /> Field Observations & Notes
                    </p>
                    <p className="[font:var(--type-body)] text-on-surface leading-relaxed whitespace-pre-wrap">
                      {crop.notes}
                    </p>
                  </div>
                )}

                {/* 5. Integrated Buyer Reservations */}
                <div className="space-y-3 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon name="people" size="sm" className="text-primary" />
                      <h3 className="[font:var(--type-subtitle)] text-on-surface">
                        Buyer Reservations
                      </h3>
                      <Badge variant="brand" size="sm" className="tabular-nums">
                        {crop.reservations?.length || 0}
                      </Badge>
                    </div>

                    {pendingReservations.length > 0 && (
                      <span className="[font:var(--type-caption)] font-medium text-warning inline-flex items-center gap-1 tabular-nums">
                        <Icon name="error" size="sm" />
                        {pendingReservations.length} action required
                      </span>
                    )}
                  </div>

                  {crop.reservations && crop.reservations.length > 0 ? (
                    <div className="space-y-2.5">
                      {/* Pending requests first */}
                      {pendingReservations.map((res) => (
                        <div
                          key={res.id}
                          className="p-3.5 rounded-[var(--radius-card)] bg-surface border border-warning/40 flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="[font:var(--type-label)] text-on-surface">
                                {res.buyer_name}
                              </span>
                              <Badge variant="pending" size="sm">
                                Pending Approval
                              </Badge>
                            </div>
                            <p className="[font:var(--type-caption)] text-on-surface-variant mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>
                                Reserved:{' '}
                                <strong className="font-medium text-on-surface tabular-nums">
                                  {res.quantity_reserved} {unit}
                                </strong>
                              </span>
                              <span aria-hidden="true" className="hidden min-[600px]:inline">•</span>
                              <span>Requested on {new Date(res.reserved_at).toLocaleDateString()}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 w-full min-[600px]:w-auto shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleReject(res.id, res.buyer_name)}
                              disabled={isRejecting || isApproving}
                              leftIcon={<Icon name="cancel" size="sm" />}
                              className="flex-1 min-[600px]:flex-none text-error shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-error)_35%,transparent)] hover:bg-error-container/40"
                            >
                              Reject
                            </Button>
                            <Button
                              type="button"
                              variant="filled"
                              size="sm"
                              onClick={() => handleApprove(res.id, res.buyer_name)}
                              disabled={isRejecting || isApproving}
                              leftIcon={<Icon name="check_circle" size="sm" />}
                              className="flex-1 min-[600px]:flex-none"
                            >
                              Approve
                            </Button>
                          </div>
                        </div>
                      ))}

                      {/* Processed / Confirmed reservations */}
                      {processedReservations.map((res) => (
                        <div
                          key={res.id}
                          className="p-3 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="[font:var(--type-label)] text-on-surface truncate">
                              {res.buyer_name}
                            </p>
                            <p className="text-on-surface-variant [font:var(--type-caption)] tabular-nums">
                              {res.quantity_reserved} {unit} • {new Date(res.reserved_at).toLocaleDateString()}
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
                            label={res.reservation_status}
                            size="sm"
                            className="shrink-0 capitalize"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
                      <Icon name="inventory_2" size="md" className="text-on-surface-variant mx-auto mb-1" />
                      <p className="[font:var(--type-caption)] text-on-surface-variant font-medium">
                        No buyer reservations for this crop yet.
                      </p>
                    </div>
                  )}
                </div>

                {/* 6. Timeline / Stage Journey */}
                <div className="space-y-3 pt-2">
                  <h3 className="[font:var(--type-subtitle)] text-on-surface flex items-center gap-2">
                    <Icon name="schedule" size="sm" className="text-primary" />
                    Lifecycle Timeline & Historical Milestones
                  </h3>

                  {crop.stage_history && crop.stage_history.length > 0 ? (
                    <div className="relative border-l-2 border-outline-variant ml-3 space-y-4 pl-4 py-1">
                      {crop.stage_history.map((entry) => (
                        <div key={entry.id} className="relative">
                          <div className="absolute -left-[23px] top-0.5 w-3 h-3 rounded-[var(--radius-full)] bg-primary border-2 border-surface" />
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="[font:var(--type-label)] text-on-surface">
                              Stage updated to {entry.current_stage.replace(/_/g, ' ')}
                            </p>
                            <span className="[font:var(--type-caption)] text-on-surface-variant shrink-0 tabular-nums">
                              {new Date(entry.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          {entry.remarks && (
                            <p className="[font:var(--type-caption)] text-on-surface-variant mt-1 bg-surface-container p-2.5 rounded-[var(--radius-chip)] border border-outline-variant">
                              "{entry.remarks}"
                            </p>
                          )}
                          {entry.updated_by_name && (
                            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                              Updated by {entry.updated_by_name}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="[font:var(--type-caption)] text-on-surface-variant italic">
                      No lifecycle changes recorded yet.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Drawer Footer Actions */}
          <div className="p-4 min-[600px]:p-5 border-t border-outline-variant bg-surface shrink-0 flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
            >
              Close
            </Button>

            {crop && crop.stage !== 'HARVESTED' && (
              <Button
                type="button"
                variant="filled"
                onClick={handleOpenStageModal}
                leftIcon={<Icon name="trending_up" size="sm" />}
                rightIcon={<Icon name="auto_awesome" size="sm" className="opacity-80" />}
                className="flex-1"
              >
                Update Growth Stage
              </Button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CropDetailDrawer;
