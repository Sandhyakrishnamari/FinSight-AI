import { z } from 'zod';

export const profileUpdateSchema = z.object({
  fullName: z.string().min(1).max(120).optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'SGD']).optional(),
  monthlyIncomeTarget: z.coerce.number().min(0).max(100000000).optional(),
  themePreference: z.enum(['light', 'dark']).optional(),
  emailAlerts: z.boolean().optional(),
  anomalyAlerts: z.boolean().optional(),
  defaultPeriod: z
    .enum(['this_week', 'this_month', 'last_month', 'last_3_months', 'last_6_months', 'custom'])
    .optional(),
});

export const categoryCreateSchema = z.object({
  name: z.string().min(1).max(50),
  type: z.enum(['expense', 'income']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#2563EB'),
});

export const txCreateSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amount: z.coerce.number().positive().max(100000000),
  type: z.enum(['expense', 'income']),
  category: z.string().max(60).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.string().min(1).max(40).default('UPI'),
  notes: z.string().max(500).optional(),
  allowDuplicate: z.boolean().optional(),
});

export const bulkImportSchema = z.object({
  rows: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(200),
        amount: z.coerce.number().positive().max(100000000),
        type: z.enum(['expense', 'income']).default('expense'),
        category: z.string().max(60).optional(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        paymentMethod: z.string().max(40).optional(),
        notes: z.string().max(500).optional(),
      }),
    )
    .min(1)
    .max(500),
});

export const goalCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  targetAmount: z.coerce.number().positive().max(100000000),
  currentAmount: z.coerce.number().min(0).max(100000000).default(0),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().min(1).max(50).default('General'),
});

export const goalContributionSchema = z.object({
  amount: z.coerce.number().positive().max(100000000),
  note: z.string().max(200).optional(),
});
