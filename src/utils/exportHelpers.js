import ExcelJS from 'exceljs';
import { db } from '../db/database';

// ===== BACKUP / RESTAURACIÓN JSON =====
export async function exportBackupJSON() {
  const engagements = await db.engagements.toArray();
  const notes = await db.notes.toArray();

  const payload = {
    app: 'CoachingNote',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { engagements, notes }
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  });
  downloadBlob(blob, `coaching-note-backup-${getTodayISO()}.json`);
}

export async function importBackupJSON(file, mode = 'replace') {
  const text = await file.text();
  const parsed = JSON.parse(text);

  if (!parsed?.data || !Array.isArray(parsed.data.engagements) || !Array.isArray(parsed.data.notes)) {
    throw new Error('El archivo no tiene un formato de backup válido de CoachingNote.');
  }

  await db.transaction('rw', db.engagements, db.notes, async () => {
    if (mode === 'replace') {
      await db.engagements.clear();
      await db.notes.clear();
      if (parsed.data.engagements.length) {
        await db.engagements.bulkAdd(parsed.data.engagements);
      }
      if (parsed.data.notes.length) {
        await db.notes.bulkAdd(parsed.data.notes);
      }
    } else {
      const idMap = new Map();
      for (const eng of parsed.data.engagements) {
        const oldId = eng.id;
        const { id: _ignored, ...rest } = eng;
        const newId = await db.engagements.add(rest);
        idMap.set(oldId, newId);
      }
      for (const note of parsed.data.notes) {
        const { id: _ignored, engagementId, ...rest } = note;
        const mappedEngId = idMap.get(engagementId) ?? engagementId;
        await db.notes.add({ ...rest, engagementId: mappedEngId });
      }
    }
  });
}

// ===== HELPERS DE EXCEL (.XLSX) =====
const EXCEL_COLORS = {
  bannerBg: 'FF0E131A',
  bannerAccent: 'FF86BC25',
  headerBg: 'FF1E293B',
  zebraBg: 'FFF8FAFC',
  white: 'FFFFFFFF',
  textDark: 'FF0F172A',
  textMuted: 'FF64748B',
  border: 'FFD8E0EA',
  kpiBg: 'FFF1F5F9',
  status: {
    Open: { bg: 'FFFEE2E2', text: 'FF991B1B' },
    'In Progress': { bg: 'FFDBEAFE', text: 'FF1E40AF' },
    'In Review': { bg: 'FFFEF3C7', text: 'FF92400E' },
    Cleared: { bg: 'FFECFCCB', text: 'FF3F6212' }
  },
  priority: {
    Alta: 'FFB91C1C',
    Media: 'FFB45309',
    Baja: 'FF475569'
  }
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: EXCEL_COLORS.border } },
  bottom: { style: 'thin', color: { argb: EXCEL_COLORS.border } },
  left: { style: 'thin', color: { argb: EXCEL_COLORS.border } },
  right: { style: 'thin', color: { argb: EXCEL_COLORS.border } }
};

function sanitizeFileName(str) {
  return String(str || 'export')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
}

function getTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function parseLocalDate(isoDate) {
  if (!isoDate) return null;
  const parts = String(isoDate).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function estimateRowHeight(texts, base = 20) {
  let maxLines = 1;
  for (const { text, maxChars } of texts) {
    if (!text) continue;
    const str = String(text);
    const lines = str.split(/\r?\n/).reduce((acc, line) => {
      return acc + Math.max(1, Math.ceil(line.length / maxChars));
    }, 0);
    if (lines > maxLines) maxLines = lines;
  }
  return Math.min(110, Math.max(base, maxLines * 14 + 8));
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupSheetPrint(sheet) {
  sheet.pageSetup = {
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
  };
}

function applyBanner(sheet, colCount, title, subtitle) {
  const lastColLetter = sheet.getColumn(colCount).letter;

  sheet.mergeCells(`A1:${lastColLetter}1`);
  const r1 = sheet.getCell('A1');
  r1.value = title;
  r1.font = { name: 'Calibri', size: 15, bold: true, color: { argb: EXCEL_COLORS.white } };
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.bannerBg } };
  r1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 32;

  sheet.mergeCells(`A2:${lastColLetter}2`);
  const r2 = sheet.getCell('A2');
  r2.value = subtitle;
  r2.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FFCBD5E1' } };
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.bannerBg } };
  r2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 20;

  for (let c = 1; c <= colCount; c++) {
    sheet.getRow(2).getCell(c).border = {
      bottom: { style: 'medium', color: { argb: EXCEL_COLORS.bannerAccent } }
    };
  }
}

function addKpiStrip(sheet, startRow, items) {
  const labelRow = sheet.getRow(startRow);
  const valueRow = sheet.getRow(startRow + 1);
  labelRow.height = 17;
  valueRow.height = 26;

  items.forEach((kpi, idx) => {
    const startCol = idx * 2 + 1;
    const endCol = startCol + 1;
    const c1 = sheet.getColumn(startCol).letter;
    const c2 = sheet.getColumn(endCol).letter;

    sheet.mergeCells(`${c1}${startRow}:${c2}${startRow}`);
    sheet.mergeCells(`${c1}${startRow + 1}:${c2}${startRow + 1}`);

    const lblCell = sheet.getCell(`${c1}${startRow}`);
    lblCell.value = kpi.label;
    lblCell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_COLORS.textMuted } };
    lblCell.alignment = { vertical: 'middle', horizontal: 'center' };
    lblCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.kpiBg } };

    const valCell = sheet.getCell(`${c1}${startRow + 1}`);
    valCell.value = kpi.value;
    if (kpi.numFmt) valCell.numFmt = kpi.numFmt;
    valCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: kpi.color || EXCEL_COLORS.textDark } };
    valCell.alignment = { vertical: 'middle', horizontal: 'center' };
    valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.white } };

    for (let c = startCol; c <= endCol; c++) {
      labelRow.getCell(c).border = {
        top: { style: 'thin', color: { argb: EXCEL_COLORS.border } },
        left: c === startCol ? { style: 'thin', color: { argb: EXCEL_COLORS.border } } : undefined,
        right: c === endCol ? { style: 'thin', color: { argb: EXCEL_COLORS.border } } : undefined
      };
      valueRow.getCell(c).border = {
        bottom: { style: 'medium', color: { argb: kpi.accent || EXCEL_COLORS.bannerAccent } },
        left: c === startCol ? { style: 'thin', color: { argb: EXCEL_COLORS.border } } : undefined,
        right: c === endCol ? { style: 'thin', color: { argb: EXCEL_COLORS.border } } : undefined
      };
    }
  });
}

function populateNotesTable(sheet, notes, engagementsMap, startRow, includeEngagementCols) {
  const columns = [
    ...(includeEngagementCols
      ? [
          { header: 'Código', width: 14 },
          { header: 'Cliente / Engagement', width: 28 }
        ]
      : []),
    { header: 'WP Ref', width: 13 },
    { header: 'Tipo', width: 18 },
    { header: 'Categoría / Rubro', width: 24 },
    { header: 'Título', width: 34 },
    { header: 'Estado', width: 14 },
    { header: 'Prioridad', width: 11 },
    { header: 'Vencimiento', width: 14 },
    { header: 'Checklist', width: 12 },
    { header: 'Descripción', width: 40 },
    { header: 'Último Avance', width: 38 },
    { header: 'Actualizado', width: 18 }
  ];

  columns.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.width;
  });

  const headerRow = sheet.getRow(startRow);
  headerRow.height = 24;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: EXCEL_COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.headerBg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  });

  const sortedNotes = [...notes].sort((a, b) => {
    const order = { Open: 0, 'In Progress': 1, 'In Review': 2, Cleared: 3 };
    const diff = (order[a.status] ?? 9) - (order[b.status] ?? 9);
    if (diff !== 0) return diff;
    return (a.wpRef || 'ZZZ').localeCompare(b.wpRef || 'ZZZ');
  });

  const colOffset = includeEngagementCols ? 2 : 0;

  sortedNotes.forEach((n, idx) => {
    const rowNum = startRow + 1 + idx;
    const row = sheet.getRow(rowNum);
    const isZebra = idx % 2 === 1;
    const eng = engagementsMap[n.engagementId];
    const subtasks = n.subtasks || [];
    const doneCount = subtasks.filter((s) => s.done).length;
    const lastUpdateObj = n.updates?.length ? n.updates[n.updates.length - 1] : null;
    const lastUpdateText = lastUpdateObj
      ? `[${formatDateTime(lastUpdateObj.date)}] ${lastUpdateObj.text}`
      : '';
    const dueDateVal = parseLocalDate(n.dueDate);

    const values = [
      ...(includeEngagementCols ? [eng?.code || 'N/A', eng?.name || 'Sin asignar'] : []),
      n.wpRef || '—',
      n.type || '',
      n.category || '',
      n.title || '',
      n.status || '',
      n.priority || '',
      dueDateVal || '—',
      subtasks.length ? `${doneCount}/${subtasks.length}` : '—',
      n.description || '',
      lastUpdateText,
      formatDateTime(n.updatedAt || n.createdAt)
    ];

    values.forEach((val, i) => {
      const cell = row.getCell(i + 1);
      cell.value = val;
      cell.border = THIN_BORDER;
      cell.font = { name: 'Calibri', size: 9.5, color: { argb: EXCEL_COLORS.textDark } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isZebra ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white }
      };
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
    });

    // Estilos específicos por columna
    const wpCell = row.getCell(colOffset + 1);
    wpCell.font = { name: 'Consolas', size: 9, bold: true, color: { argb: 'FF3F6212' } };
    wpCell.alignment = { vertical: 'middle', horizontal: 'center' };

    const statusStyle = EXCEL_COLORS.status[n.status] || { bg: 'FFF1F5F9', text: EXCEL_COLORS.textDark };
    const statusCell = row.getCell(colOffset + 5);
    statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusStyle.bg } };
    statusCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: statusStyle.text } };
    statusCell.alignment = { vertical: 'middle', horizontal: 'center' };

    const prioCell = row.getCell(colOffset + 6);
    prioCell.font = {
      name: 'Calibri',
      size: 9.5,
      bold: true,
      color: { argb: EXCEL_COLORS.priority[n.priority] || EXCEL_COLORS.textDark }
    };
    prioCell.alignment = { vertical: 'middle', horizontal: 'center' };

    const dateCell = row.getCell(colOffset + 7);
    if (dueDateVal) dateCell.numFmt = 'dd/mm/yyyy';
    dateCell.alignment = { vertical: 'middle', horizontal: 'center' };

    row.getCell(colOffset + 8).alignment = { vertical: 'middle', horizontal: 'center' };
    row.getCell(colOffset + 11).alignment = { vertical: 'middle', horizontal: 'center' };

    row.height = estimateRowHeight([
      { text: n.title, maxChars: 34 },
      { text: n.description, maxChars: 40 },
      { text: lastUpdateText, maxChars: 38 }
    ]);
  });

  if (sortedNotes.length === 0) {
    const emptyRow = sheet.getRow(startRow + 1);
    sheet.mergeCells(startRow + 1, 1, startRow + 1, columns.length);
    const cell = emptyRow.getCell(1);
    cell.value = 'No hay registros cargados para exportar.';
    cell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: EXCEL_COLORS.textMuted } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
    emptyRow.height = 28;
  } else {
    sheet.autoFilter = {
      from: { row: startRow, column: 1 },
      to: { row: startRow + sortedNotes.length, column: columns.length }
    };
  }

  sheet.views = [{ state: 'frozen', ySplit: startRow, showGridLines: true }];
  return columns.length;
}

function populateSubtasksSheet(workbook, notes, engagementsMap, subtitle) {
  const sheet = workbook.addWorksheet('Checklist');
  const cols = [
    { header: 'Código', width: 14 },
    { header: 'WP Ref', width: 13 },
    { header: 'Nota / Título', width: 38 },
    { header: 'Subtarea / Paso', width: 48 },
    { header: 'Estado', width: 15 }
  ];
  cols.forEach((c, i) => (sheet.getColumn(i + 1).width = c.width));

  applyBanner(sheet, cols.length, 'CoachingNote · Checklist de Subtareas', subtitle);

  const headerRow = sheet.getRow(4);
  headerRow.height = 24;
  cols.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: EXCEL_COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.headerBg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  });

  let r = 5;
  for (const n of notes) {
    const eng = engagementsMap[n.engagementId];
    for (const st of n.subtasks || []) {
      const row = sheet.getRow(r);
      const isZebra = (r - 5) % 2 === 1;
      const vals = [eng?.code || 'N/A', n.wpRef || '—', n.title, st.text, st.done ? 'Completada' : 'Pendiente'];
      vals.forEach((v, i) => {
        const cell = row.getCell(i + 1);
        cell.value = v;
        cell.border = THIN_BORDER;
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: EXCEL_COLORS.textDark } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isZebra ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white }
        };
        cell.alignment = { vertical: 'middle', horizontal: i < 2 || i === 4 ? 'center' : 'left', wrapText: true };
      });
      const stCell = row.getCell(5);
      stCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: st.done ? 'FFECFCCB' : 'FFFEF3C7' }
      };
      stCell.font = {
        name: 'Calibri',
        size: 9.5,
        bold: true,
        color: { argb: st.done ? 'FF3F6212' : 'FF92400E' }
      };
      row.height = estimateRowHeight([{ text: st.text, maxChars: 48 }, { text: n.title, maxChars: 38 }], 20);
      r++;
    }
  }

  if (r === 5) {
    sheet.mergeCells('A5:E5');
    const c = sheet.getCell('A5');
    c.value = 'No hay subtareas registradas.';
    c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: EXCEL_COLORS.textMuted } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = THIN_BORDER;
    sheet.getRow(5).height = 26;
  } else {
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: r - 1, column: cols.length } };
  }
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  setupSheetPrint(sheet);
}

function populateUpdatesSheet(workbook, notes, engagementsMap, subtitle) {
  const sheet = workbook.addWorksheet('Bitácora de Avances');
  const cols = [
    { header: 'Fecha y Hora', width: 19 },
    { header: 'Código', width: 14 },
    { header: 'WP Ref', width: 13 },
    { header: 'Nota / Título', width: 36 },
    { header: 'Estado Nota', width: 14 },
    { header: 'Registro de Avance', width: 52 }
  ];
  cols.forEach((c, i) => (sheet.getColumn(i + 1).width = c.width));

  applyBanner(sheet, cols.length, 'CoachingNote · Bitácora de Avances', subtitle);

  const headerRow = sheet.getRow(4);
  headerRow.height = 24;
  cols.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: EXCEL_COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.headerBg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  });

  const entries = [];
  for (const n of notes) {
    const eng = engagementsMap[n.engagementId];
    for (const u of n.updates || []) {
      entries.push({
        date: u.date || '',
        code: eng?.code || 'N/A',
        wpRef: n.wpRef || '—',
        title: n.title,
        status: n.status,
        text: u.text
      });
    }
  }
  entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  entries.forEach((e, idx) => {
    const row = sheet.getRow(5 + idx);
    const isZebra = idx % 2 === 1;
    const vals = [formatDateTime(e.date), e.code, e.wpRef, e.title, e.status, e.text];
    vals.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      cell.font = { name: 'Calibri', size: 9.5, color: { argb: EXCEL_COLORS.textDark } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isZebra ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white }
      };
      cell.alignment = {
        vertical: 'top',
        horizontal: i === 0 || i === 1 || i === 2 || i === 4 ? 'center' : 'left',
        wrapText: true
      };
    });
    const statusStyle = EXCEL_COLORS.status[e.status];
    if (statusStyle) {
      row.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusStyle.bg } };
      row.getCell(5).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: statusStyle.text } };
    }
    row.height = estimateRowHeight([{ text: e.text, maxChars: 52 }, { text: e.title, maxChars: 36 }], 20);
  });

  if (entries.length === 0) {
    sheet.mergeCells('A5:F5');
    const c = sheet.getCell('A5');
    c.value = 'No hay avances registrados en la bitácora.';
    c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: EXCEL_COLORS.textMuted } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = THIN_BORDER;
    sheet.getRow(5).height = 26;
  } else {
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + entries.length, column: cols.length } };
  }
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  setupSheetPrint(sheet);
}

// Exporta un informe XLSX exclusivo para UN cliente / engagement
export async function exportEngagementXLSX(engagement, notes) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CoachingNote';
  workbook.created = new Date();

  const engagementsMap = { [engagement.id]: engagement };
  const total = notes.length;
  const openCount = notes.filter((n) => n.status === 'Open').length;
  const progCount = notes.filter((n) => n.status === 'In Progress').length;
  const revCount = notes.filter((n) => n.status === 'In Review').length;
  const clearedCount = notes.filter((n) => n.status === 'Cleared').length;
  const pct = total ? clearedCount / total : 0;

  const mainSheet = workbook.addWorksheet('Notas y Seguimiento');
  const colCount = 11;
  applyBanner(
    mainSheet,
    colCount,
    `CoachingNote · ${engagement.name}`,
    `Código: ${engagement.code}  |  Año Fiscal: ${engagement.fiscalYear}  |  Fase: ${engagement.phase}  |  Generado: ${formatDateTime(new Date().toISOString())}`
  );
  mainSheet.getRow(3).height = 10;

  addKpiStrip(mainSheet, 4, [
    { label: 'TOTAL NOTAS', value: total, accent: 'FF334155' },
    { label: 'ABIERTAS (OPEN)', value: openCount, color: 'FFB91C1C', accent: 'FFEF4444' },
    { label: 'EN PROGRESO / REV.', value: progCount + revCount, color: 'FF1E40AF', accent: 'FF3B82F6' },
    { label: 'CERRADAS (CLEARED)', value: clearedCount, color: 'FF3F6212', accent: 'FF86BC25' },
    { label: '% RESOLUCIÓN', value: pct, numFmt: '0%', color: 'FF3F6212', accent: 'FF86BC25' }
  ]);
  mainSheet.getRow(6).height = 12;

  populateNotesTable(mainSheet, notes, engagementsMap, 7, false);
  setupSheetPrint(mainSheet);

  const sub = `${engagement.code} — ${engagement.name} | Generado: ${formatDateTime(new Date().toISOString())}`;
  populateSubtasksSheet(workbook, notes, engagementsMap, sub);
  populateUpdatesSheet(workbook, notes, engagementsMap, sub);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const fileName = `CoachingNote-${sanitizeFileName(engagement.code)}-${sanitizeFileName(engagement.name)}-${getTodayISO()}.xlsx`;
  downloadBlob(blob, fileName);
}

// Exporta el reporte consolidado XLSX de TODOS los engagements
export async function exportAllXLSX(engagements, notes) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CoachingNote';
  workbook.created = new Date();

  const engagementsMap = {};
  for (const e of engagements) engagementsMap[e.id] = e;

  const summarySheet = workbook.addWorksheet('Resumen Ejecutivo');
  const sumCols = [
    { header: 'Código', width: 15 },
    { header: 'Cliente / Engagement', width: 32 },
    { header: 'Año Fiscal', width: 12 },
    { header: 'Fase', width: 22 },
    { header: 'Estado', width: 12 },
    { header: 'Total', width: 10 },
    { header: 'Open', width: 10 },
    { header: 'In Progress', width: 12 },
    { header: 'In Review', width: 11 },
    { header: 'Cleared', width: 10 },
    { header: '% Avance', width: 12 }
  ];
  sumCols.forEach((c, i) => (summarySheet.getColumn(i + 1).width = c.width));

  const generatedStr = formatDateTime(new Date().toISOString());
  applyBanner(
    summarySheet,
    sumCols.length,
    'CoachingNote · Reporte Consolidado',
    `${engagements.length} Engagement(s)  |  ${notes.length} Nota(s)  |  Generado: ${generatedStr}`
  );
  summarySheet.getRow(3).height = 10;

  const total = notes.length;
  const openCount = notes.filter((n) => n.status === 'Open').length;
  const progCount = notes.filter((n) => n.status === 'In Progress').length;
  const revCount = notes.filter((n) => n.status === 'In Review').length;
  const clearedCount = notes.filter((n) => n.status === 'Cleared').length;

  addKpiStrip(summarySheet, 4, [
    { label: 'ENGAGEMENTS', value: engagements.length, accent: 'FF334155' },
    { label: 'TOTAL NOTAS', value: total, accent: 'FF334155' },
    { label: 'OPEN', value: openCount, color: 'FFB91C1C', accent: 'FFEF4444' },
    { label: 'EN CURSO / REV.', value: progCount + revCount, color: 'FF1E40AF', accent: 'FF3B82F6' },
    { label: '% RESOLUCIÓN', value: total ? clearedCount / total : 0, numFmt: '0%', color: 'FF3F6212', accent: 'FF86BC25' }
  ]);
  summarySheet.getRow(6).height = 12;

  const headerRow = summarySheet.getRow(7);
  headerRow.height = 24;
  sumCols.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: EXCEL_COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_COLORS.headerBg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  });

  engagements.forEach((eng, idx) => {
    const en = notes.filter((n) => n.engagementId === eng.id);
    const t = en.length;
    const o = en.filter((n) => n.status === 'Open').length;
    const p = en.filter((n) => n.status === 'In Progress').length;
    const rv = en.filter((n) => n.status === 'In Review').length;
    const cl = en.filter((n) => n.status === 'Cleared').length;

    const row = summarySheet.getRow(8 + idx);
    row.height = 22;
    const isZebra = idx % 2 === 1;
    const statusLabel = eng.status === 'Active' ? 'Activo' : eng.status === 'Closed' ? 'Cerrado' : 'En pausa';
    const vals = [eng.code, eng.name, eng.fiscalYear, eng.phase, statusLabel, t, o, p, rv, cl, t ? cl / t : 0];
    vals.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      cell.font = { name: 'Calibri', size: 9.5, color: { argb: EXCEL_COLORS.textDark } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isZebra ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white }
      };
      cell.alignment = { vertical: 'middle', horizontal: i === 1 || i === 3 ? 'left' : 'center' };
    });
    row.getCell(1).font = { name: 'Consolas', size: 9, bold: true, color: { argb: 'FF3F6212' } };
    row.getCell(11).numFmt = '0%';
    row.getCell(11).font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF3F6212' } };
  });

  if (engagements.length === 0) {
    summarySheet.mergeCells('A8:K8');
    const c = summarySheet.getCell('A8');
    c.value = 'No hay engagements registrados todavía.';
    c.font = { name: 'Calibri', size: 10, italic: true, color: { argb: EXCEL_COLORS.textMuted } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = THIN_BORDER;
    summarySheet.getRow(8).height = 26;
  }
  summarySheet.views = [{ state: 'frozen', ySplit: 7 }];
  setupSheetPrint(summarySheet);

  const notesSheet = workbook.addWorksheet('Todas las Notas');
  applyBanner(
    notesSheet,
    13,
    'CoachingNote · Detalle de Notas y Tareas',
    `Consolidado de todos los engagements | Generado: ${generatedStr}`
  );
  notesSheet.getRow(3).height = 10;
  populateNotesTable(notesSheet, notes, engagementsMap, 4, true);
  setupSheetPrint(notesSheet);

  populateSubtasksSheet(workbook, notes, engagementsMap, `Consolidado | Generado: ${generatedStr}`);
  populateUpdatesSheet(workbook, notes, engagementsMap, `Consolidado | Generado: ${generatedStr}`);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  downloadBlob(blob, `CoachingNote-Consolidado-${getTodayISO()}.xlsx`);
}

// ===== COPIAR PARA OMNIA / CORREO =====
export function formatNoteForClipboard(note, engagement) {
  const subtasksText = (note.subtasks || []).length
    ? note.subtasks.map((s) => `  [${s.done ? 'x' : ' '}] ${s.text}`).join('\n')
    : '  (Sin subtareas)';

  const lastUpdate = note.updates?.length
    ? note.updates[note.updates.length - 1].text
    : 'Sin avances registrados.';

  return [
    `[${note.type}] ${note.wpRef ? `${note.wpRef} — ` : ''}${note.title}`,
    `Engagement: ${engagement ? `${engagement.code} (${engagement.name})` : 'N/A'}`,
    `Categoría: ${note.category} | Prioridad: ${note.priority} | Estado: ${note.status}`,
    note.dueDate ? `Vencimiento: ${note.dueDate}` : null,
    `Descripción: ${note.description || '—'}`,
    `Checklist:\n${subtasksText}`,
    `Último avance: ${lastUpdate}`
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatShortDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr.length === 10 ? `${isoStr}T12:00:00` : isoStr);
  return d.toLocaleDateString('es-PY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  return d.toLocaleString('es-PY', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}