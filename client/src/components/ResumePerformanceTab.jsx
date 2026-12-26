import { useCallback, useEffect, useState } from 'react';
import * as resumesApi from '../api/resumes';
import { ListSkeleton } from './Skeletons';

export default function ResumePerformanceTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await resumesApi.getResumePerformance();
      setItems(res?.items || []);
    } catch (err) {
      setError(err?.message || 'Failed to load resume performance.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  if (loading) return <ListSkeleton />;

  if (error) {
    return (
      <div className="error-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="btn btn-sm" onClick={loadPerformance}>
          Retry
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p style={{ color: 'var(--ink-secondary)' }}>
        Create a resume version and link it to your applications to see performance rates.
      </p>
    );
  }

  return (
    <div className="table-wrap">
      <table className="apps-table">
        <thead>
          <tr>
            <th>Resume</th>
            <th>Applications</th>
            <th>OA rate</th>
            <th>Interview rate</th>
            <th>Offer rate</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.resumeId}>
              <td data-label="Resume" className="cell-strong">
                {row.name}
                {row.isDefault ? ' (Default)' : ''}
              </td>
              <td data-label="Applications" className="mono">
                {row.applications}
              </td>
              <td data-label="OA rate" className="mono">
                {row.rates ? `${row.rates.oaRate}% (${row.reached.oa})` : '—'}
              </td>
              <td data-label="Interview rate" className="mono">
                {row.rates ? `${row.rates.interviewRate}% (${row.reached.interview})` : '—'}
              </td>
              <td data-label="Offer rate" className="mono">
                {row.rates ? `${row.rates.offerRate}% (${row.reached.offer})` : '—'}
              </td>
              <td data-label="Notes" style={{ color: 'var(--ink-secondary)' }}>
                {row.note || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
