import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as appsApi from '../api/applications';
import * as dsaApi from '../api/dsa';
import { localTodayDateString } from '../lib/dateStrings';
import { DashboardSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';
import OnboardingChecklist from '../components/OnboardingChecklist';

export default function Dashboard({
  onOpenCard,
  onOpenAddModal,
  chartsSlot,
  refreshSignal,
}) {
  const [stats, setStats] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [dueSummary, setDueSummary] = useState({ dueCount: 0, overdueCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, upcomingRes, dueRes] = await Promise.all([
        appsApi.getStats(),
        appsApi.getUpcoming(7),
        dsaApi.getDueReviews(localTodayDateString()).catch(() => null),
      ]);
      setStats(statsRes);

      const items = Array.isArray(upcomingRes?.items) ? upcomingRes.items : [];
      // Overdue follow-ups first, then deadlines/upcoming sorted by daysLeft
      const sorted = [...items].sort((a, b) => {
        if (a.overdue && !b.overdue) return -1;
        if (!a.overdue && b.overdue) return 1;
        return a.daysLeft - b.daysLeft;
      });
      setUpcoming(sorted);
      setDueSummary({
        dueCount: dueRes?.dueCount || 0,
        overdueCount: dueRes?.overdueCount || 0,
      });
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [refreshSignal]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="page-container">
        <DashboardSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadDashboard}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!stats || stats.total === 0) {
    return (
      <div className="page-container">
        {dueSummary.dueCount > 0 && (
          <section className="dash-section" aria-label="DSA reviews due" style={{ marginBottom: '24px' }}>
            <Link to="/dsa" state={{ tab: 'today' }} className="today-row">
              <span className="today-row-main">
                <span className="today-company">
                  {dueSummary.dueCount} {dueSummary.dueCount === 1 ? 'review' : 'reviews'} due
                </span>
                <span className="today-role">DSA spaced repetition</span>
              </span>
              <span className={`today-due ${dueSummary.overdueCount > 0 ? 'is-overdue' : ''}`}>
                {dueSummary.overdueCount > 0 ? `${dueSummary.overdueCount} overdue` : 'Open DSA'}
              </span>
            </Link>
          </section>
        )}
        <EmptyState
          title="Dashboard is ready when you are"
          description="Add your first application using Quick Add (/) or the Add button to see your funnel, weekly pace, and upcoming deadlines."
          actionLabel="Add application"
          onAction={onOpenAddModal}
        />
      </div>
    );
  }

  const byStatus = stats.byStatus || {};
  const activeCount =
    (byStatus.wishlist || 0) +
    (byStatus.applied || 0) +
    (byStatus.oa || 0) +
    (byStatus.interview || 0);
  const interviewsCount = byStatus.interview || 0;
  const offersCount = byStatus.offer || 0;

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">Dashboard</h1>
      </header>

      <OnboardingChecklist
        totalApplications={stats.total || 0}
        onOpenAddModal={onOpenAddModal}
      />

      <section className="stats-strip" aria-label="Key metrics">
        <div className="stat-cell">
          <div className="stat-numeral">{stats.total}</div>
          <div className="stat-label">Total</div>
        </div>
        <div className="stat-cell">
          <div className="stat-numeral">{activeCount}</div>
          <div className="stat-label">Active</div>
        </div>
        <div className="stat-cell">
          <div className="stat-numeral">{interviewsCount}</div>
          <div className="stat-label">Interviews</div>
        </div>
        <div className="stat-cell">
          <div className="stat-numeral">{offersCount}</div>
          <div className="stat-label">Offers</div>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="dash-section" aria-labelledby="today-heading">
          <h2 id="today-heading" className="dash-section-title">
            Today & next 7 days
          </h2>
          <ul className="today-list">
            <li>
              <Link
                to="/dsa"
                state={{ tab: 'today' }}
                className="today-row"
                style={{ textDecoration: 'none' }}
              >
                <span className="today-row-main">
                  <span className="today-company">
                    {dueSummary.dueCount} {dueSummary.dueCount === 1 ? 'review' : 'reviews'} due
                  </span>
                  <span className="today-role">DSA spaced repetition</span>
                </span>
                <span className={`today-due ${dueSummary.overdueCount > 0 ? 'is-overdue' : ''}`}>
                  {dueSummary.overdueCount > 0
                    ? `${dueSummary.overdueCount} overdue`
                    : dueSummary.dueCount > 0
                      ? 'Today'
                      : 'All caught up'}
                </span>
              </Link>
            </li>
            {upcoming.map((item, idx) => (
              <li key={`${item.application._id}-${item.reason}-${idx}`}>
                <button
                  type="button"
                  className="today-row"
                  onClick={() => onOpenCard(item.application)}
                >
                  <span className="today-row-main">
                    <span className="today-company">{item.application.company}</span>
                    <span className="today-role">
                      {item.application.role} —{' '}
                      {item.reason === 'round' && item.round
                        ? `round: ${item.round.name}`
                        : item.reason}
                    </span>
                  </span>
                  <span className={`today-due ${item.overdue ? 'is-overdue' : ''}`}>
                    {item.overdue
                      ? `${Math.abs(item.daysLeft)}d overdue`
                      : item.daysLeft === 0
                        ? 'Today'
                        : `in ${item.daysLeft}d`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {upcoming.length === 0 && (
            <p style={{ color: 'var(--ink-secondary)', marginTop: '12px' }}>
              No overdue follow-ups or deadlines in the next 7 days.
            </p>
          )}

          <div className="avg-days-callout">
            <span className="avg-days-numeral">
              {stats.avgDaysFromAppliedToNextStage !== null
                ? `${stats.avgDaysFromAppliedToNextStage}d`
                : '—'}
            </span>
            <span style={{ color: 'var(--ink-secondary)', fontSize: '14px' }}>
              Average days from applied to next stage
            </span>
          </div>
        </section>

        {chartsSlot && chartsSlot(stats)}
      </div>
    </div>
  );
}
