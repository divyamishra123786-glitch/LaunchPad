const rateLimit = require('express-rate-limit');

function createAuthRateLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please try again later.',
        },
      });
    },
  });
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function createUserWriteLimiter(max = 120) {
  return rateLimit({
    windowMs: 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => !req.user || !WRITE_METHODS.has(req.method),
    keyGenerator: (req) => String(req.user._id),
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many write requests. Please slow down and try again shortly.',
        },
      });
    },
  });
}

module.exports = {
  createAuthRateLimiter,
  createUserWriteLimiter,
};
