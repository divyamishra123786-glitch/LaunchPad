import { useMemo, useState } from 'react';
import {
  APPLICATION_CSV_FIELDS,
  PROBLEM_CSV_FIELDS,
  autoMapColumns,
  getApplicationCsvTemplate,
  getProblemCsvTemplate,
  parseCsv,
} from '../lib/csv';
import { isSafeHttpUrl } from '../lib/dates';
import * as appsApi from '../api/applications';
import * as dsaApi from '../api/dsa';
import { useToast } from '../context/ToastContext';

function buildMappedRow(rawRow, mapping, kind) {
  const get = (key) => {
    const idx = mapping[key];
    if (idx === undefined || idx < 0 || idx >= rawRow.length) return '';
    return String(rawRow[idx] || '').trim();
  };

  if (kind === 'applications') {
    const company = get('company');
    const role = get('role');
    if (!company || !role) {
      return { valid: false, error: 'Missing company or role' };
    }
    const payload = { company: company.slice(0, 100), role: role.slice(0, 120) };
    const status = get('status').toLowerCase();
    if (status) payload.status = status;
    const priority = get('priority').toLowerCase();
    if (priority) payload.priority = priority;
    const jobType = get('jobType').toLowerCase();
    if (jobType) payload.jobType = jobType;
    const workMode = get('workMode').toLowerCase();
    if (workMode) payload.workMode = workMode;
    const location = get('location');
    if (location) payload.location = location.slice(0, 120);
    const link = get('link');
    if (link) {
      if (!isSafeHttpUrl(link)) return { valid: false, error: 'Invalid http/https link' };
      payload.link = link;
    }
    const deadline = get('deadline');
    if (deadline) {
      if (Number.isNaN(Date.parse(deadline))) return { valid: false, error: 'Invalid deadline date' };
      payload.deadline = new Date(`${deadline.slice(0, 10)}T12:00:00Z`).toISOString();
    }
    const compensation = get('compensation');
    if (compensation) payload.compensation = compensation.slice(0, 60);
    const tagsRaw = get('tags');
    if (tagsRaw) {
      payload.tags = [
        ...new Set(
          tagsRaw
            .split(/[;,]/)
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean)
            .slice(0, 10)
        ),
      ];
    }
    const notes = get('notes');
    if (notes) payload.notes = notes.slice(0, 5000);
    return { valid: true, payload };
  }

  // DSA problems
  const title = get('title');
  if (!title) {
    return { valid: false, error: 'Missing problem title' };
  }
  const payload = { title: title.slice(0, 140) };
  const platform = get('platform').toLowerCase();
  if (platform) payload.platform = platform;
  const difficulty = get('difficulty').toLowerCase();
  if (difficulty) payload.difficulty = difficulty;
  const outcome = get('outcome').toLowerCase();
  if (outcome) payload.outcome = outcome;
  const solvedOn = get('solvedOn');
  if (solvedOn) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(solvedOn)) {
      return { valid: false, error: 'solvedOn must be YYYY-MM-DD' };
    }
    payload.solvedOn = solvedOn;
  }
  const timeRaw = get('timeSpentMin');
  if (timeRaw) payload.timeSpentMin = Math.max(0, Math.min(600, Number(timeRaw) || 0));
  const attemptsRaw = get('attempts');
  if (attemptsRaw) payload.attempts = Math.max(1, Math.min(50, Number(attemptsRaw) || 1));
  const topicsRaw = get('topics');
  if (topicsRaw) {
    payload.topics = [
      ...new Set(
        topicsRaw
          .split(/[;,]/)
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8)
      ),
    ];
  }
  const url = get('url');
  if (url) {
    if (!isSafeHttpUrl(url)) return { valid: false, error: 'Invalid http/https URL' };
    payload.url = url;
  }
  const notes = get('notes');
  if (notes) payload.notes = notes.slice(0, 5000);
  return { valid: true, payload };
}

export default function CsvImportSection({ onImported }) {
  const { addToast } = useToast();
  const [kind, setKind] = useState('applications');
  const [csvText, setCsvText] = useState('');
  const [mapping, setMapping] = useState({});
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState(null);

  const fields = kind === 'applications' ? APPLICATION_CSV_FIELDS : PROBLEM_CSV_FIELDS;
  const parsed = useMemo(() => parseCsv(csvText), [csvText]);

  function handleCsvChange(nextText, nextKind = kind) {
    setCsvText(nextText);
    setReport(null);
    const res = parseCsv(nextText);
    const targetFields = nextKind === 'applications' ? APPLICATION_CSV_FIELDS : PROBLEM_CSV_FIELDS;
    setMapping(autoMapColumns(res.headers, targetFields));
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleCsvChange(String(reader.result || ''));
    reader.readAsText(file);
  }

  function downloadTemplate() {
    const content =
      kind === 'applications' ? getApplicationCsvTemplate() : getProblemCsvTemplate();
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `launchpad-${kind}-template.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const previewRows = useMemo(
    () => parsed.rows.map((r, idx) => ({ idx, raw: r, ...buildMappedRow(r, mapping, kind) })),
    [parsed.rows, mapping, kind]
  );

  const validRows = previewRows.filter((r) => r.valid).map((r) => r.payload);

  async function handleImport() {
    if (validRows.length === 0) return;
    setImporting(true);
    setReport(null);
    try {
      let acceptedCount = 0;
      const allRejected = [];

      // Chunk in batches of 200 rows per request
      for (let start = 0; start < validRows.length; start += 200) {
        const chunk = validRows.slice(start, start + 200);
        const res =
          kind === 'applications'
            ? await appsApi.bulkCreateApplications(chunk)
            : await dsaApi.bulkCreateProblems(chunk);
        acceptedCount += res.acceptedCount || 0;
        for (const rej of res.rejected || []) {
          allRejected.push({ index: start + rej.index + 1, reason: rej.reason });
        }
      }

      setReport({ acceptedCount, rejected: allRejected });
      addToast({ message: `Imported ${acceptedCount} ${kind}.` });
      if (onImported) onImported();
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Bulk import failed.' });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '12px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <select
          aria-label="CSV import type"
          value={kind}
          onChange={(e) => {
            const nextKind = e.target.value;
            setKind(nextKind);
            handleCsvChange(csvText, nextKind);
          }}
          style={{ minHeight: '44px', padding: '0 10px' }}
        >
          <option value="applications">Applications CSV</option>
          <option value="problems">DSA Problems CSV</option>
        </select>

        <button type="button" className="btn btn-sm" onClick={downloadTemplate}>
          Download CSV template
        </button>

        <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
          Choose CSV file
          <input type="file" accept=".csv,text/csv" onChange={handleFile} className="sr-only" />
        </label>
      </div>

      <div className="field">
        <label htmlFor="csv-paste-input">Or paste CSV text</label>
        <textarea
          id="csv-paste-input"
          rows={4}
          className="mono"
          style={{ fontSize: '12px' }}
          placeholder="company,role,status&#10;Stripe,SWE Intern,wishlist"
          value={csvText}
          onChange={(e) => handleCsvChange(e.target.value)}
        />
      </div>

      {parsed.headers.length > 0 && (
        <>
          <div>
            <strong style={{ fontSize: '13px' }}>
              Column mapping (detected delimiter: “{parsed.delimiter}”)
            </strong>
            <div className="form-grid-3" style={{ marginTop: '8px' }}>
              {fields.map((f) => (
                <div key={f.key} className="field">
                  <label htmlFor={`map-${f.key}`}>{f.label}</label>
                  <select
                    id={`map-${f.key}`}
                    value={mapping[f.key] ?? -1}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))
                    }
                  >
                    <option value={-1}>— Skip —</option>
                    {parsed.headers.map((h, idx) => (
                      <option key={`${h}-${idx}`} value={idx}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="mono" style={{ fontSize: '13px' }}>
            Preview: {validRows.length} valid, {previewRows.length - validRows.length} invalid of{' '}
            {previewRows.length} rows
          </div>

          {previewRows.some((r) => !r.valid) && (
            <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--signal-text)', fontSize: '13px' }}>
              {previewRows
                .filter((r) => !r.valid)
                .slice(0, 10)
                .map((r) => (
                  <li key={r.idx}>
                    Row {r.idx + 1}: {r.error}
                  </li>
                ))}
            </ul>
          )}

          <div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={importing || validRows.length === 0}
              onClick={handleImport}
            >
              {importing ? 'Importing...' : `Import ${validRows.length} valid rows`}
            </button>
          </div>
        </>
      )}

      {report && (
        <div className="inline-alert inline-alert-warn" role="status">
          <strong>Imported {report.acceptedCount} rows.</strong>
          {report.rejected.length > 0 && (
            <span>
              {' '}
              Rejected {report.rejected.length}:{' '}
              {report.rejected.map((r) => `Row ${r.index} (${r.reason})`).join('; ')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
