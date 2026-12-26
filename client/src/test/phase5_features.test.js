import { describe, it, expect } from 'vitest';
import { isApiPath, shouldCacheRequest } from '../lib/swCacheRules';
import { computeWeeklyReview, formatWeeklyReviewText } from '../lib/weeklyReview';
import { filterCommands, BASE_COMMANDS } from '../lib/commandPalette';

describe('service worker cache rules', () => {
  const origin = 'https://launchpad.app';

  it('identifies /api and /health as non-cacheable API paths', () => {
    expect(isApiPath('/api/applications')).toBe(true);
    expect(isApiPath('/api')).toBe(true);
    expect(isApiPath('/health')).toBe(true);
    expect(isApiPath('/assets/index-123.js')).toBe(false);
  });

  it('never caches /api responses, non-GET requests, or cross-origin URLs', () => {
    expect(shouldCacheRequest('https://launchpad.app/api/auth/me', 'GET', origin)).toBe(false);
    expect(shouldCacheRequest('https://launchpad.app/api/export', 'GET', origin)).toBe(false);
    expect(shouldCacheRequest('https://launchpad.app/health', 'GET', origin)).toBe(false);
    expect(shouldCacheRequest('https://launchpad.app/assets/app.js', 'POST', origin)).toBe(false);
    expect(shouldCacheRequest('https://evil.example/assets/app.js', 'GET', origin)).toBe(false);
  });

  it('caches versioned shell assets and offline fallback', () => {
    expect(shouldCacheRequest('https://launchpad.app/assets/index-abc.js', 'GET', origin)).toBe(true);
    expect(shouldCacheRequest('https://launchpad.app/offline.html', 'GET', origin)).toBe(true);
    expect(shouldCacheRequest('https://launchpad.app/manifest.webmanifest', 'GET', origin)).toBe(true);
    expect(shouldCacheRequest('https://launchpad.app/icon.svg', 'GET', origin)).toBe(true);
  });
});

describe('weekly review deterministic computation', () => {
  it('computes 7-day counts, goal progress, and rule-based suggestions', () => {
    const now = new Date('2026-05-10T12:00:00.000Z');
    const review = computeWeeklyReview({
      now,
      user: { goals: { weeklyApplications: 5, weeklyProblems: 10 } },
      applications: [
        {
          createdAt: '2026-05-08T10:00:00.000Z',
          stageHistory: [
            { status: 'applied', at: '2026-05-08T10:00:00.000Z' },
            { status: 'offer', at: '2026-05-09T10:00:00.000Z' },
          ],
        },
        {
          createdAt: '2026-04-01T10:00:00.000Z',
          stageHistory: [{ status: 'wishlist', at: '2026-04-01T10:00:00.000Z' }],
        },
      ],
      problems: [
        {
          solvedOn: '2026-05-09',
          reviewHistory: [{ on: '2026-05-10', grade: 'good' }],
        },
      ],
      mockRounds: [{ startedAt: '2026-05-09T15:00:00.000Z' }],
      insights: {
        weakTopics: [{ topic: 'graphs', problems: 4, lapseRate: 0.5, avgTimeMin: 35 }],
      },
      upcoming: [
        { reason: 'follow-up', company: 'Acme', daysLeft: -2 },
        { reason: 'round', company: 'Beta', roundName: 'System Design', daysLeft: 3 },
      ],
    });

    expect(review.summary).toEqual({
      appsAdded: 1,
      appsMoved: 1,
      offers: 1,
      problemsSolved: 1,
      reviewsDone: 1,
      mockRounds: 1,
    });
    expect(review.goals.applications.pct).toBe(20);
    expect(review.goals.problems.pct).toBe(10);
    expect(review.suggestions.map((s) => s.id)).toEqual([
      'overdue-followups',
      'weakest-topic',
      'upcoming-rounds',
    ]);

    const text = formatWeeklyReviewText(review);
    expect(text).toContain('LaunchPad Weekly Review (2026-05-04 to 2026-05-10)');
    expect(text).toContain('graphs');
    expect(text).toContain('Beta (System Design)');
  });
});

describe('command palette filter', () => {
  it('filters commands by multiple terms across label, group, and keywords', () => {
    const res = filterCommands('dsa review', BASE_COMMANDS);
    expect(res.length).toBe(0);

    const dsaRes = filterCommands('dsa', BASE_COMMANDS);
    expect(dsaRes.some((c) => c.target === '/dsa')).toBe(true);

    const themeRes = filterCommands('dark theme', BASE_COMMANDS);
    expect(themeRes).toHaveLength(1);
    expect(themeRes[0].action).toBe('toggleTheme');
  });
});
