// Fortschritt: Wochen-Charts, Muskelverteilung, Kalender, Körpergewicht, Rekorde, Verlauf, Einheit im Detail.
import * as store from '../store.js';
import { weekly, sessionStats, muscleSets, weekStart, shiftWeek, dayKey, bests, fmt, parseNum } from '../calc.js';
import { MUSCLES } from '../data/meta.js';
import { esc, icon, openSheet, closeSheet, confirmSheet, toast, relDay, dayMonth, shortDate, timeFmt, dateFmt, weekdayShort } from '../ui.js';
import { render as rerender, go } from '../app.js';
import { setText } from './fields.js';
import { barChart, lineChart } from './charts.js';
import { startPlan } from './plans.js';
import { prValue } from './home.js';
import { updatePlan, savePlan } from './summary.js';

const PERIODS = { 4: '4 Wochen', 13: '3 Monate', 52: '12 Monate' };
let period = 13;
let histLimit = 15;
let showAllRecords = false;

function weekLabel(ts) { return shortDate.format(ts).replace(/\.$/, ''); }

function heatmap(history) {
  const weeks = 16;
  const mins = {};
  for (const h of history) {
    const k = dayKey(h.start);
    mins[k] = (mins[k] || 0) + Math.max(1, ((h.end || h.start) - h.start) / 60000);
  }
  const now = Date.now();
  const today = dayKey(now);
  let ws = shiftWeek(weekStart(now), -(weeks - 1));
  const cells = [];
  let active = 0;
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const t = new Date(ws); t.setDate(t.getDate() + d);
      const k = dayKey(t);
      const m = mins[k] || 0;
      if (m) active++;
      const fut = t.getTime() > now && k !== today;
      const lvl = fut ? 'fut' : m >= 60 ? 'l3' : m >= 30 ? 'l2' : m > 0 ? 'l1' : '';
      cells.push(`<i class="${lvl}" title="${dayMonth.format(t)}${m ? `, ${Math.round(m)} Min.` : ''}"></i>`);
    }
    ws = shiftWeek(ws, 1);
  }
  return { html: `<div class="heat" style="grid-template-columns:repeat(${weeks},1fr)">${cells.join('')}</div>`, active };
}

function recordRows(s) {
  const ids = [];
  for (const h of [...s.history].sort((a, b) => b.start - a.start)) for (const e of h.exercises) if (!ids.includes(e.exId)) ids.push(e.exId);
  const rows = [];
  for (const id of ids) {
    const ex = store.exOf(id);
    if (!ex) continue;
    const b = bests(s.history, id, ex.type);
    if (!b.sessions) continue;
    let val = '', sub = '';
    if (ex.type === 'weight' && b.weight > 0) { val = `${fmt(b.e1rm)} kg`; sub = `Max. geschätzt, schwerster Satz ${fmt(b.weight)} kg`; }
    else if (ex.type === 'weight') { val = `${b.reps} Wdh.`; sub = 'noch ohne Gewicht'; }
    else if (ex.type === 'bodyweight' || ex.type === 'assisted') { val = `${b.reps} Wdh.`; sub = b.weight && ex.type === 'bodyweight' ? `bis +${fmt(b.weight)} kg` : 'am Stück'; }
    else if (ex.type === 'duration') { val = `${b.sec} s`; sub = 'längste Zeit'; }
    else if (ex.type === 'cardio') { val = b.km ? `${fmt(b.km, 2)} km` : `${fmt(b.sec / 60, 0)} Min.`; sub = b.km ? `längste Einheit ${fmt(b.sec / 60, 0)} Min.` : 'längste Einheit'; }
    rows.push(`<button class="row" data-a="ex-open" data-id="${esc(id)}"><span class="ex-badge m-${ex.muscle}">${esc(MUSCLES[ex.muscle]?.short || '?')}</span>
      <div class="grow ex-txt"><b>${esc(ex.name)}</b><small>${esc(sub)}, ${b.sessions}× trainiert</small></div><span class="num" style="font:700 19px var(--cond)">${val}</span></button>`);
  }
  return rows;
}

function render(s) {
  const bw = store.latestBodyweight();
  const target = s.profile.weeklyTarget || 3;
  const since = shiftWeek(weekStart(Date.now()), -(period - 1));
  const inPeriod = s.history.filter((h) => h.start >= since);

  if (!s.history.length) {
    return `<h1 class="large-title">Fortschritt</h1>
      <section class="empty"><h3>Hier wächst dein Fortschritt</h3><p>Nach dem ersten Training siehst du Wochen, Kalorien, bewegtes Gewicht, Rekorde und welche Muskeln du trainierst.</p>
      <button class="btn primary block" data-a="go" data-to="heute">Zum Training</button></section>
      ${bodyweightCard(s)}`;
  }

  const statsOf = (list) => list.map((h) => sessionStats(h, store.exOf, bw));
  const all = statsOf(inPeriod);
  const sum = (k) => all.reduce((a, x) => a + x[k], 0);
  const wk = weekly(s.history, period, (l) => l.length).map((p) => ({ ...p, label: weekLabel(p.week) }));
  const kc = weekly(s.history, period, (l) => statsOf(l).reduce((a, x) => a + x.kcal, 0)).map((p) => ({ ...p, label: weekLabel(p.week) }));
  const vol = weekly(s.history, period, (l) => statsOf(l).reduce((a, x) => a + x.volume, 0) / 1000).map((p) => ({ ...p, label: weekLabel(p.week) }));
  const hit = wk.filter((p) => p.value >= target).length;
  const ms = muscleSets(s.history, store.exOf, since);
  const msList = Object.entries(ms).filter(([k]) => MUSCLES[k]).sort((a, b) => b[1] - a[1]);
  const msMax = Math.max(1, ...msList.map(([, v]) => v));
  const heat = heatmap(s.history);
  const recs = recordRows(s);
  const hist = [...s.history].sort((a, b) => b.start - a.start);

  return `
    <h1 class="large-title">Fortschritt</h1>
    <div class="seg" role="tablist">${Object.entries(PERIODS).map(([k, l]) => `<button class="${+k === period ? 'on' : ''}" data-a="pg-period" data-p="${k}">${l}</button>`).join('')}</div>

    <div class="stats" style="margin-top:14px">
      <div class="stat"><b>${inPeriod.length}</b><span>Trainings</span></div>
      <div class="stat"><b>${fmt(sum('kcal'), 0)}</b><span>kcal geschätzt</span></div>
      <div class="stat">${sum('minutes') >= 60 ? `<b>${fmt(sum('minutes') / 60)}<small>h</small></b><span>trainiert</span>` : `<b>${Math.round(sum('minutes'))}</b><span>Minuten</span>`}</div>
    </div>

    <div class="chart-card section">
      <div class="chart-head"><h3>Trainings pro Woche</h3><span class="big">${hit}<small>/${period} im Ziel</small></span></div>
      <div class="chart-sub">Wochen mit mindestens ${target} Trainings (gestrichelte Linie)</div>
      ${barChart(wk, { target, hit: (p) => p.value >= target, unit: 'Trainings' })}
    </div>
    <div class="chart-card">
      <div class="chart-head"><h3>Kalorien pro Woche</h3><span class="big">${fmt(kc[kc.length - 1].value, 0)}<small>kcal</small></span></div>
      <div class="chart-sub">diese Woche, Schätzung über MET und Körpergewicht</div>
      ${barChart(kc, { unit: 'kcal' })}
    </div>
    <div class="chart-card">
      <div class="chart-head"><h3>Bewegtes Gewicht</h3><span class="big">${fmt(vol[vol.length - 1].value)}<small>t</small></span></div>
      <div class="chart-sub">diese Woche, alle Arbeitssätze</div>
      ${barChart(vol, { unit: 't', digits: 1 })}
    </div>

    <h2 class="sub-title">Muskeln <small class="muted" style="font:400 13px var(--text)">Arbeitssätze, ${PERIODS[period]}</small></h2>
    <div class="card">${msList.length ? msList.slice(0, 10).map(([m, v]) => `<div class="mbar m-${m}"><span>${esc(MUSCLES[m]?.label || m)}</span>
      <span class="track"><i style="width:${(v / msMax) * 100}%"></i></span><span class="n">${fmt(v, 0)}</span></div>`).join('') : '<p class="muted">Keine Kraftsätze im Zeitraum.</p>'}</div>

    <h2 class="sub-title">Kalender <small class="muted" style="font:400 13px var(--text)">${heat.active} Trainingstage in 16 Wochen</small></h2>
    <div class="card">${heat.html}<div class="heat-legend"><span>vor 16 Wochen</span><span>heute</span></div></div>

    ${bodyweightCard(s)}

    ${recs.length ? `<h2 class="sub-title">Bestwerte je Übung</h2>
      <div class="list">${(showAllRecords ? recs : recs.slice(0, 6)).join('')}</div>
      ${recs.length > 6 ? `<button class="btn quiet block" style="margin-top:8px" data-a="pg-recs">${showAllRecords ? 'Weniger zeigen' : `Alle ${recs.length} zeigen`}</button>` : ''}` : ''}

    <h2 class="sub-title">Verlauf</h2>
    <div class="list">${hist.slice(0, histLimit).map((h) => {
      const x = sessionStats(h, store.exOf, bw);
      const d = new Date(h.start);
      return `<button class="hist-row" data-a="hist-open" data-id="${h.id}">
        <span class="hist-date"><b>${d.getDate()}</b><span>${weekdayShort.format(d)}</span></span>
        <span class="grow ex-txt" style="flex:1;min-width:0"><b>${esc(h.name)}</b><small>${relDay(h.start)}, ${Math.round(x.minutes)} Min., ${x.sets} Sätze, ${x.kcal} kcal</small></span>
        ${(h.prs || []).length ? `<span class="tag amber">${icon('trophy')}${h.prs.length}</span>` : ''}${icon('chevR', 'chev')}</button>`;
    }).join('')}</div>
    ${hist.length > histLimit ? `<button class="btn quiet block" style="margin-top:8px" data-a="pg-more">Ältere zeigen</button>` : ''}
  `;
}

function bodyweightCard(s) {
  const pts = [...s.bodyweight].sort((a, b) => a.date.localeCompare(b.date)).slice(-30)
    .map((b) => { const t = new Date(`${b.date}T12:00:00`).getTime(); return { t, value: b.kg, label: dayMonth.format(t) }; });
  const last = pts[pts.length - 1];
  const diff = pts.length >= 2 ? last.value - pts[0].value : 0;
  return `<div class="chart-card section">
    <div class="chart-head"><h3>Körpergewicht</h3><span class="big">${fmt(last ? last.value : s.profile.weight)}<small>kg</small></span></div>
    <div class="chart-sub">${pts.length >= 2 ? `${diff > 0 ? '+' : ''}${fmt(diff)} kg seit ${pts[0].label}` : 'Trag dein Gewicht ab und zu ein, dann rechnen auch die Kalorien genauer.'}</div>
    ${lineChart(pts, { unit: 'kg' })}
    <button class="btn ghost block" style="margin-top:12px" data-a="bw-add">${icon('scale')}Gewicht eintragen</button>
  </div>`;
}

function openBodyweight() {
  const s = store.get();
  const today = dayKey(Date.now());
  const body = openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">Gewicht eintragen</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="grid2">
      <label class="field"><span>Gewicht in kg</span><input class="input" id="bw-kg" inputmode="decimal" value="${fmt(store.latestBodyweight())}" autocomplete="off"></label>
      <label class="field"><span>Datum</span><input class="input" id="bw-date" type="date" value="${today}" max="${today}"></label>
    </div>
    <button class="btn primary block big" id="bw-save">Speichern</button>
    ${s.bodyweight.length ? `<h3 class="list-h" style="margin-top:20px">Letzte Einträge</h3><div class="list">${[...s.bodyweight].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((b) => `
      <div class="row"><div class="grow"><b>${fmt(b.kg)} kg</b><small>${dateFmt.format(new Date(`${b.date}T12:00:00`))}</small></div>
      <button class="icon-btn plain" data-bw-del="${b.date}" aria-label="Eintrag löschen">${icon('trash')}</button></div>`).join('')}</div>` : ''}`);
  const kg = body.querySelector('#bw-kg');
  setTimeout(() => { kg.focus(); kg.select(); }, 300);
  body.querySelector('#bw-save').onclick = () => {
    const v = parseNum(kg.value);
    const date = body.querySelector('#bw-date').value || today;
    if (!v || v < 25 || v > 350) { toast('Bitte ein gültiges Gewicht eingeben'); return; }
    store.update((x) => {
      x.bodyweight = x.bodyweight.filter((b) => b.date !== date);
      x.bodyweight.push({ date, kg: Math.round(v * 10) / 10 });
      if (date >= (x.bodyweight.map((b) => b.date).sort().pop() || '')) x.profile.weight = Math.round(v * 10) / 10;
    });
    closeSheet();
    toast(`${icon('check')}${fmt(v)} kg gespeichert`);
  };
  body.querySelectorAll('[data-bw-del]').forEach((b) => {
    b.onclick = () => { store.update((x) => { x.bodyweight = x.bodyweight.filter((e) => e.date !== b.dataset.bwDel); }); closeSheet(); openBodyweight(); };
  });
}

export function openSession(id) {
  const s = store.get();
  const h = s.history.find((x) => x.id === id);
  if (!h) { toast('Training nicht gefunden'); return; }
  const x = sessionStats(h, store.exOf, store.latestBodyweight());
  const plan = h.planId && s.plans.find((p) => p.id === h.planId);
  const prIds = new Set((h.prs || []).map((p) => p.exId));
  const body = openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">${esc(h.name)}</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <p class="muted">${dateFmt.format(h.start)}, ${timeFmt.format(h.start)} bis ${timeFmt.format(h.end || h.start)} Uhr</p>
    <div class="kv">
      <div><b>${Math.round(x.minutes)}</b><span>Minuten</span></div>
      <div><b>${x.kcal}</b><span>kcal geschätzt</span></div>
      <div><b>${x.volume >= 10000 ? fmt(x.volume / 1000) : fmt(x.volume, 0)}</b><span>${x.volume >= 10000 ? 't' : 'kg'} bewegt</span></div>
      <div><b>${x.sets}</b><span>Sätze</span></div>
      <div><b>${x.reps}</b><span>Wiederholungen</span></div>
      <div><b>${(h.prs || []).length}</b><span>Rekorde</span></div>
    </div>
    ${(h.prs || []).length ? `<div class="list" style="margin-bottom:10px">${h.prs.map((p) => `<div class="pr-row"><span class="pr-medal">${icon('trophy')}</span>
      <div class="grow ex-txt"><b>${esc(store.exOf(p.exId)?.name || '')}</b><small>${esc(p.label)}</small></div><span class="num">${prValue(p)}</span></div>`).join('')}</div>` : ''}
    ${h.note ? `<p class="wx-note">${esc(h.note)}</p>` : ''}
    ${h.exercises.map((e) => {
      const ex = store.exOf(e.exId);
      return `<div class="det-ex"><h4>${prIds.has(e.exId) ? `<span style="color:var(--amber)">${icon('trophy')}</span> ` : ''}${esc(store.exName(ex))}</h4>
        ${e.note ? `<p class="muted" style="font-size:13px;margin-bottom:6px">${esc(e.note)}</p>` : ''}
        <div class="det-sets">${e.sets.map((st) => `<span class="${st.kind === 'warmup' ? '' : 'w'}">${st.kind && st.kind !== 'normal' ? `<small class="muted">${{ warmup: 'A', drop: 'D', failure: 'V' }[st.kind] || ''}</small> ` : ''}${esc(setText(ex, st))}</span>`).join('')}</div></div>`;
    }).join('')}
    <div class="confirm-actions" style="margin-top:18px">
      <button class="btn primary block" id="hd-again">${icon('play')}Nochmal trainieren</button>
      <button class="btn ghost block" id="hd-plan">${icon(plan ? 'reset' : 'plans')}${plan ? `Plan „${esc(plan.name)}“ so übernehmen` : 'Als neuen Plan speichern'}</button>
      <button class="btn quiet block" id="hd-del">${icon('trash')}Training löschen</button>
    </div>`, { tall: true });

  body.querySelector('#hd-again').onclick = () => {
    const plan = (h.planId && store.get().plans.find((p) => p.id === h.planId)) || { ...store.planFromSession(h, h.name), id: null };
    closeSheet();
    startPlan(plan);
  };
  body.querySelector('#hd-plan').onclick = () => {
    closeSheet();
    if (plan) { updatePlan(id); return; }
    const planId = savePlan(id);
    if (planId) go(`plan/${planId}`);
  };
  body.querySelector('#hd-del').onclick = async () => {
    const ok = await confirmSheet({ title: 'Training löschen?', text: `„${h.name}“ vom ${dayMonth.format(h.start)} wird mit allen Sätzen entfernt.`, ok: 'Löschen', danger: true });
    if (ok) { store.update((st) => { st.history = st.history.filter((y) => y.id !== h.id); }); toast('Training gelöscht'); }
  };
}

const actions = {
  'pg-period': (el) => { period = +el.dataset.p; rerender(); },
  'pg-more': () => { histLimit += 20; rerender(); },
  'pg-recs': () => { showAllRecords = !showAllRecords; rerender(); },
  'bw-add': () => openBodyweight(),
};

export default { render, actions };
