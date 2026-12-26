const mongoose = require('mongoose');
const { QUESTION_CATEGORIES } = require('./Question');

const mockRoundItemSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      default: null,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 400,
    },
    category: {
      type: String,
      enum: QUESTION_CATEGORIES,
      default: 'other',
    },
    selfGrade: {
      type: Number,
      required: true,
      min: 1,
      max: 4,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
  },
  { _id: true }
);

const mockRoundSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    durationSec: {
      type: Number,
      required: true,
      min: 60,
      max: 7200,
    },
    items: {
      type: [mockRoundItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 12,
        message: 'A mock round must contain between 1 and 12 items',
      },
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

mockRoundSchema.index({ userId: 1, startedAt: -1 });

const MockRound = mongoose.model('MockRound', mockRoundSchema);

module.exports = {
  MockRound,
};
