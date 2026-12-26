const { z } = require('zod');
const {
  QUESTION_CATEGORIES,
  QUESTION_DIFFICULTIES,
  GRADES,
} = require('../models/Question');
const { clientOnDateSchema } = require('./dsa');

const prepTagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Tag cannot be empty')
  .max(24, 'Tag must be at most 24 characters');

const prepTagsArraySchema = z
  .array(prepTagSchema)
  .max(8, 'At most 8 tags are allowed')
  .transform((arr) => [...new Set(arr)]);

const createQuestionSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(5, 'Question text must be at least 5 characters')
      .max(400, 'Question text must be at most 400 characters'),
    category: z.enum(QUESTION_CATEGORIES).default('other'),
    difficulty: z.enum(QUESTION_DIFFICULTIES).default('medium'),
    tags: prepTagsArraySchema.optional(),
    answer: z
      .string()
      .trim()
      .max(5000, 'Answer must be at most 5000 characters')
      .optional(),
    starred: z.boolean().optional(),
    confidence: z.coerce.number().int().min(1).max(5).optional(),
  })
  .strict();

const updateQuestionSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(5, 'Question text must be at least 5 characters')
      .max(400, 'Question text must be at most 400 characters')
      .optional(),
    category: z.enum(QUESTION_CATEGORIES).optional(),
    difficulty: z.enum(QUESTION_DIFFICULTIES).optional(),
    tags: prepTagsArraySchema.optional(),
    answer: z
      .string()
      .trim()
      .max(5000, 'Answer must be at most 5000 characters')
      .nullable()
      .optional(),
    starred: z.boolean().optional(),
    confidence: z.coerce.number().int().min(1).max(5).nullable().optional(),
  })
  .strict();

const listQuestionsQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'Search query must be at most 100 characters').optional(),
    category: z.enum(QUESTION_CATEGORIES).optional(),
    difficulty: z.enum(QUESTION_DIFFICULTIES).optional(),
    tag: prepTagSchema.optional(),
    starred: z.enum(['true', 'false']).optional(),
    due: z.enum(['true', 'false']).optional(),
    on: clientOnDateSchema.optional(),
    sort: z.enum(['updated', 'nextReview', 'difficulty', 'created']).default('updated'),
    order: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const reviewQuestionSchema = z
  .object({
    grade: z.enum(GRADES),
    on: clientOnDateSchema.optional(),
  })
  .strict();

module.exports = {
  createQuestionSchema,
  updateQuestionSchema,
  listQuestionsQuerySchema,
  reviewQuestionSchema,
};
