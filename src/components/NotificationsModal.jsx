import { useEffect } from 'react';
import {
  Bell,
  BellRing,
  BellOff,
  ShieldAlert,
  CheckCircle2,
  Info,
  X,
  Send,
  CalendarClock
} from 'lucide-react';
import { formatShortDate } from '../utils/exportHelpers';

const LEAD_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 1, label: '1 día' },
  { value: 2, label: '2 días' },
  { value: 3, label: '3 días' },
  { value: 7, label: '7 días' }
];

export default function NotificationsModal({
  isOpen,
  onClose,
  prefs,
  permission,
  isSupported,
  pendingAlerts,
  engagementsMap,
  onRequestPermission,
  onUpdatePrefs,
  onSendTest,
  onRunCheckNow,
  onOpenNote
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isGranted = permission === 'granted';
  const isDenied = permission === 'denied';
  const isActive = isGranted && prefs.enabled;

  const overdueCount = pendingAlerts.filter((a) => a.kind === 'overdue').length;
  const todayCount = pendingAlerts.filter((a) => a.kind === 'today').length;
  const soonCount = pendingAlerts.filter((a) => a.kind === 'soon').length;

  return (
    <div className="cn-modal-backdrop top-layer" onClick={onClose}>
      <div className="cn-modal-dialog sm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="cn-modal-header border-bottom d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <span
              className="cn-notif-icon-pill"
              style={{
                width: 32,
                height: 32,
                background: isActive ? 'var(--cn-accent-soft)' : 'var(--cn-surface-2)',
                color: isActive ? 'var(--cn-accent-text)' : 'var(--cn-muted)'
              }}
            >
              <Bell size={16} />
            </span>
            <div>
              <h6 className="mb-0 fw-semibold">Notificaciones</h6>
              <div className="cn-muted" style={{ fontSize: '0.72rem' }}>
                Alertas nativas de vencimientos
              </div>
            </div>
          </div>
          <button type="button" className="btn-cn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="cn-modal-body d-flex flex-column gap-3">
          {/* Estado de permisos */}
          {!isSupported ? (
            <div className="cn-alert cn-alert-danger">
              <BellOff size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Este navegador no soporta notificaciones nativas.</span>
            </div>
          ) : isDenied ? (
            <div className="cn-alert cn-alert-danger">
              <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div className="fw-semibold">Permiso bloqueado en el navegador</div>
                <div style={{ fontSize: '0.78rem' }}>
                  Habilitalo desde el ícono de ajustes junto a la barra de dirección y recargá la página.
                </div>
              </div>
            </div>
          ) : isGranted ? (
            <div className="cn-notif-hero">
              <div className="d-flex align-items-center gap-2 min-w-0">
                <span
                  className="cn-notif-icon-pill"
                  style={{
                    background: isActive ? 'var(--cn-accent-soft)' : 'var(--cn-surface)',
                    color: isActive ? 'var(--cn-accent-text)' : 'var(--cn-muted)'
                  }}
                >
                  <CheckCircle2 size={18} />
                </span>
                <div className="min-w-0">
                  <div className="d-flex align-items-center gap-2">
                    <span className="fw-semibold" style={{ fontSize: '0.86rem' }}>
                      {isActive ? 'Alertas activas' : 'Alertas en pausa'}
                    </span>
                    <span className={isActive ? 'cn-dot-ok' : 'cn-muted'} />
                  </div>
                  <div className="cn-muted" style={{ fontSize: '0.73rem' }}>
                    Permiso concedido · Chequeo cada 15 min
                  </div>
                </div>
              </div>

              <div className="form-check form-switch mb-0 flex-shrink-0">
                <input
                  id="notif-enable-sw"
                  className="form-check-input cn-switch"
                  type="checkbox"
                  checked={isActive}
                  aria-label="Activar o pausar alertas"
                  onChange={(e) => onUpdatePrefs({ ...prefs, enabled: e.target.checked })}
                />
              </div>
            </div>
          ) : (
            <div className="cn-notif-hero flex-column align-items-start gap-2">
              <div className="d-flex align-items-start gap-2">
                <span
                  className="cn-notif-icon-pill"
                  style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#60a5fa' }}
                >
                  <BellRing size={17} />
                </span>
                <div>
                  <div className="fw-semibold" style={{ fontSize: '0.87rem' }}>
                    Habilitar avisos de escritorio
                  </div>
                  <div className="cn-muted" style={{ fontSize: '0.77rem' }}>
                    Recibí una alerta cuando una Coaching Note venza o esté próxima a vencer.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-accent w-100"
                onClick={onRequestPermission}
              >
                Permitir notificaciones
              </button>
            </div>
          )}

          {/* Resumen rápido */}
          <div className="d-flex gap-2">
            <div className="cn-notif-chip">
              <div className="fw-bold fs-5 lh-1" style={{ color: overdueCount ? '#ef4444' : 'var(--cn-text)' }}>
                {overdueCount}
              </div>
              <div className="cn-muted mt-1" style={{ fontSize: '0.7rem' }}>Vencidas</div>
            </div>
            <div className="cn-notif-chip">
              <div className="fw-bold fs-5 lh-1" style={{ color: todayCount ? '#f59e0b' : 'var(--cn-text)' }}>
                {todayCount}
              </div>
              <div className="cn-muted mt-1" style={{ fontSize: '0.7rem' }}>Hoy</div>
            </div>
            <div className="cn-notif-chip">
              <div className="fw-bold fs-5 lh-1" style={{ color: soonCount ? '#3b82f6' : 'var(--cn-text)' }}>
                {soonCount}
              </div>
              <div className="cn-muted mt-1" style={{ fontSize: '0.7rem' }}>Próximas</div>
            </div>
          </div>

          {/* Reglas */}
          <div className="cn-surface-2 p-3 d-flex flex-column gap-2">
            <div className="d-flex align-items-center justify-content-between">
              <label className="small mb-0" htmlFor="notif-overdue" style={{ cursor: 'pointer' }}>
                Avisar notas vencidas
              </label>
              <input
                id="notif-overdue"
                type="checkbox"
                className="form-check-input cn-check"
                checked={prefs.notifyOverdue}
                onChange={(e) => onUpdatePrefs({ ...prefs, notifyOverdue: e.target.checked })}
              />
            </div>

            <div className="d-flex align-items-center justify-content-between">
              <label className="small mb-0" htmlFor="notif-today" style={{ cursor: 'pointer' }}>
                Avisar las que vencen hoy
              </label>
              <input
                id="notif-today"
                type="checkbox"
                className="form-check-input cn-check"
                checked={prefs.notifyToday}
                onChange={(e) => onUpdatePrefs({ ...prefs, notifyToday: e.target.checked })}
              />
            </div>

            <div className="d-flex align-items-center justify-content-between">
              <label className="small mb-0" htmlFor="notif-once" style={{ cursor: 'pointer' }}>
                Máximo 1 aviso diario por nota
              </label>
              <input
                id="notif-once"
                type="checkbox"
                className="form-check-input cn-check"
                checked={prefs.dailyOnce}
                onChange={(e) => onUpdatePrefs({ ...prefs, dailyOnce: e.target.checked })}
              />
            </div>

            <hr className="my-1" style={{ borderColor: 'var(--cn-border)' }} />

            <div>
              <div className="small cn-muted d-flex align-items-center gap-1 mb-2">
                <CalendarClock size={13} /> Anticipación previa
              </div>
              <div className="cn-seg-group" role="group" aria-label="Días de anticipación">
                {LEAD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`cn-seg-btn ${prefs.leadDays === opt.value ? 'active' : ''}`}
                    onClick={() => onUpdatePrefs({ ...prefs, leadDays: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Cola de alertas */}
          <div>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small fw-semibold cn-muted">
                En cola ({pendingAlerts.length})
              </span>
              {isGranted && pendingAlerts.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 cn-accent-color fw-semibold"
                  style={{ fontSize: '0.76rem' }}
                  onClick={onRunCheckNow}
                >
                  Notificar ahora
                </button>
              )}
            </div>

            {pendingAlerts.length === 0 ? (
              <div className="cn-surface-2 p-3 text-center small cn-muted">
                Sin vencimientos según tus reglas actuales.
              </div>
            ) : (
              <div className="d-flex flex-column gap-1" style={{ maxHeight: 155, overflowY: 'auto' }}>
                {pendingAlerts.slice(0, 6).map(({ note, kind, label }) => {
                  const eng = engagementsMap[note.engagementId];
                  return (
                    <button
                      key={note.id}
                      type="button"
                      className={`cn-notif-item ${kind}`}
                      onClick={() => {
                        onClose();
                        onOpenNote(note);
                      }}
                    >
                      <span className="text-truncate small">
                        {eng?.code && <strong className="me-1">{eng.code}</strong>}
                        {note.wpRef && <span className="cn-muted me-1">· {note.wpRef}</span>}
                        {note.title}
                      </span>
                      <span
                        className={`flex-shrink-0 ${kind === 'overdue' ? 'cn-due-overdue' : 'cn-due-soon'}`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {label} · {formatShortDate(note.dueDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="cn-alert cn-alert-info py-2">
            <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: '0.75rem' }}>
              Funciona mientras la pestaña siga abierta o minimizada (incluso en segundo plano).
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="cn-modal-footer border-top d-flex align-items-center justify-content-between gap-2">
          {isGranted ? (
            <button
              type="button"
              className="btn btn-sm btn-cn-ghost d-inline-flex align-items-center gap-1"
              onClick={onSendTest}
            >
              <Send size={13} /> Enviar prueba
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn btn-sm btn-accent px-3" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}