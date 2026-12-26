import { useEffect, useState } from 'react';
import { matchResumeToJob } from '../lib/ats/matcher';
import * as appsApi from '../api/applications';
import { useToast } from '../context/ToastContext';

export default function ResumeMatchTab({
  resumes = [],
  applications = [],
  onApplicationUpdated,
}) {
  const { addToast } = useToast();
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?._id || 'custom');
  const [resumeText, setResumeText] = useState(resumes[0]?.content || '');
  const [selectedAppId, setSelectedAppId] = useState('');
  const [jdText, setJdText] = useState('');
  const [result, setResult] = useState(null);
  const [savingReport, setSavingReport] = useState(false);

  useEffect(() => {
    if (selectedResumeId === 'custom') return;
    const found = resumes.find((r) => r._id === selectedResumeId);
    if (found) {
      setResumeText(found.content || '');
    }
  }, [selectedResumeId, resumes]);

  function handleSelectApp(appId) {
    setSelectedAppId(appId);
    const app = applications.find((a) => a._id === appId);
    if (app && app.jobDescription) {
      setJdText(app.jobDescription);
    }
  }

  function handleRunMatch(e) {
    e.preventDefault();
    const res = matchResumeToJob(resumeText, jdText);
    setResult(res);
  }

  async function handleSaveReport() {
    if (!selectedAppId || !result || result.insufficientJobDescription) return;
    setSavingReport(true);
    try {
      const missingTop = [...result.missingRequired, ...result.missingPreferred]
        .slice(0, 10)
        .map((m) => m.keyword);

      const res = await appsApi.saveMatchReport(selectedAppId, {
        resumeId: selectedResumeId !== 'custom' ? selectedResumeId : null,
        score: result.score,
        missingTop,
      });
      if (res?.application && onApplicationUpdated) {
        onApplicationUpdated(res.application);
      }
      addToast({ message: `Saved ${result.score}% match report to application.` });
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to save match report.' });
    } finally {
      setSavingReport(false);
    }
  }

  return (
    <div>
      <p style={{ marginTop: 0, color: 'var(--ink-secondary)', fontSize: '14px' }}>
        Runs entirely in your browser. Nothing is sent to the server unless you click Save report.
      </p>

      <form onSubmit={handleRunMatch} style={{ display: 'grid', gap: '14px' }}>
        <div className="ats-columns">
          <div style={{ display: 'grid', gap: '10px' }}>
            <div className="field">
              <label htmlFor="ats-resume-select">Resume version</label>
              <select
                id="ats-resume-select"
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
              >
                {resumes.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name}
                  </option>
                ))}
                <option value="custom">Paste custom resume text</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="ats-resume-text">Resume plain text</label>
              <textarea
                id="ats-resume-text"
                rows={8}
                maxLength={50000}
                value={resumeText}
                onChange={(e) => {
                  setSelectedResumeId('custom');
                  setResumeText(e.target.value);
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gap: '10px' }}>
            <div className="field">
              <label htmlFor="ats-app-select">Load from application (optional)</label>
              <select
                id="ats-app-select"
                value={selectedAppId}
                onChange={(e) => handleSelectApp(e.target.value)}
              >
                <option value="">Select an application...</option>
                {applications.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.company} — {a.role}
                    {a.jobDescription ? '' : ' (no JD saved)'}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ats-jd-text">Job description</label>
              <textarea
                id="ats-jd-text"
                rows={8}
                maxLength={50000}
                placeholder="Paste the job description here (at least 30 words)..."
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <button type="submit" className="btn btn-primary">
            Run ATS match
          </button>

          {result && !result.insufficientJobDescription && selectedAppId && (
            <button
              type="button"
              className="btn"
              disabled={savingReport}
              onClick={handleSaveReport}
            >
              {savingReport ? 'Saving...' : 'Save report to application'}
            </button>
          )}
        </div>
      </form>

      {result && (
        <section style={{ marginTop: '20px' }} aria-label="ATS match results">
          {result.resumeWarning && (
            <div className="inline-alert inline-alert-warn" role="status">
              {result.resumeWarning}
            </div>
          )}

          {result.insufficientJobDescription ? (
            <div className="inline-alert inline-alert-warn" role="status">
              {result.notice}
            </div>
          ) : (
            <>
              <div className="ats-score-row">
                <div>
                  <div className="ats-score-numeral">{result.score}%</div>
                  <div style={{ color: 'var(--ink-secondary)', fontSize: '14px' }}>
                    Weighted keyword coverage
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                  {result.categoryScores.map((c) => (
                    <span key={c.category} className="tag-pill">
                      {c.label}: {c.score}%
                    </span>
                  ))}
                </div>
              </div>

              <div className="ats-columns">
                <div>
                  <h3 style={{ fontSize: '15px', margin: '0 0 8px' }}>
                    Missing — Required ({result.missingRequired.length})
                  </h3>
                  {result.missingRequired.length === 0 ? (
                    <p style={{ color: 'var(--ink-secondary)', fontSize: '14px' }}>
                      None missing from required sections.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {result.missingRequired.map((m) => (
                        <span key={m.keyword} className="weak-badge">
                          {m.keyword}
                        </span>
                      ))}
                    </div>
                  )}

                  <h3 style={{ fontSize: '15px', margin: '18px 0 8px' }}>
                    Missing — Preferred / General ({result.missingPreferred.length})
                  </h3>
                  {result.missingPreferred.length === 0 ? (
                    <p style={{ color: 'var(--ink-secondary)', fontSize: '14px' }}>
                      None missing.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {result.missingPreferred.map((m) => (
                        <span key={m.keyword} className="tag-pill">
                          {m.keyword}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 style={{ fontSize: '15px', margin: '0 0 8px' }}>
                    Matched keywords ({result.matched.length})
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {result.matched.map((m) => (
                      <span key={m.keyword} className="tag-pill">
                        {m.keyword} ({m.resumeCount}x)
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '20px' }}>
                <h3 style={{ fontSize: '15px', margin: '0 0 8px' }}>Format checks</h3>
                {result.formatChecks.map((check) => (
                  <div key={check.id} className="ats-check-row">
                    <div>
                      <strong>{check.label}</strong>
                      <div style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
                        {check.advice}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>
                      {check.passed ? 'PASS' : 'NEEDS WORK'}
                    </span>
                  </div>
                ))}
              </div>

              {result.tailoringIdeas.length > 0 && (
                <div style={{ marginTop: '20px' }}>
                  <h3 style={{ fontSize: '15px', margin: '0 0 8px' }}>Honest tailoring ideas</h3>
                  <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '6px' }}>
                    {result.tailoringIdeas.map((idea, idx) => (
                      <li key={idx} style={{ fontSize: '14px' }}>
                        {idea}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          <p style={{ marginTop: '16px', fontSize: '12px', color: 'var(--ink-secondary)' }}>
            {result.disclaimer}
          </p>
        </section>
      )}
    </div>
  );
}
