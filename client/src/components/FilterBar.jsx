import { BOARD_STATUSES, JOB_TYPES, PRIORITY_META, STATUS_LABELS } from '../lib/boardLogic';

export default function FilterBar({ filters, onChange, onReset }) {
  function toggleStatus(status) {
    const exists = filters.statuses.includes(status);
    const nextStatuses = exists
      ? filters.statuses.filter((s) => s !== status)
      : [...filters.statuses, status];
    onChange({ ...filters, statuses: nextStatuses, page: 1 });
  }

  return (
    <section className="filter-bar" aria-label="Filter applications">
      <div className="filter-row">
        <div className="field" style={{ flex: '1 1 220px' }}>
          <label htmlFor="list-search">Search</label>
          <input
            id="list-search"
            type="search"
            maxLength={100}
            placeholder="Company, role, or notes..."
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value, page: 1 })}
          />
        </div>

        <div className="field" style={{ flex: '0 1 140px' }}>
          <label htmlFor="list-priority">Priority</label>
          <select
            id="list-priority"
            value={filters.priority}
            onChange={(e) => onChange({ ...filters, priority: e.target.value, page: 1 })}
          >
            <option value="">All</option>
            {Object.keys(PRIORITY_META).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ flex: '0 1 140px' }}>
          <label htmlFor="list-jobtype">Job type</label>
          <select
            id="list-jobtype"
            value={filters.jobType}
            onChange={(e) => onChange({ ...filters, jobType: e.target.value, page: 1 })}
          >
            <option value="">All</option>
            {JOB_TYPES.map((jt) => (
              <option key={jt} value={jt}>
                {jt}
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ flex: '0 1 140px' }}>
          <label htmlFor="list-tag">Tag</label>
          <input
            id="list-tag"
            type="text"
            maxLength={24}
            placeholder="e.g. backend"
            value={filters.tag}
            onChange={(e) => onChange({ ...filters, tag: e.target.value, page: 1 })}
          />
        </div>

        <div className="field" style={{ flex: '0 1 150px' }}>
          <label htmlFor="list-deadline-after">Deadline from</label>
          <input
            id="list-deadline-after"
            type="date"
            value={filters.deadlineAfter}
            onChange={(e) => onChange({ ...filters, deadlineAfter: e.target.value, page: 1 })}
          />
        </div>

        <div className="field" style={{ flex: '0 1 150px' }}>
          <label htmlFor="list-deadline-before">Deadline to</label>
          <input
            id="list-deadline-before"
            type="date"
            value={filters.deadlineBefore}
            onChange={(e) => onChange({ ...filters, deadlineBefore: e.target.value, page: 1 })}
          />
        </div>
      </div>

      <div className="filter-chips-row">
        <div className="status-chips" role="group" aria-label="Filter by status">
          {BOARD_STATUSES.map((status) => {
            const active = filters.statuses.includes(status);
            return (
              <button
                key={status}
                type="button"
                className={`chip-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => toggleStatus(status)}
              >
                {STATUS_LABELS[status]}
              </button>
            );
          })}
        </div>

        <button type="button" className="btn btn-sm" onClick={onReset}>
          Reset filters
        </button>
      </div>
    </section>
  );
}
