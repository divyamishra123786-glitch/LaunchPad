import { useEffect, useRef, useState } from 'react';
import { STATUS_LABELS } from '../lib/boardLogic';

export default function StatusNoteDialog({ pendingMove, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingMove) {
      setNote('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingMove]);

  if (!pendingMove) {
    return <dialog ref={dialogRef} className="modal-dialog" />;
  }

  const targetLabel = STATUS_LABELS[pendingMove.targetStatus] || pendingMove.targetStatus;

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby="status-note-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(note.trim());
        }}
      >
        <div className="modal-header">
          <h2 id="status-note-title" className="modal-title">
            Move {pendingMove.application.company} to {targetLabel}
          </h2>
        </div>
        <div className="modal-body">
          <div className="field">
            <label htmlFor="status-transition-note">Optional note</label>
            <textarea
              id="status-transition-note"
              rows={3}
              maxLength={500}
              placeholder={
                pendingMove.targetStatus === 'offer'
                  ? 'Compensation details, deadline, or next steps...'
                  : 'Feedback or reason...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Move to {targetLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
