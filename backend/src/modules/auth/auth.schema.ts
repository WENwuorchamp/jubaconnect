import { z } from 'zod';

export const publicRegisterRoles = [
  'RESIDENT',
  'VISITOR',
  'BUSINESS_OWNER',
  'SERVICE_PROVIDER',
] as const;

export const registerSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number must be at least 7 characters')
      .max(20)
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72)
      .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
      .regex(/[0-9]/, 'Password must include at least one number'),
    firstName: z.string().trim().min(2, 'First name is required').max(60),
    lastName: z.string().trim().min(2, 'Last name is required').max(60),
    role: z.enum(publicRegisterRoles).default('RESIDENT'),
    preferredLanguage: z.enum(['en', 'ar', 'juba_ar']).default('en'),
    neighbourhoodName: z.string().trim().max(100).optional(),
    nationality: z.string().trim().max(80).optional(),
    // Optional business or provider onboarding details
    businessName: z.string().trim().min(2).max(120).optional(),
    profession: z.string().trim().min(2).max(100).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10, 'Refresh token is required'),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(16, 'Reset token is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72)
      .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
      .regex(/[0-9]/, 'Password must include at least one number'),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(16, 'Verification token is required'),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(2).max(60).optional(),
    lastName: z.string().trim().min(2).max(60).optional(),
    displayName: z.string().trim().max(80).optional(),
    bio: z.string().trim().max(500).optional(),
    preferredLanguage: z.enum(['en', 'ar', 'juba_ar']).optional(),
    neighbourhoodName: z.string().trim().max(100).optional(),
    address: z.string().trim().max(200).optional(),
    nationality: z.string().trim().max(80).optional(),
    emergencyContactName: z.string().trim().max(100).optional(),
    emergencyContactPhone: z.string().trim().max(25).optional(),
  }),
});
