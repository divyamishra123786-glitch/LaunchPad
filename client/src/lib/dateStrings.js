const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function localTodayDateString(now = new Date()) {
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseUtcDateMs(dateStr) {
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

export function formatUtcDateMs(ms) {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr, days) {
  const ms = parseUtcDateMs(dateStr);
  if (ms === null) throw new Error(`Invalid date string: ${dateStr}`);
  return formatUtcDateMs(ms + Number(days) * MS_PER_DAY);
}

export function diffDays(dateStrA, dateStrB) {
  const msA = parseUtcDateMs(dateStrA);
  const msB = parseUtcDateMs(dateStrB);
  if (msA === null || msB === null) {
    throw new Error(`Invalid date string: ${dateStrA}, ${dateStrB}`);
  }
  return Math.round((msA - msB) / MS_PER_DAY);
}
