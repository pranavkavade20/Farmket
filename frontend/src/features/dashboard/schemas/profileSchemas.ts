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
  first_name: z.string().trim().min(1, 'validation.firstNameRequired').max(150, 'validation.firstNameTooLong'),
  last_name: z.string().trim().min(1, 'validation.lastNameRequired').max(150, 'validation.lastNameTooLong'),
  phone_number: z
    .string()
    .trim()
    .max(20, 'validation.phoneMaxLength'),
  address: z
    .string()
    .trim()
    .max(500, 'validation.addressMaxLength'),
  gender: z.enum(['', 'male', 'female', 'others']),
});

export type PersonalProfileFormValues = z.infer<typeof personalProfileSchema>;

export const farmerProfileSchema = z
  .object({
    farm_name: z.string().trim().min(1, 'validation.farmNameRequired').max(200, 'validation.farmNameTooLong'),
    farm_size: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return false;
        const numeric = Number(value);
        return Number.isFinite(numeric) && numeric >= 0;
      }, 'validation.farmSizeInvalid'),
    location: z.string().trim().min(1, 'validation.farmLocationRequired').max(255, 'validation.locationTooLong'),
    latitude: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return true;
        const n = Number(value);
        return Number.isFinite(n) && n >= -90 && n <= 90;
      }, 'validation.latitudeRange'),
    longitude: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return true;
        const n = Number(value);
        return Number.isFinite(n) && n >= -180 && n <= 180;
      }, 'validation.longitudeRange'),
    organic_certified: z.boolean(),
    description: z
      .string()
      .trim()
      .max(1000, 'validation.farmBioMaxLength'),
  })
  .refine((data) => Boolean(data.latitude) === Boolean(data.longitude), {
    message: 'validation.coordsPairRequired',
    path: ['longitude'],
  });

export type FarmerProfileFormValues = z.infer<typeof farmerProfileSchema>;

export const buyerProfileSchema = z.object({
  company_name: z
    .string()
    .trim()
    .max(150, 'validation.companyMaxLength'),
  delivery_address: z
    .string()
    .trim()
    .max(500, 'validation.deliveryAddressMaxLength'),
  preferences: z
    .string()
    .trim()
    .max(1000, 'validation.preferencesMaxLength'),
});

export type BuyerProfileFormValues = z.infer<typeof buyerProfileSchema>;

export const changePasswordSchema = z
  .object({
    old_password: z.string().min(1, 'validation.currentPasswordRequired'),
    new_password: z.string().min(8, 'validation.newPasswordMin'),
    confirm_password: z.string().min(1, 'validation.confirmNewPasswordRequired'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'validation.newPasswordConfirmMismatch',
    path: ['confirm_password'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  new_email: z
    .string()
    .trim()
    .min(1, 'validation.newEmailRequired')
    .email('validation.emailInvalid'),
  password: z.string().min(1, 'validation.currentPasswordAuthorizeRequired'),
});

export type ChangeEmailFormValues = z.infer<typeof changeEmailSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'validation.currentPasswordDeleteRequired'),
  confirmation: z
    .string()
    .trim()
    .refine(
      (value: string): boolean => value === 'DELETE',
      'validation.deleteConfirmUppercase'
    ),
  reason: z
    .string()
    .trim()
    .max(500, 'validation.reasonMaxLength'),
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
