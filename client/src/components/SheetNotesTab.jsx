import { useEffect, useRef, useState } from 'react';
import { useDebounce } from '../hooks/useDebounce';

export default function SheetNotesTab({ application, onSaveNotes }) {
  const [notes, setNotes] = useState(application.notes || '');
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const lastSavedRef = useRef(application.notes || '');
  const debouncedNotes = useDebounce(notes, 700);

  useEffect(() => {
    const initial = application.notes || '';
    setNotes(initial);
    lastSavedRef.current = initial;
    setSaveState('idle');
    setErrorMsg('');
  }, [application._id, application.notes]);

  useEffect(() => {
    if (debouncedNotes === lastSavedRef.current) return;
    let cancelled = false;

    async function persist() {
      setSaveState('saving');
      setErrorMsg('');
      try {
        await onSaveNotes(debouncedNotes.trim() ? debouncedNotes.trim() : null);
        if (!cancelled) {
          lastSavedRef.current = debouncedNotes;
          setSaveState('saved');
        }
      } catch (err) {
        if (!cancelled) {
          setSaveState('error');
          setErrorMsg(err?.message || 'Failed to save notes.');
        }
      }
    }

    persist();
    return () => {
      cancelled = true;
    };
  }, [debouncedNotes, onSaveNotes]);

  return (
    <div style={{ display: 'grid', gap: '10px' }}>
      <div className="field">
        <label htmlFor="sheet-notes-textarea">Notes</label>
        <textarea
          id="sheet-notes-textarea"
          rows={12}
          maxLength={5000}
          placeholder="Interview prep notes, referral context, or questions to ask..."
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            if (saveState === 'saved') setSaveState('idle');
          }}
        />
      </div>

      <div
        className="mono"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: saveState === 'error' ? 'var(--signal-text)' : 'var(--ink-secondary)',
        }}
        role="status"
        aria-live="polite"
      >
        <span>
          {saveState === 'saving' && 'Saving...'}
          {saveState === 'saved' && 'Saved'}
          {saveState === 'error' && errorMsg}
        </span>
        <span>{notes.length} / 5000</span>
      </div>
    </div>
  );
}
