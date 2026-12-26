const mongoose = require('mongoose');

const PLATFORMS = ['leetcode', 'gfg', 'codeforces', 'hackerrank', 'other'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const OUTCOMES = ['solved', 'solved-with-help', 'attempted'];
const GRADES = ['again', 'hard', 'good', 'easy'];

function normalizeTitle(title) {
  return String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

const reviewHistoryEntrySchema = new mongoose.Schema(
  {
    on: { type: String, required: true },
    grade: { type: String, enum: GRADES, required: true },
    stepBefore: { type: Number, required: true, min: 0 },
    stepAfter: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const problemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 140,
    },
    normalizedTitle: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    platform: {
      type: String,
      enum: PLATFORMS,
      default: 'leetcode',
    },
    url: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    difficulty: {
      type: String,
      enum: DIFFICULTIES,
      default: 'medium',
    },
    topics: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 8,
        message: 'At most 8 topics are allowed',
      },
    },
    solvedOn: {
      type: String,
      required: true,
    },
    timeSpentMin: {
      type: Number,
      default: 0,
      min: 0,
      max: 600,
    },
    attempts: {
      type: Number,
      default: 1,
      min: 1,
      max: 50,
    },
    outcome: {
      type: String,
      enum: OUTCOMES,
      default: 'solved',
    },
    approach: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    timeComplexity: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    spaceComplexity: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    review: {
      step: { type: Number, default: 0, min: 0 },
      nextReviewOn: { type: String, required: true },
      lapses: { type: Number, default: 0, min: 0 },
      lastReviewedOn: { type: String },
    },
    reviewHistory: {
      type: [reviewHistoryEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        delete ret.normalizedTitle;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.__v;
        delete ret.normalizedTitle;
        return ret;
      },
    },
  }
);

problemSchema.pre('validate', function syncNormalizedTitle(next) {
  if (this.title) {
    this.normalizedTitle = normalizeTitle(this.title);
  }
  next();
});

problemSchema.index({ userId: 1, platform: 1, normalizedTitle: 1 });
problemSchema.index({ userId: 1, 'review.nextReviewOn': 1 });
problemSchema.index({ userId: 1, solvedOn: -1 });

const Problem = mongoose.model('Problem', problemSchema);

module.exports = {
  Problem,
  PLATFORMS,
  DIFFICULTIES,
  OUTCOMES,
  GRADES,
  normalizeTitle,
};
