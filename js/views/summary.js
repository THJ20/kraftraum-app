// Abschluss einer Einheit (#/fertig/:id): Kennzahlen, Rekorde, Zitat, Plan übernehmen.
import * as store from '../store.js';
import { sessionStats, fmt } from '../calc.js';
import { randomQuote } from '../data/quotes.js';
import { PLAN_COLORS } from '../data/meta.js';
import { esc, icon, toast, dateFmt } from '../ui.js';
import { go } from '../app.js';
import { prValue } from './home.js';

const quotes = {};
const applied = new Set();

function headline(h, x) {
  if ((h.prs || []).length) return h.prs.length === 1 ? 'Neuer Rekord!' : `${h.prs.length} neue Rekorde!`;
  if (x.minutes >= 60) return 'Starke Einheit!';
  return 'Training geschafft!';
}

function render(s, [id]) {
  const h = s.history.find((x) => x.id === id);
  if (!h) {
    return `<section class="empty" style="margin-top:40px"><h3>Training nicht gefunden</h3><button class="btn primary block" data-a="sum-done">Zur Übersicht</button></section>`;
  }
  const x = sessionStats(h, store.exOf, store.latestBodyweight());
  const q = quotes[id] || (quotes[id] = randomQuote());
  const plan = h.planId ? s.plans.find((p) => p.id === h.planId) : null;
  const prs = h.prs || [];
  const big = x.volume >= 10000;

  return `
    <div class="sum-hero">
      <div class="sum-medal">${icon(prs.length ? 'trophy' : 'check')}</div>
      <h1>${headline(h, x)}</h1>
      <p>${esc(h.name)}, ${dateFmt.format(h.start)}</p>
    </div>
    <div class="sum-grid">
      <div class="stat"><b>${Math.round(x.minutes)}<small>Min.</small></b><span>Dauer</span></div>
      <div class="stat"><b>${x.kcal}<small>kcal</small></b><span>verbrannt, geschätzt</span></div>
      <div class="stat"><b>${big ? fmt(x.volume / 1000) : fmt(x.volume, 0)}<small>${big ? 't' : 'kg'}</small></b><span>bewegt</span></div>
      <div class="stat"><b>${x.sets}</b><span>${x.sets === 1 ? 'Satz' : 'Sätze'}, ${h.exercises.length} ${h.exercises.length === 1 ? 'Übung' : 'Übungen'}</span></div>
    </div>

    ${prs.length ? `<h2 class="sub-title">Rekorde</h2><div class="list">${prs.map((p) => `<div class="pr-row"><span class="pr-medal">${icon('trophy')}</span>
      <div class="grow ex-txt"><b>${esc(store.exOf(p.exId)?.name || '')}</b><small>${esc(p.label)}${p.prev ? `, vorher ${prValue({ ...p, value: p.prev })}` : ''}</small></div>
      <span class="num">${prValue(p)}</span></div>`).join('')}</div>` : ''}

    ${q ? `<figure class="quote section"><blockquote>${esc(q.text)}</blockquote><figcaption><span><b>${esc(q.by || 'Kraftraum')}</b></span></figcaption></figure>` : ''}

    <div class="section" style="display:grid;gap:8px">
      ${plan ? (applied.has(id)
        ? `<button class="btn ghost block" disabled>${icon('check')}Plan „${esc(plan.name)}“ aktualisiert</button>`
        : `<button class="btn ghost block" data-a="sum-apply" data-id="${id}">${icon('reset')}Plan aktualisieren</button>`)
        : `<button class="btn ghost block" data-a="sum-save" data-id="${id}">${icon('plans')}Als neuen Plan speichern</button>`}
      <button class="btn primary block big" data-a="sum-done">Fertig</button>
    </div>
  `;
}

const actions = {
  'sum-done': () => go('heute', { replace: true }),
  'sum-apply': (el) => {
    const id = el.dataset.id;
    let n = 0;
    store.update((st) => {
      const h = st.history.find((x) => x.id === id);
      const plan = h && st.plans.find((p) => p.id === h.planId);
      if (plan) n = store.applySessionToPlan(plan, h);
      applied.add(id);
    });
    toast(`${icon('check')}${n ? 'Neue Zielwerte im Plan' : 'Plan war schon aktuell'}`);
  },
  'sum-save': (el) => {
    const id = el.dataset.id;
    let planId = null;
    store.update((st) => {
      const h = st.history.find((x) => x.id === id);
      if (!h) return;
      const plan = store.planFromSession(h, h.name === 'Freies Training' ? `Plan ${st.plans.length + 1}` : h.name);
      plan.color = PLAN_COLORS[st.plans.length % PLAN_COLORS.length];
      st.plans.push(plan);
      h.planId = plan.id;
      planId = plan.id;
      applied.add(id);
    }, { render: false });
    if (planId) { toast(`${icon('check')}Plan gespeichert`); go(`plan/${planId}`, { replace: true }); }
  },
};

export default { render, actions };
