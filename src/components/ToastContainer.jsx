import { CircleCheck, CircleAlert, TriangleAlert, Info, X } from 'lucide-react';

const TOAST_ICONS = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
  danger: CircleAlert
};

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="cn-toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const type = toast.type || 'info';
        const Icon = TOAST_ICONS[type] || Info;

        return (
          <div key={toast.id} className={`cn-toast cn-toast-${type}`} role="status">
            <span className="cn-toast-icon-wrap">
              <Icon size={17} />
            </span>

            <div className="flex-grow-1 min-w-0">
              {toast.title && (
                <div className="fw-semibold" style={{ fontSize: '0.84rem', lineHeight: 1.25 }}>
                  {toast.title}
                </div>
              )}
              <div className="cn-muted mt-1" style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>
                {toast.message}
              </div>
            </div>

            <button
              type="button"
              className="btn-cn-icon flex-shrink-0"
              style={{ width: 24, height: 24 }}
              aria-label="Cerrar aviso"
              onClick={() => onDismiss(toast.id)}
            >
              <X size={14} />
            </button>

            <span className="cn-toast-progress" />
          </div>
        );
      })}
    </div>
  );
}