import { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Pencil,
  Trash2,
  Calendar,
  Briefcase,
  Flag,
  FolderOpen,
  Plus,
  Send,
  SquareCheck,
  Square,
  MessageSquare,
  Clock
} from 'lucide-react';
import { NOTE_STATUSES } from '../db/database';
import { formatShortDate, formatDateTime } from '../utils/exportHelpers';

function statusClass(status) {
  return status.toLowerCase().replace(/\s+/g, '-');
}

export default function NoteDetailModal({
  note,
  engagement,
  onClose,
  onEdit,
  onDelete,
  onChangeStatus,
  onToggleSubtask,
  onAddSubtask,
  onDeleteSubtask,
  onAddUpdate,
  onDeleteUpdate,
  onCopy
}) {
  const [subtaskText, setSubtaskText] = useState('');
  const [updateText, setUpdateText] = useState('');

  useEffect(() => {
    setSubtaskText('');
    setUpdateText('');
  }, [note?.id]);

  useEffect(() => {
    if (!note) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [note, onClose]);

  if (!note) return null;

  const subtasks = note.subtasks || [];
  const doneCount = subtasks.filter((s) => s.done).length;
  const pct = subtasks.length ? Math.round((doneCount / subtasks.length) * 100) : 0;
  const updates = [...(note.updates || [])].reverse();

  const handleSubmitSubtask = (e) => {
    e.preventDefault();
    if (!subtaskText.trim()) return;
    onAddSubtask(note, subtaskText.trim());
    setSubtaskText('');
  };

  const handleSubmitUpdate = (e) => {
    e.preventDefault();
    if (!updateText.trim()) return;
    onAddUpdate(note, updateText.trim());
    setUpdateText('');
  };

  return (
    <div className="cn-modal-backdrop" onClick={onClose}>
      <div className="cn-modal-dialog lg" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="cn-modal-header border-bottom d-flex align-items-start justify-content-between gap-3">
          <div className="min-w-0">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              {note.wpRef && <span className="cn-badge-wp">{note.wpRef}</span>}
              <span className="cn-badge-type">{note.type}</span>
              <span className={`cn-status-pill cn-status-${statusClass(note.status)}`}>
                {note.status}
              </span>
            </div>
            <h5 className="mb-0 fw-semibold">{note.title}</h5>
          </div>

          <div className="d-flex align-items-center gap-1 flex-shrink-0">
            <button type="button" className="btn-cn-icon" title="Copiar para Omnia" onClick={() => onCopy(note)}>
              <Copy size={15} />
            </button>
            <button type="button" className="btn-cn-icon" title="Editar nota" onClick={() => onEdit(note)}>
              <Pencil size={15} />
            </button>
            <button type="button" className="btn-cn-icon danger" title="Eliminar nota" onClick={() => onDelete(note)}>
              <Trash2 size={15} />
            </button>
            <button type="button" className="btn-cn-icon ms-1" aria-label="Cerrar" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="cn-modal-body d-flex flex-column gap-4">
          {/* Metadatos */}
          <div className="row g-2 small">
            <div className="col-sm-6 col-lg-3">
              <div className="cn-surface-2 p-2 h-100">
                <div className="cn-muted d-flex align-items-center gap-1 mb-1">
                  <Briefcase size={13} /> Engagement
                </div>
                <div className="fw-semibold text-truncate" title={engagement?.name || 'Sin asignar'}>
                  {engagement ? `${engagement.code}` : 'Sin asignar'}
                </div>
                <div className="cn-muted text-truncate" style={{ fontSize: '0.75rem' }}>
                  {engagement?.name || '—'}
                </div>
              </div>
            </div>

            <div className="col-sm-6 col-lg-3">
              <div className="cn-surface-2 p-2 h-100">
                <div className="cn-muted d-flex align-items-center gap-1 mb-1">
                  <FolderOpen size={13} /> Categoría
                </div>
                <div className="fw-semibold">{note.category}</div>
              </div>
            </div>

            <div className="col-sm-6 col-lg-3">
              <div className="cn-surface-2 p-2 h-100">
                <div className="cn-muted d-flex align-items-center gap-1 mb-1">
                  <Flag size={13} /> Prioridad
                </div>
                <div className={`fw-semibold cn-priority-${note.priority.toLowerCase()}`}>
                  {note.priority}
                </div>
              </div>
            </div>

            <div className="col-sm-6 col-lg-3">
              <div className="cn-surface-2 p-2 h-100">
                <div className="cn-muted d-flex align-items-center gap-1 mb-1">
                  <Calendar size={13} /> Vencimiento
                </div>
                <div className="fw-semibold">{formatShortDate(note.dueDate)}</div>
              </div>
            </div>
          </div>

          {/* Cambio rápido de estado */}
          <div>
            <div className="small fw-semibold cn-muted mb-2">Cambiar estado rápido</div>
            <div className="d-flex flex-wrap gap-2">
              {NOTE_STATUSES.map((st) => {
                const active = note.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm px-3 ${active ? 'btn-accent' : 'btn-cn-ghost'}`}
                    onClick={() => {
                      if (!active) onChangeStatus(note, st);
                    }}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Descripción */}
          <div>
            <div className="small fw-semibold cn-muted mb-1">Descripción / Contexto</div>
            <div className="cn-surface-2 p-3" style={{ fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>
              {note.description || <span className="cn-muted fst-italic">Sin descripción adicional.</span>}
            </div>
          </div>

          {/* Checklist interactivo */}
          <div>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <div className="small fw-semibold cn-muted">
                Checklist ({doneCount}/{subtasks.length})
              </div>
              {subtasks.length > 0 && (
                <span className="small fw-semibold" style={{ color: 'var(--cn-accent)' }}>
                  {pct}%
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <div className="cn-progress mb-3">
                <div className="cn-progress-bar" style={{ width: `${pct}%` }} />
              </div>
            )}

            <div className="d-flex flex-column gap-2 mb-2">
              {subtasks.map((st) => (
                <div
                  key={st.id}
                  className="cn-surface-2 px-3 py-2 d-flex align-items-center justify-content-between gap-2"
                >
                  <button
                    type="button"
                    className="btn btn-sm p-0 border-0 d-flex align-items-center gap-2 text-start cn-text flex-grow-1"
                    onClick={() => onToggleSubtask(note, st.id)}
                  >
                    {st.done ? (
                      <SquareCheck size={17} style={{ color: 'var(--cn-accent)', flexShrink: 0 }} />
                    ) : (
                      <Square size={17} className="cn-muted" style={{ flexShrink: 0 }} />
                    )}
                    <span className={st.done ? 'text-decoration-line-through cn-muted' : ''}>
                      {st.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn-cn-icon danger"
                    style={{ width: 26, height: 26 }}
                    onClick={() => onDeleteSubtask(note, st.id)}
                    aria-label="Eliminar subtarea"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {subtasks.length === 0 && (
                <div className="small cn-muted fst-italic">No hay subtareas cargadas.</div>
              )}
            </div>

            <form onSubmit={handleSubmitSubtask} className="input-group input-group-sm">
              <input
                type="text"
                className="form-control cn-input"
                placeholder="Añadir subtarea..."
                value={subtaskText}
                onChange={(e) => setSubtaskText(e.target.value)}
              />
              <button type="submit" className="btn btn-cn-ghost">
                <Plus size={15} className="me-1" /> Agregar
              </button>
            </form>
          </div>

          {/* Bitácora de avances */}
          <div>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <div className="small fw-semibold cn-muted d-flex align-items-center gap-1">
                <MessageSquare size={14} /> Bitácora de avances ({updates.length})
              </div>
              <span className="cn-muted" style={{ fontSize: '0.73rem' }}>Más reciente arriba</span>
            </div>

            <form onSubmit={handleSubmitUpdate} className="d-flex gap-2 mb-3">
              <input
                type="text"
                className="form-control form-control-sm cn-input"
                placeholder="¿Qué avanzaste hoy? Ej: Se cruzó planilla vs mayor sin diferencias..."
                value={updateText}
                onChange={(e) => setUpdateText(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-accent d-inline-flex align-items-center gap-1 px-3 flex-shrink-0">
                <Send size={14} /> Registrar
              </button>
            </form>

            {updates.length > 0 ? (
              <div className="cn-timeline">
                {updates.map((upd) => (
                  <div key={upd.id} className="cn-timeline-item">
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                      <span className="cn-muted d-inline-flex align-items-center gap-1" style={{ fontSize: '0.75rem' }}>
                        <Clock size={12} /> {formatDateTime(upd.date)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm p-0 border-0 cn-muted"
                        title="Eliminar registro"
                        onClick={() => onDeleteUpdate(note, upd.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div style={{ fontSize: '0.88rem', whiteSpace: 'pre-wrap' }}>{upd.text}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="small cn-muted fst-italic">Sin avances registrados en la bitácora.</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="cn-modal-footer border-top d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span className="cn-muted" style={{ fontSize: '0.76rem' }}>
            Actualizado: {formatDateTime(note.updatedAt || note.createdAt)}
          </span>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-cn-ghost d-inline-flex align-items-center gap-1"
              onClick={() => onCopy(note)}
            >
              <Copy size={14} /> Copiar p/ Omnia
            </button>
            <button type="button" className="btn btn-sm btn-accent px-3" onClick={onClose}>
              Listo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}