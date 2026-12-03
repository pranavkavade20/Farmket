import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Avatar, Button, Card, Icon, StatusBadge } from '@/components/ui';
import type { CropReservation } from '@/types/crops';
import { formatDate, resolveMediaUrl } from '@/lib/utils';
import { getFadeUpMotion } from '@/styles/motion';
import {
  estimateReservationTotalFormatted,
  getReservationStatusPresentation,
} from '@/features/orders/utils/orderHelpers';
import { CropStageBadge } from './CropStageBadge';

export interface ReservationCardProps {
  reservation: CropReservation;
  isFarmer: boolean;
  isActionLoading: boolean;
  isActionBusy: boolean;
  onApprove: (res: CropReservation) => void;
  onRequestReject: (res: CropReservation) => void;
  onRequestCancel: (res: CropReservation) => void;
}

function getInitials(name?: string | null): string {
  const clean = (name || 'Farmer').trim();
  if (!clean) return 'F';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Reservation card displaying harvest stage, status badge, producer/buyer chat link,
 * reserved allocation value, and role-appropriate approval or cancellation actions.
 */
export const ReservationCard: React.FC<ReservationCardProps> = ({
  reservation,
  isFarmer,
  isActionLoading,
  isActionBusy,
  onApprove,
  onRequestReject,
  onRequestCancel,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const resolvedImg = resolveMediaUrl(reservation.image);
  const showImage = Boolean(resolvedImg) && failedImageUrl !== resolvedImg;

  const estimatedTotal = estimateReservationTotalFormatted(
    reservation.price,
    reservation.quantity_reserved
  );
  const contactName = isFarmer
    ? reservation.buyer_name
    : reservation.farmer_name || 'Verified Grower';
  const chatTargetId = isFarmer ? reservation.buyer : reservation.farmer_id;
  const statusInfo = getReservationStatusPresentation(reservation.reservation_status);

  const harvestDate =
    reservation.expected_harvest_date || reservation.expected_delivery_date;

  return (
    <motion.div
      layout={!prefersReducedMotion}
      {...getFadeUpMotion(prefersReducedMotion, 0)}
      className="h-full"
    >
      <Card
        variant="default"
        className="h-full overflow-hidden flex flex-col justify-between hover:border-primary/40 hover:shadow-e1 group"
      >
        <div>
          <div className="relative h-36 bg-surface-container border-b border-outline-variant overflow-hidden">
            {showImage && resolvedImg ? (
              <img
                src={resolvedImg}
                alt={reservation.crop_name}
                loading="lazy"
                onError={() => setFailedImageUrl(resolvedImg)}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-primary-container/35 text-on-surface-variant gap-1">
                <Icon
                  name="eco"
                  size="md"
                  className="h-8 w-8 text-primary"
                  aria-hidden="true"
                />
                <span className="type-caption font-medium text-on-surface-variant">
                  Farm Harvest Allocation
                </span>
              </div>
            )}

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
              <StatusBadge
                status={statusInfo.badgeStatus}
                label={statusInfo.label}
                size="sm"
              />

              {reservation.crop_stage && (
                <CropStageBadge stage={reservation.crop_stage} size="sm" />
              )}
            </div>
          </div>

          <div className="p-[var(--space-4)] min-[600px]:p-[var(--space-5)] space-y-[var(--space-4)]">
            <div>
              <h3
                className="type-subtitle text-on-surface truncate m-0"
                title={reservation.crop_name}
              >
                {reservation.crop_name}
              </h3>
              <p className="type-caption text-on-surface-variant flex items-center gap-1.5 mt-0.5 mb-0 tabular-nums">
                <Icon
                  name="calendar_month"
                  size="sm"
                  className="text-on-surface-variant shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Est. Harvest: {harvestDate ? formatDate(harvestDate) : 'Upcoming'}
                </span>
              </p>
            </div>

            <div className="flex items-center justify-between gap-[var(--space-3)] p-[var(--space-3)] rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  fallback={getInitials(contactName)}
                  alt={contactName}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="type-caption text-on-surface-variant m-0">
                    {isFarmer ? 'Requested by Buyer' : 'Farm Producer'}
                  </p>
                  <p className="type-label text-on-surface truncate m-0">{contactName}</p>
                </div>
              </div>

              {chatTargetId ? (
                <Link
                  to={`/messages?user=${chatTargetId}`}
                  aria-label={`Message ${contactName}`}
                  title={`Message ${contactName}`}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] bg-surface border border-outline-variant hover:border-primary text-on-surface-variant hover:text-primary transition-standard state focus-ring touch-target shrink-0"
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
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                <span className="type-caption text-on-surface-variant font-medium uppercase tracking-wider block">
                  Reserved Qty
                </span>
                <span className="type-label text-on-surface tabular-nums">
                  {reservation.quantity_reserved} {reservation.unit || 'units'}
                </span>
              </div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                <span className="type-caption text-on-surface-variant font-medium uppercase tracking-wider block">
                  Estimated Total
                </span>
                <span className="type-label text-primary tabular-nums">
                  {estimatedTotal || 'TBD at Harvest'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between type-caption text-on-surface-variant pt-2 border-t border-outline-variant">
              <span>Requested on</span>
              <span className="font-medium text-on-surface tabular-nums">
                {formatDate(reservation.reserved_at)}
              </span>
            </div>
          </div>
        </div>

        <div className="p-[var(--space-4)] min-[600px]:p-[var(--space-5)] pt-0">
          {isFarmer ? (
            reservation.reservation_status === 'PENDING' ? (
              <div className="flex items-center gap-[var(--space-2)] pt-[var(--space-2)]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onRequestReject(reservation)}
                  disabled={isActionLoading || isActionBusy}
                  leftIcon={<Icon name="cancel" size="sm" aria-hidden="true" />}
                  className="flex-1 text-error border-error/40 hover:bg-error-container/40"
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onApprove(reservation)}
                  disabled={isActionLoading || isActionBusy}
                  isLoading={isActionLoading}
                  leftIcon={<Icon name="check_circle" size="sm" aria-hidden="true" />}
                  className="flex-1"
                >
                  Approve
                </Button>
              </div>
            ) : reservation.reservation_status === 'CONFIRMED' ? (
              <div className="w-full text-center py-2 px-3 bg-success-container rounded-[var(--radius-md)] type-caption font-medium text-success flex items-center justify-center gap-1.5">
                <Icon name="check_circle" size="sm" aria-hidden="true" />
                <span>Harvest allocation secured</span>
              </div>
            ) : (
              <div className="w-full text-center py-2 px-3 bg-surface-container border border-outline-variant rounded-[var(--radius-md)] type-caption font-medium text-on-surface-variant">
                Reservation {reservation.reservation_status.toLowerCase()}
              </div>
            )
          ) : reservation.reservation_status === 'PENDING' ? (
            <div className="flex items-center gap-[var(--space-2)] pt-[var(--space-2)]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRequestCancel(reservation)}
                disabled={isActionLoading || isActionBusy}
                leftIcon={<Icon name="cancel" size="sm" aria-hidden="true" />}
                className="w-full text-error border-error/40 hover:bg-error-container/40"
              >
                Cancel Reservation
              </Button>
            </div>
          ) : reservation.reservation_status === 'CONFIRMED' ? (
            <div className="space-y-2 pt-[var(--space-2)]">
              <div className="w-full text-center py-2 px-3 bg-success-container rounded-[var(--radius-md)] type-caption font-medium text-success flex items-center justify-center gap-1.5">
                <Icon name="check_circle" size="sm" aria-hidden="true" />
                <span>Confirmed by Farmer</span>
              </div>
              {reservation.product_slug && (
                <Link
                  to={`/marketplace/${reservation.product_slug}`}
                  className="w-full inline-flex items-center justify-center min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 type-label transition-standard state focus-ring touch-target"
                >
                  View Marketplace Listing
                </Link>
              )}
            </div>
          ) : (
            <div className="w-full text-center py-2 px-3 bg-surface-container border border-outline-variant rounded-[var(--radius-md)] type-caption font-medium text-on-surface-variant">
              Pre-booking {reservation.reservation_status.toLowerCase()}
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
};
