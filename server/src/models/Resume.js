const mongoose = require('mongoose');

function normalizeResumeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    targetRole: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    content: {
      type: String,
      maxlength: 30000,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 8,
        message: 'At most 8 tags are allowed',
      },
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        delete ret.normalizedName;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.__v;
        delete ret.normalizedName;
        return ret;
      },
    },
  }
);

resumeSchema.pre('validate', function syncNormalizedName(next) {
  if (this.name) {
    this.normalizedName = normalizeResumeName(this.name);
  }
  next();
});

resumeSchema.index({ userId: 1, normalizedName: 1 }, { unique: true });

const Resume = mongoose.model('Resume', resumeSchema);

module.exports = {
  Resume,
  normalizeResumeName,
};
