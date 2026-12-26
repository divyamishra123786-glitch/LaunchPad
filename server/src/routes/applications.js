const express = require('express');
const { Application } = require('../models/Application');
const { Resume } = require('../models/Resume');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { escapeRegex } = require('../utils/regex');
const { computeApplicationStats } = require('../utils/stats');
const {
  assertApplicationLimit,
  assertContactLimit,
  assertRoundLimit,
  MAX_APPLICATIONS_PER_USER,
} = require('../utils/limits');
const { idParamSchema, contactParamSchema, roundParamSchema } = require('../schemas/common');
const {
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
  statusChangeSchema,
  contactCreateSchema,
  upcomingQuerySchema,
  matchReportCreateSchema,
  createRoundSchema,
  updateRoundSchema,
} = require('../schemas/application');

const router = express.Router();

// All application routes require an authenticated user
router.use(requireAuth);

async function assertResumeOwned(userId, resumeId) {
  if (!resumeId) return;
  const resume = await Resume.findOne({ _id: resumeId, userId }).lean();
  if (!resume) {
    throw new AppError(404, 'NOT_FOUND', 'Resume not found');
  }
}

const SORT_FIELD_MAP = {
  deadline: 'deadline',
  updated: 'updatedAt',
  created: 'createdAt',
  company: 'company',
};

router.get('/', validate({ query: listApplicationsQuerySchema }), async (req, res, next) => {
  try {
    const {
      q,
      status,
      priority,
      tag,
      jobType,
      deadlineBefore,
      deadlineAfter,
      sort,
      order,
      page,
      limit,
    } = req.query;

    const filter = { userId: req.user._id };

    if (q) {
      const safeRegex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { company: safeRegex },
        { role: safeRegex },
        { notes: safeRegex },
      ];
    }

    if (status) {
      filter.status = { $in: status };
    }
    if (priority) {
      filter.priority = priority;
    }
    if (tag) {
      filter.tags = tag;
    }
    if (jobType) {
      filter.jobType = jobType;
    }
    if (deadlineBefore || deadlineAfter) {
      filter.deadline = {};
      if (deadlineBefore) filter.deadline.$lte = deadlineBefore;
      if (deadlineAfter) filter.deadline.$gte = deadlineAfter;
    }

    const sortField = SORT_FIELD_MAP[sort] || 'updatedAt';
    const sortDir = order === 'asc' ? 1 : -1;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Application.find(filter)
        .sort({ [sortField]: sortDir, _id: sortDir })
        .skip(skip)
        .limit(limit),
      Application.countDocuments(filter),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    res.status(200).json({
      items: items.map((doc) => doc.toJSON()),
      page,
      limit,
      total,
      totalPages,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', validate({ body: createApplicationSchema }), async (req, res, next) => {
  try {
    await assertApplicationLimit(Application, req.user._id);
    if (req.body.resumeId) {
      await assertResumeOwned(req.user._id, req.body.resumeId);
    }

    const now = new Date();
    const initialStatus = req.body.status || 'wishlist';

    const payload = {
      ...req.body,
      userId: req.user._id,
      status: initialStatus,
      stageHistory: [{ status: initialStatus, at: now }],
    };

    if (initialStatus === 'applied' && !payload.appliedAt) {
      payload.appliedAt = now;
    }

    const application = await Application.create(payload);
    res.status(201).json({ application: application.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/bulk', async (req, res, next) => {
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

    const existingCount = await Application.countDocuments({ userId: req.user._id });
    let remainingCapacity = Math.max(0, MAX_APPLICATIONS_PER_USER - existingCount);

    const now = new Date();
    const toInsert = [];
    const acceptedIndices = [];
    const rejected = [];

    for (let i = 0; i < rows.length; i += 1) {
      const parsed = createApplicationSchema.safeParse(rows[i]);
      if (!parsed.success) {
        const issue = parsed.error.issues && parsed.error.issues[0];
        const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
        rejected.push({
          index: i,
          reason: `${path}${issue?.message || 'Invalid application row'}`,
        });
        continue;
      }

      if (remainingCapacity <= 0) {
        rejected.push({
          index: i,
          reason: `Maximum limit of ${MAX_APPLICATIONS_PER_USER} applications per user reached`,
        });
        continue;
      }

      const data = parsed.data;
      if (data.resumeId) {
        const owned = await Resume.findOne({ _id: data.resumeId, userId: req.user._id }).lean();
        if (!owned) {
          rejected.push({ index: i, reason: 'Referenced resume not found' });
          continue;
        }
      }

      const initialStatus = data.status || 'wishlist';
      const doc = {
        ...data,
        userId: req.user._id,
        status: initialStatus,
        stageHistory: [{ status: initialStatus, at: now }],
      };
      if (initialStatus === 'applied' && !doc.appliedAt) {
        doc.appliedAt = now;
      }

      toInsert.push(doc);
      acceptedIndices.push(i);
      remainingCapacity -= 1;
    }

    const createdDocs = toInsert.length > 0 ? await Application.insertMany(toInsert) : [];
    const accepted = createdDocs.map((doc, idx) => ({
      index: acceptedIndices[idx],
      application: doc.toJSON(),
    }));

    res.status(201).json({
      acceptedCount: accepted.length,
      rejectedCount: rejected.length,
      accepted,
      rejected,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/upcoming', validate({ query: upcomingQuerySchema }), async (req, res, next) => {
  try {
    const { days } = req.query;
    const msPerDay = 24 * 60 * 60 * 1000;
    const now = new Date();
    const nowMs = now.getTime();
    const horizon = new Date(nowMs + days * msPerDay);

    const apps = await Application.find({
      userId: req.user._id,
      $or: [
        { deadline: { $gte: now, $lte: horizon } },
        { nextFollowUpAt: { $lte: horizon } },
        { 'rounds.scheduledAt': { $gte: now, $lte: horizon } },
      ],
    });

    const items = [];
    for (const appDoc of apps) {
      const appJson = appDoc.toJSON();

      if (appDoc.deadline) {
        const deadlineMs = appDoc.deadline.getTime();
        if (deadlineMs >= nowMs && deadlineMs <= horizon.getTime()) {
          const daysLeft = Math.ceil((deadlineMs - nowMs) / msPerDay);
          items.push({
            application: appJson,
            reason: 'deadline',
            dueAt: appDoc.deadline.toISOString(),
            daysLeft,
            overdue: false,
          });
        }
      }

      if (appDoc.nextFollowUpAt) {
        const followUpMs = appDoc.nextFollowUpAt.getTime();
        if (followUpMs <= horizon.getTime()) {
          const diff = followUpMs - nowMs;
          const overdue = diff < 0;
          const daysLeft = overdue
            ? Math.floor(diff / msPerDay)
            : Math.ceil(diff / msPerDay);
          items.push({
            application: appJson,
            reason: 'follow-up',
            dueAt: appDoc.nextFollowUpAt.toISOString(),
            daysLeft,
            overdue,
          });
        }
      }

      if (Array.isArray(appDoc.rounds)) {
        for (const round of appDoc.rounds) {
          if (!round.scheduledAt) continue;
          const roundMs = round.scheduledAt.getTime();
          if (roundMs >= nowMs && roundMs <= horizon.getTime()) {
            const daysLeft = Math.ceil((roundMs - nowMs) / msPerDay);
            items.push({
              application: appJson,
              reason: 'round',
              dueAt: round.scheduledAt.toISOString(),
              daysLeft,
              overdue: false,
              round: {
                _id: String(round._id),
                name: round.name,
                kind: round.kind,
                mode: round.mode,
                outcome: round.outcome,
              },
            });
          }
        }
      }
    }

    items.sort((a, b) => a.daysLeft - b.daysLeft);

    res.status(200).json({ days, items });
  } catch (err) {
    return next(err);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const applications = await Application.find({ userId: req.user._id }).lean();
    const stats = computeApplicationStats(applications);
    res.status(200).json(stats);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const application = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!application) {
      throw new AppError(404, 'NOT_FOUND', 'Application not found');
    }

    res.status(200).json({ application: application.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateApplicationSchema }),
  async (req, res, next) => {
    try {
      if (req.body.resumeId) {
        await assertResumeOwned(req.user._id, req.body.resumeId);
      }

      const updateOps = { $set: {}, $unset: {} };
      for (const [key, value] of Object.entries(req.body)) {
        if (value === null) {
          if (key === 'resumeId') {
            updateOps.$set.resumeId = null;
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

      const application = await Application.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        Object.keys(mongoUpdate).length > 0 ? mongoUpdate : { $set: {} },
        { new: true, runValidators: true }
      );

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      res.status(200).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const application = await Application.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!application) {
      throw new AppError(404, 'NOT_FOUND', 'Application not found');
    }

    res.status(200).json({ message: 'Application deleted' });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/:id/status',
  validate({ params: idParamSchema, body: statusChangeSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      const { status, note } = req.body;
      if (application.status === status) {
        throw new AppError(400, 'SAME_STATUS', `Application is already in status '${status}'`);
      }

      const now = new Date();
      application.status = status;
      const entry = { status, at: now };
      if (note) entry.note = note;
      application.stageHistory.push(entry);

      if (status === 'applied' && !application.appliedAt) {
        application.appliedAt = now;
      }

      await application.save();
      res.status(200).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/contacts',
  validate({ params: idParamSchema, body: contactCreateSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      assertContactLimit(application);

      application.contacts.push(req.body);
      await application.save();

      res.status(201).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/:id/contacts/:contactId',
  validate({ params: contactParamSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      const contact = application.contacts.id(req.params.contactId);
      if (!contact) {
        throw new AppError(404, 'NOT_FOUND', 'Contact not found');
      }

      contact.deleteOne();
      await application.save();

      res.status(200).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/match-reports',
  validate({ params: idParamSchema, body: matchReportCreateSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      if (req.body.resumeId) {
        await assertResumeOwned(req.user._id, req.body.resumeId);
      }

      application.matchReports.push({
        at: new Date(),
        resumeId: req.body.resumeId || null,
        score: Math.round(req.body.score),
        missingTop: req.body.missingTop || [],
      });

      if (application.matchReports.length > 5) {
        application.matchReports = application.matchReports.slice(-5);
      }

      await application.save();
      res.status(201).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/rounds',
  validate({ params: idParamSchema, body: createRoundSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      assertRoundLimit(application);
      application.rounds.push(req.body);
      await application.save();

      res.status(201).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/:id/rounds/:roundId',
  validate({ params: roundParamSchema, body: updateRoundSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      const round = application.rounds.id(req.params.roundId);
      if (!round) {
        throw new AppError(404, 'NOT_FOUND', 'Round not found');
      }

      for (const [key, value] of Object.entries(req.body)) {
        if (value === null) {
          round[key] = key === 'notes' ? '' : undefined;
        } else {
          round[key] = value;
        }
      }

      await application.save();
      res.status(200).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/:id/rounds/:roundId',
  validate({ params: roundParamSchema }),
  async (req, res, next) => {
    try {
      const application = await Application.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!application) {
        throw new AppError(404, 'NOT_FOUND', 'Application not found');
      }

      const round = application.rounds.id(req.params.roundId);
      if (!round) {
        throw new AppError(404, 'NOT_FOUND', 'Round not found');
      }

      round.deleteOne();
      await application.save();

      res.status(200).json({ application: application.toJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
