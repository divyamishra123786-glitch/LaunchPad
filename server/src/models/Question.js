const mongoose = require('mongoose');

const QUESTION_CATEGORIES = [
  'dsa',
  'oop',
  'dbms',
  'os',
  'networks',
  'system-design',
  'web',
  'behavioral',
  'project',
  'hr',
  'other',
];
const QUESTION_DIFFICULTIES = ['easy', 'medium', 'hard'];
const QUESTION_SOURCES = ['starter', 'custom'];
const GRADES = ['again', 'hard', 'good', 'easy'];

const practiceHistoryEntrySchema = new mongoose.Schema(
  {
    on: { type: String, required: true },
    grade: { type: String, enum: GRADES, required: true },
    stepBefore: { type: Number, required: true, min: 0 },
    stepAfter: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const questionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 400,
    },
    category: {
      type: String,
      enum: QUESTION_CATEGORIES,
      default: 'other',
    },
    difficulty: {
      type: String,
      enum: QUESTION_DIFFICULTIES,
      default: 'medium',
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 8,
        message: 'At most 8 tags are allowed',
      },
    },
    answer: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },
    starred: {
      type: Boolean,
      default: false,
    },
    source: {
      type: String,
      enum: QUESTION_SOURCES,
      default: 'custom',
    },
    starterId: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    review: {
      step: { type: Number, default: 0, min: 0 },
      nextReviewOn: { type: String, required: true },
      lapses: { type: Number, default: 0, min: 0 },
      lastReviewedOn: { type: String },
    },
    confidence: {
      type: Number,
      min: 1,
      max: 5,
    },
    lastPracticedOn: {
      type: String,
    },
    practiceHistory: {
      type: [practiceHistoryEntrySchema],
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

questionSchema.index({ userId: 1, 'review.nextReviewOn': 1 });
questionSchema.index({ userId: 1, category: 1 });
questionSchema.index({ userId: 1, starterId: 1 });

const Question = mongoose.model('Question', questionSchema);

module.exports = {
  Question,
  QUESTION_CATEGORIES,
  QUESTION_DIFFICULTIES,
  QUESTION_SOURCES,
  GRADES,
};
