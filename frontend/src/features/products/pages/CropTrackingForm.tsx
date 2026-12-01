import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from "sonner";
import { cropService, type CropTracking } from '../services/cropService';
import CropTimeline from '../components/CropTimeline';
import { Button, Input, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

const schema = z.object({
  sow_date: z.string().min(1, 'Sow date is required'),
  expected_harvest_date: z.string().min(1, 'Harvest date is required'),
});

type FormData = z.infer<typeof schema>;

export default function CropTrackingForm() {
  const { slug } = useParams<{ slug: string }>();
  const [tracking, setTracking] = useState<CropTracking | null>(null);
  const [loading, setLoading] = useState(true);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  useEffect(() => {
    if (slug) {
      cropService.getTracking(slug)
        .then((data: CropTracking[]) => {
          if (data && data.length > 0) {
            setTracking(data[0]);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [slug]);

  const onSubmit = async (data: FormData) => {
    if (!slug) return;
    try {
      if (tracking) {
        toast.success('Crop tracking updated');
      } else {
        const newTracking = await cropService.createTracking(slug, data);
        setTracking(newTracking);
        toast.success('Crop tracking created');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to save tracking details');
    }
  };

  const handleStageUpdate = async (stage: string) => {
    if (!slug || !tracking) return;
    try {
      const res = await cropService.updateStage(slug, tracking.id, stage, 'Updated manually via dashboard');
      setTracking(prev => prev ? { ...prev, current_stage: res.current_stage as CropTracking['current_stage'] } : null);
      toast.success('Stage updated successfully');
    } catch (err) {
      console.error(err);
      toast.error('Failed to update stage');
    }
  };

  if (loading) return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="p-5 min-[600px]:p-6 bg-surface rounded-[var(--radius-card)] border border-outline-variant">
        <div className="skeleton-pulse h-8 w-64 bg-surface-container rounded-[var(--radius-xs)] mb-6" />
        <div className="skeleton-pulse h-48 bg-surface-container rounded-[var(--radius-card)]" />
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="p-5 min-[600px]:p-8 bg-surface rounded-[var(--radius-card)] border border-outline-variant">
        <div className="flex items-center gap-3 mb-6 min-[600px]:mb-8 border-b border-outline-variant pb-5 min-[600px]:pb-6">
          <div className="h-12 w-12 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <Icon name="eco" size="md" />
          </div>
          <div className="min-w-0">
            <h2 className="[font:var(--type-title)] text-on-surface">Track Crop Lifecycle</h2>
            <p className="[font:var(--type-body)] text-on-surface-variant mt-1">
              Manage growth stages and harvesting timeline
            </p>
          </div>
        </div>

        {!tracking ? (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 min-[600px]:space-y-8">
            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4 min-[600px]:gap-6">
              <Input
                type="date"
                label="Sow Date"
                error={errors.sow_date?.message}
                {...register('sow_date')}
              />

              <Input
                type="date"
                label="Expected Harvest Date"
                error={errors.expected_harvest_date?.message}
                {...register('expected_harvest_date')}
              />
            </div>

            <Button
              type="submit"
              variant="filled"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Start Tracking
            </Button>
          </form>
        ) : (
          <div className="space-y-8 min-[600px]:space-y-10">
            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4 bg-surface-container p-5 min-[600px]:p-6 rounded-[var(--radius-card)] border border-outline-variant">
              <div>
                <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider block mb-1">
                  Sown On
                </span>
                <p className="[font:var(--type-subtitle)] font-medium text-on-surface tabular-nums">
                  {new Date(tracking.sow_date).toLocaleDateString()}
                </p>
              </div>
              <div>
                <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider block mb-1">
                  Expected Harvest
                </span>
                <p className="[font:var(--type-subtitle)] font-medium text-on-surface tabular-nums">
                  {new Date(tracking.expected_harvest_date).toLocaleDateString()}
                </p>
              </div>
            </div>

            {(() => {
              const stageMap: Record<string, string> = {
                sown: 'PLANTED',
                growing: 'GROWING',
                ready_for_harvest: 'NEAR_HARVEST',
                harvested: 'HARVESTED'
              };
              const mappedHistory = tracking.status_history.map(h => ({
                id: h.id,
                current_stage: stageMap[h.status] || h.status,
                timestamp: h.changed_at,
                remarks: h.notes,
                updated_by_name: '',
                previous_stage: null,
                updated_by: null,
              }));
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              return <CropTimeline currentStage={stageMap[tracking.current_stage] || tracking.current_stage} history={mappedHistory as any} />
            })()}

            <div className="pt-6 border-t border-outline-variant">
              <h4 className="[font:var(--type-subtitle)] text-on-surface mb-4">Update Stage</h4>
              <div className="flex flex-wrap gap-2.5">
                {['sown', 'growing', 'ready_for_harvest', 'harvested'].map(stage => {
                  const isCurrent = tracking.current_stage === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => handleStageUpdate(stage)}
                      disabled={isCurrent}
                      aria-pressed={isCurrent}
                      className={cn(
                        'state focus-ring touch-target px-4 py-2.5 min-h-[var(--size-control-h)] rounded-[var(--radius-button)] [font:var(--type-label)] transition-colors border cursor-pointer disabled:cursor-default',
                        isCurrent
                          ? 'bg-primary-container text-on-primary-container border-primary'
                          : 'bg-surface border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                      )}
                    >
                      {stage.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
