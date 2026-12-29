import Dexie from 'dexie';

export const db = new Dexie('CoachingNoteDB');

// Esquema de IndexedDB
db.version(1).stores({
  engagements: '++id, code, name, fiscalYear, phase, status, createdAt',
  notes: '++id, engagementId, wpRef, type, category, priority, status, dueDate, updatedAt'
});

// Catálogos reutilizables en toda la app
export const PHASES = [
  'Planificación',
  'Evaluación de Controles',
  'Pruebas Sustantivas',
  'Revisión / Cierre'
];

export const NOTE_TYPES = [
  'Coaching Note',
  'Tarea',
  'Avance',
  'PBC / Pendiente Cliente'
];

export const NOTE_CATEGORIES = [
  'Inventarios y Logística',
  'Conteo, Mermas y Destrucción',
  'Controles PLD / PLA/FT',
  'Pruebas Sustantivas',
  'Documentación / WP',
  'Reunión / Seguimiento'
];

export const NOTE_STATUSES = [
  'Open',
  'In Progress',
  'In Review',
  'Cleared'
];

export const PRIORITIES = ['Alta', 'Media', 'Baja'];

// Datos iniciales de demostración (se cargan solo la primera vez que se crea la BD)
db.on('populate', async () => {
  const now = new Date().toISOString();

  const eng1 = await db.engagements.add({
    code: 'ENG-DEMO-01',
    name: 'Cliente Demo — Consumo Masivo',
    fiscalYear: '2026',
    phase: 'Pruebas Sustantivas',
    status: 'Active',
    notes: 'Engagement de ejemplo para inventario, mermas y destrucción.',
    createdAt: now
  });

  const eng2 = await db.engagements.add({
    code: 'ENG-DEMO-02',
    name: 'Entidad Demo — Financiera',
    fiscalYear: '2026',
    phase: 'Evaluación de Controles',
    status: 'Active',
    notes: 'Engagement de ejemplo para revisión de controles PLD y PLA/FT.',
    createdAt: now
  });

  await db.notes.bulkAdd([
    {
      engagementId: eng1,
      wpRef: 'INV-04',
      title: 'Validar acta de destrucción de mermas del cierre',
      description: 'Conciliar planilla de planta con el acta firmada y cruzar contra el asiento de ajuste en el mayor.',
      type: 'Coaching Note',
      category: 'Conteo, Mermas y Destrucción',
      priority: 'Alta',
      status: 'Open',
      dueDate: '2026-12-30',
      subtasks: [
        { id: crypto.randomUUID(), text: 'Recibir detalle de lotes destruidos', done: true },
        { id: crypto.randomUUID(), text: 'Verificar firma de responsable y escribano/control', done: false },
        { id: crypto.randomUUID(), text: 'Cruzar importe total contra balance de comprobación', done: false }
      ],
      updates: [
        {
          id: crypto.randomUUID(),
          date: now,
          text: 'Nota inicial creada. Pendiente recepción del anexo firmado por logística.'
        }
      ],
      createdAt: now,
      updatedAt: now
    },
    {
      engagementId: eng2,
      wpRef: 'CTRL-PLD-02',
      title: 'Completar Walkthrough de debida diligencia reforzada',
      description: 'Documentar captura de evidencia del muestreo de clientes de alto riesgo y dejar referencia al repositorio.',
      type: 'Tarea',
      category: 'Controles PLD / PLA/FT',
      priority: 'Media',
      status: 'In Progress',
      dueDate: '2027-01-05',
      subtasks: [
        { id: crypto.randomUUID(), text: 'Solicitar legajos de la muestra seleccionada', done: true },
        { id: crypto.randomUUID(), text: 'Evaluar diseño e implementación (D&I)', done: false }
      ],
      updates: [
        {
          id: crypto.randomUUID(),
          date: now,
          text: 'Se recibió el 60% de los legajos. En proceso de revisión.'
        }
      ],
      createdAt: now,
      updatedAt: now
    },
    {
      engagementId: eng1,
      wpRef: 'INV-01',
      title: 'Observación de conteo físico en depósito central',
      description: 'Consolidar hallazgos de corte documental (últimas notas de remisión y recepción).',
      type: 'Avance',
      category: 'Inventarios y Logística',
      priority: 'Baja',
      status: 'Cleared',
      dueDate: '2026-12-28',
      subtasks: [
        { id: crypto.randomUUID(), text: 'Documentar hojas de conteo ciego', done: true },
        { id: crypto.randomUUID(), text: 'Adjuntar resumen de diferencias', done: true }
      ],
      updates: [
        {
          id: crypto.randomUUID(),
          date: now,
          text: 'Revisión cerrada sin diferencias materiales.'
        }
      ],
      createdAt: now,
      updatedAt: now
    }
  ]);
});