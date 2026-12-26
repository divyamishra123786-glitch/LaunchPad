import { useCallback, useEffect, useReducer, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import * as dsaApi from '../api/dsa';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLiveRegion } from '../hooks/useLiveRegion';
import { isSafeHttpUrl } from '../lib/dates';
import { localTodayDateString } from '../lib/dateStrings';
import { createInitialSessionState, dsaSessionReducer } from '../lib/dsaSession';
import { ListSkeleton } from './Skeletons';

const GRADE_OPTIONS = [
  { grade: 'again', label: 'Again', keyHint: '1' },
  { grade: 'hard', label: 'Hard', keyHint: '2' },
  { grade: 'good', label: 'Good', keyHint: '3' },
  { grade: 'easy', label: 'Easy', keyHint: '4' },
];

function formatDays(days) {
  return days === 1 ? 'in 1 day' : `in ${days} days`;
}

export default function DsaTodayTab({ refreshSignal, onReviewed, onOpenProblem }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const { announcement, announce } = useLiveRegion();

  const [session, dispatch] = useReducer(dsaSessionReducer, [], createInitialSessionState);
  const [todaysProblems, setTodaysProblems] = useState([]);
  const [weeklyCount, setWeeklyCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError('');
    const today = localTodayDateString();
    try {
      const [dueRes, todayListRes, insightsRes] = await Promise.all([
        dsaApi.getDueReviews(today),
        dsaApi.listProblems(`solvedFrom=${today}&solvedTo=${today}&limit=50`),
        dsaApi.getDsaInsights(today),
      ]);
      dispatch({ type: 'LOAD_QUEUE', items: dueRes?.items || [] });
      setTodaysProblems(todayListRes?.items || []);
      setWeeklyCount(insightsRes?.weeklyGoalProgress?.problemsThisWeek || 0);
    } catch (err) {
      setError(err?.message || 'Failed to load today’s reviews.');
    } finally {
      setLoading(false);
    }
  }, [refreshSignal]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  const currentItem = session.queue[session.index] || null;
  const sessionDone = session.queue.length > 0 && session.index >= session.queue.length;

  const handleGrade = useCallback(
    async (grade) => {
      if (!currentItem || submitting) return;
      setSubmitting(true);
      try {
        const res = await dsaApi.reviewProblem(currentItem.problem._id, grade);
        const days = res?.intervalDays ?? currentItem.intervals[grade];
        announce(
          `Graded ${currentItem.problem.title} as ${grade}. Next review ${formatDays(days)}.`
        );
        dispatch({ type: 'RECORD_GRADE', grade, intervalDays: days });
        if (onReviewed) onReviewed();
      } catch (err) {
        addToast({
          type: 'error',
          message: err?.message || 'Failed to record review.',
        });
      } finally {
        setSubmitting(false);
      }
    },
    [currentItem, submitting, announce, onReviewed, addToast]
  );

  // Keyboard shortcuts 1-4 for grading
  useEffect(() => {
    function onKeyDown(e) {
      if (!currentItem || submitting) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1) {
        e.preventDefault();
        handleGrade(GRADE_OPTIONS[idx].grade);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentItem, submitting, handleGrade]);

  if (loading) return <ListSkeleton />;

  if (error) {
    return (
      <div className="error-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="btn btn-sm" onClick={loadToday}>
          Retry
        </button>
      </div>
    );
  }

  const weeklyGoal = user?.goals?.weeklyProblems || 0;
  const goalPct = weeklyGoal > 0 ? Math.min(100, Math.round((weeklyCount / weeklyGoal) * 100)) : 0;

  return (
    <div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {session.queue.length === 0 && (
        <div className="session-card">
          <h2 style={{ margin: '0 0 6px', fontSize: '20px' }}>No reviews due today</h2>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            You are caught up on spaced repetition. Log a new problem above to schedule its first
            review.
          </p>
        </div>
      )}

      {sessionDone && (
        <div className="session-card">
          <h2 style={{ margin: '0 0 8px', fontSize: '22px' }}>Session complete</h2>
          <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)' }}>
            Reviewed {session.results.length} problem{session.results.length === 1 ? '' : 's'}.
          </p>
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '6px' }}>
            {session.results.map((r) => (
              <li key={r.id}>
                <strong>{r.title}</strong> — {r.grade} ({formatDays(r.intervalDays)})
              </li>
            ))}
          </ul>
        </div>
      )}

      {currentItem && (
        <section className="session-card" aria-label="Revision session">
          <div className="session-header">
            <span className="mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
              {session.index + 1} of {session.queue.length}
              {currentItem.daysOverdue > 0
                ? ` · ${currentItem.daysOverdue}d overdue`
                : ' · Due today'}
            </span>
            <span className="mono" style={{ fontSize: '13px' }}>
              {currentItem.problem.platform} · {currentItem.problem.difficulty}
            </span>
          </div>

          <h2 className="session-title">{currentItem.problem.title}</h2>

          <div className="session-meta">
            {(currentItem.problem.topics || []).map((t) => (
              <span key={t} className="tag-pill">
                #{t}
              </span>
            ))}
            {isSafeHttpUrl(currentItem.problem.url) && (
              <a
                href={currentItem.problem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Open problem</span>
              </a>
            )}
          </div>

          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={session.revealed}
            onClick={() => dispatch({ type: 'TOGGLE_REVEAL' })}
          >
            {session.revealed ? 'Hide my notes' : 'Show my notes'}
          </button>

          {session.revealed && (
            <div className="session-notes-box">
              {currentItem.problem.approach && (
                <p style={{ margin: '0 0 8px' }}>
                  <strong>Approach:</strong> {currentItem.problem.approach}
                </p>
              )}
              {(currentItem.problem.timeComplexity || currentItem.problem.spaceComplexity) && (
                <p className="mono" style={{ margin: '0 0 8px', fontSize: '13px' }}>
                  Time: {currentItem.problem.timeComplexity || '—'} | Space:{' '}
                  {currentItem.problem.spaceComplexity || '—'}
                </p>
              )}
              {currentItem.problem.notes ? (
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{currentItem.problem.notes}</p>
              ) : (
                !currentItem.problem.approach && (
                  <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                    No approach or notes saved yet.
                  </p>
                )
              )}
            </div>
          )}

          <div className="grade-grid" role="group" aria-label="Grade recall">
            {GRADE_OPTIONS.map((opt) => (
              <button
                key={opt.grade}
                type="button"
                disabled={submitting}
                className={`grade-btn ${opt.grade === 'again' ? 'is-again' : ''}`}
                onClick={() => handleGrade(opt.grade)}
              >
                <span className="grade-name">
                  {opt.label} <span className="mono">({opt.keyHint})</span>
                </span>
                <span className="grade-interval">
                  {opt.label}: {formatDays(currentItem.intervals[opt.grade])}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {weeklyGoal > 0 && (
        <section style={{ marginBottom: '24px' }} aria-label="Weekly DSA goal">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '6px',
              fontSize: '14px',
            }}
          >
            <strong>Weekly problem goal</strong>
            <span className="mono">
              {weeklyCount} / {weeklyGoal} ({goalPct}%)
            </span>
          </div>
          <div className="goal-bar-track">
            <div
              className={`goal-bar-fill ${goalPct >= 100 ? 'is-complete' : ''}`}
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </section>
      )}

      <section aria-labelledby="today-logged-heading">
        <h3 id="today-logged-heading" style={{ fontSize: '16px', margin: '0 0 10px' }}>
          Logged today ({todaysProblems.length})
        </h3>
        {todaysProblems.length === 0 ? (
          <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
            No problems logged today yet.
          </p>
        ) : (
          <ul className="today-list">
            {todaysProblems.map((p) => (
              <li key={p._id}>
                <button
                  type="button"
                  className="today-row"
                  onClick={() => onOpenProblem && onOpenProblem(p._id)}
                >
                  <span className="today-row-main">
                    <span className="today-company">{p.title}</span>
                    <span className="today-role">
                      {p.platform} — {p.difficulty} — {p.outcome}
                    </span>
                  </span>
                  <span className="mono" style={{ fontSize: '12px' }}>
                    {p.timeSpentMin}m
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
