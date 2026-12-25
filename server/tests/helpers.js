process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'launchpad-test-secret-key-at-least-32-chars';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');

let mongoServer;
let ipCounter = 1;

function nextTestIp() {
  ipCounter += 1;
  return `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
}

async function setupDatabase(app) {
  if (app) {
    app.set('trust proxy', 1);
  }
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
}

async function clearDatabase() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function teardownDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
}

async function createAuthenticatedAgent(app, userData) {
  app.set('trust proxy', 1);
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/signup')
    .set('X-Forwarded-For', nextTestIp())
    .set('X-Requested-With', 'launchpad')
    .send(userData);
  if (res.status !== 201) {
    throw new Error(`Failed to signup test user: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { agent, user: res.body.user };
}

module.exports = {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
  nextTestIp,
};
