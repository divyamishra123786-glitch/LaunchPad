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
const { deleteAccountSchema, updateGoalsSchema, jsonImportSchema } = require('../schemas/auth');
const { clearAuthCookie } = require('../utils/cookies');
const {
  MAX_APPLICATIONS_PER_USER,
  MAX_PROBLEMS_PER_USER,
  MAX_RESUMES_PER_USER,
  MAX_QUESTIONS_PER_USER,
  MAX_STORIES_PER_USER,
} = require('../utils/limits');
const { normalizeTitle } = require('../models/Problem');
const { normalizeResumeName } = require('../models/Resume');
const { todayUtcDateString, addDays } = require('../utils/dateStrings');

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

router.post(
  '/import',
  requireAuth,
  validate({ body: jsonImportSchema }),
  async (req, res, next) => {
    try {
      const { mode, data } = req.body;
      const userId = req.user._id;

      if (mode === 'replace') {
        await Promise.all([
          Application.deleteMany({ userId }),
          Problem.deleteMany({ userId }),
          Resume.deleteMany({ userId }),
          Question.deleteMany({ userId }),
          Story.deleteMany({ userId }),
          MockRound.deleteMany({ userId }),
        ]);
      }

      const [appCount, probCount, resCount, qCount, storyCount] = await Promise.all([
        Application.countDocuments({ userId }),
        Problem.countDocuments({ userId }),
        Resume.countDocuments({ userId }),
        Question.countDocuments({ userId }),
        Story.countDocuments({ userId }),
      ]);

      const appCap = Math.max(0, MAX_APPLICATIONS_PER_USER - appCount);
      const probCap = Math.max(0, MAX_PROBLEMS_PER_USER - probCount);
      const resCap = Math.max(0, MAX_RESUMES_PER_USER - resCount);
      const qCap = Math.max(0, MAX_QUESTIONS_PER_USER - qCount);
      const storyCap = Math.max(0, MAX_STORIES_PER_USER - storyCount);

      const summary = {
        applications: 0,
        problems: 0,
        resumes: 0,
        questions: 0,
        stories: 0,
      };

      const today = todayUtcDateString();

      if (Array.isArray(data.applications) && appCap > 0) {
        const docs = data.applications
          .filter((a) => a && typeof a.company === 'string' && typeof a.role === 'string')
          .slice(0, appCap)
          .map((a) => {
            const { _id, userId: _u, resumeId: _r, ...rest } = a;
            return {
              ...rest,
              userId,
              resumeId: null,
              stageHistory:
                Array.isArray(a.stageHistory) && a.stageHistory.length > 0
                  ? a.stageHistory
                  : [{ status: a.status || 'wishlist', at: new Date() }],
            };
          });
        if (docs.length > 0) {
          await Application.insertMany(docs);
          summary.applications = docs.length;
        }
      }

      if (Array.isArray(data.problems) && probCap > 0) {
        const docs = data.problems
          .filter((p) => p && typeof p.title === 'string' && p.title.trim())
          .slice(0, probCap)
          .map((p) => {
            const { _id, userId: _u, ...rest } = p;
            const solvedOn = typeof p.solvedOn === 'string' ? p.solvedOn : today;
            return {
              ...rest,
              userId,
              normalizedTitle: normalizeTitle(p.title),
              solvedOn,
              review: p.review && p.review.nextReviewOn ? p.review : { step: 0, nextReviewOn: addDays(solvedOn, 1), lapses: 0 },
            };
          });
        if (docs.length > 0) {
          await Problem.insertMany(docs);
          summary.problems = docs.length;
        }
      }

      if (Array.isArray(data.resumes) && resCap > 0) {
        const existingNames = new Set(
          (await Resume.find({ userId }, { normalizedName: 1 }).lean()).map((r) => r.normalizedName)
        );
        const docs = [];
        for (const r of data.resumes) {
          if (docs.length >= resCap) break;
          if (!r || typeof r.name !== 'string' || !r.name.trim()) continue;
          const norm = normalizeResumeName(r.name);
          if (existingNames.has(norm)) continue;
          existingNames.add(norm);
          const { _id, userId: _u, ...rest } = r;
          docs.push({
            ...rest,
            userId,
            normalizedName: norm,
            isDefault: false,
          });
        }
        if (docs.length > 0) {
          await Resume.insertMany(docs);
          summary.resumes = docs.length;
        }
      }

      if (Array.isArray(data.questions) && qCap > 0) {
        const docs = data.questions
          .filter((q) => q && typeof q.text === 'string' && q.text.trim().length >= 5)
          .slice(0, qCap)
          .map((q) => {
            const { _id, userId: _u, ...rest } = q;
            return {
              ...rest,
              userId,
              review: q.review && q.review.nextReviewOn ? q.review : { step: 0, nextReviewOn: today, lapses: 0 },
            };
          });
        if (docs.length > 0) {
          await Question.insertMany(docs);
          summary.questions = docs.length;
        }
      }

      if (Array.isArray(data.stories) && storyCap > 0) {
        const docs = data.stories
          .filter((s) => s && typeof s.title === 'string' && s.title.trim())
          .slice(0, storyCap)
          .map((s) => {
            const { _id, userId: _u, linkedQuestionIds: _l, ...rest } = s;
            return {
              ...rest,
              userId,
              linkedQuestionIds: [],
            };
          });
        if (docs.length > 0) {
          await Story.insertMany(docs);
          summary.stories = docs.length;
        }
      }

      res.status(200).json({ mode, imported: summary });
    } catch (err) {
      return next(err);
    }
  }
);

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
