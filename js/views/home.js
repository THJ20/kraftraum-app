// Heute: Begrüßung, nächstes Training, Woche, Kennzahlen, Zitat, Rekorde.
import * as store from '../store.js';
import { suggestPlan, weekStart, sessionStats, weekStreak, planMinutes, fmt, fmtTons, detectPRs, dayKey } from '../calc.js';
import { quoteOfDay, randomQuote } from '../data/quotes.js';
import { WEEKDAYS } from '../data/meta.js';
import { esc, icon, greeting, dateFmt, relDay } from '../ui.js';

import { startPlan } from './plans.js';
import { openSession } from './progress.js';

let quote = null;
let showOrig = false;

function setLine(it) {
  const ex = store.exOf(it.exId);
  const work = it.sets.filter((x) => x.kind !== 'warmup');
  const n = work.length;
  const f = work[0] || {};
  if (ex?.type === 'cardio') return `${Math.round((f.sec || 0) / 60)} Min.`;
  if (ex?.type === 'duration') return `${n} × ${f.sec || 0} s`;
  return `${n} × ${f.r || '?'}${f.w ? ` · ${fmt(f.w)} kg` : ''}`;
}

export function recentPRs(s, limit = 3) {
  const hist = [...s.history].sort((a, b) => a.start - b.start);
  const out = [];
  for (let i = hist.length - 1; i >= 0 && out.length < limit; i--) {
    const prs = detectPRs(hist[i], hist.slice(0, i), store.exOf);
    for (const p of prs) if (out.length < limit) out.push({ ...p, at: hist[i].start });
  }
  return out;
}

export function prValue(p) {
  if (p.kind === 'sec') return `${Math.round(p.value)} s`;
  if (p.kind === 'km') return `${fmt(p.value, 2)} km`;
  if (p.kind === 'reps') return `${p.value} Wdh.`;
  return `${fmt(p.value)} kg`;
}

function render(s) {
  const now = Date.now();
  const p = s.profile;
  const bw = store.latestBodyweight();
  const ws = weekStart(now);
  const week = s.history.filter((h) => h.start >= ws);
  const weekKcal = week.reduce((a, h) => a + sessionStats(h, store.exOf, bw).kcal, 0);
  const weekVol = week.reduce((a, h) => a + sessionStats(h, store.exOf, bw).volume, 0);
  const streak = weekStreak(s.history, p.weeklyTarget, now);
  const sug = suggestPlan(s.plans, s.history, now);
  quote = quote || quoteOfDay();
  const todayIdx = (new Date(now).getDay() + 6) % 7;
  const doneDays = new Set(s.history.map((h) => dayKey(h.start)));
  const plannedDays = new Set(s.plans.flatMap((pl) => pl.days || []));
  const prs = recentPRs(s);
  const last = [...s.history].sort((a, b) => b.start - a.start).slice(0, 3);

  let hero;
  if (s.active) {
    const work = (e) => e.sets.filter((x) => x.kind !== 'warmup');
    const done = s.active.exercises.reduce((a, e) => a + work(e).filter((x) => x.done).length, 0);
    const all = s.active.exercises.reduce((a, e) => a + work(e).length, 0);
    hero = `<section class="hero">
      <div class="hero-k">Training läuft</div>
      <h2>${esc(s.active.name)}</h2>
      <div class="meta"><span class="tag amber">${icon('timer')}<span data-tick="elapsed"></span></span><span class="tag">${done} von ${all} Sätzen</span></div>
      <div class="hero-actions"><button class="btn primary big" data-a="go" data-to="training">${icon('play')}Weiter trainieren</button></div>
    </section>`;
  } else if (sug) {
    const pl = sug.plan;
    const items = pl.items.slice(0, 5);
    hero = `<section class="hero">
      <div class="hero-k">${sug.reason === 'today' ? 'Heute dran' : 'Als Nächstes'}</div>
      <h2>${esc(pl.name)}</h2>
      <div class="meta"><span class="tag">${icon('timer')}ca. ${planMinutes(pl, store.exOf)} Min.</span><span class="tag">${pl.items.length} Übungen</span></div>
      <ul class="hero-list">${items.map((it) => `<li><span>${esc(store.exOf(it.exId)?.name || '?')}</span><span>${setLine(it)}</span></li>`).join('')}
        ${pl.items.length > 5 ? `<li class="more">und ${pl.items.length - 5} weitere</li>` : ''}</ul>
      <div class="hero-actions">
        <button class="btn primary big" data-a="plan-start" data-id="${pl.id}">${icon('play')}Training starten</button>
        <button class="btn ghost big" data-a="go" data-to="plan/${pl.id}" aria-label="Plan bearbeiten">${icon('edit')}</button>
      </div>
    </section>`;
  } else {
    hero = `<section class="empty">
      <h3>Dein erster Plan</h3>
      <p>Wähle ein fertiges Programm oder stell dir deinen Plan aus über 190 Übungen selbst zusammen.</p>
      <button class="btn primary block" data-a="go" data-to="plaene">Plan anlegen</button>
      <button class="btn quiet block" data-a="free-start" style="margin-top:6px">Ohne Plan trainieren</button>
    </section>`;
  }

  const strip = WEEKDAYS.map((d, i) => {
    const ts = new Date(ws); ts.setDate(ts.getDate() + i);
    const done = doneDays.has(dayKey(ts));
    const cls = [done ? 'done' : '', i === todayIdx ? 'today' : '', plannedDays.has(i) ? 'plan' : ''].join(' ');
    return `<div class="wd ${cls}">${d}<i>${done ? icon('check') : ''}</i></div>`;
  }).join('');

  const target = p.weeklyTarget || 3;
  return `
    <header class="hello">
      <div><h1>${greeting()}${p.name ? `, ${esc(p.name)}` : ''}</h1><p>${dateFmt.format(now)}</p></div>
      <div class="streak" title="Wochen in Folge mit erreichtem Wochenziel"><b>${streak}</b><span>${streak === 1 ? 'Woche' : 'Wochen'}<br>in Serie</span></div>
    </header>
    ${hero}
    <div class="weekstrip" aria-label="Diese Woche">${strip}</div>

    <h2 class="sub-title">Diese Woche</h2>
    <div class="stats">
      <div class="stat"><b>${week.length}<small>/${target}</small></b><span>Trainings</span><div class="bar"><i style="width:${Math.min(100, (week.length / target) * 100)}%"></i></div></div>
      <div class="stat"><b>${fmt(weekKcal, 0)}</b><span>kcal verbrannt</span></div>
      <div class="stat"><b>${weekVol >= 10000 ? fmt(weekVol / 1000) : fmt(weekVol, 0)}<small>${weekVol >= 10000 ? 't' : 'kg'}</small></b><span>bewegt</span></div>
    </div>

    <figure class="quote section" data-a="quote-orig">
      <blockquote>${esc(quote.text)}</blockquote>
      <figcaption><span>${quote.by ? `<b>${esc(quote.by)}</b>` : 'Kraftraum'}</span>
        <button class="icon-btn plain" data-a="quote-next" aria-label="Anderes Zitat">${icon('reset')}</button></figcaption>
      ${showOrig && quote.orig ? `<div class="orig">${esc(quote.orig)}</div>` : ''}
    </figure>

    ${prs.length ? `<h2 class="sub-title">Neue Rekorde <button class="link" data-a="go" data-to="fortschritt">Alle</button></h2>
      <div class="list">${prs.map((pr) => `<div class="pr-row"><span class="pr-medal">${icon('trophy')}</span>
        <div class="grow ex-txt"><b>${esc(store.exOf(pr.exId)?.name || '')}</b><small>${esc(pr.label)}, ${relDay(pr.at)}</small></div>
        <span class="num">${prValue(pr)}</span></div>`).join('')}</div>` : ''}

    ${last.length ? `<h2 class="sub-title">Letzte Trainings</h2>
      <div class="list">${last.map((h) => {
        const st = sessionStats(h, store.exOf, bw);
        return `<button class="row" data-a="hist-open" data-id="${h.id}"><div class="grow"><b>${esc(h.name)}</b><small>${relDay(h.start)}, ${Math.round(st.minutes)} Min., ${st.kcal} kcal, ${fmtTons(st.volume)}</small></div>${icon('chevR', 'chev')}</button>`;
      }).join('')}</div>` : ''}
  `;
}

const actions = {
  'quote-next': () => { quote = randomQuote(quote); showOrig = false; store.update(() => {}); },
  'quote-orig': () => { showOrig = !showOrig; store.update(() => {}); },
  'free-start': () => startPlan(null),
  'hist-open': (el) => openSession(el.dataset.id),
};

export default { render, actions };
