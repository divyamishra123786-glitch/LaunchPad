const express = require('express');
const { Question } = require('../models/Question');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { escapeRegex } = require('../utils/regex');
const { assertQuestionLimit, MAX_QUESTIONS_PER_USER } = require('../utils/limits');
const { todayUtcDateString, diffDays } = require('../utils/dateStrings');
const { applyReviewGrade, previewIntervals } = require('../utils/srs');
const { STARTER_QUESTIONS } = require('../data/starterQuestions');
const { idParamSchema } = require('../schemas/common');
const { onDateQuerySchema } = require('../schemas/dsa');
const {
  createQuestionSchema,
  updateQuestionSchema,
  listQuestionsQuerySchema,
  reviewQuestionSchema,
} = require('../schemas/prep');

const router = express.Router();

router.use(requireAuth);

const DIFFICULTY_RANK = {
  hard: 3,
  medium: 2,
  easy: 1,
};

router.get('/due', validate({ query: onDateQuerySchema }), async (req, res, next) => {
  try {
    const onDate = req.query.on || todayUtcDateString();
    const docs = await Question.find({
      userId: req.user._id,
      'review.nextReviewOn': { $lte: onDate },
    }).lean();

    const enriched = docs.map((doc) => {
      const daysOverdue = diffDays(onDate, doc.review.nextReviewOn);
      const { __v, ...cleanQuestion } = doc;
      return {
        question: cleanQuestion,
        daysOverdue,
        intervals: previewIntervals(doc),
      };
    });

    enriched.sort((a, b) => {
      if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
      const rankA = DIFFICULTY_RANK[a.question.difficulty] || 2;
      const rankB = DIFFICULTY_RANK[b.question.difficulty] || 2;
      if (rankB !== rankA) return rankB - rankA;
      return String(a.question.text).localeCompare(String(b.question.text));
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

router.post('/starter/import', async (req, res, next) => {
  try {
    const existing = await Question.find(
      { userId: req.user._id, source: 'starter', starterId: { $ne: null } },
      { starterId: 1 }
    ).lean();
    const existingIds = new Set(existing.map((q) => q.starterId));

    const toInsert = STARTER_QUESTIONS.filter((q) => !existingIds.has(q.starterId));
    if (toInsert.length === 0) {
      return res.status(200).json({ imported: 0, skipped: STARTER_QUESTIONS.length });
    }

    const currentTotal = await Question.countDocuments({ userId: req.user._id });
    if (currentTotal + toInsert.length > MAX_QUESTIONS_PER_USER) {
      throw new AppError(
        400,
        'LIMIT_EXCEEDED',
        `Importing ${toInsert.length} starter questions would exceed the limit of ${MAX_QUESTIONS_PER_USER}`
      );
    }

    const today = todayUtcDateString();
    const docs = toInsert.map((item) => ({
      userId: req.user._id,
      text: item.text,
      category: item.category,
      difficulty: item.difficulty,
      tags: item.tags || [],
      answer: '',
      starred: false,
      source: 'starter',
      starterId: item.starterId,
      review: {
        step: 0,
        nextReviewOn: today,
        lapses: 0,
      },
      practiceHistory: [],
    }));

    await Question.insertMany(docs);
    return res.status(201).json({
      imported: docs.length,
      skipped: STARTER_QUESTIONS.length - docs.length,
    });
  } catch (err) {
    return next(err);
  }
});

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

router.post(
  '/:id/review',
  validate({ params: idParamSchema, body: reviewQuestionSchema }),
  async (req, res, next) => {
    try {
      const question = await Question.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!question) {
        throw new AppError(404, 'NOT_FOUND', 'Question not found');
      }

      const onDate = req.body.on || todayUtcDateString();
      const { nextReview, historyEntry, intervalDays } = applyReviewGrade(
        question.review,
        req.body.grade,
        onDate
      );

      question.review = nextReview;
      question.lastPracticedOn = onDate;
      question.practiceHistory.push(historyEntry);
      if (question.practiceHistory.length > 100) {
        question.practiceHistory = question.practiceHistory.slice(-100);
      }

      await question.save();
      res.status(200).json({ question: question.toJSON(), intervalDays });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
