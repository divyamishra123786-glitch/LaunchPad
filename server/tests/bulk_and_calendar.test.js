const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

describe('Phase 5: Bulk import, JSON import, and Calendar API', () => {
  before(async () => {
    await setupDatabase(app);
  });

  after(async () => {
    await teardownDatabase();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it('POST /api/applications/bulk accepts valid rows and rejects invalid rows', async () => {
    const { agent: agentA } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-bulk@example.com',
      password: 'Password123',
    });

    const bulkRes = await agentA
      .post('/api/applications/bulk')
      .set('X-Requested-With', 'launchpad')
      .send({
        rows: [
          { company: 'Acme Corp', role: 'SWE Intern', priority: 'high' },
          { company: '', role: 'Invalid Row' },
          { company: 'Beta Inc', role: 'Backend Dev', link: 'javascript:alert(1)' },
          { company: 'Gamma LLC', role: 'Platform Engineer', status: 'applied' },
        ],
      });

    assert.equal(bulkRes.status, 201);
    assert.equal(bulkRes.body.acceptedCount, 2);
    assert.equal(bulkRes.body.rejectedCount, 2);
    assert.equal(bulkRes.body.accepted[0].index, 0);
    assert.equal(bulkRes.body.accepted[1].index, 3);
    assert.equal(bulkRes.body.accepted[1].application.status, 'applied');
    assert.ok(bulkRes.body.accepted[1].application.appliedAt);
    assert.equal(bulkRes.body.rejected[0].index, 1);
    assert.equal(bulkRes.body.rejected[1].index, 2);
    assert.match(bulkRes.body.rejected[1].reason, /http|url|link/i);
  });

  it('POST /api/applications/bulk rejects empty array and >200 rows', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-bulk2@example.com',
      password: 'Password123',
    });

    const emptyRes = await agent
      .post('/api/applications/bulk')
      .set('X-Requested-With', 'launchpad')
      .send({ rows: [] });
    assert.equal(emptyRes.status, 400);

    const tooMany = Array.from({ length: 201 }, (_, i) => ({
      company: `Co ${i}`,
      role: 'Engineer',
    }));
    const overRes = await agent
      .post('/api/applications/bulk')
      .set('X-Requested-With', 'launchpad')
      .send({ rows: tooMany });
    assert.equal(overRes.status, 400);
  });

  it('POST /api/dsa/problems/bulk inserts valid problems and rejects duplicates within batch or DB', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-dsabulk@example.com',
      password: 'Password123',
    });
    const today = todayUtc();

    await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Two Sum',
        platform: 'leetcode',
        difficulty: 'easy',
        solvedOn: today,
      });

    const bulkRes = await agent
      .post('/api/dsa/problems/bulk')
      .set('X-Requested-With', 'launchpad')
      .send({
        rows: [
          { title: 'Two Sum', platform: 'leetcode', difficulty: 'easy', solvedOn: today },
          { title: 'Valid Parentheses', platform: 'leetcode', difficulty: 'easy', solvedOn: today },
          { title: 'Valid Parentheses', platform: 'leetcode', difficulty: 'easy', solvedOn: today },
          { title: 'Bad Row', platform: 'leetcode', difficulty: 'impossible', solvedOn: today },
        ],
      });

    assert.equal(bulkRes.status, 201);
    assert.equal(bulkRes.body.acceptedCount, 1);
    assert.equal(bulkRes.body.rejectedCount, 3);
    assert.equal(bulkRes.body.accepted[0].problem.title, 'Valid Parentheses');
  });

  it('POST /api/import supports merge and replace modes and strips foreign userId/_id', async () => {
    const { agent, user } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-import@example.com',
      password: 'Password123',
    });
    const today = todayUtc();

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Existing Co', role: 'SWE' });

    const mergeRes = await agent
      .post('/api/import')
      .set('X-Requested-With', 'launchpad')
      .send({
        mode: 'merge',
        data: {
          applications: [
            {
              _id: '507f1f77bcf86cd799439011',
              userId: '507f1f77bcf86cd799439012',
              company: 'Imported Co',
              role: 'Intern',
            },
          ],
          problems: [
            {
              _id: '507f1f77bcf86cd799439013',
              userId: '507f1f77bcf86cd799439012',
              title: 'Merge Intervals',
              platform: 'leetcode',
              difficulty: 'medium',
              solvedOn: today,
            },
          ],
        },
      });

    assert.equal(mergeRes.status, 200);
    assert.equal(mergeRes.body.imported.applications, 1);
    assert.equal(mergeRes.body.imported.problems, 1);

    const listMerge = await agent.get('/api/applications');
    assert.equal(listMerge.body.total, 2);
    const expectedUserId = user.id || user._id;
    for (const item of listMerge.body.items) {
      assert.notEqual(item.id || item._id, '507f1f77bcf86cd799439011');
      assert.equal(item.userId, expectedUserId);
    }

    const replaceRes = await agent
      .post('/api/import')
      .set('X-Requested-With', 'launchpad')
      .send({
        mode: 'replace',
        data: {
          applications: [{ company: 'Fresh Only', role: 'Engineer' }],
        },
      });

    assert.equal(replaceRes.status, 200);
    assert.equal(replaceRes.body.imported.applications, 1);

    const listReplace = await agent.get('/api/applications');
    assert.equal(listReplace.body.total, 1);
    assert.equal(listReplace.body.items[0].company, 'Fresh Only');

    const probReplace = await agent.get('/api/dsa/problems');
    assert.equal(probReplace.body.total, 0);
  });

  it('GET /api/calendar returns items and review counts, enforces 62-day cap, and isolates users', async () => {
    const { agent: agentA } = await createAuthenticatedAgent(app, {
      name: 'Alice',
      email: 'alice-cal@example.com',
      password: 'Password123',
    });
    const { agent: agentB } = await createAuthenticatedAgent(app, {
      name: 'Bob',
      email: 'bob-cal@example.com',
      password: 'Password123',
    });

    const today = todayUtc();
    const appRes = await agentA
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Calendar Co',
        role: 'Backend Intern',
        deadline: `${today}T12:00:00.000Z`,
        nextFollowUpAt: `${today}T15:00:00.000Z`,
      });
    assert.equal(appRes.status, 201);
    const appId = appRes.body.application.id || appRes.body.application._id;

    const roundRes = await agentA
      .post(`/api/applications/${appId}/rounds`)
      .set('X-Requested-With', 'launchpad')
      .send({
        name: 'Tech Screen',
        kind: 'technical',
        scheduledAt: `${today}T16:30:00.000Z`,
        mode: 'online',
      });
    assert.equal(roundRes.status, 201, JSON.stringify(roundRes.body));

    await agentA
      .patch(`/api/applications/${appId}`)
      .set('X-Requested-With', 'launchpad')
      .send({ nextFollowUpAt: `${today}T15:00:00.000Z` });

    await agentA
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Binary Search',
        platform: 'leetcode',
        difficulty: 'easy',
        outcome: 'attempted',
        solvedOn: today,
      });

    const calRes = await agentA.get(`/api/calendar?from=${today}&to=${today}`);
    assert.equal(calRes.status, 200);
    assert.equal(calRes.body.items.length, 3);
    assert.deepEqual(
      calRes.body.items.map((i) => i.type).sort(),
      ['deadline', 'follow-up', 'round']
    );
    assert.equal(calRes.body.reviewCountsByDate[today].dsa, 1);

    const calB = await agentB.get(`/api/calendar?from=${today}&to=${today}`);
    assert.equal(calB.status, 200);
    assert.equal(calB.body.items.length, 0);

    const badOrder = await agentA.get('/api/calendar?from=2026-05-10&to=2026-05-01');
    assert.equal(badOrder.status, 400);

    const tooWide = await agentA.get('/api/calendar?from=2026-01-01&to=2026-04-01');
    assert.equal(tooWide.status, 400);
  });
});
