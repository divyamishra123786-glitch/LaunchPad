const express = require('express');
const { Question } = require('../models/Question');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { escapeRegex } = require('../utils/regex');
const { assertQuestionLimit } = require('../utils/limits');
const { todayUtcDateString } = require('../utils/dateStrings');
const { idParamSchema } = require('../schemas/common');
const {
  createQuestionSchema,
  updateQuestionSchema,
  listQuestionsQuerySchema,
} = require('../schemas/prep');

const router = express.Router();

router.use(requireAuth);

const SORT_FIELD_MAP = {
  updated: 'updatedAt',
  created: 'createdAt',
  nextReview: 'review.nextReviewOn',
};

router.get('/', validate({ query: listQuestionsQuerySchema }), async (req, res, next) => {
  try {
    const { q, category, difficulty, tag, starred, due, on, sort, order, page, limit } =
      req.query;

    const filter = { userId: req.user._id };

    if (q) {
      const safeRegex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ text: safeRegex }, { answer: safeRegex }];
    }
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;
    if (tag) filter.tags = tag;
    if (starred === 'true') filter.starred = true;
    if (starred === 'false') filter.starred = false;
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
        Question.aggregate([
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
          { $project: { _diffRank: 0, __v: 0 } },
        ]),
        Question.countDocuments(filter),
      ]);
      items = aggItems;
      total = count;
    } else {
      const sortField = SORT_FIELD_MAP[sort] || 'updatedAt';
      const [docs, count] = await Promise.all([
        Question.find(filter)
          .sort({ [sortField]: sortDir, _id: sortDir })
          .skip(skip)
          .limit(limit),
        Question.countDocuments(filter),
      ]);
      items = docs.map((d) => d.toJSON());
      total = count;
    }

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    res.status(200).json({ items, page, limit, total, totalPages });
  } catch (err) {
    return next(err);
  }
});

router.post('/', validate({ body: createQuestionSchema }), async (req, res, next) => {
  try {
    await assertQuestionLimit(Question, req.user._id);

    const today = todayUtcDateString();
    const question = await Question.create({
      ...req.body,
      userId: req.user._id,
      source: 'custom',
      review: {
        step: 0,
        nextReviewOn: today,
        lapses: 0,
      },
      practiceHistory: [],
    });

    res.status(201).json({ question: question.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const question = await Question.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!question) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found');
    }

    res.status(200).json({ question: question.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateQuestionSchema }),
  async (req, res, next) => {
    try {
      const updateOps = { $set: {}, $unset: {} };
      for (const [key, value] of Object.entries(req.body)) {
        if (value === null) {
          if (key === 'answer') {
            updateOps.$set.answer = '';
          } else {
            updateOps.$unset[key] = 1;
          }
        } else {
          updateOps.$set[key] = value;
        }
      }

      const mongoUpdate = {};
      if (Object.keys(updateOps.$set).length > 0) mongoUpdate.$set = updateOps.$set;
      if (Object.keys(updateOps.$unset).length > 0) mongoUpdate.$unset = updateOps.$unset;

      const question = await Question.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        Object.keys(mongoUpdate).length > 0 ? mongoUpdate : { $set: {} },
        { new: true, runValidators: true }
      );

      if (!question) {
        throw new AppError(404, 'NOT_FOUND', 'Question not found');
      }

      res.status(200).json({ question: question.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const question = await Question.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!question) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found');
    }

    res.status(200).json({ message: 'Question deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
