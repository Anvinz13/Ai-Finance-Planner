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
          <span>{toast.text}</span>
          <button
            type="button"
            className="btn btn-sm"
            style={{ minHeight: 32, padding: '4px 10px' }}
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            OK
          </button>
        </div>
      ))}
    </div>
  );
}
