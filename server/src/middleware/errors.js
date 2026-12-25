const AppError = require('../utils/AppError');

/**
 * Catch-all 404 handler for unmatched routes.
 */
function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
}

/**
 * Central error handler returning a uniform { error: { code, message } } payload.
 * Never leaks stack traces or internal details in production.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds the 10kb limit',
      },
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: 'Invalid ID format',
      },
    });
  }

  if (err && err.name === 'ValidationError') {
    const firstKey = Object.keys(err.errors || {})[0];
    const message = firstKey ? err.errors[firstKey].message : 'Validation failed';
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message,
      },
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err && err.message ? err.message : err);
  }

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
