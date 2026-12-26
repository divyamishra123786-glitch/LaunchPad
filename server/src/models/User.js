const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const BCRYPT_COST = 12;
// Pre-computed cost-12 bcrypt hash used for constant-time dummy comparisons
const DUMMY_PASSWORD_HASH =
  '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    goals: {
      weeklyApplications: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      weeklyProblems: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        ret.goals = {
          weeklyApplications: ret.goals?.weeklyApplications ?? 0,
          weeklyProblems: ret.goals?.weeklyProblems ?? 0,
        };
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        ret.goals = {
          weeklyApplications: ret.goals?.weeklyApplications ?? 0,
          weeklyProblems: ret.goals?.weeklyProblems ?? 0,
        };
        return ret;
      },
    },
  }
);

userSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_COST);
};

userSchema.statics.dummyCompare = async function dummyCompare(candidatePassword) {
  return bcrypt.compare(candidatePassword, DUMMY_PASSWORD_HASH);
};

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

const User = mongoose.model('User', userSchema);

module.exports = User;
