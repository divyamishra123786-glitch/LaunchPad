/**
 * Pure deterministic Weekly Review computation & text formatter.
 * Summarizes the last 7 days and generates rule-based next-week actions.
 */

export function toDateStr(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function addDaysUtc(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

/**
 * Compute deterministic 7-day summary, goal progress, and next-week suggestions.
 */
export function computeWeeklyReview({
  applications = [],
  problems = [],
  insights = null,
  upcoming = [],
  mockRounds = [],
  user = null,
  now = new Date(),
}) {
  const today = toDateStr(now);
  const sevenDaysAgo = addDaysUtc(today, -6);
  const sevenDaysAgoMs = Date.parse(`${sevenDaysAgo}T00:00:00.000Z`);
  const nextSevenEnd = addDaysUtc(today, 7);

  let appsAdded = 0;
  let appsMoved = 0;
  let offers = 0;

  for (const app of applications) {
    const createdStr = app.createdAt ? toDateStr(app.createdAt) : '';
    if (createdStr && createdStr >= sevenDaysAgo && createdStr <= today) {
      appsAdded += 1;
    }

    if (Array.isArray(app.stageHistory)) {
      const movedRecently = app.stageHistory.some((h) => {
        if (!h || !h.at) return false;
        const dStr = toDateStr(h.at);
        return dStr >= sevenDaysAgo && dStr <= today;
      });
      if (movedRecently) {
        appsMoved += 1;
      }
      const offerRecently = app.stageHistory.some((h) => {
        if (!h || h.status !== 'offer' || !h.at) return false;
        const dStr = toDateStr(h.at);
        return dStr >= sevenDaysAgo && dStr <= today;
      });
      if (offerRecently) {
        offers += 1;
      }
    }
  }

  let problemsSolved = 0;
  let reviewsDone = 0;

  for (const prob of problems) {
    if (prob.solvedOn && prob.solvedOn >= sevenDaysAgo && prob.solvedOn <= today) {
      problemsSolved += 1;
    }
    if (Array.isArray(prob.reviewHistory)) {
      for (const rev of prob.reviewHistory) {
        if (rev && rev.on && rev.on >= sevenDaysAgo && rev.on <= today) {
          reviewsDone += 1;
        }
      }
    }
  }

  let mockRoundsCount = 0;
  for (const mr of mockRounds) {
    if (!mr || !mr.startedAt) continue;
    const ms = Date.parse(mr.startedAt);
    if (!Number.isNaN(ms) && ms >= sevenDaysAgoMs) {
      mockRoundsCount += 1;
    }
  }

  const goals = {
    weeklyApplications: user?.goals?.weeklyApplications || 0,
    weeklyProblems: user?.goals?.weeklyProblems || 0,
  };

  // Deterministic next-week suggestions
  const suggestions = [];

  // 1. Overdue follow-ups
  const overdueFollowUps = upcoming.filter(
    (item) => item.reason === 'follow-up' && item.daysLeft < 0
  );
  if (overdueFollowUps.length > 0) {
    const names = overdueFollowUps
      .slice(0, 3)
      .map((i) => `${i.company} (${Math.abs(i.daysLeft)}d overdue)`)
      .join(', ');
    suggestions.push({
      id: 'overdue-followups',
      priority: 'high',
      title: `Follow up on ${overdueFollowUps.length} overdue application${overdueFollowUps.length === 1 ? '' : 's'}`,
      detail: names,
      actionPath: '/dashboard',
    });
  }

  // 2. Weakest topic from DSA insights
  const weakTopics = insights?.weakTopics || [];
  if (weakTopics.length > 0) {
    const weakest = weakTopics[0];
    suggestions.push({
      id: 'weakest-topic',
      priority: 'medium',
      title: `Drill weakest DSA topic: ${weakest.topic}`,
      detail: `${weakest.problems} problems, ${Math.round((weakest.lapseRate || 0) * 100)}% lapse rate, avg ${weakest.avgTimeMin || 0}m`,
      actionPath: '/dsa',
    });
  }

  // 3. Upcoming interview rounds in the next 7 days
  const upcomingRounds = upcoming.filter(
    (item) => item.reason === 'round' && item.daysLeft >= 0 && item.daysLeft <= 7
  );
  if (upcomingRounds.length > 0) {
    const roundSummary = upcomingRounds
      .slice(0, 3)
      .map((r) => `${r.company}${r.roundName ? ` (${r.roundName})` : ''} in ${r.daysLeft}d`)
      .join(', ');
    suggestions.push({
      id: 'upcoming-rounds',
      priority: 'high',
      title: `Prepare for ${upcomingRounds.length} interview round${upcomingRounds.length === 1 ? '' : 's'} in the next 7 days`,
      detail: roundSummary,
      actionPath: '/prep',
    });
  }

  // 4. Upcoming deadlines in the next 7 days
  const upcomingDeadlines = upcoming.filter(
    (item) => item.reason === 'deadline' && item.daysLeft >= 0 && item.daysLeft <= 7
  );
  if (upcomingDeadlines.length > 0) {
    const deadlineSummary = upcomingDeadlines
      .slice(0, 3)
      .map((d) => `${d.company} in ${d.daysLeft}d`)
      .join(', ');
    suggestions.push({
      id: 'upcoming-deadlines',
      priority: 'medium',
      title: `Submit ${upcomingDeadlines.length} application${upcomingDeadlines.length === 1 ? '' : 's'} before deadline`,
      detail: deadlineSummary,
      actionPath: '/calendar',
    });
  }

  return {
    window: { from: sevenDaysAgo, to: today, nextWeekEnd: nextSevenEnd },
    summary: {
      appsAdded,
      appsMoved,
      offers,
      problemsSolved,
      reviewsDone,
      mockRounds: mockRoundsCount,
    },
    goals: {
      applications: {
        target: goals.weeklyApplications,
        actual: appsAdded,
        pct:
          goals.weeklyApplications > 0
            ? Math.min(100, Math.round((appsAdded / goals.weeklyApplications) * 100))
            : null,
      },
      problems: {
        target: goals.weeklyProblems,
        actual: problemsSolved,
        pct:
          goals.weeklyProblems > 0
            ? Math.min(100, Math.round((problemsSolved / goals.weeklyProblems) * 100))
            : null,
      },
    },
    suggestions,
  };
}

export function formatWeeklyReviewText(review) {
  const { window, summary, goals, suggestions } = review;
  const lines = [
    `LaunchPad Weekly Review (${window.from} to ${window.to})`,
    '================================================',
    `Applications added: ${summary.appsAdded}`,
    `Applications moved: ${summary.appsMoved}`,
    `Offers received: ${summary.offers}`,
    `DSA problems solved: ${summary.problemsSolved}`,
    `DSA reviews completed: ${summary.reviewsDone}`,
    `Mock rounds completed: ${summary.mockRounds}`,
    '',
    'Weekly Goals:',
    `- Applications: ${goals.applications.actual}${goals.applications.target ? ` / ${goals.applications.target} (${goals.applications.pct}%)` : ' (no target set)'}`,
    `- DSA problems: ${goals.problems.actual}${goals.problems.target ? ` / ${goals.problems.target} (${goals.problems.pct}%)` : ' (no target set)'}`,
    '',
    'Next Week Focus:',
  ];

  if (suggestions.length === 0) {
    lines.push('- No urgent follow-ups, weak topics, or rounds flagged. Keep your steady pace.');
  } else {
    for (const s of suggestions) {
      lines.push(`- [${s.priority.toUpperCase()}] ${s.title}: ${s.detail}`);
    }
  }

  return lines.join('\n');
}
