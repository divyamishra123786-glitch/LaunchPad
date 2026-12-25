const AppError = require('../utils/AppError');

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF protection for cookie-authenticated endpoints.
 * Requires `X-Requested-With: launchpad` on all state-changing requests,
 * and `Content-Type: application/json` whenever a request body is present.
 */
function csrfProtection(req, res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const requestedWith = req.get('X-Requested-With');
  if (requestedWith !== 'launchpad') {
    return next(
      new AppError(403, 'CSRF_ERROR', 'Missing or invalid X-Requested-With header')
    );
  }

  const contentLength = Number(req.get('content-length') || 0);
  const hasTransferEncoding = Boolean(req.get('transfer-encoding'));
  const hasParsedBody =
    req.body !== undefined &&
    req.body !== null &&
    typeof req.body === 'object' &&
    Object.keys(req.body).length > 0;

  if (contentLength > 0 || hasTransferEncoding || hasParsedBody) {
    if (!req.is('application/json')) {
      return next(
        new AppError(403, 'CSRF_ERROR', 'Content-Type must be application/json')
      );
    }
  }

  return next();
}

module.exports = {
  csrfProtection,
};
