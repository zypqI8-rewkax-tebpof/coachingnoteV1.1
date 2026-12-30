import { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Briefcase,
  Plus,
  Download,
  Upload,
  FileSpreadsheet,
  Sun,
  Moon,
  Bell,
  Trash2,
  X,
  ChevronDown,
  ArrowRight,
  Database
} from 'lucide-react';
import BrandLogo from './BrandLogo';

const MAX_SIDEBAR_CLIENTS = 5;

export default function Sidebar({
  isOpenMobile,
  onCloseMobile,
  activeView,
  onChangeView,
  engagements,
  notes,
  selectedEngagementId,
  onSelectEngagement,
  onOpenNewEngagement,
  onExportJSON,
  onTriggerImport,
  onExportAllXLSX,
  theme,
  onSetTheme,
  onOpenNotifications,
  notifEnabled,
  notifCount,
  onResetAll
}) {
  const [syncOpen, setSyncOpen] = useState(
    () => localStorage.getItem('cn-sync-menu-open') === '1'
  );

  const toggleSyncMenu = () => {
    setSyncOpen((prev) => {
      const next = !prev;
      localStorage.setItem('cn-sync-menu-open', next ? '1' : '0');
      return next;
    });
  };

  const openCountTotal = notes.filter((n) => n.status !== 'Cleared').length;

  // Prioriza activos y mantiene visible el seleccionado si excede el tope
  const visibleClients = useMemo(() => {
    const rank = { Active: 0, 'On Hold': 1, Closed: 2 };
    const sorted = [...engagements].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
    const slice = sorted.slice(0, MAX_SIDEBAR_CLIENTS);

    if (
      selectedEngagementId !== 'all' &&
      !slice.some((e) => e.id === selectedEngagementId)
    ) {
      const current = sorted.find((e) => e.id === selectedEngagementId);
      if (current) slice[slice.length - 1] = current;
    }
    return slice;
  }, [engagements, selectedEngagementId]);

  const hiddenCount = Math.max(0, engagements.length - visibleClients.length);

  const handleNav = (view, engId = null) => {
    onChangeView(view);
    if (engId !== null) onSelectEngagement(engId);
    onCloseMobile();
  };

  const handleAction = (fn) => {
    fn();
    onCloseMobile();
  };

  return (
    <>
      {isOpenMobile && <div className="cn-sidebar-overlay d-lg-none" onClick={onCloseMobile} />}

      <aside className={`cn-sidebar ${isOpenMobile ? 'open' : ''}`}>
        {/* Brand */}
        <div className="cn-sidebar-header d-flex align-items-center justify-content-between mb-3 px-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <BrandLogo variant="badge" height={34} />
            <div className="min-w-0">
              <div className="cn-brand-title lh-sm text-truncate">CoachingNote</div>
              <div
                className="text-truncate"
                style={{ fontSize: '0.69rem', color: 'var(--cn-sidebar-muted)' }}
              >
                Audit Workspace · Local DB
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-cn-icon d-lg-none flex-shrink-0"
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        {/* Zona desplazable central */}
        <div className="cn-sidebar-scroll">
          {/* Workspace */}
          <div className="cn-sidebar-label mb-1">Workspace</div>
          <div className="cn-sidebar-group d-flex flex-column gap-1">
            <button
              type="button"
              className={`cn-nav-btn ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleNav('dashboard')}
            >
              <span className="d-flex align-items-center gap-2">
                <LayoutDashboard size={15} /> Dashboard
              </span>
            </button>

            <button
              type="button"
              className={`cn-nav-btn ${activeView === 'notes' && selectedEngagementId === 'all' ? 'active' : ''}`}
              onClick={() => handleNav('notes', 'all')}
            >
              <span className="d-flex align-items-center gap-2">
                <ClipboardList size={15} /> Todas las Notas
              </span>
              <span className="cn-nav-badge">{openCountTotal}</span>
            </button>

            <button
              type="button"
              className={`cn-nav-btn ${activeView === 'engagements' ? 'active' : ''}`}
              onClick={() => handleNav('engagements')}
            >
              <span className="d-flex align-items-center gap-2">
                <Briefcase size={15} /> Engagements
              </span>
              <span className="cn-nav-badge">{engagements.length}</span>
            </button>
          </div>

          <hr className="cn-sidebar-divider" />

          {/* Clientes con tope + enlace Ver todos */}
          <div className="cn-sidebar-group d-flex align-items-center justify-content-between mb-1">
            <span className="cn-sidebar-label">Clientes</span>
            <button
              type="button"
              className="btn-cn-icon cn-tooltip cn-tooltip-end"
              style={{ width: 24, height: 24, color: 'var(--cn-accent-text)' }}
              data-tooltip="Nuevo engagement"
              aria-label="Nuevo engagement"
              onClick={() => handleAction(onOpenNewEngagement)}
            >
              <Plus size={15} />
            </button>
          </div>

          <div className="cn-sidebar-clients d-flex flex-column gap-1">
            {visibleClients.map((eng) => {
              const count = notes.filter((n) => n.engagementId === eng.id && n.status !== 'Cleared').length;
              const isActive = activeView === 'notes' && selectedEngagementId === eng.id;

              return (
                <button
                  key={eng.id}
                  type="button"
                  className={`cn-nav-btn ${isActive ? 'active' : ''}`}
                  onClick={() => handleNav('notes', eng.id)}
                  title={`${eng.code} — ${eng.name}`}
                >
                  <div className="min-w-0">
                    <div className="text-truncate" style={{ fontSize: '0.81rem' }}>
                      {eng.name}
                    </div>
                    <div style={{ fontSize: '0.67rem', color: 'var(--cn-sidebar-muted)' }}>
                      {eng.code} · {eng.fiscalYear}
                    </div>
                  </div>
                  {count > 0 && <span className="cn-nav-badge accent flex-shrink-0">{count}</span>}
                </button>
              );
            })}

            {engagements.length === 0 && (
              <div className="px-2 py-2 small" style={{ color: 'var(--cn-sidebar-muted)', fontSize: '0.78rem' }}>
                Sin engagements aún.
              </div>
            )}

            {engagements.length > 0 && (
              <button
                type="button"
                className="cn-nav-btn-all"
                onClick={() => handleNav('engagements')}
              >
                <span>
                  {hiddenCount > 0
                    ? `Ver todos (+${hiddenCount} más)`
                    : 'Ver todos los clientes'}
                </span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <hr className="cn-sidebar-divider" />

          {/* Dropdown desplegable: Datos & Sync */}
          <div className="cn-sidebar-sync">
            <button
              type="button"
              className={`cn-dropdown-toggle ${syncOpen ? 'open' : ''}`}
              onClick={toggleSyncMenu}
              aria-expanded={syncOpen}
            >
              <span className="d-flex align-items-center gap-2">
                <Database size={14} className="cn-muted" />
                <span>Datos &amp; Sync</span>
              </span>

              <span className="d-flex align-items-center gap-2">
                {!syncOpen && notifCount > 0 && (
                  <span className="cn-nav-badge danger">{notifCount}</span>
                )}
                {!syncOpen && notifCount === 0 && notifEnabled && (
                  <span className="cn-dot-ok" title="Notificaciones activas" />
                )}
                <ChevronDown
                  size={14}
                  className={`cn-dropdown-chevron ${syncOpen ? 'open' : ''}`}
                />
              </span>
            </button>

            <div className={`cn-dropdown-panel ${syncOpen ? 'open' : ''}`}>
              <div className="cn-dropdown-inner">
                <div className="cn-dropdown-list">
                  <button
                    type="button"
                    className="cn-nav-btn sub"
                    onClick={() => handleAction(onExportAllXLSX)}
                  >
                    <span className="d-flex align-items-center gap-2">
                      <FileSpreadsheet size={14} className="cn-accent-color" /> Excel Consolidado
                    </span>
                  </button>

                  <button
                    type="button"
                    className="cn-nav-btn sub"
                    onClick={() => handleAction(onExportJSON)}
                  >
                    <span className="d-flex align-items-center gap-2">
                      <Download size={14} style={{ color: '#60a5fa' }} /> Backup (.json)
                    </span>
                  </button>

                  <button
                    type="button"
                    className="cn-nav-btn sub"
                    onClick={() => handleAction(onTriggerImport)}
                  >
                    <span className="d-flex align-items-center gap-2">
                      <Upload size={14} className="cn-muted" /> Restaurar (.json)
                    </span>
                  </button>

                  <button
                    type="button"
                    className="cn-nav-btn sub"
                    onClick={() => handleAction(onOpenNotifications)}
                  >
                    <span className="d-flex align-items-center gap-2">
                      <Bell
                        size={14}
                        style={{ color: notifEnabled ? 'var(--cn-accent-text)' : 'var(--cn-sidebar-muted)' }}
                      />
                      Notificaciones
                    </span>
                    {notifCount > 0 ? (
                      <span className="cn-nav-badge danger">{notifCount}</span>
                    ) : notifEnabled ? (
                      <span className="cn-dot-ok" />
                    ) : null}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <hr className="cn-sidebar-divider" />

        {/* Footer fijo abajo: Segmented theme toggle + limpiar base */}
        <div className="cn-sidebar-footer d-flex align-items-center gap-2">
          <div className="cn-theme-switch" role="group" aria-label="Tema de color">
            <button
              type="button"
              className={`cn-theme-opt ${theme === 'light' ? 'active' : ''}`}
              onClick={() => onSetTheme('light')}
            >
              <Sun size={13} /> Claro
            </button>
            <button
              type="button"
              className={`cn-theme-opt ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => onSetTheme('dark')}
            >
              <Moon size={13} /> Oscuro
            </button>
          </div>

          <button
            type="button"
            className="btn-cn-icon bordered danger flex-shrink-0 cn-tooltip cn-tooltip-end"
            data-tooltip="Vaciar base local"
            aria-label="Vaciar base local"
            onClick={onResetAll}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </aside>
    </>
  );
}