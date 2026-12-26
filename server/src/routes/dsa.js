const express = require('express');
const { Problem, normalizeTitle } = require('../models/Problem');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { escapeRegex } = require('../utils/regex');
const { assertProblemLimit } = require('../utils/limits');
const { todayUtcDateString } = require('../utils/dateStrings');
const { initialReviewState } = require('../utils/srs');
const {
  createProblemSchema,
  listProblemsQuerySchema,
} = require('../schemas/dsa');

const router = express.Router();

router.use(requireAuth);

const SORT_FIELD_MAP = {
  solvedOn: 'solvedOn',
  title: 'normalizedTitle',
  nextReview: 'review.nextReviewOn',
};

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

module.exports = router;
