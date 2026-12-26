const { z } = require('zod');
const {
  QUESTION_CATEGORIES,
  QUESTION_DIFFICULTIES,
  GRADES,
} = require('../models/Question');
const { COMPETENCIES } = require('../models/Story');
const { objectIdSchema } = require('./common');
const { dateInputSchema } = require('./application');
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

const createStorySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(80, 'Title must be at most 80 characters'),
    situation: z.string().trim().max(1500, 'Situation must be at most 1500 characters').optional(),
    task: z.string().trim().max(1500, 'Task must be at most 1500 characters').optional(),
    action: z.string().trim().max(1500, 'Action must be at most 1500 characters').optional(),
    result: z.string().trim().max(1500, 'Result must be at most 1500 characters').optional(),
    competencies: z
      .array(z.enum(COMPETENCIES))
      .max(COMPETENCIES.length)
      .transform((arr) => [...new Set(arr)])
      .optional(),
    project: z.string().trim().max(80, 'Project must be at most 80 characters').optional(),
    linkedQuestionIds: z
      .array(objectIdSchema)
      .max(10, 'At most 10 linked questions are allowed')
      .transform((arr) => [...new Set(arr)])
      .optional(),
  })
  .strict();

const updateStorySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title cannot be empty')
      .max(80, 'Title must be at most 80 characters')
      .optional(),
    situation: z.string().trim().max(1500).nullable().optional(),
    task: z.string().trim().max(1500).nullable().optional(),
    action: z.string().trim().max(1500).nullable().optional(),
    result: z.string().trim().max(1500).nullable().optional(),
    competencies: z
      .array(z.enum(COMPETENCIES))
      .max(COMPETENCIES.length)
      .transform((arr) => [...new Set(arr)])
      .optional(),
    project: z.string().trim().max(80).nullable().optional(),
    linkedQuestionIds: z
      .array(objectIdSchema)
      .max(10, 'At most 10 linked questions are allowed')
      .transform((arr) => [...new Set(arr)])
      .optional(),
  })
  .strict();

const mockRoundItemSchema = z
  .object({
    questionId: objectIdSchema.nullable().optional(),
    text: z.string().trim().min(1, 'Question text is required').max(400),
    category: z.enum(QUESTION_CATEGORIES).default('other'),
    selfGrade: z.coerce.number().int().min(1).max(4),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

const createMockRoundSchema = z
  .object({
    startedAt: dateInputSchema.optional(),
    durationSec: z.coerce.number().int().min(60).max(7200),
    items: z
      .array(mockRoundItemSchema)
      .min(1, 'At least 1 question is required')
      .max(12, 'At most 12 questions are allowed'),
  })
  .strict();

module.exports = {
  createQuestionSchema,
  updateQuestionSchema,
  listQuestionsQuerySchema,
  reviewQuestionSchema,
  createStorySchema,
  updateStorySchema,
  createMockRoundSchema,
};
