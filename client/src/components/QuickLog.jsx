import { useMemo, useState } from 'react';
import { parseQuickLog } from '../lib/quickLog';

export default function QuickLog({ inputRef, onCreate, onOpenExisting }) {
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [duplicateState, setDuplicateState] = useState(null); // { existingId, payload }

  const parsed = useMemo(() => parseQuickLog(value), [value]);

  async function submitPayload(payload, allowDuplicate = false) {
    setSubmitting(true);
    setSubmitError('');
    try {
      await onCreate(allowDuplicate ? { ...payload, allowDuplicate: true } : payload);
      setValue('');
      setDuplicateState(null);
    } catch (err) {
      if (err?.code === 'DUPLICATE_PROBLEM' && err?.existingId) {
        setDuplicateState({ existingId: err.existingId, payload });
      } else {
        setSubmitError(err?.message || 'Could not log problem.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setDuplicateState(null);

    if (!parsed.ok) {
      if (!parsed.empty) setSubmitError(parsed.error);
      return;
    }

    await submitPayload(parsed.payload, false);
  }

  const showPreview = Boolean(value.trim()) && (!parsed.empty || Boolean(submitError));

  return (
    <div className="quicklog-wrapper">
      <form onSubmit={handleSubmit} className="quicklog-form">
        <label htmlFor="quick-log-input" className="sr-only">
          Quick log DSA problem
        </label>
        <input
          ref={inputRef}
          id="quick-log-input"
          type="text"
          className="quicklog-input"
          placeholder="Quick log: two sum lc easy #array #hashmap 20m 2x help (press p)"
          value={value}
          disabled={submitting}
          onChange={(e) => {
            setValue(e.target.value);
            if (submitError) setSubmitError('');
            if (duplicateState) setDuplicateState(null);
          }}
        />
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : 'Log'}
        </button>
      </form>

      {duplicateState && (
        <div className="inline-alert inline-alert-warn" role="alert" style={{ marginTop: '8px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
            <span>A problem with this title already exists on {duplicateState.payload.platform}.</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const id = duplicateState.existingId;
                setDuplicateState(null);
                setValue('');
                if (onOpenExisting) onOpenExisting(id);
              }}
            >
              Open existing
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => submitPayload(duplicateState.payload, true)}
            >
              Add anyway
            </button>
          </div>
        </div>
      )}

      {showPreview && !duplicateState && (
        <div className="quicklog-preview mono" role="status" aria-live="polite">
          {submitError || (!parsed.ok && parsed.error) ? (
            <span className="quickadd-error">{submitError || parsed.error}</span>
          ) : (
            <div className="quicklog-parsed">
              <span>
                <strong>{parsed.preview.title}</strong> ({parsed.preview.platform})
              </span>
              <span>{parsed.preview.difficulty}</span>
              <span>{parsed.preview.outcome}</span>
              {parsed.preview.timeSpentMin > 0 && <span>{parsed.preview.timeSpentMin}m</span>}
              {parsed.preview.attempts > 1 && <span>{parsed.preview.attempts}x</span>}
              {parsed.preview.topics && (
                <span>{parsed.preview.topics.map((t) => `#${t}`).join(' ')}</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
