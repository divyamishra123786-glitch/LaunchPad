import { useCallback, useEffect, useState } from 'react';
import * as resumesApi from '../api/resumes';
import { useToast } from '../context/ToastContext';
import { readPref, writePref } from '../lib/storage';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { ListSkeleton } from '../components/Skeletons';
import ResumeCompareTab from '../components/ResumeCompareTab';
import ResumePerformanceTab from '../components/ResumePerformanceTab';
import ResumeMatchTab from '../components/ResumeMatchTab';

const TABS = [
  { id: 'versions', label: 'Versions' },
  { id: 'compare', label: 'Compare' },
  { id: 'performance', label: 'Performance' },
  { id: 'match', label: 'ATS Match' },
];

function toFormState(resume) {
  return {
    name: resume.name || '',
    targetRole: resume.targetRole || '',
    content: resume.content || '',
    notes: resume.notes || '',
    tags: Array.isArray(resume.tags) ? resume.tags.join(', ') : '',
    isDefault: Boolean(resume.isDefault),
  };
}

export default function Resumes({
  applications = [],
  onApplicationUpdated,
  compareSlot,
  performanceSlot,
  matchSlot,
}) {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState(() => readPref('resumesTab', 'versions'));
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await resumesApi.listResumes();
      const items = res?.items || [];
      setResumes(items);
      if (items.length > 0 && !selectedId) {
        setSelectedId(items[0]._id);
        setForm(toFormState(items[0]));
      }
    } catch (err) {
      setError(err?.message || 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadResumes();
  }, []);

  function selectTab(id) {
    setActiveTab(id);
    writePref('resumesTab', id);
  }

  function handleSelectResume(r) {
    setCreatingNew(false);
    setSelectedId(r._id);
    setForm(toFormState(r));
  }

  function handleStartNew() {
    setCreatingNew(true);
    setSelectedId(null);
    setForm({
      name: '',
      targetRole: '',
      content: '',
      notes: '',
      tags: '',
      isDefault: resumes.length === 0,
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form) return;
    if (!form.name.trim()) {
      addToast({ type: 'error', message: 'Resume name is required.' });
      return;
    }

    const parsedTags = form.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8);

    const payload = {
      name: form.name.trim(),
      targetRole: form.targetRole.trim(),
      content: form.content,
      notes: form.notes.trim(),
      tags: [...new Set(parsedTags)],
      isDefault: form.isDefault,
    };

    setSaving(true);
    try {
      if (creatingNew) {
        const res = await resumesApi.createResume(payload);
        if (res?.resume) {
          addToast({ message: `Created resume "${res.resume.name}"` });
          setCreatingNew(false);
          setSelectedId(res.resume._id);
          await loadResumes();
          setForm(toFormState(res.resume));
        }
      } else if (selectedId) {
        const res = await resumesApi.updateResume(selectedId, payload);
        if (res?.resume) {
          addToast({ message: `Saved "${res.resume.name}"` });
          await loadResumes();
          setForm(toFormState(res.resume));
        }
      }
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Could not save resume.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicate() {
    if (!selectedId) return;
    try {
      const res = await resumesApi.duplicateResume(selectedId);
      if (res?.resume) {
        addToast({ message: `Duplicated as "${res.resume.name}"` });
        await loadResumes();
        setSelectedId(res.resume._id);
        setForm(toFormState(res.resume));
      }
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to duplicate resume.' });
    }
  }

  async function handleSetDefault() {
    if (!selectedId) return;
    try {
      const res = await resumesApi.updateResume(selectedId, { isDefault: true });
      if (res?.resume) {
        addToast({ message: `"${res.resume.name}" set as default` });
        await loadResumes();
        setForm(toFormState(res.resume));
      }
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to set default.' });
    }
  }

  async function handleDelete() {
    if (!selectedId) return;
    try {
      await resumesApi.deleteResume(selectedId);
      addToast({ message: 'Resume deleted' });
      setConfirmDeleteOpen(false);
      setSelectedId(null);
      setForm(null);
      await loadResumes();
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to delete resume.' });
    }
  }

  const selectedResume = resumes.find((r) => r._id === selectedId) || null;

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">Resumes</h1>
        <span className="mono" style={{ color: 'var(--ink-secondary)' }}>
          {resumes.length} / 30 versions
        </span>
      </header>

      <div className="dsa-tabs" role="tablist" aria-label="Resume sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="dsa-tab"
            onClick={() => selectTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <ListSkeleton />}

      {!loading && error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadResumes}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && activeTab === 'versions' && (
        <>
          {resumes.length === 0 && !creatingNew ? (
            <EmptyState
              title="No resume versions yet"
              description="Resumes are stored as pasted plain text so you can version, diff, and match them against job descriptions."
              actionLabel="New resume version"
              onAction={handleStartNew}
            />
          ) : (
            <div className="resumes-layout">
              <aside className="resumes-sidebar" aria-label="Resume versions">
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  disabled={resumes.length >= 30}
                  onClick={handleStartNew}
                >
                  New version
                </button>

                <ul className="resume-version-list">
                  {resumes.map((r) => (
                    <li
                      key={r._id}
                      className={`resume-version-item ${selectedId === r._id && !creatingNew ? 'is-selected' : ''}`}
                      tabIndex={0}
                      onClick={() => handleSelectResume(r)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectResume(r);
                        }
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700 }}>{r.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--ink-secondary)' }}>
                          {r.targetRole || 'No target role'}
                        </div>
                      </div>
                      {r.isDefault && <span className="tag-pill">Default</span>}
                    </li>
                  ))}
                </ul>
              </aside>

              {form && (
                <form className="resume-editor" onSubmit={handleSave} noValidate>
                  <div className="form-grid-2">
                    <div className="field">
                      <label htmlFor="res-name">Version name *</label>
                      <input
                        id="res-name"
                        type="text"
                        maxLength={60}
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="res-role">Target role</label>
                      <input
                        id="res-role"
                        type="text"
                        maxLength={80}
                        placeholder="e.g. Backend SWE Intern"
                        value={form.targetRole}
                        onChange={(e) => setForm((p) => ({ ...p, targetRole: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="res-content">
                      Resume plain text (paste your resume text here — no file upload needed)
                    </label>
                    <textarea
                      id="res-content"
                      className="resume-content-textarea"
                      maxLength={30000}
                      placeholder="Paste your plain-text resume here..."
                      value={form.content}
                      onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                    />
                    <div
                      className="mono"
                      style={{ fontSize: '12px', color: 'var(--ink-secondary)', textAlign: 'right' }}
                    >
                      {form.content.length} / 30000
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label htmlFor="res-tags">Tags (comma-separated, max 8)</label>
                      <input
                        id="res-tags"
                        type="text"
                        value={form.tags}
                        onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="res-notes">Notes</label>
                      <input
                        id="res-notes"
                        type="text"
                        maxLength={1000}
                        value={form.notes}
                        onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {!creatingNew && selectedResume && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={selectedResume.isDefault}
                            onClick={handleSetDefault}
                          >
                            {selectedResume.isDefault ? 'Default' : 'Set default'}
                          </button>
                          <button type="button" className="btn btn-sm" onClick={handleDuplicate}>
                            Duplicate
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setConfirmDeleteOpen(true)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'Saving...' : creatingNew ? 'Create resume' : 'Save changes'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </>
      )}

      {!loading && !error && activeTab === 'compare' && (
        <ResumeCompareTab resumes={resumes} />
      )}
      {!loading && !error && activeTab === 'performance' && <ResumePerformanceTab />}
      {!loading && !error && activeTab === 'match' && (
        <ResumeMatchTab
          resumes={resumes}
          applications={applications}
          onApplicationUpdated={onApplicationUpdated}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Delete ${selectedResume?.name || 'resume'}?`}
        message="Applications linked to this resume will not be deleted; their resume link will be cleared."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
