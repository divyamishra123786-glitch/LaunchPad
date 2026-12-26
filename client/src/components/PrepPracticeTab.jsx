import { useCallback, useEffect, useState } from 'react';
import * as prepApi from '../api/prep';
import { useToast } from '../context/ToastContext';
import { useLiveRegion } from '../hooks/useLiveRegion';
import { localTodayDateString } from '../lib/dateStrings';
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

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PrepPracticeTab({ refreshSignal, onReviewed }) {
  const { addToast } = useToast();
  const { announcement, announce } = useLiveRegion();

  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);

  const loadDue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await prepApi.getDueQuestions(localTodayDateString());
      setQueue(res?.items || []);
      setIndex(0);
      setRevealed(false);
      setResults([]);
      setSecondsLeft(120);
    } catch (err) {
      setError(err?.message || 'Failed to load due questions.');
    } finally {
      setLoading(false);
    }
  }, [refreshSignal]);

  useEffect(() => {
    loadDue();
  }, [loadDue]);

  useEffect(() => {
    if (!timerEnabled || index >= queue.length) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerEnabled, index, queue.length]);

  const currentItem = queue[index] || null;
  const sessionDone = queue.length > 0 && index >= queue.length;

  const handleGrade = useCallback(
    async (grade) => {
      if (!currentItem || submitting) return;
      setSubmitting(true);
      try {
        const res = await prepApi.reviewQuestion(currentItem.question._id, grade);
        const days = res?.intervalDays ?? currentItem.intervals[grade];
        announce(`Graded question as ${grade}. Next review ${formatDays(days)}.`);
        setResults((prev) => [
          ...prev,
          { id: currentItem.question._id, text: currentItem.question.text, grade, intervalDays: days },
        ]);
        setIndex((i) => i + 1);
        setRevealed(false);
        setSecondsLeft(120);
        if (onReviewed) onReviewed();
      } catch (err) {
        addToast({ type: 'error', message: err?.message || 'Failed to record review.' });
      } finally {
        setSubmitting(false);
      }
    },
    [currentItem, submitting, announce, onReviewed, addToast]
  );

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
        <button type="button" className="btn btn-sm" onClick={loadDue}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {queue.length === 0 && (
        <div className="session-card">
          <h2 style={{ margin: '0 0 6px', fontSize: '20px' }}>No questions due today</h2>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Import starter questions or add your own in the Questions tab to start practicing.
          </p>
        </div>
      )}

      {sessionDone && (
        <div className="session-card">
          <h2 style={{ margin: '0 0 8px', fontSize: '22px' }}>Practice session complete</h2>
          <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)' }}>
            Practiced {results.length} question{results.length === 1 ? '' : 's'}.
          </p>
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '6px' }}>
            {results.map((r) => (
              <li key={r.id}>
                <strong>{r.text}</strong> — {r.grade} ({formatDays(r.intervalDays)})
              </li>
            ))}
          </ul>
        </div>
      )}

      {currentItem && (
        <section className="session-card" aria-label="Question practice session">
          <div className="session-header">
            <span className="mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
              {index + 1} of {queue.length} · {currentItem.question.category} ·{' '}
              {currentItem.question.difficulty}
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                <input
                  type="checkbox"
                  checked={timerEnabled}
                  onChange={(e) => {
                    setTimerEnabled(e.target.checked);
                    setSecondsLeft(120);
                  }}
                />
                <span>2m timer</span>
              </label>
              {timerEnabled && (
                <span
                  className="mono"
                  style={{
                    fontSize: '14px',
                    fontWeight: 600,
                    color: secondsLeft === 0 ? 'var(--signal-text)' : 'var(--ink)',
                  }}
                >
                  {formatTimer(secondsLeft)}
                </span>
              )}
            </div>
          </div>

          <h2 className="session-title">{currentItem.question.text}</h2>

          {(currentItem.question.tags || []).length > 0 && (
            <div className="session-meta" style={{ marginTop: '10px' }}>
              {currentItem.question.tags.map((t) => (
                <span key={t} className="tag-pill">
                  #{t}
                </span>
              ))}
            </div>
          )}

          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={revealed}
            onClick={() => setRevealed((r) => !r)}
          >
            {revealed ? 'Hide my answer' : 'Show my answer'}
          </button>

          {revealed && (
            <div className="session-notes-box">
              {currentItem.question.answer ? (
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{currentItem.question.answer}</p>
              ) : (
                <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                  No answer written yet. Add your own answer in the Questions tab.
                </p>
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
    </div>
  );
}
