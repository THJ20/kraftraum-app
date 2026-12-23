// Erster Start (#/start): Name, Körperdaten, Wochenziel und Programm.
import * as store from '../store.js';
import { parseNum, fmt } from '../calc.js';
import { PROGRAMS } from '../data/templates.js';
import { PLAN_COLORS, GOALS } from '../data/meta.js';
import { esc, icon } from '../ui.js';
import { render as rerender, go } from '../app.js';
import { quoteOfDay, QUOTES } from '../data/quotes.js';

let step = 0;
let program = 'wiedereinstieg';

function dots() {
  return `<div class="onb-dots">${[0, 1, 2].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
}

function render(s) {
  const p = s.profile;
  if (step === 0) {
    const qd = quoteOfDay();
    const q = qd.by ? qd : QUOTES.filter((x) => x.by)[new Date().getDate() % QUOTES.filter((x) => x.by).length];
    return `<div class="onb">
      <div class="onb-brand">KRAFTRAUM</div>
      <h1>Zurück<br>ins Gym.</h1>
      <p class="lead">Pläne, jeder Satz, deine Rekorde. Alles auf deinem iPhone, ohne Konto.</p>
      <label class="field"><span>Wie heißt du?</span><input class="input" data-in="onb-name" data-fk="onb-name" value="${esc(p.name)}" placeholder="Vorname" autocomplete="given-name" enterkeyhint="next"></label>
      <div class="grow"></div>
      ${q && q.by ? `<figure class="quote" style="margin:18px 0"><blockquote>${esc(q.text)}</blockquote><figcaption><span><b>${esc(q.by)}</b></span></figcaption></figure>` : ''}
      ${dots()}
      <button class="btn primary block big" data-a="onb-next">Los geht's</button>
    </div>`;
  }
  if (step === 1) {
    return `<div class="onb">
      <button class="back-btn" data-a="onb-back">${icon('chevL')}Zurück</button>
      <h1>Ein paar<br>Eckdaten.</h1>
      <p class="lead">Damit schätzen wir deine Kalorien und das bewegte Gewicht bei Klimmzügen und Dips.</p>
      <div class="grid2">
        <label class="field"><span>Gewicht in kg</span><input class="input" inputmode="decimal" data-in="onb-num" data-k="weight" value="${fmt(p.weight)}"></label>
        <label class="field"><span>Größe in cm</span><input class="input" inputmode="numeric" data-in="onb-num" data-k="height" value="${p.height}"></label>
        <label class="field"><span>Alter</span><input class="input" inputmode="numeric" data-in="onb-num" data-k="age" value="${p.age}"></label>
        <label class="field"><span>Geschlecht</span><select class="select" data-ch="onb-sel" data-k="sex">${Object.entries({ m: 'Männlich', w: 'Weiblich', d: 'Divers' }).map(([k, v]) => `<option value="${k}" ${p.sex === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <div class="field"><span>Dein Ziel</span>
        <div class="chips" style="flex-wrap:wrap">${Object.entries(GOALS).map(([k, v]) => `<button class="chip ${p.goal === k ? 'on' : ''}" data-a="onb-goal" data-k="${k}">${esc(v)}</button>`).join('')}</div></div>
      <div class="grow"></div>
      ${dots()}
      <button class="btn primary block big" data-a="onb-next">Weiter</button>
    </div>`;
  }
  return `<div class="onb">
    <button class="back-btn" data-a="onb-back">${icon('chevL')}Zurück</button>
    <h1>Dein<br>Rhythmus.</h1>
    <div class="row card" style="padding:14px 16px;margin-bottom:14px"><div class="grow"><b>Trainings pro Woche</b><small>Ziel für deine Wochen-Serie</small></div>
      <div class="stepper"><button data-a="onb-step" data-d="-1" aria-label="Weniger">${icon('minus')}</button><span class="num cond">${p.weeklyTarget}</span><button data-a="onb-step" data-d="1" aria-label="Mehr">${icon('plus')}</button></div></div>
    <div class="field"><span>Womit willst du starten?</span></div>
    ${PROGRAMS.map((pr) => `<button class="prog-card ${program === pr.id ? 'reco' : ''}" style="display:block;width:100%;text-align:left" data-a="onb-prog" data-id="${pr.id}" aria-pressed="${program === pr.id}">
      <h3>${esc(pr.name)}${pr.id === 'wiedereinstieg' ? ` <span class="tag amber" style="vertical-align:middle">${icon('sparkle')}Empfohlen</span>` : ''}</h3>
      <p>${esc(pr.desc)}</p>
      <div class="tags"><span class="tag">${pr.perWeek}× pro Woche</span><span class="tag">ca. ${pr.minutes} Min.</span></div></button>`).join('')}
    <button class="prog-card ${program === '' ? 'reco' : ''}" style="display:block;width:100%;text-align:left" data-a="onb-prog" data-id="" aria-pressed="${program === ''}">
      <h3>Eigener Plan</h3><p>Ich stelle mir meine Übungen selbst zusammen.</p></button>
    <div style="height:18px"></div>
    ${dots()}
    <button class="btn primary block big" data-a="onb-finish">Fertig, ab ins Training</button>
  </div>`;
}

const actions = {
  'onb-name': (el) => store.update((s) => { s.profile.name = el.value.trim().slice(0, 30); }, { render: false }),
  // Beim Tippen nur gültige Werte übernehmen, ohne neu zu zeichnen (sonst gehen Taps verloren).
  'onb-num': (el) => {
    const v = parseNum(el.value);
    const lim = { weight: [30, 300], height: [120, 230], age: [12, 99] }[el.dataset.k];
    if (v === null || v < lim[0] || v > lim[1]) return;
    store.update((s) => { s.profile[el.dataset.k] = el.dataset.k === 'weight' ? Math.round(v * 10) / 10 : Math.round(v); }, { render: false });
  },
  'onb-sel': (el) => store.update((s) => { s.profile[el.dataset.k] = el.value; }),
  'onb-goal': (el) => store.update((s) => { s.profile.goal = el.dataset.k; }),
  'onb-step': (el) => store.update((s) => { s.profile.weeklyTarget = Math.max(1, Math.min(7, s.profile.weeklyTarget + +el.dataset.d)); }),
  'onb-prog': (el) => {
    program = el.dataset.id;
    const pr = PROGRAMS.find((x) => x.id === program);
    if (pr) store.update((s) => { s.profile.weeklyTarget = pr.perWeek; });
    else rerender();
  },
  'onb-next': () => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    step = Math.min(2, step + 1);
    const pr = PROGRAMS.find((x) => x.id === program);
    if (step === 2 && pr) store.update((s) => { s.profile.weeklyTarget = pr.perWeek; }, { render: false });
    rerender({ scrollTop: true });
  },
  'onb-back': () => { step = Math.max(0, step - 1); rerender({ scrollTop: true }); },
  'onb-finish': () => {
    const pr = PROGRAMS.find((x) => x.id === program);
    store.update((s) => {
      if (pr && !s.plans.some((p) => p.program === pr.id)) s.plans.push(...store.plansFromProgram(pr, PLAN_COLORS));
      s.profile.onboarded = true;
      if (!s.bodyweight.length) {
        const d = new Date();
        s.bodyweight.push({ date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, kg: s.profile.weight });
      }
    }, { render: false });
    step = 0;
    go('heute', { replace: true });
  },
};

export default { render, actions };
