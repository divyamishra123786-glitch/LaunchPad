import { useEffect, useRef, useState } from 'react';
import { STATUS_LABELS } from '../lib/boardLogic';
import { isSafeHttpUrl } from '../lib/dates';
import ConfirmDialog from './ConfirmDialog';
import SheetDetailsTab from './SheetDetailsTab';
import SheetNotesTab from './SheetNotesTab';

const TABS = [
  { id: 'details', label: 'Details' },
  { id: 'rounds', label: 'Rounds' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'notes', label: 'Notes' },
];

export default function DetailSheet({
  application,
  resumes = [],
  onClose,
  onUpdate,
  onDelete,
  roundsTabSlot,
  timelineTabSlot,
  contactsTabSlot,
}) {
  const dialogRef = useRef(null);
  const [activeTab, setActiveTab] = useState('details');
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (application) {
      setActiveTab('details');
      setIsDirty(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [application]);

  function requestClose() {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      onClose();
    }
  }

  if (!application) {
    return <dialog ref={dialogRef} className="detail-sheet" />;
  }

  return (
    <>
      <dialog
        ref={dialogRef}
        className="detail-sheet"
        aria-labelledby="detail-sheet-title"
        onCancel={(e) => {
          e.preventDefault();
          requestClose();
        }}
      >
        <header className="sheet-header">
          <div>
            <h2 id="detail-sheet-title" className="sheet-title">
              {application.company}
            </h2>
            <p className="sheet-subtitle">
              {application.role} — {STATUS_LABELS[application.status] || application.status}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {isSafeHttpUrl(application.link) && (
              <a
                href={application.link}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                Open link
              </a>
            )}
            <button type="button" className="btn btn-sm" onClick={requestClose}>
              Close
            </button>
          </div>
        </header>

        <div className="sheet-tabs" role="tablist" aria-label="Application sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className="sheet-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="sheet-body" role="tabpanel">
          {activeTab === 'details' && (
            <SheetDetailsTab
              application={application}
              resumes={resumes}
              onSave={(payload) => onUpdate(application._id, payload)}
              onDirtyChange={setIsDirty}
            />
          )}
          {activeTab === 'rounds' && roundsTabSlot}
          {activeTab === 'timeline' && timelineTabSlot}
          {activeTab === 'contacts' && contactsTabSlot}
          {activeTab === 'notes' && (
            <SheetNotesTab
              application={application}
              onSaveNotes={(notes) => onUpdate(application._id, { notes })}
            />
          )}
        </div>

        <footer className="sheet-footer">
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Delete application
          </button>
          <span className="mono" style={{ fontSize: '12px', color: 'var(--ink-secondary)' }}>
            {isDirty ? 'Unsaved changes' : 'Up to date'}
          </span>
        </footer>
      </dialog>

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Discard unsaved changes?"
        message="You have unsaved edits in Details. Close without saving?"
        confirmLabel="Discard"
        danger
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          setIsDirty(false);
          onClose();
        }}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete ${application.company}?`}
        message="This will permanently delete this application, its stage history, and its contacts."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await onDelete(application._id);
          onClose();
        }}
      />
    </>
  );
}
