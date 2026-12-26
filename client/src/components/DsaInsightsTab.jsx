import { useCallback, useEffect, useState } from 'react';
import * as dsaApi from '../api/dsa';
import { localTodayDateString } from '../lib/dateStrings';
import { DashboardSkeleton } from './Skeletons';
import EmptyState from './EmptyState';
import YearHeatmap from './YearHeatmap';
import WeeklyChart from './WeeklyChart';

export default function DsaInsightsTab({ refreshSignal, chartsSlot }) {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInsights = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dsaApi.getDsaInsights(localTodayDateString());
      setInsights(res);
    } catch (err) {
      setError(err?.message || 'Failed to load DSA insights.');
    } finally {
      setLoading(false);
    }
  }, [refreshSignal]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="error-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="btn btn-sm" onClick={loadInsights}>
          Retry
        </button>
      </div>
    );
  }

  if (!insights || insights.totalProblems === 0) {
    return (
      <EmptyState
        title="No DSA insights yet"
        description="Log your first problem in the quick log bar above to unlock streaks, the year heatmap, and topic weakness analysis."
      />
    );
  }

  const weakSet = new Set((insights.weakTopics || []).map((w) => w.topic));
  const diffRows = [
    { key: 'easy', label: 'Easy', count: insights.byDifficulty?.easy || 0 },
    { key: 'medium', label: 'Medium', count: insights.byDifficulty?.medium || 0 },
    { key: 'hard', label: 'Hard', count: insights.byDifficulty?.hard || 0 },
  ];
  const maxDiffCount = Math.max(1, ...diffRows.map((r) => r.count));
  const goalProg = insights.weeklyGoalProgress || {};
  const probGoal = goalProg.weeklyProblemsGoal || 0;
  const appGoal = goalProg.weeklyApplicationsGoal || 0;
  const probPct = probGoal > 0 ? Math.min(100, Math.round((goalProg.problemsThisWeek / probGoal) * 100)) : 0;
  const appPct = appGoal > 0 ? Math.min(100, Math.round((goalProg.applicationsThisWeek / appGoal) * 100)) : 0;

  return (
    <div>
      <section className="stats-strip" aria-label="DSA streaks and totals">
        <div className="stat-cell">
          <div className="stat-numeral">{insights.currentStreak}</div>
          <div className="stat-label">Current streak (days)</div>
        </div>
        <div className="stat-cell">
          <div className="stat-numeral">{insights.longestStreak}</div>
          <div className="stat-label">Longest streak (days)</div>
        </div>
        <div className="stat-cell">
          <div className="stat-numeral">{insights.totalProblems}</div>
          <div className="stat-label">Total problems</div>
        </div>
        <div className="stat-cell">
          <div className="stat-numeral">{insights.byOutcome?.solved ?? 0}</div>
          <div className="stat-label">Solved solo</div>
        </div>
      </section>

      <YearHeatmap
        dailyCounts={insights.dailyCounts}
        onDate={insights.on}
        currentStreak={insights.currentStreak}
        longestStreak={insights.longestStreak}
      />

      <div className="dashboard-grid" style={{ marginBottom: '28px' }}>
        <section className="dash-section" aria-labelledby="diff-split-heading">
          <h2 id="diff-split-heading" className="dash-section-title">
            Difficulty split & average time
          </h2>
          <svg
            viewBox="0 0 420 130"
            width="100%"
            role="img"
            aria-label="Problems by difficulty"
          >
            {diffRows.map((row, idx) => {
              const y = idx * 40 + 10;
              const width = Math.max(row.count > 0 ? 6 : 0, (row.count / maxDiffCount) * 200);
              const avg = insights.avgTimeByDifficulty?.[row.key];
              return (
                <g key={row.key} transform={`translate(0, ${y})`}>
                  <text x="0" y="18" fill="currentColor" fontSize="13" fontWeight="600">
                    {row.label}
                  </text>
                  <rect
                    x="74"
                    y="4"
                    width={width}
                    height="20"
                    rx="2"
                    fill={row.key === 'hard' ? 'var(--signal)' : 'currentColor'}
                  />
                  <text
                    x={74 + width + 8}
                    y="18"
                    fill="currentColor"
                    fontSize="12"
                    fontFamily="var(--font-mono)"
                  >
                    {row.count} {avg !== null && avg !== undefined ? `· avg ${avg}m` : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        <WeeklyChart createdPerWeek={insights.solvedPerWeek} />
      </div>

      {(probGoal > 0 || appGoal > 0) && (
        <section className="dash-section" style={{ marginBottom: '28px' }} aria-label="Weekly goals">
          <h2 className="dash-section-title">Weekly goals</h2>
          <div style={{ display: 'grid', gap: '14px' }}>
            {probGoal > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>DSA problems</span>
                  <span className="mono">
                    {goalProg.problemsThisWeek} / {probGoal} ({probPct}%)
                  </span>
                </div>
                <div className="goal-bar-track">
                  <div
                    className={`goal-bar-fill ${probPct >= 100 ? 'is-complete' : ''}`}
                    style={{ width: `${probPct}%` }}
                  />
                </div>
              </div>
            )}
            {appGoal > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Applications</span>
                  <span className="mono">
                    {goalProg.applicationsThisWeek} / {appGoal} ({appPct}%)
                  </span>
                </div>
                <div className="goal-bar-track">
                  <div
                    className={`goal-bar-fill ${appPct >= 100 ? 'is-complete' : ''}`}
                    style={{ width: `${appPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="dash-section" aria-labelledby="topic-table-heading">
        <h2 id="topic-table-heading" className="dash-section-title">
          Topics
        </h2>
        {(insights.topicTable || []).length === 0 ? (
          <p style={{ color: 'var(--ink-secondary)' }}>No topics tagged yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="apps-table">
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Problems</th>
                  <th>Lapses</th>
                  <th>Lapse rate</th>
                  <th>Avg time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {insights.topicTable.map((row) => (
                  <tr key={row.topic}>
                    <td data-label="Topic" className="cell-strong">
                      #{row.topic}
                    </td>
                    <td data-label="Problems" className="mono">
                      {row.problems}
                    </td>
                    <td data-label="Lapses" className="mono">
                      {row.lapses}
                    </td>
                    <td data-label="Lapse rate" className="mono">
                      {row.lapseRate}
                    </td>
                    <td data-label="Avg time" className="mono">
                      {row.avgTimeMin}m
                    </td>
                    <td data-label="Status">
                      {weakSet.has(row.topic) ? (
                        <span className="weak-badge">Needs work</span>
                      ) : (
                        <span style={{ color: 'var(--ink-secondary)' }}>On track</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {chartsSlot && chartsSlot(insights)}
    </div>
  );
}
