// Stammdaten: Muskelgruppen, Geräte, Satztypen, Ziele.

// Feine Muskelgruppen. Jede Übung hat eine Hauptgruppe (muscle) und optional Nebengruppen (secondary).
// group: übergeordneter Bereich für Filter und Farben, short: Kürzel im Übungsabzeichen.
export const MUSCLE_GROUPS = {
  beine: 'Beine',
  brust: 'Brust',
  ruecken: 'Rücken',
  schultern: 'Schultern',
  arme: 'Arme',
  rumpf: 'Rumpf',
  ganz: 'Ganzkörper/Cardio',
};

export const MUSCLES = {
  waden: { label: 'Waden', short: 'Wa', group: 'beine' },
  quadrizeps: { label: 'Vorderer Oberschenkel', short: 'Qu', group: 'beine' },
  beinbeuger: { label: 'Hinterer Oberschenkel', short: 'BB', group: 'beine' },
  gesaess: { label: 'Gesäß', short: 'Gs', group: 'beine' },
  adduktoren: { label: 'Adduktoren/Abduktoren', short: 'Ad', group: 'beine' },
  bein_ganz: { label: 'Ganzes Bein', short: 'Be', group: 'beine' },
  brust_oben: { label: 'Brust oben', short: 'Bo', group: 'brust' },
  brust_mitte: { label: 'Brust mitte/unten', short: 'Br', group: 'brust' },
  latissimus: { label: 'Latissimus', short: 'La', group: 'ruecken' },
  oberer_ruecken: { label: 'Oberer Rücken/Trapez', short: 'Tr', group: 'ruecken' },
  unterer_ruecken: { label: 'Unterer Rücken', short: 'UR', group: 'ruecken' },
  schulter_vorne: { label: 'Vordere Schulter', short: 'Sv', group: 'schultern' },
  schulter_seite: { label: 'Seitliche Schulter', short: 'Ss', group: 'schultern' },
  schulter_hinten: { label: 'Hintere Schulter', short: 'Sh', group: 'schultern' },
  bizeps: { label: 'Bizeps', short: 'Bi', group: 'arme' },
  trizeps: { label: 'Trizeps', short: 'Tz', group: 'arme' },
  unterarme: { label: 'Unterarme', short: 'UA', group: 'arme' },
  bauch_gerade: { label: 'Gerade Bauchmuskeln', short: 'Ba', group: 'rumpf' },
  bauch_schraeg: { label: 'Schräge Bauchmuskeln', short: 'Sb', group: 'rumpf' },
  core: { label: 'Core/Stabilität', short: 'Co', group: 'rumpf' },
  ganzkoerper: { label: 'Ganzkörper/Cardio', short: 'GK', group: 'ganz' },
};

export const MUSCLE_ORDER = Object.keys(MUSCLES);

// Alte grobe Schlüssel (Schema 1) auf die neuen Gruppen abbilden. Gilt für eigene Übungen aus alten Ständen.
export const LEGACY_MUSCLES = {
  brust: 'brust_mitte',
  ruecken: 'latissimus',
  nacken: 'oberer_ruecken',
  schultern: 'schulter_vorne',
  bauch: 'bauch_gerade',
  abduktoren: 'adduktoren',
  cardio: 'ganzkoerper',
};

export function muscleKey(m) {
  if (typeof m !== 'string') return null;
  if (Object.prototype.hasOwnProperty.call(MUSCLES, m)) return m;
  return LEGACY_MUSCLES[m] || null;
}

// Alle Gruppen einer Übung, Hauptgruppe zuerst.
export function musclesOf(ex) {
  return ex ? [ex.muscle, ...(ex.secondary || [])].filter((m, i, a) => MUSCLES[m] && a.indexOf(m) === i) : [];
}

export const EQUIPMENT = {
  langhantel: 'Langhantel',
  kurzhantel: 'Kurzhantel',
  sz_stange: 'SZ-Stange',
  kettlebell: 'Kettlebell',
  maschine: 'Maschine',
  kabelzug: 'Kabelzug',
  multipresse: 'Multipresse',
  koerpergewicht: 'Körpergewicht',
  band: 'Band',
  medizinball: 'Medizinball',
  trx: 'TRX',
  cardiogeraet: 'Cardiogerät',
  sonstiges: 'Sonstiges',
};

export const TYPES = {
  weight: 'Gewicht × Wdh.',
  bodyweight: 'Körpergewicht',
  assisted: 'Mit Unterstützung',
  duration: 'Halten (Zeit)',
  cardio: 'Cardio',
};

export const SET_KINDS = {
  normal: { short: '', label: 'Arbeitssatz' },
  warmup: { short: 'A', label: 'Aufwärmsatz' },
  drop: { short: 'D', label: 'Dropsatz' },
  failure: { short: 'V', label: 'Bis Muskelversagen' },
};

export const GOALS = {
  muskelaufbau: 'Muskelaufbau',
  kraft: 'Maximalkraft',
  fitness: 'Fit und gesund',
  abnehmen: 'Fett verlieren',
};

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export const PLAN_COLORS = ['#F4B740', '#45D49A', '#6CC7F5', '#F27A8A', '#B79CFF', '#FF9A52'];
