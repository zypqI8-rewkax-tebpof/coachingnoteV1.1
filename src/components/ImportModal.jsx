import { useEffect, useState } from 'react';
import { Upload, Layers, RotateCcw, Info, TriangleAlert, X } from 'lucide-react';
import { formatDateTime } from '../utils/exportHelpers';

export default function ImportModal({ isOpen, fileData, onConfirm, onCancel }) {
  const [mode, setMode] = useState('merge');

  useEffect(() => {
    if (isOpen) setMode('merge');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onCancel]);

  if (!isOpen || !fileData) return null;

  return (
    <div className="cn-modal-backdrop top-layer" onClick={onCancel}>
      <div className="cn-modal-dialog sm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="cn-modal-header border-bottom d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <Upload size={18} style={{ color: 'var(--cn-accent)' }} />
            <h6 className="mb-0 fw-semibold">Importar Respaldo JSON</h6>
          </div>
          <button type="button" className="btn-cn-icon" onClick={onCancel} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="cn-modal-body d-flex flex-column gap-3">
          <div className="cn-alert cn-alert-info">
            <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: '0.83rem' }}>
              <div className="fw-semibold text-break">{fileData.fileName}</div>
              <div>
                Contiene <strong>{fileData.engagementsCount}</strong> engagement(s) y{' '}
                <strong>{fileData.notesCount}</strong> nota(s).
                {fileData.exportedAt && ` Exportado: ${formatDateTime(fileData.exportedAt)}.`}
              </div>
            </div>
          </div>

          <div className="d-flex flex-column gap-2">
            <label
              className="cn-surface-2 p-3 d-flex align-items-start gap-2"
              style={{
                cursor: 'pointer',
                borderColor: mode === 'merge' ? 'var(--cn-accent)' : 'var(--cn-border)'
              }}
            >
              <input
                type="radio"
                className="form-check-input mt-1"
                name="importMode"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
              />
              <div>
                <div className="fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.88rem' }}>
                  <Layers size={14} /> Fusionar con los datos actuales
                </div>
                <div className="cn-muted" style={{ fontSize: '0.79rem' }}>
                  Mantiene lo que ya tenés en este navegador y agrega los registros del archivo con nuevos IDs.
                </div>
              </div>
            </label>

            <label
              className="cn-surface-2 p-3 d-flex align-items-start gap-2"
              style={{
                cursor: 'pointer',
                borderColor: mode === 'replace' ? '#ef4444' : 'var(--cn-border)'
              }}
            >
              <input
                type="radio"
                className="form-check-input mt-1"
                name="importMode"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
              />
              <div>
                <div className="fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.88rem' }}>
                  <RotateCcw size={14} /> Reemplazar toda la base local
                </div>
                <div className="cn-muted" style={{ fontSize: '0.79rem' }}>
                  Ideal al sincronizar desde tu otra PC: borra lo actual y restaura exactamente este respaldo.
                </div>
              </div>
            </label>
          </div>

          {mode === 'replace' && (
            <div className="cn-alert cn-alert-warning">
              <TriangleAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: '0.8rem' }}>
                Los datos actuales de este navegador serán sobrescritos. Exportá un backup primero si hiciste cambios recientes aquí.
              </div>
            </div>
          )}
        </div>

        <div className="cn-modal-footer border-top d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-sm btn-cn-ghost px-3" onClick={onCancel}>
            Cancelar
          </button>
          <button
            type="button"
            className={`btn btn-sm px-3 ${mode === 'replace' ? 'btn-warning text-dark fw-semibold' : 'btn-accent'}`}
            onClick={() => onConfirm(mode)}
          >
            {mode === 'replace' ? 'Reemplazar base' : 'Fusionar datos'}
          </button>
        </div>
      </div>
    </div>
  );
}