const express = require('express');
const { MockRound } = require('../models/MockRound');
const { Question } = require('../models/Question');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { idParamSchema } = require('../schemas/common');
const { createMockRoundSchema } = require('../schemas/prep');

const router = express.Router();
const MAX_MOCK_ROUNDS_STORED = 100;

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const items = await MockRound.find({ userId: req.user._id })
      .sort({ startedAt: -1, createdAt: -1 })
      .limit(MAX_MOCK_ROUNDS_STORED);
    res.status(200).json({ items: items.map((doc) => doc.toJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', validate({ body: createMockRoundSchema }), async (req, res, next) => {
  try {
    const referencedIds = [
      ...new Set(
        req.body.items
          .map((i) => i.questionId)
          .filter(Boolean)
      ),
    ];

    if (referencedIds.length > 0) {
      const ownedCount = await Question.countDocuments({
        _id: { $in: referencedIds },
        userId: req.user._id,
      });
      if (ownedCount !== referencedIds.length) {
        throw new AppError(404, 'NOT_FOUND', 'One or more referenced questions were not found');
      }
    }

    const mockRound = await MockRound.create({
      userId: req.user._id,
      startedAt: req.body.startedAt || new Date(),
      durationSec: req.body.durationSec,
      items: req.body.items.map((item) => ({
        ...item,
        questionId: item.questionId || null,
      })),
    });

    // Keep only the latest 100 mock rounds per user
    const excess = await MockRound.find({ userId: req.user._id })
      .sort({ startedAt: -1, createdAt: -1 })
      .skip(MAX_MOCK_ROUNDS_STORED)
      .select('_id')
      .lean();

    if (excess.length > 0) {
      await MockRound.deleteMany({ _id: { $in: excess.map((e) => e._id) } });
    }

    res.status(201).json({ mockRound: mockRound.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const mockRound = await MockRound.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!mockRound) {
      throw new AppError(404, 'NOT_FOUND', 'Mock round not found');
    }
    res.status(200).json({ mockRound: mockRound.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const mockRound = await MockRound.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!mockRound) {
      throw new AppError(404, 'NOT_FOUND', 'Mock round not found');
    }
    res.status(200).json({ message: 'Mock round deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
