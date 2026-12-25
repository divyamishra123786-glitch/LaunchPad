import { useMemo, useState } from 'react';
import { parseQuickAdd } from '../lib/quickAdd';
import { formatDateShort } from '../lib/dates';

export default function QuickAdd({ inputRef, onCreate, autoFocus = false, onCreated }) {
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const parsed = useMemo(() => parseQuickAdd(value), [value]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');

    if (!parsed.ok) {
      if (!parsed.empty) {
        setSubmitError(parsed.error);
      }
      return;
    }

    setSubmitting(true);
    try {
      await onCreate(parsed.payload);
      setValue('');
      if (onCreated) onCreated();
    } catch (err) {
      setSubmitError(err?.message || 'Could not create application.');
    } finally {
      setSubmitting(false);
    }
  }

  const showPopover = Boolean(value.trim()) && (!parsed.empty || Boolean(submitError));

  return (
    <div className="quickadd-wrapper">
      <form onSubmit={handleSubmit} className="quickadd-form">
        <label htmlFor="quick-add-input" className="sr-only">
          Quick add application
        </label>
        <input
          ref={inputRef}
          id="quick-add-input"
          type="text"
          className="quickadd-input"
          placeholder='Quick add: Acme - SDE Intern #remote !high @+7d (press /)'
          value={value}
          autoFocus={autoFocus}
          disabled={submitting}
          onChange={(e) => {
            setValue(e.target.value);
            if (submitError) setSubmitError('');
          }}
        />
      </form>

      {showPopover && (
        <div className="quickadd-preview mono" role="status" aria-live="polite">
          {submitError || (!parsed.ok && parsed.error) ? (
            <span className="quickadd-error">{submitError || parsed.error}</span>
          ) : (
            <div className="quickadd-parsed">
              <span>
                <strong>{parsed.preview.company}</strong> / {parsed.preview.role}
              </span>
              <span>priority: {parsed.preview.priority}</span>
              {parsed.preview.deadline && (
                <span>deadline: {formatDateShort(parsed.preview.deadline)}</span>
              )}
              {parsed.preview.tags.length > 0 && (
                <span>tags: {parsed.preview.tags.map((t) => `#${t}`).join(' ')}</span>
              )}
              <span className="quickadd-hint">Enter to add</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
