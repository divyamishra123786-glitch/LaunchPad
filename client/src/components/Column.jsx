import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { STATUS_LABELS } from '../lib/boardLogic';
import Card from './Card';

const PAGE_LIMIT = 50;

export default function Column({
  status,
  applications,
  collapsed = false,
  onToggleCollapse,
  isDropTarget = false,
  draggingId = null,
  onOpenCard,
  onMoveStatus,
  onPointerDragStart,
}) {
  const [visibleLimit, setVisibleLimit] = useState(PAGE_LIMIT);
  const label = STATUS_LABELS[status] || status;

  if (collapsed) {
    return (
      <section
        className={`board-column is-collapsed ${isDropTarget ? 'is-drop-target' : ''}`}
        data-status={status}
        aria-label={`${label} column (${applications.length})`}
      >
        <button
          type="button"
          className="collapsed-toggle"
          onClick={onToggleCollapse}
          aria-expanded="false"
        >
          <ChevronRight size={16} aria-hidden="true" />
          <span>{label}</span>
          <span className="mono">{applications.length}</span>
        </button>
      </section>
    );
  }

  const visibleApps = applications.slice(0, visibleLimit);
  const remaining = applications.length - visibleApps.length;

  return (
    <section
      className={`board-column ${isDropTarget ? 'is-drop-target' : ''}`}
      data-status={status}
      aria-label={`${label} column`}
    >
      <header className="column-header">
        <div className="column-header-main">
          <span className="column-count">{applications.length}</span>
          <h2 className="column-title">{label}</h2>
        </div>
        {status === 'withdrawn' && onToggleCollapse && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onToggleCollapse}
            aria-expanded="true"
          >
            Hide
          </button>
        )}
      </header>

      <div className="column-body">
        {visibleApps.map((app) => (
          <Card
            key={app._id}
            application={app}
            isDraggingSource={draggingId === app._id}
            onOpen={onOpenCard}
            onMoveStatus={onMoveStatus}
            onPointerDragStart={onPointerDragStart}
          />
        ))}

        {remaining > 0 && (
          <button
            type="button"
            className="btn btn-sm show-more-btn"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_LIMIT)}
          >
            Show more ({remaining} remaining)
          </button>
        )}
      </div>
    </section>
  );
}
