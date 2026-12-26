import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  CAPTURE_STORAGE_KEY,
  isValidHttpUrl,
  parseCaptureParams,
} from '../lib/capture';
import * as appsApi from '../api/applications';

function loadInitialCapture(search) {
  const fromQuery = parseCaptureParams(search);
  if (fromQuery.hasAny) {
    try {
      window.sessionStorage.setItem(CAPTURE_STORAGE_KEY, JSON.stringify(fromQuery));
    } catch {
      // Ignore sessionStorage errors
    }
    return fromQuery;
  }

  try {
    const raw = window.sessionStorage.getItem(CAPTURE_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Ignore sessionStorage errors
  }

  return fromQuery;
}

export default function Capture({ onCreated }) {
  const { status } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [initial] = useState(() => loadInitialCapture(location.search));
  const [company, setCompany] = useState(initial.company || '');
  const [role, setRole] = useState(initial.role || '');
  const [link, setLink] = useState(initial.link || '');
  const [jobDescription, setJobDescription] = useState(initial.jobDescription || '');
  const [error, setError] = useState(initial.linkError || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated' && location.search) {
      try {
        const parsed = parseCaptureParams(location.search);
        window.sessionStorage.setItem(CAPTURE_STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // Ignore sessionStorage errors
      }
    }
  }, [status, location.search]);

  if (status === 'loading') {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        <div className="skeleton skeleton-line" style={{ width: '180px' }} />
        <div className="skeleton skeleton-block" />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');

    if (!company.trim()) {
      setError('Company is required.');
      return;
    }
    if (!role.trim()) {
      setError('Role is required.');
      return;
    }
    if (link.trim() && !isValidHttpUrl(link.trim())) {
      setError('Link must start with http:// or https://');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        company: company.trim().slice(0, 100),
        role: role.trim().slice(0, 120),
        status: 'wishlist',
      };
      if (link.trim()) payload.link = link.trim().slice(0, 500);
      if (jobDescription.trim()) payload.jobDescription = jobDescription.trim().slice(0, 20000);

      const res = await appsApi.createApplication(payload);
      try {
        window.sessionStorage.removeItem(CAPTURE_STORAGE_KEY);
      } catch {
        // Ignore
      }
      if (res?.application && onCreated) {
        onCreated(res.application);
      }
      addToast({ message: `Saved ${payload.company} to Wishlist` });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Failed to save application.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-container" style={{ maxWidth: '640px' }}>
      <header className="page-header">
        <h1 className="page-title">Capture job posting</h1>
      </header>

      <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
        Review and edit the captured details below. Nothing is saved until you click Save to
        wishlist.
      </p>

      {error && (
        <div className="inline-alert inline-alert-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} style={{ display: 'grid', gap: '14px' }} noValidate>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="capture-company">Company *</label>
            <input
              id="capture-company"
              type="text"
              maxLength={100}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="capture-role">Role *</label>
            <input
              id="capture-role"
              type="text"
              maxLength={120}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="capture-link">Job link (http/https)</label>
          <input
            id="capture-link"
            type="url"
            maxLength={500}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="capture-desc">Selected job description</label>
          <textarea
            id="capture-desc"
            rows={6}
            maxLength={2000}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={() => navigate('/')}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save to wishlist'}
          </button>
        </div>
      </form>
    </div>
  );
}
