import { useEffect, useRef, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { BOARD_STATUSES, STATUS_LABELS } from '../lib/boardLogic';

export default function MoveMenu({ currentStatus, company, onMove }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      className="move-menu-wrapper"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="btn btn-sm btn-ghost"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Move ${company} to another column`}
        title="Move to..."
        onClick={() => setOpen((prev) => !prev)}
      >
        <ArrowRightLeft size={14} aria-hidden="true" />
      </button>

      {open && (
        <div className="move-menu-popover" role="menu" aria-label="Move to status">
          {BOARD_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              role="menuitem"
              className="move-menu-item"
              disabled={status === currentStatus}
              onClick={() => {
                setOpen(false);
                onMove(status);
              }}
            >
              {STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
