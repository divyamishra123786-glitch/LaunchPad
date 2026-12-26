const mongoose = require('mongoose');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const {
  AUTH_COOKIE_NAME,
  verifyAuthToken,
  clearAuthCookie,
} = require('../utils/cookies');
const { createUserWriteLimiter } = require('./rateLimit');

const userWriteLimiter = createUserWriteLimiter(120);

/**
 * Authenticate the current request via the httpOnly JWT cookie.
 * Rejects missing/invalid tokens and deleted user accounts with 401.
 */
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies[AUTH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    }

    if (!payload || !payload.sub || !mongoose.Types.ObjectId.isValid(payload.sub)) {
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      // User was deleted while holding a valid cookie
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHENTICATED', 'Account no longer exists');
    }

    if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHENTICATED', 'Session has been revoked');
    }

    req.user = user;
    return userWriteLimiter(req, res, next);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requireAuth,
};
