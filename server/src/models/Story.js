const mongoose = require('mongoose');

const COMPETENCIES = [
  'leadership',
  'teamwork',
  'conflict',
  'failure',
  'initiative',
  'deadline',
  'learning',
  'ownership',
  'communication',
];

const storySchema = new mongoose.Schema(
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
      maxlength: 80,
    },
    situation: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    task: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    action: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    result: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    competencies: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) =>
          Array.isArray(arr) && arr.every((c) => COMPETENCIES.includes(c)),
        message: 'Invalid competency value',
      },
    },
    project: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    linkedQuestionIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 10,
        message: 'At most 10 linked questions are allowed',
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

const Story = mongoose.model('Story', storySchema);

module.exports = {
  Story,
  COMPETENCIES,
};
