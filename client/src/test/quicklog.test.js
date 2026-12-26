import { describe, it, expect } from 'vitest';
import { parseQuickLog } from '../lib/quickLog';

describe('parseQuickLog', () => {
  it('parses full quick log string with platform, difficulty, topics, time, attempts, and help', () => {
    const res = parseQuickLog('two sum lc easy #array #hashmap 20m 2x help');
    expect(res.ok).toBe(true);
    expect(res.payload).toEqual({
      title: 'Two Sum',
      platform: 'leetcode',
      difficulty: 'easy',
      timeSpentMin: 20,
      attempts: 2,
      outcome: 'solved-with-help',
      topics: ['array', 'hashmap'],
    });
  });

  it('parses shorthand difficulty e/m/h, platform codes cf/gfg/hr, hours+mins, and tried', () => {
    const res1 = parseQuickLog('boredom cf m #dp 1h30m 3x tried');
    expect(res1.ok).toBe(true);
    expect(res1.payload).toMatchObject({
      title: 'Boredom',
      platform: 'codeforces',
      difficulty: 'medium',
      timeSpentMin: 90,
      attempts: 3,
      outcome: 'attempted',
      topics: ['dp'],
    });

    const res2 = parseQuickLog('kahn gfg h #graph 2h');
    expect(res2.ok).toBe(true);
    expect(res2.payload).toMatchObject({
      platform: 'gfg',
      difficulty: 'hard',
      timeSpentMin: 120,
    });

    const res3 = parseQuickLog('brackets hr e');
    expect(res3.ok).toBe(true);
    expect(res3.payload.platform).toBe('hackerrank');
    expect(res3.payload.difficulty).toBe('easy');
  });

  it('extracts platform and title slug from pasted URL', () => {
    const res = parseQuickLog('https://leetcode.com/problems/merge-k-sorted-lists/ h #heap');
    expect(res.ok).toBe(true);
    expect(res.payload).toMatchObject({
      title: 'Merge K Sorted Lists',
      platform: 'leetcode',
      difficulty: 'hard',
      topics: ['heap'],
      url: 'https://leetcode.com/problems/merge-k-sorted-lists/',
    });
  });

  it('deduplicates topics and caps at 8', () => {
    const res = parseQuickLog('test #a #a #b #c #d #e #f #g #h #i');
    expect(res.ok).toBe(true);
    expect(res.payload.topics).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  });

  it('returns clear errors for invalid time, invalid attempts, and missing title', () => {
    expect(parseQuickLog('two sum 700m').ok).toBe(false);
    expect(parseQuickLog('two sum 0x').ok).toBe(false);
    expect(parseQuickLog('two sum 51x').ok).toBe(false);
    expect(parseQuickLog('lc easy #dp').ok).toBe(false);
    expect(parseQuickLog('   ').empty).toBe(true);
  });
});
