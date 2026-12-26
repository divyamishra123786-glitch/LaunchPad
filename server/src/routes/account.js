const express = require('express');
const User = require('../models/User');
const { Application } = require('../models/Application');
const { Problem } = require('../models/Problem');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { deleteAccountSchema, updateGoalsSchema } = require('../schemas/auth');
const { clearAuthCookie } = require('../utils/cookies');

const router = express.Router();

router.patch(
  '/me/goals',
  requireAuth,
  validate({ body: updateGoalsSchema }),
  async (req, res, next) => {
    try {
      const current = req.user.goals || {};
      const nextGoals = {
        weeklyApplications:
          req.body.weeklyApplications !== undefined
            ? req.body.weeklyApplications
            : current.weeklyApplications ?? 0,
        weeklyProblems:
          req.body.weeklyProblems !== undefined
            ? req.body.weeklyProblems
            : current.weeklyProblems ?? 0,
      };

      const updated = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { goals: nextGoals } },
        { new: true, runValidators: true }
      );

      res.status(200).json({ user: updated.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/export', requireAuth, async (req, res, next) => {
  try {
    const [applications, problems] = await Promise.all([
      Application.find({ userId: req.user._id }).sort({ createdAt: -1 }),
      Problem.find({ userId: req.user._id }).sort({ solvedOn: -1, createdAt: -1 }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      user: req.user.toJSON(),
      applications: applications.map((doc) => doc.toJSON()),
      problems: problems.map((doc) => doc.toJSON()),
    };

    res.setHeader('Content-Disposition', 'attachment; filename="launchpad-export.json"');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(JSON.stringify(payload, null, 2));
  } catch (err) {
    return next(err);
  }
});

router.delete(
  '/me',
  requireAuth,
  validate({ body: deleteAccountSchema }),
  async (req, res, next) => {
    try {
      const userWithHash = await User.findById(req.user._id).select('+passwordHash');
      if (!userWithHash) {
        clearAuthCookie(res);
        throw new AppError(401, 'UNAUTHENTICATED', 'Account no longer exists');
      }

      const valid = await userWithHash.comparePassword(req.body.password);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid password');
      }

      await Promise.all([
        Application.deleteMany({ userId: req.user._id }),
        Problem.deleteMany({ userId: req.user._id }),
      ]);
      await User.deleteOne({ _id: req.user._id });

      clearAuthCookie(res);
      res.status(200).json({ message: 'Account and all associated data deleted' });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
