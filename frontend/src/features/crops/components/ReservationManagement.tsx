import React, { useState } from 'react';
import {
  useGetReservationsQuery,
  useApproveReservationMutation,
  useRejectReservationMutation,
} from '../cropsApi';
import { Icon } from '@/components/ui/Icon';
import { toast } from 'sonner';
import { Button, Badge, StatusBadge } from '@/components/ui';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';

export const ReservationManagement: React.FC = () => {
  const { data: reservations, isLoading } = useGetReservationsQuery();
  const [approveReservation, { isLoading: isApproving }] = useApproveReservationMutation();
  const [rejectReservation, { isLoading: isRejecting }] = useRejectReservationMutation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const handleApprove = async (id: number, buyerName?: string) => {
    try {
      setProcessingId(id);
      await approveReservation(id).unwrap();
      toast.success(buyerName ? `Reservation for ${buyerName} approved!` : 'Reservation approved successfully');
    } catch {
      toast.error('Failed to approve reservation');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: number, buyerName?: string) => {
    try {
      setProcessingId(id);
      await rejectReservation(id).unwrap();
      toast.success(buyerName ? `Reservation for ${buyerName} rejected` : 'Reservation rejected');
    } catch {
      toast.error('Failed to reject reservation');
    } finally {
      setProcessingId(null);
    }
  };

  if (isLoading) return null;

  const pendingReservations = reservations?.filter((r) => r.reservation_status === 'PENDING') || [];
  const processedReservations = reservations?.filter((r) => r.reservation_status !== 'PENDING') || [];
  const totalCount = reservations?.length || 0;

  return (
    <div className="pt-2">
      <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden">
        {/* Toggle Header */}
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="state focus-ring w-full flex items-center justify-between gap-3 p-4 min-[600px]:p-5 text-left hover:bg-state-hover transition-colors cursor-pointer"
          aria-expanded={isExpanded}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="people" size="sm" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="[font:var(--type-subtitle)] text-on-surface">
                  Buyer Pre-booking Reservations
                </h3>
                {pendingReservations.length > 0 && (
                  <Badge variant="pending" size="sm" className="tabular-nums">
                    {pendingReservations.length} Pending
                  </Badge>
                )}
              </div>
              <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 tabular-nums">
                {totalCount} total pre-booking {totalCount === 1 ? 'request' : 'requests'} across your crop lifecycles
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-on-surface-variant shrink-0">
            <span className="[font:var(--type-caption)] font-medium hidden min-[600px]:inline text-on-surface-variant">
              {isExpanded ? 'Hide Panel' : 'Manage Requests'}
            </span>
            <Icon
              name="expand_more"
              size="sm"
              className={cn('transition-transform duration-[var(--motion-normal)]', isExpanded && 'rotate-180')}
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
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, ease: 'easeInOut' }}
              className="border-t border-outline-variant bg-surface-container/60 overflow-hidden"
            >
              <div className="p-4 min-[600px]:p-6 space-y-6">
                {/* 1. Pending Reservations Section */}
                {pendingReservations.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-1">
                      <h4 className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-warning flex items-center gap-1.5 tabular-nums">
                        <Icon name="schedule" size="sm" /> Action Required ({pendingReservations.length})
                      </h4>
                      <span className="[font:var(--type-caption)] text-on-surface-variant">
                        Confirm allocations before harvest completion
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
                                <span className="[font:var(--type-label)] text-on-surface">
                                  {res.buyer_name}
                                </span>
                                <Badge variant="pending" size="sm">
                                  Pending
                                </Badge>
                                <span className="[font:var(--type-caption)] font-medium text-primary inline-flex items-center gap-1">
                                  <Icon name="inventory_2" size="sm" />
                                  {res.crop_name}
                                </span>
                              </div>

                              <p className="[font:var(--type-caption)] text-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  Requested quantity:{' '}
                                  <strong className="text-on-surface font-medium tabular-nums">
                                    {res.quantity_reserved} units
                                  </strong>
                                </span>
                                <span aria-hidden="true" className="hidden min-[600px]:inline">•</span>
                                <span className="inline-flex items-center gap-1 text-on-surface-variant">
                                  <Icon name="calendar_month" size="sm" />
                                  {new Date(res.reserved_at).toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-2 w-full min-[600px]:w-auto shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleReject(res.id, res.buyer_name)}
                                disabled={isThisProcessing || isRejecting || isApproving}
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
                                disabled={isThisProcessing || isRejecting || isApproving}
                                isLoading={isThisProcessing && isApproving}
                                leftIcon={<Icon name="check_circle" size="sm" />}
                                className="flex-1 min-[600px]:flex-none"
                              >
                                Approve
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
                    <h4 className="[font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant flex items-center gap-1.5 tabular-nums">
                      <Icon name="check_circle" size="sm" className="text-primary" /> Pre-booking History ({processedReservations.length})
                    </h4>

                    <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant overflow-hidden divide-y divide-outline-variant">
                      {processedReservations.map((res) => (
                        <div
                          key={res.id}
                          className="p-3.5 min-[600px]:p-4 flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-2.5 hover:bg-state-hover transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="[font:var(--type-label)] text-on-surface">
                              {res.buyer_name}
                              <span className="font-normal text-on-surface-variant ml-1.5 tabular-nums">
                                • {res.quantity_reserved} units of {res.crop_name}
                              </span>
                            </p>
                            <p className="text-on-surface-variant [font:var(--type-caption)]">
                              Requested on {new Date(res.reserved_at).toLocaleDateString()}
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
                            className="self-start min-[600px]:self-center shrink-0 capitalize"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Empty State if no reservations */}
                {totalCount === 0 && (
                  <div className="py-8 px-4 text-center space-y-3">
                    <div className="w-12 h-12 rounded-[var(--radius-full)] bg-primary-container text-on-primary-container flex items-center justify-center mx-auto">
                      <Icon name="inventory_2" size="md" />
                    </div>
                    <div>
                      <h4 className="[font:var(--type-subtitle)] text-on-surface">No pre-booking requests yet</h4>
                      <p className="[font:var(--type-caption)] text-on-surface-variant max-w-sm mx-auto mt-1">
                        When buyers pre-book your active crop harvests from the marketplace, their requests will appear here for you to review, approve, or reject.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ReservationManagement;
