import * as z from 'zod';

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'validation.emailRequired')
    .email('validation.emailInvalid'),
  password: z.string().min(1, 'validation.passwordRequired'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerDraftSchema = z.object({
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  email: z.string().optional(),
  phone_number: z.string().optional(),
  user_type: z.enum(['buyer', 'farmer']).optional(),
});

export const registerSchema = z
  .object({
    first_name: z.string().trim().min(1, 'validation.firstNameRequired'),
    last_name: z.string().trim().min(1, 'validation.lastNameRequired'),
    email: z
      .string()
      .trim()
      .min(1, 'validation.emailRequired')
      .email('validation.emailInvalid'),
    phone_number: z.string().optional(),
    password: z.string().min(8, 'validation.passwordMin'),
    confirm_password: z.string().min(1, 'validation.confirmPasswordRequired'),
    user_type: z.enum(['buyer', 'farmer']),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'validation.passwordsMismatch',
    path: ['confirm_password'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'validation.emailRequired')
    .email('validation.emailInvalid'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(1, 'validation.tokenRequired'),
    new_password: z.string().min(8, 'validation.passwordMin'),
    confirm_password: z.string().min(1, 'validation.confirmNewPasswordRequired'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'validation.passwordsMismatch',
    path: ['confirm_password'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'validation.emailRequired')
    .email('validation.emailInvalid'),
});

export type ResendVerificationFormValues = z.infer<typeof resendVerificationSchema>;
