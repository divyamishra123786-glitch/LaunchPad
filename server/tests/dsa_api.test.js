const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupDatabase,
  clearDatabase,
  teardownDatabase,
  createAuthenticatedAgent,
} = require('./helpers');
const { Problem } = require('../src/models/Problem');
const { todayUtcDateString, addDays } = require('../src/utils/dateStrings');
const { computeDsaInsights } = require('../src/utils/dsaInsights');
const app = require('../src/app');

describe('DSA API, Insights, Goals & Ownership', () => {
  let agent;
  let user;

  before(async () => {
    await setupDatabase(app);
  });

  beforeEach(async () => {
    await clearDatabase();
    const auth = await createAuthenticatedAgent(app, {
      name: 'DSA Tester',
      email: 'dsa@example.com',
      password: 'Password123',
    });
    agent = auth.agent;
    user = auth.user;
  });

  after(async () => {
    await teardownDatabase();
  });

  it('creates a problem, sets initial review, and detects duplicates with 409 + existingId', async () => {
    const today = todayUtcDateString();
    const res1 = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Two Sum',
        platform: 'leetcode',
        difficulty: 'easy',
        topics: ['Array', 'HashMap'],
        timeSpentMin: 15,
        outcome: 'solved',
        solvedOn: today,
      });

    assert.equal(res1.status, 201);
    assert.deepEqual(res1.body.problem.topics, ['array', 'hashmap']);
    assert.equal(res1.body.problem.review.step, 0);
    assert.equal(res1.body.problem.review.nextReviewOn, addDays(today, 1));

    const dupRes = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: '  two   sum ',
        platform: 'leetcode',
        difficulty: 'easy',
      });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.error.code, 'DUPLICATE_PROBLEM');
    assert.equal(dupRes.body.error.existingId, res1.body.problem._id);

    const allowRes = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Two Sum',
        platform: 'leetcode',
        allowDuplicate: true,
      });
    assert.equal(allowRes.status, 201);
  });

  it('rejects solvedOn more than 1 day in future and review on outside +/-1 day window', async () => {
    const today = todayUtcDateString();
    const tooFuture = addDays(today, 2);

    const badCreate = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Future Problem', solvedOn: tooFuture });
    assert.equal(badCreate.status, 400);

    const created = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Valid Problem', solvedOn: today });
    const id = created.body.problem._id;

    const badReviewDate = await agent
      .post(`/api/dsa/problems/${id}/review`)
      .set('X-Requested-With', 'launchpad')
      .send({ grade: 'good', on: addDays(today, 3) });
    assert.equal(badReviewDate.status, 400);
  });

  it('filters problems with regex-escaped search, topic, difficulty, and semantic difficulty sort', async () => {
    const today = todayUtcDateString();
    await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'C++ Regex (Test).*',
        platform: 'codeforces',
        difficulty: 'hard',
        topics: ['string'],
        solvedOn: today,
      });
    await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Easy Array',
        platform: 'leetcode',
        difficulty: 'easy',
        topics: ['array'],
        solvedOn: today,
      });
    await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({
        title: 'Medium Graph',
        platform: 'leetcode',
        difficulty: 'medium',
        topics: ['graph'],
        solvedOn: today,
      });

    const searchRes = await agent.get('/api/dsa/problems?q=(Test).*');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.total, 1);
    assert.equal(searchRes.body.items[0].title, 'C++ Regex (Test).*');

    const sortRes = await agent.get('/api/dsa/problems?sort=difficulty&order=asc');
    assert.deepEqual(
      sortRes.body.items.map((p) => p.difficulty),
      ['easy', 'medium', 'hard']
    );
  });

  it('PATCH rejects review field changes and updates allowed fields', async () => {
    const created = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Coin Change', difficulty: 'medium' });
    const id = created.body.problem._id;

    const badPatch = await agent
      .patch(`/api/dsa/problems/${id}`)
      .set('X-Requested-With', 'launchpad')
      .send({ review: { step: 5 } });
    assert.equal(badPatch.status, 400);

    const okPatch = await agent
      .patch(`/api/dsa/problems/${id}`)
      .set('X-Requested-With', 'launchpad')
      .send({ approach: 'Bottom-up DP', timeComplexity: 'O(n*amount)' });
    assert.equal(okPatch.status, 200);
    assert.equal(okPatch.body.problem.approach, 'Bottom-up DP');
  });

  it('reviews and resets schedule, capping reviewHistory at 100 entries', async () => {
    const today = todayUtcDateString();
    const doc = await Problem.create({
      userId: user._id,
      title: 'History Cap Test',
      normalizedTitle: 'history cap test',
      platform: 'leetcode',
      solvedOn: addDays(today, -120),
      review: { step: 0, nextReviewOn: today, lapses: 0 },
      reviewHistory: Array.from({ length: 100 }, (_, i) => ({
        on: addDays(today, -100 + i),
        grade: 'good',
        stepBefore: 0,
        stepAfter: 1,
      })),
    });

    const rev = await agent
      .post(`/api/dsa/problems/${doc._id}/review`)
      .set('X-Requested-With', 'launchpad')
      .send({ grade: 'easy', on: today });
    assert.equal(rev.status, 200);
    assert.equal(rev.body.problem.review.step, 2);
    assert.equal(rev.body.problem.reviewHistory.length, 100);
    assert.equal(rev.body.problem.reviewHistory[99].grade, 'easy');

    const reset = await agent
      .post(`/api/dsa/problems/${doc._id}/reset-review`)
      .set('X-Requested-With', 'launchpad');
    assert.equal(reset.status, 200);
    assert.equal(reset.body.problem.review.step, 0);
    assert.equal(reset.body.problem.review.lapses, 0);
    assert.equal(reset.body.problem.review.nextReviewOn, addDays(today, 1));
  });

  it('due endpoint orders by daysOverdue desc then difficulty desc with interval previews', async () => {
    const today = todayUtcDateString();
    await Problem.insertMany([
      {
        userId: user._id,
        title: 'Due Today Easy',
        normalizedTitle: 'due today easy',
        difficulty: 'easy',
        solvedOn: addDays(today, -1),
        review: { step: 0, nextReviewOn: today, lapses: 0 },
      },
      {
        userId: user._id,
        title: 'Overdue 3d Medium',
        normalizedTitle: 'overdue 3d medium',
        difficulty: 'medium',
        solvedOn: addDays(today, -5),
        review: { step: 1, nextReviewOn: addDays(today, -3), lapses: 0 },
      },
      {
        userId: user._id,
        title: 'Overdue 3d Hard',
        normalizedTitle: 'overdue 3d hard',
        difficulty: 'hard',
        solvedOn: addDays(today, -5),
        review: { step: 0, nextReviewOn: addDays(today, -3), lapses: 0 },
      },
      {
        userId: user._id,
        title: 'Future Not Due',
        normalizedTitle: 'future not due',
        difficulty: 'hard',
        solvedOn: today,
        review: { step: 0, nextReviewOn: addDays(today, 5), lapses: 0 },
      },
    ]);

    const res = await agent.get(`/api/dsa/due?on=${today}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.dueCount, 3);
    assert.equal(res.body.overdueCount, 2);
    assert.deepEqual(
      res.body.items.map((i) => i.problem.title),
      ['Overdue 3d Hard', 'Overdue 3d Medium', 'Due Today Easy']
    );
    assert.deepEqual(res.body.items[0].intervals, {
      again: 1,
      hard: 1,
      good: 3,
      easy: 7,
    });
  });

  it('computes streaks (alive through yesterday when today empty, gaps, longest vs current)', () => {
    const onDate = '2026-06-15';
    const problems = [
      // Run of 4 days: June 1..4
      { solvedOn: '2026-06-01', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', topics: [], reviewHistory: [] },
      { solvedOn: '2026-06-02', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', topics: [], reviewHistory: [] },
      { solvedOn: '2026-06-03', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', topics: [], reviewHistory: [] },
      { solvedOn: '2026-06-04', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', topics: [], reviewHistory: [] },
      // Gap on June 5..12
      // Current streak of 2 days ending yesterday (June 13..14), today June 15 empty
      {
        solvedOn: '2026-06-13',
        difficulty: 'medium',
        platform: 'leetcode',
        outcome: 'solved',
        topics: [],
        reviewHistory: [{ on: '2026-06-14', grade: 'good', stepBefore: 0, stepAfter: 1 }],
      },
    ];

    const insights = computeDsaInsights(problems, onDate);
    assert.equal(insights.longestStreak, 4);
    assert.equal(insights.currentStreak, 2);
    assert.equal(insights.dailyCounts.length, 365);

    // If today also has a solve, currentStreak becomes 3
    const withToday = computeDsaInsights(
      [
        ...problems,
        { solvedOn: '2026-06-15', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', topics: [], reviewHistory: [] },
      ],
      onDate
    );
    assert.equal(withToday.currentStreak, 3);
  });

  it('computes insights on hand-verified fixture and handles empty data', async () => {
    const emptyRes = await agent.get('/api/dsa/insights');
    assert.equal(emptyRes.status, 200);
    assert.equal(emptyRes.body.totalProblems, 0);
    assert.equal(emptyRes.body.currentStreak, 0);
    assert.equal(emptyRes.body.longestStreak, 0);
    assert.deepEqual(emptyRes.body.weakTopics, []);
    assert.equal(emptyRes.body.solvedPerWeek.length, 8);

    const onDate = '2026-06-15'; // Monday
    const fixture = [
      { solvedOn: '2026-06-15', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', timeSpentMin: 10, topics: ['dp', 'array'], review: { lapses: 1 }, reviewHistory: [] },
      { solvedOn: '2026-06-15', difficulty: 'medium', platform: 'leetcode', outcome: 'solved', timeSpentMin: 20, topics: ['dp'], review: { lapses: 2 }, reviewHistory: [] },
      { solvedOn: '2026-06-10', difficulty: 'hard', platform: 'gfg', outcome: 'attempted', timeSpentMin: 30, topics: ['dp'], review: { lapses: 0 }, reviewHistory: [] },
      { solvedOn: '2026-06-09', difficulty: 'easy', platform: 'leetcode', outcome: 'solved', timeSpentMin: 10, topics: ['array'], review: { lapses: 0 }, reviewHistory: [] },
    ];

    const res = computeDsaInsights(fixture, onDate, {
      weeklyProblemsGoal: 10,
      weeklyApplicationsGoal: 5,
      applicationsThisWeek: 3,
    });
    assert.equal(res.avgTimeByDifficulty.easy, 10);
    assert.equal(res.avgTimeByDifficulty.medium, 20);
    assert.equal(res.avgTimeByDifficulty.hard, 30);
    // dp has 3 problems, 3 lapses -> lapseRate = 1.0; array has 2 problems (< 3)
    assert.equal(res.weakTopics.length, 1);
    assert.equal(res.weakTopics[0].topic, 'dp');
    assert.equal(res.weakTopics[0].lapseRate, 1);
    assert.equal(res.solvedPerWeek[7].weekStart, '2026-06-15');
    assert.equal(res.solvedPerWeek[7].count, 2);
    assert.equal(res.solvedPerWeek[6].count, 2);
    assert.equal(res.weeklyGoalProgress.problemsThisWeek, 2);
    assert.equal(res.weeklyGoalProgress.applicationsThisWeek, 3);
  });

  it('isolates problems between users (404, absent from list, due, insights, export)', async () => {
    const userB = await createAuthenticatedAgent(app, {
      name: 'User B',
      email: 'dsab@example.com',
      password: 'Password123',
    });

    const created = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Secret Problem', outcome: 'attempted' });
    const id = created.body.problem._id;

    assert.equal((await userB.agent.get(`/api/dsa/problems/${id}`)).status, 404);
    assert.equal(
      (
        await userB.agent
          .patch(`/api/dsa/problems/${id}`)
          .set('X-Requested-With', 'launchpad')
          .send({ title: 'Hacked' })
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .delete(`/api/dsa/problems/${id}`)
          .set('X-Requested-With', 'launchpad')
      ).status,
      404
    );
    assert.equal(
      (
        await userB.agent
          .post(`/api/dsa/problems/${id}/review`)
          .set('X-Requested-With', 'launchpad')
          .send({ grade: 'good' })
      ).status,
      404
    );

    assert.equal((await userB.agent.get('/api/dsa/problems')).body.total, 0);
    assert.equal((await userB.agent.get('/api/dsa/due')).body.dueCount, 0);
    assert.equal((await userB.agent.get('/api/dsa/insights')).body.totalProblems, 0);
    assert.equal(JSON.parse((await userB.agent.get('/api/export')).text).problems.length, 0);
  });

  it('updates weekly goals, includes problems in export, and deletes them on DELETE /api/me', async () => {
    const badGoals = await agent
      .patch('/api/me/goals')
      .set('X-Requested-With', 'launchpad')
      .send({ weeklyProblems: 101 });
    assert.equal(badGoals.status, 400);

    const goalsRes = await agent
      .patch('/api/me/goals')
      .set('X-Requested-With', 'launchpad')
      .send({ weeklyApplications: 7, weeklyProblems: 14 });
    assert.equal(goalsRes.status, 200);
    assert.deepEqual(goalsRes.body.user.goals, {
      weeklyApplications: 7,
      weeklyProblems: 14,
    });

    const meRes = await agent.get('/api/auth/me');
    assert.deepEqual(meRes.body.user.goals, {
      weeklyApplications: 7,
      weeklyProblems: 14,
    });

    await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Exportable Problem' });

    const exportRes = await agent.get('/api/export');
    const exported = JSON.parse(exportRes.text);
    assert.equal(exported.problems.length, 1);
    assert.equal(exported.problems[0].title, 'Exportable Problem');

    const delRes = await agent
      .delete('/api/me')
      .set('X-Requested-With', 'launchpad')
      .send({ password: 'Password123' });
    assert.equal(delRes.status, 200);
    assert.equal(await Problem.countDocuments({ userId: user._id }), 0);
  });

  it('enforces per-user limit of 5000 problems', async () => {
    const today = todayUtcDateString();
    const docs = Array.from({ length: 5000 }, (_, i) => ({
      userId: user._id,
      title: `Problem ${i}`,
      normalizedTitle: `problem ${i}`,
      platform: 'leetcode',
      solvedOn: today,
      review: { step: 0, nextReviewOn: addDays(today, 1), lapses: 0 },
    }));
    await Problem.insertMany(docs);

    const res = await agent
      .post('/api/dsa/problems')
      .set('X-Requested-With', 'launchpad')
      .send({ title: 'Problem 5001' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'LIMIT_EXCEEDED');
  });
});
