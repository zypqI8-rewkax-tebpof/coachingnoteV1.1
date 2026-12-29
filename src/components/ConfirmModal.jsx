import { useEffect } from 'react';
import { TriangleAlert, ShieldAlert, FileSpreadsheet, Download, X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title,
  message,
  detail,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  icon,
  onConfirm,
  onCancel
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';
  const isAccent = variant === 'accent';

  const Icon =
    icon === 'download'
      ? Download
      : icon === 'excel'
        ? FileSpreadsheet
        : isDanger
          ? ShieldAlert
          : TriangleAlert;

  const iconColor = isDanger ? '#ef4444' : isAccent ? 'var(--cn-accent-text)' : '#f59e0b';
  const iconBg = isDanger
    ? 'rgba(239, 68, 68, 0.14)'
    : isAccent
      ? 'var(--cn-accent-soft)'
      : 'rgba(245, 158, 11, 0.14)';

  const alertCls = isDanger ? 'cn-alert-danger' : isAccent ? 'cn-alert-success' : 'cn-alert-warning';
  const btnCls = isDanger ? 'btn-danger' : isAccent ? 'btn-accent' : 'btn-warning text-dark fw-semibold';

  return (
    <div className="cn-modal-backdrop top-layer" onClick={onCancel}>
      <div
        className="cn-modal-dialog sm"
        role="alertdialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cn-modal-header border-bottom d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2">
            <span className="cn-notif-icon-pill" style={{ width: 32, height: 32, background: iconBg, color: iconColor }}>
              <Icon size={16} />
            </span>
            <h6 className="mb-0 fw-semibold">{title}</h6>
          </div>
          <button type="button" className="btn-cn-icon" onClick={onCancel} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="cn-modal-body">
          <p className="mb-2" style={{ fontSize: '0.9rem', lineHeight: 1.45 }}>
            {message}
          </p>
          {detail && (
            <div className={`cn-alert ${alertCls} mt-2`}>
              <div style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>{detail}</div>
            </div>
          )}
        </div>

        <div className="cn-modal-footer border-top d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-sm btn-cn-ghost px-3" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`btn btn-sm px-3 fw-semibold ${btnCls}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}