import { useCallback, useEffect, useState } from 'react';
import * as dsaApi from '../api/dsa';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { localTodayDateString } from '../lib/dateStrings';
import { ListSkeleton } from './Skeletons';
import EmptyState from './EmptyState';
import DsaDetailSheet from './DsaDetailSheet';

const DEFAULT_FILTERS = {
  q: '',
  platform: '',
  difficulty: '',
  topic: '',
  outcome: '',
  dueOnly: false,
  sort: 'solvedOn',
  order: 'desc',
  page: 1,
  limit: 20,
};

export default function DsaProblemsTab({
  refreshSignal,
  bumpRefresh,
  selectedProblemId,
  setSelectedProblemId,
}) {
  const { addToast } = useToast();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [data, setData] = useState({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 });
  const [selectedProblem, setSelectedProblem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const debouncedQ = useDebounce(filters.q, 300);
  const debouncedTopic = useDebounce(filters.topic, 300);

  const loadProblems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.set('q', debouncedQ.trim().slice(0, 100));
      if (filters.platform) params.set('platform', filters.platform);
      if (filters.difficulty) params.set('difficulty', filters.difficulty);
      if (debouncedTopic.trim()) params.set('topic', debouncedTopic.trim().toLowerCase());
      if (filters.outcome) params.set('outcome', filters.outcome);
      if (filters.dueOnly) {
        params.set('due', 'true');
        params.set('on', localTodayDateString());
      }
      params.set('sort', filters.sort);
      params.set('order', filters.order);
      params.set('page', String(filters.page));
      params.set('limit', String(filters.limit));

      const res = await dsaApi.listProblems(params.toString());
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load problems.');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedQ,
    debouncedTopic,
    filters.platform,
    filters.difficulty,
    filters.outcome,
    filters.dueOnly,
    filters.sort,
    filters.order,
    filters.page,
    filters.limit,
    refreshSignal,
  ]);

  useEffect(() => {
    loadProblems();
  }, [loadProblems]);

  useEffect(() => {
    if (!selectedProblemId) return;
    let cancelled = false;
    dsaApi
      .getProblem(selectedProblemId)
      .then((res) => {
        if (!cancelled && res?.problem) {
          setSelectedProblem(res.problem);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedProblemId]);

  function handleSort(field) {
    setFilters((prev) => ({
      ...prev,
      sort: field,
      order: prev.sort === field && prev.order === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  }

  function sortIndicator(field) {
    if (filters.sort !== field) return '';
    return filters.order === 'asc' ? ' ↑' : ' ↓';
  }

  return (
    <div>
      <section className="filter-bar" aria-label="Filter problems">
        <div className="filter-row">
          <div className="field" style={{ flex: '1 1 200px' }}>
            <label htmlFor="dsa-search">Search</label>
            <input
              id="dsa-search"
              type="search"
              maxLength={100}
              placeholder="Title or notes..."
              value={filters.q}
              onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value, page: 1 }))}
            />
          </div>

          <div className="field" style={{ flex: '0 1 130px' }}>
            <label htmlFor="dsa-platform">Platform</label>
            <select
              id="dsa-platform"
              value={filters.platform}
              onChange={(e) => setFilters((p) => ({ ...p, platform: e.target.value, page: 1 }))}
            >
              <option value="">All</option>
              <option value="leetcode">leetcode</option>
              <option value="gfg">gfg</option>
              <option value="codeforces">codeforces</option>
              <option value="hackerrank">hackerrank</option>
              <option value="other">other</option>
            </select>
          </div>

          <div className="field" style={{ flex: '0 1 130px' }}>
            <label htmlFor="dsa-difficulty">Difficulty</label>
            <select
              id="dsa-difficulty"
              value={filters.difficulty}
              onChange={(e) => setFilters((p) => ({ ...p, difficulty: e.target.value, page: 1 }))}
            >
              <option value="">All</option>
              <option value="easy">easy</option>
              <option value="medium">medium</option>
              <option value="hard">hard</option>
            </select>
          </div>

          <div className="field" style={{ flex: '0 1 140px' }}>
            <label htmlFor="dsa-topic">Topic</label>
            <input
              id="dsa-topic"
              type="text"
              maxLength={24}
              placeholder="e.g. dp"
              value={filters.topic}
              onChange={(e) => setFilters((p) => ({ ...p, topic: e.target.value, page: 1 }))}
            />
          </div>

          <div className="field" style={{ flex: '0 1 150px' }}>
            <label htmlFor="dsa-outcome">Outcome</label>
            <select
              id="dsa-outcome"
              value={filters.outcome}
              onChange={(e) => setFilters((p) => ({ ...p, outcome: e.target.value, page: 1 }))}
            >
              <option value="">All</option>
              <option value="solved">solved</option>
              <option value="solved-with-help">solved-with-help</option>
              <option value="attempted">attempted</option>
            </select>
          </div>
        </div>

        <div className="filter-chips-row">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={filters.dueOnly}
              onChange={(e) => setFilters((p) => ({ ...p, dueOnly: e.target.checked, page: 1 }))}
            />
            <span>Due for review</span>
          </label>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Reset filters
          </button>
        </div>
      </section>

      {loading && <ListSkeleton />}

      {!loading && error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadProblems}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data.items.length === 0 && (
        <EmptyState
          title="No matching problems"
          description="Log a problem using the quick log bar above or reset your filters."
          actionLabel="Reset filters"
          onAction={() => setFilters(DEFAULT_FILTERS)}
        />
      )}

      {!loading && !error && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="apps-table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="sort-btn" onClick={() => handleSort('title')}>
                      Title{sortIndicator('title')}
                    </button>
                  </th>
                  <th>Platform</th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => handleSort('difficulty')}
                    >
                      Difficulty{sortIndicator('difficulty')}
                    </button>
                  </th>
                  <th>Outcome</th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => handleSort('solvedOn')}
                    >
                      Solved{sortIndicator('solvedOn')}
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => handleSort('nextReview')}
                    >
                      Next review{sortIndicator('nextReview')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr
                    key={p._id}
                    tabIndex={0}
                    onClick={() => setSelectedProblem(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedProblem(p);
                      }
                    }}
                  >
                    <td data-label="Title" className="cell-strong">
                      {p.title}
                    </td>
                    <td data-label="Platform">{p.platform}</td>
                    <td data-label="Difficulty">{p.difficulty}</td>
                    <td data-label="Outcome">{p.outcome}</td>
                    <td data-label="Solved" className="mono">
                      {p.solvedOn}
                    </td>
                    <td data-label="Next review" className="mono">
                      {p.review?.nextReviewOn || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span className="mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
              Page {data.page} of {Math.max(data.totalPages, 1)} ({data.total} total)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={data.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={data.page >= data.totalPages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      <DsaDetailSheet
        problem={selectedProblem}
        onClose={() => {
          setSelectedProblem(null);
          if (setSelectedProblemId) setSelectedProblemId(null);
        }}
        onUpdate={async (id, payload) => {
          const res = await dsaApi.updateProblem(id, payload);
          if (res?.problem) {
            setSelectedProblem(res.problem);
            addToast({ message: `Saved ${res.problem.title}` });
            bumpRefresh();
          }
        }}
        onResetSchedule={async (id) => {
          const res = await dsaApi.resetProblemReview(id);
          if (res?.problem) {
            setSelectedProblem(res.problem);
            addToast({ message: 'Review schedule reset' });
            bumpRefresh();
          }
        }}
        onDelete={async (id) => {
          await dsaApi.deleteProblem(id);
          addToast({ message: 'Problem deleted' });
          bumpRefresh();
        }}
      />
    </div>
  );
}
