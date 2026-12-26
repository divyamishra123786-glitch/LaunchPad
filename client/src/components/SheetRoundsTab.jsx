import { useState } from 'react';
import { formatDateShort } from '../lib/dates';

const ROUND_KINDS = ['oa', 'technical', 'hr', 'managerial', 'onsite', 'other'];
const ROUND_MODES = ['online', 'onsite'];
const ROUND_OUTCOMES = ['pending', 'passed', 'failed', 'unknown'];

const EMPTY_ROUND = {
  name: '',
  kind: 'technical',
  mode: 'online',
  scheduledAt: '',
  outcome: 'pending',
  notes: '',
};

export default function SheetRoundsTab({
  application,
  onAddRound,
  onUpdateRound,
  onDeleteRound,
}) {
  const [form, setForm] = useState(EMPTY_ROUND);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const rounds = Array.isArray(application.rounds) ? application.rounds : [];
  const atLimit = rounds.length >= 10;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Round name is required.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      kind: form.kind,
      mode: form.mode,
      outcome: form.outcome,
    };
    if (form.scheduledAt) {
      payload.scheduledAt = new Date(`${form.scheduledAt}T12:00:00Z`).toISOString();
    }
    if (form.notes.trim()) {
      payload.notes = form.notes.trim();
    }

    setSubmitting(true);
    try {
      await onAddRound(application._id, payload);
      setForm(EMPTY_ROUND);
    } catch (err) {
      setError(err?.message || 'Failed to add round.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {rounds.length === 0 ? (
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          No interview rounds added yet.
        </p>
      ) : (
        <ul className="contacts-list">
          {rounds.map((r) => (
            <li key={r._id} className="contact-row">
              <div style={{ flex: 1 }}>
                <div className="contact-name">
                  {r.name}{' '}
                  <span className="mono" style={{ fontSize: '12px', fontWeight: 500 }}>
                    ({r.kind} · {r.mode})
                  </span>
                </div>
                <div className="contact-meta mono">
                  {r.scheduledAt ? `Scheduled: ${formatDateShort(r.scheduledAt)} · ` : ''}
                  Outcome: {r.outcome}
                </div>
                {r.notes && <div className="contact-meta">{r.notes}</div>}
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <select
                  aria-label={`Outcome for ${r.name}`}
                  value={r.outcome}
                  onChange={(e) =>
                    onUpdateRound(application._id, r._id, { outcome: e.target.value })
                  }
                  style={{ minHeight: '36px', padding: '0 6px' }}
                >
                  {ROUND_OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => onDeleteRound(application._id, r._id)}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3 style={{ fontSize: '15px', margin: '16px 0 12px' }}>
        Add interview round ({rounds.length} / 10)
      </h3>

      {error && (
        <div className="inline-alert inline-alert-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }} noValidate>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="round-name">Round name *</label>
            <input
              id="round-name"
              type="text"
              maxLength={60}
              placeholder="e.g. System Design"
              value={form.name}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="round-date">Scheduled date</label>
            <input
              id="round-date"
              type="date"
              value={form.scheduledAt}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, scheduledAt: e.target.value }))}
            />
          </div>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label htmlFor="round-kind">Kind</label>
            <select
              id="round-kind"
              value={form.kind}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, kind: e.target.value }))}
            >
              {ROUND_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="round-mode">Mode</label>
            <select
              id="round-mode"
              value={form.mode}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, mode: e.target.value }))}
            >
              {ROUND_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="round-outcome">Outcome</label>
            <select
              id="round-outcome"
              value={form.outcome}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))}
            >
              {ROUND_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="round-notes">Notes</label>
          <textarea
            id="round-notes"
            rows={2}
            maxLength={2000}
            value={form.notes}
            disabled={atLimit || submitting}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={atLimit || submitting}>
          {atLimit ? 'Round limit reached (10)' : submitting ? 'Adding...' : 'Add round'}
        </button>
      </form>
    </div>
  );
}
