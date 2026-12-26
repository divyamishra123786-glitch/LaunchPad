const express = require('express');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createAuthRateLimiter } = require('../middleware/rateLimit');
const { signupSchema, loginSchema, changePasswordSchema } = require('../schemas/auth');
const { signAuthToken, setAuthCookie, clearAuthCookie } = require('../utils/cookies');

const router = express.Router();
const signupLimiter = createAuthRateLimiter();
const loginLimiter = createAuthRateLimiter();

router.post('/signup', signupLimiter, validate({ body: signupSchema }), async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({ name, email, passwordHash });

    const token = signAuthToken(user._id, user.tokenVersion);
    setAuthCookie(res, token);

    res.status(201).json({ user: user.toJSON() });
  } catch (err) {
    if (err && err.code === 11000) {
      return next(new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists'));
    }
    return next(err);
  }
});

router.post('/login', loginLimiter, validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      // Run dummy bcrypt compare to keep response timing consistent
      await User.dummyCompare(password);
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const token = signAuthToken(user._id, user.tokenVersion);
    setAuthCookie(res, token);

    res.status(200).json({ user: user.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Logged out' });
});

router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({ user: req.user.toJSON() });
});

router.post(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const userWithHash = await User.findById(req.user._id).select('+passwordHash');
      if (!userWithHash) {
        clearAuthCookie(res);
        throw new AppError(401, 'UNAUTHENTICATED', 'Account no longer exists');
      }

      const valid = await userWithHash.comparePassword(currentPassword);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
      }

      userWithHash.passwordHash = await User.hashPassword(newPassword);
      userWithHash.tokenVersion = (userWithHash.tokenVersion || 0) + 1;
      await userWithHash.save();

      const newToken = signAuthToken(userWithHash._id, userWithHash.tokenVersion);
      setAuthCookie(res, newToken);

      res.status(200).json({ message: 'Password updated and previous sessions revoked' });
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    clearAuthCookie(res);
    res.status(200).json({ message: 'Logged out from all sessions' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
