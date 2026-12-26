const express = require('express');
const { Problem, normalizeTitle } = require('../models/Problem');
const { Application } = require('../models/Application');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { escapeRegex } = require('../utils/regex');
const { assertProblemLimit, MAX_PROBLEMS_PER_USER } = require('../utils/limits');
const { todayUtcDateString, addDays, diffDays, weekStartMonday } = require('../utils/dateStrings');
const { initialReviewState, applyReviewGrade, previewIntervals } = require('../utils/srs');
const { computeDsaInsights } = require('../utils/dsaInsights');
const { idParamSchema } = require('../schemas/common');
const {
  createProblemSchema,
  updateProblemSchema,
  listProblemsQuerySchema,
  reviewProblemSchema,
  onDateQuerySchema,
} = require('../schemas/dsa');

const router = express.Router();

router.use(requireAuth);

const SORT_FIELD_MAP = {
  solvedOn: 'solvedOn',
  title: 'normalizedTitle',
  nextReview: 'review.nextReviewOn',
};

const DIFFICULTY_RANK = {
  hard: 3,
  medium: 2,
  easy: 1,
};

router.get('/due', validate({ query: onDateQuerySchema }), async (req, res, next) => {
  try {
    const onDate = req.query.on || todayUtcDateString();
    const docs = await Problem.find({
      userId: req.user._id,
      'review.nextReviewOn': { $lte: onDate },
    }).lean();

    const enriched = docs.map((doc) => {
      const daysOverdue = diffDays(onDate, doc.review.nextReviewOn);
      const { __v, normalizedTitle, ...cleanProblem } = doc;
      return {
        problem: cleanProblem,
        daysOverdue,
        intervals: previewIntervals(doc),
      };
    });

    enriched.sort((a, b) => {
      if (b.daysOverdue !== a.daysOverdue) {
        return b.daysOverdue - a.daysOverdue;
      }
      const rankA = DIFFICULTY_RANK[a.problem.difficulty] || 2;
      const rankB = DIFFICULTY_RANK[b.problem.difficulty] || 2;
      if (rankB !== rankA) {
        return rankB - rankA;
      }
      return String(a.problem.title).localeCompare(String(b.problem.title));
    });

    const dueCount = enriched.length;
    const overdueCount = enriched.filter((item) => item.daysOverdue > 0).length;

    res.status(200).json({
      on: onDate,
      dueCount,
      overdueCount,
      items: enriched.slice(0, 50),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/insights', validate({ query: onDateQuerySchema }), async (req, res, next) => {
  try {
    const onDate = req.query.on || todayUtcDateString();
    const currentWeekMonday = weekStartMonday(onDate);
    const weekStartDate = new Date(`${currentWeekMonday}T00:00:00.000Z`);

    const [problems, applicationsThisWeek] = await Promise.all([
      Problem.find({ userId: req.user._id }).lean(),
      Application.countDocuments({
        userId: req.user._id,
        createdAt: { $gte: weekStartDate },
      }),
    ]);

    const goals = req.user.goals || {};
    const insights = computeDsaInsights(problems, onDate, {
      weeklyProblemsGoal: goals.weeklyProblems || 0,
      weeklyApplicationsGoal: goals.weeklyApplications || 0,
      applicationsThisWeek,
    });
    res.status(200).json({ on: onDate, ...insights });
  } catch (err) {
    return next(err);
  }
});

router.get('/problems', validate({ query: listProblemsQuerySchema }), async (req, res, next) => {
  try {
    const {
      q,
      platform,
      difficulty,
      topic,
      outcome,
      solvedFrom,
      solvedTo,
      due,
      on,
      sort,
      order,
      page,
      limit,
    } = req.query;

    const filter = { userId: req.user._id };

    if (q) {
      const safeRegex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: safeRegex }, { notes: safeRegex }];
    }
    if (platform) filter.platform = platform;
    if (difficulty) filter.difficulty = difficulty;
    if (topic) filter.topics = topic;
    if (outcome) filter.outcome = outcome;
    if (solvedFrom || solvedTo) {
      filter.solvedOn = {};
      if (solvedFrom) filter.solvedOn.$gte = solvedFrom;
      if (solvedTo) filter.solvedOn.$lte = solvedTo;
    }
    if (due === 'true') {
      const onDate = on || todayUtcDateString();
      filter['review.nextReviewOn'] = { $lte: onDate };
    }

    const sortDir = order === 'asc' ? 1 : -1;
    const skip = (page - 1) * limit;

    let items;
    let total;

    if (sort === 'difficulty') {
      const [aggItems, count] = await Promise.all([
        Problem.aggregate([
          { $match: filter },
          {
            $addFields: {
              _diffRank: {
                $switch: {
                  branches: [
                    { case: { $eq: ['$difficulty', 'easy'] }, then: 1 },
                    { case: { $eq: ['$difficulty', 'medium'] }, then: 2 },
                    { case: { $eq: ['$difficulty', 'hard'] }, then: 3 },
                  ],
                  default: 2,
                },
              },
            },
          },
          { $sort: { _diffRank: sortDir, _id: sortDir } },
          { $skip: skip },
          { $limit: limit },
          { $project: { _diffRank: 0, __v: 0, normalizedTitle: 0 } },
        ]),
        Problem.countDocuments(filter),
      ]);
      items = aggItems;
      total = count;
    } else {
      const sortField = SORT_FIELD_MAP[sort] || 'solvedOn';
      const [docs, count] = await Promise.all([
        Problem.find(filter)
          .sort({ [sortField]: sortDir, _id: sortDir })
          .skip(skip)
          .limit(limit),
        Problem.countDocuments(filter),
      ]);
      items = docs.map((d) => d.toJSON());
      total = count;
    }

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    res.status(200).json({
      items,
      page,
      limit,
      total,
      totalPages,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/problems', validate({ body: createProblemSchema }), async (req, res, next) => {
  try {
    await assertProblemLimit(Problem, req.user._id);

    const { allowDuplicate, ...fields } = req.body;
    const solvedOn = fields.solvedOn || todayUtcDateString();
    const normTitle = normalizeTitle(fields.title);

    if (!allowDuplicate) {
      const existing = await Problem.findOne({
        userId: req.user._id,
        platform: fields.platform,
        normalizedTitle: normTitle,
      }).lean();

      if (existing) {
        return res.status(409).json({
          error: {
            code: 'DUPLICATE_PROBLEM',
            message: 'A problem with this title already exists on this platform',
            existingId: String(existing._id),
          },
        });
      }
    }

    const problem = await Problem.create({
      ...fields,
      userId: req.user._id,
      normalizedTitle: normTitle,
      solvedOn,
      review: initialReviewState(fields.outcome, solvedOn),
      reviewHistory: [],
    });

    return res.status(201).json({ problem: problem.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/problems/bulk', async (req, res, next) => {
  try {
    const rows = req.body && Array.isArray(req.body.rows) ? req.body.rows : null;
    if (!rows) {
      throw new AppError(400, 'VALIDATION_ERROR', 'rows array is required');
    }
    if (rows.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'rows array cannot be empty');
    }
    if (rows.length > 200) {
      throw new AppError(400, 'VALIDATION_ERROR', 'At most 200 rows per bulk request');
    }

    const [existingCount, existingProblems] = await Promise.all([
      Problem.countDocuments({ userId: req.user._id }),
      Problem.find({ userId: req.user._id }, { platform: 1, normalizedTitle: 1 }).lean(),
    ]);

    let remainingCapacity = Math.max(0, MAX_PROBLEMS_PER_USER - existingCount);
    const seenKeys = new Set(
      existingProblems.map((p) => `${p.platform}:${p.normalizedTitle}`)
    );

    const today = todayUtcDateString();
    const toInsert = [];
    const acceptedIndices = [];
    const rejected = [];

    for (let i = 0; i < rows.length; i += 1) {
      const parsed = createProblemSchema.safeParse(rows[i]);
      if (!parsed.success) {
        const issue = parsed.error.issues && parsed.error.issues[0];
        const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
        rejected.push({
          index: i,
          reason: `${path}${issue?.message || 'Invalid problem row'}`,
        });
        continue;
      }

      if (remainingCapacity <= 0) {
        rejected.push({
          index: i,
          reason: `Maximum limit of ${MAX_PROBLEMS_PER_USER} problems per user reached`,
        });
        continue;
      }

      const { allowDuplicate, ...fields } = parsed.data;
      const normTitle = normalizeTitle(fields.title);
      const dupKey = `${fields.platform}:${normTitle}`;

      if (!allowDuplicate && seenKeys.has(dupKey)) {
        rejected.push({
          index: i,
          reason: `Duplicate problem "${fields.title}" on ${fields.platform}`,
        });
        continue;
      }

      const solvedOn = fields.solvedOn || today;
      toInsert.push({
        ...fields,
        userId: req.user._id,
        normalizedTitle: normTitle,
        solvedOn,
        review: initialReviewState(fields.outcome, solvedOn),
        reviewHistory: [],
      });
      seenKeys.add(dupKey);
      acceptedIndices.push(i);
      remainingCapacity -= 1;
    }

    const createdDocs = toInsert.length > 0 ? await Problem.insertMany(toInsert) : [];
    const accepted = createdDocs.map((doc, idx) => ({
      index: acceptedIndices[idx],
      problem: doc.toJSON(),
    }));

    return res.status(201).json({
      acceptedCount: accepted.length,
      rejectedCount: rejected.length,
      accepted,
      rejected,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/problems/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const problem = await Problem.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    res.status(200).json({ problem: problem.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/problems/:id',
  validate({ params: idParamSchema, body: updateProblemSchema }),
  async (req, res, next) => {
    try {
      const updateOps = { $set: {}, $unset: {} };
      for (const [key, value] of Object.entries(req.body)) {
        if (value === null) {
          updateOps.$unset[key] = 1;
        } else {
          updateOps.$set[key] = value;
        }
      }

      if (typeof req.body.title === 'string') {
        updateOps.$set.normalizedTitle = normalizeTitle(req.body.title);
      }

      const mongoUpdate = {};
      if (Object.keys(updateOps.$set).length > 0) mongoUpdate.$set = updateOps.$set;
      if (Object.keys(updateOps.$unset).length > 0) mongoUpdate.$unset = updateOps.$unset;

      const problem = await Problem.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        Object.keys(mongoUpdate).length > 0 ? mongoUpdate : { $set: {} },
        { new: true, runValidators: true }
      );

      if (!problem) {
        throw new AppError(404, 'NOT_FOUND', 'Problem not found');
      }

      res.status(200).json({ problem: problem.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/problems/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const problem = await Problem.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!problem) {
      throw new AppError(404, 'NOT_FOUND', 'Problem not found');
    }

    res.status(200).json({ message: 'Problem deleted' });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/problems/:id/review',
  validate({ params: idParamSchema, body: reviewProblemSchema }),
  async (req, res, next) => {
    try {
      const problem = await Problem.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!problem) {
        throw new AppError(404, 'NOT_FOUND', 'Problem not found');
      }

      const onDate = req.body.on || todayUtcDateString();
      const { nextReview, historyEntry, intervalDays } = applyReviewGrade(
        problem.review,
        req.body.grade,
        onDate
      );

      problem.review = nextReview;
      problem.reviewHistory.push(historyEntry);
      if (problem.reviewHistory.length > 100) {
        problem.reviewHistory = problem.reviewHistory.slice(-100);
      }

      await problem.save();
      res.status(200).json({ problem: problem.toJSON(), intervalDays });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/problems/:id/reset-review',
  validate({ params: idParamSchema }),
  async (req, res, next) => {
    try {
      const problem = await Problem.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!problem) {
        throw new AppError(404, 'NOT_FOUND', 'Problem not found');
      }

      const today = todayUtcDateString();
      problem.review = {
        step: 0,
        nextReviewOn: addDays(today, 1),
        lapses: 0,
      };

      await problem.save();
      res.status(200).json({ problem: problem.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
