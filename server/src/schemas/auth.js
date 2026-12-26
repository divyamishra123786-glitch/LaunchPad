const { z } = require('zod');

const signupSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
    email: z
      .string()
      .trim()
      .email('Valid email is required')
      .max(254, 'Email must be at most 254 characters')
      .transform((val) => val.toLowerCase()),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .max(128, 'Password must be at most 128 characters')
      .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  })
  .strict();

const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email('Valid email is required')
      .max(254, 'Email must be at most 254 characters')
      .transform((val) => val.toLowerCase()),
    password: z
      .string()
      .min(1, 'Password is required')
      .max(128, 'Password must be at most 128 characters'),
  })
  .strict();

const deleteAccountSchema = z
  .object({
    password: z
      .string()
      .min(1, 'Password is required')
      .max(128, 'Password must be at most 128 characters'),
  })
  .strict();

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required')
      .max(128, 'Password must be at most 128 characters'),
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters')
      .max(128, 'New password must be at most 128 characters')
      .regex(/[a-zA-Z]/, 'New password must contain at least one letter')
      .regex(/[0-9]/, 'New password must contain at least one number'),
  })
  .strict();

const updateGoalsSchema = z
  .object({
    weeklyApplications: z.coerce.number().int().min(0).max(100).optional(),
    weeklyProblems: z.coerce.number().int().min(0).max(100).optional(),
  })
  .strict()
  .refine(
    (obj) => obj.weeklyApplications !== undefined || obj.weeklyProblems !== undefined,
    'At least one goal field is required'
  );

const jsonImportSchema = z
  .object({
    mode: z.enum(['merge', 'replace']).default('merge'),
    data: z
      .object({
        applications: z.array(z.record(z.any())).max(2000).optional(),
        problems: z.array(z.record(z.any())).max(5000).optional(),
        resumes: z.array(z.record(z.any())).max(30).optional(),
        questions: z.array(z.record(z.any())).max(1000).optional(),
        stories: z.array(z.record(z.any())).max(50).optional(),
      })
      .passthrough(),
  })
  .strict();

module.exports = {
  signupSchema,
  loginSchema,
  deleteAccountSchema,
  changePasswordSchema,
  updateGoalsSchema,
  jsonImportSchema,
};
