const express = require('express');
const User = require('../models/User');
const { Application } = require('../models/Application');
const { Problem } = require('../models/Problem');
const { Resume } = require('../models/Resume');
const { Question } = require('../models/Question');
const { Story } = require('../models/Story');
const { MockRound } = require('../models/MockRound');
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
    const [applications, problems, resumes, questions, stories, mockRounds] = await Promise.all([
      Application.find({ userId: req.user._id }).sort({ createdAt: -1 }),
      Problem.find({ userId: req.user._id }).sort({ solvedOn: -1, createdAt: -1 }),
      Resume.find({ userId: req.user._id }).sort({ isDefault: -1, updatedAt: -1 }),
      Question.find({ userId: req.user._id }).sort({ updatedAt: -1 }),
      Story.find({ userId: req.user._id }).sort({ updatedAt: -1 }),
      MockRound.find({ userId: req.user._id }).sort({ startedAt: -1 }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      user: req.user.toJSON(),
      applications: applications.map((doc) => doc.toJSON()),
      problems: problems.map((doc) => doc.toJSON()),
      resumes: resumes.map((doc) => doc.toJSON()),
      questions: questions.map((doc) => doc.toJSON()),
      stories: stories.map((doc) => doc.toJSON()),
      mockRounds: mockRounds.map((doc) => doc.toJSON()),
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
        Resume.deleteMany({ userId: req.user._id }),
        Question.deleteMany({ userId: req.user._id }),
        Story.deleteMany({ userId: req.user._id }),
        MockRound.deleteMany({ userId: req.user._id }),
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
