const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');
const { Resume, normalizeResumeName } = require('../src/models/Resume');
const { Application } = require('../src/models/Application');
const { computeLineDiff, MAX_DIFF_LINES } = require('../src/utils/diff');
const app = require('../src/app');

describe('Line Diff Algorithm', () => {
  it('handles identical texts with zero added or removed lines', () => {
    const res = computeLineDiff('a\nb\nc', 'a\nb\nc');
    assert.equal(res.stats.added, 0);
    assert.equal(res.stats.removed, 0);
    assert.equal(res.stats.unchanged, 3);
    assert.equal(res.hunks.length, 1);
    assert.equal(res.hunks[0].type, 'unchanged');
  });

  it('detects added and removed lines cleanly', () => {
    const res = computeLineDiff('line1\nold\nline3', 'line1\nnewA\nnewB\nline3');
    assert.equal(res.stats.removed, 1);
    assert.equal(res.stats.added, 2);
    assert.equal(res.stats.unchanged, 2);
  });

  it('handles moved lines', () => {
    const res = computeLineDiff('alpha\nbeta\ngamma', 'gamma\nalpha\nbeta');
    assert.equal(res.stats.unchanged, 2);
    assert.equal(res.stats.added, 1);
    assert.equal(res.stats.removed, 1);
  });

  it('handles empty left, right, or both sides', () => {
    const bothEmpty = computeLineDiff('', '');
    assert.deepEqual(bothEmpty.hunks, []);
    assert.equal(bothEmpty.stats.unchanged, 0);

    const addedAll = computeLineDiff('', 'one\ntwo');
    assert.equal(addedAll.stats.added, 2);
    assert.equal(addedAll.stats.removed, 0);

    const removedAll = computeLineDiff('one\ntwo', '');
    assert.equal(removedAll.stats.removed, 2);
    assert.equal(removedAll.stats.added, 0);
  });

  it('rejects inputs exceeding MAX_DIFF_LINES per side', () => {
    const huge = Array.from({ length: MAX_DIFF_LINES + 1 }, (_, i) => `line ${i}`).join('\n');
    assert.throws(() => computeLineDiff(huge, 'a'), /DIFF_LIMIT_EXCEEDED|limited to/);
  });
});

describe('Resumes API, Performance & Application Links', () => {
  let agent;
  let user;

  before(async () => {
    await setupDatabase(app);
  });

  beforeEach(async () => {
    await clearDatabase();
    const auth = await createAuthenticatedAgent(app, {
      name: 'Resume User',
      email: 'resume@example.com',
      password: 'Password123',
    });
    agent = auth.agent;
    user = auth.user;
  });

  after(async () => {
    await teardownDatabase();
  });

  it('supports CRUD, case-insensitive uniqueness, default switching, and duplicate', async () => {
    const r1 = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Backend v1', targetRole: 'Backend SWE', content: 'Line 1\nLine 2' });
    assert.equal(r1.status, 201);
    assert.equal(r1.body.resume.isDefault, true); // first resume becomes default

    const dup = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: '  backend  v1 ', content: 'other' });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'DUPLICATE_RESUME');

    const r2 = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Frontend v1', isDefault: true, content: 'Line 1\nLine 3' });
    assert.equal(r2.status, 201);
    assert.equal(r2.body.resume.isDefault, true);

    const r1Reload = await agent.get(`/api/resumes/${r1.body.resume._id}`);
    assert.equal(r1Reload.body.resume.isDefault, false);

    const copy = await agent
      .post(`/api/resumes/${r1.body.resume._id}/duplicate`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(copy.status, 201);
    assert.equal(copy.body.resume.name, 'Backend v1 (Copy)');
    assert.equal(copy.body.resume.isDefault, false);

    const diffRes = await agent.get(
      `/api/resumes/compare?a=${r1.body.resume._id}&b=${r2.body.resume._id}`
    );
    assert.equal(diffRes.status, 200);
    assert.equal(diffRes.body.stats.removed, 1);
    assert.equal(diffRes.body.stats.added, 1);
  });

  it('enforces 30 resumes per user limit and isolates ownership with 404', async () => {
    const docs = Array.from({ length: 30 }, (_, i) => ({
      userId: user._id,
      name: `Resume ${i}`,
      normalizedName: normalizeResumeName(`Resume ${i}`),
      content: 'text',
      isDefault: i === 0,
    }));
    const inserted = await Resume.insertMany(docs);

    const over = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Resume 31', content: 'overflow' });
    assert.equal(over.status, 400);
    assert.equal(over.body.error.code, 'LIMIT_EXCEEDED');

    const userB = await createAuthenticatedAgent(app, {
      name: 'User B',
      email: 'resb@example.com',
      password: 'Password123',
    });

    assert.equal((await userB.agent.get(`/api/resumes/${inserted[0]._id}`)).status, 404);
    assert.equal(
      (
        await userB.agent
          .patch(`/api/resumes/${inserted[0]._id}`)
          .set('X-Requested-With', 'launchpad')
          .send({ name: 'Hacked' })
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .delete(`/api/resumes/${inserted[0]._id}`)
          .set('X-Requested-With', 'launchpad')
      ).status,
      404
    );
  });

  it('deleting a resume nulls application.resumeId without deleting applications', async () => {
    const r = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Target Resume', content: 'Experience\n- Built APIs' });
    const resumeId = r.body.resume._id;

    const appRes = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({
        company: 'Stripe',
        role: 'SWE',
        resumeId,
        jobDescription: 'x'.repeat(15000), // tests >10kb payload allowance on applications
      });
    assert.equal(appRes.status, 201);
    assert.equal(appRes.body.application.resumeId, resumeId);

    const del = await agent
      .delete(`/api/resumes/${resumeId}`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(del.status, 200);

    const appAfter = await agent.get(`/api/applications/${appRes.body.application._id}`);
    assert.equal(appAfter.status, 200);
    assert.equal(appAfter.body.application.resumeId, null);
  });

  it('computes performance rates only when resume has at least 5 applications', async () => {
    const rFew = await Resume.create({
      userId: user._id,
      name: 'Few Apps',
      normalizedName: 'few apps',
      content: 'a',
    });
    const rMany = await Resume.create({
      userId: user._id,
      name: 'Many Apps',
      normalizedName: 'many apps',
      content: 'b',
    });

    await Application.insertMany([
      ...Array.from({ length: 4 }, (_, i) => ({
        userId: user._id,
        company: `Few ${i}`,
        role: 'SWE',
        resumeId: rFew._id,
        stageHistory: [{ status: 'applied', at: new Date() }],
      })),
      {
        userId: user._id,
        company: 'M1',
        role: 'SWE',
        resumeId: rMany._id,
        stageHistory: [{ status: 'applied', at: new Date() }, { status: 'oa', at: new Date() }, { status: 'interview', at: new Date() }, { status: 'offer', at: new Date() }],
      },
      {
        userId: user._id,
        company: 'M2',
        role: 'SWE',
        resumeId: rMany._id,
        stageHistory: [{ status: 'applied', at: new Date() }, { status: 'oa', at: new Date() }, { status: 'interview', at: new Date() }],
      },
      {
        userId: user._id,
        company: 'M3',
        role: 'SWE',
        resumeId: rMany._id,
        stageHistory: [{ status: 'applied', at: new Date() }, { status: 'oa', at: new Date() }],
      },
      {
        userId: user._id,
        company: 'M4',
        role: 'SWE',
        resumeId: rMany._id,
        stageHistory: [{ status: 'applied', at: new Date() }],
      },
      {
        userId: user._id,
        company: 'M5',
        role: 'SWE',
        resumeId: rMany._id,
        stageHistory: [{ status: 'applied', at: new Date() }],
      },
    ]);

    const res = await agent.get('/api/resumes/performance');
    assert.equal(res.status, 200);

    const few = res.body.items.find((i) => i.name === 'Few Apps');
    assert.equal(few.applications, 4);
    assert.equal(few.rates, null);
    assert.match(few.note, /Not enough data/i);

    const many = res.body.items.find((i) => i.name === 'Many Apps');
    assert.equal(many.applications, 5);
    assert.deepEqual(many.reached, { oa: 3, interview: 2, offer: 1 });
    assert.deepEqual(many.rates, { oaRate: 60, interviewRate: 40, offerRate: 20 });
  });

  it('caps matchReports at the last 5 and rejects other user resumeId', async () => {
    const r = await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Main', content: 'node express' });
    const appRes = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Acme', role: 'SWE' });
    const appId = appRes.body.application._id;

    for (let i = 1; i <= 6; i += 1) {
      const rep = await agent
        .post(`/api/applications/${appId}/match-reports`)
        .set('X-Requested-With', 'launchpad')
        .send({ resumeId: r.body.resume._id, score: 50 + i, missingTop: ['docker'] });
      assert.equal(rep.status, 201);
    }

    const finalApp = await agent.get(`/api/applications/${appId}`);
    assert.equal(finalApp.body.application.matchReports.length, 5);
    assert.equal(finalApp.body.application.matchReports[0].score, 52);
    assert.equal(finalApp.body.application.matchReports[4].score, 56);

    const userB = await createAuthenticatedAgent(app, {
      name: 'Other',
      email: 'otherres@example.com',
      password: 'Password123',
    });
    const stolen = await userB.agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'X', role: 'Y', resumeId: r.body.resume._id });
    assert.equal(stolen.status, 404);
  });
});
