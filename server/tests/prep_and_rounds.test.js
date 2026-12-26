const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');
const { STARTER_QUESTIONS } = require('../src/data/starterQuestions');
const { QUESTION_CATEGORIES, Question } = require('../src/models/Question');
const { Resume } = require('../src/models/Resume');
const { Story } = require('../src/models/Story');
const { MockRound } = require('../src/models/MockRound');
const { todayUtcDateString, addDays } = require('../src/utils/dateStrings');
const app = require('../src/app');

describe('Starter Question Set Invariants', () => {
  it('contains at least 60 unique prompt-only questions with valid categories', () => {
    assert.ok(STARTER_QUESTIONS.length >= 60);
    const ids = new Set();
    for (const q of STARTER_QUESTIONS) {
      assert.ok(q.starterId && !ids.has(q.starterId), `Duplicate starterId: ${q.starterId}`);
      ids.add(q.starterId);
      assert.ok(QUESTION_CATEGORIES.includes(q.category), `Invalid category: ${q.category}`);
      assert.ok(['easy', 'medium', 'hard'].includes(q.difficulty));
      assert.ok(q.text && q.text.length >= 5);
      assert.equal(q.answer, undefined); // prompt only, no model answer
    }
  });
});

describe('Rounds, Questions, Stories, MockRounds & Cascades', () => {
  let agent;
  let user;

  before(async () => {
    await setupDatabase(app);
  });

  beforeEach(async () => {
    await clearDatabase();
    const auth = await createAuthenticatedAgent(app, {
      name: 'Prep User',
      email: 'prep@example.com',
      password: 'Password123',
    });
    agent = auth.agent;
    user = auth.user;
  });

  after(async () => {
    await teardownDatabase();
  });

  it('supports interview rounds CRUD, enforces 10-round limit, and surfaces upcoming rounds', async () => {
    const appRes = await agent
      .post('/api/applications')
      .set('X-Requested-With', 'launchpad')
      .send({ company: 'Datadog', role: 'SWE Intern' });
    const appId = appRes.body.application._id;

    const scheduledAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const addRes = await agent
      .post(`/api/applications/${appId}/rounds`)
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Tech Screen', kind: 'technical', mode: 'online', scheduledAt });
    assert.equal(addRes.status, 201);
    const roundId = addRes.body.application.rounds[0]._id;

    const patchRes = await agent
      .patch(`/api/applications/${appId}/rounds/${roundId}`)
      .set('X-Requested-With', 'launchpad')
      .send({ outcome: 'passed', notes: 'Solved graph BFS problem' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.application.rounds[0].outcome, 'passed');

    const upcoming = await agent.get('/api/applications/upcoming?days=7');
    assert.equal(upcoming.status, 200);
    const roundItem = upcoming.body.items.find((i) => i.reason === 'round');
    assert.ok(roundItem);
    assert.equal(roundItem.round.name, 'Tech Screen');

    // Add 9 more rounds (total 10), then 11th must fail
    for (let i = 2; i <= 10; i += 1) {
      const r = await agent
        .post(`/api/applications/${appId}/rounds`)
        .set('X-Requested-With', 'launchpad')
        .send({ name: `Round ${i}`, kind: 'other' });
      assert.equal(r.status, 201);
    }
    const over = await agent
      .post(`/api/applications/${appId}/rounds`)
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Round 11', kind: 'other' });
    assert.equal(over.status, 400);
    assert.equal(over.body.error.code, 'LIMIT_EXCEEDED');

    const del = await agent
      .delete(`/api/applications/${appId}/rounds/${roundId}`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(del.status, 200);
    assert.equal(del.body.application.rounds.length, 9);
  });

  it('imports starter questions idempotently', async () => {
    const first = await agent
      .post('/api/questions/starter/import')
      .set('X-Requested-With', 'launchpad');
    assert.equal(first.status, 201);
    assert.equal(first.body.imported, STARTER_QUESTIONS.length);
    assert.equal(first.body.skipped, 0);

    const second = await agent
      .post('/api/questions/starter/import')
      .set('X-Requested-With', 'launchpad');
    assert.equal(second.status, 200);
    assert.equal(second.body.imported, 0);
    assert.equal(second.body.skipped, STARTER_QUESTIONS.length);
  });

  it('supports question CRUD, filters, due queue, and SRS review scheduling', async () => {
    const today = todayUtcDateString();
    const createRes = await agent
      .post('/api/questions')
      .set('X-Requested-With', 'launchpad')
      .send({
        text: 'Explain how B-tree indexes accelerate SQL queries.',
        category: 'dbms',
        difficulty: 'medium',
        tags: ['SQL', 'Indexing'],
        starred: true,
      });
    assert.equal(createRes.status, 201);
    const qId = createRes.body.question._id;

    const listRes = await agent.get('/api/questions?category=dbms&starred=true&tag=sql&due=true');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.total, 1);

    const dueRes = await agent.get(`/api/questions/due?on=${today}`);
    assert.equal(dueRes.status, 200);
    assert.equal(dueRes.body.dueCount, 1);
    assert.deepEqual(dueRes.body.items[0].intervals, { again: 1, hard: 1, good: 3, easy: 7 });

    const revRes = await agent
      .post(`/api/questions/${qId}/review`)
      .set('X-Requested-With', 'launchpad')
      .send({ grade: 'good', on: today });
    assert.equal(revRes.status, 200);
    assert.equal(revRes.body.question.review.step, 1);
    assert.equal(revRes.body.question.review.nextReviewOn, addDays(today, 3));
    assert.equal(revRes.body.question.practiceHistory.length, 1);
    assert.equal(revRes.body.question.lastPracticedOn, today);

    const delRes = await agent
      .delete(`/api/questions/${qId}`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(delRes.status, 200);
  });

  it('enforces story limit of 50 and verifies linkedQuestionIds ownership', async () => {
    const userB = await createAuthenticatedAgent(app, {
      name: 'Other User',
      email: 'otherprep@example.com',
      password: 'Password123',
    });
    const otherQ = await userB.agent
      .post('/api/questions')
      .set('X-Requested-With', 'launchpad')
      .send({ text: 'Private question belonging to user B', category: 'hr' });

    const stolen = await agent
      .post('/api/stories')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Stolen link story',
        linkedQuestionIds: [otherQ.body.question._id],
      });
    assert.equal(stolen.status, 404);

    const docs = Array.from({ length: 50 }, (_, i) => ({
      userId: user._id,
      title: `Story ${i}`,
    }));
    await Story.insertMany(docs);

    const over = await agent
      .post('/api/stories')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Story 51' });
    assert.equal(over.status, 400);
    assert.equal(over.body.error.code, 'LIMIT_EXCEEDED');
  });

  it('validates mock rounds and isolates ownership', async () => {
    const badDuration = await agent
      .post('/api/mock-rounds')
      .set('X-Requested-With', 'launchpad')
      .send({
        durationSec: 30,
        items: [{ text: 'Q1', category: 'behavioral', selfGrade: 3 }],
      });
    assert.equal(badDuration.status, 400);

    const badEmpty = await agent
      .post('/api/mock-rounds')
      .set('X-Requested-With', 'launchpad')
      .send({ durationSec: 600, items: [] });
    assert.equal(badEmpty.status, 400);

    const good = await agent
      .post('/api/mock-rounds')
      .set('X-Requested-With', 'launchpad')
      .send({
        durationSec: 900,
        items: [
          { text: 'Tell me about a conflict.', category: 'behavioral', selfGrade: 3, notes: 'Used STAR' },
          { text: 'Explain event loop.', category: 'web', selfGrade: 4 },
        ],
      });
    assert.equal(good.status, 201);
    const id = good.body.mockRound._id;

    const list = await agent.get('/api/mock-rounds');
    assert.equal(list.body.items.length, 1);

    const userB = await createAuthenticatedAgent(app, {
      name: 'User B',
      email: 'mockb@example.com',
      password: 'Password123',
    });
    assert.equal((await userB.agent.get(`/api/mock-rounds/${id}`)).status, 404);
    assert.equal(
      (await userB.agent.delete(`/api/mock-rounds/${id}`).set('X-Requested-With', 'launchpad')).status,
      404
    );
  });

  it('includes resumes, questions, stories, and mockRounds in export and cascades deletion', async () => {
    await agent
      .post('/api/resumes')
      .set('X-Requested-With', 'launchpad')
      .send({ name: 'Default', content: 'Skills: Node.js' });
    await agent
      .post('/api/questions')
      .set('X-Requested-With', 'launchpad')
      .send({ text: 'What is a closure in JavaScript?', category: 'web' });
    await agent
      .post('/api/stories')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Led migration', situation: 'Legacy app' });
    await agent
      .post('/api/mock-rounds')
      .set('X-Requested-With', 'launchpad')
      .send({ durationSec: 600, items: [{ text: 'Q', category: 'hr', selfGrade: 3 }] });

    const exp = await agent.get('/api/export');
    const parsed = JSON.parse(exp.text);
    assert.equal(parsed.resumes.length, 1);
    assert.equal(parsed.questions.length, 1);
    assert.equal(parsed.stories.length, 1);
    assert.equal(parsed.mockRounds.length, 1);

    const del = await agent
      .delete('/api/me')
      .set('X-Requested-With', 'launchpad')
      .send({ password: 'Password123' });
    assert.equal(del.status, 200);

    assert.equal(await Resume.countDocuments({ userId: user._id }), 0);
    assert.equal(await Question.countDocuments({ userId: user._id }), 0);
    assert.equal(await Story.countDocuments({ userId: user._id }), 0);
    assert.equal(await MockRound.countDocuments({ userId: user._id }), 0);
  });
});
