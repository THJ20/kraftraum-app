// Pläne: eigene Pläne, Vorlagen-Programme, Start.
import * as store from '../store.js';
import { planMinutes } from '../calc.js';
import { PROGRAMS } from '../data/templates.js';
import { MUSCLES, WEEKDAYS, PLAN_COLORS } from '../data/meta.js';
import { esc, icon, openSheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { go } from '../app.js';

export async function startPlan(plan) {
  const s = store.get();
  if (s.active) {
    const ok = await confirmSheet({ title: 'Training läuft schon', text: `„${s.active.name}“ ist noch offen. Verwerfen und neu starten?`, ok: 'Verwerfen und starten', danger: true, cancel: 'Zum laufenden Training' });
    if (!ok) { go('training'); return; }
  }
  store.update((st) => { st.active = store.sessionFromPlan(plan); }, { render: false });
  go('training');
}

export function planMuscles(plan) {
  const m = {};
  for (const it of plan.items) {
    const ex = store.exOf(it.exId);
    if (ex) m[ex.muscle] = (m[ex.muscle] || 0) + it.sets.filter((x) => x.kind !== 'warmup').length;
  }
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

function daysLabel(days) {
  if (!days || !days.length) return 'Kein fester Tag';
  return [...days].sort().map((d) => WEEKDAYS[d]).join(', ');
}

function render(s) {
  const plans = s.plans;
  return `
    <div class="topbar"><span class="spacer"></span>
      <button class="icon-btn" data-a="plan-new" aria-label="Neuer Plan">${icon('plus')}</button></div>
    <h1 class="large-title">Pläne</h1>
    ${plans.length ? plans.map((p) => {
      const ms = planMuscles(p).slice(0, 4);
      return `<article class="plan-card" style="--pc:${p.color || 'var(--amber)'}">
        <button class="icon-btn pc-edit" data-a="go" data-to="plan/${p.id}" aria-label="${esc(p.name)} bearbeiten">${icon('edit')}</button>
        <h3>${esc(p.name)}</h3>
        <div class="muted">${p.items.length} Übungen, ca. ${planMinutes(p, store.exOf)} Min., ${daysLabel(p.days)}</div>
        <div class="pc-muscles">${ms.map((m) => `<span class="tag">${esc(MUSCLES[m]?.label || m)}</span>`).join('')}</div>
        <div class="pc-foot"><button class="btn primary" data-a="plan-start" data-id="${p.id}" ${p.items.length ? '' : 'disabled'}>${icon('play')}Starten</button></div>
      </article>`;
    }).join('') : `<section class="empty"><h3>Noch kein Plan</h3><p>Starte mit einem Programm unten oder leg einen leeren Plan an und füge Übungen hinzu.</p>
      <button class="btn primary block" data-a="plan-new">Leeren Plan anlegen</button></section>`}

    <button class="btn ghost block section" data-a="free-start2">${icon('bolt')}Freies Training ohne Plan</button>

    <h2 class="sub-title">Programme</h2>
    <p class="muted" style="margin:-4px 0 14px">Fertige Wochenpläne. Sie landen als bearbeitbare Pläne in deiner Liste.</p>
    ${PROGRAMS.map((pr, i) => `<article class="prog-card ${i === 0 && !plans.length ? 'reco' : ''}">
      <h3>${esc(pr.name)}</h3>
      <p>${esc(pr.desc)}</p>
      <div class="tags">
        ${i === 0 && !plans.length ? `<span class="tag amber">${icon('sparkle')}Empfohlen zum Start</span>` : ''}
        <span class="tag">${icon('calendar')}${pr.perWeek}× pro Woche</span><span class="tag">${icon('timer')}ca. ${pr.minutes} Min.</span>
      </div>
      <button class="btn ghost block" data-a="prog-show" data-id="${pr.id}">Ansehen</button>
    </article>`).join('')}
  `;
}

function showProgram(id) {
  const pr = PROGRAMS.find((p) => p.id === id);
  if (!pr) return;
  const body = openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">${esc(pr.name)}</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <p class="muted" style="margin-bottom:16px">${esc(pr.desc)}</p>
    ${pr.plans.map((p) => `<h3 class="list-h">${esc(p.name)}${p.days.length ? `, ${daysLabel(p.days)}` : ''}</h3>
      <div class="list" style="margin-bottom:8px">${p.items.map(([exId, sets, val]) => {
        const ex = store.exOf(exId);
        const v = ex?.type === 'cardio' ? `${Math.round(val / 60)} Min.` : ex?.type === 'duration' ? `${sets} × ${val} s` : `${sets} × ${val}`;
        return `<div class="row"><div class="grow"><b>${esc(ex?.name || exId)}</b><small>${esc(ex?.variant || '')}</small></div><span class="val cond" style="font-size:18px">${v}</span></div>`;
      }).join('')}</div>`).join('')}
    <div style="position:sticky;bottom:0;padding-top:12px;background:linear-gradient(transparent,var(--ink-2) 30%)">
      <button class="btn primary block big" id="prog-add">Übernehmen</button></div>`, { tall: true });
  body.querySelector('#prog-add').onclick = () => {
    store.update((st) => {
      const used = st.plans.length;
      const colors = PLAN_COLORS.slice(used % PLAN_COLORS.length).concat(PLAN_COLORS);
      st.plans.push(...store.plansFromProgram(pr, colors));
    });
    closeSheet();
    toast(`${icon('check')}${pr.plans.length} ${pr.plans.length === 1 ? 'Plan' : 'Pläne'} übernommen`);
  };
}

const actions = {
  'plan-start': (el) => startPlan(store.get().plans.find((p) => p.id === el.dataset.id)),
  'free-start2': () => startPlan(null),
  'plan-new': () => {
    const id = store.uid();
    store.update((st) => { st.plans.push({ id, name: `Plan ${st.plans.length + 1}`, color: PLAN_COLORS[st.plans.length % PLAN_COLORS.length], days: [], notes: '', items: [] }); }, { render: false });
    go(`plan/${id}`);
  },
  'prog-show': (el) => showProgram(el.dataset.id),
};

export default { render, actions };
