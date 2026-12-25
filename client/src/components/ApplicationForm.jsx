import { useEffect, useRef, useState } from 'react';
import {
  BOARD_STATUSES,
  JOB_TYPES,
  PRIORITY_META,
  STATUS_LABELS,
  WORK_MODES,
} from '../lib/boardLogic';
import { isSafeHttpUrl } from '../lib/dates';

const INITIAL_FORM = {
  company: '',
  role: '',
  jobType: 'internship',
  workMode: 'onsite',
  location: '',
  status: 'wishlist',
  priority: 'medium',
  link: '',
  source: '',
  deadline: '',
  nextFollowUpAt: '',
  compensation: '',
  resumeVersion: '',
  tags: '',
  notes: '',
};

export default function ApplicationForm({ open, onClose, onCreate }) {
  const dialogRef = useRef(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setForm(INITIAL_FORM);
      setFieldErrors({});
      setServerError('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    const errors = {};
    if (!form.company.trim()) errors.company = 'Company is required.';
    if (!form.role.trim()) errors.role = 'Role is required.';
    if (form.link.trim() && !isSafeHttpUrl(form.link.trim())) {
      errors.link = 'Link must start with http:// or https://';
    }
    if (form.notes.length > 5000) {
      errors.notes = 'Notes must be at most 5000 characters.';
    }

    const parsedTags = form.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (parsedTags.length > 10) {
      errors.tags = 'At most 10 tags are allowed.';
    } else if (parsedTags.some((t) => t.length > 24)) {
      errors.tags = 'Each tag must be at most 24 characters.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      company: form.company.trim(),
      role: form.role.trim(),
      jobType: form.jobType,
      workMode: form.workMode,
      status: form.status,
      priority: form.priority,
    };

    if (form.location.trim()) payload.location = form.location.trim();
    if (form.link.trim()) payload.link = form.link.trim();
    if (form.source.trim()) payload.source = form.source.trim();
    if (form.deadline) payload.deadline = new Date(`${form.deadline}T12:00:00Z`).toISOString();
    if (form.nextFollowUpAt) {
      payload.nextFollowUpAt = new Date(`${form.nextFollowUpAt}T12:00:00Z`).toISOString();
    }
    if (form.compensation.trim()) payload.compensation = form.compensation.trim();
    if (form.resumeVersion.trim()) payload.resumeVersion = form.resumeVersion.trim();
    if (parsedTags.length > 0) payload.tags = [...new Set(parsedTags)];
    if (form.notes.trim()) payload.notes = form.notes.trim();

    setSubmitting(true);
    try {
      await onCreate(payload);
      onClose();
    } catch (err) {
      const msg = err?.message || 'Failed to save application.';
      const fieldMatch = /^([a-zA-Z]+):/.exec(msg);
      if (fieldMatch && Object.prototype.hasOwnProperty.call(INITIAL_FORM, fieldMatch[1])) {
        setFieldErrors({ [fieldMatch[1]]: msg });
      } else {
        setServerError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby="add-app-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal-header">
          <h2 id="add-app-title" className="modal-title">
            Add application
          </h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="modal-body" style={{ display: 'grid', gap: '14px' }}>
          {serverError && (
            <div className="inline-alert inline-alert-error" role="alert">
              {serverError}
            </div>
          )}

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="add-company">Company *</label>
              <input
                id="add-company"
                type="text"
                maxLength={100}
                value={form.company}
                onChange={(e) => setField('company', e.target.value)}
                aria-invalid={Boolean(fieldErrors.company)}
                required
              />
              {fieldErrors.company && <p className="field-error">{fieldErrors.company}</p>}
            </div>

            <div className="field">
              <label htmlFor="add-role">Role *</label>
              <input
                id="add-role"
                type="text"
                maxLength={120}
                value={form.role}
                onChange={(e) => setField('role', e.target.value)}
                aria-invalid={Boolean(fieldErrors.role)}
                required
              />
              {fieldErrors.role && <p className="field-error">{fieldErrors.role}</p>}
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="add-status">Status</label>
              <select
                id="add-status"
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
              >
                {BOARD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="add-priority">Priority</label>
              <select
                id="add-priority"
                value={form.priority}
                onChange={(e) => setField('priority', e.target.value)}
              >
                {Object.keys(PRIORITY_META).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="add-jobtype">Job type</label>
              <select
                id="add-jobtype"
                value={form.jobType}
                onChange={(e) => setField('jobType', e.target.value)}
              >
                {JOB_TYPES.map((jt) => (
                  <option key={jt} value={jt}>
                    {jt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="add-workmode">Work mode</label>
              <select
                id="add-workmode"
                value={form.workMode}
                onChange={(e) => setField('workMode', e.target.value)}
              >
                {WORK_MODES.map((wm) => (
                  <option key={wm} value={wm}>
                    {wm}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="add-location">Location</label>
              <input
                id="add-location"
                type="text"
                maxLength={120}
                value={form.location}
                onChange={(e) => setField('location', e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="add-deadline">Deadline</label>
              <input
                id="add-deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => setField('deadline', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="add-followup">Next follow-up</label>
              <input
                id="add-followup"
                type="date"
                value={form.nextFollowUpAt}
                onChange={(e) => setField('nextFollowUpAt', e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-link">Job link (http/https)</label>
            <input
              id="add-link"
              type="url"
              maxLength={500}
              placeholder="https://..."
              value={form.link}
              onChange={(e) => setField('link', e.target.value)}
              aria-invalid={Boolean(fieldErrors.link)}
            />
            {fieldErrors.link && <p className="field-error">{fieldErrors.link}</p>}
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="add-source">Source</label>
              <input
                id="add-source"
                type="text"
                maxLength={100}
                value={form.source}
                onChange={(e) => setField('source', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="add-compensation">Compensation</label>
              <input
                id="add-compensation"
                type="text"
                maxLength={60}
                value={form.compensation}
                onChange={(e) => setField('compensation', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="add-resume">Resume version</label>
              <input
                id="add-resume"
                type="text"
                maxLength={60}
                value={form.resumeVersion}
                onChange={(e) => setField('resumeVersion', e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-tags">Tags (comma-separated, max 10)</label>
            <input
              id="add-tags"
              type="text"
              placeholder="backend, fintech, summer"
              value={form.tags}
              onChange={(e) => setField('tags', e.target.value)}
              aria-invalid={Boolean(fieldErrors.tags)}
            />
            {fieldErrors.tags && <p className="field-error">{fieldErrors.tags}</p>}
          </div>

          <div className="field">
            <label htmlFor="add-notes">Notes</label>
            <textarea
              id="add-notes"
              rows={3}
              maxLength={5000}
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              aria-invalid={Boolean(fieldErrors.notes)}
            />
            {fieldErrors.notes && <p className="field-error">{fieldErrors.notes}</p>}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save application'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
