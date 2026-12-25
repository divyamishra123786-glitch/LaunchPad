import { STATUS_LABELS } from '../lib/boardLogic';
import { formatDateShort } from '../lib/dates';

export default function SheetTimelineTab({ application }) {
  const history = Array.isArray(application.stageHistory)
    ? [...application.stageHistory].sort((a, b) => new Date(b.at) - new Date(a.at))
    : [];

  if (history.length === 0) {
    return <p style={{ color: 'var(--ink-secondary)' }}>No stage history recorded yet.</p>;
  }

  return (
    <ol className="timeline-list">
      {history.map((entry, idx) => (
        <li key={entry._id || `${entry.status}-${idx}`} className="timeline-item">
          <div>
            <span className="timeline-status">
              {STATUS_LABELS[entry.status] || entry.status}
            </span>
            <span className="timeline-date">{formatDateShort(entry.at)}</span>
          </div>
          {entry.note && <p className="timeline-note">{entry.note}</p>}
        </li>
      ))}
    </ol>
  );
}
