const { z } = require('zod');
const { objectIdSchema } = require('./common');

const resumeTagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Tag cannot be empty')
  .max(24, 'Tag must be at most 24 characters');

const resumeTagsSchema = z
  .array(resumeTagSchema)
  .max(8, 'At most 8 tags are allowed')
  .transform((arr) => [...new Set(arr)]);

const createResumeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Resume name is required')
      .max(60, 'Resume name must be at most 60 characters'),
    targetRole: z
      .string()
      .trim()
      .max(80, 'Target role must be at most 80 characters')
      .optional(),
    content: z
      .string()
      .max(30000, 'Resume content must be at most 30000 characters')
      .default(''),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes must be at most 1000 characters')
      .optional(),
    tags: resumeTagsSchema.optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

const updateResumeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Resume name cannot be empty')
      .max(60, 'Resume name must be at most 60 characters')
      .optional(),
    targetRole: z
      .string()
      .trim()
      .max(80, 'Target role must be at most 80 characters')
      .nullable()
      .optional(),
    content: z
      .string()
      .max(30000, 'Resume content must be at most 30000 characters')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes must be at most 1000 characters')
      .nullable()
      .optional(),
    tags: resumeTagsSchema.optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

const compareResumesQuerySchema = z
  .object({
    a: objectIdSchema,
    b: objectIdSchema,
  })
  .strict();

module.exports = {
  createResumeSchema,
  updateResumeSchema,
  compareResumesQuerySchema,
};
