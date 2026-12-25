import { useToast } from '../context/ToastContext';

export default function Toasts() {
  const { toasts, dismissToast } = useToast();

  return (
    <div className="toast-region" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.type === 'error' ? 'toast-error' : ''}`}
          role="status"
        >
          <span className="toast-message">{toast.message}</span>
          <div className="toast-actions">
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  toast.onAction();
                  dismissToast(toast.id);
                }}
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              Close
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
