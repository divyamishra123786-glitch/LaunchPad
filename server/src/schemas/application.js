const { z } = require('zod');
const {
  JOB_TYPES,
  WORK_MODES,
  STATUSES,
  PRIORITIES,
  ROUND_KINDS,
  ROUND_MODES,
  ROUND_OUTCOMES,
} = require('../models/Application');
const { objectIdSchema } = require('./common');

const httpUrlSchema = z
  .string()
  .trim()
  .max(500, 'Link must be at most 500 characters')
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Link must be a valid http or https URL');

const dateInputSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format')
  .transform((val) => new Date(val));

const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Tag cannot be empty')
  .max(24, 'Tag must be at most 24 characters');

const tagsArraySchema = z
  .array(tagSchema)
  .max(10, 'At most 10 tags are allowed')
  .transform((arr) => [...new Set(arr)]);

const contactCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Contact name is required')
      .max(100, 'Contact name must be at most 100 characters'),
    role: z.string().trim().max(100, 'Contact role must be at most 100 characters').optional(),
    email: z
      .string()
      .trim()
      .email('Valid contact email is required')
      .max(254, 'Contact email must be at most 254 characters')
      .transform((val) => val.toLowerCase())
      .optional(),
    linkedin: httpUrlSchema.optional(),
    note: z.string().trim().max(1000, 'Contact note must be at most 1000 characters').optional(),
    lastContactedAt: dateInputSchema.optional(),
  })
  .strict();

const createApplicationSchema = z
  .object({
    company: z
      .string()
      .trim()
      .min(1, 'Company is required')
      .max(100, 'Company must be at most 100 characters'),
    role: z
      .string()
      .trim()
      .min(1, 'Role is required')
      .max(120, 'Role must be at most 120 characters'),
    jobType: z.enum(JOB_TYPES).optional(),
    location: z.string().trim().max(120, 'Location must be at most 120 characters').optional(),
    workMode: z.enum(WORK_MODES).optional(),
    source: z.string().trim().max(100, 'Source must be at most 100 characters').optional(),
    link: httpUrlSchema.optional(),
    status: z.enum(STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    tags: tagsArraySchema.optional(),
    deadline: dateInputSchema.optional(),
    appliedAt: dateInputSchema.optional(),
    nextFollowUpAt: dateInputSchema.optional(),
    compensation: z
      .string()
      .trim()
      .max(60, 'Compensation must be at most 60 characters')
      .optional(),
    resumeVersion: z
      .string()
      .trim()
      .max(60, 'Resume version must be at most 60 characters')
      .optional(),
    resumeId: objectIdSchema.nullable().optional(),
    jobDescription: z
      .string()
      .max(20000, 'Job description must be at most 20000 characters')
      .optional(),
    notes: z.string().trim().max(5000, 'Notes must be at most 5000 characters').optional(),
    contacts: z
      .array(contactCreateSchema)
      .max(20, 'At most 20 contacts are allowed per application')
      .optional(),
  })
  .strict();

const listApplicationsQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'Search query must be at most 100 characters').optional(),
    status: z
      .string()
      .trim()
      .max(200)
      .transform((val) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
      .refine(
        (arr) => arr.length > 0 && arr.every((s) => STATUSES.includes(s)),
        'Invalid status filter'
      )
      .optional(),
    priority: z.enum(PRIORITIES).optional(),
    tag: tagSchema.optional(),
    jobType: z.enum(JOB_TYPES).optional(),
    deadlineBefore: dateInputSchema.optional(),
    deadlineAfter: dateInputSchema.optional(),
    sort: z.enum(['deadline', 'updated', 'created', 'company']).default('updated'),
    order: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const updateApplicationSchema = z
  .object({
    company: z
      .string()
      .trim()
      .min(1, 'Company cannot be empty')
      .max(100, 'Company must be at most 100 characters')
      .optional(),
    role: z
      .string()
      .trim()
      .min(1, 'Role cannot be empty')
      .max(120, 'Role must be at most 120 characters')
      .optional(),
    jobType: z.enum(JOB_TYPES).optional(),
    location: z.string().trim().max(120, 'Location must be at most 120 characters').nullable().optional(),
    workMode: z.enum(WORK_MODES).optional(),
    source: z.string().trim().max(100, 'Source must be at most 100 characters').nullable().optional(),
    link: httpUrlSchema.nullable().optional(),
    priority: z.enum(PRIORITIES).optional(),
    tags: tagsArraySchema.optional(),
    deadline: dateInputSchema.nullable().optional(),
    appliedAt: dateInputSchema.nullable().optional(),
    nextFollowUpAt: dateInputSchema.nullable().optional(),
    compensation: z
      .string()
      .trim()
      .max(60, 'Compensation must be at most 60 characters')
      .nullable()
      .optional(),
    resumeVersion: z
      .string()
      .trim()
      .max(60, 'Resume version must be at most 60 characters')
      .nullable()
      .optional(),
    resumeId: objectIdSchema.nullable().optional(),
    jobDescription: z
      .string()
      .max(20000, 'Job description must be at most 20000 characters')
      .nullable()
      .optional(),
    notes: z.string().trim().max(5000, 'Notes must be at most 5000 characters').nullable().optional(),
  })
  .strict();

const statusChangeSchema = z
  .object({
    status: z.enum(STATUSES),
    note: z.string().trim().max(500, 'Note must be at most 500 characters').optional(),
  })
  .strict();

const upcomingQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(365).default(14),
  })
  .strict();

const matchReportCreateSchema = z
  .object({
    resumeId: objectIdSchema.nullable().optional(),
    score: z.coerce.number().min(0).max(100),
    missingTop: z
      .array(z.string().trim().min(1).max(60))
      .max(10, 'At most 10 missing keywords are allowed')
      .default([]),
  })
  .strict();

const createRoundSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Round name is required')
      .max(60, 'Round name must be at most 60 characters'),
    kind: z.enum(ROUND_KINDS).default('technical'),
    scheduledAt: dateInputSchema.optional(),
    mode: z.enum(ROUND_MODES).default('online'),
    notes: z.string().trim().max(2000, 'Notes must be at most 2000 characters').optional(),
    outcome: z.enum(ROUND_OUTCOMES).default('pending'),
  })
  .strict();

const updateRoundSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Round name cannot be empty')
      .max(60, 'Round name must be at most 60 characters')
      .optional(),
    kind: z.enum(ROUND_KINDS).optional(),
    scheduledAt: dateInputSchema.nullable().optional(),
    mode: z.enum(ROUND_MODES).optional(),
    notes: z
      .string()
      .trim()
      .max(2000, 'Notes must be at most 2000 characters')
      .nullable()
      .optional(),
    outcome: z.enum(ROUND_OUTCOMES).optional(),
  })
  .strict();

module.exports = {
  httpUrlSchema,
  dateInputSchema,
  tagsArraySchema,
  contactCreateSchema,
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
  statusChangeSchema,
  upcomingQuerySchema,
  matchReportCreateSchema,
  createRoundSchema,
  updateRoundSchema,
};
