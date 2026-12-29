import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  Search,
  List,
  LayoutGrid,
  Copy,
  Pencil,
  Trash2,
  Calendar,
  MessageSquare,
  SquareCheck,
  CircleCheck,
  Info,
  X,
  Menu,
  ArrowRight,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Bell,
  SlidersHorizontal,
  ChevronDown,
  AlertTriangle,
  Clock,
  RotateCcw,
  Layers,
  Briefcase
} from 'lucide-react';
import { db, NOTE_TYPES, NOTE_CATEGORIES, NOTE_STATUSES, PRIORITIES } from './db/database';
import {
  exportBackupJSON,
  importBackupJSON,
  exportEngagementXLSX,
  exportAllXLSX,
  formatNoteForClipboard,
  formatShortDate
} from './utils/exportHelpers';
import {
  isNotificationSupported,
  getNotificationPermission,
  loadNotifPrefs,
  saveNotifPrefs,
  requestNotificationPermission,
  sendBrowserNotification,
  getPendingDueAlerts,
  runDueNotificationsCheck,
  getDueDiffDays
} from './utils/notifications';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import EngagementsView from './components/EngagementsView';
import NoteModal from './components/NoteModal';
import NoteDetailModal from './components/NoteDetailModal';
import EngagementModal from './components/EngagementModal';
import ConfirmModal from './components/ConfirmModal';
import ImportModal from './components/ImportModal';
import NotificationsModal from './components/NotificationsModal';
import ToastContainer from './components/ToastContainer';
import BrandLogo from './components/BrandLogo';
import './styles/pro-ui.css';

function makeId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getDueInfo(dueDate, status) {
  if (!dueDate || status === 'Cleared') return null;
  const diffDays = getDueDiffDays(dueDate);
  if (diffDays === null) return null;
  if (diffDays < 0) return { kind: 'overdue', text: `Vencida ${Math.abs(diffDays)}d` };
  if (diffDays === 0) return { kind: 'soon', text: 'Vence hoy' };
  if (diffDays <= 3) return { kind: 'soon', text: `En ${diffDays}d` };
  return null;
}

function getInitials(name = '', fallback = 'CN') {
  const clean = name.replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, ' ').trim();
  if (!clean) return fallback.slice(0, 2).toUpperCase();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

const PRIORITY_RANK = { Alta: 0, Media: 1, Baja: 2 };

export default function App() {
  const engagements = useLiveQuery(() => db.engagements.toArray(), []);
  const notes = useLiveQuery(() => db.notes.toArray(), []);

  // UI & Navegación
  const [activeView, setActiveView] = useState('dashboard');
  const [selectedEngagementId, setSelectedEngagementId] = useState('all');
  const [notesLayout, setNotesLayout] = useState('list');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Panel de filtros avanzados: abierto en desktop, compacto/desplegable en móvil
  const [filtersOpen, setFiltersOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 992 : false)
  );

  // Tema persistido
  const [theme, setTheme] = useState(() => localStorage.getItem('cn-theme') || 'dark');
  const [showSyncBanner, setShowSyncBanner] = useState(
    () => localStorage.getItem('cn-hide-sync-banner') !== '1'
  );

  // Notificaciones del navegador
  const [notifPrefs, setNotifPrefs] = useState(() => loadNotifPrefs());
  const [notifPermission, setNotifPermission] = useState(() => getNotificationPermission());
  const [notifModalOpen, setNotifModalOpen] = useState(false);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [sortBy, setSortBy] = useState('updated');

  // Modales
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [detailNoteId, setDetailNoteId] = useState(null);
  const [engModalOpen, setEngModalOpen] = useState(false);
  const [editingEngagement, setEditingEngagement] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [importData, setImportData] = useState(null);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const fileInputRef = useRef(null);

  useEffect(() => {
    document.body.classList.toggle('theme-light', theme === 'light');
    localStorage.setItem('cn-theme', theme);
  }, [theme]);

  const showToast = (type, title, message) => {
    const id = makeId();
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const safeEngagements = useMemo(() => engagements || [], [engagements]);
  const safeNotes = useMemo(() => notes || [], [notes]);

  const engagementsMap = useMemo(() => {
    const map = {};
    for (const eng of safeEngagements) map[eng.id] = eng;
    return map;
  }, [safeEngagements]);

  const pendingAlerts = useMemo(
    () => getPendingDueAlerts(safeNotes, notifPrefs),
    [safeNotes, notifPrefs]
  );

  // Chequeo automático de notificaciones al cargar y cada 15 min
  useEffect(() => {
    if (!notes || !notifPrefs.enabled || notifPermission !== 'granted') return;

    const triggerCheck = () => {
      runDueNotificationsCheck(safeNotes, engagementsMap, notifPrefs, {
        onOpenNote: (n) => setDetailNoteId(n.id)
      });
    };

    const timer = setTimeout(triggerCheck, 1500);
    const interval = setInterval(triggerCheck, 15 * 60 * 1000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [notes, safeNotes, engagementsMap, notifPrefs, notifPermission]);

  const detailNote = useMemo(
    () => safeNotes.find((n) => n.id === detailNoteId) || null,
    [safeNotes, detailNoteId]
  );

  // Notas del alcance actual (un cliente o todos) para KPIs y chips
  const scopedNotes = useMemo(() => {
    if (selectedEngagementId === 'all') return safeNotes;
    return safeNotes.filter((n) => n.engagementId === selectedEngagementId);
  }, [safeNotes, selectedEngagementId]);

  const scopeStats = useMemo(() => {
    const total = scopedNotes.length;
    const byStatus = {};
    for (const s of NOTE_STATUSES) byStatus[s] = 0;

    let cleared = 0;
    let urgent = 0;
    let overdue = 0;

    for (const n of scopedNotes) {
      byStatus[n.status] = (byStatus[n.status] || 0) + 1;
      if (n.status === 'Cleared') {
        cleared += 1;
      } else {
        const due = getDueInfo(n.dueDate, n.status);
        if (due?.kind === 'overdue') overdue += 1;
        if (due !== null || n.priority === 'Alta') urgent += 1;
      }
    }

    const open = total - cleared;
    const progress = total > 0 ? Math.round((cleared / total) * 100) : 0;

    return { total, open, cleared, urgent, overdue, progress, byStatus };
  }, [scopedNotes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = scopedNotes.filter((n) => {
      if (filterType !== 'all' && n.type !== filterType) return false;
      if (filterCategory !== 'all' && n.category !== filterCategory) return false;
      if (filterPriority !== 'all' && n.priority !== filterPriority) return false;
      if (filterStatus !== 'all' && n.status !== filterStatus) return false;

      if (onlyUrgent) {
        const isOverdueOrSoon = getDueInfo(n.dueDate, n.status) !== null;
        const isHighOpen = n.priority === 'Alta' && n.status !== 'Cleared';
        if (!isOverdueOrSoon && !isHighOpen) return false;
      }

      if (q) {
        const eng = engagementsMap[n.engagementId];
        const haystack = [
          n.title,
          n.wpRef,
          n.description,
          n.category,
          n.type,
          eng?.name,
          eng?.code,
          ...(n.updates || []).map((u) => u.text)
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'due') {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      }
      if (sortBy === 'priority') {
        return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
      }
      if (sortBy === 'wp') {
        return (a.wpRef || 'ZZZ').localeCompare(b.wpRef || 'ZZZ');
      }
      return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
    });
  }, [
    scopedNotes,
    engagementsMap,
    filterType,
    filterCategory,
    filterPriority,
    filterStatus,
    onlyUrgent,
    searchQuery,
    sortBy
  ]);

  const advancedFilterCount =
    (filterType !== 'all' ? 1 : 0) +
    (filterCategory !== 'all' ? 1 : 0) +
    (filterPriority !== 'all' ? 1 : 0) +
    (sortBy !== 'updated' ? 1 : 0);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    filterType !== 'all' ||
    filterCategory !== 'all' ||
    filterPriority !== 'all' ||
    filterStatus !== 'all' ||
    onlyUrgent;

  const clearFilters = () => {
    setSearchQuery('');
    setFilterType('all');
    setFilterCategory('all');
    setFilterPriority('all');
    setFilterStatus('all');
    setOnlyUrgent(false);
    setSortBy('updated');
  };

  // --- Notificaciones ---
  const handleRequestNotifPermission = async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      const next = { ...notifPrefs, enabled: true };
      setNotifPrefs(next);
      saveNotifPrefs(next);
      showToast('success', 'Notificaciones activadas', 'Te avisaremos cuando venzan tus notas.');
      sendBrowserNotification(
        'CoachingNote · Avisos activos',
        'Perfecto: las alertas de vencimientos ya están funcionando.',
        { tag: 'cn-welcome' }
      );
    } else if (result === 'denied') {
      showToast('danger', 'Permiso bloqueado', 'Habilitalo desde los ajustes del navegador.');
    }
  };

  const handleUpdateNotifPrefs = (nextPrefs) => {
    setNotifPrefs(nextPrefs);
    saveNotifPrefs(nextPrefs);
  };

  const handleSendTestNotif = () => {
    const sent = sendBrowserNotification(
      'CoachingNote · Prueba de notificación',
      'Si ves este aviso, Windows/tu navegador está recibiendo las alertas correctamente.',
      { tag: 'cn-test' }
    );
    if (sent) {
      showToast('info', 'Prueba enviada', 'Revisá la esquina de tu pantalla.');
    } else {
      showToast('warning', 'No se pudo enviar', 'Verificá permisos y modo No molestar en Windows.');
    }
  };

  const handleRunNotifCheckNow = () => {
    const count = runDueNotificationsCheck(safeNotes, engagementsMap, notifPrefs, {
      force: true,
      onOpenNote: (n) => setDetailNoteId(n.id)
    });
    if (count > 0) {
      showToast('success', 'Alerta enviada', `Se notificaron ${count} recordatorio(s).`);
    } else {
      showToast('info', 'Sin vencimientos', 'No hay notas pendientes que coincidan con tus reglas.');
    }
  };

  // --- CRUD Engagements ---
  const handleSaveEngagement = async (payload, editingId) => {
    try {
      if (editingId) {
        await db.engagements.update(editingId, payload);
        showToast('success', 'Engagement actualizado', `${payload.code} — ${payload.name}`);
      } else {
        await db.engagements.add({ ...payload, createdAt: new Date().toISOString() });
        showToast('success', 'Engagement creado', `${payload.code} — ${payload.name}`);
      }
      setEngModalOpen(false);
      setEditingEngagement(null);
    } catch (err) {
      showToast('danger', 'Error al guardar', err.message || 'No se pudo guardar el engagement.');
    }
  };

  const handleRequestDeleteEngagement = (eng) => {
    const associated = safeNotes.filter((n) => n.engagementId === eng.id).length;
    setConfirmState({
      title: 'Eliminar Engagement',
      message: `¿Seguro que querés eliminar "${eng.code} — ${eng.name}"?`,
      detail:
        associated > 0
          ? `Se eliminarán también las ${associated} nota(s) vinculadas a este engagement.`
          : 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar definitivamente',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await db.transaction('rw', db.engagements, db.notes, async () => {
            await db.notes.where('engagementId').equals(eng.id).delete();
            await db.engagements.delete(eng.id);
          });
          if (selectedEngagementId === eng.id) setSelectedEngagementId('all');
          setConfirmState(null);
          showToast('success', 'Engagement eliminado', `Se borró ${eng.code}.`);
        } catch (err) {
          setConfirmState(null);
          showToast('danger', 'Error al eliminar', err.message);
        }
      }
    });
  };

  // --- CRUD Notas ---
  const handleSaveNote = async (payload, editingId) => {
    try {
      if (editingId) {
        await db.notes.update(editingId, payload);
        showToast('success', 'Nota actualizada', payload.title);
      } else {
        const newId = await db.notes.add(payload);
        showToast('success', 'Nota creada', `${payload.wpRef ? `[${payload.wpRef}] ` : ''}${payload.title}`);
        setDetailNoteId(newId);
      }
      setNoteModalOpen(false);
      setEditingNote(null);
    } catch (err) {
      showToast('danger', 'Error al guardar nota', err.message);
    }
  };

  const handleRequestDeleteNote = (note) => {
    setConfirmState({
      title: 'Eliminar Nota',
      message: `¿Querés eliminar "${note.title}"?`,
      detail: 'Se perderán también sus subtareas y su bitácora de avances.',
      confirmLabel: 'Eliminar nota',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await db.notes.delete(note.id);
          if (detailNoteId === note.id) setDetailNoteId(null);
          setConfirmState(null);
          showToast('warning', 'Nota eliminada', note.title);
        } catch (err) {
          setConfirmState(null);
          showToast('danger', 'Error al eliminar', err.message);
        }
      }
    });
  };

  const handleChangeStatus = async (note, newStatus) => {
    try {
      await db.notes.update(note.id, { status: newStatus, updatedAt: new Date().toISOString() });
      showToast('info', 'Estado actualizado', `Ahora está en "${newStatus}".`);
    } catch (err) {
      showToast('danger', 'Error al actualizar estado', err.message);
    }
  };

  const handleToggleSubtask = async (note, subtaskId) => {
    const subtasks = (note.subtasks || []).map((s) =>
      s.id === subtaskId ? { ...s, done: !s.done } : s
    );
    await db.notes.update(note.id, { subtasks, updatedAt: new Date().toISOString() });
  };

  const handleAddSubtask = async (note, text) => {
    const subtasks = [...(note.subtasks || []), { id: makeId(), text, done: false }];
    await db.notes.update(note.id, { subtasks, updatedAt: new Date().toISOString() });
    showToast('success', 'Subtarea agregada', text);
  };

  const handleDeleteSubtask = async (note, subtaskId) => {
    const subtasks = (note.subtasks || []).filter((s) => s.id !== subtaskId);
    await db.notes.update(note.id, { subtasks, updatedAt: new Date().toISOString() });
  };

  const handleAddUpdate = async (note, text) => {
    const updates = [...(note.updates || []), { id: makeId(), date: new Date().toISOString(), text }];
    await db.notes.update(note.id, { updates, updatedAt: new Date().toISOString() });
    showToast('success', 'Avance registrado', 'Se guardó en la bitácora.');
  };

  const handleDeleteUpdate = async (note, updateId) => {
    const updates = (note.updates || []).filter((u) => u.id !== updateId);
    await db.notes.update(note.id, { updates, updatedAt: new Date().toISOString() });
    showToast('info', 'Registro eliminado', 'Se quitó la entrada de la bitácora.');
  };

  const handleCopyNote = async (note) => {
    const eng = engagementsMap[note.engagementId];
    const formatted = formatNoteForClipboard(note, eng);
    try {
      await navigator.clipboard.writeText(formatted);
      showToast('success', 'Copiado', 'Listo para pegar en Omnia, Teams o correo.');
    } catch {
      showToast('danger', 'No se pudo copiar', 'Verificá permisos del portapapeles.');
    }
  };

  // --- Exportaciones XLSX con modal de confirmación ---
  const handleRequestExportAllXLSX = () => {
    if (!safeEngagements.length && !safeNotes.length) {
      showToast('warning', 'Sin datos', 'Agregá al menos un engagement o nota antes de exportar.');
      return;
    }
    setConfirmState({
      title: 'Descargar Excel Consolidado',
      message: '¿Querés generar el archivo consolidado (.xlsx) de todos tus engagements?',
      detail: `Se incluirán ${safeEngagements.length} engagement(s) y ${safeNotes.length} nota(s) con las hojas: Resumen Ejecutivo, Todas las Notas, Checklist y Bitácora de Avances.`,
      confirmLabel: 'Descargar Excel',
      variant: 'accent',
      icon: 'download',
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await exportAllXLSX(safeEngagements, safeNotes);
          showToast('success', 'Excel consolidado listo', `Se exportaron ${safeNotes.length} nota(s) en formato .xlsx.`);
        } catch (err) {
          showToast('danger', 'Error al generar XLSX', err.message);
        }
      }
    });
  };

  const handleRequestExportEngagementXLSX = (eng, engNotes) => {
    const cleared = engNotes.filter((n) => n.status === 'Cleared').length;
    const pending = engNotes.length - cleared;

    setConfirmState({
      title: `Descargar Excel · ${eng.code}`,
      message: `¿Confirmás descargar el reporte Excel (.xlsx) exclusivo para "${eng.name}"?`,
      detail: `Incluye ${engNotes.length} nota(s) (${pending} pendiente(s), ${cleared} cerrada(s)) organizadas en las hojas: Notas y Seguimiento, Checklist y Bitácora de Avances.`,
      confirmLabel: 'Descargar Excel',
      variant: 'accent',
      icon: 'download',
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await exportEngagementXLSX(eng, engNotes);
          showToast(
            'success',
            `Excel de ${eng.code} listo`,
            `Se descargaron ${engNotes.length} nota(s) con checklist y bitácora.`
          );
        } catch (err) {
          showToast('danger', 'Error al generar XLSX', err.message);
        }
      }
    });
  };

  const handleExportJSON = async () => {
    try {
      await exportBackupJSON();
      showToast('success', 'Backup exportado', 'Archivo .json descargado.');
    } catch (err) {
      showToast('danger', 'Error al exportar', err.message);
    }
  };

  const handleTriggerImport = () => fileInputRef.current?.click();

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.data || !Array.isArray(parsed.data.engagements) || !Array.isArray(parsed.data.notes)) {
        throw new Error('Estructura JSON inválida.');
      }

      setImportData({
        file,
        fileName: file.name,
        exportedAt: parsed.exportedAt || null,
        engagementsCount: parsed.data.engagements.length,
        notesCount: parsed.data.notes.length
      });
    } catch (err) {
      showToast('danger', 'Archivo inválido', err.message || 'No es un backup válido de CoachingNote.');
    }
  };

  const handleConfirmImport = async (mode) => {
    if (!importData?.file) return;
    try {
      await importBackupJSON(importData.file, mode);
      setImportData(null);
      setSelectedEngagementId('all');
      showToast(
        'success',
        'Respaldo importado',
        mode === 'replace' ? 'Base local restaurada.' : 'Datos fusionados correctamente.'
      );
    } catch (err) {
      setImportData(null);
      showToast('danger', 'Error al importar', err.message);
    }
  };

  const handleRequestResetAll = () => {
    setConfirmState({
      title: 'Vaciar Base Local',
      message: '¿Seguro que querés borrar todos los Engagements y Notas de este navegador?',
      detail: 'Exportá un Backup (.json) antes si querés conservar un respaldo.',
      confirmLabel: 'Vaciar todo',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await db.transaction('rw', db.engagements, db.notes, async () => {
            await db.notes.clear();
            await db.engagements.clear();
          });
          setSelectedEngagementId('all');
          setDetailNoteId(null);
          setConfirmState(null);
          showToast('warning', 'Base vaciada', 'Registros locales eliminados.');
        } catch (err) {
          setConfirmState(null);
          showToast('danger', 'Error al vaciar', err.message);
        }
      }
    });
  };

  const dismissSyncBanner = () => {
    setShowSyncBanner(false);
    localStorage.setItem('cn-hide-sync-banner', '1');
  };

  const currentEngObj =
    selectedEngagementId !== 'all' ? engagementsMap[selectedEngagementId] : null;
  const currentEngStatusSlug = (currentEngObj?.status || 'Active').toLowerCase().replace(/\s+/g, '-');
  const isLoading = engagements === undefined || notes === undefined;
  const isNotifActive = notifPrefs.enabled && notifPermission === 'granted';

  // Keys para animaciones limpias sin parpadeos al escribir en el buscador
  const viewKey = `${activeView}-${activeView === 'notes' ? selectedEngagementId : 'root'}`;
  const listKey = `${notesLayout}-${selectedEngagementId}-${filterStatus}-${filterType}-${filterCategory}-${filterPriority}-${onlyUrgent}-${sortBy}`;

  return (
    <div className="cn-app-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="d-none"
        onChange={handleFileSelected}
      />

      {/* Header móvil con efecto glassmorphism */}
      <div className="cn-mobile-bar cn-glass-bar">
        <button
          type="button"
          className="btn-cn-icon"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Abrir menú"
        >
          <Menu size={20} />
        </button>

        <div className="d-flex align-items-center gap-2 min-w-0">
          <BrandLogo variant="badge" height={28} />
          <span className="cn-brand-title lh-sm text-truncate">CoachingNote</span>
        </div>

        <div className="d-flex align-items-center gap-1">
          <button
            type="button"
            className="btn-cn-icon position-relative"
            onClick={() => setNotifModalOpen(true)}
            aria-label="Notificaciones"
          >
            <Bell size={18} className={isNotifActive ? 'cn-accent-color' : ''} />
            {pendingAlerts.length > 0 && (
              <span className="cn-dot-alert cn-pulse-dot position-absolute" style={{ top: 5, right: 5 }} />
            )}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-accent cn-pressable py-1 px-2"
            onClick={() => {
              setEditingNote(null);
              setNoteModalOpen(true);
            }}
            aria-label="Nueva nota"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* Sidebar */}
      <Sidebar
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        activeView={activeView}
        onChangeView={setActiveView}
        engagements={safeEngagements}
        notes={safeNotes}
        selectedEngagementId={selectedEngagementId}
        onSelectEngagement={(id) => {
          setSelectedEngagementId(id);
          setActiveView('notes');
        }}
        onOpenNewEngagement={() => {
          setEditingEngagement(null);
          setEngModalOpen(true);
        }}
        onExportJSON={handleExportJSON}
        onTriggerImport={handleTriggerImport}
        onExportAllXLSX={handleRequestExportAllXLSX}
        theme={theme}
        onSetTheme={setTheme}
        onOpenNotifications={() => setNotifModalOpen(true)}
        notifEnabled={isNotifActive}
        notifCount={pendingAlerts.length}
        onResetAll={handleRequestResetAll}
      />

      {/* Contenido principal */}
      <main className="cn-main">
        {showSyncBanner && (
          <div className="cn-alert cn-alert-info cn-view-enter mb-3 align-items-center justify-content-between">
            <div className="d-flex align-items-start gap-2">
              <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: '0.8rem' }}>
                <strong>Base 100% local:</strong> para llevar tus avances entre tu PC personal y la de Deloitte, abrí <strong>Datos &amp; Sync</strong> en el menú lateral y usá <strong>Backup / Restaurar (.json)</strong>.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm p-0 border-0 cn-muted flex-shrink-0"
              onClick={dismissSyncBanner}
              aria-label="Ocultar aviso"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="d-flex align-items-center justify-content-center py-5 gap-2 cn-muted cn-view-enter">
            <div className="spinner-border spinner-border-sm" role="status" />
            <span>Cargando base local...</span>
          </div>
        ) : activeView === 'dashboard' ? (
          <div key={viewKey} className="cn-view-enter">
            <DashboardView
              engagements={safeEngagements}
              notes={safeNotes}
              engagementsMap={engagementsMap}
              onOpenNote={(n) => setDetailNoteId(n.id)}
              onSelectEngagement={(engId) => {
                setSelectedEngagementId(engId);
                setActiveView('notes');
              }}
              onNewNote={() => {
                setEditingNote(null);
                setNoteModalOpen(true);
              }}
              onNewEngagement={() => {
                setEditingEngagement(null);
                setEngModalOpen(true);
              }}
              onGoToNotes={() => {
                setSelectedEngagementId('all');
                setActiveView('notes');
              }}
              onExportAllXLSX={handleRequestExportAllXLSX}
              onOpenNotifications={() => setNotifModalOpen(true)}
              notifEnabled={isNotifActive}
              notifCount={pendingAlerts.length}
            />
          </div>
        ) : activeView === 'engagements' ? (
          <div key={viewKey} className="cn-view-enter">
            <EngagementsView
              engagements={safeEngagements}
              notes={safeNotes}
              onNewEngagement={() => {
                setEditingEngagement(null);
                setEngModalOpen(true);
              }}
              onEditEngagement={(eng) => {
                setEditingEngagement(eng);
                setEngModalOpen(true);
              }}
              onDeleteEngagement={handleRequestDeleteEngagement}
              onViewNotes={(engId) => {
                setSelectedEngagementId(engId);
                setActiveView('notes');
              }}
              onExportEngagementXLSX={handleRequestExportEngagementXLSX}
            />
          </div>
        ) : (
          <div key={viewKey} className="d-flex flex-column gap-3 cn-view-enter">
            {/* Hero Card de Cliente / Todas las Notas */}
            <section className="cn-hero-card">
              <div className="cn-hero-top">
                <div className="d-flex align-items-start gap-3 min-w-0 flex-grow-1">
                  <div className={`cn-hero-avatar ${currentEngObj ? '' : 'all'}`}>
                    {currentEngObj ? (
                      getInitials(currentEngObj.name, currentEngObj.code)
                    ) : (
                      <Layers size={20} />
                    )}
                  </div>

                  <div className="min-w-0 flex-grow-1">
                    {currentEngObj && (
                      <button
                        type="button"
                        className="cn-breadcrumb-btn mb-1"
                        onClick={() => setActiveView('engagements')}
                      >
                        <ArrowLeft size={12} /> Clientes
                      </button>
                    )}

                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <h4 className="cn-hero-title mb-0 text-truncate">
                        {currentEngObj ? currentEngObj.name : 'Todas las Notas'}
                      </h4>
                      {currentEngObj?.status && (
                        <span className={`cn-eng-status cn-eng-status-${currentEngStatusSlug}`}>
                          <span className="cn-eng-status-dot" />
                          {currentEngObj.status}
                        </span>
                      )}
                    </div>

                    <p className="cn-hero-subtitle mb-0 mt-1">
                      {currentEngObj ? (
                        <>
                          <span className="cn-meta-chip">{currentEngObj.code}</span>
                          {currentEngObj.phase && <span>{currentEngObj.phase}</span>}
                          {currentEngObj.fiscalYear && <span>· FY {currentEngObj.fiscalYear}</span>}
                        </>
                      ) : (
                        <>
                          <span className="cn-meta-chip">
                            {safeEngagements.length} cliente(s)
                          </span>
                          <span>
                            Mostrando {filteredNotes.length} de {scopeStats.total} nota(s)
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Toolbar de acciones */}
                <div className="cn-hero-actions">
                  {currentEngObj ? (
                    <button
                      type="button"
                      className="btn-cn-icon bordered excel cn-pressable cn-tooltip cn-tooltip-end"
                      data-tooltip="Descargar Excel (.xlsx)"
                      aria-label={`Descargar Excel (.xlsx) de ${currentEngObj.name}`}
                      onClick={() => handleRequestExportEngagementXLSX(currentEngObj, scopedNotes)}
                    >
                      <Download size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-cn-ghost cn-pressable d-inline-flex align-items-center gap-1"
                      onClick={handleRequestExportAllXLSX}
                      title="Exportar Excel consolidado"
                    >
                      <FileSpreadsheet size={14} className="cn-accent-color" />
                      <span>Excel</span>
                    </button>
                  )}

                  {currentEngObj && (
                    <button
                      type="button"
                      className="btn-cn-icon bordered cn-pressable cn-tooltip"
                      data-tooltip="Editar cliente"
                      aria-label="Editar cliente"
                      onClick={() => {
                        setEditingEngagement(currentEngObj);
                        setEngModalOpen(true);
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                  )}

                  <div className="cn-segmented" role="group" aria-label="Cambiar vista">
                    <button
                      type="button"
                      className={`cn-segmented-btn ${notesLayout === 'list' ? 'active' : ''}`}
                      onClick={() => setNotesLayout('list')}
                      title="Vista lista"
                      aria-label="Vista lista"
                    >
                      <List size={15} />
                    </button>
                    <button
                      type="button"
                      className={`cn-segmented-btn ${notesLayout === 'board' ? 'active' : ''}`}
                      onClick={() => setNotesLayout('board')}
                      title="Tablero Kanban"
                      aria-label="Tablero Kanban"
                    >
                      <LayoutGrid size={15} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-accent cn-pressable cn-btn-glow d-inline-flex align-items-center justify-content-center gap-1 px-3 flex-grow-1 flex-sm-grow-0"
                    onClick={() => {
                      setEditingNote(null);
                      setNoteModalOpen(true);
                    }}
                  >
                    <Plus size={15} /> <span>Nueva Nota</span>
                  </button>
                </div>
              </div>

              {/* Barra de KPIs interactivos (clic para filtrar rápido) */}
              <div className="cn-hero-kpis">
                <button
                  type="button"
                  className={`cn-kpi-pill ${filterStatus === 'all' && !onlyUrgent ? 'active' : ''}`}
                  onClick={() => {
                    setFilterStatus('all');
                    setOnlyUrgent(false);
                  }}
                >
                  <span className="cn-kpi-val">{scopeStats.total}</span>
                  <span className="cn-kpi-lbl">Total</span>
                </button>

                <button
                  type="button"
                  className={`cn-kpi-pill ${onlyUrgent ? 'active urgent' : ''} ${scopeStats.overdue > 0 ? 'has-alert' : ''}`}
                  onClick={() => {
                    setOnlyUrgent((prev) => !prev);
                    setFilterStatus('all');
                  }}
                >
                  <span className="cn-kpi-val d-inline-flex align-items-center gap-1">
                    {scopeStats.urgent > 0 && <AlertTriangle size={13} />}
                    {scopeStats.urgent}
                  </span>
                  <span className="cn-kpi-lbl">Urgentes</span>
                </button>

                <div className="cn-kpi-pill static">
                  <span className="cn-kpi-val">{scopeStats.open}</span>
                  <span className="cn-kpi-lbl">Abiertas</span>
                </div>

                <button
                  type="button"
                  className={`cn-kpi-pill ${filterStatus === 'Cleared' ? 'active cleared' : ''}`}
                  onClick={() => {
                    setFilterStatus((prev) => (prev === 'Cleared' ? 'all' : 'Cleared'));
                    setOnlyUrgent(false);
                  }}
                >
                  <span className="cn-kpi-val">{scopeStats.cleared}</span>
                  <span className="cn-kpi-lbl">Cerradas</span>
                </button>
              </div>

              {/* Barra de progreso animada */}
              <div className="cn-progress-wrap">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <span className="cn-progress-label">Avance de cierre</span>
                  <span className="cn-progress-pct">
                    {scopeStats.progress}%
                    <span className="cn-muted fw-normal ms-1">
                      ({scopeStats.cleared}/{scopeStats.total})
                    </span>
                  </span>
                </div>
                <div className="cn-progress-track">
                  <div
                    className="cn-progress-fill"
                    style={{ width: `${scopeStats.progress}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Panel compacto de búsqueda + chips rápidos + filtros colapsables */}
            <section className="cn-filter-shell">
              <div className="cn-search-row">
                <div className="cn-search-box flex-grow-1">
                  <Search size={15} className="cn-search-icon" />
                  <input
                    type="text"
                    className="cn-search-input"
                    placeholder="Buscar por WP, título, categoría o avance..."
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

                <button
                  type="button"
                  className={`cn-filter-toggle cn-pressable ${filtersOpen ? 'open' : ''} ${advancedFilterCount > 0 ? 'has-filters' : ''}`}
                  onClick={() => setFiltersOpen((prev) => !prev)}
                  aria-expanded={filtersOpen}
                >
                  <SlidersHorizontal size={14} />
                  <span>Filtros</span>
                  {advancedFilterCount > 0 && (
                    <span className="cn-filter-count">{advancedFilterCount}</span>
                  )}
                  <ChevronDown
                    size={14}
                    className={`cn-dropdown-chevron ${filtersOpen ? 'open' : ''}`}
                  />
                </button>
              </div>

              {/* Chips horizontales rápidos por estado (scroll táctil suave en móvil) */}
              <div className="cn-chip-strip" role="tablist" aria-label="Filtrar por estado">
                <button
                  type="button"
                  className={`cn-chip ${filterStatus === 'all' && !onlyUrgent ? 'active' : ''}`}
                  onClick={() => {
                    setFilterStatus('all');
                    setOnlyUrgent(false);
                  }}
                >
                  <span>Todas</span>
                  <span className="cn-chip-count">{scopeStats.total}</span>
                </button>

                <button
                  type="button"
                  className={`cn-chip urgent ${onlyUrgent ? 'active' : ''}`}
                  onClick={() => {
                    setOnlyUrgent((prev) => !prev);
                    setFilterStatus('all');
                  }}
                >
                  {scopeStats.overdue > 0 && <span className="cn-dot-alert cn-pulse-dot" />}
                  <span>Urgentes</span>
                  <span className="cn-chip-count">{scopeStats.urgent}</span>
                </button>

                {NOTE_STATUSES.map((statusName) => {
                  const count = scopeStats.byStatus[statusName] || 0;
                  const isActive = filterStatus === statusName;
                  return (
                    <button
                      key={statusName}
                      type="button"
                      className={`cn-chip ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setFilterStatus((prev) => (prev === statusName ? 'all' : statusName));
                        setOnlyUrgent(false);
                      }}
                    >
                      <span>{statusName}</span>
                      <span className="cn-chip-count">{count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Cajón colapsable de filtros avanzados */}
              <div className={`cn-accordion ${filtersOpen ? 'open' : ''}`}>
                <div className="cn-accordion-inner">
                  <div className="cn-filter-grid">
                    <div>
                      <label className="cn-field-label">Tipo</label>
                      <select
                        className="form-select form-select-sm cn-select"
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                      >
                        <option value="all">Todos</option>
                        {NOTE_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="cn-field-label">Categoría</label>
                      <select
                        className="form-select form-select-sm cn-select"
                        value={filterCategory}
                        onChange={(e) => setFilterCategory(e.target.value)}
                      >
                        <option value="all">Todas</option>
                        {NOTE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="cn-field-label">Prioridad</label>
                      <select
                        className="form-select form-select-sm cn-select"
                        value={filterPriority}
                        onChange={(e) => setFilterPriority(e.target.value)}
                      >
                        <option value="all">Todas</option>
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="cn-field-label">Ordenar por</label>
                      <select
                        className="form-select form-select-sm cn-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      >
                        <option value="updated">Más recientes</option>
                        <option value="due">Vencimiento</option>
                        <option value="priority">Prioridad</option>
                        <option value="wp">Referencia WP</option>
                      </select>
                    </div>
                  </div>

                  {hasActiveFilters && (
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-2 pt-2 cn-hairline-top">
                      <span className="cn-muted small">
                        Mostrando <strong>{filteredNotes.length}</strong> de {scopeStats.total} nota(s)
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-cn-ghost cn-pressable d-inline-flex align-items-center gap-1"
                        onClick={clearFilters}
                      >
                        <RotateCcw size={13} /> Limpiar filtros
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Resultados: Vacío / Lista / Kanban */}
            {filteredNotes.length === 0 ? (
              <div key={`empty-${listKey}`} className="cn-empty-state cn-view-enter">
                <div className="cn-empty-icon">
                  {hasActiveFilters ? <Search size={22} /> : <Briefcase size={22} />}
                </div>
                <h6 className="fw-bold mb-1">
                  {hasActiveFilters ? 'No hay notas que coincidan' : 'Todavía no hay notas aquí'}
                </h6>
                <p className="cn-muted small mb-3" style={{ maxWidth: 360 }}>
                  {hasActiveFilters
                    ? 'Probá quitar algún filtro o buscar con otras palabras.'
                    : 'Creá la primera coaching note o pendiente para empezar a seguir el avance.'}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-cn-ghost cn-pressable d-inline-flex align-items-center gap-1 px-3"
                    onClick={clearFilters}
                  >
                    <RotateCcw size={14} /> Restablecer filtros
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-accent cn-pressable cn-btn-glow px-3"
                    onClick={() => {
                      setEditingNote(null);
                      setNoteModalOpen(true);
                    }}
                  >
                    + Crear primera nota
                  </button>
                )}
              </div>
            ) : notesLayout === 'list' ? (
              <div key={listKey} className="d-flex flex-column gap-2">
                {filteredNotes.map((note, idx) => {
                  const eng = engagementsMap[note.engagementId];
                  const statusSlug = note.status.toLowerCase().replace(/\s+/g, '-');
                  const subtasks = note.subtasks || [];
                  const doneCount = subtasks.filter((s) => s.done).length;
                  const subtaskPct = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;
                  const dueInfo = getDueInfo(note.dueDate, note.status);
                  const prioritySlug = (note.priority || 'Media').toLowerCase();

                  return (
                    <article
                      key={note.id}
                      className={`cn-note-card cn-note-pro cn-stagger status-${statusSlug}`}
                      style={{ '--i': Math.min(idx, 10) }}
                      onClick={() => setDetailNoteId(note.id)}
                    >
                      {/* Cabecera de badges + vencimiento */}
                      <div className="cn-note-top">
                        <div className="d-flex flex-wrap align-items-center gap-2 min-w-0">
                          {note.wpRef && <span className="cn-badge-wp">{note.wpRef}</span>}
                          <span className="cn-badge-type">{note.type}</span>
                          <span className={`cn-status-pill cn-status-${statusSlug}`}>
                            {note.status}
                          </span>
                          {!currentEngObj && eng && (
                            <span className="cn-eng-chip">{eng.code} · {eng.name}</span>
                          )}
                        </div>

                        {dueInfo && (
                          <span
                            className={`cn-due-badge ${dueInfo.kind === 'overdue' ? 'overdue' : 'soon'}`}
                          >
                            {dueInfo.kind === 'overdue' ? (
                              <span className="cn-dot-alert cn-pulse-dot" />
                            ) : (
                              <Clock size={12} />
                            )}
                            {dueInfo.text}
                          </span>
                        )}
                      </div>

                      {/* Cuerpo principal */}
                      <div className="cn-note-body">
                        <h6 className="cn-note-title mb-1">{note.title}</h6>

                        {note.description && (
                          <p className="cn-note-desc mb-0">{note.description}</p>
                        )}

                        {subtasks.length > 0 && (
                          <div className="cn-subtask-bar-wrap">
                            <div className="cn-progress-track slim">
                              <div
                                className="cn-progress-fill"
                                style={{ width: `${subtaskPct}%` }}
                              />
                            </div>
                            <span className="cn-subtask-pct">
                              {doneCount}/{subtasks.length}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Footer separado: metadatos a la izquierda, acciones a la derecha */}
                      <div className="cn-note-footer">
                        <div className="cn-note-meta">
                          {note.category && <span className="cn-meta-cat">{note.category}</span>}
                          <span className={`cn-priority-chip p-${prioritySlug}`}>
                            <span className="cn-priority-dot" />
                            {note.priority}
                          </span>
                          {note.dueDate && (
                            <span className="d-inline-flex align-items-center gap-1">
                              <Calendar size={12} /> {formatShortDate(note.dueDate)}
                            </span>
                          )}
                          {subtasks.length > 0 && (
                            <span className="d-inline-flex align-items-center gap-1">
                              <SquareCheck size={12} /> {doneCount}/{subtasks.length}
                            </span>
                          )}
                          {(note.updates || []).length > 0 && (
                            <span className="d-inline-flex align-items-center gap-1">
                              <MessageSquare size={12} /> {note.updates.length}
                            </span>
                          )}
                        </div>

                        <div
                          className="cn-note-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {note.status !== 'Cleared' && (
                            <button
                              type="button"
                              className="cn-action-btn check cn-pressable cn-tooltip"
                              data-tooltip="Marcar Cleared"
                              aria-label="Marcar Cleared"
                              onClick={() => handleChangeStatus(note, 'Cleared')}
                            >
                              <CircleCheck size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="cn-action-btn cn-pressable cn-tooltip"
                            data-tooltip="Copiar para Omnia"
                            aria-label="Copiar para Omnia"
                            onClick={() => handleCopyNote(note)}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="cn-action-btn cn-pressable cn-tooltip"
                            data-tooltip="Editar"
                            aria-label="Editar"
                            onClick={() => {
                              setEditingNote(note);
                              setNoteModalOpen(true);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="cn-action-btn danger cn-pressable cn-tooltip cn-tooltip-end"
                            data-tooltip="Eliminar"
                            aria-label="Eliminar"
                            onClick={() => handleRequestDeleteNote(note)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div key={listKey} className="cn-kanban-grid">
                {NOTE_STATUSES.map((statusName, colIdx) => {
                  const colNotes = filteredNotes.filter((n) => n.status === statusName);
                  const nextStatus = NOTE_STATUSES[colIdx + 1] || null;
                  const slug = statusName.toLowerCase().replace(/\s+/g, '-');

                  return (
                    <div
                      key={statusName}
                      className="cn-kanban-col cn-stagger"
                      style={{ '--i': colIdx }}
                    >
                      <div className="d-flex align-items-center justify-content-between mb-2 px-1">
                        <span className={`cn-status-pill cn-status-${slug}`}>{statusName}</span>
                        <span className="cn-chip-count">{colNotes.length}</span>
                      </div>

                      <div className="d-flex flex-column gap-2">
                        {colNotes.map((note, idx) => {
                          const eng = engagementsMap[note.engagementId];
                          const dueInfo = getDueInfo(note.dueDate, note.status);
                          const prioritySlug = (note.priority || 'Media').toLowerCase();

                          return (
                            <article
                              key={note.id}
                              className="cn-kanban-card cn-stagger"
                              style={{ '--i': Math.min(idx, 8) }}
                              onClick={() => setDetailNoteId(note.id)}
                            >
                              <div className="d-flex align-items-center justify-content-between gap-1 mb-2">
                                {note.wpRef ? (
                                  <span className="cn-badge-wp">{note.wpRef}</span>
                                ) : (
                                  <span className="cn-muted" style={{ fontSize: '0.7rem' }}>
                                    {eng?.code || 'N/A'}
                                  </span>
                                )}
                                <span className={`cn-priority-chip p-${prioritySlug}`}>
                                  <span className="cn-priority-dot" />
                                  {note.priority}
                                </span>
                              </div>

                              <div
                                className="fw-semibold mb-2"
                                style={{ fontSize: '0.86rem', lineHeight: 1.38 }}
                              >
                                {note.title}
                              </div>

                              <div className="d-flex align-items-center justify-content-between gap-1 pt-2 cn-hairline-top">
                                <span
                                  className={
                                    dueInfo?.kind === 'overdue'
                                      ? 'cn-due-overdue'
                                      : dueInfo?.kind === 'soon'
                                        ? 'cn-due-soon'
                                        : 'cn-muted'
                                  }
                                  style={{ fontSize: '0.72rem' }}
                                >
                                  {dueInfo
                                    ? dueInfo.text
                                    : note.dueDate
                                      ? formatShortDate(note.dueDate)
                                      : eng?.code || ''}
                                </span>

                                {nextStatus && (
                                  <button
                                    type="button"
                                    className="btn btn-sm p-1 px-2 btn-cn-ghost cn-pressable d-inline-flex align-items-center gap-1"
                                    style={{ fontSize: '0.71rem' }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleChangeStatus(note, nextStatus);
                                    }}
                                  >
                                    {nextStatus === 'Cleared' ? 'Cerrar' : 'Avanzar'}{' '}
                                    <ArrowRight size={11} />
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })}

                        {colNotes.length === 0 && (
                          <div className="cn-kanban-empty">Sin elementos</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modales */}
      <NoteModal
        isOpen={noteModalOpen}
        editingNote={editingNote}
        engagements={safeEngagements}
        defaultEngagementId={selectedEngagementId}
        onSave={handleSaveNote}
        onClose={() => {
          setNoteModalOpen(false);
          setEditingNote(null);
        }}
        onCreateEngagement={() => {
          setEditingEngagement(null);
          setEngModalOpen(true);
        }}
      />

      <NoteDetailModal
        note={detailNote}
        engagement={detailNote ? engagementsMap[detailNote.engagementId] : null}
        onClose={() => setDetailNoteId(null)}
        onEdit={(n) => {
          setDetailNoteId(null);
          setEditingNote(n);
          setNoteModalOpen(true);
        }}
        onDelete={handleRequestDeleteNote}
        onChangeStatus={handleChangeStatus}
        onToggleSubtask={handleToggleSubtask}
        onAddSubtask={handleAddSubtask}
        onDeleteSubtask={handleDeleteSubtask}
        onAddUpdate={handleAddUpdate}
        onDeleteUpdate={handleDeleteUpdate}
        onCopy={handleCopyNote}
      />

      <EngagementModal
        isOpen={engModalOpen}
        editingEngagement={editingEngagement}
        onSave={handleSaveEngagement}
        onClose={() => {
          setEngModalOpen(false);
          setEditingEngagement(null);
        }}
      />

      <NotificationsModal
        isOpen={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        prefs={notifPrefs}
        permission={notifPermission}
        isSupported={isNotificationSupported()}
        pendingAlerts={pendingAlerts}
        engagementsMap={engagementsMap}
        onRequestPermission={handleRequestNotifPermission}
        onUpdatePrefs={handleUpdateNotifPrefs}
        onSendTest={handleSendTestNotif}
        onRunCheckNow={handleRunNotifCheckNow}
        onOpenNote={(n) => setDetailNoteId(n.id)}
      />

      <ImportModal
        isOpen={Boolean(importData)}
        fileData={importData}
        onConfirm={handleConfirmImport}
        onCancel={() => setImportData(null)}
      />

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        detail={confirmState?.detail}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        icon={confirmState?.icon}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}