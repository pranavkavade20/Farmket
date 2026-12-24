import * as z from 'zod';
import { translateActive, type TranslateFn } from '../../../i18n/I18nContext.tsx';
import type { Product } from '../../../types/index.ts';

export const ALLOWED_PRODUCT_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

export const PRODUCT_UNIT_VALUES = ['kg', 'g', 'l', 'unit', 'dozen'] as const;
export type ProductUnitValue = (typeof PRODUCT_UNIT_VALUES)[number];

export const PRODUCT_UNIT_OPTIONS: ReadonlyArray<{
  label: string;
  value: ProductUnitValue;
}> = [
  { label: 'Kilogram (kg)', value: 'kg' },
  { label: 'Gram (g)', value: 'g' },
  { label: 'Liter (l)', value: 'l' },
  { label: 'Unit / Piece', value: 'unit' },
  { label: 'Dozen (12 pcs)', value: 'dozen' },
];

export function getProductUnitOptions(
  t: TranslateFn = translateActive
): ReadonlyArray<{ label: string; value: ProductUnitValue }> {
  return [
    { label: t('productForm.unitKgOption', 'Kilogram (kg)'), value: 'kg' },
    { label: t('productForm.unitGOption', 'Gram (g)'), value: 'g' },
    { label: t('productForm.unitLOption', 'Liter (l)'), value: 'l' },
    { label: t('productForm.unitPieceOption', 'Unit / Piece'), value: 'unit' },
    { label: t('productForm.unitDozenOption', 'Dozen (12 pcs)'), value: 'dozen' },
  ];
}

export const HARVEST_GRADE_VALUES = ['', 'grade_a', 'grade_b', 'heirloom'] as const;
export type HarvestGradeValue = (typeof HARVEST_GRADE_VALUES)[number];

export const HARVEST_GRADE_OPTIONS: ReadonlyArray<{
  label: string;
  value: HarvestGradeValue;
}> = [
  { label: 'Standard', value: '' },
  { label: 'Grade A / Export Select', value: 'grade_a' },
  { label: 'Grade B / Value Pack', value: 'grade_b' },
  { label: 'Heirloom / Organic Select', value: 'heirloom' },
];

export function getHarvestGradeOptions(
  t: TranslateFn = translateActive
): ReadonlyArray<{ label: string; value: HarvestGradeValue }> {
  return [
    { label: t('productForm.gradeStandard', 'Standard'), value: '' },
    { label: t('productForm.gradeAOption', 'Grade A / Export Select'), value: 'grade_a' },
    { label: t('productForm.gradeBOption', 'Grade B / Value Pack'), value: 'grade_b' },
    { label: t('productForm.gradeHeirloomOption', 'Heirloom / Organic Select'), value: 'heirloom' },
  ];
}

const optionalWholeNumberString = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (!value) return true;
      const numeric = Number(value);
      return Number.isInteger(numeric) && numeric >= min && numeric <= max;
    }, message);

const positiveFiniteNumberString = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (!value) return false;
      const numeric = Number(value);
      return Number.isFinite(numeric) && numeric > 0;
    }, message);

const wholeNumberString = (min: number, message: string) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (!value) return false;
      const numeric = Number(value);
      return Number.isInteger(numeric) && numeric >= min;
    }, message);

export const productQuickEditSchema = z.object({
  price: positiveFiniteNumberString('Price must be greater than zero'),
  unit: z.enum(PRODUCT_UNIT_VALUES),
  stock_quantity: wholeNumberString(0, 'Stock quantity must be a whole number (0 or greater)'),
  minimum_order: wholeNumberString(1, 'Minimum order must be a whole number of at least 1'),
  low_stock_threshold: wholeNumberString(0, 'Low-stock threshold must be 0 or greater'),
  harvest_lot_code: z.string().trim().max(40, 'Lot code must be 40 characters or fewer'),
  harvest_grade: z.enum(HARVEST_GRADE_VALUES),
  shelf_life_days: optionalWholeNumberString(1, 365, 'Shelf life must be 1 to 365 days'),
  is_available: z.boolean(),
  is_organic: z.boolean(),
});

export type ProductQuickEditFormValues = z.infer<typeof productQuickEditSchema>;

export const productListingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Product name must be at least 3 characters')
    .max(200, 'Product name must be 200 characters or fewer'),
  category: z
    .string()
    .trim()
    .refine((value) => {
      if (!value) return false;
      const numeric = Number(value);
      return Number.isInteger(numeric) && numeric > 0;
    }, 'Please select a produce category'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(2000, 'Description must be 2,000 characters or fewer'),
  price: positiveFiniteNumberString('Price must be greater than zero'),
  unit: z.enum(PRODUCT_UNIT_VALUES),
  stock_quantity: wholeNumberString(0, 'Stock quantity must be a whole number (0 or greater)'),
  minimum_order: wholeNumberString(1, 'Minimum order must be a whole number of at least 1'),
  harvest_date: z
    .string()
    .trim()
    .refine((value) => value === '' || !Number.isNaN(Date.parse(value)), 'Enter a valid harvest date'),
  harvest_grade: z.enum(HARVEST_GRADE_VALUES),
  shelf_life_days: optionalWholeNumberString(1, 365, 'Shelf life must be 1 to 365 days'),
  low_stock_threshold: wholeNumberString(0, 'Low-stock alert threshold must be 0 or greater'),
  harvest_lot_code: z.string().trim().max(40, 'Lot code must be 40 characters or fewer'),
  storage_tip: z.string().trim().max(240, 'Storage tip must be 240 characters or fewer'),
  is_organic: z.boolean(),
  is_available: z.boolean(),
});

export type ProductListingFormValues = z.infer<typeof productListingSchema>;

export function getDefaultProductListingValues(product?: Product | null): ProductListingFormValues {
  if (!product) {
    return {
      name: '',
      category: '',
      description: '',
      price: '',
      unit: 'kg',
      stock_quantity: '',
      minimum_order: '1',
      harvest_date: '',
      harvest_grade: '',
      shelf_life_days: '',
      low_stock_threshold: '5',
      harvest_lot_code: '',
      storage_tip: '',
      is_organic: false,
      is_available: true,
    };
  }

  return {
    name: product.name,
    category: product.category ? String(product.category) : '',
    description: product.description,
    price: String(product.price),
    unit: product.unit,
    stock_quantity: String(product.stock_quantity),
    minimum_order: String(product.minimum_order),
    harvest_date: product.harvest_date ? product.harvest_date.split('T')[0] : '',
    harvest_grade: product.harvest_grade ?? '',
    shelf_life_days:
      typeof product.shelf_life_days === 'number' ? String(product.shelf_life_days) : '',
    low_stock_threshold:
      typeof product.low_stock_threshold === 'number'
        ? String(product.low_stock_threshold)
        : '5',
    harvest_lot_code: product.harvest_lot_code ?? '',
    storage_tip: product.storage_tip ?? '',
    is_organic: product.is_organic,
    is_available: product.is_available,
  };
}

export function getQuickEditFormValues(product?: Product | null): ProductQuickEditFormValues {
  if (!product) {
    return {
      price: '',
      unit: 'kg',
      stock_quantity: '0',
      minimum_order: '1',
      low_stock_threshold: '5',
      harvest_lot_code: '',
      harvest_grade: '',
      shelf_life_days: '',
      is_available: true,
      is_organic: false,
    };
  }

  return {
    price: String(product.price),
    unit: product.unit,
    stock_quantity: String(product.stock_quantity),
    minimum_order: String(product.minimum_order),
    low_stock_threshold:
      typeof product.low_stock_threshold === 'number'
        ? String(product.low_stock_threshold)
        : '5',
    harvest_lot_code: product.harvest_lot_code ?? '',
    harvest_grade: product.harvest_grade ?? '',
    shelf_life_days:
      typeof product.shelf_life_days === 'number' ? String(product.shelf_life_days) : '',
    is_available: product.is_available,
    is_organic: product.is_organic,
  };
}

export function validateProductImageFile(
  file: Pick<File, 'type' | 'size'> | null | undefined,
  t: TranslateFn = translateActive
): string | null {
  if (!file) return t('productForm.imgSelectReq', 'Please select an image file.');
  const normalizedType = file.type.toLowerCase();
  if (
    normalizedType &&
    !ALLOWED_PRODUCT_IMAGE_MIME_TYPES.includes(
      normalizedType as (typeof ALLOWED_PRODUCT_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return t('productForm.imgFormatErr', 'Please upload a JPG, PNG, WebP, or GIF image.');
  }
  if (!normalizedType) {
    return t('productForm.imgFormatErr', 'Please upload a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return t('productForm.imgSizeErr', 'Image file size must be 5 MB or less.');
  }
  return null;
}
