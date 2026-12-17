// Übungsbibliothek: Suche, Filter, Detail mit Bestwerten und Verlauf, eigene Übungen.
import * as store from '../store.js';
import { bests, e1rm, parseNum, isWork, fmt } from '../calc.js';
import { MUSCLES, EQUIPMENT, TYPES } from '../data/meta.js';
import { esc, icon, openSheet, closeSheet, confirmSheet, toast, relDay, dayMonth } from '../ui.js';
import { render as rerender } from '../app.js';
import { searchExercises, sortExercises, exRow, exBadge, muscleChips } from './picker.js';
import { setText } from './fields.js';
import { lineChart } from './charts.js';

const LEVELS = { 1: 'Einsteiger', 2: 'Fortgeschritten', 3: 'Profi' };
const st = { q: '', muscle: '', equip: '' };

function render(s) {
  const all = store.allExercises();
  const list = sortExercises(searchExercises(all, st.q, st.muscle, st.equip), st.muscle);
  const own = s.customExercises.length;
  return `
    <div class="topbar"><span class="spacer"></span>
      <button class="icon-btn" data-a="exc-new" aria-label="Eigene Übung anlegen">${icon('plus')}</button></div>
    <h1 class="large-title">Übungen</h1>
    <label class="search">${icon('search')}<input type="search" data-in="exs-q" data-fk="exs-q" placeholder="${all.length} Übungen durchsuchen" value="${esc(st.q)}" autocomplete="off" autocorrect="off"></label>
    ${muscleChips(st.muscle, 'data-a="exs-m" data-m')}
    <div class="chips scroll-x">
      <button class="chip ${!st.equip ? 'on' : ''}" data-a="exs-e" data-e="">Alle Geräte</button>
      ${Object.entries(EQUIPMENT).map(([k, l]) => `<button class="chip ${st.equip === k ? 'on' : ''}" data-a="exs-e" data-e="${k}">${esc(l)}</button>`).join('')}
    </div>
    <p class="muted" style="margin:4px 4px 10px;font-size:13px">${list.length} ${list.length === 1 ? 'Übung' : 'Übungen'}${own ? `, davon ${s.customExercises.filter((e) => list.includes(e)).length} eigene` : ''}</p>
    ${list.length ? `<div class="list">${list.map((e) => exRow(e, { action: 'ex-open', extra: icon('chevR', 'chev') })).join('')}</div>`
      : `<section class="empty"><h3>Nichts gefunden</h3><p>Leg die Übung einfach selbst an.</p><button class="btn primary block" data-a="exc-new">Eigene Übung anlegen</button></section>`}
  `;
}

// Bester Wert je Einheit für den Verlauf.
function series(history, ex) {
  const out = [];
  for (const h of [...history].sort((a, b) => a.start - b.start)) {
    const item = h.exercises.find((e) => e.exId === ex.id);
    const work = item ? item.sets.filter(isWork) : [];
    if (!work.length) continue;
    let v = 0;
    for (const s of work) {
      if (ex.type === 'weight') v = Math.max(v, e1rm(s.w, s.r));
      else if (ex.type === 'duration') v = Math.max(v, parseNum(s.sec) || 0);
      else if (ex.type === 'cardio') v = Math.max(v, parseNum(s.km) || (parseNum(s.sec) || 0) / 60);
      else v = Math.max(v, parseNum(s.r) || 0);
    }
    if (v > 0) out.push({ t: h.start, value: v, label: dayMonth.format(h.start), sets: work, name: h.name });
  }
  return out;
}

function metricLabel(ex) {
  return { weight: ['Geschätztes Maximum', 'kg'], duration: ['Längste Zeit', 's'], cardio: ['Beste Einheit', 'km'], bodyweight: ['Meiste Wdh.', 'Wdh.'], assisted: ['Meiste Wdh.', 'Wdh.'] }[ex.type] || ['', ''];
}

function bestTiles(ex, b) {
  const t = [];
  if (ex.type === 'weight' && !b.weight) t.push([b.reps, 'Wdh. bester Satz']);
  else if (ex.type === 'weight') t.push([fmt(b.e1rm), 'kg Max. geschätzt'], [fmt(b.weight), 'kg schwerster Satz'], [fmt(b.setVolume, 0), 'kg bester Satz']);
  if (ex.type === 'bodyweight') t.push([b.reps, 'Wdh. am Stück'], [b.weight ? `+${fmt(b.weight)}` : '0', 'kg Zusatz max.']);
  if (ex.type === 'assisted') t.push([b.reps, 'Wdh. am Stück']);
  if (ex.type === 'duration') t.push([b.sec, 'Sek. gehalten']);
  if (ex.type === 'cardio') t.push([fmt(b.km, 2), 'km weiteste'], [fmt(b.sec / 60, 0), 'Min. längste']);
  t.push([b.sessions, b.sessions === 1 ? 'Einheit' : 'Einheiten']);
  return `<div class="kv">${t.slice(0, 3).map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
}

export function openExercise(id) {
  const ex = store.exOf(id);
  if (!ex) { toast('Übung nicht gefunden'); return; }
  const s = store.get();
  const b = bests(s.history, ex.id, ex.type, store.latestBodyweight());
  const ser = series(s.history, ex);
  const [mLabel, mUnit] = metricLabel(ex);
  const usedInPlans = s.plans.filter((p) => p.items.some((it) => it.exId === ex.id));
  const isCustom = String(ex.id).startsWith('custom-');
  const tags = [
    MUSCLES[ex.muscle]?.label,
    ...(ex.secondary || []).map((m) => MUSCLES[m]?.label),
  ].filter(Boolean);

  const body = openSheet(`
    <div class="sheet-head"><span></span><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="exd-head">${exBadge(ex)}
      <div><h2>${esc(ex.name)}</h2>${ex.variant ? `<div class="muted">${esc(ex.variant)}</div>` : ''}</div></div>
    <div class="chips" style="flex-wrap:wrap">
      ${tags.map((t, i) => `<span class="tag ${i === 0 ? 'amber' : ''}">${esc(t)}</span>`).join('')}
      <span class="tag">${esc(EQUIPMENT[ex.equipment] || 'Sonstiges')}</span>
      ${ex.level ? `<span class="tag">${LEVELS[ex.level] || ''}</span>` : ''}
      <span class="tag">${esc(TYPES[ex.type] || '')}</span>
    </div>

    ${ex.cues && ex.cues.length ? `<h3 class="list-h" style="margin-top:20px">So geht's</h3><ol class="cues">${ex.cues.map((c) => `<li><span>${esc(c)}</span></li>`).join('')}</ol>` : ''}

    <h3 class="list-h" style="margin-top:22px">Deine Bestwerte</h3>
    ${b.sessions ? bestTiles(ex, b) : `<p class="empty-inline" style="padding:6px 4px 0">Noch nicht trainiert. Nach der ersten Einheit siehst du hier deine Bestwerte.</p>`}

    ${ser.length >= 2 ? `<div class="chart-card" style="margin-top:4px"><div class="chart-head"><h3>${esc(mLabel)}</h3>
      <span class="big">${fmt(ser[ser.length - 1].value, mUnit === 'km' ? 2 : 1)}<small>${esc(mUnit)}</small></span></div>
      <div class="chart-sub">je Einheit, letzte ${Math.min(ser.length, 20)}</div>
      ${lineChart(ser.slice(-20), { unit: mUnit, digits: mUnit === 'km' ? 2 : 1 })}</div>` : ''}

    ${ser.length ? `<h3 class="list-h" style="margin-top:22px">Letzte Einheiten</h3>
      ${ser.slice(-5).reverse().map((p) => `<div class="det-ex"><h4>${relDay(p.t)} <span class="muted" style="font-weight:400">${esc(p.name)}</span></h4>
        <div class="det-sets">${p.sets.map((x) => `<span>${esc(setText(ex, x))}</span>`).join('')}</div></div>`).join('')}` : ''}

    ${usedInPlans.length ? `<p class="muted" style="margin-top:18px;font-size:13px">In ${usedInPlans.map((p) => `„${esc(p.name)}“`).join(', ')}</p>` : ''}
    ${isCustom ? `<button class="btn quiet block" style="margin-top:18px" id="exd-del">${icon('trash')}Eigene Übung löschen</button>` : ''}
  `, { tall: true });

  const del = body.querySelector('#exd-del');
  if (del) del.onclick = async () => {
    const inHist = s.history.some((h) => h.exercises.some((e) => e.exId === ex.id));
    if (usedInPlans.length || inHist || s.active?.exercises.some((e) => e.exId === ex.id)) {
      toast('Wird noch in Plänen oder Trainings genutzt');
      return;
    }
    const ok = await confirmSheet({ title: `„${ex.name}“ löschen?`, ok: 'Löschen', danger: true });
    if (ok) store.update((x) => { x.customExercises = x.customExercises.filter((e) => e.id !== ex.id); });
  };
}

function openCustomForm(prefill = '') {
  const opts = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(typeof v === 'string' ? v : v.label)}</option>`).join('');
  const body = openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">Eigene Übung</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <label class="field"><span>Name</span><input class="input" id="exc-name" value="${esc(prefill)}" placeholder="z. B. Bankdrücken eng" autocomplete="off"></label>
    <label class="field"><span>Variante (optional)</span><input class="input" id="exc-var" placeholder="z. B. Kurzhantel" autocomplete="off"></label>
    <div class="grid2">
      <label class="field"><span>Haupt-Muskelgruppe</span><select class="select" id="exc-m">${opts(MUSCLES, 'brust_mitte')}</select></label>
      <label class="field"><span>Gerät</span><select class="select" id="exc-e">${opts(EQUIPMENT, 'maschine')}</select></label>
    </div>
    <label class="field"><span>Erfassung</span><select class="select" id="exc-t">${opts(TYPES, 'weight')}</select></label>
    <button class="btn primary block big" id="exc-save">Anlegen</button>`);
  const name = body.querySelector('#exc-name');
  setTimeout(() => name.focus(), 300);
  body.querySelector('#exc-save').onclick = () => {
    const n = name.value.trim();
    if (!n) { name.focus(); toast('Bitte einen Namen eingeben'); return; }
    const type = body.querySelector('#exc-t').value;
    const ex = {
      id: `custom-${store.uid()}`, name: n, variant: body.querySelector('#exc-var').value.trim(),
      muscle: body.querySelector('#exc-m').value, secondary: [], equipment: body.querySelector('#exc-e').value,
      type, mechanic: 'compound', level: 0, cues: [],
    };
    if (type === 'cardio') ex.met = 7;
    if (type === 'duration') ex.met = 3.8;
    store.update((x) => { x.customExercises.push(ex); });
    closeSheet();
    toast(`${icon('check')}„${esc(n)}“ angelegt`);
  };
}

const actions = {
  'exs-q': (el) => { st.q = el.value; rerender(); },
  'exs-m': (el) => { st.muscle = el.dataset.m; rerender(); },
  'exs-e': (el) => { st.equip = el.dataset.e; rerender(); },
  'exc-new': () => openCustomForm(st.q),
};

export default { render, actions };
