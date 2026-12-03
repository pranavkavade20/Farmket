import * as z from 'zod';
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
      is_available: true,
      is_organic: false,
    };
  }

  return {
    price: String(product.price),
    unit: product.unit,
    stock_quantity: String(product.stock_quantity),
    minimum_order: String(product.minimum_order),
    is_available: product.is_available,
    is_organic: product.is_organic,
  };
}

export function validateProductImageFile(
  file: Pick<File, 'type' | 'size'> | null | undefined
): string | null {
  if (!file) return 'Please select an image file.';
  const normalizedType = file.type.toLowerCase();
  if (
    normalizedType &&
    !ALLOWED_PRODUCT_IMAGE_MIME_TYPES.includes(
      normalizedType as (typeof ALLOWED_PRODUCT_IMAGE_MIME_TYPES)[number]
    )
  ) {
    return 'Please upload a JPG, PNG, WebP, or GIF image.';
  }
  if (!normalizedType) {
    return 'Please upload a valid image file (JPG, PNG, WebP, or GIF).';
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return 'Image file size must be 5 MB or less.';
  }
  return null;
}
