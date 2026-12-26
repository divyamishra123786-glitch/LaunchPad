const { z } = require('zod');
const {
  PLATFORMS,
  DIFFICULTIES,
  OUTCOMES,
  GRADES,
} = require('../models/Problem');
const { httpUrlSchema } = require('./application');
const {
  isValidDateString,
  todayUtcDateString,
  diffDays,
  isWithinOneDayOfServer,
} = require('../utils/dateStrings');

const dateStringSchema = z
  .string()
  .trim()
  .refine((val) => isValidDateString(val), 'Invalid YYYY-MM-DD date');

const solvedOnSchema = dateStringSchema.refine((val) => {
  const serverToday = todayUtcDateString();
  return diffDays(val, serverToday) <= 1;
}, 'solvedOn cannot be more than 1 day in the future');

const clientOnDateSchema = dateStringSchema.refine(
  (val) => isWithinOneDayOfServer(val),
  'Date must be within 1 day of server UTC date'
);

const topicSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Topic cannot be empty')
  .max(24, 'Topic must be at most 24 characters');

const topicsArraySchema = z
  .array(topicSchema)
  .max(8, 'At most 8 topics are allowed')
  .transform((arr) => [...new Set(arr)]);

const createProblemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(140, 'Title must be at most 140 characters'),
    platform: z.enum(PLATFORMS).default('leetcode'),
    url: httpUrlSchema.optional(),
    difficulty: z.enum(DIFFICULTIES).default('medium'),
    topics: topicsArraySchema.optional(),
    solvedOn: solvedOnSchema.optional(),
    timeSpentMin: z.coerce.number().int().min(0).max(600).default(0),
    attempts: z.coerce.number().int().min(1).max(50).default(1),
    outcome: z.enum(OUTCOMES).default('solved'),
    approach: z.string().trim().max(2000, 'Approach must be at most 2000 characters').optional(),
    timeComplexity: z
      .string()
      .trim()
      .max(60, 'Time complexity must be at most 60 characters')
      .optional(),
    spaceComplexity: z
      .string()
      .trim()
      .max(60, 'Space complexity must be at most 60 characters')
      .optional(),
    notes: z.string().trim().max(5000, 'Notes must be at most 5000 characters').optional(),
    allowDuplicate: z.boolean().optional(),
  })
  .strict();

const updateProblemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title cannot be empty')
      .max(140, 'Title must be at most 140 characters')
      .optional(),
    platform: z.enum(PLATFORMS).optional(),
    url: httpUrlSchema.nullable().optional(),
    difficulty: z.enum(DIFFICULTIES).optional(),
    topics: topicsArraySchema.optional(),
    solvedOn: solvedOnSchema.optional(),
    timeSpentMin: z.coerce.number().int().min(0).max(600).optional(),
    attempts: z.coerce.number().int().min(1).max(50).optional(),
    outcome: z.enum(OUTCOMES).optional(),
    approach: z
      .string()
      .trim()
      .max(2000, 'Approach must be at most 2000 characters')
      .nullable()
      .optional(),
    timeComplexity: z
      .string()
      .trim()
      .max(60, 'Time complexity must be at most 60 characters')
      .nullable()
      .optional(),
    spaceComplexity: z
      .string()
      .trim()
      .max(60, 'Space complexity must be at most 60 characters')
      .nullable()
      .optional(),
    notes: z
      .string()
      .trim()
      .max(5000, 'Notes must be at most 5000 characters')
      .nullable()
      .optional(),
  })
  .strict();

const listProblemsQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'Search query must be at most 100 characters').optional(),
    platform: z.enum(PLATFORMS).optional(),
    difficulty: z.enum(DIFFICULTIES).optional(),
    topic: topicSchema.optional(),
    outcome: z.enum(OUTCOMES).optional(),
    solvedFrom: dateStringSchema.optional(),
    solvedTo: dateStringSchema.optional(),
    due: z.enum(['true', 'false']).optional(),
    on: clientOnDateSchema.optional(),
    sort: z.enum(['solvedOn', 'title', 'nextReview', 'difficulty']).default('solvedOn'),
    order: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const reviewProblemSchema = z
  .object({
    grade: z.enum(GRADES),
    on: clientOnDateSchema.optional(),
  })
  .strict();

const onDateQuerySchema = z
  .object({
    on: clientOnDateSchema.optional(),
  })
  .strict();

module.exports = {
  dateStringSchema,
  solvedOnSchema,
  clientOnDateSchema,
  createProblemSchema,
  updateProblemSchema,
  listProblemsQuerySchema,
  reviewProblemSchema,
  onDateQuerySchema,
};
