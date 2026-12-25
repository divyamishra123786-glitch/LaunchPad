import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiRequest, ApiError, setUnauthorizedHandler } from '../api/client';
import {
  getDaysLeft,
  isUrgentDeadline,
  formatDeadlineChip,
  parseDeadlineToken,
  isSafeHttpUrl,
} from '../lib/dates';

describe('apiRequest', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setUnauthorizedHandler(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('sends credentials, X-Requested-With: launchpad, and JSON Content-Type for bodies', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: true }),
    });

    const data = await apiRequest('/api/applications', {
      method: 'POST',
      body: { company: 'Acme', role: 'SWE' },
    });

    expect(data).toEqual({ ok: true });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/applications',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({
          'X-Requested-With': 'launchpad',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ company: 'Acme', role: 'SWE' }),
      })
    );
  });

  it('maps API error responses into ApiError', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'VALIDATION_ERROR', message: 'Company is required' },
      }),
    });

    await expect(apiRequest('/api/applications')).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Company is required',
    });
  });

  it('triggers unauthorizedHandler on 401 unless skipped', async () => {
    const onUnauth = vi.fn();
    setUnauthorizedHandler(onUnauth);

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
      }),
    });

    await expect(apiRequest('/api/applications')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauth).toHaveBeenCalledTimes(1);

    await expect(
      apiRequest('/api/auth/me', { skipUnauthorizedHandler: true })
    ).rejects.toBeInstanceOf(ApiError);
    expect(onUnauth).toHaveBeenCalledTimes(1);
  });

  it('maps network failures to NETWORK_ERROR', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiRequest('/api/applications')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });
});

describe('date utilities', () => {
  const fixedNow = new Date(2026, 0, 5, 10, 0, 0); // Monday, Jan 5, 2026

  it('computes daysLeft and urgency correctly', () => {
    expect(getDaysLeft('2026-01-05T12:00:00Z', fixedNow)).toBe(0);
    expect(getDaysLeft('2026-01-07T12:00:00Z', fixedNow)).toBe(2);
    expect(getDaysLeft('2026-01-10T12:00:00Z', fixedNow)).toBe(5);
    expect(getDaysLeft('2026-01-03T12:00:00Z', fixedNow)).toBe(-2);

    expect(isUrgentDeadline('2026-01-07T12:00:00Z', fixedNow)).toBe(true);
    expect(isUrgentDeadline('2026-01-08T12:00:00Z', fixedNow)).toBe(false);
    expect(isUrgentDeadline('2026-01-03T12:00:00Z', fixedNow)).toBe(true);
  });

  it('formats deadline chips for overdue, due today, and upcoming', () => {
    expect(formatDeadlineChip('2026-01-03T12:00:00Z', fixedNow)).toMatchObject({
      label: '2d overdue',
      urgent: true,
      overdue: true,
    });
    expect(formatDeadlineChip('2026-01-05T12:00:00Z', fixedNow)).toMatchObject({
      label: 'Due today',
      urgent: true,
      overdue: false,
    });
    expect(formatDeadlineChip('2026-01-12T12:00:00Z', fixedNow)).toMatchObject({
      label: '7d left',
      urgent: false,
      overdue: false,
    });
  });

  it('parses YYYY-MM-DD, +Nd, and weekday tokens while rejecting invalid dates', () => {
    const exact = parseDeadlineToken('2026-02-15', fixedNow);
    expect(exact?.toISOString().slice(0, 10)).toBe('2026-02-15');

    expect(parseDeadlineToken('2026-02-30', fixedNow)).toBeNull();
    expect(parseDeadlineToken('2026-13-01', fixedNow)).toBeNull();

    const plus7 = parseDeadlineToken('+7d', fixedNow);
    expect(plus7?.toISOString().slice(0, 10)).toBe('2026-01-12');

    // Jan 5, 2026 is Monday -> Friday is Jan 9, 2026
    const fri = parseDeadlineToken('fri', fixedNow);
    expect(fri?.toISOString().slice(0, 10)).toBe('2026-01-09');
  });

  it('validates safe http/https URLs only', () => {
    expect(isSafeHttpUrl('https://stripe.com/jobs')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
  });
});
