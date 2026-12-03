import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Alert, Button, ErrorState, Icon, Input, Modal } from '@/components/ui';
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
  const unit = crop?.product_details?.unit || 'units';
  const cropName = crop?.product_details?.name || crop?.crop_name || 'Crop Harvest';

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
      ? formatCurrencyINR(numericQty * unitPrice, { maximumFractionDigits: 2 })
      : null;

  const onSubmit = async (values: ReservationRequestFormValues) => {
    if (!crop) return;
    setSubmitError(null);
    try {
      await reserveCrop({ id: selectedCropId, quantity: Number(values.quantity) }).unwrap();
      toast.success('Pre-booking reservation submitted for farmer approval');
      handleClose();
    } catch (error) {
      const message = extractApiErrorMessage(error, 'Failed to reserve harvest.');
      setSubmitError(message);
      toast.error(message);
    }
  };

  return (
    <Modal
      isOpen={isReservationModalOpen}
      onClose={handleClose}
      title={`Pre-Book Harvest: ${cropName}`}
      description="Reserve fresh harvest allocations directly from the farm before harvesting."
      size="sm"
    >
      {isError ? (
        <ErrorState
          size="sm"
          title="Could not load crop harvest"
          description="Check your connection and retry loading availability."
          onRetry={() => refetch()}
        />
      ) : isLoadingCrop || !crop ? (
        <div className="p-10 flex flex-col items-center justify-center space-y-3">
          <Icon name="progress_activity" size="md" className="h-8 w-8 animate-spin text-primary" />
          <p className="type-caption text-on-surface-variant font-medium">
            Loading crop harvest details...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {submitError && (
            <Alert variant="danger" title="Reservation failed">
              {submitError}
            </Alert>
          )}

          {/* Crop Overview Banner */}
          <Alert variant="info" icon={<Icon name="eco" size="sm" />}>
            <div className="space-y-1">
              <p className="type-label text-on-secondary-container">{cropName}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-on-secondary-container/90">
                <span>
                  <strong className="font-medium text-on-secondary-container">Available:</strong>{' '}
                  <span className="tabular-nums">
                    {crop.available_quantity} {unit}
                  </span>
                </span>
                <span aria-hidden="true" className="hidden min-[600px]:inline">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="calendar_month" size="sm" />
                  <strong className="font-medium text-on-secondary-container">Expected:</strong>{' '}
                  {formatDate(crop.expected_harvest_date)}
                </span>
              </div>
            </div>
          </Alert>

          {/* Quantity Input */}
          <Input
            id="reserve-quantity"
            label={`Quantity to Reserve (${unit}) *`}
            type="number"
            min="0.1"
            max={maxAvailable}
            step="0.1"
            inputMode="decimal"
            placeholder={`Up to ${maxAvailable} ${unit}`}
            icon={<Icon name="inventory_2" size="sm" />}
            error={errors.quantity?.message}
            helperText={`Farmer confirmation required. Maximum order: ${maxAvailable} ${unit}`}
            disabled={isReserving}
            {...register('quantity')}
          />

          {/* Cost Estimate Preview */}
          {estimatedCost && (
            <div className="flex items-center justify-between p-3 rounded-[var(--radius-chip)] bg-surface border border-outline-variant type-caption">
              <span className="text-on-surface-variant font-medium">Estimated Harvest Value</span>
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
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isReserving || maxAvailable <= 0}
              isLoading={isReserving}
              leftIcon={<Icon name="auto_awesome" size="sm" />}
            >
              Confirm Pre-booking
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default CropReservationModal;
