import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import * as authApi from '../api/auth';

export default function Settings() {
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { addToast } = useToast();

  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const deleteDialogRef = useRef(null);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteOpen && !dialog.open) {
      setPassword('');
      setDeleteError('');
      dialog.showModal();
    } else if (!deleteOpen && dialog.open) {
      dialog.close();
    }
  }, [deleteOpen]);

  async function handleExport() {
    setExporting(true);
    try {
      const payload = await authApi.exportUserData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'launchpad-export.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      addToast({ message: 'Downloaded launchpad-export.json' });
    } catch (err) {
      addToast({
        type: 'error',
        message: err?.message || 'Failed to export data.',
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setDeleteError('');

    if (!password) {
      setDeleteError('Enter your password to confirm.');
      return;
    }

    setDeleting(true);
    try {
      await authApi.deleteAccount({ password });
      setDeleteOpen(false);
      await refreshUser();
      addToast({ message: 'Account and all data deleted.' });
    } catch (err) {
      setDeleteError(err?.message || 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-container" style={{ maxWidth: '720px' }}>
      <header className="page-header">
        <h1 className="page-title">Settings</h1>
      </header>

      <section className="settings-section">
        <h2>Account</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Signed in as <strong>{user?.name}</strong> ({user?.email})
        </p>
      </section>

      <section className="settings-section">
        <h2>Appearance</h2>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${theme === 'light' ? 'btn-primary' : ''}`}
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
          >
            Light theme
          </button>
          <button
            type="button"
            className={`btn ${theme === 'dark' ? 'btn-primary' : ''}`}
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
          >
            Dark ink theme
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h2>Your data</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Download a complete JSON copy of your profile, applications, stage history, and contacts.
        </p>
        <button
          type="button"
          className="btn"
          onClick={handleExport}
          disabled={exporting}
        >
          {exporting ? 'Preparing download...' : 'Download my data (JSON)'}
        </button>
      </section>

      <section className="settings-section">
        <h2>Privacy note</h2>
        <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
          LaunchPad stores your name, email address, bcrypt-hashed password, and the job
          applications, notes, stage history, and contacts you enter in MongoDB. Your session token
          lives in an httpOnly cookie and is never stored in localStorage; only UI preferences
          (theme and list filters) are saved locally in your browser.
        </p>
      </section>

      <section className="settings-section">
        <h2>Delete account</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Permanently delete your account and every application associated with it. This action
          cannot be undone.
        </p>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => setDeleteOpen(true)}
        >
          Delete my account
        </button>
      </section>

      <dialog
        ref={deleteDialogRef}
        className="modal-dialog"
        aria-labelledby="delete-account-title"
        onCancel={(e) => {
          e.preventDefault();
          setDeleteOpen(false);
        }}
      >
        <form onSubmit={handleDeleteAccount} noValidate>
          <div className="modal-header">
            <h2 id="delete-account-title" className="modal-title">
              Confirm account deletion
            </h2>
          </div>
          <div className="modal-body" style={{ display: 'grid', gap: '12px' }}>
            <p style={{ margin: 0 }}>
              Enter your password to permanently delete your account and all stored applications.
            </p>
            {deleteError && (
              <div className="inline-alert inline-alert-error" role="alert">
                {deleteError}
              </div>
            )}
            <div className="field">
              <label htmlFor="delete-account-password">Password</label>
              <input
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn" onClick={() => setDeleteOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete permanently'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
