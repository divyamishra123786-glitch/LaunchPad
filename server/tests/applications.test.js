const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');
const { Application } = require('../src/models/Application');
const app = require('../src/app');

describe('Applications API', () => {
  let agent;
  let user;

  before(async () => {
    await setupDatabase();
  });

  beforeEach(async () => {
    await clearDatabase();
    const auth = await createAuthenticatedAgent(app, {
      name: 'App Tester',
      email: 'tester@example.com',
      password: 'Password123',
    });
    agent = auth.agent;
    user = auth.user;
  });

  after(async () => {
    await teardownDatabase();
  });

  it('creates an application with default wishlist status and initial stageHistory', async () => {
    const res = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Stripe',
        role: 'Backend Intern',
        jobType: 'internship',
        tags: ['FinTech', 'Backend'],
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.application.company, 'Stripe');
    assert.equal(res.body.application.status, 'wishlist');
    assert.deepEqual(res.body.application.tags, ['fintech', 'backend']);
    assert.equal(res.body.application.stageHistory.length, 1);
    assert.equal(res.body.application.stageHistory[0].status, 'wishlist');
  });

  it('rejects non-http/https links such as javascript: or ftp:', async () => {
    for (const link of ['javascript:alert(1)', 'ftp://example.com/job', 'not-a-url']) {
      const res = await agent
        .post('/api/applications')
        .set('X-Requested-With', 'launchpad')
        .send({ company: 'Acme', role: 'SWE', link });
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    }
  });

  it('rejects notes longer than 5000 characters and more than 10 tags', async () => {
    const longNotesRes = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Acme', role: 'SWE', notes: 'x'.repeat(5001) });
    assert.equal(longNotesRes.status, 400);

    const tooManyTags = Array.from({ length: 11 }, (_, i) => `tag${i}`);
    const tagsRes = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Acme', role: 'SWE', tags: tooManyTags });
    assert.equal(tagsRes.status, 400);
  });

  it('rejects invalid date formats', async () => {
    const res = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Acme', role: 'SWE', deadline: 'not-a-valid-date' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects invalid ObjectId on GET /api/applications/:id', async () => {
    const res = await agent.get('/api/applications/not-an-object-id');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('PATCH updates partial fields and rejects status changes', async () => {
    const created = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Vercel', role: 'Engineer' });
    const id = created.body.application._id;

    const badPatch = await agent
      .patch(`/api/applications/${id}`)
      .set('X-Requested-With', 'launchpad')
      .send({ status: 'applied' });
    assert.equal(badPatch.status, 400);

    const goodPatch = await agent
      .patch(`/api/applications/${id}`)
      .set('X-Requested-With', 'launchpad')
      .send({ priority: 'high', compensation: '$160k' });
    assert.equal(goodPatch.status, 200);
    assert.equal(goodPatch.body.application.priority, 'high');
    assert.equal(goodPatch.body.application.compensation, '$160k');
  });

  it('DELETE removes application and returns 404 afterwards', async () => {
    const created = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Linear', role: 'Product Engineer' });
    const id = created.body.application._id;

    const del = await agent
      .delete(`/api/applications/${id}`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(del.status, 200);

    const getAfter = await agent.get(`/api/applications/${id}`);
    assert.equal(getAfter.status, 404);
  });

  it('treats regex special characters in search q as literal text', async () => {
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'C++ Systems', role: 'Compiler (Dev).*', notes: 'Uses [a-z] parser' });
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Cxx Systems', role: 'Other Role' });

    const res1 = await agent.get('/api/applications?q=C%2B%2B');
    assert.equal(res1.status, 200);
    assert.equal(res1.body.total, 1);
    assert.equal(res1.body.items[0].company, 'C++ Systems');

    const res2 = await agent.get('/api/applications?q=(Dev).*');
    assert.equal(res2.status, 200);
    assert.equal(res2.body.total, 1);

    const res3 = await agent.get('/api/applications?q=[a-z]');
    assert.equal(res3.status, 200);
    assert.equal(res3.body.total, 1);
  });

  it('filters by status comma list, priority, tag, jobType, and deadline range', async () => {
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Alpha',
        role: 'Intern',
        status: 'applied',
        priority: 'high',
        jobType: 'internship',
        tags: ['backend'],
        deadline: '2026-06-15T00:00:00.000Z',
      });
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Beta',
        role: 'Full Stack',
        status: 'oa',
        priority: 'low',
        jobType: 'full-time',
        tags: ['frontend'],
        deadline: '2026-08-01T00:00:00.000Z',
      });
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Gamma',
        role: 'Backend',
        status: 'wishlist',
        priority: 'high',
        jobType: 'internship',
        tags: ['backend'],
        deadline: '2026-05-01T00:00:00.000Z',
      });

    const statusRes = await agent.get('/api/applications?status=applied,oa');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.total, 2);

    const multiFilter = await agent.get(
      '/api/applications?priority=high&tag=backend&jobType=internship&deadlineAfter=2026-06-01T00:00:00.000Z&deadlineBefore=2026-07-01T00:00:00.000Z'
    );
    assert.equal(multiFilter.status, 200);
    assert.equal(multiFilter.body.total, 1);
    assert.equal(multiFilter.body.items[0].company, 'Alpha');
  });

  it('sorts by company, deadline, created, updated and paginates results', async () => {
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Zeta', role: 'R1', deadline: '2026-09-01T00:00:00.000Z' });
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Alpha', role: 'R2', deadline: '2026-07-01T00:00:00.000Z' });
    await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Mid', role: 'R3', deadline: '2026-08-01T00:00:00.000Z' });

    const byCompanyAsc = await agent.get('/api/applications?sort=company&order=asc');
    assert.deepEqual(
      byCompanyAsc.body.items.map((a) => a.company),
      ['Alpha', 'Mid', 'Zeta']
    );

    const byDeadlineAsc = await agent.get('/api/applications?sort=deadline&order=asc');
    assert.deepEqual(
      byDeadlineAsc.body.items.map((a) => a.company),
      ['Alpha', 'Mid', 'Zeta']
    );

    const page1 = await agent.get('/api/applications?sort=company&order=asc&page=1&limit=2');
    assert.equal(page1.body.items.length, 2);
    assert.equal(page1.body.total, 3);
    assert.equal(page1.body.totalPages, 2);

    const page2 = await agent.get('/api/applications?sort=company&order=asc&page=2&limit=2');
    assert.equal(page2.body.items.length, 1);
    assert.equal(page2.body.items[0].company, 'Zeta');

    const badLimit = await agent.get('/api/applications?limit=101');
    assert.equal(badLimit.status, 400);
  });

  it('status change appends to stageHistory, rejects same status, and sets appliedAt only once', async () => {
    const created = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Figma', role: 'SWE' });
    const id = created.body.application._id;
    assert.equal(created.body.application.appliedAt, undefined);

    const sameStatus = await agent
      .post(`/api/applications/${id}/status`)
      .set('X-Requested-With', 'launchpad')
      .send({ status: 'wishlist' });
    assert.equal(sameStatus.status, 400);
    assert.equal(sameStatus.body.error.code, 'SAME_STATUS');

    const toApplied = await agent
      .post(`/api/applications/${id}/status`)
      .set('X-Requested-With', 'launchpad')
      .send({ status: 'applied', note: 'Submitted via referral' });
    assert.equal(toApplied.status, 200);
    assert.equal(toApplied.body.application.stageHistory.length, 2);
    assert.equal(toApplied.body.application.stageHistory[1].note, 'Submitted via referral');
    const firstAppliedAt = toApplied.body.application.appliedAt;
    assert.ok(firstAppliedAt);

    await agent
      .post(`/api/applications/${id}/status`)
      .set('X-Requested-With', 'launchpad')
      .send({ status: 'oa' });

    const reApplied = await agent
      .post(`/api/applications/${id}/status`)
      .set('X-Requested-With', 'launchpad')
      .send({ status: 'applied' });
    assert.equal(reApplied.status, 200);
    assert.equal(reApplied.body.application.appliedAt, firstAppliedAt);
  });

  it('adds and deletes contacts and enforces 20 contacts per application limit', async () => {
    const created = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Notion', role: 'SWE' });
    const id = created.body.application._id;

    let lastContactId;
    for (let i = 1; i <= 20; i += 1) {
      const res = await agent
        .post(`/api/applications/${id}/contacts`)
        .set('X-Requested-With', 'launchpad')
        .send({ name: `Recruiter ${i}`, email: `r${i}@notion.example.com` });
      assert.equal(res.status, 201);
      lastContactId = res.body.application.contacts[res.body.application.contacts.length - 1]._id;
    }

    const overLimit = await agent
      .post(`/api/applications/${id}/contacts`)
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Recruiter 21' });
    assert.equal(overLimit.status, 400);
    assert.equal(overLimit.body.error.code, 'LIMIT_EXCEEDED');

    const del = await agent
      .delete(`/api/applications/${id}/contacts/${lastContactId}`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(del.status, 200);
    assert.equal(del.body.application.contacts.length, 19);
  });

  it('enforces per-user limit of 2000 applications', async () => {
    const docs = Array.from({ length: 2000 }, (_, i) => ({
      userId: user._id,
      company: `Company ${i}`,
      role: 'SWE',
      status: 'wishlist',
      stageHistory: [{ status: 'wishlist', at: new Date() }],
    }));
    await Application.insertMany(docs);

    const res = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Company 2001', role: 'SWE' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'LIMIT_EXCEEDED');
  });

  it('rejects empty company or role on creation', async () => {
    const res = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: '   ', role: 'SWE' });
    assert.equal(res.status, 400);
  });

  it('rejects search query q longer than 100 characters', async () => {
    const res = await agent.get(`/api/applications?q=${'a'.repeat(101)}`);
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects invalid status filter values', async () => {
    const res = await agent.get('/api/applications?status=applied,invalid_stage');
    assert.equal(res.status, 400);
  });

  it('returns empty paginated result when no applications match', async () => {
    const res = await agent.get('/api/applications?q=nonexistentcompany');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.items, []);
    assert.equal(res.body.total, 0);
    assert.equal(res.body.totalPages, 0);
  });

  it('returns 404 when deleting a non-existent contactId', async () => {
    const created = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Stripe', role: 'SWE' });
    const id = created.body.application._id;

    const res = await agent
      .delete(`/api/applications/${id}/contacts/507f1f77bcf86cd799439011`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(res.status, 404);
  });
});
