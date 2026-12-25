import { useMemo, useState } from 'react';
import { BOARD_STATUSES, groupByStatus } from '../lib/boardLogic';
import { readPref, writePref } from '../lib/storage';
import Column from '../components/Column';
import { BoardSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';

export default function Board({
  applications,
  loading,
  error,
  onRetry,
  onOpenCard,
  onMoveStatus,
  onOpenAddModal,
}) {
  const [withdrawnCollapsed, setWithdrawnCollapsed] = useState(() =>
    readPref('withdrawnCollapsed', true)
  );

  const grouped = useMemo(() => groupByStatus(applications), [applications]);

  function toggleWithdrawn() {
    setWithdrawnCollapsed((prev) => {
      const next = !prev;
      writePref('withdrawnCollapsed', next);
      return next;
    });
  }

  if (loading) {
    return (
      <div className="board-wrapper">
        <BoardSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <EmptyState
        title="No applications yet"
        description="Use the quick add bar above (press / or n) or click Add to track your first role."
        actionLabel="Add application"
        onAction={onOpenAddModal}
      />
    );
  }

  return (
    <div className="board-wrapper">
      <div className="board-scroll">
        {BOARD_STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            applications={grouped[status] || []}
            collapsed={status === 'withdrawn' ? withdrawnCollapsed : false}
            onToggleCollapse={status === 'withdrawn' ? toggleWithdrawn : undefined}
            onOpenCard={onOpenCard}
            onMoveStatus={onMoveStatus}
          />
        ))}
      </div>
    </div>
  );
}
