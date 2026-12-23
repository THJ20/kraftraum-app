// Reine Rechenfunktionen ohne DOM. Getestet in tests/calc.test.mjs.

export const STRENGTH_MET = 5.0; // Krafttraining, mittlere bis hohe Intensität (Compendium 02050/02054)
const MIN_PER_STRENGTH_SET = 4; // Obergrenze Zeit je Satz inkl. Pause, schützt vor vergessenem "Beenden"

export function parseNum(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let t = String(v).trim();
  // "1.234,5" (deutsch mit Tausenderpunkt): erst Punkte weg, dann Komma als Dezimaltrenner.
  if (t.includes('.') && t.includes(',')) t = t.replace(/\./g, '');
  const n = parseFloat(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function round(n, step = 0.5) {
  return Math.round(n / step) * step;
}

// Geschätztes 1-Wiederholungs-Maximum nach Epley. Über 12 Wdh. ungenau, deshalb gedeckelt.
export function e1rm(w, r) {
  w = parseNum(w); r = parseNum(r);
  if (!w || !r || w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  return w * (1 + Math.min(r, 12) / 30);
}

export function isDone(set) {
  return !!set && set.done === true;
}

export function isWork(set) {
  return isDone(set) && set.kind !== 'warmup';
}

// Bewegtes Gewicht eines Satzes in kg.
export function setVolume(set, ex, bw = 75) {
  if (!isDone(set) || !ex) return 0;
  const r = parseNum(set.r) || 0;
  const w = parseNum(set.w) || 0;
  switch (ex.type) {
    case 'weight': return w * r;
    case 'bodyweight': return (bw + w) * r;
    case 'assisted': return Math.max(0, bw - w) * r;
    default: return 0;
  }
}

export function sessionMinutes(session) {
  if (!session) return 0;
  const end = session.end || Date.now();
  return Math.max(0, (end - session.start) / 60000);
}

// Kennzahlen einer Einheit. exOf(id) liefert die Übung.
// Aufwärmsätze zählen nicht zu Sätzen, Volumen und Wiederholungen, wohl aber zur Trainingszeit (kcal).
export function sessionStats(session, exOf, bw = 75) {
  let volume = 0, sets = 0, strengthSets = 0, cardioMin = 0, cardioKcal = 0, reps = 0;
  for (const item of session.exercises || []) {
    const ex = exOf(item.exId);
    if (!ex) continue;
    for (const s of item.sets) {
      if (!isDone(s)) continue;
      const work = isWork(s);
      if (work) sets++;
      if (ex.type === 'cardio') {
        const min = (parseNum(s.sec) || 0) / 60;
        cardioMin += min;
        cardioKcal += (ex.met || 7) * bw * (min / 60);
      } else {
        strengthSets++;
        if (!work) continue;
        volume += setVolume(s, ex, bw);
        reps += parseNum(s.r) || 0;
      }
    }
  }
  const total = sessionMinutes(session);
  const strengthMin = strengthSets ? Math.min(Math.max(0, total - cardioMin), strengthSets * MIN_PER_STRENGTH_SET) : 0;
  const kcal = STRENGTH_MET * bw * (strengthMin / 60) + cardioKcal;
  return { volume: Math.round(volume), sets, reps, cardioMin, kcal: Math.round(kcal), minutes: total };
}

// Bestwerte einer Übung über die Historie.
export function bests(history, exId, exType, bw = 75) {
  const b = { e1rm: 0, weight: 0, reps: 0, setVolume: 0, sec: 0, km: 0, sessions: 0, last: null };
  for (const h of history) {
    const item = h.exercises.find((e) => e.exId === exId);
    if (!item) continue;
    const work = item.sets.filter(isWork);
    if (!work.length) continue;
    b.sessions++;
    if (!b.last || h.start > b.last) b.last = h.start;
    for (const s of work) {
      const w = parseNum(s.w) || 0, r = parseNum(s.r) || 0;
      if (exType === 'weight') {
        b.e1rm = Math.max(b.e1rm, e1rm(w, r));
        b.weight = Math.max(b.weight, w);
        b.setVolume = Math.max(b.setVolume, w * r);
        b.reps = Math.max(b.reps, r);
      }
      if (exType === 'bodyweight') { b.reps = Math.max(b.reps, r); b.weight = Math.max(b.weight, w); }
      if (exType === 'assisted') b.reps = Math.max(b.reps, r);
      if (exType === 'duration') b.sec = Math.max(b.sec, parseNum(s.sec) || 0);
      if (exType === 'cardio') { b.sec = Math.max(b.sec, parseNum(s.sec) || 0); b.km = Math.max(b.km, parseNum(s.km) || 0); }
    }
  }
  return b;
}

// Ist dieser einzelne Satz ein neuer Rekord gegenüber der Historie?
export function setIsPR(set, ex, history) {
  if (!isWork(set) || !ex) return false;
  const b = bests(history, ex.id, ex.type);
  if (!b.sessions) return false;
  const w = parseNum(set.w) || 0, r = parseNum(set.r) || 0;
  switch (ex.type) {
    case 'weight': return e1rm(w, r) > b.e1rm + 0.01 || w > b.weight;
    case 'bodyweight':
    case 'assisted': return r > b.reps;
    case 'duration': return (parseNum(set.sec) || 0) > b.sec;
    case 'cardio': return (parseNum(set.km) || 0) > b.km && b.km > 0;
    default: return false;
  }
}

// Rekorde einer abgeschlossenen Einheit gegenüber der Historie davor.
export function detectPRs(session, history, exOf) {
  const prs = [];
  for (const item of session.exercises) {
    const ex = exOf(item.exId);
    if (!ex) continue;
    const before = bests(history, ex.id, ex.type);
    if (!before.sessions) continue;
    const now = bests([session], ex.id, ex.type);
    if (!now.sessions) continue;
    const push = (kind, value, prev, label) => prs.push({ exId: ex.id, kind, value, prev, label });
    if (ex.type === 'weight') {
      if (now.e1rm > before.e1rm + 0.01) push('e1rm', now.e1rm, before.e1rm, 'Geschätztes Maximum');
      else if (now.weight > before.weight) push('weight', now.weight, before.weight, 'Höchstes Gewicht');
    } else if (ex.type === 'bodyweight' || ex.type === 'assisted') {
      if (now.reps > before.reps) push('reps', now.reps, before.reps, 'Meiste Wiederholungen');
    } else if (ex.type === 'duration') {
      if (now.sec > before.sec) push('sec', now.sec, before.sec, 'Längste Zeit');
    } else if (ex.type === 'cardio') {
      if (now.km > before.km && before.km > 0) push('km', now.km, before.km, 'Weiteste Distanz');
    }
  }
  return prs;
}

// Sätze der letzten Einheit mit dieser Übung (für die Spalte "Zuletzt").
export function previousSets(history, exId) {
  let best = null;
  for (const h of history) {
    if (best && h.start <= best.start) continue;
    const item = h.exercises.find((e) => e.exId === exId && e.sets.some(isDone));
    if (item) best = { start: h.start, sets: item.sets.filter(isDone) };
  }
  return best ? best.sets : [];
}

// Montag der Woche als Datum 00:00 lokal.
export function weekStart(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const wd = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - wd);
  return d.getTime();
}

export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Werte je Woche, älteste zuerst. fn(sessionsDerWoche) -> Zahl.
export function weekly(history, weeks, fn, now = Date.now()) {
  const out = [];
  let ws = weekStart(now);
  const starts = [];
  for (let i = 0; i < weeks; i++) { starts.unshift(ws); ws = shiftWeek(ws, -1); }
  for (const s of starts) {
    const e = shiftWeek(s, 1);
    const list = history.filter((h) => h.start >= s && h.start < e);
    out.push({ week: s, value: fn(list) });
  }
  return out;
}

export function shiftWeek(ts, n) {
  const d = new Date(ts);
  d.setDate(d.getDate() + 7 * n);
  return d.getTime();
}

// Wochen in Folge mit erreichtem Wochenziel. Die laufende Woche zählt, sobald sie erreicht ist,
// und bricht die Serie nicht, solange sie noch läuft.
export function weekStreak(history, target, now = Date.now()) {
  if (!target) return 0;
  let ws = weekStart(now);
  const count = (s) => history.filter((h) => h.start >= s && h.start < shiftWeek(s, 1)).length;
  let streak = count(ws) >= target ? 1 : 0;
  ws = shiftWeek(ws, -1);
  for (let i = 0; i < 520; i++) {
    if (count(ws) >= target) { streak++; ws = shiftWeek(ws, -1); } else break;
  }
  return streak;
}

// Arbeitssätze je Muskel (Hauptmuskel 1, Nebenmuskel 0,5).
export function muscleSets(history, exOf, since = 0) {
  const m = {};
  for (const h of history) {
    if (h.start < since) continue;
    for (const item of h.exercises) {
      const ex = exOf(item.exId);
      if (!ex || ex.type === 'cardio') continue;
      const n = item.sets.filter(isWork).length;
      if (!n) continue;
      m[ex.muscle] = (m[ex.muscle] || 0) + n;
      for (const s of ex.secondary || []) m[s] = (m[s] || 0) + n * 0.5;
    }
  }
  return m;
}

// Welcher Plan ist heute dran? Erst Wochentag, sonst der am längsten nicht trainierte.
export function suggestPlan(plans, history, now = Date.now()) {
  if (!plans.length) return null;
  const wd = (new Date(now).getDay() + 6) % 7;
  const lastDone = (p) => history.filter((h) => h.planId === p.id).reduce((a, h) => Math.max(a, h.start), 0);
  const today = plans.filter((p) => (p.days || []).includes(wd));
  const doneToday = (p) => lastDone(p) >= new Date(now).setHours(0, 0, 0, 0);
  const pick = today.find((p) => !doneToday(p));
  if (pick) return { plan: pick, reason: 'today' };
  const sorted = [...plans].sort((a, b) => lastDone(a) - lastDone(b));
  return { plan: sorted[0], reason: 'rotation' };
}

// Geschätzte Dauer eines Plans in Minuten.
export function planMinutes(plan, exOf) {
  let sec = 0;
  for (const it of plan.items) {
    const ex = exOf(it.exId);
    for (const s of it.sets) {
      if (ex && ex.type === 'cardio') sec += (parseNum(s.sec) || 600);
      else sec += 40 + (it.rest ?? 90);
    }
  }
  return Math.max(5, Math.round(sec / 60 / 5) * 5);
}

const formatters = new Map();

export function fmt(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  let f = formatters.get(digits);
  if (!f) { f = new Intl.NumberFormat('de-DE', { maximumFractionDigits: digits }); formatters.set(digits, f); }
  return f.format(n);
}

export function fmtTons(kg) {
  if (kg >= 10000) return `${fmt(kg / 1000)} t`;
  return `${fmt(kg, 0)} kg`;
}

export function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0'), ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtMinutes(min) {
  min = Math.round(min);
  if (min < 60) return `${min} Min.`;
  return `${Math.floor(min / 60)} Std. ${min % 60 ? `${min % 60} Min.` : ''}`.trim();
}
