import { useCallback, useEffect, useState } from 'react';
import * as dsaApi from '../api/dsa';
import { localTodayDateString } from '../lib/dateStrings';
import { DashboardSkeleton } from './Skeletons';
import EmptyState from './EmptyState';
import YearHeatmap from './YearHeatmap';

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

      {chartsSlot && chartsSlot(insights)}
    </div>
  );
}
