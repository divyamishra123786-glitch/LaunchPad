import { PRIORITY_META } from '../lib/boardLogic';

export default function DragLayer({ dragState }) {
  if (!dragState || !dragState.active || !dragState.application) {
    return null;
  }

  const { application, x, y, offsetX, offsetY } = dragState;
  const priority = PRIORITY_META[application.priority] || PRIORITY_META.medium;

  return (
    <div
      className="drag-preview"
      aria-hidden="true"
      style={{
        left: `${x - offsetX}px`,
        top: `${y - offsetY}px`,
      }}
    >
      <div className="card-company">{application.company}</div>
      <div className="card-role">{application.role}</div>
      <div className="card-meta-row">
        <span className="priority-badge">
          {priority.symbol} {priority.label}
        </span>
      </div>
    </div>
  );
}
