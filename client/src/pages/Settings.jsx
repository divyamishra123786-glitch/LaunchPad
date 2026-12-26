import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { buildBookmarkletCode } from '../lib/capture';
import { exportApplicationsCsv, exportProblemsCsv } from '../lib/csv';
import CsvImportSection from '../components/CsvImportSection';
import * as authApi from '../api/auth';

export default function Settings() {
  const { user, setUser, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { addToast } = useToast();

  const [weeklyApplications, setWeeklyApplications] = useState(
    String(user?.goals?.weeklyApplications ?? 0)
  );
  const [weeklyProblems, setWeeklyProblems] = useState(
    String(user?.goals?.weeklyProblems ?? 0)
  );
  const [goalsError, setGoalsError] = useState('');
  const [savingGoals, setSavingGoals] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [jsonImportData, setJsonImportData] = useState(null);
  const [jsonImportMode, setJsonImportMode] = useState('merge');
  const [importingJson, setImportingJson] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const deleteDialogRef = useRef(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const bookmarkletCode = (() => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      return buildBookmarkletCode(origin);
    } catch {
      return '';
    }
  })();

  async function handleCopyBookmarklet() {
    if (!bookmarkletCode) return;
    try {
      await navigator.clipboard.writeText(bookmarkletCode);
      addToast({ message: 'Bookmarklet code copied to clipboard.' });
    } catch {
      addToast({ type: 'error', message: 'Copy failed. Select and copy the code manually.' });
    }
  }

  useEffect(() => {
    setWeeklyApplications(String(user?.goals?.weeklyApplications ?? 0));
    setWeeklyProblems(String(user?.goals?.weeklyProblems ?? 0));
  }, [user?.goals?.weeklyApplications, user?.goals?.weeklyProblems]);

  async function handleSaveGoals(e) {
    e.preventDefault();
    setGoalsError('');

    const appsVal = Number(weeklyApplications);
    const probsVal = Number(weeklyProblems);

    if (
      weeklyApplications.trim() === '' ||
      !Number.isInteger(appsVal) ||
      appsVal < 0 ||
      appsVal > 100
    ) {
      setGoalsError('Weekly applications goal must be a whole number between 0 and 100.');
      return;
    }

    if (
      weeklyProblems.trim() === '' ||
      !Number.isInteger(probsVal) ||
      probsVal < 0 ||
      probsVal > 100
    ) {
      setGoalsError('Weekly DSA problems goal must be a whole number between 0 and 100.');
      return;
    }

    setSavingGoals(true);
    try {
      const res = await authApi.updateGoals({
        weeklyApplications: appsVal,
        weeklyProblems: probsVal,
      });
      if (res?.user) {
        setUser(res.user);
      }
      addToast({ message: 'Weekly goals updated.' });
    } catch (err) {
      setGoalsError(err?.message || 'Failed to update weekly goals.');
    } finally {
      setSavingGoals(false);
    }
  }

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

  async function handleExportCsv(kind) {
    setExporting(true);
    try {
      const payload = await authApi.exportUserData();
      const csvText =
        kind === 'applications'
          ? exportApplicationsCsv(payload.applications || [])
          : exportProblemsCsv(payload.problems || []);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `launchpad-${kind}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      addToast({ message: `Downloaded launchpad-${kind}.csv` });
    } catch (err) {
      addToast({
        type: 'error',
        message: err?.message || 'Failed to export CSV.',
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleJsonFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid LaunchPad JSON file');
      }
      setJsonImportData(parsed);
    } catch {
      addToast({ type: 'error', message: 'Could not parse JSON export file.' });
    }
  }

  async function handleConfirmJsonImport() {
    if (!jsonImportData) return;
    setImportingJson(true);
    try {
      const res = await authApi.importUserData({
        mode: jsonImportMode,
        data: jsonImportData,
      });
      setJsonImportData(null);
      addToast({
        message: `JSON import complete (${res.imported.applications} apps, ${res.imported.problems} problems).`,
      });
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'JSON import failed.' });
    } finally {
      setImportingJson(false);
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
        <h2>Weekly goals</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Set weekly targets from 0 to 100. Set a target to 0 to hide its progress bar.
        </p>
        {goalsError && (
          <div className="inline-alert inline-alert-error" role="alert">
            {goalsError}
          </div>
        )}
        <form onSubmit={handleSaveGoals} style={{ display: 'grid', gap: '12px' }} noValidate>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="goal-weekly-apps">Weekly applications</label>
              <input
                id="goal-weekly-apps"
                type="number"
                min={0}
                max={100}
                step={1}
                value={weeklyApplications}
                onChange={(e) => setWeeklyApplications(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="goal-weekly-problems">Weekly DSA problems</label>
              <input
                id="goal-weekly-problems"
                type="number"
                min={0}
                max={100}
                step={1}
                value={weeklyProblems}
                onChange={(e) => setWeeklyProblems(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={savingGoals}>
              {savingGoals ? 'Saving...' : 'Save goals'}
            </button>
          </div>
        </form>
      </section>

      <section className="settings-section">
        <h2>Job page quick-capture bookmarklet</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Save any job posting to your Wishlist in one click. No cross-site API calls or tokens
          are used—the bookmarklet simply opens LaunchPad at <code>/capture</code> with the page
          title, URL, and selected text.
        </p>
        <div className="field" style={{ marginBottom: '10px' }}>
          <label htmlFor="bookmarklet-code">Bookmarklet code</label>
          <textarea
            id="bookmarklet-code"
            readOnly
            rows={3}
            className="mono"
            style={{ fontSize: '12px' }}
            value={bookmarkletCode}
          />
        </div>
        <button type="button" className="btn" onClick={handleCopyBookmarklet}>
          Copy code
        </button>
        <ol style={{ marginTop: '12px', paddingLeft: '18px', color: 'var(--ink-secondary)', fontSize: '14px' }}>
          <li>Click Copy code above.</li>
          <li>Create a new bookmark in your browser’s bookmarks bar and name it “Save to LaunchPad”.</li>
          <li>Paste the copied code into the bookmark’s URL / Location field and save.</li>
          <li>On any job posting, optionally highlight the description and click the bookmark.</li>
        </ol>
      </section>

      <section className="settings-section">
        <h2>Your data</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Download a complete JSON copy of your profile, applications, stage history, contacts,
          DSA problems, and review history.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            className="btn"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? 'Preparing download...' : 'Download JSON'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => handleExportCsv('applications')}
            disabled={exporting}
          >
            Export Applications CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => handleExportCsv('problems')}
            disabled={exporting}
          >
            Export DSA Problems CSV
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h2>Import CSV</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Import applications or DSA problems from a CSV file with automatic column mapping and
          row validation.
        </p>
        <CsvImportSection />
      </section>

      <section className="settings-section">
        <h2>Import JSON backup</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Restore a LaunchPad JSON export. Any user IDs in the file are ignored and all items are
          assigned to your account.
        </p>
        <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
          Choose JSON file
          <input type="file" accept="application/json,.json" onChange={handleJsonFile} className="sr-only" />
        </label>

        {jsonImportData && (
          <div className="inline-alert inline-alert-warn" style={{ marginTop: '12px' }}>
            <p style={{ margin: '0 0 8px' }}>
              Ready to import {(jsonImportData.applications || []).length} applications and{' '}
              {(jsonImportData.problems || []).length} problems.
            </p>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="radio"
                  name="json-import-mode"
                  value="merge"
                  checked={jsonImportMode === 'merge'}
                  onChange={() => setJsonImportMode('merge')}
                />
                <span>Merge with existing</span>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="radio"
                  name="json-import-mode"
                  value="replace"
                  checked={jsonImportMode === 'replace'}
                  onChange={() => setJsonImportMode('replace')}
                />
                <span>Replace all existing data</span>
              </label>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={importingJson}
                onClick={handleConfirmJsonImport}
              >
                {importingJson ? 'Importing...' : 'Run JSON import'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setJsonImportData(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="settings-section">
        <h2>Privacy note</h2>
        <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
          LaunchPad stores your name, email address, bcrypt-hashed password, weekly goals, job
          applications (notes, stage history, contacts), and DSA problems (notes, approach, review
          history) in MongoDB. Your session token lives in an httpOnly cookie and is never stored
          in localStorage; only UI preferences (theme, tab, and list filters) are saved locally in
          your browser.
        </p>
      </section>

      <section className="settings-section" aria-labelledby="settings-security-heading">
        <h2 id="settings-security-heading">Security</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPasswordError('');
            setChangingPassword(true);
            try {
              await authApi.changePassword({ currentPassword, newPassword });
              setCurrentPassword('');
              setNewPassword('');
              addToast('Password changed and older sessions revoked');
            } catch (err) {
              setPasswordError(err.message || 'Could not change password');
            } finally {
              setChangingPassword(false);
            }
          }}
          style={{ display: 'grid', gap: '12px', maxWidth: '360px', marginBottom: '20px' }}
          noValidate
        >
          {passwordError && (
            <div className="inline-alert inline-alert-error" role="alert">
              {passwordError}
            </div>
          )}
          <div className="field">
            <label htmlFor="settings-current-pw">Current password</label>
            <input
              id="settings-current-pw"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="settings-new-pw">New password (10+ chars, letter &amp; number)</label>
            <input
              id="settings-new-pw"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={changingPassword}>
              {changingPassword ? 'Updating...' : 'Change password'}
            </button>
          </div>
        </form>

        <div>
          <button
            type="button"
            className="btn"
            disabled={loggingOutAll}
            onClick={async () => {
              setLoggingOutAll(true);
              try {
                await authApi.logoutAll();
                setUser(null);
                addToast('Logged out from all devices');
              } catch (err) {
                addToast(err.message || 'Failed to log out everywhere', 'error');
              } finally {
                setLoggingOutAll(false);
              }
            }}
          >
            {loggingOutAll ? 'Signing out...' : 'Log out everywhere'}
          </button>
          <p className="muted" style={{ marginTop: '6px', fontSize: '0.85rem' }}>
            Revokes all active sessions across browsers. Note: LaunchPad does not send email-based password resets.
          </p>
        </div>
      </section>

      <section className="settings-section">
        <h2>Delete account</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          Permanently delete your account, every application, and every DSA problem associated
          with it. This action cannot be undone.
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
