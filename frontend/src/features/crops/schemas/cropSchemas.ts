import * as z from 'zod';
import type { CropGrowth, CropStage } from '../../../types/crops.ts';

export const CROP_STAGES_ORDER: readonly CropStage[] = [
  'PLANTED',
  'GROWING',
  'NEAR_HARVEST',
  'HARVESTED',
] as const;

export type CropFilterStage =
  | 'ALL'
  | 'GROWING'
  | 'HARVEST_SOON'
  | 'READY_TO_SELL'
  | 'HARVESTED';

export interface CropDashboardAnalytics {
  total: number;
  growing: number;
  harvestSoon: number;
  readyToSell: number;
  completed: number;
}

export const trackingSchema = z
  .object({
    product: z
      .string()
      .trim()
      .refine((v) => v !== '' && Number.isInteger(Number(v)) && Number(v) > 0, 'Please select an eligible produce listing'),
    sowing_date: z.string().trim().min(1, 'Sowing date is required'),
    expected_harvest_date: z.string().trim().min(1, 'Expected harvest date is required'),
    expected_quantity: z
      .string()
      .trim()
      .refine((v) => {
        if (!v) return false;
        const n = Number(v);
        return Number.isFinite(n) && n > 0;
      }, 'Expected yield must be greater than zero'),
    organic: z.boolean(),
    prebook_cutoff_days: z
      .string()
      .trim()
      .optional()
      .refine((v) => {
        if (!v) return true;
        const n = Number(v);
        return Number.isInteger(n) && n >= 0 && n <= 60;
      }, 'Cutoff days must be a whole number between 0 and 60'),
    notes: z.string().trim().max(1000, 'Notes must be 1,000 characters or fewer'),
  })
  .refine(
    (data) => {
      if (!data.sowing_date || !data.expected_harvest_date) return true;
      return new Date(data.expected_harvest_date) > new Date(data.sowing_date);
    },
    {
      message: 'Expected harvest date must be after the sowing date',
      path: ['expected_harvest_date'],
    }
  );

export type TrackingFormValues = z.infer<typeof trackingSchema>;

export const stageUpdateSchema = z.object({
  stage: z.enum(['PLANTED', 'GROWING', 'NEAR_HARVEST', 'HARVESTED']),
  remarks: z.string().trim().max(500, 'Remarks must be 500 characters or fewer'),
});

export type StageUpdateFormValues = z.infer<typeof stageUpdateSchema>;

export function createReservationRequestSchema(maxAvailable: number, unit: string) {
  return z.object({
    quantity: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return false;
        const numeric = Number(value);
        return Number.isFinite(numeric) && numeric > 0 && numeric <= maxAvailable;
      }, `Enter a quantity between 0.1 and ${maxAvailable} ${unit}`),
  });
}

export type ReservationRequestFormValues = {
  quantity: string;
};

export function computeNextCropStage(currentStage?: CropStage | null): CropStage {
  if (!currentStage) return 'GROWING';
  const index = CROP_STAGES_ORDER.indexOf(currentStage);
  if (index >= 0 && index < CROP_STAGES_ORDER.length - 1) {
    return CROP_STAGES_ORDER[index + 1];
  }
  return currentStage;
}

export function isCropHarvestSoon(crop: Pick<CropGrowth, 'stage' | 'expected_harvest_date'>, referenceDate = new Date()): boolean {
  if (crop.stage === 'HARVESTED') return false;
  if (crop.stage === 'NEAR_HARVEST') return true;
  if (!crop.expected_harvest_date) return false;

  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  const harvestDate = new Date(crop.expected_harvest_date);
  if (Number.isNaN(harvestDate.getTime())) return false;
  harvestDate.setHours(0, 0, 0, 0);

  const diffDays = (harvestDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays <= 14 && diffDays >= 0;
}

export function computeCropAnalytics(
  crops: CropGrowth[] = [],
  referenceDate = new Date()
): CropDashboardAnalytics {
  let growing = 0;
  let harvestSoon = 0;
  let readyToSell = 0;
  let completed = 0;

  for (const crop of crops) {
    if (crop.stage === 'GROWING' || crop.stage === 'PLANTED') growing += 1;
    if (isCropHarvestSoon(crop, referenceDate)) harvestSoon += 1;
    if (Number(crop.available_quantity) > 0) readyToSell += 1;
    if (crop.stage === 'HARVESTED') completed += 1;
  }

  return {
    total: crops.length,
    growing,
    harvestSoon,
    readyToSell,
    completed,
  };
}

export function filterCropsByStageAndQuery(
  crops: CropGrowth[] = [],
  searchQuery: string,
  filterStage: CropFilterStage,
  referenceDate = new Date()
): CropGrowth[] {
  const normalizedQuery = searchQuery.toLowerCase().trim();

  return crops.filter((crop) => {
    const name = (crop.product_details?.name || crop.crop_name || '').toLowerCase();
    const varietyNotes = (crop.notes || '').toLowerCase();
    const matchesSearch =
      !normalizedQuery ||
      name.includes(normalizedQuery) ||
      varietyNotes.includes(normalizedQuery);

    if (!matchesSearch) return false;

    switch (filterStage) {
      case 'GROWING':
        return crop.stage === 'GROWING' || crop.stage === 'PLANTED';
      case 'HARVEST_SOON':
        return isCropHarvestSoon(crop, referenceDate);
      case 'READY_TO_SELL':
        return Number(crop.available_quantity) > 0;
      case 'HARVESTED':
        return crop.stage === 'HARVESTED';
      default:
        return true;
    }
  });
}
