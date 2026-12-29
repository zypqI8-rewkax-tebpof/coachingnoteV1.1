const PREFS_KEY = 'cn-notif-prefs';
const SENT_KEY = 'cn-notif-sent';
let cachedBrandIcon = null;

export const DEFAULT_NOTIF_PREFS = {
  enabled: false,
  notifyOverdue: true,
  notifyToday: true,
  leadDays: 2,
  dailyOnce: true
};

// Genera el ícono PNG 256x256 en memoria usando los mismos trazos vectoriales que favicon.svg / BrandLogo.jsx
function getBrandedNotifIcon() {
  if (cachedBrandIcon) return cachedBrandIcon;
  try {
    const size = 256;
    const radius = 56;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Fondo negro redondeado #000000
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.arcTo(size, 0, size, size, radius);
    ctx.arcTo(size, size, 0, size, radius);
    ctx.arcTo(0, size, 0, 0, radius);
    ctx.arcTo(0, 0, size, 0, radius);
    ctx.closePath();
    ctx.fill();

    // Trazos vectoriales CN. en blanco #FFFFFF + punto #86BC25 en la base
    ctx.save();
    ctx.translate(23, 76);

    if (typeof Path2D !== 'undefined') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fill(new Path2D('M88.6 39A45 52 0 1 0 88.6 65H66A23 32 0 1 1 66 39Z'));
      ctx.fill(new Path2D('M97 102V2h23l38 66V2h21v100h-23l-38-66v66Z'));

      ctx.fillStyle = '#86BC25';
      ctx.beginPath();
      ctx.arc(198, 90, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 118px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('CN', 4, 102);

      ctx.fillStyle = '#86BC25';
      ctx.beginPath();
      ctx.arc(198, 90, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    cachedBrandIcon = canvas.toDataURL('image/png');
    return cachedBrandIcon;
  } catch {
    return undefined;
  }
}

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function loadNotifPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIF_PREFS };
    return { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_NOTIF_PREFS };
  }
}

export function saveNotifPrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

function getLocalTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadSentToday() {
  const today = getLocalTodayStr();
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) || '{}');
    return Array.isArray(raw[today]) ? raw[today] : [];
  } catch {
    return [];
  }
}

function markSentToday(ids) {
  const today = getLocalTodayStr();
  const current = new Set(loadSentToday());
  ids.forEach((id) => current.add(id));
  localStorage.setItem(SENT_KEY, JSON.stringify({ [today]: [...current] }));
}

export function clearSentToday() {
  localStorage.removeItem(SENT_KEY);
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title, body, { tag, onClick } = {}) {
  if (getNotificationPermission() !== 'granted') return null;
  try {
    const icon = getBrandedNotifIcon();
    const notif = new Notification(title, {
      body,
      tag: tag || `cn-${Date.now()}`,
      icon,
      silent: false,
      requireInteraction: false
    });
    notif.onclick = () => {
      window.focus();
      if (typeof onClick === 'function') onClick();
      notif.close();
    };
    return notif;
  } catch {
    return null;
  }
}

export function getDueDiffDays(dueDate) {
  if (!dueDate) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = dueDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function getPendingDueAlerts(notes, prefs) {
  const items = [];
  for (const note of notes) {
    if (!note.dueDate || note.status === 'Cleared') continue;
    const diff = getDueDiffDays(note.dueDate);
    if (diff === null) continue;

    if (diff < 0 && prefs.notifyOverdue) {
      items.push({ note, diff, kind: 'overdue', label: `Vencida ${Math.abs(diff)}d` });
    } else if (diff === 0 && prefs.notifyToday) {
      items.push({ note, diff, kind: 'today', label: 'Vence hoy' });
    } else if (diff > 0 && prefs.leadDays > 0 && diff <= prefs.leadDays) {
      items.push({ note, diff, kind: 'soon', label: `En ${diff}d` });
    }
  }
  return items.sort((a, b) => a.diff - b.diff);
}

export function runDueNotificationsCheck(notes, engagementsMap, prefs, { force = false, onOpenNote } = {}) {
  if (getNotificationPermission() !== 'granted') return 0;
  if (!force && !prefs.enabled) return 0;

  const pending = getPendingDueAlerts(notes, prefs);
  if (!pending.length) return 0;

  const sentIds = prefs.dailyOnce && !force ? new Set(loadSentToday()) : new Set();
  const toNotify = pending.filter((item) => !sentIds.has(item.note.id));
  if (!toNotify.length) return 0;

  if (toNotify.length <= 2) {
    for (const item of toNotify) {
      const eng = engagementsMap[item.note.engagementId];
      const prefix = [eng?.code, item.note.wpRef].filter(Boolean).join(' · ');
      const title = `CoachingNote · ${item.label}`;
      const body = prefix ? `${prefix} — ${item.note.title}` : item.note.title;
      sendBrowserNotification(title, body, {
        tag: `cn-due-${item.note.id}`,
        onClick: () => onOpenNote && onOpenNote(item.note)
      });
    }
  } else {
    const overdueCount = toNotify.filter((i) => i.kind === 'overdue').length;
    const todayCount = toNotify.filter((i) => i.kind === 'today').length;
    const soonCount = toNotify.filter((i) => i.kind === 'soon').length;

    const parts = [];
    if (overdueCount) parts.push(`${overdueCount} vencida(s)`);
    if (todayCount) parts.push(`${todayCount} vence(n) hoy`);
    if (soonCount) parts.push(`${soonCount} próxima(s)`);

    const first = toNotify[0].note;
    sendBrowserNotification(
      `CoachingNote · ${toNotify.length} recordatorios`,
      `${parts.join(', ')}. Ej.: ${first.wpRef ? `[${first.wpRef}] ` : ''}${first.title}`,
      {
        tag: `cn-due-summary-${getLocalTodayStr()}`,
        onClick: () => onOpenNote && onOpenNote(first)
      }
    );
  }

  if (prefs.dailyOnce) {
    markSentToday(toNotify.map((item) => item.note.id));
  }
  return toNotify.length;
}