const express = require('express');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createAuthRateLimiter } = require('../middleware/rateLimit');
const { signupSchema, loginSchema } = require('../schemas/auth');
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

    const token = signAuthToken(user._id);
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

    const token = signAuthToken(user._id);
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

module.exports = router;
