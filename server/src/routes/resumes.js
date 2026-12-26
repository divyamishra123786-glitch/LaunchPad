const express = require('express');
const { Resume, normalizeResumeName } = require('../models/Resume');
const { Application } = require('../models/Application');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { assertResumeLimit } = require('../utils/limits');
const { computeLineDiff } = require('../utils/diff');
const { idParamSchema } = require('../schemas/common');
const {
  createResumeSchema,
  updateResumeSchema,
  compareResumesQuerySchema,
} = require('../schemas/resume');

const router = express.Router();

router.use(requireAuth);

async function buildUniqueCopyName(userId, originalName) {
  const existingDocs = await Resume.find({ userId }, { normalizedName: 1 }).lean();
  const used = new Set(existingDocs.map((d) => d.normalizedName));

  for (let n = 1; n <= 50; n += 1) {
    const suffix = n === 1 ? ' (Copy)' : ` (Copy ${n})`;
    const maxBase = Math.max(1, 60 - suffix.length);
    const candidate = `${originalName.slice(0, maxBase).trim()}${suffix}`;
    if (!used.has(normalizeResumeName(candidate))) {
      return candidate;
    }
  }
  return `Resume ${Date.now()}`.slice(0, 60);
}

router.get('/', async (req, res, next) => {
  try {
    const resumes = await Resume.find({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });
    res.status(200).json({ items: resumes.map((doc) => doc.toJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.get('/compare', validate({ query: compareResumesQuerySchema }), async (req, res, next) => {
  try {
    const [resumeA, resumeB] = await Promise.all([
      Resume.findOne({ _id: req.query.a, userId: req.user._id }),
      Resume.findOne({ _id: req.query.b, userId: req.user._id }),
    ]);

    if (!resumeA || !resumeB) {
      throw new AppError(404, 'NOT_FOUND', 'One or both resumes not found');
    }

    const diff = computeLineDiff(resumeA.content || '', resumeB.content || '');
    res.status(200).json({
      left: { _id: String(resumeA._id), name: resumeA.name },
      right: { _id: String(resumeB._id), name: resumeB.name },
      ...diff,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', validate({ body: createResumeSchema }), async (req, res, next) => {
  try {
    await assertResumeLimit(Resume, req.user._id);

    const normName = normalizeResumeName(req.body.name);
    const existing = await Resume.findOne({
      userId: req.user._id,
      normalizedName: normName,
    }).lean();

    if (existing) {
      throw new AppError(409, 'DUPLICATE_RESUME', 'A resume with this name already exists');
    }

    const existingCount = await Resume.countDocuments({ userId: req.user._id });
    const shouldBeDefault = req.body.isDefault === true || existingCount === 0;

    if (shouldBeDefault) {
      await Resume.updateMany({ userId: req.user._id }, { $set: { isDefault: false } });
    }

    const resume = await Resume.create({
      ...req.body,
      userId: req.user._id,
      normalizedName: normName,
      isDefault: shouldBeDefault,
    });

    res.status(201).json({ resume: resume.toJSON() });
  } catch (err) {
    if (err && err.code === 11000) {
      return next(new AppError(409, 'DUPLICATE_RESUME', 'A resume with this name already exists'));
    }
    return next(err);
  }
});

function pct(num, denom) {
  if (!denom || denom <= 0) return 0;
  return Number(((num / denom) * 100).toFixed(1));
}

router.get('/performance', async (req, res, next) => {
  try {
    const [resumes, applications] = await Promise.all([
      Resume.find({ userId: req.user._id }).sort({ isDefault: -1, updatedAt: -1 }).lean(),
      Application.find(
        { userId: req.user._id, resumeId: { $ne: null } },
        { resumeId: 1, stageHistory: 1 }
      ).lean(),
    ]);

    const buckets = new Map();
    for (const r of resumes) {
      buckets.set(String(r._id), {
        resumeId: String(r._id),
        name: r.name,
        targetRole: r.targetRole || '',
        isDefault: Boolean(r.isDefault),
        applications: 0,
        reached: { oa: 0, interview: 0, offer: 0 },
      });
    }

    for (const app of applications) {
      const key = app.resumeId ? String(app.resumeId) : null;
      if (!key || !buckets.has(key)) continue;
      const bucket = buckets.get(key);
      bucket.applications += 1;

      const stages = new Set((app.stageHistory || []).map((h) => h.status));
      if (stages.has('oa')) bucket.reached.oa += 1;
      if (stages.has('interview')) bucket.reached.interview += 1;
      if (stages.has('offer')) bucket.reached.offer += 1;
    }

    const items = [...buckets.values()].map((b) => {
      if (b.applications >= 5) {
        return {
          ...b,
          rates: {
            oaRate: pct(b.reached.oa, b.applications),
            interviewRate: pct(b.reached.interview, b.applications),
            offerRate: pct(b.reached.offer, b.applications),
          },
          note: null,
        };
      }
      return {
        ...b,
        rates: null,
        note: 'Not enough data yet (minimum 5 applications required)',
      };
    });

    res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const resume = await Resume.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!resume) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    res.status(200).json({ resume: resume.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateResumeSchema }),
  async (req, res, next) => {
    try {
      const current = await Resume.findOne({
        _id: req.params.id,
        userId: req.user._id,
      });

      if (!current) {
        throw new AppError(404, 'NOT_FOUND', 'Resume not found');
      }

      if (typeof req.body.name === 'string') {
        const normName = normalizeResumeName(req.body.name);
        const conflict = await Resume.findOne({
          userId: req.user._id,
          normalizedName: normName,
          _id: { $ne: current._id },
        }).lean();

        if (conflict) {
          throw new AppError(409, 'DUPLICATE_RESUME', 'A resume with this name already exists');
        }
        current.name = req.body.name;
        current.normalizedName = normName;
      }

      if (req.body.targetRole !== undefined) {
        current.targetRole = req.body.targetRole === null ? '' : req.body.targetRole;
      }
      if (req.body.content !== undefined) {
        current.content = req.body.content;
      }
      if (req.body.notes !== undefined) {
        current.notes = req.body.notes === null ? '' : req.body.notes;
      }
      if (req.body.tags !== undefined) {
        current.tags = req.body.tags;
      }

      if (req.body.isDefault === true) {
        await Resume.updateMany(
          { userId: req.user._id, _id: { $ne: current._id } },
          { $set: { isDefault: false } }
        );
        current.isDefault = true;
      } else if (req.body.isDefault === false) {
        current.isDefault = false;
      }

      await current.save();
      res.status(200).json({ resume: current.toJSON() });
    } catch (err) {
      if (err && err.code === 11000) {
        return next(new AppError(409, 'DUPLICATE_RESUME', 'A resume with this name already exists'));
      }
      return next(err);
    }
  }
);

router.post('/:id/duplicate', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    await assertResumeLimit(Resume, req.user._id);

    const source = await Resume.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!source) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    const copyName = await buildUniqueCopyName(req.user._id, source.name);
    const duplicate = await Resume.create({
      userId: req.user._id,
      name: copyName,
      normalizedName: normalizeResumeName(copyName),
      targetRole: source.targetRole,
      content: source.content,
      notes: source.notes,
      tags: [...(source.tags || [])],
      isDefault: false,
    });

    res.status(201).json({ resume: duplicate.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const resume = await Resume.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!resume) {
      throw new AppError(404, 'NOT_FOUND', 'Resume not found');
    }

    // Null out references on applications without deleting the applications
    await Application.updateMany(
      { userId: req.user._id, resumeId: resume._id },
      { $set: { resumeId: null } }
    );

    res.status(200).json({ message: 'Resume deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
