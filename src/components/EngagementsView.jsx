import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  X,
  Briefcase,
  Download,
  Pencil,
  Trash2,
  ArrowRight,
  AlertTriangle,
  CircleCheck,
  Clock,
  Calendar,
  RotateCcw
} from 'lucide-react';
import { getDueDiffDays } from '../utils/notifications';

function getInitials(name = '', fallback = 'CN') {
  const clean = name.replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, ' ').trim();
  if (!clean) return fallback.slice(0, 2).toUpperCase();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export default function EngagementsView({
  engagements,
  notes,
  onNewEngagement,
  onEditEngagement,
  onDeleteEngagement,
  onViewNotes,
  onExportEngagementXLSX
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('pending');

  const safeEngagements = useMemo(() => engagements || [], [engagements]);
  const safeNotes = useMemo(() => notes || [], [notes]);

  // Precalcular estadísticas por cliente
  const statsByEng = useMemo(() => {
    const map = {};
    for (const eng of safeEngagements) {
      map[eng.id] = {
        engNotes: [],
        total: 0,
        open: 0,
        cleared: 0,
        urgent: 0,
        overdue: 0,
        progress: 0
      };
    }

    for (const n of safeNotes) {
      const bucket = map[n.engagementId];
      if (!bucket) continue;
      bucket.engNotes.push(n);
      bucket.total += 1;
      if (n.status === 'Cleared') {
        bucket.cleared += 1;
      } else {
        bucket.open += 1;
        const diff = n.dueDate ? getDueDiffDays(n.dueDate) : null;
        if (diff !== null && diff < 0) bucket.overdue += 1;
        if ((diff !== null && diff <= 3) || n.priority === 'Alta') bucket.urgent += 1;
      }
    }

    for (const eng of safeEngagements) {
      const b = map[eng.id];
      b.progress = b.total > 0 ? Math.round((b.cleared / b.total) * 100) : 0;
    }

    return map;
  }, [safeEngagements, safeNotes]);

  // Estados dinámicos disponibles
  const statusOptions = useMemo(() => {
    const base = ['Active', 'On Hold', 'Closed'];
    const extras = new Set();
    for (const e of safeEngagements) {
      if (e.status && !base.includes(e.status)) extras.add(e.status);
    }
    return [...base, ...extras];
  }, [safeEngagements]);

  const globalStats = useMemo(() => {
    const totalClients = safeEngagements.length;
    const activeClients = safeEngagements.filter((e) => (e.status || 'Active') === 'Active').length;
    const totalNotes = safeNotes.length;
    const clearedNotes = safeNotes.filter((n) => n.status === 'Cleared').length;
    const openNotes = totalNotes - clearedNotes;
    const urgentNotes = safeNotes.filter((n) => {
      if (n.status === 'Cleared') return false;
      const diff = n.dueDate ? getDueDiffDays(n.dueDate) : null;
      return (diff !== null && diff <= 3) || n.priority === 'Alta';
    }).length;
    const progress = totalNotes > 0 ? Math.round((clearedNotes / totalNotes) * 100) : 0;

    return { totalClients, activeClients, totalNotes, openNotes, clearedNotes, urgentNotes, progress };
  }, [safeEngagements, safeNotes]);

  const statusCounts = useMemo(() => {
    const counts = {};
    for (const s of statusOptions) counts[s] = 0;
    for (const e of safeEngagements) {
      const st = e.status || 'Active';
      counts[st] = (counts[st] || 0) + 1;
    }
    return counts;
  }, [safeEngagements, statusOptions]);

  const filteredEngagements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = safeEngagements.filter((eng) => {
      const st = eng.status || 'Active';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        const hay = [eng.name, eng.code, eng.phase, eng.fiscalYear, eng.status, eng.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const sa = statsByEng[a.id];
      const sb = statsByEng[b.id];
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'progress') return (sb?.progress || 0) - (sa?.progress || 0);
      if (sortBy === 'recent') {
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      // Default: más notas abiertas primero, luego urgentes
      if ((sb?.open || 0) !== (sa?.open || 0)) return (sb?.open || 0) - (sa?.open || 0);
      return (sb?.urgent || 0) - (sa?.urgent || 0);
    });
  }, [safeEngagements, statsByEng, searchQuery, statusFilter, sortBy]);

  const hasFilters = searchQuery.trim() !== '' || statusFilter !== 'all';

  return (
    <div className="d-flex flex-column gap-3">
      {/* Hero Banner de Engagements */}
      <section className="cn-hero-card">
        <div className="cn-hero-top">
          <div className="d-flex align-items-start gap-3 min-w-0 flex-grow-1">
            <div className="cn-hero-avatar all">
              <Briefcase size={20} />
            </div>
            <div className="min-w-0">
              <h4 className="cn-hero-title mb-0">Engagements</h4>
              <p className="cn-hero-subtitle mb-0 mt-1">
                <span>{globalStats.totalClients} cliente(s)</span>
                <span>· {globalStats.openNotes} nota(s) abierta(s)</span>
              </p>
            </div>
          </div>

          <div className="cn-hero-actions">
            <button
              type="button"
              className="btn btn-sm btn-accent cn-pressable cn-btn-glow d-inline-flex align-items-center justify-content-center gap-1 px-3 flex-grow-1 flex-sm-grow-0"
              onClick={onNewEngagement}
            >
              <Plus size={15} /> Nuevo Engagement
            </button>
          </div>
        </div>

        <div className="cn-hero-kpis">
          <button
            type="button"
            className={`cn-kpi-pill ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <span className="cn-kpi-val">{globalStats.totalClients}</span>
            <span className="cn-kpi-lbl">Clientes</span>
          </button>

          <button
            type="button"
            className={`cn-kpi-pill ${statusFilter === 'Active' ? 'active' : ''}`}
            onClick={() => setStatusFilter((prev) => (prev === 'Active' ? 'all' : 'Active'))}
          >
            <span className="cn-kpi-val">{globalStats.activeClients}</span>
            <span className="cn-kpi-lbl">Activos</span>
          </button>

          <div className="cn-kpi-pill static">
            <span className="cn-kpi-val">{globalStats.openNotes}</span>
            <span className="cn-kpi-lbl">Pendientes</span>
          </div>

          <div className={`cn-kpi-pill static ${globalStats.urgentNotes > 0 ? 'has-alert' : ''}`}>
            <span className="cn-kpi-val d-inline-flex align-items-center gap-1">
              {globalStats.urgentNotes > 0 && <AlertTriangle size={13} />}
              {globalStats.urgentNotes}
            </span>
            <span className="cn-kpi-lbl">Urgentes</span>
          </div>
        </div>

        <div className="cn-progress-wrap">
          <div className="d-flex align-items-center justify-content-between mb-1">
            <span className="cn-progress-label">Progreso global de cierre</span>
            <span className="cn-progress-pct">
              {globalStats.progress}%
              <span className="cn-muted fw-normal ms-1">
                ({globalStats.clearedNotes}/{globalStats.totalNotes})
              </span>
            </span>
          </div>
          <div className="cn-progress-track">
            <div className="cn-progress-fill" style={{ width: `${globalStats.progress}%` }} />
          </div>
        </div>
      </section>

      {/* Buscador + chips de estado + orden */}
      <section className="cn-filter-shell">
        <div className="cn-search-row">
          <div className="cn-search-box flex-grow-1">
            <Search size={15} className="cn-search-icon" />
            <input
              type="text"
              className="cn-search-input"
              placeholder="Buscar cliente, código o fase..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="cn-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            className="form-select form-select-sm cn-select cn-sort-compact"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Ordenar clientes"
          >
            <option value="pending">Más pendientes</option>
            <option value="name">Nombre (A–Z)</option>
            <option value="progress">Mayor avance</option>
            <option value="recent">Más recientes</option>
          </select>
        </div>

        <div className="cn-chip-strip">
          <button
            type="button"
            className={`cn-chip ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <span>Todos</span>
            <span className="cn-chip-count">{safeEngagements.length}</span>
          </button>

          {statusOptions.map((st) => (
            <button
              key={st}
              type="button"
              className={`cn-chip ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter((prev) => (prev === st ? 'all' : st))}
            >
              <span>{st}</span>
              <span className="cn-chip-count">{statusCounts[st] || 0}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Grid de tarjetas de clientes */}
      {filteredEngagements.length === 0 ? (
        <div className="cn-empty-state cn-view-enter">
          <div className="cn-empty-icon">
            {hasFilters ? <Search size={22} /> : <Briefcase size={22} />}
          </div>
          <h6 className="fw-bold mb-1">
            {hasFilters ? 'No se encontraron clientes' : 'Todavía no tenés engagements'}
          </h6>
          <p className="cn-muted small mb-3" style={{ maxWidth: 360 }}>
            {hasFilters
              ? 'Probá con otro término de búsqueda o cambiá el estado seleccionado.'
              : 'Creá tu primer cliente para organizar sus coaching notes, checklists y reportes Excel.'}
          </p>
          {hasFilters ? (
            <button
              type="button"
              className="btn btn-sm btn-cn-ghost cn-pressable d-inline-flex align-items-center gap-1 px-3"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
            >
              <RotateCcw size={14} /> Restablecer filtros
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-sm btn-accent cn-pressable cn-btn-glow px-3"
              onClick={onNewEngagement}
            >
              + Crear primer engagement
            </button>
          )}
        </div>
      ) : (
        <div
          key={`${statusFilter}-${sortBy}`}
          className="cn-eng-grid"
        >
          {filteredEngagements.map((eng, idx) => {
            const st = statsByEng[eng.id] || {
              engNotes: [],
              total: 0,
              open: 0,
              cleared: 0,
              urgent: 0,
              overdue: 0,
              progress: 0
            };
            const statusSlug = (eng.status || 'Active').toLowerCase().replace(/\s+/g, '-');

            return (
              <article
                key={eng.id}
                className="cn-eng-card cn-stagger"
                style={{ '--i': Math.min(idx, 10) }}
                onClick={() => onViewNotes(eng.id)}
              >
                {/* Header del cliente */}
                <div className="cn-eng-card-head">
                  <div className="d-flex align-items-start gap-2 min-w-0 flex-grow-1">
                    <div className="cn-eng-avatar">
                      {getInitials(eng.name, eng.code)}
                    </div>
                    <div className="min-w-0 flex-grow-1">
                      <h6 className="cn-eng-name mb-0 text-truncate" title={eng.name}>
                        {eng.name}
                      </h6>
                      <div className="cn-eng-meta">
                        <span className="cn-meta-chip">{eng.code}</span>
                        {eng.fiscalYear && (
                          <span className="d-inline-flex align-items-center gap-1">
                            <Calendar size={11} /> FY {eng.fiscalYear}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className={`cn-eng-status cn-eng-status-${statusSlug}`}>
                    <span className="cn-eng-status-dot" />
                    {eng.status || 'Active'}
                  </span>
                </div>

                {/* Fase + alerta de vencidas */}
                <div className="d-flex flex-wrap align-items-center gap-2">
                  {eng.phase && <span className="cn-badge-type">{eng.phase}</span>}
                  {st.overdue > 0 && (
                    <span className="cn-due-badge overdue">
                      <span className="cn-dot-alert cn-pulse-dot" />
                      {st.overdue} vencida{st.overdue > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {eng.description && (
                  <p className="cn-note-desc mb-0">{eng.description}</p>
                )}

                {/* Progreso de cierre del cliente */}
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <span className="cn-progress-label">Avance</span>
                    <span className="cn-progress-pct">{st.progress}%</span>
                  </div>
                  <div className="cn-progress-track">
                    <div className="cn-progress-fill" style={{ width: `${st.progress}%` }} />
                  </div>
                </div>

                {/* Mini métricas */}
                <div className="cn-eng-metrics">
                  <div className="cn-eng-metric">
                    <Clock size={12} className="cn-muted" />
                    <span className="fw-semibold">{st.open}</span>
                    <span className="cn-muted">abiertas</span>
                  </div>
                  <div className="cn-eng-metric">
                    <CircleCheck size={12} className="cn-accent-color" />
                    <span className="fw-semibold">{st.cleared}</span>
                    <span className="cn-muted">cerradas</span>
                  </div>
                  <div className={`cn-eng-metric ${st.urgent > 0 ? 'urgent' : ''}`}>
                    <AlertTriangle size={12} />
                    <span className="fw-semibold">{st.urgent}</span>
                    <span>urgentes</span>
                  </div>
                </div>

                {/* Footer de acciones */}
                <div className="cn-eng-footer" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="cn-eng-open-btn cn-pressable"
                    onClick={() => onViewNotes(eng.id)}
                  >
                    <span>Ver notas</span>
                    <ArrowRight size={14} />
                  </button>

                  <div className="cn-note-actions">
                    <button
                      type="button"
                      className="cn-action-btn excel cn-pressable cn-tooltip"
                      data-tooltip="Descargar Excel"
                      aria-label={`Descargar Excel de ${eng.name}`}
                      onClick={() => onExportEngagementXLSX(eng, st.engNotes)}
                    >
                      <Download size={14} />
                    </button>
                    <button
                      type="button"
                      className="cn-action-btn cn-pressable cn-tooltip"
                      data-tooltip="Editar"
                      aria-label={`Editar ${eng.name}`}
                      onClick={() => onEditEngagement(eng)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="cn-action-btn danger cn-pressable cn-tooltip cn-tooltip-end"
                      data-tooltip="Eliminar"
                      aria-label={`Eliminar ${eng.name}`}
                      onClick={() => onDeleteEngagement(eng)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}