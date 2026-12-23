import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');
export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters');
export const uuidSchema = z.string().uuid('Invalid selection');

export const loginSchema = z.object({
  email: z.string().trim().min(3, 'Enter your email or phone number'),
  password: z.string().min(1, 'Enter your password'),
});

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, 'Enter your first name'),
    lastName: z.string().trim().min(2, 'Enter your last name'),
    email: z.string().trim().toLowerCase().optional().or(z.literal('')),
    phone: z.string().trim().optional(),
    countryCode: z.string().trim().length(2).optional().default('RW'),
    password: passwordSchema,
    role: z.enum(['CLIENT', 'PROVIDER']),
    termsAccepted: z.literal(true),
  });

export const registerFormSchema = registerSchema
  .extend({
    termsAccepted: z.boolean().refine((value) => value, {
      message: 'You must accept the terms to continue',
    }),
  })
  .superRefine((data, ctx) => {
    if (!data.email && !data.phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Enter an email address or phone number' });
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: 'Enter an email address or phone number' });
    }
    if (data.email) {
      const parsed = z.string().email().safeParse(data.email);
      if (!parsed.success) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Enter a valid email address' });
    }
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your email'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const otpSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export const serviceRequestSchema = z.object({
  serviceId: uuidSchema.optional(),
  providerId: uuidSchema.optional(),
  serviceOfferingId: uuidSchema.optional(),
  title: z.string().trim().max(120).optional().or(z.literal('')),
  description: z.string().trim().max(4000).optional().or(z.literal('')),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a preferred date'),
  preferredTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM').optional().or(z.literal('')),
  budgetMin: z.number().min(0).optional(),
  budgetMax: z.number().min(0).optional(),
  additionalNotes: z.string().max(2000).optional(),
  locationNote: z.string().max(200).optional(),
  locationId: uuidSchema.optional(),
  images: z.array(z.string()).max(5).optional(),
}).superRefine((data, ctx) => {
  if (!data.serviceId && !data.serviceOfferingId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['serviceId'], message: 'Select a service' });
  }
  if (!data.description || data.description.trim().length < 1) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['description'], message: 'Describe the work in a little more detail' });
  }
  if (!data.locationNote || !data.locationNote.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['locationNote'], message: 'Add a location' });
  }
});

const serviceRequestFormBaseSchema = z.object({
  serviceId: uuidSchema.optional(),
  providerId: uuidSchema.optional(),
  serviceOfferingId: uuidSchema.optional(),
  title: z.string().trim().max(120).optional().or(z.literal('')),
  description: z.string().trim().max(4000).optional().or(z.literal('')),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a preferred date'),
  preferredTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM').optional().or(z.literal('')),
  budgetMin: z.union([z.literal(''), z.coerce.number().min(0)]).optional(),
  budgetMax: z.union([z.literal(''), z.coerce.number().min(0)]).optional(),
  additionalNotes: z.string().max(2000).optional(),
  locationNote: z.string().max(200).optional(),
  locationId: uuidSchema.optional(),
  images: z.array(z.string()).max(5).optional(),
});

export const serviceRequestFormSchema = serviceRequestFormBaseSchema.superRefine((data, ctx) => {
  if (!data.serviceId && !data.serviceOfferingId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['serviceId'], message: 'Select a service' });
  }
  if (!data.description || !data.description.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['description'], message: 'Describe the work in a little more detail' });
  }
  if (!data.locationNote || !data.locationNote.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['locationNote'], message: 'Add a location' });
  }
});

export const offeringSchema = z.object({
  serviceId: uuidSchema,
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(4000).optional(),
  basePrice: z.number().min(0).optional(),
  pricingMode: z.enum(['FIXED', 'STARTING_FROM', 'DISCUSS']),
  duration: z.string().trim().max(100).optional(),
});

export const offeringFormSchema = z.object({
  serviceId: uuidSchema,
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(4000).optional(),
  basePrice: z
    .string()
    .optional()
    .refine((value) => !value || (Number.isFinite(Number(value)) && Number(value) >= 0), 'Enter a valid price'),
  pricingMode: z.enum(['FIXED', 'STARTING_FROM', 'DISCUSS']),
  duration: z.string().trim().max(100).optional(),
});

export const quoteSchema = z.object({
  requestId: uuidSchema,
  price: z.number().min(0, 'Enter a valid price'),
  estimatedDuration: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  materials: z.string().max(1000).optional(),
});

export const quoteFormSchema = z.object({
  requestId: uuidSchema,
  price: z
    .string()
    .min(1, 'Enter a valid price')
    .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0, 'Enter a valid price'),
  estimatedDuration: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  materials: z.string().max(1000).optional(),
});

export const providerProfileSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter a business or professional name'),
  description: z.string().trim().max(4000).optional(),
  phone: z.string().trim().max(30).optional(),
  yearsOfExperience: z.number().int().min(0).max(60).optional(),
  serviceRadiusKm: z.number().min(1).max(200).optional(),
});

export const providerOnboardingFormSchema = z.object({
  providerType: z.enum(['INDIVIDUAL', 'TEAM', 'BUSINESS', 'AGENCY', 'FREELANCER', 'TECHNICIAN', 'MOBILE_SERVICE']),
  businessName: z.string().trim().min(2, 'Enter a business or professional name'),
  bio: z.string().trim().max(4000).optional(),
  phone: z.string().trim().max(30).optional(),
  registrationNumber: z.string().trim().max(100).optional(),
  representativeName: z.string().trim().max(120).optional(),
  teamSize: z.string().optional(),
});

export const providerProfileFormSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter a business or professional name'),
  description: z.string().trim().max(4000).optional(),
  phone: z.string().trim().max(30).optional(),
  yearsOfExperience: z.string().optional(),
  serviceRadiusKm: z.string().optional(),
});

export const weeklySlotSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  isActive: z.boolean().optional(),
});
