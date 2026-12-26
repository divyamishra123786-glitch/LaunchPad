process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'launchpad-smoke-secret-key-at-least-32-chars';

const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');

async function runSmoke() {
  let mongoServer;
  try {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    process.env.MONGODB_URI = uri;
    await mongoose.connect(uri);

    const agent = request.agent(app);
    const today = new Date().toISOString().slice(0, 10);

    // 1. Health
    const health = await request(app).get('/health');
    assert.equal(health.status, 200);

    // 2. Signup
    const signup = await agent
      .post('/api/auth/signup')
      .set('X-Requested-With', 'launchpad')
      .send({
        name: 'Smoke Tester',
        email: 'smoke@launchpad.dev',
        password: 'SmokePassword123',
      });
    assert.equal(signup.status, 201);

    // 3. Application + status change
    const appRes = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Acme Corp',
        role: 'Backend Intern',
        deadline: `${today}T12:00:00.000Z`,
      });
    assert.equal(appRes.status, 201);
    const appId = appRes.body.application.id || appRes.body.application._id;

    const statusRes = await agent
      .post(`/api/applications/${appId}/status`)
      .set('X-Requested-With', 'launchpad')
      .send({ status: 'applied', note: 'Submitted online' });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.application.status, 'applied');

    // 4. DSA problem + review
    const probRes = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Two Sum',
        platform: 'leetcode',
        difficulty: 'easy',
        topics: ['arrays'],
        solvedOn: today,
      });
    assert.equal(probRes.status, 201);
    const probId = probRes.body.problem.id || probRes.body.problem._id;

    const revRes = await agent
      .post(`/api/dsa/problems/${probId}/review`)
      .set('X-Requested-With', 'launchpad')
      .send({ grade: 'good', on: today });
    assert.equal(revRes.status, 200);

    // 5. Resumes + compare
    const res1 = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Resume A', content: 'Line 1\nLine 2' });
    assert.equal(res1.status, 201);
    const r1Id = res1.body.resume.id || res1.body.resume._id;

    const res2 = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Resume B', content: 'Line 1\nLine 3' });
    assert.equal(res2.status, 201);
    const r2Id = res2.body.resume.id || res2.body.resume._id;

    const cmpRes = await agent.get(`/api/resumes/compare?a=${r1Id}&b=${r2Id}`);
    assert.equal(cmpRes.status, 200);
    assert.ok(Array.isArray(cmpRes.body.hunks));

    // 6. Question + Story
    const qRes = await agent
      .post('/api/questions')
      .set('X-Requested-With', 'launchpad')
      .send({
        text: 'Explain how event loop phases work in Node.js',
        category: 'web',
        difficulty: 'medium',
      });
    assert.equal(qRes.status, 201);
    const qId = qRes.body.question.id || qRes.body.question._id;

    const storyRes = await agent
      .post('/api/stories')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'API Latency Cut',
        situation: 'High p99 latency',
        task: 'Reduce response time',
        action: 'Added compound index',
        result: 'Reduced p99 by 60%',
        competencies: ['ownership'],
        linkedQuestionIds: [qId],
      });
    assert.equal(storyRes.status, 201);

    // 7. Bulk import
    const bulkRes = await agent
      .post('/api/applications/bulk')
      .set('X-Requested-With', 'launchpad')
      .send({
        rows: [{ company: 'Beta Inc', role: 'SWE Intern' }],
      });
    assert.equal(bulkRes.status, 201);
    assert.equal(bulkRes.body.acceptedCount, 1);

    // 8. Calendar
    const calRes = await agent.get(`/api/calendar?from=${today}&to=${today}`);
    assert.equal(calRes.status, 200);
    assert.ok(calRes.body.items.length >= 1);

    // 9. Export
    const expRes = await agent.get('/api/export');
    assert.equal(expRes.status, 200);
    const expData = JSON.parse(expRes.text);
    assert.equal(expData.applications.length, 2);
    assert.equal(expData.problems.length, 1);
    assert.equal(expData.resumes.length, 2);
    assert.equal(expData.questions.length, 1);
    assert.equal(expData.stories.length, 1);

    // 10. Change password + logout-all
    const cpRes = await agent
      .post('/api/auth/change-password')
      .set('X-Requested-With', 'launchpad')
      .send({
        currentPassword: 'SmokePassword123',
        newPassword: 'SmokePassword456',
      });
    assert.equal(cpRes.status, 200);

    const laRes = await agent
      .post('/api/auth/logout-all')
      .set('X-Requested-With', 'launchpad');
    assert.equal(laRes.status, 200);

    const meAfterLogout = await agent.get('/api/auth/me');
    assert.equal(meAfterLogout.status, 401);

    const reLogin = await agent
      .post('/api/auth/login')
      .set('X-Requested-With', 'launchpad')
      .send({
        email: 'smoke@launchpad.dev',
        password: 'SmokePassword456',
      });
    assert.equal(reLogin.status, 200);

    // 11. Delete account
    const delRes = await agent
      .delete('/api/me')
      .set('X-Requested-With', 'launchpad')
      .send({ password: 'SmokePassword456' });
    assert.equal(delRes.status, 200);

    console.log('SMOKE TEST PASSED: all 11 end-to-end API stages succeeded.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    if (mongoServer) {
      await mongoServer.stop();
    }
  }
}

runSmoke().catch((err) => {
  console.error('SMOKE TEST FAILED:', err);
  process.exit(1);
});
