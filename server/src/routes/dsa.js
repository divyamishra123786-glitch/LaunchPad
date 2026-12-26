const express = require('express');
const { Problem, normalizeTitle } = require('../models/Problem');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { assertProblemLimit } = require('../utils/limits');
const { todayUtcDateString } = require('../utils/dateStrings');
const { initialReviewState } = require('../utils/srs');
const { createProblemSchema } = require('../schemas/dsa');

const router = express.Router();

router.use(requireAuth);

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
