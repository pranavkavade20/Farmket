import React, { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { closeStageUpdateModal } from '../cropsSlice';
import { useUpdateCropStageMutation, useGetCropDetailsQuery } from '../cropsApi';
import { toast } from 'sonner';
import { Alert, Badge, Button, Modal, Textarea } from '@/components/ui';
import { AppIcon, type AppIconName } from '@/components/icons';
import { cn, extractApiErrorMessage } from '@/lib/utils';
import type { CropStage } from '@/types/crops';
import {
  computeNextCropStage,
  stageUpdateSchema,
  type StageUpdateFormValues,
} from '../schemas/cropSchemas';

interface StageOption {
  id: CropStage;
  label: string;
  description: string;
  iconName: AppIconName;
}

const STAGE_OPTIONS: ReadonlyArray<StageOption> = [
  {
    id: 'PLANTED',
    label: 'Planted',
    description: 'Seeds sown, initial germination underway',
    iconName: 'leaf',
  },
  {
    id: 'GROWING',
    label: 'Actively Growing',
    description: 'Vegetative growth, irrigation & foliage development',
    iconName: 'trending-up',
  },
  {
    id: 'NEAR_HARVEST',
    label: 'Near Harvest',
    description: 'Crops maturing, expected to harvest within 14 days',
    iconName: 'clock',
  },
  {
    id: 'HARVESTED',
    label: 'Harvested',
    description: 'Harvest complete, ready to distribute to buyers',
    iconName: 'package',
  },
];

export const StageUpdateModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isStageUpdateModalOpen, selectedCropId } = useAppSelector((state) => state.crops);
  const [updateStage, { isLoading }] = useUpdateCropStageMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: currentCrop } = useGetCropDetailsQuery(selectedCropId ?? 0, {
    skip: !selectedCropId || !isStageUpdateModalOpen,
  });

  const hydratedValues = useMemo<StageUpdateFormValues>(
    () => ({
      stage: computeNextCropStage(currentCrop?.stage),
      remarks: '',
    }),
    [currentCrop?.stage]
  );

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
    reset,
  } = useForm<StageUpdateFormValues>({
    resolver: zodResolver(stageUpdateSchema),
    values: hydratedValues,
  });

  const selectedStage = useWatch({ control, name: 'stage' });

  const handleClose = () => {
    setSubmitError(null);
    dispatch(closeStageUpdateModal());
    reset();
  };

  const onSubmit = async (data: StageUpdateFormValues) => {
    if (!selectedCropId) return;
    setSubmitError(null);
    try {
      await updateStage({ id: selectedCropId, ...data }).unwrap();
      toast.success('Crop stage updated; interested buyers will be notified');
      handleClose();
    } catch (error) {
      const message = extractApiErrorMessage(error, 'Failed to update crop stage.');
      setSubmitError(message);
      toast.error(message);
    }
  };

  const cropName = currentCrop?.product_details?.name || currentCrop?.crop_name;

  return (
    <Modal
      isOpen={isStageUpdateModalOpen}
      onClose={handleClose}
      title="Update Crop Lifecycle Stage"
      description={
        cropName
          ? `Advance ${cropName} to its next lifecycle stage and keep waitlisted buyers informed.`
          : 'Advance lifecycle stages and keep waitlisted buyers informed.'
      }
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="stage-update-form"
            variant="primary"
            isLoading={isLoading}
            leftIcon={<AppIcon name="sparkles" size="sm" />}
          >
            Update Stage
          </Button>
        </>
      }
    >
      <form id="stage-update-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {submitError && (
          <Alert variant="danger" title="Could not update stage">
            {submitError}
          </Alert>
        )}

        {/* Interactive Stage Cards */}
        <div className="space-y-2">
          <span className="block type-overline text-on-surface-variant">
            Select New Stage *
          </span>
          <div
            className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-2.5"
            role="radiogroup"
            aria-label="Growth Stage"
          >
            {STAGE_OPTIONS.map((opt) => {
              const isSelected = selectedStage === opt.id;
              const isCurrent = currentCrop?.stage === opt.id;

              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setValue('stage', opt.id, { shouldValidate: true })}
                  className={cn(
                    'state focus-ring p-3.5 rounded-[var(--radius-card)] border text-left transition-colors flex items-start gap-3 cursor-pointer group',
                    isSelected
                      ? 'border-primary bg-primary-container/35'
                      : 'border-outline-variant bg-surface hover:bg-surface-container hover:border-outline'
                  )}
                >
                  <div
                    className={cn(
                      'w-9 h-9 rounded-[var(--radius-chip)] flex items-center justify-center shrink-0 transition-colors',
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                    )}
                  >
                    <AppIcon name={opt.iconName} size="sm" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span
                        className={cn(
                          'type-label',
                          isSelected ? 'text-primary' : 'text-on-surface'
                        )}
                      >
                        {opt.label}
                      </span>
                      {isCurrent ? (
                        <Badge variant="default" size="sm">
                          Current
                        </Badge>
                      ) : isSelected ? (
                        <AppIcon name="check" size="sm" className="text-primary shrink-0" />
                      ) : null}
                    </div>
                    <p className="type-caption text-on-surface-variant leading-snug line-clamp-2">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {errors.stage && (
            <p className="type-caption text-error font-medium mt-1">{errors.stage.message}</p>
          )}
        </div>

        {/* Remarks Input */}
        <Textarea
          label="Field Remarks & Harvest Observations (Optional)"
          placeholder="E.g., Flowering stage reached, organic neem spray applied, weather favorable..."
          rows={3}
          error={errors.remarks?.message}
          disabled={isLoading}
          helperText="Notes are logged in your crop's historical timeline for buyer transparency."
          {...register('remarks')}
        />
      </form>
    </Modal>
  );
};

export default StageUpdateModal;
