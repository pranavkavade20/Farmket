import React from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { closeStageUpdateModal } from '../cropsSlice';
import { useUpdateCropStageMutation, useGetCropDetailsQuery } from '../cropsApi';
import { toast } from 'sonner';
import { Modal, Button, Textarea, Badge } from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import type { CropStage } from '@/types/crops';

const stageSchema = z.object({
  stage: z.enum(['PLANTED', 'GROWING', 'NEAR_HARVEST', 'HARVESTED']),
  remarks: z.string().optional(),
});

type StageFormData = z.infer<typeof stageSchema>;

interface StageOption {
  id: CropStage;
  label: string;
  description: string;
  iconName: IconName;
}

const STAGE_OPTIONS: StageOption[] = [
  {
    id: 'PLANTED',
    label: 'Planted',
    description: 'Seeds sown, initial germination underway',
    iconName: 'eco',
  },
  {
    id: 'GROWING',
    label: 'Actively Growing',
    description: 'Vegetative growth, irrigation & foliage development',
    iconName: 'trending_up',
  },
  {
    id: 'NEAR_HARVEST',
    label: 'Near Harvest',
    description: 'Crops maturing, expected to harvest within 14 days',
    iconName: 'schedule',
  },
  {
    id: 'HARVESTED',
    label: 'Harvested',
    description: 'Harvest complete, ready to distribute to buyers',
    iconName: 'inventory_2',
  },
];

export const StageUpdateModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isStageUpdateModalOpen, selectedCropId } = useAppSelector((state) => state.crops);
  const [updateStage, { isLoading }] = useUpdateCropStageMutation();

  const { data: currentCrop } = useGetCropDetailsQuery(selectedCropId ?? 0, {
    skip: !selectedCropId || !isStageUpdateModalOpen,
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
    reset,
  } = useForm<StageFormData>({
    resolver: zodResolver(stageSchema),
    defaultValues: {
      stage: 'GROWING',
    },
  });

  const selectedStage = useWatch({ control, name: 'stage' });

  // Sync current stage when modal opens with crop data
  React.useEffect(() => {
    if (currentCrop?.stage) {
      const stages: CropStage[] = ['PLANTED', 'GROWING', 'NEAR_HARVEST', 'HARVESTED'];
      const currentIndex = stages.indexOf(currentCrop.stage);
      // Default to next stage if available, otherwise current stage
      const nextStage = currentIndex >= 0 && currentIndex < stages.length - 1
        ? stages[currentIndex + 1]
        : currentCrop.stage;
      setValue('stage', nextStage);
    }
  }, [currentCrop, setValue]);

  const handleClose = () => {
    dispatch(closeStageUpdateModal());
    reset();
  };

  const onSubmit = async (data: StageFormData) => {
    if (!selectedCropId) return;
    try {
      await updateStage({ id: selectedCropId, ...data }).unwrap();
      toast.success('Crop stage updated successfully! Interested buyers will be notified.');
      handleClose();
    } catch (err: unknown) {
      toast.error((err as { data?: { error?: string } })?.data?.error || 'Failed to update stage');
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
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="stage-update-form"
            variant="filled"
            isLoading={isLoading}
            leftIcon={<Icon name="auto_awesome" size="sm" />}
          >
            Update Stage
          </Button>
        </>
      }
    >
      <form id="stage-update-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Interactive Stage Cards */}
        <div className="space-y-2">
          <label className="block [font:var(--type-caption)] uppercase tracking-wider font-medium text-on-surface-variant">
            Select New Stage *
          </label>
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Growth Stage">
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
                    <Icon name={opt.iconName} size="sm" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className={cn('[font:var(--type-label)]', isSelected ? 'text-primary' : 'text-on-surface')}>
                        {opt.label}
                      </span>
                      {isCurrent ? (
                        <Badge variant="default" size="sm">
                          Current
                        </Badge>
                      ) : isSelected ? (
                        <Icon name="check" size="sm" className="text-primary shrink-0" />
                      ) : null}
                    </div>
                    <p className="[font:var(--type-caption)] text-on-surface-variant leading-snug line-clamp-2">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {errors.stage && (
            <p className="[font:var(--type-caption)] text-error font-medium mt-1">{errors.stage.message}</p>
          )}
        </div>

        {/* Remarks Input */}
        <div>
          <Textarea
            label="Field Remarks & Harvest Observations (Optional)"
            placeholder="E.g., Flowering stage reached, organic neem spray applied, weather favorable..."
            rows={3}
            error={errors.remarks?.message}
            {...register('remarks')}
            helperText="Notes are logged in your crop's historical timeline for buyer transparency."
          />
        </div>
      </form>
    </Modal>
  );
};

export default StageUpdateModal;
