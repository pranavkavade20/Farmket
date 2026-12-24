import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Alert, AppIcon, Button, ErrorState, Input, Modal } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import {
  extractApiErrorMessage,
  formatCurrencyINR,
  formatDate,
  parseNumericValue,
} from '@/lib/utils';
import { useReserveCropMutation, useGetCropDetailsQuery } from '../cropsApi';
import { closeReservationModal } from '../cropsSlice';
import {
  createReservationRequestSchema,
  type ReservationRequestFormValues,
} from '../schemas/cropSchemas';

export const CropReservationModal: React.FC = () => {
  const { t, locale } = useI18n();
  const dispatch = useAppDispatch();
  const { isReservationModalOpen, selectedCropId } = useAppSelector((state) => state.crops);

  const {
    data: crop,
    isLoading: isLoadingCrop,
    isError,
    refetch,
  } = useGetCropDetailsQuery(selectedCropId ?? 0, {
    skip: !selectedCropId || !isReservationModalOpen,
  });

  const [reserveCrop, { isLoading: isReserving }] = useReserveCropMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const maxAvailable = Number(crop?.available_quantity || 0);
  const rawUnit = crop?.product_details?.unit || 'unit';
  const unit = getUnitLabel(t, rawUnit);
  const cropName = crop?.product_details?.name || crop?.crop_name || t('crops.farmCropDefault');

  const schema = useMemo(
    () => createReservationRequestSchema(maxAvailable, unit),
    [maxAvailable, unit]
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReservationRequestFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { quantity: '' },
  });

  const quantityStr = useWatch({ control, name: 'quantity' });
  const numericQty = parseNumericValue(quantityStr);

  if (!isReservationModalOpen || !selectedCropId) return null;

  const handleClose = () => {
    setSubmitError(null);
    reset({ quantity: '' });
    dispatch(closeReservationModal());
  };

  const unitPrice = parseNumericValue(crop?.product_details?.price);
  const estimatedCost =
    unitPrice > 0 && numericQty > 0
      ? formatCurrencyINR(numericQty * unitPrice, { maximumFractionDigits: 2, locale })
      : null;

  const onSubmit = async (values: ReservationRequestFormValues) => {
    if (!crop) return;
    setSubmitError(null);
    try {
      await reserveCrop({ id: selectedCropId, quantity: Number(values.quantity) }).unwrap();
      toast.success(t('reservations.modalSubmitToast'));
      handleClose();
    } catch (error) {
      const message = extractApiErrorMessage(error, t('product.prebookFailToast'));
      setSubmitError(message);
      toast.error(message);
    }
  };

  const qtyError = errors.quantity?.message
    ? t(errors.quantity.message, { max: maxAvailable, unit }, errors.quantity.message)
    : undefined;

  return (
    <Modal
      isOpen={isReservationModalOpen}
      onClose={handleClose}
      title={t('reservations.modalTitle', { name: cropName })}
      description={t('reservations.modalDesc')}
      size="sm"
    >
      {isError ? (
        <ErrorState
          size="sm"
          title={t('reservations.modalLoadError')}
          description={t('reservations.modalLoadErrorDesc')}
          onRetry={() => refetch()}
        />
      ) : isLoadingCrop || !crop ? (
        <div className="p-10 flex flex-col items-center justify-center space-y-3">
          <AppIcon name="loader" size="xl" className="text-primary" />
          <p className="type-caption text-on-surface-variant font-medium">
            {t('reservations.modalLoading')}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {submitError && (
            <Alert variant="danger" title={t('reservations.modalSubmitErrorTitle')}>
              {submitError}
            </Alert>
          )}

          {/* Crop Overview Banner */}
          <Alert variant="info" icon={<AppIcon name="leaf" size="sm" />}>
            <div className="space-y-1">
              <p className="type-label text-on-secondary-container">{cropName}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-on-secondary-container/90">
                <span>
                  <strong className="font-medium text-on-secondary-container">{t('reservations.modalAvailable')}</strong>{' '}
                  <span className="tabular-nums">
                    {crop.available_quantity} {unit}
                  </span>
                </span>
                <span aria-hidden="true" className="hidden min-[600px]:inline">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <AppIcon name="calendar" size="sm" />
                  <strong className="font-medium text-on-secondary-container">{t('reservations.modalExpected')}</strong>{' '}
                  {formatDate(crop.expected_harvest_date, undefined, locale)}
                </span>
              </div>
            </div>
          </Alert>

          {/* Quantity Input */}
          <Input
            id="reserve-quantity"
            label={t('reservations.modalQtyLabel', { unit })}
            type="number"
            min="0.1"
            max={maxAvailable}
            step="0.1"
            inputMode="decimal"
            placeholder={t('reservations.modalQtyPlaceholder', { max: maxAvailable, unit })}
            icon={<AppIcon name="package" size="sm" />}
            error={qtyError}
            helperText={t('reservations.modalQtyHelper', { max: maxAvailable, unit })}
            disabled={isReserving}
            {...register('quantity')}
          />

          {/* Cost Estimate Preview */}
          {estimatedCost && (
            <div className="flex items-center justify-between p-3 rounded-[var(--radius-chip)] bg-surface border border-outline-variant type-caption">
              <span className="text-on-surface-variant font-medium">{t('product.estimatedHarvestValue')}</span>
              <span className="text-primary type-label tabular-nums">{estimatedCost}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isReserving}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isReserving || maxAvailable <= 0}
              isLoading={isReserving}
              leftIcon={<AppIcon name="sparkles" size="sm" />}
            >
              {t('reservations.confirmPrebooking')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default CropReservationModal;
