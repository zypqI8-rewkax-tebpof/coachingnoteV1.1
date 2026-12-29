import {
  TriangleAlert,
  Clock,
  CircleCheck,
  ClipboardList,
  ArrowRight,
  Plus,
  Briefcase,
  Bell,
  FileSpreadsheet,
  Settings
} from 'lucide-react';
import { formatShortDate, formatDateTime } from '../utils/exportHelpers';
import { getDueDiffDays } from '../utils/notifications';

function getDueState(dueDate, status) {
  if (!dueDate || status === 'Cleared') return null;
  const diffDays = getDueDiffDays(dueDate);
  if (diffDays === null) return null;
  if (diffDays < 0) return { kind: 'overdue', label: `Vencida ${Math.abs(diffDays)}d` };
  if (diffDays === 0) return { kind: 'soon', label: 'Vence hoy' };
  if (diffDays <= 3) return { kind: 'soon', label: `En ${diffDays}d` };
  return null;
}

export default function DashboardView({
  engagements,
  notes,
  engagementsMap,
  onOpenNote,
  onSelectEngagement,
  onNewNote,
  onNewEngagement,
  onGoToNotes,
  onExportAllXLSX,
  onOpenNotifications,
  notifEnabled,
  notifCount
}) {
  const total = notes.length;
  const openCount = notes.filter((n) => n.status === 'Open').length;
  const progressCount = notes.filter((n) => n.status === 'In Progress').length;
  const reviewCount = notes.filter((n) => n.status === 'In Review').length;
  const clearedCount = notes.filter((n) => n.status === 'Cleared').length;
  const clearedPct = total ? Math.round((clearedCount / total) * 100) : 0;

  const urgentNotes = notes
    .map((n) => ({ note: n, due: getDueState(n.dueDate, n.status) }))
    .filter((item) => item.due !== null)
    .sort((a, b) => (a.note.dueDate || '').localeCompare(b.note.dueDate || ''));

  const recentNotes = [...notes]
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''))
    .slice(0, 6);

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-1">
        <div>
          <h4 className="fw-bold mb-0">Resumen Ejecutivo</h4>
          <p className="cn-muted small mb-0 mt-1">
            Seguimiento consolidado de Coaching Notes, tareas y avances.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className="btn-cn-icon bordered position-relative cn-tooltip"
            data-tooltip="Notificaciones"
            aria-label="Configurar notificaciones"
            onClick={onOpenNotifications}
          >
            <Bell size={15} className={notifEnabled ? 'cn-accent-color' : ''} />
            {notifCount > 0 && (
              <span
                className="cn-dot-alert position-absolute"
                style={{ top: 4, right: 4 }}
              />
            )}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-cn-ghost d-inline-flex align-items-center gap-1 cn-tooltip"
            data-tooltip="Exportar Excel consolidado"
            onClick={onExportAllXLSX}
          >
            <FileSpreadsheet size={14} className="cn-accent-color" /> Excel
          </button>

          <button
            type="button"
            className="btn btn-sm btn-cn-ghost d-inline-flex align-items-center gap-1"
            onClick={onNewEngagement}
          >
            <Briefcase size={14} /> Engagement
          </button>

          <button
            type="button"
            className="btn btn-sm btn-accent d-inline-flex align-items-center gap-1 px-3"
            onClick={onNewNote}
          >
            <Plus size={15} /> Nueva Nota
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="row g-3">
        <div className="col-6 col-xl-3">
          <div className="cn-kpi-card">
            <div className="cn-muted small mb-2 d-flex align-items-center justify-content-between">
              <span>Abiertas</span>
              <TriangleAlert size={15} style={{ color: '#ef4444' }} />
            </div>
            <div className="fs-3 fw-bold lh-1 mb-1">{openCount}</div>
            <div className="cn-muted" style={{ fontSize: '0.75rem' }}>Requieren acción</div>
          </div>
        </div>

        <div className="col-6 col-xl-3">
          <div className="cn-kpi-card">
            <div className="cn-muted small mb-2 d-flex align-items-center justify-content-between">
              <span>En Progreso</span>
              <Clock size={15} style={{ color: '#3b82f6' }} />
            </div>
            <div className="fs-3 fw-bold lh-1 mb-1">{progressCount}</div>
            <div className="cn-muted" style={{ fontSize: '0.75rem' }}>{reviewCount} en revisión</div>
          </div>
        </div>

        <div className="col-6 col-xl-3">
          <div className="cn-kpi-card">
            <div className="cn-muted small mb-2 d-flex align-items-center justify-content-between">
              <span>Cerradas</span>
              <CircleCheck size={15} className="cn-accent-color" />
            </div>
            <div className="fs-3 fw-bold lh-1 mb-1">{clearedCount}</div>
            <div className="cn-muted" style={{ fontSize: '0.75rem' }}>de {total} totales</div>
          </div>
        </div>

        <div className="col-6 col-xl-3">
          <div className="cn-kpi-card">
            <div className="cn-muted small mb-2 d-flex align-items-center justify-content-between">
              <span>Resolución</span>
              <ClipboardList size={15} className="cn-accent-color" />
            </div>
            <div className="fs-3 fw-bold lh-1 mb-2">{clearedPct}%</div>
            <div className="cn-progress">
              <div className="cn-progress-bar" style={{ width: `${clearedPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Alertas de vencimiento con engranaje compacto */}
      {urgentNotes.length > 0 && (
        <div className="cn-alert cn-alert-warning flex-column gap-2">
          <div className="d-flex align-items-center justify-content-between gap-2 w-100">
            <span className="d-flex align-items-center gap-2 fw-semibold min-w-0">
              <TriangleAlert size={16} className="flex-shrink-0" />
              <span className="text-truncate">
                Vencimientos próximos o vencidos ({urgentNotes.length})
              </span>
            </span>

            <button
              type="button"
              className="btn-cn-gear cn-tooltip cn-tooltip-end"
              data-tooltip="Configurar avisos"
              aria-label="Configurar avisos"
              onClick={onOpenNotifications}
            >
              <Settings size={15} />
            </button>
          </div>

          <div className="d-flex flex-column gap-1 w-100">
            {urgentNotes.slice(0, 5).map(({ note, due }) => {
              const eng = engagementsMap[note.engagementId];
              return (
                <button
                  key={note.id}
                  type="button"
                  className="btn btn-sm text-start d-flex flex-wrap align-items-center justify-content-between gap-2 w-100"
                  style={{
                    background: 'var(--cn-surface)',
                    border: '1px solid var(--cn-border)',
                    color: 'var(--cn-text)'
                  }}
                  onClick={() => onOpenNote(note)}
                >
                  <span className="min-w-0 text-truncate">
                    {note.wpRef && <strong className="me-2 cn-accent-color">{note.wpRef}</strong>}
                    {note.title}
                    {eng && <span className="cn-muted ms-2">({eng.code})</span>}
                  </span>
                  <span className={`small flex-shrink-0 ${due.kind === 'overdue' ? 'cn-due-overdue' : 'cn-due-soon'}`}>
                    {due.label} · {formatShortDate(note.dueDate)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Engagements + Actividad reciente */}
      <div className="row g-3">
        <div className="col-lg-7">
          <div className="cn-card p-3 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h6 className="mb-0 fw-semibold">Avance por Engagement</h6>
              <button
                type="button"
                className="btn btn-sm p-0 border-0 small d-inline-flex align-items-center gap-1 cn-accent-color fw-semibold"
                onClick={onGoToNotes}
              >
                Ver notas <ArrowRight size={13} />
              </button>
            </div>

            {engagements.length === 0 ? (
              <div className="cn-muted small py-4 text-center">
                No hay Engagements cargados todavía.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {engagements.map((eng) => {
                  const engNotes = notes.filter((n) => n.engagementId === eng.id);
                  const engCleared = engNotes.filter((n) => n.status === 'Cleared').length;
                  const engOpen = engNotes.length - engCleared;
                  const pct = engNotes.length ? Math.round((engCleared / engNotes.length) * 100) : 0;

                  return (
                    <div
                      key={eng.id}
                      className="cn-surface-2 p-3"
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectEngagement(eng.id)}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate">{eng.name}</div>
                          <div className="cn-muted" style={{ fontSize: '0.75rem' }}>
                            {eng.code} · {eng.phase} · FY{eng.fiscalYear}
                          </div>
                        </div>
                        <span className="small fw-semibold cn-accent-color">{pct}%</span>
                      </div>
                      <div className="cn-progress my-2">
                        <div className="cn-progress-bar" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="d-flex gap-3" style={{ fontSize: '0.74rem' }}>
                        <span className="cn-muted">Pendientes: <strong className="cn-text">{engOpen}</strong></span>
                        <span className="cn-muted">Cerradas: <strong className="cn-text">{engCleared}</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-5">
          <div className="cn-card p-3 h-100">
            <h6 className="mb-3 fw-semibold">Actividad Reciente</h6>
            {recentNotes.length === 0 ? (
              <div className="cn-muted small py-4 text-center">Sin notas registradas aún.</div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {recentNotes.map((n) => {
                  const eng = engagementsMap[n.engagementId];
                  const statusSlug = n.status.toLowerCase().replace(/\s+/g, '-');
                  return (
                    <div
                      key={n.id}
                      className="cn-surface-2 p-2 px-3"
                      style={{ cursor: 'pointer' }}
                      onClick={() => onOpenNote(n)}
                    >
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                        <span className="cn-muted" style={{ fontSize: '0.72rem' }}>
                          {eng?.code || 'N/A'}{n.wpRef ? ` · ${n.wpRef}` : ''}
                        </span>
                        <span className={`cn-status-pill cn-status-${statusSlug}`} style={{ fontSize: '0.67rem' }}>
                          {n.status}
                        </span>
                      </div>
                      <div className="fw-semibold text-truncate" style={{ fontSize: '0.84rem' }}>
                        {n.title}
                      </div>
                      <div className="cn-muted mt-1" style={{ fontSize: '0.71rem' }}>
                        {formatDateTime(n.updatedAt || n.createdAt)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}