import { describe, it, expect } from 'vitest';
import { parseQuickAdd } from '../lib/quickAdd';
import {
  groupByStatus,
  applyOptimisticMove,
  rollbackMove,
  getAdjacentStatus,
} from '../lib/boardLogic';

describe('parseQuickAdd', () => {
  const fixedNow = new Date(2026, 0, 5, 10, 0, 0); // Monday, Jan 5, 2026

  it('parses company - role with tags, priority, and exact deadline', () => {
    const res = parseQuickAdd(
      'Acme - SDE Intern #remote #backend !high @2026-01-15',
      fixedNow
    );
    expect(res.ok).toBe(true);
    expect(res.payload).toMatchObject({
      company: 'Acme',
      role: 'SDE Intern',
      priority: 'high',
      status: 'wishlist',
      tags: ['remote', 'backend'],
    });
    expect(res.payload.deadline.slice(0, 10)).toBe('2026-01-15');
  });

  it('parses em-dash separator and relative +7d deadline', () => {
    const res = parseQuickAdd('Stripe — New Grad SWE !low @+7d', fixedNow);
    expect(res.ok).toBe(true);
    expect(res.payload.company).toBe('Stripe');
    expect(res.payload.role).toBe('New Grad SWE');
    expect(res.payload.priority).toBe('low');
    expect(res.payload.deadline.slice(0, 10)).toBe('2026-01-12');
  });

  it('parses Role @ Company separator and weekday deadline', () => {
    const res = parseQuickAdd('Backend Intern @ Vercel #NextJS @fri', fixedNow);
    expect(res.ok).toBe(true);
    expect(res.payload.company).toBe('Vercel');
    expect(res.payload.role).toBe('Backend Intern');
    expect(res.payload.tags).toEqual(['nextjs']);
    expect(res.payload.deadline.slice(0, 10)).toBe('2026-01-09');
  });

  it('deduplicates tags and lowercases them', () => {
    const res = parseQuickAdd('Acme - SWE #Backend #backend #API', fixedNow);
    expect(res.ok).toBe(true);
    expect(res.payload.tags).toEqual(['backend', 'api']);
  });

  it('returns clear error for invalid date', () => {
    const res = parseQuickAdd('Acme - SWE @2026-02-30', fixedNow);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Invalid date/i);
  });

  it('returns clear error when role is missing', () => {
    const res = parseQuickAdd('Acme', fixedNow);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/company and role/i);
  });

  it('marks empty input as empty without error', () => {
    const res = parseQuickAdd('   ', fixedNow);
    expect(res.ok).toBe(false);
    expect(res.empty).toBe(true);
  });
});

describe('boardLogic', () => {
  const sampleApps = [
    { _id: '1', company: 'Acme', role: 'SWE', status: 'wishlist', stageHistory: [] },
    { _id: '2', company: 'Beta', role: 'Intern', status: 'applied', stageHistory: [] },
  ];

  it('groups applications by status into all 7 columns', () => {
    const grouped = groupByStatus(sampleApps);
    expect(grouped.wishlist).toHaveLength(1);
    expect(grouped.applied).toHaveLength(1);
    expect(grouped.oa).toHaveLength(0);
    expect(grouped.interview).toHaveLength(0);
    expect(grouped.offer).toHaveLength(0);
    expect(grouped.rejected).toHaveLength(0);
    expect(grouped.withdrawn).toHaveLength(0);
  });

  it('applies optimistic move and rolls back on failure', () => {
    const { next, previousStatus, changed } = applyOptimisticMove(sampleApps, '1', 'interview');
    expect(changed).toBe(true);
    expect(previousStatus).toBe('wishlist');
    expect(next.find((a) => a._id === '1').status).toBe('interview');

    const reverted = rollbackMove(next, sampleApps[0]);
    expect(reverted.find((a) => a._id === '1').status).toBe('wishlist');
  });

  it('does nothing on same-column drop', () => {
    const { next, changed } = applyOptimisticMove(sampleApps, '1', 'wishlist');
    expect(changed).toBe(false);
    expect(next).toBe(sampleApps);
  });

  it('computes adjacent statuses for keyboard moves', () => {
    expect(getAdjacentStatus('wishlist', 'left')).toBeNull();
    expect(getAdjacentStatus('wishlist', 'right')).toBe('applied');
    expect(getAdjacentStatus('applied', 'left')).toBe('wishlist');
    expect(getAdjacentStatus('withdrawn', 'right')).toBeNull();
  });
});
