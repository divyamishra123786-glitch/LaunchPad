import { PRIORITY_META, STATUS_LABELS } from '../lib/boardLogic';
import { formatDeadlineChip, formatDateShort, formatRelativeTime } from '../lib/dates';

export default function Table({ items, sort, order, onSort, onOpenRow }) {
  function sortIndicator(field) {
    if (sort !== field) return '';
    return order === 'asc' ? ' ↑' : ' ↓';
  }

  return (
    <div className="table-wrap">
      <table className="apps-table">
        <thead>
          <tr>
            <th>
              <button type="button" className="sort-btn" onClick={() => onSort('company')}>
                Company{sortIndicator('company')}
              </button>
            </th>
            <th>Role</th>
            <th>Status</th>
            <th>Priority</th>
            <th>
              <button type="button" className="sort-btn" onClick={() => onSort('deadline')}>
                Deadline{sortIndicator('deadline')}
              </button>
            </th>
            <th>
              <button type="button" className="sort-btn" onClick={() => onSort('updated')}>
                Updated{sortIndicator('updated')}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((app) => {
            const priority = PRIORITY_META[app.priority] || PRIORITY_META.medium;
            const deadlineChip = formatDeadlineChip(app.deadline);
            return (
              <tr
                key={app._id}
                tabIndex={0}
                onClick={() => onOpenRow(app)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenRow(app);
                  }
                }}
              >
                <td data-label="Company" className="cell-strong">
                  {app.company}
                </td>
                <td data-label="Role">{app.role}</td>
                <td data-label="Status">{STATUS_LABELS[app.status] || app.status}</td>
                <td data-label="Priority" className="mono">
                  {priority.symbol} {priority.label}
                </td>
                <td data-label="Deadline" className="mono">
                  {app.deadline ? (
                    <span className={deadlineChip?.urgent ? 'urgent-text' : ''}>
                      {formatDateShort(app.deadline)} ({deadlineChip?.label})
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td data-label="Updated" className="mono">
                  {formatRelativeTime(app.updatedAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
