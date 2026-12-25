const express = require('express');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { signAuthToken, setAuthCookie, clearAuthCookie } = require('../utils/cookies');

const router = express.Router();

function isValidSignupInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const { name, email, password } = body;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) return false;
  if (typeof email !== 'string' || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return false;
  }
  if (
    typeof password !== 'string' ||
    password.length < 10 ||
    password.length > 128 ||
    !/[a-zA-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return false;
  }
  return true;
}

router.post('/signup', async (req, res, next) => {
  try {
    if (!isValidSignupInput(req.body)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Valid name, email, and password (at least 10 characters with a letter and a number) are required'
      );
    }

    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const password = req.body.password;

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

router.post('/login', async (req, res, next) => {
  try {
    const emailRaw = req.body && typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body && typeof req.body.password === 'string' ? req.body.password : '';

    if (!emailRaw || !password) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required');
    }

    const user = await User.findOne({ email: emailRaw }).select('+passwordHash');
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
