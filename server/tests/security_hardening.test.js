const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');

describe('Phase 5: Security hardening (tokenVersion, write rate limit, request ID)', () => {
  before(async () => {
    await setupDatabase(app);
  });

  after(async () => {
    await teardownDatabase();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it('POST /api/auth/change-password validates current/new password and revokes older tokens', async () => {
    const { agent: session1 } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-sec@example.com',
      password: 'Password123',
    });

    // Simulate a second browser session for the same user
    const session2 = request.agent(app);
    const login2 = await session2
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'alice-sec@example.com', password: 'Password123' });
    assert.equal(login2.status, 200);

    // Wrong current password
    const wrongCurrent = await session1
      .post('/api/auth/change-password')
      .set('X-Requested-With', 'launchpad')
      .send({ currentPassword: 'WrongPassword1', newPassword: 'NewPassword123' });
    assert.equal(wrongCurrent.status, 401);

    // Weak new password
    const weakNew = await session1
      .post('/api/auth/change-password')
      .set('X-Requested-With', 'launchpad')
      .send({ currentPassword: 'Password123', newPassword: 'short' });
    assert.equal(weakNew.status, 400);

    // Valid password change on session1
    const okRes = await session1
      .post('/api/auth/change-password')
      .set('X-Requested-With', 'launchpad')
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword123' });
    assert.equal(okRes.status, 200);

    // session1 gets a fresh cookie and remains authenticated
    const me1 = await session1.get('/api/auth/me');
    assert.equal(me1.status, 200);

    // session2's older token is now rejected
    const me2 = await session2.get('/api/auth/me');
    assert.equal(me2.status, 401);
    assert.equal(me2.body.error.code, 'UNAUTHENTICATED');

    // Old password no longer works, new password works
    const oldLogin = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'alice-sec@example.com', password: 'Password123' });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'alice-sec@example.com', password: 'NewPassword123' });
    assert.equal(newLogin.status, 200);
  });

  it('POST /api/auth/logout-all revokes all active sessions', async () => {
    const { agent: session1 } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-logoutall@example.com',
      password: 'Password123',
    });

    const session2 = request.agent(app);
    await session2
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'alice-logoutall@example.com', password: 'Password123' });

    const logoutAllRes = await session1
      .post('/api/auth/logout-all')
      .set('X-Requested-With', 'launchpad');
    assert.equal(logoutAllRes.status, 200);

    const me1 = await session1.get('/api/auth/me');
    assert.equal(me1.status, 401);

    const me2 = await session2.get('/api/auth/me');
    assert.equal(me2.status, 401);
  });

  it('attaches X-Request-Id and enforces 120/min per-user write rate limit', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Rate User',
      email: 'rate-user@example.com',
      password: 'Password123',
    });

    const healthRes = await request(app).get('/health');
    assert.equal(healthRes.status, 200);
    assert.ok(healthRes.headers['x-request-id']);

    // Send 120 write requests (hitting validation 400 after requireAuth+rateLimit)
    for (let i = 0; i < 120; i += 1) {
      const r = await agent
        .post('/api/applications')
        .set('X-Requested-With', 'launchpad')
        .send({});
      assert.equal(r.status, 400);
    }

    // 121st write in the same minute must be rate limited
    const limited = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({});
    assert.equal(limited.status, 429);
    assert.equal(limited.body.error.code, 'RATE_LIMITED');

    // GET requests are not blocked by the write limiter
    const getRes = await agent.get('/api/applications');
    assert.equal(getRes.status, 200);
  });
});
