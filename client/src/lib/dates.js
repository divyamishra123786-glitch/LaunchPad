const MS_PER_DAY = 24 * 60 * 60 * 1000;

const WEEKDAY_MAP = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function toDayStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getDaysLeft(dateInput, now = new Date()) {
  if (!dateInput) return null;
  const target = new Date(dateInput);
  if (Number.isNaN(target.getTime())) return null;

  const diffMs = toDayStart(target).getTime() - toDayStart(now).getTime();
  return Math.round(diffMs / MS_PER_DAY);
}

export function isUrgentDeadline(dateInput, now = new Date()) {
  const daysLeft = getDaysLeft(dateInput, now);
  return daysLeft !== null && daysLeft < 3;
}

export function formatDeadlineChip(dateInput, now = new Date()) {
  const daysLeft = getDaysLeft(dateInput, now);
  if (daysLeft === null) return null;

  if (daysLeft < 0) {
    return {
      label: `${Math.abs(daysLeft)}d overdue`,
      urgent: true,
      overdue: true,
      daysLeft,
    };
  }
  if (daysLeft === 0) {
    return {
      label: 'Due today',
      urgent: true,
      overdue: false,
      daysLeft,
    };
  }
  return {
    label: `${daysLeft}d left`,
    urgent: daysLeft < 3,
    overdue: false,
    daysLeft,
  };
}

export function formatRelativeTime(dateInput, now = new Date()) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toISOString().slice(0, 10);
}

export function formatDateShort(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().slice(0, 10);
}

export function toDateInputValue(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * Parse a deadline token from the quick-add bar:
 * - YYYY-MM-DD (strict calendar check)
 * - +Nd (e.g. +7d)
 * - weekday name (e.g. fri, monday)
 * Returns a Date (UTC noon to avoid timezone day-shift) or null if invalid.
 */
export function parseDeadlineToken(rawToken, now = new Date()) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const token = rawToken.trim().toLowerCase();

  // Strict YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(token);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const candidate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    if (
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month - 1 ||
      candidate.getUTCDate() !== day
    ) {
      return null;
    }
    return candidate;
  }

  // Relative +Nd
  const relMatch = /^\+(\d+)d$/.exec(token);
  if (relMatch) {
    const offsetDays = Number(relMatch[1]);
    if (offsetDays > 3650) return null;
    const base = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0)
    );
    base.setUTCDate(base.getUTCDate() + offsetDays);
    return base;
  }

  // Weekday name (next occurrence, 1..7 days ahead)
  if (Object.prototype.hasOwnProperty.call(WEEKDAY_MAP, token)) {
    const targetDay = WEEKDAY_MAP[token];
    const currentDay = now.getDay();
    let delta = (targetDay - currentDay + 7) % 7;
    if (delta === 0) delta = 7;
    const base = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0)
    );
    base.setUTCDate(base.getUTCDate() + delta);
    return base;
  }

  return null;
}

export function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
