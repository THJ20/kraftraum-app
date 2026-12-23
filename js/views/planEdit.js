// Plan bearbeiten: Name, Tage, Farbe, Übungen mit Zielsätzen und Pause.
import * as store from '../store.js';
import { planMinutes } from '../calc.js';
import { MUSCLES, WEEKDAYS, PLAN_COLORS } from '../data/meta.js';
import { esc, icon, confirmSheet, toast } from '../ui.js';
import { go } from '../app.js';
import { openPicker } from './picker.js';
import { fieldsFor, toInput, fromInput, numInput } from './fields.js';
import { startPlan } from './plans.js';
import { openExercise } from './exercises.js';

const planOf = (id) => store.get().plans.find((p) => p.id === id);

function render(s, [id]) {
  const p = planOf(id);
  if (!p) return `<div class="topbar"><button class="back-btn" data-a="go" data-to="plaene">${icon('chevL')}Pläne</button></div><p class="muted">Plan nicht gefunden.</p>`;
  return `
    <div class="topbar"><button class="back-btn" data-a="go" data-to="plaene">${icon('chevL')}Pläne</button><span class="spacer"></span>
      <button class="btn small primary" data-a="plan-start" data-id="${p.id}" ${p.items.length ? '' : 'disabled'}>${icon('play')}Starten</button></div>
    <input class="pe-name" value="${esc(p.name)}" placeholder="Name des Plans" data-in="pe-name" data-fk="pe-name" data-id="${p.id}" enterkeyhint="done" maxlength="40">
    <div class="field"><span>Trainingstage</span>
      <div class="days">${WEEKDAYS.map((d, i) => `<button class="${(p.days || []).includes(i) ? 'on' : ''}" data-a="pe-day" data-id="${p.id}" data-d="${i}" aria-pressed="${(p.days || []).includes(i)}">${d}</button>`).join('')}</div></div>
    <div class="field"><span>Farbe</span><div class="chips">${PLAN_COLORS.map((c) => `<button class="chip" style="width:34px;padding:0;background:${c};${p.color === c ? 'box-shadow:0 0 0 3px var(--ink),0 0 0 5px ' + c : ''}" data-a="pe-color" data-id="${p.id}" data-c="${c}" aria-label="Farbe ${c}"></button>`).join('')}</div></div>

    <h2 class="sub-title">Übungen <span class="muted cond" style="font-size:17px">${p.items.length ? `ca. ${planMinutes(p, store.exOf)} Min.` : ''}</span></h2>
    ${p.items.map((it, i) => item(s, p, it, i)).join('') || '<p class="muted" style="margin-bottom:12px">Noch leer. Füge die erste Übung hinzu.</p>'}
    <button class="btn ghost block" data-a="pe-add" data-id="${p.id}" style="margin-top:12px">${icon('plus')}Übung hinzufügen</button>

    <div class="field section"><span>Notizen zum Plan</span><textarea class="textarea" data-in="pe-notes" data-fk="pe-notes" data-id="${p.id}" placeholder="z. B. Ziel: Bankdrücken 80 kg bis März">${esc(p.notes || '')}</textarea></div>
    <div class="grid2 section">
      <button class="btn ghost" data-a="pe-dup" data-id="${p.id}">${icon('copy')}Duplizieren</button>
      <button class="btn danger" data-a="pe-del" data-id="${p.id}">${icon('trash')}Löschen</button>
    </div>`;
}

// Ein Arbeitssatz muss übrig bleiben.
const canDel = (it, j) => it.sets.some((x, i) => i !== j && x.kind !== 'warmup');

function item(s, p, it, i) {
  const ex = store.exOf(it.exId);
  const fs = fieldsFor(ex);
  const single = ex?.type === 'cardio';
  return `<div class="pe-item">
    <div class="pe-head">
      <button class="ex-badge m-${ex?.muscle}" data-a="ex-open" data-id="${esc(it.exId)}" aria-label="Übung ansehen">${esc(MUSCLES[ex?.muscle]?.short || '?')}</button>
      <div class="ex-txt"><b>${esc(ex?.name || 'Unbekannt')}</b><small>${esc([ex?.variant, MUSCLES[ex?.muscle]?.label].filter(Boolean).join(', '))}</small></div>
      <div class="pe-tools">
        <button class="icon-btn" data-a="pe-move" data-id="${p.id}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled style="opacity:.3"' : ''} aria-label="Nach oben">${icon('up')}</button>
        <button class="icon-btn" data-a="pe-move" data-id="${p.id}" data-i="${i}" data-dir="1" ${i === p.items.length - 1 ? 'disabled style="opacity:.3"' : ''} aria-label="Nach unten">${icon('down')}</button>
        <button class="icon-btn" data-a="pe-remove" data-id="${p.id}" data-i="${i}" aria-label="Entfernen">${icon('trash')}</button>
      </div>
    </div>
    <div class="pe-sets">
      ${it.sets.map((s, j) => `<div class="pe-set" style="${fs.length === 1 ? 'grid-template-columns:28px 2fr 34px' : ''}">
        ${s.kind === 'warmup' ? `<span class="idx warm" role="img" aria-label="Aufwärmsatz">${icon('flame')}</span>` : `<span class="idx">${it.sets.slice(0, j + 1).filter((x) => x.kind !== 'warmup').length}</span>`}
        ${fs.map((f) => numInput(f, toInput(f, s[f.k]), `data-in="pe-val" data-fk="pe-${i}-${j}-${f.k}" data-id="${p.id}" data-i="${i}" data-j="${j}" data-k="${f.k}"`, f.k === 'w' ? '0' : '')).join('')}
        <button class="icon-btn plain" data-a="pe-set-del" data-id="${p.id}" data-i="${i}" data-j="${j}" aria-label="Satz entfernen" ${canDel(it, j) ? '' : 'disabled style="opacity:.25"'}>${icon('minus')}</button>
      </div>`).join('')}
    </div>
    <textarea class="textarea pe-note" rows="1" maxlength="300" data-in="pe-exnote" data-fk="pe-note-${i}" data-ex="${esc(it.exId)}" placeholder="Notiz zur Übung, z. B. Sitz Stufe 4" aria-label="Notiz zur Übung">${esc(store.exNote(s, it.exId))}</textarea>
    <div class="pe-foot">
      ${single ? '<span></span>' : `<button class="btn small ghost" data-a="pe-set-add" data-id="${p.id}" data-i="${i}">${icon('plus')}Satz</button>`}
      ${single ? '' : `<div class="rest">${icon('timer')}Pause
        <div class="stepper"><button data-a="pe-rest" data-id="${p.id}" data-i="${i}" data-d="-15" aria-label="Pause kürzer">${icon('minus')}</button>
        <span class="num" style="font-size:18px;min-width:44px">${it.rest ?? 90}s</span>
        <button data-a="pe-rest" data-id="${p.id}" data-i="${i}" data-d="15" aria-label="Pause länger">${icon('plus')}</button></div></div>`}
    </div>
  </div>`;
}

const withPlan = (el, fn, opts) => store.update((s) => { const p = s.plans.find((x) => x.id === el.dataset.id); if (p) fn(p, s); }, opts);

const actions = {
  'pe-name': (el) => withPlan(el, (p) => { p.name = el.value; }, { render: false }),
  'pe-exnote': (el) => store.update((s) => { store.setExNote(s, el.dataset.ex, el.value); }, { render: false }),
  'pe-notes': (el) => withPlan(el, (p) => { p.notes = el.value; }, { render: false }),
  'pe-day': (el) => withPlan(el, (p) => {
    const d = +el.dataset.d;
    p.days = (p.days || []).includes(d) ? p.days.filter((x) => x !== d) : [...(p.days || []), d].sort();
  }),
  'pe-color': (el) => withPlan(el, (p) => { p.color = el.dataset.c; }),
  'pe-val': (el) => withPlan(el, (p) => {
    const it = p.items[+el.dataset.i];
    const f = fieldsFor(store.exOf(it.exId)).find((x) => x.k === el.dataset.k);
    it.sets[+el.dataset.j][el.dataset.k] = fromInput(f, el.value);
  }, { render: false }),
  'pe-set-add': (el) => withPlan(el, (p) => { const it = p.items[+el.dataset.i]; const last = it.sets[it.sets.length - 1]; it.sets.push(last && last.kind !== 'warmup' ? { ...last } : { kind: 'normal' }); }),
  'pe-set-del': (el) => withPlan(el, (p) => { const it = p.items[+el.dataset.i]; const j = +el.dataset.j; if (!canDel(it, j)) return; const [x] = it.sets.splice(j, 1); if (x.kind === 'warmup') it.warmup = false; }),
  'pe-rest': (el) => withPlan(el, (p) => { const it = p.items[+el.dataset.i]; it.rest = Math.max(0, Math.min(600, (it.rest ?? 90) + +el.dataset.d)); }),
  'pe-move': (el) => withPlan(el, (p) => {
    const i = +el.dataset.i, j = i + +el.dataset.dir;
    if (j < 0 || j >= p.items.length) return;
    [p.items[i], p.items[j]] = [p.items[j], p.items[i]];
  }),
  'pe-remove': (el) => withPlan(el, (p) => { p.items.splice(+el.dataset.i, 1); }),
  'pe-add': (el) => openPicker({
    onPick: (ids) => withPlan(el, (p, s) => {
      for (const exId of ids) {
        const ex = store.exOf(exId);
        p.items.push({ exId, rest: ex?.mechanic === 'compound' ? Math.max(s.profile.restDefault, 120) : s.profile.restDefault, note: '', sets: store.defaultSetsFor(ex).map(store.cleanSet) });
      }
    }),
  }),
  'pe-dup': (el) => {
    const src = planOf(el.dataset.id);
    if (!src) return;
    const id = store.uid();
    store.update((s) => { s.plans.push({ ...structuredClone(src), id, name: `${src.name} (Kopie)`, days: [] }); }, { render: false });
    go(`plan/${id}`, { replace: true });
    toast(`${icon('copy')}Plan dupliziert`);
  },
  'pe-del': async (el) => {
    const p = planOf(el.dataset.id);
    const ok = await confirmSheet({ title: `„${p.name}“ löschen?`, text: 'Der Plan verschwindet. Bereits absolvierte Trainings bleiben im Verlauf.', ok: 'Plan löschen', danger: true });
    if (!ok) return;
    store.update((s) => { s.plans = s.plans.filter((x) => x.id !== p.id); }, { render: false });
    go('plaene', { replace: true });
  },
  'ex-open': (el) => openExercise(el.dataset.id),
};

export default { render, actions };
