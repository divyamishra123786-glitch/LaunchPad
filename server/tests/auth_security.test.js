const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');
const { loadConfig } = require('../src/config');
const { getAuthCookieOptions } = require('../src/utils/cookies');
const User = require('../src/models/User');
const app = require('../src/app');

describe('Config, Auth, and Security', () => {
  before(async () => {
    await setupDatabase(app);
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  after(async () => {
    await teardownDatabase();
  });

  it('GET /health returns 200 ok with db connected', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.db, 'connected');
  });

  it('loadConfig refuses missing MONGODB_URI', () => {
    assert.throws(
      () => loadConfig({ JWT_SECRET: 'a'.repeat(32) }),
      /MONGODB_URI is required/
    );
  });

  it('loadConfig refuses missing or short JWT_SECRET', () => {
    assert.throws(
      () => loadConfig({ MONGODB_URI: 'mongodb://localhost/test', JWT_SECRET: 'short' }),
      /JWT_SECRET must be at least 32 characters/
    );
  });

  it('signup creates user, sets httpOnly SameSite=Lax cookie, and omits passwordHash', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({
        name: 'Alice Student',
        email: 'Alice@Example.com',
        password: 'Password123',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'alice@example.com');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.equal(res.body.user.password, undefined);

    const cookies = res.headers['set-cookie'];
    assert.ok(Array.isArray(cookies) && cookies.length > 0);
    const cookieStr = cookies[0];
    assert.match(cookieStr, /launchpad_token=/);
    assert.match(cookieStr, /HttpOnly/i);
    assert.match(cookieStr, /SameSite=Lax/i);
  });

  it('signup rejects weak passwords (too short, no number, no letter)', async () => {
    const cases = ['Short1a', 'onlyletterslong', '12345678901'];
    for (const password of cases) {
      const res = await request(app)
        .post('/api/auth/signup')
        .set('X-Requested-With', 'launchpad')
        .send({ name: 'Bob', email: 'bob@example.com', password });
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    }
  });

  it('signup rejects duplicate email with 409', async () => {
    await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Alice', email: 'dup@example.com', password: 'Password123' });

    const res = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Alice 2', email: 'DUP@example.com', password: 'Password123' });

    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'EMAIL_IN_USE');
  });

  it('login succeeds with valid credentials and sets auth cookie', async () => {
    await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Alice', email: 'login@example.com', password: 'Password123' });

    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'login@example.com', password: 'Password123' });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'login@example.com');
    assert.ok(res.headers['set-cookie']);
  });

  it('login returns generic error for wrong password and non-existent user', async () => {
    await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Alice', email: 'real@example.com', password: 'Password123' });

    const wrongPass = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'real@example.com', password: 'WrongPassword1' });

    const missingUser = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'nobody@example.com', password: 'WrongPassword1' });

    assert.equal(wrongPass.status, 401);
    assert.equal(missingUser.status, 401);
    assert.equal(wrongPass.body.error.message, 'Invalid email or password');
    assert.equal(missingUser.body.error.message, 'Invalid email or password');
  });

  it('GET /api/auth/me requires authentication and rejects deleted user with valid cookie', async () => {
    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const { agent, user } = await createAuthenticatedAgent(app, {
      name: 'Temp',
      email: 'temp@example.com',
      password: 'Password123',
    });

    const okRes = await agent.get('/api/auth/me');
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.user.email, 'temp@example.com');

    await User.deleteOne({ _id: user._id });

    const afterDelete = await agent.get('/api/auth/me');
    assert.equal(afterDelete.status, 401);
    assert.equal(afterDelete.body.error.code, 'UNAUTHENTICATED');
  });

  it('POST /api/auth/logout clears cookie', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'Password123',
    });

    const res = await agent
      .post('/api/auth/logout')
      .set('X-Requested-With', 'launchpad');
    assert.equal(res.status, 200);

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 401);
  });

  it('CSRF protection rejects state-changing requests without X-Requested-With: launchpad', async () => {
    const res1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.com', password: 'Password123' });
    assert.equal(res1.status, 403);
    assert.equal(res1.body.error.code, 'CSRF_ERROR');

    const res2 = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'other')
      .send({ email: 'a@b.com', password: 'Password123' });
    assert.equal(res2.status, 403);
  });

  it('CSRF protection rejects requests with a body and non-JSON Content-Type', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .set('Content-Type', 'text/plain')
      .send('{"email":"a@b.com","password":"Password123"}');
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'CSRF_ERROR');
  });

  it('rejects NoSQL injection operators where strings are expected', async () => {
    const loginInj = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: { $gt: '' }, password: 'Password123' });
    assert.equal(loginInj.status, 400);
    assert.equal(loginInj.body.error.code, 'VALIDATION_ERROR');

    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Safe User',
      email: 'safe@example.com',
      password: 'Password123',
    });

    const queryInj = await agent.get('/api/applications?priority[$ne]=high');
    assert.equal(queryInj.status, 400);
    assert.equal(queryInj.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects payloads larger than 10kb with 413', async () => {
    const hugeNote = 'a'.repeat(15 * 1024);
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'a@b.com', password: hugeNote });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('rejects malformed JSON with 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .set('Content-Type', 'application/json')
      .send('{"email": "bad');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_JSON');
  });

  it('rate limits login after 10 attempts per 15 minutes', async () => {
    const testIp = '10.99.99.99';
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', testIp)
        .set('X-Requested-With', 'launchpad')
        .send({ email: 'ratelimit@example.com', password: 'WrongPassword1' });
      assert.equal(res.status, 401);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', testIp)
      .set('X-Requested-With', 'launchpad')
      .send({ email: 'ratelimit@example.com', password: 'WrongPassword1' });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'RATE_LIMITED');
  });

  it('signup rejects unknown fields and invalid email format', async () => {
    const extraField = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({
        name: 'Alice',
        email: 'extra@example.com',
        password: 'Password123',
        role: 'admin',
      });
    assert.equal(extraField.status, 400);

    const badEmail = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({
        name: 'Alice',
        email: 'not-an-email',
        password: 'Password123',
      });
    assert.equal(badEmail.status, 400);
  });

  it('returns 404 NOT_FOUND for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });

  it('sets helmet security headers on responses', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['x-frame-options']);
  });

  it('sets Secure cookie flag when NODE_ENV=production', () => {
    const prev = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      const opts = getAuthCookieOptions();
      assert.equal(opts.secure, true);
      assert.equal(opts.httpOnly, true);
      assert.equal(opts.sameSite, 'lax');
    } finally {
      process.env.NODE_ENV = prev;
    }
  });
});
