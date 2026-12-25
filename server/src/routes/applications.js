const express = require('express');
const { Application } = require('../models/Application');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { idParamSchema } = require('../schemas/common');
const { createApplicationSchema } = require('../schemas/application');

const router = express.Router();

// All application routes require an authenticated user
router.use(requireAuth);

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

module.exports = router;
