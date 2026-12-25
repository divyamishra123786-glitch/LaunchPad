import { useState } from 'react';
import { formatDateShort, isSafeHttpUrl } from '../lib/dates';

const EMPTY_CONTACT = {
  name: '',
  role: '',
  email: '',
  linkedin: '',
  lastContactedAt: '',
  note: '',
};

export default function SheetContactsTab({
  application,
  onAddContact,
  onDeleteContact,
}) {
  const [form, setForm] = useState(EMPTY_CONTACT);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const contacts = Array.isArray(application.contacts) ? application.contacts : [];
  const atLimit = contacts.length >= 20;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('Contact name is required.');
      return;
    }
    if (form.linkedin.trim() && !isSafeHttpUrl(form.linkedin.trim())) {
      setError('LinkedIn URL must start with http:// or https://');
      return;
    }

    const payload = { name: form.name.trim() };
    if (form.role.trim()) payload.role = form.role.trim();
    if (form.email.trim()) payload.email = form.email.trim();
    if (form.linkedin.trim()) payload.linkedin = form.linkedin.trim();
    if (form.note.trim()) payload.note = form.note.trim();
    if (form.lastContactedAt) {
      payload.lastContactedAt = new Date(`${form.lastContactedAt}T12:00:00Z`).toISOString();
    }

    setSubmitting(true);
    try {
      await onAddContact(application._id, payload);
      setForm(EMPTY_CONTACT);
    } catch (err) {
      setError(err?.message || 'Failed to add contact.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {contacts.length === 0 ? (
        <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
          No contacts added yet.
        </p>
      ) : (
        <ul className="contacts-list">
          {contacts.map((c) => (
            <li key={c._id} className="contact-row">
              <div>
                <div className="contact-name">
                  {c.name}
                  {c.role ? ` — ${c.role}` : ''}
                </div>
                <div className="contact-meta">
                  {c.email && <span>{c.email} </span>}
                  {c.linkedin && isSafeHttpUrl(c.linkedin) && (
                    <a href={c.linkedin} target="_blank" rel="noopener noreferrer">
                      LinkedIn
                    </a>
                  )}
                  {c.lastContactedAt && (
                    <span className="mono"> Last contacted: {formatDateShort(c.lastContactedAt)}</span>
                  )}
                </div>
                {c.note && <div className="contact-meta">{c.note}</div>}
              </div>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => onDeleteContact(application._id, c._id)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 style={{ fontSize: '15px', margin: '16px 0 12px' }}>
        Add contact ({contacts.length} / 20)
      </h3>

      {error && (
        <div className="inline-alert inline-alert-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }} noValidate>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="contact-name">Name *</label>
            <input
              id="contact-name"
              type="text"
              maxLength={100}
              value={form.name}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="contact-role">Role</label>
            <input
              id="contact-role"
              type="text"
              maxLength={100}
              value={form.role}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="contact-email">Email</label>
            <input
              id="contact-email"
              type="email"
              maxLength={254}
              value={form.email}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="contact-last">Last contacted</label>
            <input
              id="contact-last"
              type="date"
              value={form.lastContactedAt}
              disabled={atLimit || submitting}
              onChange={(e) => setForm((p) => ({ ...p, lastContactedAt: e.target.value }))}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="contact-linkedin">LinkedIn URL</label>
          <input
            id="contact-linkedin"
            type="url"
            maxLength={300}
            placeholder="https://linkedin.com/in/..."
            value={form.linkedin}
            disabled={atLimit || submitting}
            onChange={(e) => setForm((p) => ({ ...p, linkedin: e.target.value }))}
          />
        </div>

        <div className="field">
          <label htmlFor="contact-note">Note</label>
          <input
            id="contact-note"
            type="text"
            maxLength={1000}
            value={form.note}
            disabled={atLimit || submitting}
            onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={atLimit || submitting}>
          {atLimit ? 'Contact limit reached (20)' : submitting ? 'Adding...' : 'Add contact'}
        </button>
      </form>
    </div>
  );
}
