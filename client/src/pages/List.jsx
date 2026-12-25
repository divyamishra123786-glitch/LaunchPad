import { useCallback, useEffect, useState } from 'react';
import * as appsApi from '../api/applications';
import { buildApplicationsQuery } from '../lib/query';
import { readPref, writePref } from '../lib/storage';
import { useDebounce } from '../hooks/useDebounce';
import FilterBar from '../components/FilterBar';
import Table from '../components/Table';
import { ListSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';

const DEFAULT_FILTERS = {
  q: '',
  statuses: [],
  priority: '',
  tag: '',
  jobType: '',
  deadlineAfter: '',
  deadlineBefore: '',
  sort: 'updated',
  order: 'desc',
  page: 1,
  limit: 20,
};

export default function List({ onOpenCard, refreshSignal }) {
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    ...readPref('listFilters', {}),
  }));
  const [data, setData] = useState({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const debouncedQ = useDebounce(filters.q, 300);
  const debouncedTag = useDebounce(filters.tag, 300);

  useEffect(() => {
    writePref('listFilters', filters);
  }, [filters]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = buildApplicationsQuery({
        ...filters,
        q: debouncedQ,
        tag: debouncedTag,
      });
      const res = await appsApi.listApplications(qs);
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedQ,
    debouncedTag,
    filters.statuses,
    filters.priority,
    filters.jobType,
    filters.deadlineAfter,
    filters.deadlineBefore,
    filters.sort,
    filters.order,
    filters.page,
    filters.limit,
    refreshSignal,
  ]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  function handleSort(field) {
    setFilters((prev) => ({
      ...prev,
      sort: field,
      order: prev.sort === field && prev.order === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">Applications</h1>
        <span className="mono" style={{ color: 'var(--ink-secondary)' }}>
          {data.total} total
        </span>
      </header>

      <FilterBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_FILTERS)}
      />

      {loading && <ListSkeleton />}

      {!loading && error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={fetchList}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data.items.length === 0 && (
        <EmptyState
          title="No matching applications"
          description="Try clearing your search or status filters to see more applications."
          actionLabel="Reset filters"
          onAction={() => setFilters(DEFAULT_FILTERS)}
        />
      )}

      {!loading && !error && data.items.length > 0 && (
        <>
          <Table
            items={data.items}
            sort={filters.sort}
            order={filters.order}
            onSort={handleSort}
            onOpenRow={onOpenCard}
          />

          <div className="pagination-bar">
            <span className="mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
              Page {data.page} of {Math.max(data.totalPages, 1)}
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
    </div>
  );
}
