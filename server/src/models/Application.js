const mongoose = require('mongoose');

const JOB_TYPES = ['internship', 'full-time', 'part-time', 'contract'];
const WORK_MODES = ['onsite', 'remote', 'hybrid'];
const STATUSES = [
  'wishlist',
  'applied',
  'oa',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
];
const PRIORITIES = ['low', 'medium', 'high'];

const contactSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    role: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    linkedin: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    lastContactedAt: {
      type: Date,
    },
  },
  { _id: true }
);

const stageHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: STATUSES,
      required: true,
    },
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  { _id: true }
);

const ROUND_KINDS = ['oa', 'technical', 'hr', 'managerial', 'onsite', 'other'];
const ROUND_MODES = ['online', 'onsite'];
const ROUND_OUTCOMES = ['pending', 'passed', 'failed', 'unknown'];

const roundSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    kind: {
      type: String,
      enum: ROUND_KINDS,
      default: 'technical',
    },
    scheduledAt: {
      type: Date,
    },
    mode: {
      type: String,
      enum: ROUND_MODES,
      default: 'online',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    outcome: {
      type: String,
      enum: ROUND_OUTCOMES,
      default: 'pending',
    },
  },
  { _id: true }
);

const matchReportSchema = new mongoose.Schema(
  {
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    missingTop: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 10,
        message: 'At most 10 missing keywords are stored per report',
      },
    },
  },
  { _id: true }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    role: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    jobType: {
      type: String,
      enum: JOB_TYPES,
      default: 'full-time',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    workMode: {
      type: String,
      enum: WORK_MODES,
      default: 'onsite',
    },
    source: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    link: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'wishlist',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'medium',
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 10,
        message: 'At most 10 tags are allowed',
      },
    },
    deadline: {
      type: Date,
    },
    appliedAt: {
      type: Date,
    },
    nextFollowUpAt: {
      type: Date,
    },
    compensation: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    resumeVersion: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    jobDescription: {
      type: String,
      maxlength: 20000,
      default: '',
    },
    matchReports: {
      type: [matchReportSchema],
      default: [],
    },
    rounds: {
      type: [roundSchema],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    contacts: {
      type: [contactSchema],
      default: [],
    },
    stageHistory: {
      type: [stageHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

applicationSchema.index({ userId: 1, updatedAt: -1 });
applicationSchema.index({ userId: 1, status: 1 });
applicationSchema.index({ userId: 1, deadline: 1 });
applicationSchema.index({ userId: 1, nextFollowUpAt: 1 });

const Application = mongoose.model('Application', applicationSchema);

module.exports = {
  Application,
  JOB_TYPES,
  WORK_MODES,
  STATUSES,
  PRIORITIES,
  ROUND_KINDS,
  ROUND_MODES,
  ROUND_OUTCOMES,
};
