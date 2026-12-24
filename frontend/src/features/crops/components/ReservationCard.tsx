import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Avatar, Button, Card, StatusBadge } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getReservationStatusLabel, getUnitLabel } from '@/i18n/labels';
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
  const { t, locale } = useI18n();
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
    : reservation.farmer_name || t('reservations.verifiedGrower');
  const chatTargetId = isFarmer ? reservation.buyer : reservation.farmer_id;
  const statusInfo = getReservationStatusPresentation(reservation.reservation_status);
  const statusLabel =
    reservation.reservation_status === 'PENDING'
      ? t('reservations.pendingApproval')
      : getReservationStatusLabel(t, reservation.reservation_status);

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
                <AppIcon
                  name="leaf"
                  size="xl"
                  className="text-primary"
                />
                <span className="type-caption font-medium text-on-surface-variant">
                  {t('reservations.allocationBanner')}
                </span>
              </div>
            )}

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
              <StatusBadge
                status={statusInfo.badgeStatus}
                label={statusLabel}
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
                <AppIcon
                  name="calendar"
                  size="sm"
                  className="text-on-surface-variant shrink-0"
                />
                <span>
                  {t('product.estHarvestLabel')} {harvestDate ? formatDate(harvestDate, undefined, locale) : t('product.upcoming')}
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
                    {isFarmer ? t('reservations.requestedByBuyer') : t('reservations.farmProducer')}
                  </p>
                  <p className="type-label text-on-surface truncate m-0">{contactName}</p>
                </div>
              </div>

              {chatTargetId ? (
                <Link
                  to={`/messages?user=${chatTargetId}`}
                  aria-label={t('reservations.messageAria', { name: contactName })}
                  title={t('reservations.messageAria', { name: contactName })}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] bg-surface border border-outline-variant hover:border-primary text-on-surface-variant hover:text-primary transition-standard state focus-ring touch-target shrink-0"
                >
                  <AppIcon name="chat" size="sm" />
                </Link>
              ) : (
                <span
                  role="img"
                  aria-label={t('reservations.chatUnavailableAria')}
                  title={t('reservations.chatUnavailableAria')}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] bg-surface-variant border border-outline-variant text-on-surface-variant opacity-50 shrink-0"
                >
                  <AppIcon name="chat" size="sm" />
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                <span className="type-caption text-on-surface-variant font-medium uppercase tracking-wider block">
                  {t('reservations.reservedQtyLabel')}
                </span>
                <span className="type-label text-on-surface tabular-nums">
                  {reservation.quantity_reserved} {getUnitLabel(t, reservation.unit || 'unit')}
                </span>
              </div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                <span className="type-caption text-on-surface-variant font-medium uppercase tracking-wider block">
                  {t('reservations.estimatedTotalLabel')}
                </span>
                <span className="type-label text-primary tabular-nums">
                  {estimatedTotal || t('reservations.tbdAtHarvest')}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between type-caption text-on-surface-variant pt-2 border-t border-outline-variant">
              <span>{t('reservations.requestedOn')}</span>
              <span className="font-medium text-on-surface tabular-nums">
                {formatDate(reservation.reserved_at, undefined, locale)}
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
                  leftIcon={<AppIcon name="x-circle" size="sm" />}
                  className="flex-1 text-error border-error/40 hover:bg-error-container/40"
                >
                  {t('reservations.rejectBtn')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onApprove(reservation)}
                  disabled={isActionLoading || isActionBusy}
                  isLoading={isActionLoading}
                  leftIcon={<AppIcon name="check-circle" size="sm" />}
                  className="flex-1"
                >
                  {t('reservations.approveBtn')}
                </Button>
              </div>
            ) : reservation.reservation_status === 'CONFIRMED' ? (
              <div className="w-full text-center py-2 px-3 bg-success-container rounded-[var(--radius-md)] type-caption font-medium text-success flex items-center justify-center gap-1.5">
                <AppIcon name="check-circle" size="sm" />
                <span>{t('reservations.allocationSecured')}</span>
              </div>
            ) : (
              <div className="w-full text-center py-2 px-3 bg-surface-container border border-outline-variant rounded-[var(--radius-md)] type-caption font-medium text-on-surface-variant">
                {t('reservations.reservationStatusNote', { status: getReservationStatusLabel(t, reservation.reservation_status) })}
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
                leftIcon={<AppIcon name="x-circle" size="sm" />}
                className="w-full text-error border-error/40 hover:bg-error-container/40"
              >
                {t('reservations.cancelReservationBtn')}
              </Button>
            </div>
          ) : reservation.reservation_status === 'CONFIRMED' ? (
            <div className="space-y-2 pt-[var(--space-2)]">
              <div className="w-full text-center py-2 px-3 bg-success-container rounded-[var(--radius-md)] type-caption font-medium text-success flex items-center justify-center gap-1.5">
                <AppIcon name="check-circle" size="sm" />
                <span>{t('reservations.confirmedByFarmer')}</span>
              </div>
              {reservation.product_slug && (
                <Link
                  to={`/marketplace/${reservation.product_slug}`}
                  className="w-full inline-flex items-center justify-center min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 type-label transition-standard state focus-ring touch-target"
                >
                  {t('reservations.viewMarketplaceListing')}
                </Link>
              )}
            </div>
          ) : (
            <div className="w-full text-center py-2 px-3 bg-surface-container border border-outline-variant rounded-[var(--radius-md)] type-caption font-medium text-on-surface-variant">
              {t('reservations.prebookingStatusNote', { status: getReservationStatusLabel(t, reservation.reservation_status) })}
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
};
