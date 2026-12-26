const express = require('express');
const { Story } = require('../models/Story');
const { Question } = require('../models/Question');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { assertStoryLimit } = require('../utils/limits');
const { idParamSchema } = require('../schemas/common');
const { createStorySchema, updateStorySchema } = require('../schemas/prep');

const router = express.Router();

router.use(requireAuth);

async function assertQuestionsOwned(userId, questionIds) {
  if (!Array.isArray(questionIds) || questionIds.length === 0) return;
  const count = await Question.countDocuments({
    _id: { $in: questionIds },
    userId,
  });
  if (count !== questionIds.length) {
    throw new AppError(404, 'NOT_FOUND', 'One or more linked questions were not found');
  }
}

router.get('/', async (req, res, next) => {
  try {
    const stories = await Story.find({ userId: req.user._id }).sort({ updatedAt: -1 });
    res.status(200).json({ items: stories.map((doc) => doc.toJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', validate({ body: createStorySchema }), async (req, res, next) => {
  try {
    await assertStoryLimit(Story, req.user._id);
    if (req.body.linkedQuestionIds) {
      await assertQuestionsOwned(req.user._id, req.body.linkedQuestionIds);
    }

    const story = await Story.create({
      ...req.body,
      userId: req.user._id,
    });
    res.status(201).json({ story: story.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const story = await Story.findOne({ _id: req.params.id, userId: req.user._id });
    if (!story) {
      throw new AppError(404, 'NOT_FOUND', 'Story not found');
    }
    res.status(200).json({ story: story.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateStorySchema }),
  async (req, res, next) => {
    try {
      if (req.body.linkedQuestionIds) {
        await assertQuestionsOwned(req.user._id, req.body.linkedQuestionIds);
      }

      const story = await Story.findOne({ _id: req.params.id, userId: req.user._id });
      if (!story) {
        throw new AppError(404, 'NOT_FOUND', 'Story not found');
      }

      for (const [key, value] of Object.entries(req.body)) {
        if (value === null) {
          story[key] = '';
        } else {
          story[key] = value;
        }
      }

      await story.save();
      res.status(200).json({ story: story.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const story = await Story.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!story) {
      throw new AppError(404, 'NOT_FOUND', 'Story not found');
    }
    res.status(200).json({ message: 'Story deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
