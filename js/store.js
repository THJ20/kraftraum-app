// Zustand und Speicherung (localStorage). Alle Änderungen laufen über update().
import { EXERCISES } from './data/exercises.js';
import { isWork, parseNum } from './calc.js';
import { EQUIPMENT, TYPES, SET_KINDS, GOALS, muscleKey } from './data/meta.js';

export const STORAGE_KEY = 'kraftraum.v1';
export const SCHEMA = 2; // 2: feine Muskelgruppen, Einstellungen je Übung (Aufwärmsatz)

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function defaultState() {
  return {
    schema: SCHEMA,
    profile: {
      name: '',
      weight: 78,
      height: 178,
      age: 26,
      sex: 'm',
      goal: 'muskelaufbau',
      weeklyTarget: 3,
      restDefault: 90,
      sound: true,
      onboarded: false,
    },
    customExercises: [],
    exNotes: {}, // Notiz je Übung (Sitz, Geräteeinstellung), gilt in jedem Plan und Training
    exSettings: {}, // je Übung: { warmup: false } schaltet den Aufwärmsatz ab, ww = eigenes Aufwärmgewicht
    plans: [],
    history: [],
    active: null,
    bodyweight: [],
  };
}

// Importierte oder alte Stände Ebene für Ebene säubern: nur bekannte Felder, gültige Typen,
// ids nur aus Wortzeichen. Das hält kaputte Sicherungen und eingeschleustes HTML draußen.
const ID = /^[\w-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const arr = (a) => (Array.isArray(a) ? a : []);
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const id = (v) => (typeof v === 'string' && ID.test(v) ? v : null);
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d);
const pick = (v, obj, d) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(obj, v) ? v : d);
const VALS = ['w', 'r', 'sec', 'km'];

function val(v) {
  if (v === '' || v === null || v === undefined) return '';
  const n = parseNum(v);
  return n !== null && n >= 0 && n < 100000 ? n : '';
}

function cleanSetIn(x) {
  if (!isObj(x)) return null;
  const o = { kind: pick(x.kind, SET_KINDS, 'normal') };
  for (const k of VALS) if (k in x) o[k] = val(x[k]);
  if ('done' in x) o.done = x.done === true;
  if (x.m === true) o.m = true; // von Hand geändert: wird nicht mehr automatisch überschrieben
  if (isObj(x.target)) { o.target = {}; for (const k of VALS) o.target[k] = val(x.target[k]); }
  return o;
}

const sets = (a) => arr(a).map(cleanSetIn).filter(Boolean);

function cleanProfile(p, base) {
  p = isObj(p) ? p : {};
  return {
    name: str(p.name, 30),
    weight: num(p.weight, 30, 300, base.weight),
    height: num(p.height, 120, 230, base.height),
    age: num(p.age, 12, 99, base.age),
    sex: pick(p.sex, { m: 1, w: 1, d: 1 }, base.sex),
    goal: pick(p.goal, GOALS, base.goal),
    weeklyTarget: Math.round(num(p.weeklyTarget, 1, 7, base.weeklyTarget)),
    restDefault: Math.round(num(p.restDefault, 0, 600, base.restDefault)),
    sound: typeof p.sound === 'boolean' ? p.sound : base.sound,
    onboarded: p.onboarded === true,
  };
}

function cleanExercise(e) {
  if (!isObj(e) || !id(e.id) || !str(e.name)) return null;
  const o = {
    id: e.id, name: str(e.name, 80), variant: str(e.variant, 80),
    muscle: muscleKey(e.muscle) || 'ganzkoerper',
    secondary: [],
    equipment: pick(e.equipment, EQUIPMENT, 'sonstiges'),
    type: pick(e.type, TYPES, 'weight'),
    mechanic: e.mechanic === 'isolation' ? 'isolation' : 'compound',
    level: Math.round(num(e.level, 0, 3, 0)),
    cues: arr(e.cues).map((c) => str(c)).filter(Boolean).slice(0, 5),
  };
  o.secondary = [...new Set(arr(e.secondary).map(muscleKey).filter((m) => m && m !== o.muscle))].slice(0, 4);
  if (typeof e.met === 'number') o.met = num(e.met, 1, 25, 5);
  return o;
}

function cleanExSettings(raw) {
  const o = {};
  if (!isObj(raw)) return o;
  for (const [k, v] of Object.entries(raw)) {
    if (!id(k) || !isObj(v)) continue;
    const x = {};
    if (typeof v.warmup === 'boolean') x.warmup = v.warmup;
    const ww = num(v.ww, 0, 1000, null);
    if (ww !== null) x.ww = ww;
    if (Object.keys(x).length) o[k] = x;
  }
  return o;
}

function cleanPlan(p) {
  if (!isObj(p) || !id(p.id)) return null;
  const o = {
    id: p.id, name: str(p.name, 60) || 'Plan',
    color: typeof p.color === 'string' && HEX.test(p.color) ? p.color : null,
    days: [...new Set(arr(p.days).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))],
    notes: str(p.notes, 500),
    items: arr(p.items).filter((it) => isObj(it) && id(it.exId)).map((it) => ({
      exId: it.exId, rest: Math.round(num(it.rest, 0, 600, 90)), note: str(it.note), sets: sets(it.sets),
      ...(it.warmup === false ? { warmup: false } : {}), // so trainiert: kein automatischer Aufwärmsatz
    })),
  };
  if (id(p.program)) o.program = p.program;
  return o;
}

const PR_KINDS = { e1rm: 1, weight: 1, reps: 1, sec: 1, km: 1 };

function cleanSession(h, active = false) {
  if (!isObj(h) || !num(h.start, 1, 1e14, 0) || !Array.isArray(h.exercises)) return null;
  const o = {
    id: id(h.id) || uid(), planId: id(h.planId), name: str(h.name, 60) || 'Training',
    start: h.start, end: num(h.end, 1, 1e14, null), note: str(h.note, 1000),
    exercises: h.exercises.filter((e) => isObj(e) && id(e.exId)).map((e) => {
      const x = { exId: e.exId, note: str(e.note), sets: sets(e.sets) };
      if (id(e.from)) x.from = e.from; // ersetzt diese Übung
      if (active) { x.uid = id(e.uid) || uid(); x.rest = Math.round(num(e.rest, 0, 600, 90)); }
      else if (num(e.rest, 0, 600, null) !== null) x.rest = Math.round(e.rest);
      return x;
    }),
  };
  if (active) {
    const r = h.rest;
    o.end = null;
    o.rest = isObj(r) && num(r.until, 1, 1e14, 0) && id(r.exUid)
      ? { until: r.until, total: num(r.total, 0, 3600, 0), exUid: r.exUid, fired: r.fired === true } : null;
  } else if (Array.isArray(h.prs)) {
    o.prs = h.prs.filter((p) => isObj(p) && id(p.exId)).map((p) => ({
      exId: p.exId, kind: pick(p.kind, PR_KINDS, 'reps'), value: num(p.value, 0, 1e6, 0), prev: num(p.prev, 0, 1e6, 0), label: str(p.label, 60),
    }));
  }
  return o;
}

// Übungsnotizen säubern. Ältere Stände hatten Notizen nur im Plan oder im Training:
// beim ersten Laden daraus übernehmen, die jüngste gewinnt.
const NOTE_MAX = 300;
function cleanExNotes(raw) {
  const o = {};
  if (isObj(raw.exNotes)) {
    for (const [k, v] of Object.entries(raw.exNotes)) { const t = str(v, NOTE_MAX).trim(); if (id(k) && t) o[k] = t; }
    return o;
  }
  const take = (exId, note) => { const t = str(note, NOTE_MAX).trim(); if (id(exId) && t) o[exId] = t; };
  for (const p of arr(raw.plans)) if (isObj(p)) for (const it of arr(p.items)) if (isObj(it)) take(it.exId, it.note);
  const sessions = [...arr(raw.history), raw.active].filter((h) => isObj(h) && typeof h.start === 'number').sort((a, b) => a.start - b.start);
  for (const h of sessions) for (const e of arr(h.exercises)) if (isObj(e)) take(e.exId, e.note);
  return o;
}

export function exNote(st, exId) { return st?.exNotes?.[exId] || ''; }

export function setExNote(st, exId, text) {
  if (!st.exNotes) st.exNotes = {};
  const t = String(text ?? '').slice(0, NOTE_MAX).trim();
  if (t) st.exNotes[exId] = t; else delete st.exNotes[exId];
}

export function migrate(raw) {
  const base = defaultState();
  if (!isObj(raw)) return base;
  return {
    schema: SCHEMA,
    profile: cleanProfile(raw.profile, base.profile),
    customExercises: arr(raw.customExercises).map(cleanExercise).filter(Boolean),
    exNotes: cleanExNotes(raw),
    exSettings: cleanExSettings(raw.exSettings),
    plans: arr(raw.plans).map(cleanPlan).filter(Boolean),
    history: arr(raw.history).map((h) => cleanSession(h)).filter((h) => h && h.exercises),
    active: cleanSession(raw.active, true),
    bodyweight: arr(raw.bodyweight)
      .filter((b) => isObj(b) && typeof b.date === 'string' && DATE.test(b.date) && num(b.kg, 20, 400, null) !== null)
      .map((b) => ({ date: b.date, kg: b.kg })),
  };
}

let state = null;
const listeners = new Set();
let storage = typeof localStorage !== 'undefined' ? localStorage : null;
let saveError = null;

export function useStorage(st) { storage = st; state = null; }
export function onSaveError(fn) { saveError = fn; }

export function load() {
  let text = null, raw = null;
  try { text = storage?.getItem(STORAGE_KEY) || null; } catch { text = null; }
  try { raw = JSON.parse(text || 'null'); } catch {
    // Kaputten Stand nicht stillschweigend überschreiben, sondern beiseitelegen.
    try { storage?.setItem(`${STORAGE_KEY}.corrupt`, text); } catch { /* Speicher voll */ }
    raw = null;
  }
  state = migrate(raw);
  return state;
}

export function get() {
  return state || load();
}

export function save() {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch (e) {
    console.error('Speichern fehlgeschlagen', e);
    if (saveError) saveError(e);
    return false;
  }
}

// fn ändert den Zustand direkt. render=false für Eingaben, die kein Neuzeichnen brauchen.
export function update(fn, { render = true } = {}) {
  fn(get());
  save();
  if (render) for (const l of listeners) l(state);
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Gesamten Stand ersetzen (Import, Zurücksetzen). Der bisherige Stand bleibt unter .prev erhalten.
export function replaceState(next, { backup = false } = {}) {
  if (backup) { try { storage?.setItem(`${STORAGE_KEY}.prev`, JSON.stringify(get())); } catch { /* Speicher voll */ } }
  state = migrate(next);
  const ok = save();
  for (const l of listeners) l(state);
  return ok;
}

// Stand neu einlesen, wenn ein anderes Fenster (PWA und Safari-Tab) gespeichert hat.
export function reload() {
  load();
  for (const l of listeners) l(state);
}

// Übungen

const builtinMap = new Map(EXERCISES.map((e) => [e.id, e]));

export function allExercises() {
  return [...EXERCISES, ...get().customExercises];
}

export function exOf(id) {
  return builtinMap.get(id) || get().customExercises.find((e) => e.id === id) || null;
}

export function exName(ex) {
  if (!ex) return 'Unbekannte Übung';
  return ex.variant ? `${ex.name} (${ex.variant})` : ex.name;
}

// Sätze und Einheiten

export function newSet(ex, from = {}) {
  const s = { kind: from.kind || 'normal', done: false };
  if (!ex || ex.type === 'weight' || ex.type === 'bodyweight' || ex.type === 'assisted') { s.w = from.w ?? ''; s.r = from.r ?? ''; }
  if (ex && ex.type === 'duration') s.sec = from.sec ?? '';
  if (ex && ex.type === 'cardio') { s.sec = from.sec ?? ''; s.km = from.km ?? ''; }
  return s;
}

// Aufwärmsatz

const has = (v) => v !== undefined && v !== null && v !== '';

// Standard: jede Übung außer Cardio bekommt einen Aufwärmsatz, abschaltbar je Übung.
export function warmupOn(st, ex) {
  if (!ex || ex.type === 'cardio') return false;
  const v = st?.exSettings?.[ex.id]?.warmup;
  return typeof v === 'boolean' ? v : true;
}

export function exSetting(st, exId) {
  if (!st.exSettings) st.exSettings = {};
  if (!st.exSettings[exId]) st.exSettings[exId] = {};
  return st.exSettings[exId];
}

// Gewichtsvorschlag: etwa die Hälfte des Arbeitsgewichts, auf 2,5 kg gerundet (unter 10 kg auf 1 kg).
export function warmupWeight(work) {
  const w = parseNum(work);
  if (!w || w <= 0) return '';
  const half = w / 2;
  const step = half >= 10 ? 2.5 : 1;
  return Math.max(step, Math.round(half / step) * step);
}

// Vorschlag für den Aufwärmsatz aus dem ersten Arbeitssatz. ww = eigener gespeicherter Wert.
export function warmupSuggestion(ex, work = {}, ww) {
  const o = {};
  if (!ex) return o;
  const r = parseNum(work.r);
  if (ex.type === 'weight') { o.w = has(ww) ? ww : warmupWeight(work.w); o.r = 10; }
  else if (ex.type === 'bodyweight') { o.w = has(ww) ? ww : warmupWeight(work.w); o.r = r ? Math.max(5, Math.round(r / 2)) : 5; }
  else if (ex.type === 'assisted') { o.w = has(ww) ? ww : (parseNum(work.w) || ''); o.r = r ? Math.max(5, Math.round(r / 2)) : 5; }
  else if (ex.type === 'duration') { const s = parseNum(work.sec); o.sec = s ? Math.max(10, Math.round(s / 2 / 5) * 5) : 20; }
  return o;
}

// Sätze einer Übung an die Aufwärm-Einstellung anpassen: ein Aufwärmsatz oben, wenn an.
// Vorhandene Aufwärmsätze (z. B. aus dem Plan) bleiben, erledigte werden nie entfernt.
export function withWarmup(st, ex, sets) {
  if (!warmupOn(st, ex)) return sets.filter((s) => s.kind !== 'warmup' || s.done);
  if (sets.some((s) => s.kind === 'warmup')) return sets;
  return [{ ...newSet(ex, {}), kind: 'warmup' }, ...sets];
}

export function defaultSetsFor(ex) {
  if (!ex) return [];
  if (ex.type === 'cardio') return [newSet(ex, { sec: 1200 })];
  if (ex.type === 'duration') return [1, 2, 3].map(() => newSet(ex, { sec: 45 }));
  const reps = ex.mechanic === 'compound' ? 8 : 12;
  return [1, 2, 3].map(() => newSet(ex, { r: reps }));
}

// Plansätze für den Start. it.warmup === false: Plan wurde ohne Aufwärmsatz trainiert, dann keinen ergänzen.
function planSets(st, it) {
  const ex = exOf(it.exId);
  const list = it.sets.map((s) => ({ ...newSet(ex, {}), kind: s.kind || 'normal', target: { w: s.w ?? '', r: s.r ?? '', sec: s.sec ?? '', km: s.km ?? '' } }));
  return it.warmup === false && !list.some((s) => s.kind === 'warmup') ? list : withWarmup(st, ex, list);
}

export function sessionFromPlan(plan) {
  const st = get();
  return {
    id: uid(),
    planId: plan?.id || null,
    name: plan?.name || 'Freies Training',
    start: Date.now(),
    end: null,
    note: '',
    rest: null, // { until, total, exUid }
    exercises: (plan?.items || []).map((it) => ({
      uid: uid(),
      exId: it.exId,
      rest: it.rest ?? 90,
      note: it.note || '',
      // Planwerte sind Zielvorgaben: als Platzhalter, nicht als fertige Eingabe.
      sets: planSets(st, it),
    })),
  };
}

// Planeintrag mit genau den erledigten Sätzen, null ohne erledigten Arbeitssatz.
function itemFromSession(e) {
  const done = e.sets.filter((s) => s.done);
  if (!done.some(isWork)) return null;
  const it = { exId: e.exId, rest: e.rest ?? 90, note: e.note || '', sets: done.map(cleanSet) };
  if (!done.some((s) => s.kind === 'warmup')) it.warmup = false;
  return it;
}

export function planFromSession(session, name) {
  return {
    id: uid(),
    name: name || session.name,
    color: null,
    days: [],
    notes: '',
    items: session.exercises.map(itemFromSession).filter(Boolean),
  };
}

export function cleanSet(s) {
  const o = { kind: s.kind || 'normal' };
  for (const k of ['w', 'r', 'sec', 'km']) if (s[k] !== undefined && s[k] !== '') o[k] = s[k];
  return o;
}

// Abgeschlossene Einheit für die Historie: nur erledigte Sätze, Ziele entfernen.
export function finalizeSession(session, end = Date.now()) {
  return {
    id: session.id,
    planId: session.planId,
    name: session.name,
    start: session.start,
    end,
    note: session.note || '',
    exercises: session.exercises
      .map((e) => ({ exId: e.exId, note: e.note || '', ...(e.rest !== undefined ? { rest: e.rest } : {}), ...(e.from ? { from: e.from } : {}), sets: e.sets.filter((s) => s.done).map((s) => ({ ...cleanSet(s), done: true })) }))
      .filter((e) => e.sets.length),
  };
}

// Plan auf den Stand der Einheit bringen: genau die erledigten Sätze samt Anzahl und Pause.
// Ersetzte Übungen nehmen den Platz der alten ein, neue kommen ans Ende, nicht trainierte bleiben unverändert. Rückgabe: Zahl geänderter Übungen.
export function applySessionToPlan(plan, session) {
  let changed = 0;
  const used = new Set();
  for (const e of session.exercises) {
    const next = itemFromSession(e);
    if (!next) continue;
    const it = plan.items.find((x) => x.exId === e.exId && !used.has(x));
    // Ersetzt wird nur, wenn die alte Übung nicht selbst noch trainiert wurde.
    const old = !it && e.from && !session.exercises.some((x) => x.exId === e.from)
      ? plan.items.findIndex((x) => x.exId === e.from && !used.has(x)) : -1;
    if (old >= 0) { plan.items[old] = next; used.add(next); changed++; continue; }
    if (!it) { plan.items.push(next); used.add(next); changed++; continue; }
    used.add(it);
    const key = (x) => JSON.stringify([x.rest, x.warmup === false, x.sets.map((s) => [s.kind || 'normal', s.w ?? '', s.r ?? '', s.sec ?? '', s.km ?? ''])]);
    const before = key(it);
    it.sets = next.sets;
    if (e.rest !== undefined) it.rest = e.rest; // ältere Einheiten kennen keine Pause
    if (next.warmup === false) it.warmup = false; else delete it.warmup;
    if (key(it) !== before) changed++;
  }
  return changed;
}

// Vorlagen-Programm in Pläne umwandeln. Der dritte Wert ist Wdh., bei Halten/Cardio Sekunden.
export function plansFromProgram(program, colors = []) {
  return program.plans.map((p, i) => ({
    id: uid(),
    name: p.name,
    color: colors[i % (colors.length || 1)] || null,
    days: [...(p.days || [])],
    notes: '',
    program: program.id,
    items: p.items.map(([exId, sets, val, rest]) => {
      const ex = exOf(exId);
      const one = () => (ex && (ex.type === 'duration' || ex.type === 'cardio') ? { kind: 'normal', sec: val } : { kind: 'normal', r: val });
      return { exId, rest, note: '', sets: Array.from({ length: sets }, one) };
    }),
  }));
}

export function latestBodyweight() {
  const s = get();
  const bw = [...s.bodyweight].sort((a, b) => b.date.localeCompare(a.date))[0];
  return bw ? bw.kg : s.profile.weight;
}
