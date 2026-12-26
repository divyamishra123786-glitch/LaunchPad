const express = require('express');
const { z } = require('zod');
const { Application } = require('../models/Application');
const { Problem } = require('../models/Problem');
const { Question } = require('../models/Question');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { dateStringSchema } = require('../schemas/dsa');
const { diffDays } = require('../utils/dateStrings');

const router = express.Router();
const MAX_CALENDAR_DAYS = 62;

router.use(requireAuth);

const calendarQuerySchema = z
  .object({
    from: dateStringSchema,
    to: dateStringSchema,
  })
  .strict();

function toUtcDateKey(dateVal) {
  return new Date(dateVal).toISOString().slice(0, 10);
}

router.get('/', validate({ query: calendarQuerySchema }), async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const spanDays = diffDays(to, from);

    if (spanDays < 0) {
      throw new AppError(400, 'VALIDATION_ERROR', '`to` date must be on or after `from` date');
    }
    if (spanDays + 1 > MAX_CALENDAR_DAYS) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Calendar range cannot exceed ${MAX_CALENDAR_DAYS} days`
      );
    }

    const fromStart = new Date(`${from}T00:00:00.000Z`);
    const toEnd = new Date(`${to}T23:59:59.999Z`);

    const [apps, dueProblems, dueQuestions] = await Promise.all([
      Application.find({
        userId: req.user._id,
        $or: [
          { deadline: { $gte: fromStart, $lte: toEnd } },
          { nextFollowUpAt: { $gte: fromStart, $lte: toEnd } },
          { 'rounds.scheduledAt': { $gte: fromStart, $lte: toEnd } },
        ],
      }).lean(),
      Problem.find(
        {
          userId: req.user._id,
          'review.nextReviewOn': { $gte: from, $lte: to },
        },
        { 'review.nextReviewOn': 1 }
      ).lean(),
      Question.find(
        {
          userId: req.user._id,
          'review.nextReviewOn': { $gte: from, $lte: to },
        },
        { 'review.nextReviewOn': 1 }
      ).lean(),
    ]);

    const items = [];

    for (const app of apps) {
      if (app.deadline) {
        const dKey = toUtcDateKey(app.deadline);
        if (dKey >= from && dKey <= to) {
          items.push({
            id: `deadline-${app._id}`,
            type: 'deadline',
            date: dKey,
            allDay: true,
            title: `${app.company} — ${app.role} (Deadline)`,
            applicationId: String(app._id),
            company: app.company,
            role: app.role,
          });
        }
      }

      if (app.nextFollowUpAt) {
        const fKey = toUtcDateKey(app.nextFollowUpAt);
        if (fKey >= from && fKey <= to) {
          items.push({
            id: `followup-${app._id}`,
            type: 'follow-up',
            date: fKey,
            allDay: true,
            title: `${app.company} — ${app.role} (Follow-up)`,
            applicationId: String(app._id),
            company: app.company,
            role: app.role,
          });
        }
      }

      if (Array.isArray(app.rounds)) {
        for (const round of app.rounds) {
          if (!round.scheduledAt) continue;
          const rKey = toUtcDateKey(round.scheduledAt);
          if (rKey >= from && rKey <= to) {
            items.push({
              id: `round-${round._id}`,
              type: 'round',
              date: rKey,
              allDay: false,
              scheduledAt: new Date(round.scheduledAt).toISOString(),
              title: `${app.company}: ${round.name} (${round.kind})`,
              applicationId: String(app._id),
              company: app.company,
              role: app.role,
              roundName: round.name,
              kind: round.kind,
              mode: round.mode,
              outcome: round.outcome,
            });
          }
        }
      }
    }

    const reviewCountsByDate = {};
    for (const p of dueProblems) {
      const d = p.review?.nextReviewOn;
      if (!d) continue;
      if (!reviewCountsByDate[d]) reviewCountsByDate[d] = { dsa: 0, questions: 0 };
      reviewCountsByDate[d].dsa += 1;
    }
    for (const q of dueQuestions) {
      const d = q.review?.nextReviewOn;
      if (!d) continue;
      if (!reviewCountsByDate[d]) reviewCountsByDate[d] = { dsa: 0, questions: 0 };
      reviewCountsByDate[d].questions += 1;
    }

    items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

    res.status(200).json({
      from,
      to,
      items,
      reviewCountsByDate,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
