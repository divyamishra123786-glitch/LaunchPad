import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import * as appsApi from '../api/applications';
import * as dsaApi from '../api/dsa';
import * as prepApi from '../api/prep';
import { computeWeeklyReview, formatWeeklyReviewText } from '../lib/weeklyReview';

export default function WeeklyReview() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [rawData, setRawData] = useState({
    applications: [],
    problems: [],
    insights: null,
    upcoming: [],
    mockRounds: [],
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [appsRes, probsRes, insightsRes, upcomingRes, mocksRes] = await Promise.all([
        appsApi.listApplications({ limit: 100, page: 1 }),
        dsaApi.listProblems({ limit: 100, page: 1 }),
        dsaApi.getDsaInsights(today),
        appsApi.getUpcoming(14),
        prepApi.listMockRounds(),
      ]);

      setRawData({
        applications: appsRes.items || [],
        problems: probsRes.items || [],
        insights: insightsRes || null,
        upcoming: upcomingRes.items || [],
        mockRounds: mocksRes.items || [],
      });
    } catch (err) {
      setError(err.message || 'Failed to load weekly review data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const review = useMemo(
    () =>
      computeWeeklyReview({
        ...rawData,
        user,
      }),
    [rawData, user]
  );

  const handleCopy = async () => {
    const text = formatWeeklyReviewText(review);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      addToast('Weekly review copied as text');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast('Could not copy to clipboard', 'error');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 tabIndex={-1} className="page-title">Weekly review</h1>
          <p className="muted mono" style={{ marginTop: '4px' }}>
            {review.window.from} to {review.window.to}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleCopy} disabled={loading}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{copied ? 'Copied' : 'Copy as text'}</span>
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert" style={{ marginBottom: '20px' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadData}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="skeleton-grid">
          <div className="skeleton-block" style={{ height: '120px' }} />
          <div className="skeleton-block" style={{ height: '120px' }} />
        </div>
      ) : (
        <>
          <section aria-labelledby="review-summary-heading" className="section-block">
            <h2 id="review-summary-heading" className="section-heading">Last 7 days</h2>
            <div className="kpi-grid">
              <div className="kpi-cell">
                <div className="kpi-numeral mono">{review.summary.appsAdded}</div>
                <div className="kpi-label">Applications added</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-numeral mono">{review.summary.appsMoved}</div>
                <div className="kpi-label">Applications moved</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-numeral mono">{review.summary.offers}</div>
                <div className="kpi-label">Offers</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-numeral mono">{review.summary.problemsSolved}</div>
                <div className="kpi-label">Problems solved</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-numeral mono">{review.summary.reviewsDone}</div>
                <div className="kpi-label">Reviews done</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-numeral mono">{review.summary.mockRounds}</div>
                <div className="kpi-label">Mock rounds</div>
              </div>
            </div>
          </section>

          <section aria-labelledby="review-goals-heading" className="section-block">
            <h2 id="review-goals-heading" className="section-heading">Weekly goals</h2>
            <div style={{ display: 'grid', gap: '16px', maxWidth: '520px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Applications</span>
                  <span className="mono">
                    {review.goals.applications.actual}
                    {review.goals.applications.target ? ` / ${review.goals.applications.target}` : ' (no target)'}
                  </span>
                </div>
                {review.goals.applications.target > 0 && (
                  <div className="progress-track" role="progressbar" aria-valuenow={review.goals.applications.pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="progress-fill" style={{ width: `${review.goals.applications.pct}%` }} />
                  </div>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>DSA problems</span>
                  <span className="mono">
                    {review.goals.problems.actual}
                    {review.goals.problems.target ? ` / ${review.goals.problems.target}` : ' (no target)'}
                  </span>
                </div>
                {review.goals.problems.target > 0 && (
                  <div className="progress-track" role="progressbar" aria-valuenow={review.goals.problems.pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="progress-fill" style={{ width: `${review.goals.problems.pct}%` }} />
                  </div>
                )}
              </div>
            </div>
          </section>

          <section aria-labelledby="review-next-heading" className="section-block">
            <h2 id="review-next-heading" className="section-heading">Next week</h2>
            {review.suggestions.length === 0 ? (
              <p className="muted">
                No overdue follow-ups, weak topics, or upcoming rounds in the next 7 days. Keep your steady pace.
              </p>
            ) : (
              <ul className="plain-list">
                {review.suggestions.map((item) => (
                  <li key={item.id} className="plain-list-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: '1px solid var(--rule)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {item.priority === 'high' && (
                          <span className="signal-text mono" style={{ marginRight: '8px' }}>[PRIORITY]</span>
                        )}
                        {item.title}
                      </div>
                      <div className="muted" style={{ fontSize: '0.9rem', marginTop: '2px' }}>
                        {item.detail}
                      </div>
                    </div>
                    <Link to={item.actionPath} className="btn btn-sm">Open</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
