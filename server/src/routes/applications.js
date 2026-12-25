const express = require('express');
const { Application } = require('../models/Application');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { escapeRegex } = require('../utils/regex');
const { idParamSchema } = require('../schemas/common');
const {
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
  statusChangeSchema,
} = require('../schemas/application');

const router = express.Router();

// All application routes require an authenticated user
router.use(requireAuth);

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
      const updateOps = { $set: {}, $unset: {} };
      for (const [key, value] of Object.entries(req.body)) {
        if (value === null) {
          updateOps.$unset[key] = 1;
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

module.exports = router;
