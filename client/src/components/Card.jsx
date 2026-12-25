import { ExternalLink } from 'lucide-react';
import {
  formatDeadlineChip,
  formatRelativeTime,
  getDaysLeft,
  isSafeHttpUrl,
} from '../lib/dates';
import { getAdjacentStatus, PRIORITY_META } from '../lib/boardLogic';
import MoveMenu from './MoveMenu';

export default function Card({
  application,
  isDraggingSource = false,
  onOpen,
  onMoveStatus,
  onPointerDragStart,
}) {
  const priority = PRIORITY_META[application.priority] || PRIORITY_META.medium;
  const deadlineChip = formatDeadlineChip(application.deadline);
  const followUpDays = getDaysLeft(application.nextFollowUpAt);
  const hasSafeLink = isSafeHttpUrl(application.link);

  function handleKeyDown(e) {
    if (e.target !== e.currentTarget) return;

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(application);
      return;
    }

    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const direction = e.key === 'ArrowLeft' ? 'left' : 'right';
      const targetStatus = getAdjacentStatus(application.status, direction);
      if (targetStatus) {
        onMoveStatus(application, targetStatus);
      }
    }
  }

  return (
    <article
      className={`app-card ${isDraggingSource ? 'is-dragging-source' : ''}`}
      tabIndex={0}
      role="button"
      aria-label={`${application.company}, ${application.role}, priority ${priority.label}`}
      onClick={() => onOpen(application)}
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => {
        if (onPointerDragStart) {
          onPointerDragStart(e, application);
        }
      }}
    >
      <div className="card-top">
        <div>
          <div className="card-company">{application.company}</div>
          <div className="card-role">{application.role}</div>
        </div>
        <div className="card-actions">
          {hasSafeLink && (
            <a
              href={application.link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm btn-ghost"
              aria-label={`Open job posting for ${application.company}`}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
          <MoveMenu
            currentStatus={application.status}
            company={application.company}
            onMove={(targetStatus) => onMoveStatus(application, targetStatus)}
          />
        </div>
      </div>

      <div className="card-meta-row">
        <span className="priority-badge">
          {priority.symbol} {priority.label}
        </span>

        {deadlineChip && (
          <span className={`deadline-chip ${deadlineChip.urgent ? 'is-urgent' : ''}`}>
            {deadlineChip.label}
          </span>
        )}

        {followUpDays !== null && (
          <span className={`followup-chip ${followUpDays < 0 ? 'is-overdue' : ''}`}>
            {followUpDays < 0
              ? `Follow-up ${Math.abs(followUpDays)}d overdue`
              : followUpDays === 0
                ? 'Follow-up today'
                : `Follow-up in ${followUpDays}d`}
          </span>
        )}
      </div>

      {Array.isArray(application.tags) && application.tags.length > 0 && (
        <div className="card-tags">
          {application.tags.slice(0, 5).map((tag) => (
            <span key={tag} className="tag-pill">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="card-footer">Updated {formatRelativeTime(application.updatedAt)}</div>
    </article>
  );
}
