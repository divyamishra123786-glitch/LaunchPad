import { useEffect, useMemo, useRef, useState } from 'react';
import { BOARD_STATUSES, STATUS_LABELS, groupByStatus } from '../lib/boardLogic';
import { readPref, writePref } from '../lib/storage';
import Column from '../components/Column';
import DragLayer from '../components/DragLayer';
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
  announcement = '',
}) {
  const [withdrawnCollapsed, setWithdrawnCollapsed] = useState(() =>
    readPref('withdrawnCollapsed', true)
  );
  const [dragState, setDragState] = useState(null);
  const [dropStatus, setDropStatus] = useState(null);

  const scrollRef = useRef(null);
  const pendingTimerRef = useRef(null);
  const dragSessionRef = useRef(null);
  const suppressClickRef = useRef(false);

  const grouped = useMemo(() => groupByStatus(applications), [applications]);

  function toggleWithdrawn() {
    setWithdrawnCollapsed((prev) => {
      const next = !prev;
      writePref('withdrawnCollapsed', next);
      return next;
    });
  }

  function findDropStatus(clientX, clientY) {
    if (typeof document.elementsFromPoint !== 'function') return null;
    const elements = document.elementsFromPoint(clientX, clientY);
    for (const el of elements) {
      const status = el.getAttribute && el.getAttribute('data-status');
      if (status && BOARD_STATUSES.includes(status)) {
        return status;
      }
    }
    return null;
  }

  function handlePointerDragStart(e, application) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

    const rect = e.currentTarget.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    const session = {
      application,
      startX: e.clientX,
      startY: e.clientY,
      offsetX,
      offsetY,
      pointerType: e.pointerType,
      active: false,
    };
    dragSessionRef.current = session;

    if (e.pointerType === 'touch') {
      pendingTimerRef.current = setTimeout(() => {
        if (!dragSessionRef.current) return;
        dragSessionRef.current.active = true;
        setDragState({
          active: true,
          application,
          x: session.startX,
          y: session.startY,
          offsetX,
          offsetY,
        });
      }, 250);
    }
  }

  useEffect(() => {
    function handlePointerMove(e) {
      const session = dragSessionRef.current;
      if (!session) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      const dist = Math.hypot(dx, dy);

      if (!session.active) {
        if (session.pointerType === 'touch') {
          if (dist > 10 && pendingTimerRef.current) {
            clearTimeout(pendingTimerRef.current);
            pendingTimerRef.current = null;
            dragSessionRef.current = null;
          }
          return;
        }
        if (dist < 6) return;
        session.active = true;
        suppressClickRef.current = true;
      }

      setDragState({
        active: true,
        application: session.application,
        x: e.clientX,
        y: e.clientY,
        offsetX: session.offsetX,
        offsetY: session.offsetY,
      });

      const targetStatus = findDropStatus(e.clientX, e.clientY);
      setDropStatus(
        targetStatus && targetStatus !== session.application.status ? targetStatus : null
      );

      // Auto-scroll near horizontal edges
      const scroller = scrollRef.current;
      if (scroller) {
        const bounds = scroller.getBoundingClientRect();
        if (e.clientX < bounds.left + 48) {
          scroller.scrollLeft -= 16;
        } else if (e.clientX > bounds.right - 48) {
          scroller.scrollLeft += 16;
        }
      }
    }

    function handlePointerUp(e) {
      if (pendingTimerRef.current) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }

      const session = dragSessionRef.current;
      dragSessionRef.current = null;

      if (!session) return;

      if (session.active) {
        const targetStatus = findDropStatus(e.clientX, e.clientY);
        if (targetStatus && targetStatus !== session.application.status) {
          onMoveStatus(session.application, targetStatus);
        }
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }

      setDragState(null);
      setDropStatus(null);
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [onMoveStatus]);

  function handleOpenCard(application) {
    if (suppressClickRef.current) return;
    onOpenCard(application);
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
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div ref={scrollRef} className="board-scroll">
        {BOARD_STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            applications={grouped[status] || []}
            collapsed={status === 'withdrawn' ? withdrawnCollapsed : false}
            onToggleCollapse={status === 'withdrawn' ? toggleWithdrawn : undefined}
            isDropTarget={dropStatus === status}
            draggingId={dragState?.active ? dragState.application._id : null}
            onOpenCard={handleOpenCard}
            onMoveStatus={onMoveStatus}
            onPointerDragStart={handlePointerDragStart}
          />
        ))}
      </div>

      <DragLayer dragState={dragState} />
    </div>
  );
}
