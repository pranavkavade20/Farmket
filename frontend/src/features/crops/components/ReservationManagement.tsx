import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetReservationsQuery,
  useApproveReservationMutation,
  useRejectReservationMutation,
} from '../cropsApi';
import { toast } from 'sonner';
import { AppIcon, Badge, Button, ConfirmDialog, EmptyState, StatusBadge } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getReservationStatusLabel, getUnitLabel } from '@/i18n/labels';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn, extractApiErrorMessage, formatDate } from '@/lib/utils';

export const ReservationManagement: React.FC = () => {
  const { t, locale } = useI18n();
  const { data: reservations, isLoading } = useGetReservationsQuery();
  const [approveReservation, { isLoading: isApproving }] = useApproveReservationMutation();
  const [rejectReservation, { isLoading: isRejecting }] = useRejectReservationMutation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: number; buyerName?: string } | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const handleApprove = async (id: number, buyerName?: string) => {
    try {
      setProcessingId(id);
      await approveReservation(id).unwrap();
      toast.success(
        buyerName ? t('reservations.approvedToast', { name: buyerName }) : t('reservations.allocationSecured')
      );
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('reservations.approveError')));
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    try {
      setProcessingId(rejectTarget.id);
      await rejectReservation(rejectTarget.id).unwrap();
      toast.success(
        rejectTarget.buyerName
          ? t('reservations.rejectedToast', { name: rejectTarget.buyerName })
          : t('reservations.declinedMobile')
      );
      setRejectTarget(null);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('reservations.rejectError')));
    } finally {
      setProcessingId(null);
    }
  };

  if (isLoading) return null;

  const pendingReservations =
    reservations?.filter((r) => r.reservation_status === 'PENDING') || [];
  const processedReservations =
    reservations?.filter((r) => r.reservation_status !== 'PENDING') || [];
  const totalCount = reservations?.length || 0;
  const requestWord = totalCount === 1 ? t('reservations.requestWord_one') : t('reservations.requestWord_other');

  return (
    <div className="pt-2">
      <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden">
        {/* Toggle Header */}
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="state focus-ring w-full flex items-center justify-between gap-3 p-4 min-[600px]:p-5 text-left hover:bg-state-hover transition-colors cursor-pointer"
          aria-expanded={isExpanded}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon name="users" size="sm" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="type-subtitle text-on-surface">
                  {t('reservations.quickQueueTitle')}
                </h3>
                {pendingReservations.length > 0 && (
                  <Badge variant="pending" size="sm" className="tabular-nums">
                    {t('reservations.pendingCountBadge', { count: pendingReservations.length })}
                  </Badge>
                )}
              </div>
              <p className="type-caption text-on-surface-variant mt-0.5 tabular-nums">
                {t('reservations.queueSubtitle', { count: totalCount, word: requestWord })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-on-surface-variant shrink-0">
            <span className="type-caption font-medium hidden min-[600px]:inline text-on-surface-variant">
              {isExpanded ? t('reservations.hideQueue') : t('reservations.reviewRequests')}
            </span>
            <AppIcon
              name="chevron-down"
              size="sm"
              className={cn(
                'transition-transform duration-[var(--motion-normal)] motion-reduce:transition-none',
                isExpanded && 'rotate-180'
              )}
            />
          </div>
        </button>

        {/* Collapsible Content */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={prefersReducedMotion ? { height: 0, opacity: 1 } : { height: 0, opacity: 0 }}
              transition={
                prefersReducedMotion ? { duration: 0 } : { duration: 0.25, ease: 'easeInOut' }
              }
              className="border-t border-outline-variant bg-surface-container/60 overflow-hidden"
            >
              <div className="p-4 min-[600px]:p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-outline-variant bg-surface px-3.5 py-2.5">
                  <p className="type-caption text-on-surface-variant">
                    {t('reservations.openWorkspaceHint')}
                  </p>
                  <Link
                    to="/farmer/prebookings"
                    className="inline-flex items-center gap-1 type-label-small text-primary hover:underline"
                  >
                    <span>{t('reservations.openWorkspaceLink')}</span>
                    <AppIcon name="arrow-up-right" size="xs" />
                  </Link>
                </div>

                {/* 1. Pending Reservations Section */}
                {pendingReservations.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-1">
                      <h4 className="type-overline text-warning flex items-center gap-1.5 tabular-nums">
                        <AppIcon name="clock" size="sm" /> {t('reservations.actionRequiredCount', { count: pendingReservations.length })}
                      </h4>
                      <span className="type-caption text-on-surface-variant">
                        {t('reservations.confirmBeforeHarvest')}
                      </span>
                    </div>

                    <div className="bg-surface rounded-[var(--radius-card)] border border-warning/40 overflow-hidden divide-y divide-outline-variant">
                      {pendingReservations.map((res) => {
                        const isThisProcessing = processingId === res.id;

                        return (
                          <div
                            key={res.id}
                            className="p-4 min-[600px]:p-5 flex flex-col min-[600px]:flex-row gap-4 items-start min-[600px]:items-center justify-between hover:bg-state-hover transition-colors"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="type-label text-on-surface">
                                  {res.buyer_name}
                                </span>
                                <Badge variant="pending" size="sm">
                                  {t('reservations.pending')}
                                </Badge>
                                <span className="type-caption font-medium text-primary inline-flex items-center gap-1">
                                  <AppIcon name="package" size="sm" />
                                  {res.crop_name}
                                </span>
                              </div>

                              <p className="type-caption text-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  {t('reservations.requestedQtyInline')}{' '}
                                  <strong className="text-on-surface font-medium tabular-nums">
                                    {res.quantity_reserved} {getUnitLabel(t, res.unit || 'unit')}
                                  </strong>
                                </span>
                                <span aria-hidden="true" className="hidden min-[600px]:inline">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 text-on-surface-variant">
                                  <AppIcon name="calendar" size="sm" />
                                  {formatDate(res.reserved_at, undefined, locale)}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-2 w-full min-[600px]:w-auto shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setRejectTarget({ id: res.id, buyerName: res.buyer_name })
                                }
                                disabled={isThisProcessing || isRejecting || isApproving}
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
                                disabled={isThisProcessing || isRejecting || isApproving}
                                isLoading={isThisProcessing && isApproving}
                                leftIcon={<AppIcon name="check-circle" size="sm" />}
                                className="flex-1 min-[600px]:flex-none"
                              >
                                {t('reservations.approveBtn')}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Processed Reservations History */}
                {processedReservations.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="type-overline text-on-surface-variant flex items-center gap-1.5 tabular-nums">
                      <AppIcon name="check-circle" size="sm" className="text-primary" /> {t('reservations.recentHistoryCount', { count: processedReservations.length })}
                    </h4>

                    <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant overflow-hidden divide-y divide-outline-variant">
                      {processedReservations.map((res) => (
                        <div
                          key={res.id}
                          className="p-3.5 min-[600px]:p-4 flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-2.5 hover:bg-state-hover transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="type-label text-on-surface">
                              {res.buyer_name}
                              <span className="font-normal text-on-surface-variant ml-1.5 tabular-nums">
                                · {res.quantity_reserved} {getUnitLabel(t, res.unit || 'unit')} · {res.crop_name}
                              </span>
                            </p>
                            <p className="text-on-surface-variant type-caption">
                              {t('reservations.requestedOnDate', { date: formatDate(res.reserved_at, undefined, locale) })}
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
                            className="self-start min-[600px]:self-center shrink-0"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Empty State if no reservations */}
                {totalCount === 0 && (
                  <EmptyState
                    icon={<AppIcon name="package" size="xl" />}
                    iconVariant="brand"
                    size="sm"
                    title={t('reservations.emptyFarmerTitle')}
                    description={t('reservations.emptyFarmerDesc')}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ConfirmDialog
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
        title={t('reservations.rejectModalQueueTitle')}
        description={
          rejectTarget?.buyerName
            ? t('reservations.rejectModalQueueDescNamed', { name: rejectTarget.buyerName })
            : t('reservations.rejectModalQueueDescAnon')
        }
        confirmLabel={t('reservations.rejectRequestBtn')}
        variant="danger"
        isLoading={isRejecting}
      />
    </div>
  );
};

export default ReservationManagement;
