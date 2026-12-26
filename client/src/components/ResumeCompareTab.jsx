import { useEffect, useState } from 'react';
import * as resumesApi from '../api/resumes';

export default function ResumeCompareTab({ resumes = [] }) {
  const [leftId, setLeftId] = useState(resumes[0]?._id || '');
  const [rightId, setRightId] = useState(resumes[1]?._id || resumes[0]?._id || '');
  const [diff, setDiff] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resumes.length > 0 && !leftId) setLeftId(resumes[0]._id);
    if (resumes.length > 1 && !rightId) setRightId(resumes[1]._id);
  }, [resumes, leftId, rightId]);

  async function handleCompare(e) {
    e.preventDefault();
    if (!leftId || !rightId) return;
    setLoading(true);
    setError('');
    try {
      const res = await resumesApi.compareResumes(leftId, rightId);
      setDiff(res);
    } catch (err) {
      setError(err?.message || 'Failed to compare resumes.');
    } finally {
      setLoading(false);
    }
  }

  if (resumes.length < 2) {
    return (
      <p style={{ color: 'var(--ink-secondary)' }}>
        Create at least two resume versions to compare them side by side.
      </p>
    );
  }

  return (
    <div>
      <form className="diff-controls" onSubmit={handleCompare}>
        <div className="field" style={{ flex: '1 1 200px' }}>
          <label htmlFor="compare-left">Base version (A)</label>
          <select
            id="compare-left"
            value={leftId}
            onChange={(e) => setLeftId(e.target.value)}
          >
            {resumes.map((r) => (
              <option key={r._id} value={r._id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ flex: '1 1 200px' }}>
          <label htmlFor="compare-right">Compared version (B)</label>
          <select
            id="compare-right"
            value={rightId}
            onChange={(e) => setRightId(e.target.value)}
          >
            {resumes.map((r) => (
              <option key={r._id} value={r._id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Comparing...' : 'Compare'}
        </button>
      </form>

      {error && (
        <div className="inline-alert inline-alert-error" role="alert">
          {error}
        </div>
      )}

      {diff && (
        <div>
          <p className="mono" style={{ fontSize: '13px', marginBottom: '12px' }}>
            +{diff.stats.added} added · -{diff.stats.removed} removed · {diff.stats.unchanged}{' '}
            unchanged
          </p>

          <div className="diff-grid" role="region" aria-label="Resume line diff">
            {diff.hunks.map((hunk, hIdx) =>
              hunk.lines.map((line, lIdx) => {
                const isAdded = hunk.type === 'added';
                const isRemoved = hunk.type === 'removed';
                const symbol = isAdded ? '+' : isRemoved ? '-' : ' ';
                const statusWord = isAdded ? 'Added' : isRemoved ? 'Removed' : 'Unchanged';
                return (
                  <div
                    key={`${hIdx}-${lIdx}`}
                    className={`diff-hunk-row ${
                      isAdded ? 'is-added' : isRemoved ? 'is-removed' : ''
                    }`}
                  >
                    <span aria-label={statusWord}>{symbol}</span>
                    <span>
                      <span className="sr-only">{statusWord}: </span>
                      {line || ' '}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
