import { useEffect, useRef } from 'react';

const SHORTCUTS = [
  { key: '/ or n', description: 'Focus quick add bar' },
  { key: 'p', description: 'Open DSA quick log' },
  { key: 'b', description: 'Go to Board' },
  { key: 'l', description: 'Go to List' },
  { key: 'd', description: 'Go to Dashboard' },
  { key: '1 – 4', description: 'Grade DSA review (Again, Hard, Good, Easy)' },
  { key: 'Alt + Left / Right', description: 'Move focused card to neighbouring column' },
  { key: '?', description: 'Open keyboard shortcuts' },
  { key: 'Esc', description: 'Close open dialog or sheet' },
];

export default function ShortcutsDialog({ open, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby="shortcuts-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-header">
        <h2 id="shortcuts-title" className="modal-title">
          Keyboard shortcuts
        </h2>
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="modal-body">
        <dl style={{ margin: 0, display: 'grid', gap: '12px' }}>
          {SHORTCUTS.map((item) => (
            <div
              key={item.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
                paddingBottom: '8px',
                borderBottom: '1px solid var(--rule-inner)',
              }}
            >
              <dt className="mono" style={{ fontWeight: 500 }}>
                {item.key}
              </dt>
              <dd style={{ margin: 0, color: 'var(--ink-secondary)' }}>{item.description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </dialog>
  );
}
