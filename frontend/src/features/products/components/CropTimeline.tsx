import { Icon } from '@/components/ui';
import type { CropStageHistory } from '@/types/crops';
import { cn } from '@/lib/utils/cn';
import { formatDate } from '@/lib/utils/format';

const STAGES = [
  'PLANTED',
  'GROWING',
  'NEAR_HARVEST',
  'HARVESTED',
];

interface Props {
  currentStage: string | null;
  history?: CropStageHistory[];
  className?: string;
}

export default function CropTimeline({ currentStage, history = [], className = '' }: Props) {
  if (!currentStage) return null;

  const currentIndex = STAGES.indexOf(currentStage);

  return (
    <div className={cn('space-y-[var(--space-4)]', className)}>
      <h3 className="type-title text-on-surface m-0">Crop Journey</h3>
      <div className="relative border-l border-outline-variant ml-[var(--space-3)] space-y-[var(--space-6)]">
        {STAGES.map((stage, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;

          const historyEntry = history.find((h) => h.current_stage === stage);

          return (
            <div key={stage} className="relative pl-[var(--space-6)]">
              <div className="absolute -left-2.5 top-0.5 bg-surface rounded-full flex items-center justify-center">
                {isCompleted ? (
                  <Icon name="check_circle" filled className="w-5 h-5 text-success" />
                ) : isCurrent ? (
                  <span className="w-5 h-5 rounded-full bg-primary-container text-primary flex items-center justify-center">
                    <Icon name="schedule" size="sm" className="w-4 h-4" />
                  </span>
                ) : (
                  <Icon name="radio_button_unchecked" className="w-5 h-5 text-outline" />
                )}
              </div>
              <div className="flex flex-col">
                <span
                  className={cn(
                    'type-label',
                    isCurrent
                      ? 'text-primary'
                      : isCompleted
                        ? 'text-on-surface'
                        : 'text-on-surface-variant'
                  )}
                >
                  {stage.replace(/_/g, ' ')}
                </span>
                {historyEntry && (
                  <span className="type-caption text-on-surface-variant mt-[var(--space-1)] tabular-nums">
                    {formatDate(historyEntry.timestamp)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
