const { z } = require('zod');

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const idParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const contactParamSchema = z
  .object({
    id: objectIdSchema,
    contactId: objectIdSchema,
  })
  .strict();

const roundParamSchema = z
  .object({
    id: objectIdSchema,
    roundId: objectIdSchema,
  })
  .strict();

module.exports = {
  objectIdSchema,
  idParamSchema,
  contactParamSchema,
  roundParamSchema,
};
