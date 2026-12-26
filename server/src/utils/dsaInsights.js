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

function computeTopicAndWeeklyStats(problems, onDate, options = {}) {
  const topicMap = new Map();
  const diffTime = {
    easy: { sum: 0, count: 0 },
    medium: { sum: 0, count: 0 },
    hard: { sum: 0, count: 0 },
  };

  const currentWeekMonday = weekStartMonday(onDate);
  const weeklyBuckets = [];
  const weekIndexMap = new Map();
  for (let i = 7; i >= 0; i -= 1) {
    const weekStart = addDays(currentWeekMonday, -i * 7);
    weekIndexMap.set(weekStart, weeklyBuckets.length);
    weeklyBuckets.push({ weekStart, count: 0 });
  }

  for (const p of problems) {
    const timeMin = typeof p.timeSpentMin === 'number' ? p.timeSpentMin : 0;
    const lapses = p.review && typeof p.review.lapses === 'number' ? p.review.lapses : 0;

    if (diffTime[p.difficulty]) {
      diffTime[p.difficulty].sum += timeMin;
      diffTime[p.difficulty].count += 1;
    }

    if (p.solvedOn) {
      const wk = weekStartMonday(p.solvedOn);
      if (weekIndexMap.has(wk)) {
        weeklyBuckets[weekIndexMap.get(wk)].count += 1;
      }
    }

    if (Array.isArray(p.topics)) {
      for (const topic of p.topics) {
        if (!topicMap.has(topic)) {
          topicMap.set(topic, { problems: 0, lapses: 0, timeSum: 0 });
        }
        const entry = topicMap.get(topic);
        entry.problems += 1;
        entry.lapses += lapses;
        entry.timeSum += timeMin;
      }
    }
  }

  const topicTable = [...topicMap.entries()]
    .map(([topic, data]) => {
      const lapseRate = data.problems > 0 ? Number((data.lapses / data.problems).toFixed(2)) : 0;
      const avgTimeMin = data.problems > 0 ? Number((data.timeSum / data.problems).toFixed(1)) : 0;
      return {
        topic,
        problems: data.problems,
        lapses: data.lapses,
        lapseRate,
        avgTimeMin,
      };
    })
    .sort((a, b) => (b.problems !== a.problems ? b.problems - a.problems : a.topic.localeCompare(b.topic)));

  const weakTopics = topicTable
    .filter((t) => t.problems >= 3)
    .sort((a, b) => {
      if (b.lapseRate !== a.lapseRate) return b.lapseRate - a.lapseRate;
      if (b.avgTimeMin !== a.avgTimeMin) return b.avgTimeMin - a.avgTimeMin;
      return a.topic.localeCompare(b.topic);
    });

  const avgTimeByDifficulty = {};
  for (const d of DIFFICULTIES) {
    avgTimeByDifficulty[d] =
      diffTime[d].count > 0 ? Number((diffTime[d].sum / diffTime[d].count).toFixed(1)) : null;
  }

  const problemsThisWeek = weeklyBuckets[weeklyBuckets.length - 1]?.count || 0;
  const weeklyProblemsGoal = options.weeklyProblemsGoal || 0;
  const weeklyApplicationsGoal = options.weeklyApplicationsGoal || 0;
  const applicationsThisWeek = options.applicationsThisWeek || 0;

  return {
    topicTable,
    weakTopics,
    avgTimeByDifficulty,
    solvedPerWeek: weeklyBuckets,
    weeklyGoalProgress: {
      currentWeekStart: currentWeekMonday,
      problemsThisWeek,
      weeklyProblemsGoal,
      applicationsThisWeek,
      weeklyApplicationsGoal,
    },
  };
}

function computeDsaInsights(problems, onDate, options = {}) {
  return {
    ...computeStreaksAndHeatmap(problems, onDate),
    ...computeTopicAndWeeklyStats(problems, onDate, options),
  };
}

module.exports = {
  computeStreaksAndHeatmap,
  computeTopicAndWeeklyStats,
  computeDsaInsights,
};
