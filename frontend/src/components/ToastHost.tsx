import { AlertIcon, CheckIcon, CloseIcon } from './Icons';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'good' | 'bad' | 'info';
}

interface Props {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: Props) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast-${toast.tone}`}
          role={toast.tone === 'bad' ? 'alert' : 'status'}
        >
          <span className="cmd-option-main">
            {toast.tone === 'good' ? (
              <CheckIcon size={18} style={{ color: 'var(--success)', flexShrink: 0 }} />
            ) : (
              <AlertIcon
                size={18}
                style={{
                  color: toast.tone === 'bad' ? 'var(--error)' : 'var(--secondary)',
                  flexShrink: 0,
                }}
              />
            )}
            <span>{toast.text}</span>
          </span>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            <CloseIcon size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
