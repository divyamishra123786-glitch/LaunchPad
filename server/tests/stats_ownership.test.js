const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');
const { Application } = require('../src/models/Application');
const User = require('../src/models/User');
const app = require('../src/app');

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

describe('Stats, Upcoming, Ownership Isolation, Export & Account Deletion', () => {
  before(async () => {
    await setupDatabase();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  after(async () => {
    await teardownDatabase();
  });

  it('isolates applications between users (returns 404, never 403)', async () => {
    const userA = await createAuthenticatedAgent(app, {
      name: 'User A',
      email: 'a@example.com',
      password: 'Password123',
    });
    const userB = await createAuthenticatedAgent(app, {
      name: 'User B',
      email: 'b@example.com',
      password: 'Password123',
    });

    const created = await userA.agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'SecretCorp',
        role: 'SWE',
        deadline: daysFromNow(3).toISOString(),
        contacts: [{ name: 'Alice Recruiter' }],
      });
    const appId = created.body.application._id;
    const contactId = created.body.application.contacts[0]._id;

    assert.equal((await userB.agent.get(`/api/applications/${appId}`)).status, 404);
    assert.equal(
      (
        await userB.agent
          .patch(`/api/applications/${appId}`)
          .set('X-Requested-With', 'launchpad')
          .send({ company: 'Hacked' })
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .delete(`/api/applications/${appId}`)
          .set('X-Requested-With', 'launchpad')
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .post(`/api/applications/${appId}/status`)
          .set('X-Requested-With', 'launchpad')
          .send({ status: 'applied' })
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .post(`/api/applications/${appId}/contacts`)
          .set('X-Requested-With', 'launchpad')
          .send({ name: 'Intruder' })
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .delete(`/api/applications/${appId}/contacts/${contactId}`)
          .set('X-Requested-With', 'launchpad')
      ).status,
      404
    );

    const listB = await userB.agent.get('/api/applications');
    assert.equal(listB.body.total, 0);

    const upcomingB = await userB.agent.get('/api/applications/upcoming');
    assert.equal(upcomingB.body.items.length, 0);

    const statsB = await userB.agent.get('/api/applications/stats');
    assert.equal(statsB.body.total, 0);

    const exportB = await userB.agent.get('/api/export');
    const exportedB = JSON.parse(exportB.text);
    assert.equal(exportedB.applications.length, 0);
  });

  it('upcoming returns deadlines within N days, upcoming follow-ups, and overdue follow-ups', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Planner',
      email: 'planner@example.com',
      password: 'Password123',
    });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'DueSoon',
        role: 'SWE',
        deadline: daysFromNow(5).toISOString(),
      });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'TooFar',
        role: 'SWE',
        deadline: daysFromNow(30).toISOString(),
      });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'PastDeadline',
        role: 'SWE',
        deadline: daysFromNow(-3).toISOString(),
      });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'OverdueFollowUp',
        role: 'SWE',
        nextFollowUpAt: daysFromNow(-2).toISOString(),
      });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'UpcomingFollowUp',
        role: 'SWE',
        nextFollowUpAt: daysFromNow(10).toISOString(),
      });

    const res = await agent.get('/api/applications/upcoming?days=14');
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 3);

    const overdueItem = res.body.items.find((i) => i.application.company === 'OverdueFollowUp');
    assert.ok(overdueItem);
    assert.equal(overdueItem.reason, 'follow-up');
    assert.equal(overdueItem.overdue, true);
    assert.ok(overdueItem.daysLeft < 0);

    const deadlineItem = res.body.items.find((i) => i.application.company === 'DueSoon');
    assert.ok(deadlineItem);
    assert.equal(deadlineItem.reason, 'deadline');
    assert.equal(deadlineItem.overdue, false);
    assert.equal(deadlineItem.daysLeft, 5);
  });

  it('stats handles zero data cleanly without division-by-zero errors', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Empty User',
      email: 'empty@example.com',
      password: 'Password123',
    });

    const res = await agent.get('/api/applications/stats');
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 0);
    assert.deepEqual(res.body.funnel.counts, {
      applied: 0,
      oa: 0,
      interview: 0,
      offer: 0,
    });
    assert.deepEqual(res.body.funnel.conversions, {
      appliedToOa: 0,
      oaToInterview: 0,
      interviewToOffer: 0,
      appliedToOffer: 0,
    });
    assert.equal(res.body.avgDaysFromAppliedToNextStage, null);
    assert.equal(res.body.createdPerWeek.length, 8);
    assert.deepEqual(res.body.topTags, []);
  });

  it('stats computes hand-verified funnel, conversions, avg days, weekly counts, and top 5 tags', async () => {
    const { agent, user } = await createAuthenticatedAgent(app, {
      name: 'Stats User',
      email: 'stats@example.com',
      password: 'Password123',
    });

    const base = Date.now() - 10 * 24 * 60 * 60 * 1000;
    const day = 24 * 60 * 60 * 1000;

    await Application.insertMany([
      {
        userId: user._id,
        company: 'C1',
        role: 'SWE',
        status: 'offer',
        tags: ['backend', 'fintech', 'go'],
        stageHistory: [
          { status: 'wishlist', at: new Date(base) },
          { status: 'applied', at: new Date(base + 1 * day) },
          { status: 'oa', at: new Date(base + 3 * day) }, // +2 days
          { status: 'interview', at: new Date(base + 5 * day) },
          { status: 'offer', at: new Date(base + 7 * day) },
        ],
      },
      {
        userId: user._id,
        company: 'C2',
        role: 'SWE',
        status: 'interview',
        tags: ['backend', 'fintech'],
        stageHistory: [
          { status: 'applied', at: new Date(base) },
          { status: 'oa', at: new Date(base + 4 * day) }, // +4 days
          { status: 'interview', at: new Date(base + 6 * day) },
        ],
      },
      {
        userId: user._id,
        company: 'C3',
        role: 'SWE',
        status: 'oa',
        tags: ['backend', 'cloud'],
        stageHistory: [
          { status: 'applied', at: new Date(base) },
          { status: 'oa', at: new Date(base + 6 * day) }, // +6 days
        ],
      },
      {
        userId: user._id,
        company: 'C4',
        role: 'SWE',
        status: 'applied',
        tags: ['backend', 'remote', 'extra1', 'extra2'],
        stageHistory: [{ status: 'applied', at: new Date(base) }],
      },
      {
        userId: user._id,
        company: 'C5',
        role: 'SWE',
        status: 'wishlist',
        tags: ['backend'],
        stageHistory: [{ status: 'wishlist', at: new Date(base) }],
      },
    ]);

    const res = await agent.get('/api/applications/stats');
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 5);
    assert.deepEqual(res.body.funnel.counts, {
      applied: 4,
      oa: 3,
      interview: 2,
      offer: 1,
    });
    assert.deepEqual(res.body.funnel.conversions, {
      appliedToOa: 75,
      oaToInterview: 66.7,
      interviewToOffer: 50,
      appliedToOffer: 25,
    });
    // (2 + 4 + 6) / 3 = 4.0 days
    assert.equal(res.body.avgDaysFromAppliedToNextStage, 4);
    assert.equal(res.body.createdPerWeek.length, 8);
    assert.equal(res.body.createdPerWeek[7].count, 5);
    assert.equal(res.body.topTags.length, 5);
    assert.deepEqual(res.body.topTags[0], { tag: 'backend', count: 5 });
    assert.deepEqual(res.body.topTags[1], { tag: 'fintech', count: 2 });
  });

  it('export returns JSON attachment with user and applications, without passwordHash', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Exporter',
      email: 'export@example.com',
      password: 'Password123',
    });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Datadog', role: 'Intern' });

    const res = await agent.get('/api/export');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-disposition'], /attachment; filename="launchpad-export\.json"/);

    const parsed = JSON.parse(res.text);
    assert.equal(parsed.user.email, 'export@example.com');
    assert.equal(parsed.user.passwordHash, undefined);
    assert.equal(parsed.applications.length, 1);
    assert.equal(parsed.applications[0].company, 'Datadog');
  });

  it('DELETE /api/me verifies password and deletes user and all applications', async () => {
    const { agent, user } = await createAuthenticatedAgent(app, {
      name: 'Delete Me',
      email: 'deleteme@example.com',
      password: 'Password123',
    });

    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Stripe', role: 'SWE' });

    const wrongPass = await agent
      .delete('/api/me')
      .set('X-Requested-With', 'launchpad')
      .send({ password: 'WrongPassword1' });
    assert.equal(wrongPass.status, 401);

    const delRes = await agent
      .delete('/api/me')
      .set('X-Requested-With', 'launchpad')
      .send({ password: 'Password123' });
    assert.equal(delRes.status, 200);

    const userInDb = await User.findById(user._id);
    const appsInDb = await Application.find({ userId: user._id });
    assert.equal(userInDb, null);
    assert.equal(appsInDb.length, 0);

    const meAfter = await agent.get('/api/auth/me');
    assert.equal(meAfter.status, 401);
  });

  it('upcoming rejects invalid days parameter', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Days User',
      email: 'days@example.com',
      password: 'Password123',
    });

    assert.equal((await agent.get('/api/applications/upcoming?days=0')).status, 400);
    assert.equal((await agent.get('/api/applications/upcoming?days=366')).status, 400);
    assert.equal((await agent.get('/api/applications/upcoming?days=abc')).status, 400);
  });

  it('GET /api/export requires authentication', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'Auth Check',
      email: 'authcheck@example.com',
      password: 'Password123',
    });
    await agent.post('/api/auth/logout').set('X-Requested-With', 'launchpad');

    const res = await agent.get('/api/export');
    assert.equal(res.status, 401);
  });

  it('DELETE /api/me requires authentication and CSRF header', async () => {
    const { agent } = await createAuthenticatedAgent(app, {
      name: 'CSRF Check',
      email: 'csrfcheck@example.com',
      password: 'Password123',
    });

    const noCsrf = await agent.delete('/api/me').send({ password: 'Password123' });
    assert.equal(noCsrf.status, 403);
  });
});
