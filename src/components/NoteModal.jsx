import { useEffect, useState } from 'react';
import { FileText, Plus, Trash2, CircleAlert, X } from 'lucide-react';
import { NOTE_TYPES, NOTE_CATEGORIES, NOTE_STATUSES, PRIORITIES } from '../db/database';

function makeId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function NoteModal({
  isOpen,
  editingNote,
  engagements,
  defaultEngagementId,
  onSave,
  onClose,
  onCreateEngagement
}) {
  const [form, setForm] = useState({
    engagementId: '',
    wpRef: '',
    title: '',
    description: '',
    type: NOTE_TYPES[0],
    category: NOTE_CATEGORIES[0],
    priority: 'Media',
    status: 'Open',
    dueDate: ''
  });
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [initialUpdate, setInitialUpdate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setNewSubtask('');
    setInitialUpdate('');

    if (editingNote) {
      setForm({
        engagementId: String(editingNote.engagementId ?? ''),
        wpRef: editingNote.wpRef || '',
        title: editingNote.title || '',
        description: editingNote.description || '',
        type: editingNote.type || NOTE_TYPES[0],
        category: editingNote.category || NOTE_CATEGORIES[0],
        priority: editingNote.priority || 'Media',
        status: editingNote.status || 'Open',
        dueDate: editingNote.dueDate || ''
      });
      setSubtasks(editingNote.subtasks ? editingNote.subtasks.map((s) => ({ ...s })) : []);
    } else {
      const fallbackEng =
        defaultEngagementId && defaultEngagementId !== 'all'
          ? String(defaultEngagementId)
          : engagements[0]?.id
            ? String(engagements[0].id)
            : '';

      setForm({
        engagementId: fallbackEng,
        wpRef: '',
        title: '',
        description: '',
        type: NOTE_TYPES[0],
        category: NOTE_CATEGORIES[0],
        priority: 'Media',
        status: 'Open',
        dueDate: ''
      });
      setSubtasks([]);
    }
  }, [isOpen, editingNote, defaultEngagementId, engagements]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAddSubtask = () => {
    const clean = newSubtask.trim();
    if (!clean) return;
    setSubtasks((prev) => [...prev, { id: makeId(), text: clean, done: false }]);
    setNewSubtask('');
  };

  const handleToggleSubtask = (id) => {
    setSubtasks((prev) => prev.map((s) => (s.id === id ? { ...s, done: !s.done } : s)));
  };

  const handleRemoveSubtask = (id) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!engagements.length) {
      setError('Primero creá un Engagement para poder asociar la nota.');
      return;
    }
    if (!form.engagementId) {
      setError('Seleccioná un Engagement.');
      return;
    }
    if (!form.title.trim()) {
      setError('Ingresá un título claro para la Coaching Note o tarea.');
      return;
    }

    const now = new Date().toISOString();
    const baseUpdates = editingNote?.updates ? [...editingNote.updates] : [];
    if (!editingNote && initialUpdate.trim()) {
      baseUpdates.push({
        id: makeId(),
        date: now,
        text: initialUpdate.trim()
      });
    }

    onSave(
      {
        engagementId: Number(form.engagementId),
        wpRef: form.wpRef.trim().toUpperCase(),
        title: form.title.trim(),
        description: form.description.trim(),
        type: form.type,
        category: form.category,
        priority: form.priority,
        status: form.status,
        dueDate: form.dueDate,
        subtasks,
        updates: baseUpdates,
        createdAt: editingNote?.createdAt || now,
        updatedAt: now
      },
      editingNote?.id ?? null
    );
  };

  return (
    <div className="cn-modal-backdrop" onClick={onClose}>
      <div className="cn-modal-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="cn-modal-header border-bottom d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <FileText size={18} style={{ color: 'var(--cn-accent)' }} />
            <h6 className="mb-0 fw-semibold">
              {editingNote ? 'Editar Nota / Workpaper' : 'Nueva Coaching Note / Tarea'}
            </h6>
          </div>
          <button type="button" className="btn-cn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="d-flex flex-column" style={{ minHeight: 0 }}>
          <div className="cn-modal-body d-flex flex-column gap-3">
            {error && (
              <div className="cn-alert cn-alert-danger">
                <CircleAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            {!engagements.length && (
              <div className="cn-alert cn-alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span>No tenés Engagements cargados todavía.</span>
                <button
                  type="button"
                  className="btn btn-sm btn-warning text-dark fw-semibold"
                  onClick={onCreateEngagement}
                >
                  + Crear Engagement
                </button>
              </div>
            )}

            <div className="row g-3">
              <div className="col-md-8">
                <label className="form-label small fw-semibold mb-1">Engagement *</label>
                <select
                  className="form-select form-select-sm cn-select"
                  value={form.engagementId}
                  onChange={(e) => setForm((p) => ({ ...p, engagementId: e.target.value }))}
                  disabled={!engagements.length}
                >
                  <option value="">Seleccionar engagement...</option>
                  {engagements.map((eng) => (
                    <option key={eng.id} value={String(eng.id)}>
                      {eng.code} — {eng.name} ({eng.fiscalYear})
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label small fw-semibold mb-1">Ref. Paper (WP)</label>
                <input
                  type="text"
                  className="form-control form-control-sm cn-input"
                  placeholder="Ej: INV-04, CTRL-PLD-02"
                  value={form.wpRef}
                  onChange={(e) => setForm((p) => ({ ...p, wpRef: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold mb-1">Título *</label>
              <input
                type="text"
                className="form-control form-control-sm cn-input"
                placeholder="Ej: Validar acta de destrucción de mermas diciembre"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                autoFocus
              />
            </div>

            <div className="row g-3">
              <div className="col-sm-6 col-md-3">
                <label className="form-label small fw-semibold mb-1">Tipo</label>
                <select
                  className="form-select form-select-sm cn-select"
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                >
                  {NOTE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="col-sm-6 col-md-3">
                <label className="form-label small fw-semibold mb-1">Estado</label>
                <select
                  className="form-select form-select-sm cn-select"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  {NOTE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="col-sm-6 col-md-3">
                <label className="form-label small fw-semibold mb-1">Prioridad</label>
                <select
                  className="form-select form-select-sm cn-select"
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div className="col-sm-6 col-md-3">
                <label className="form-label small fw-semibold mb-1">Vencimiento</label>
                <input
                  type="date"
                  className="form-control form-control-sm cn-input"
                  value={form.dueDate}
                  onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold mb-1">Categoría / Rubro</label>
              <select
                className="form-select form-select-sm cn-select"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                {NOTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label small fw-semibold mb-1">Descripción / Requerimiento</label>
              <textarea
                rows={3}
                className="form-control form-control-sm cn-input"
                placeholder="Detalle de la observación, soporte requerido o criterio aplicado..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>

            {/* Checklist de subtareas */}
            <div className="cn-surface-2 p-3">
              <div className="small fw-semibold mb-2">Checklist / Subtareas internas ({subtasks.length})</div>
              <div className="input-group input-group-sm mb-2">
                <input
                  type="text"
                  className="form-control cn-input"
                  placeholder="Agregar paso y presionar Enter..."
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                />
                <button type="button" className="btn btn-accent" onClick={handleAddSubtask}>
                  <Plus size={15} />
                </button>
              </div>

              {subtasks.length > 0 && (
                <div className="d-flex flex-column gap-1 mt-2">
                  {subtasks.map((st) => (
                    <div key={st.id} className="d-flex align-items-center justify-content-between gap-2 py-1">
                      <label className="d-flex align-items-center gap-2 mb-0 small" style={{ cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          className="form-check-input mt-0"
                          checked={st.done}
                          onChange={() => handleToggleSubtask(st.id)}
                        />
                        <span className={st.done ? 'text-decoration-line-through cn-muted' : ''}>
                          {st.text}
                        </span>
                      </label>
                      <button
                        type="button"
                        className="btn-cn-icon danger"
                        style={{ width: 26, height: 26 }}
                        onClick={() => handleRemoveSubtask(st.id)}
                        aria-label="Quitar subtarea"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!editingNote && (
              <div>
                <label className="form-label small fw-semibold mb-1">
                  Primer registro en bitácora <span className="cn-muted fw-normal">(opcional)</span>
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm cn-input"
                  placeholder="Ej: Se solicitó soporte por correo al jefe de planta."
                  value={initialUpdate}
                  onChange={(e) => setInitialUpdate(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="cn-modal-footer border-top d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-sm btn-cn-ghost px-3" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-sm btn-accent px-4">
              {editingNote ? 'Guardar cambios' : 'Crear nota'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}