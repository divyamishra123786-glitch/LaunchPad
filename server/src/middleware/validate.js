const AppError = require('../utils/AppError');

function formatZodError(error) {
  const issue = error.issues && error.issues[0];
  if (!issue) return 'Invalid request data';
  const path = issue.path && issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
  return `${path}${issue.message}`;
}

/**
 * Validate req.body, req.query, and/or req.params against strict Zod schemas.
 * Replaces each validated segment with the parsed output (trimmed, coerced, stripped).
 */
function validate(schemas) {
  return (req, res, next) => {
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        return next(new AppError(400, 'VALIDATION_ERROR', formatZodError(result.error)));
      }
      req.params = result.data;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        return next(new AppError(400, 'VALIDATION_ERROR', formatZodError(result.error)));
      }
      req.query = result.data;
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        return next(new AppError(400, 'VALIDATION_ERROR', formatZodError(result.error)));
      }
      req.body = result.data;
    }

    return next();
  };
}

module.exports = {
  validate,
};
