const { STATUSES } = require('../models/Application');

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_WEEK = 7 * MS_PER_DAY;
const FUNNEL_STAGES = ['applied', 'oa', 'interview', 'offer'];

function pct(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(1));
}

/**
 * Get the Monday 00:00:00.000 UTC of the week containing `date`.
 */
function getUtcWeekStart(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday, 1 = Monday, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return d;
}

/**
 * Compute application statistics, stage funnel, average days from applied to next stage,
 * weekly creation counts (last 8 weeks), and top 5 tags.
 */
function computeApplicationStats(applications, now = new Date()) {
  const byStatus = {};
  for (const status of STATUSES) {
    byStatus[status] = 0;
  }

  const funnelCounts = {
    applied: 0,
    oa: 0,
    interview: 0,
    offer: 0,
  };

  let responseDaysSum = 0;
  let responseDaysCount = 0;

  const tagCounts = new Map();

  // Build 8 weekly buckets ending with the current week
  const currentWeekStart = getUtcWeekStart(now);
  const weeklyBuckets = [];
  for (let i = 7; i >= 0; i -= 1) {
    const start = new Date(currentWeekStart.getTime() - i * MS_PER_WEEK);
    const end = new Date(start.getTime() + MS_PER_WEEK);
    weeklyBuckets.push({
      weekStart: start.toISOString().slice(0, 10),
      startMs: start.getTime(),
      endMs: end.getTime(),
      count: 0,
    });
  }

  for (const app of applications) {
    if (byStatus[app.status] !== undefined) {
      byStatus[app.status] += 1;
    }

    const history = Array.isArray(app.stageHistory)
      ? [...app.stageHistory].sort((a, b) => new Date(a.at) - new Date(b.at))
      : [];

    const reached = new Set(history.map((h) => h.status));
    for (const stage of FUNNEL_STAGES) {
      if (reached.has(stage)) {
        funnelCounts[stage] += 1;
      }
    }

    // Average days from first 'applied' stage to the first subsequent stage
    const appliedIndex = history.findIndex((h) => h.status === 'applied');
    if (appliedIndex !== -1 && appliedIndex + 1 < history.length) {
      const appliedAtMs = new Date(history[appliedIndex].at).getTime();
      const nextStageAtMs = new Date(history[appliedIndex + 1].at).getTime();
      if (nextStageAtMs >= appliedAtMs) {
        responseDaysSum += (nextStageAtMs - appliedAtMs) / MS_PER_DAY;
        responseDaysCount += 1;
      }
    }

    if (app.createdAt) {
      const createdMs = new Date(app.createdAt).getTime();
      for (const bucket of weeklyBuckets) {
        if (createdMs >= bucket.startMs && createdMs < bucket.endMs) {
          bucket.count += 1;
          break;
        }
      }
    }

    if (Array.isArray(app.tags)) {
      for (const tag of app.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
  }

  const topTags = [...tagCounts.entries()]
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }));

  return {
    total: applications.length,
    byStatus,
    funnel: {
      counts: funnelCounts,
      conversions: {
        appliedToOa: pct(funnelCounts.oa, funnelCounts.applied),
        oaToInterview: pct(funnelCounts.interview, funnelCounts.oa),
        interviewToOffer: pct(funnelCounts.offer, funnelCounts.interview),
        appliedToOffer: pct(funnelCounts.offer, funnelCounts.applied),
      },
    },
    avgDaysFromAppliedToNextStage:
      responseDaysCount > 0 ? Number((responseDaysSum / responseDaysCount).toFixed(1)) : null,
    createdPerWeek: weeklyBuckets.map(({ weekStart, count }) => ({ weekStart, count })),
    topTags,
  };
}

module.exports = {
  computeApplicationStats,
};
