const AppError = require('./AppError');

const MAX_APPLICATIONS_PER_USER = 2000;
const MAX_CONTACTS_PER_APPLICATION = 20;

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

module.exports = {
  MAX_APPLICATIONS_PER_USER,
  MAX_CONTACTS_PER_APPLICATION,
  assertApplicationLimit,
  assertContactLimit,
};
