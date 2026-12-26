import { useEffect, useRef, useState } from 'react';
import { isSafeHttpUrl } from '../lib/dates';
import ConfirmDialog from './ConfirmDialog';

const PLATFORMS = ['leetcode', 'gfg', 'codeforces', 'hackerrank', 'other'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const OUTCOMES = ['solved', 'solved-with-help', 'attempted'];

function toForm(problem) {
  return {
    title: problem.title || '',
    platform: problem.platform || 'leetcode',
    difficulty: problem.difficulty || 'medium',
    outcome: problem.outcome || 'solved',
    url: problem.url || '',
    topics: Array.isArray(problem.topics) ? problem.topics.join(', ') : '',
    timeSpentMin: String(problem.timeSpentMin ?? 0),
    attempts: String(problem.attempts ?? 1),
    approach: problem.approach || '',
    timeComplexity: problem.timeComplexity || '',
    spaceComplexity: problem.spaceComplexity || '',
    notes: problem.notes || '',
  };
}

export default function DsaDetailSheet({
  problem,
  onClose,
  onUpdate,
  onResetSchedule,
  onDelete,
}) {
  const dialogRef = useRef(null);
  const [form, setForm] = useState(() => (problem ? toForm(problem) : {}));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (problem) {
      setForm(toForm(problem));
      setError('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [problem]);

  if (!problem) {
    return <dialog ref={dialogRef} className="detail-sheet" />;
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    if (!form.title.trim()) {
      setError('Title is required.');
      return;
    }
    if (form.url.trim() && !isSafeHttpUrl(form.url.trim())) {
      setError('URL must start with http:// or https://');
      return;
    }

    const parsedTopics = form.topics
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (parsedTopics.length > 8) {
      setError('At most 8 topics are allowed.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      platform: form.platform,
      difficulty: form.difficulty,
      outcome: form.outcome,
      url: form.url.trim() ? form.url.trim() : null,
      topics: [...new Set(parsedTopics)],
      timeSpentMin: Number(form.timeSpentMin) || 0,
      attempts: Math.max(1, Number(form.attempts) || 1),
      approach: form.approach.trim() ? form.approach.trim() : null,
      timeComplexity: form.timeComplexity.trim() ? form.timeComplexity.trim() : null,
      spaceComplexity: form.spaceComplexity.trim() ? form.spaceComplexity.trim() : null,
      notes: form.notes.trim() ? form.notes.trim() : null,
    };

    setSaving(true);
    try {
      await onUpdate(problem._id, payload);
    } catch (err) {
      setError(err?.message || 'Failed to update problem.');
    } finally {
      setSaving(false);
    }
  }

  const history = Array.isArray(problem.reviewHistory)
    ? [...problem.reviewHistory].reverse()
    : [];

  return (
    <>
      <dialog
        ref={dialogRef}
        className="detail-sheet"
        aria-labelledby="dsa-sheet-title"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        <header className="sheet-header">
          <div>
            <h2 id="dsa-sheet-title" className="sheet-title">
              {problem.title}
            </h2>
            <p className="sheet-subtitle mono">
              {problem.platform} · {problem.difficulty} · next review{' '}
              {problem.review?.nextReviewOn || '—'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {isSafeHttpUrl(problem.url) && (
              <a
                href={problem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                Open
              </a>
            )}
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </header>

        <div className="sheet-body" style={{ display: 'grid', gap: '20px' }}>
          <form onSubmit={handleSave} style={{ display: 'grid', gap: '12px' }} noValidate>
            {error && (
              <div className="inline-alert inline-alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="field">
              <label htmlFor="dsa-edit-title">Title</label>
              <input
                id="dsa-edit-title"
                type="text"
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              />
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label htmlFor="dsa-edit-platform">Platform</label>
                <select
                  id="dsa-edit-platform"
                  value={form.platform}
                  onChange={(e) => setForm((p) => ({ ...p, platform: e.target.value }))}
                >
                  {PLATFORMS.map((pl) => (
                    <option key={pl} value={pl}>
                      {pl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="dsa-edit-diff">Difficulty</label>
                <select
                  id="dsa-edit-diff"
                  value={form.difficulty}
                  onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="dsa-edit-outcome">Outcome</label>
                <select
                  id="dsa-edit-outcome"
                  value={form.outcome}
                  onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))}
                >
                  {OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="dsa-edit-time">Time spent (min)</label>
                <input
                  id="dsa-edit-time"
                  type="number"
                  min={0}
                  max={600}
                  value={form.timeSpentMin}
                  onChange={(e) => setForm((p) => ({ ...p, timeSpentMin: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="dsa-edit-attempts">Attempts</label>
                <input
                  id="dsa-edit-attempts"
                  type="number"
                  min={1}
                  max={50}
                  value={form.attempts}
                  onChange={(e) => setForm((p) => ({ ...p, attempts: e.target.value }))}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="dsa-edit-url">URL (http/https)</label>
              <input
                id="dsa-edit-url"
                type="url"
                maxLength={500}
                value={form.url}
                onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="dsa-edit-topics">Topics (comma-separated, max 8)</label>
              <input
                id="dsa-edit-topics"
                type="text"
                value={form.topics}
                onChange={(e) => setForm((p) => ({ ...p, topics: e.target.value }))}
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="dsa-edit-tc">Time complexity</label>
                <input
                  id="dsa-edit-tc"
                  type="text"
                  maxLength={60}
                  value={form.timeComplexity}
                  onChange={(e) => setForm((p) => ({ ...p, timeComplexity: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="dsa-edit-sc">Space complexity</label>
                <input
                  id="dsa-edit-sc"
                  type="text"
                  maxLength={60}
                  value={form.spaceComplexity}
                  onChange={(e) => setForm((p) => ({ ...p, spaceComplexity: e.target.value }))}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="dsa-edit-approach">Approach</label>
              <textarea
                id="dsa-edit-approach"
                rows={3}
                maxLength={2000}
                value={form.approach}
                onChange={(e) => setForm((p) => ({ ...p, approach: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="dsa-edit-notes">Notes</label>
              <textarea
                id="dsa-edit-notes"
                rows={4}
                maxLength={5000}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>

          <section style={{ borderTop: '1px solid var(--rule-inner)', paddingTop: '16px' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px' }}>
              Review history ({history.length})
            </h3>
            {history.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '14px' }}>
                No reviews recorded yet.
              </p>
            ) : (
              <ol className="timeline-list">
                {history.map((h, i) => (
                  <li key={h._id || `${h.on}-${i}`} className="timeline-item">
                    <span className="timeline-status">{h.grade}</span>
                    <span className="timeline-date">
                      {h.on} · step {h.stepBefore} → {h.stepAfter}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <footer className="sheet-footer">
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setConfirmReset(true)}
            >
              Reset schedule
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          </div>
          <span className="mono" style={{ fontSize: '12px', color: 'var(--ink-secondary)' }}>
            Step {problem.review?.step ?? 0} · Lapses {problem.review?.lapses ?? 0}
          </span>
        </footer>
      </dialog>

      <ConfirmDialog
        open={confirmReset}
        title="Reset review schedule?"
        message="This will reset the spaced repetition step and lapses to 0 and schedule the next review for tomorrow."
        confirmLabel="Reset schedule"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          setConfirmReset(false);
          await onResetSchedule(problem._id);
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${problem.title}?`}
        message="This permanently removes the problem and its review history."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          await onDelete(problem._id);
          onClose();
        }}
      />
    </>
  );
}
