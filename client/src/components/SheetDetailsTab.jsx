import { useEffect, useState } from 'react';
import { JOB_TYPES, PRIORITY_META, WORK_MODES } from '../lib/boardLogic';
import { isSafeHttpUrl, toDateInputValue } from '../lib/dates';

function toFormState(app) {
  return {
    company: app.company || '',
    role: app.role || '',
    jobType: app.jobType || 'full-time',
    workMode: app.workMode || 'onsite',
    location: app.location || '',
    priority: app.priority || 'medium',
    link: app.link || '',
    source: app.source || '',
    deadline: toDateInputValue(app.deadline),
    appliedAt: toDateInputValue(app.appliedAt),
    nextFollowUpAt: toDateInputValue(app.nextFollowUpAt),
    compensation: app.compensation || '',
    resumeVersion: app.resumeVersion || '',
    resumeId: app.resumeId || '',
    jobDescription: app.jobDescription || '',
    tags: Array.isArray(app.tags) ? app.tags.join(', ') : '',
  };
}

export default function SheetDetailsTab({
  application,
  resumes = [],
  onSave,
  onDirtyChange,
}) {
  const [form, setForm] = useState(() => toFormState(application));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(toFormState(application));
    setFieldErrors({});
    setServerError('');
    onDirtyChange(false);
  }, [application, onDirtyChange]);

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    onDirtyChange(true);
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
      priority: form.priority,
      location: form.location.trim() ? form.location.trim() : null,
      link: form.link.trim() ? form.link.trim() : null,
      source: form.source.trim() ? form.source.trim() : null,
      deadline: form.deadline ? new Date(`${form.deadline}T12:00:00Z`).toISOString() : null,
      appliedAt: form.appliedAt ? new Date(`${form.appliedAt}T12:00:00Z`).toISOString() : null,
      nextFollowUpAt: form.nextFollowUpAt
        ? new Date(`${form.nextFollowUpAt}T12:00:00Z`).toISOString()
        : null,
      compensation: form.compensation.trim() ? form.compensation.trim() : null,
      resumeVersion: form.resumeVersion.trim() ? form.resumeVersion.trim() : null,
      resumeId: form.resumeId ? form.resumeId : null,
      jobDescription: form.jobDescription ? form.jobDescription : null,
      tags: [...new Set(parsedTags)],
    };

    setSaving(true);
    try {
      await onSave(payload);
      onDirtyChange(false);
    } catch (err) {
      const msg = err?.message || 'Failed to update application.';
      const fieldMatch = /^([a-zA-Z]+):/.exec(msg);
      if (fieldMatch && Object.prototype.hasOwnProperty.call(form, fieldMatch[1])) {
        setFieldErrors({ [fieldMatch[1]]: msg });
      } else {
        setServerError(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }} noValidate>
      {serverError && (
        <div className="inline-alert inline-alert-error" role="alert">
          {serverError}
        </div>
      )}

      <div className="form-grid-2">
        <div className="field">
          <label htmlFor="detail-company">Company</label>
          <input
            id="detail-company"
            type="text"
            maxLength={100}
            value={form.company}
            onChange={(e) => updateField('company', e.target.value)}
            aria-invalid={Boolean(fieldErrors.company)}
          />
          {fieldErrors.company && <p className="field-error">{fieldErrors.company}</p>}
        </div>

        <div className="field">
          <label htmlFor="detail-role">Role</label>
          <input
            id="detail-role"
            type="text"
            maxLength={120}
            value={form.role}
            onChange={(e) => updateField('role', e.target.value)}
            aria-invalid={Boolean(fieldErrors.role)}
          />
          {fieldErrors.role && <p className="field-error">{fieldErrors.role}</p>}
        </div>
      </div>

      <div className="form-grid-3">
        <div className="field">
          <label htmlFor="detail-priority">Priority</label>
          <select
            id="detail-priority"
            value={form.priority}
            onChange={(e) => updateField('priority', e.target.value)}
          >
            {Object.keys(PRIORITY_META).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="detail-jobtype">Job type</label>
          <select
            id="detail-jobtype"
            value={form.jobType}
            onChange={(e) => updateField('jobType', e.target.value)}
          >
            {JOB_TYPES.map((jt) => (
              <option key={jt} value={jt}>
                {jt}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="detail-workmode">Work mode</label>
          <select
            id="detail-workmode"
            value={form.workMode}
            onChange={(e) => updateField('workMode', e.target.value)}
          >
            {WORK_MODES.map((wm) => (
              <option key={wm} value={wm}>
                {wm}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-grid-2">
        <div className="field">
          <label htmlFor="detail-location">Location</label>
          <input
            id="detail-location"
            type="text"
            maxLength={120}
            value={form.location}
            onChange={(e) => updateField('location', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="detail-source">Source</label>
          <input
            id="detail-source"
            type="text"
            maxLength={100}
            value={form.source}
            onChange={(e) => updateField('source', e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="detail-link">Job link</label>
        <input
          id="detail-link"
          type="url"
          maxLength={500}
          value={form.link}
          onChange={(e) => updateField('link', e.target.value)}
          aria-invalid={Boolean(fieldErrors.link)}
        />
        {fieldErrors.link && <p className="field-error">{fieldErrors.link}</p>}
      </div>

      <div className="form-grid-3">
        <div className="field">
          <label htmlFor="detail-deadline">Deadline</label>
          <input
            id="detail-deadline"
            type="date"
            value={form.deadline}
            onChange={(e) => updateField('deadline', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="detail-applied">Applied on</label>
          <input
            id="detail-applied"
            type="date"
            value={form.appliedAt}
            onChange={(e) => updateField('appliedAt', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="detail-followup">Next follow-up</label>
          <input
            id="detail-followup"
            type="date"
            value={form.nextFollowUpAt}
            onChange={(e) => updateField('nextFollowUpAt', e.target.value)}
          />
        </div>
      </div>

      <div className="form-grid-2">
        <div className="field">
          <label htmlFor="detail-comp">Compensation</label>
          <input
            id="detail-comp"
            type="text"
            maxLength={60}
            value={form.compensation}
            onChange={(e) => updateField('compensation', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="detail-resume">Resume version (text)</label>
          <input
            id="detail-resume"
            type="text"
            maxLength={60}
            value={form.resumeVersion}
            onChange={(e) => updateField('resumeVersion', e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="detail-resume-id">Linked resume from vault</label>
        <select
          id="detail-resume-id"
          value={form.resumeId}
          onChange={(e) => updateField('resumeId', e.target.value)}
        >
          <option value="">None</option>
          {resumes.map((r) => (
            <option key={r._id} value={r._id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="detail-jd">Job description (used for ATS match)</label>
        <textarea
          id="detail-jd"
          rows={4}
          maxLength={20000}
          value={form.jobDescription}
          onChange={(e) => updateField('jobDescription', e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="detail-tags">Tags (comma-separated)</label>
        <input
          id="detail-tags"
          type="text"
          value={form.tags}
          onChange={(e) => updateField('tags', e.target.value)}
          aria-invalid={Boolean(fieldErrors.tags)}
        />
        {fieldErrors.tags && <p className="field-error">{fieldErrors.tags}</p>}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
