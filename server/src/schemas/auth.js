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

module.exports = {
  signupSchema,
  loginSchema,
  deleteAccountSchema,
  updateGoalsSchema,
};
