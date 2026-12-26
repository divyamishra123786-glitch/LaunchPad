const AppError = require('./AppError');

const MAX_APPLICATIONS_PER_USER = 2000;
const MAX_CONTACTS_PER_APPLICATION = 20;
const MAX_PROBLEMS_PER_USER = 5000;
const MAX_RESUMES_PER_USER = 30;
const MAX_ROUNDS_PER_APPLICATION = 10;
const MAX_QUESTIONS_PER_USER = 1000;
const MAX_STORIES_PER_USER = 50;

async function assertApplicationLimit(ApplicationModel, userId) {
  const count = await ApplicationModel.countDocuments({ userId });
  if (count >= MAX_APPLICATIONS_PER_USER) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_APPLICATIONS_PER_USER} applications per user reached`
    );
  }
}

function assertContactLimit(application) {
  if (
    Array.isArray(application.contacts) &&
    application.contacts.length >= MAX_CONTACTS_PER_APPLICATION
  ) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_CONTACTS_PER_APPLICATION} contacts per application reached`
    );
  }
}

async function assertProblemLimit(ProblemModel, userId) {
  const count = await ProblemModel.countDocuments({ userId });
  if (count >= MAX_PROBLEMS_PER_USER) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_PROBLEMS_PER_USER} problems per user reached`
    );
  }
}

async function assertResumeLimit(ResumeModel, userId) {
  const count = await ResumeModel.countDocuments({ userId });
  if (count >= MAX_RESUMES_PER_USER) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_RESUMES_PER_USER} resumes per user reached`
    );
  }
}

function assertRoundLimit(application) {
  if (
    Array.isArray(application.rounds) &&
    application.rounds.length >= MAX_ROUNDS_PER_APPLICATION
  ) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_ROUNDS_PER_APPLICATION} rounds per application reached`
    );
  }
}

async function assertQuestionLimit(QuestionModel, userId) {
  const count = await QuestionModel.countDocuments({ userId });
  if (count >= MAX_QUESTIONS_PER_USER) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_QUESTIONS_PER_USER} questions per user reached`
    );
  }
}

async function assertStoryLimit(StoryModel, userId) {
  const count = await StoryModel.countDocuments({ userId });
  if (count >= MAX_STORIES_PER_USER) {
    throw new AppError(
      400,
      'LIMIT_EXCEEDED',
      `Maximum limit of ${MAX_STORIES_PER_USER} stories per user reached`
    );
  }
}

module.exports = {
  MAX_APPLICATIONS_PER_USER,
  MAX_CONTACTS_PER_APPLICATION,
  MAX_PROBLEMS_PER_USER,
  MAX_RESUMES_PER_USER,
  MAX_ROUNDS_PER_APPLICATION,
  MAX_QUESTIONS_PER_USER,
  MAX_STORIES_PER_USER,
  assertApplicationLimit,
  assertContactLimit,
  assertProblemLimit,
  assertResumeLimit,
  assertRoundLimit,
  assertQuestionLimit,
  assertStoryLimit,
};
