import * as z from 'zod';

export const ALLOWED_AVATAR_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export const GENDER_OPTIONS = [
  { label: 'Prefer not to say', value: '' },
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Others', value: 'others' },
] as const;

export const personalProfileSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required').max(150, 'First name is too long'),
  last_name: z.string().trim().min(1, 'Last name is required').max(150, 'Last name is too long'),
  phone_number: z
    .string()
    .trim()
    .max(20, 'Phone number must be 20 characters or fewer'),
  address: z
    .string()
    .trim()
    .max(500, 'Address must be 500 characters or fewer'),
  gender: z.enum(['', 'male', 'female', 'others']),
});

export type PersonalProfileFormValues = z.infer<typeof personalProfileSchema>;

export const farmerProfileSchema = z
  .object({
    farm_name: z.string().trim().min(1, 'Farm name is required').max(200, 'Farm name is too long'),
    farm_size: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return false;
        const numeric = Number(value);
        return Number.isFinite(numeric) && numeric >= 0;
      }, 'Enter a valid farm size (0 or greater)'),
    location: z.string().trim().min(1, 'Farm location is required').max(255, 'Location is too long'),
    latitude: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return true;
        const n = Number(value);
        return Number.isFinite(n) && n >= -90 && n <= 90;
      }, 'Latitude must be between -90 and 90'),
    longitude: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return true;
        const n = Number(value);
        return Number.isFinite(n) && n >= -180 && n <= 180;
      }, 'Longitude must be between -180 and 180'),
    organic_certified: z.boolean(),
    description: z
      .string()
      .trim()
      .max(1000, 'Farm bio must be 1,000 characters or fewer'),
  })
  .refine((data) => Boolean(data.latitude) === Boolean(data.longitude), {
    message: 'Enter both latitude and longitude together, or leave both blank',
    path: ['longitude'],
  });

export type FarmerProfileFormValues = z.infer<typeof farmerProfileSchema>;

export const buyerProfileSchema = z.object({
  company_name: z
    .string()
    .trim()
    .max(150, 'Company or household name must be 150 characters or fewer'),
  delivery_address: z
    .string()
    .trim()
    .max(500, 'Delivery address must be 500 characters or fewer'),
  preferences: z
    .string()
    .trim()
    .max(1000, 'Sourcing preferences must be 1,000 characters or fewer'),
});

export type BuyerProfileFormValues = z.infer<typeof buyerProfileSchema>;

export const changePasswordSchema = z
  .object({
    old_password: z.string().min(1, 'Current password is required'),
    new_password: z.string().min(8, 'New password must be at least 8 characters'),
    confirm_password: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'New password and confirmation do not match',
    path: ['confirm_password'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  new_email: z
    .string()
    .trim()
    .min(1, 'New email address is required')
    .email('Enter a valid email address'),
  password: z.string().min(1, 'Current password is required to authorize this change'),
});

export type ChangeEmailFormValues = z.infer<typeof changeEmailSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Current password is required to delete your account'),
  confirmation: z
    .string()
    .trim()
    .refine(
      (value: string): boolean => value === 'DELETE',
      'Type DELETE in uppercase to confirm account deletion'
    ),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason cannot exceed 500 characters'),
});

export type DeleteAccountFormValues = z.infer<typeof deleteAccountSchema>;

export interface AvatarValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAvatarFile(file: { type: string; size: number }): AvatarValidationResult {
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Please upload a JPG, PNG, WebP, or GIF image.',
    };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return {
      valid: false,
      error: 'Profile photo must be 5 MB or smaller.',
    };
  }
  return { valid: true };
}

export { extractApiErrorMessage } from '../../../lib/utils/error.ts';
