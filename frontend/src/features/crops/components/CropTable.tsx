import React from 'react';
import type { CropGrowth } from '@/types/crops';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Badge } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { useAppDispatch } from '@/app/hooks';
import { openStageUpdateModal, openCropDetail } from '../cropsSlice';
import { CropLifecycleStepper } from './CropLifecycleStepper';
import { getHarvestTiming, formatCropQuantity } from '../utils/cropUtils';

interface CropTableProps {
  crops: CropGrowth[];
}

export const CropTable: React.FC<CropTableProps> = ({ crops }) => {
  const dispatch = useAppDispatch();

  if (!crops || crops.length === 0) {
    return (
      <div className="py-16 px-4 text-center border-2 border-dashed border-outline rounded-[var(--radius-card)] bg-surface">
        <p className="[font:var(--type-body)] font-medium text-on-surface-variant">
          No crops found matching your criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table className="w-full text-left border-collapse min-w-[780px]">
        <TableHeader className="bg-surface-container">
          <TableRow className="border-b border-outline-variant">
            <TableHead className="py-3.5 px-4 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
              Crop & Details
            </TableHead>
            <TableHead className="py-3.5 px-4 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
              Growth Lifecycle
            </TableHead>
            <TableHead className="py-3.5 px-4 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
              Harvest Timing
            </TableHead>
            <TableHead className="py-3.5 px-4 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
              Yield (Avail / Total)
            </TableHead>
            <TableHead className="py-3.5 px-4 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
              Reservations
            </TableHead>
            <TableHead className="py-3.5 px-4 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider text-right whitespace-nowrap">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {crops.map((crop) => {
            const timing = getHarvestTiming(crop.expected_harvest_date, crop.stage, crop.actual_harvest_date);
            const unit = crop.product_details?.unit || 'units';
            const cropName = crop.product_details?.name || crop.crop_name || 'Crop';
            const imageUrl = crop.product_details?.images?.[0]?.image;
            const reservationsCount = crop.reservations?.length || 0;
            const pendingCount = crop.reservations?.filter((r) => r.reservation_status === 'PENDING').length || 0;

            return (
              <TableRow
                key={crop.id}
                onClick={() => dispatch(openCropDetail(crop.id))}
                className="border-b border-outline-variant hover:bg-state-hover transition-colors duration-[var(--motion-fast)] cursor-pointer group"
              >
                {/* Crop Name & Thumbnail */}
                <TableCell className="py-3.5 px-4 min-w-[220px]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[var(--radius-chip)] overflow-hidden bg-primary-container/35 border border-outline-variant shrink-0">
                      {imageUrl ? (
                        <img src={imageUrl} alt={cropName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-primary">
                          <Icon name="eco" size="sm" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 [font:var(--type-label)] text-on-surface group-hover:text-primary transition-colors">
                        <span className="truncate">{cropName}</span>
                        {crop.organic && (
                          <span
                            className="inline-flex items-center justify-center w-4 h-4 rounded-[var(--radius-full)] bg-primary-container text-on-primary-container shrink-0"
                            title="Organic Certified"
                          >
                            <Icon name="eco" size="sm" className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <span className="[font:var(--type-caption)] text-on-surface-variant">
                        Sown {new Date(crop.sowing_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </div>
                </TableCell>

                {/* Stage Stepper Compact */}
                <TableCell className="py-3.5 px-4 min-w-[180px] w-[190px]">
                  <CropLifecycleStepper currentStage={crop.stage} compact />
                </TableCell>

                {/* Harvest Timing */}
                <TableCell className="py-3.5 px-4">
                  <div className="[font:var(--type-label)] text-on-surface">
                    {timing.formattedDate}
                  </div>
                  <Badge
                    variant={
                      timing.isOverdue
                        ? 'failed'
                        : timing.isToday
                        ? 'pending'
                        : timing.isHarvested
                        ? 'success'
                        : 'in-progress'
                    }
                    size="sm"
                    className="mt-1"
                  >
                    {timing.label}
                  </Badge>
                </TableCell>

                {/* Yield Quantities */}
                <TableCell className="py-3.5 px-4">
                  <span className="[font:var(--type-label)] text-on-surface tabular-nums">
                    {formatCropQuantity(crop.available_quantity, unit)}
                  </span>
                  <span className="[font:var(--type-caption)] text-on-surface-variant block tabular-nums">
                    of {formatCropQuantity(crop.expected_quantity, unit)} total
                  </span>
                </TableCell>

                {/* Reservations */}
                <TableCell className="py-3.5 px-4">
                  <div className="flex items-center gap-1.5 [font:var(--type-caption)] text-on-surface">
                    <Icon name="people" size="sm" className="text-on-surface-variant" />
                    <span className="tabular-nums">
                      {reservationsCount} {reservationsCount === 1 ? 'order' : 'orders'}
                    </span>
                  </div>
                  {pendingCount > 0 && (
                    <Badge variant="pending" size="sm" className="mt-1">
                      {pendingCount} pending
                    </Badge>
                  )}
                </TableCell>

                {/* Actions */}
                <TableCell className="py-3.5 px-4 text-right">
                  <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                    {crop.stage !== 'HARVESTED' && (
                      <button
                        type="button"
                        onClick={() => dispatch(openStageUpdateModal(crop.id))}
                        className="state focus-ring inline-flex items-center gap-1 min-h-[var(--size-chip-h)] px-2.5 [font:var(--type-caption)] font-medium text-on-primary-container bg-primary-container hover:bg-primary/20 rounded-[var(--radius-button)] transition-colors cursor-pointer"
                        title="Update Stage"
                        aria-label="Update Stage"
                      >
                        <Icon name="trending_up" size="sm" />
                        <span className="hidden min-[600px]:inline">Update</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dispatch(openCropDetail(crop.id))}
                      className="state focus-ring w-9 h-9 inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface rounded-[var(--radius-full)] hover:bg-surface-container transition-colors cursor-pointer"
                      title="View Crop Details"
                      aria-label="View Crop Details"
                    >
                      <Icon name="arrow_forward" size="sm" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
