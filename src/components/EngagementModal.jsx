import { useEffect, useState } from 'react';
import { Briefcase, CircleAlert, X } from 'lucide-react';
import { PHASES } from '../db/database';

const INITIAL_FORM = {
  code: '',
  name: '',
  fiscalYear: String(new Date().getFullYear()),
  phase: PHASES[0],
  status: 'Active',
  notes: ''
};

export default function EngagementModal({ isOpen, editingEngagement, onSave, onClose }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingEngagement) {
      setForm({
        code: editingEngagement.code || '',
        name: editingEngagement.name || '',
        fiscalYear: editingEngagement.fiscalYear || String(new Date().getFullYear()),
        phase: editingEngagement.phase || PHASES[0],
        status: editingEngagement.status || 'Active',
        notes: editingEngagement.notes || ''
      });
    } else {
      setForm(INITIAL_FORM);
    }
  }, [isOpen, editingEngagement]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      setError('Completá al menos el código y el nombre del Engagement.');
      return;
    }

    onSave(
      {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        fiscalYear: form.fiscalYear.trim() || String(new Date().getFullYear()),
        phase: form.phase,
        status: form.status,
        notes: form.notes.trim()
      },
      editingEngagement?.id ?? null
    );
  };

  return (
    <div className="cn-modal-backdrop top-layer" onClick={onClose}>
      <div className="cn-modal-dialog sm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="cn-modal-header border-bottom d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <Briefcase size={18} style={{ color: 'var(--cn-accent)' }} />
            <h6 className="mb-0 fw-semibold">
              {editingEngagement ? 'Editar Engagement' : 'Nuevo Engagement'}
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

            <div className="row g-3">
              <div className="col-sm-6">
                <label className="form-label small fw-semibold mb-1">Código *</label>
                <input
                  type="text"
                  className="form-control form-control-sm cn-input"
                  placeholder="Ej: ENG-2026-03"
                  value={form.code}
                  onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                  autoFocus
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold mb-1">Año Fiscal</label>
                <input
                  type="text"
                  className="form-control form-control-sm cn-input"
                  placeholder="2026"
                  value={form.fiscalYear}
                  onChange={(e) => setForm((p) => ({ ...p, fiscalYear: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold mb-1">Cliente / Engagement *</label>
              <input
                type="text"
                className="form-control form-control-sm cn-input"
                placeholder="Ej: Cervepar — Auditoría Externa"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>

            <div className="row g-3">
              <div className="col-sm-7">
                <label className="form-label small fw-semibold mb-1">Fase actual</label>
                <select
                  className="form-select form-select-sm cn-select"
                  value={form.phase}
                  onChange={(e) => setForm((p) => ({ ...p, phase: e.target.value }))}
                >
                  {PHASES.map((ph) => (
                    <option key={ph} value={ph}>
                      {ph}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-sm-5">
                <label className="form-label small fw-semibold mb-1">Estado</label>
                <select
                  className="form-select form-select-sm cn-select"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  <option value="Active">Activo</option>
                  <option value="On Hold">En pausa</option>
                  <option value="Closed">Cerrado</option>
                </select>
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold mb-1">Alcance / Notas</label>
              <textarea
                rows={3}
                className="form-control form-control-sm cn-input"
                placeholder="Ej: Controles PLD/PLA/FT, conteo físico de inventarios y mermas..."
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
          </div>

          <div className="cn-modal-footer border-top d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-sm btn-cn-ghost px-3" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-sm btn-accent px-3">
              {editingEngagement ? 'Guardar cambios' : 'Crear Engagement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}