const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Parse a YYYY-MM-DD string into UTC epoch milliseconds (midnight UTC)
 * after verifying strict calendar validity (e.g. rejects 2026-02-30).
 */
function parseUtcDateMs(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = DATE_RE.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const ms = Date.UTC(year, month - 1, day);
  const d = new Date(ms);
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

function isValidDateString(dateStr) {
  return parseUtcDateMs(dateStr) !== null;
}

function formatUtcDateMs(ms) {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Add `days` (positive, zero, or negative integer) to a YYYY-MM-DD string using UTC math.
 */
function addDays(dateStr, days) {
  const ms = parseUtcDateMs(dateStr);
  if (ms === null) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return formatUtcDateMs(ms + Number(days) * MS_PER_DAY);
}

/**
 * Signed difference in days: (a - b) in whole days using UTC math.
 */
function diffDays(dateStrA, dateStrB) {
  const msA = parseUtcDateMs(dateStrA);
  const msB = parseUtcDateMs(dateStrB);
  if (msA === null || msB === null) {
    throw new Error(`Invalid date string in diffDays: ${dateStrA}, ${dateStrB}`);
  }
  return Math.round((msA - msB) / MS_PER_DAY);
}

/**
 * Return the Monday (YYYY-MM-DD) of the week containing `dateStr`.
 */
function weekStartMonday(dateStr) {
  const ms = parseUtcDateMs(dateStr);
  if (ms === null) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const dayOfWeek = new Date(ms).getUTCDay(); // 0=Sun, 1=Mon, ...
  const offset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return formatUtcDateMs(ms + offset * MS_PER_DAY);
}

function todayUtcDateString(now = new Date()) {
  return formatUtcDateMs(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

/**
 * Verify a client-supplied YYYY-MM-DD date is within +/- 1 day of the server's UTC date.
 */
function isWithinOneDayOfServer(clientDateStr, now = new Date()) {
  if (!isValidDateString(clientDateStr)) return false;
  const serverToday = todayUtcDateString(now);
  const delta = Math.abs(diffDays(clientDateStr, serverToday));
  return delta <= 1;
}

module.exports = {
  isValidDateString,
  parseUtcDateMs,
  formatUtcDateMs,
  addDays,
  diffDays,
  weekStartMonday,
  todayUtcDateString,
  isWithinOneDayOfServer,
};
