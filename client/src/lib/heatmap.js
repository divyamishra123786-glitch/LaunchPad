import { addDays, parseUtcDateMs } from './dateStrings';

export function getIntensityLevel(count) {
  if (!count || count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

/**
 * Build a 53-week by 7-day (Monday-Sunday) heatmap grid ending on `onDate`.
 */
export function buildHeatmapGrid(dailyCounts = [], onDate) {
  const map = new Map();
  let totalActivities = 0;
  let activeDays = 0;

  for (const item of dailyCounts) {
    map.set(item.date, item);
    if (item.count > 0) {
      totalActivities += item.count;
      activeDays += 1;
    }
  }

  // Find Monday 52 weeks before the week containing `onDate`
  const onMs = parseUtcDateMs(onDate);
  const dow = onMs !== null ? new Date(onMs).getUTCDay() : 1; // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const currentWeekMonday = addDays(onDate, offsetToMonday);
  const gridStartMonday = addDays(currentWeekMonday, -52 * 7);

  const weeks = [];
  for (let w = 0; w < 53; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(gridStartMonday, w * 7 + d);
      const entry = map.get(date) || { date, solves: 0, reviews: 0, count: 0 };
      days.push({
        date,
        solves: entry.solves,
        reviews: entry.reviews,
        count: entry.count,
        level: getIntensityLevel(entry.count),
        isToday: date === onDate,
        inFuture: date > onDate,
      });
    }
    weeks.push(days);
  }

  return {
    weeks,
    totalActivities,
    activeDays,
  };
}

export function buildHeatmapSummary({ totalActivities, activeDays }, currentStreak, longestStreak) {
  return `${totalActivities} solves and reviews across ${activeDays} active days in the last year. Current streak: ${currentStreak} days. Longest streak: ${longestStreak} days.`;
}
