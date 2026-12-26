const { PLATFORMS, DIFFICULTIES, OUTCOMES } = require('../models/Problem');
const { addDays, diffDays, weekStartMonday } = require('./dateStrings');

/**
 * Compute daily activity counts (last 365 days), streaks, and category totals.
 */
function computeStreaksAndHeatmap(problems, onDate) {
  const activityMap = new Map();

  function ensureDay(dateStr) {
    if (!activityMap.has(dateStr)) {
      activityMap.set(dateStr, { solves: 0, reviews: 0 });
    }
    return activityMap.get(dateStr);
  }

  for (const p of problems) {
    if (p.solvedOn) {
      ensureDay(p.solvedOn).solves += 1;
    }
    if (Array.isArray(p.reviewHistory)) {
      for (const h of p.reviewHistory) {
        if (h.on) {
          ensureDay(h.on).reviews += 1;
        }
      }
    }
  }

  const dailyCounts = [];
  const startDate = addDays(onDate, -364);
  for (let i = 0; i < 365; i += 1) {
    const date = addDays(startDate, i);
    const entry = activityMap.get(date) || { solves: 0, reviews: 0 };
    dailyCounts.push({
      date,
      solves: entry.solves,
      reviews: entry.reviews,
      count: entry.solves + entry.reviews,
    });
  }

  // Active dates sorted ascending for longest streak
  const activeDates = [...activityMap.entries()]
    .filter(([, val]) => val.solves + val.reviews > 0)
    .map(([d]) => d)
    .sort();

  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < activeDates.length; i += 1) {
    if (i === 0) {
      run = 1;
    } else if (diffDays(activeDates[i], activeDates[i - 1]) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  // Current streak: stays alive through yesterday if today has no activity yet
  const activeSet = new Set(activeDates);
  let cursor = activeSet.has(onDate) ? onDate : addDays(onDate, -1);
  let currentStreak = 0;
  while (activeSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  const byDifficulty = {};
  for (const d of DIFFICULTIES) byDifficulty[d] = 0;
  const byPlatform = {};
  for (const pl of PLATFORMS) byPlatform[pl] = 0;
  const byOutcome = {};
  for (const o of OUTCOMES) byOutcome[o] = 0;

  for (const p of problems) {
    if (byDifficulty[p.difficulty] !== undefined) byDifficulty[p.difficulty] += 1;
    if (byPlatform[p.platform] !== undefined) byPlatform[p.platform] += 1;
    if (byOutcome[p.outcome] !== undefined) byOutcome[p.outcome] += 1;
  }

  return {
    totalProblems: problems.length,
    dailyCounts,
    currentStreak,
    longestStreak,
    byDifficulty,
    byPlatform,
    byOutcome,
  };
}

function computeDsaInsights(problems, onDate) {
  return computeStreaksAndHeatmap(problems, onDate);
}

module.exports = {
  computeStreaksAndHeatmap,
  computeDsaInsights,
};
