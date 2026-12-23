// Einstieg: Router, Tab-Leiste, Ereignis-Verteilung, Service Worker.
import * as store from './store.js';
import { icon, closeSheet, sheetIsOpen, unlockAudio, toast, esc } from './ui.js';
import home from './views/home.js';
import plans from './views/plans.js';
import planEdit from './views/planEdit.js';
import workout, { tickWorkout, renderRestbar } from './views/workout.js';
import summary from './views/summary.js';
import exercises from './views/exercises.js';
import progress from './views/progress.js';
import profile from './views/profile.js';
import onboarding from './views/onboarding.js';

const VIEWS = { heute: home, plaene: plans, plan: planEdit, training: workout, fertig: summary, uebungen: exercises, fortschritt: progress, profil: profile, start: onboarding };
const TABS = [
  ['heute', 'Heute', 'home'],
  ['plaene', 'Pläne', 'plans'],
  ['uebungen', 'Übungen', 'dumbbell'],
  ['fortschritt', 'Fortschritt', 'chart'],
  ['profil', 'Profil', 'user'],
];
const TAB_OF = { plan: 'plaene', fertig: 'heute', training: null, start: null };

const actions = {};
for (const v of Object.values(VIEWS)) Object.assign(actions, v.actions || {});
Object.assign(actions, {
  'sheet-close': () => closeSheet(),
  go: (el) => go(el.dataset.to),
  back: () => (history.length > 1 ? history.back() : go('heute')),
});

export function route() {
  const [name, ...rest] = (location.hash.replace(/^#\/?/, '') || 'heute').split('/');
  const dec = (x) => { try { return decodeURIComponent(x); } catch { return null; } };
  const params = rest.map(dec);
  if (params.includes(null)) return { name: 'heute', params: [] };
  return { name: VIEWS[name] ? name : 'heute', params };
}

export function go(path, { replace = false } = {}) {
  const url = `#/${path}`;
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  render({ scrollTop: true });
}

const scrollMem = {};
let current = null;

export function render({ scrollTop = false } = {}) {
  const s = store.get();
  let r = route();
  if (!s.profile.onboarded && r.name !== 'start') { history.replaceState(null, '', '#/start'); r = route(); }
  const view = VIEWS[r.name];
  const app = document.getElementById('app');
  const key = location.hash;
  if (current && current !== key) scrollMem[current] = window.scrollY;
  const sameView = current === key;
  const y = window.scrollY;
  // Fokus und Cursor eines Eingabefelds über das Neuzeichnen retten.
  const fa = document.activeElement;
  const focusKey = fa && app.contains(fa) && fa.dataset && fa.dataset.fk;
  const caret = focusKey && fa.selectionStart !== undefined ? fa.selectionStart : null;

  try {
    app.className = `view-${r.name}`;
    app.innerHTML = view.render(s, r.params);
    view.mount && view.mount(app, s, r.params);
  } catch (e) {
    // Ein Fehler in einer Ansicht darf die Daten nicht unerreichbar machen.
    console.error('Ansicht fehlgeschlagen', e);
    app.className = 'view-fehler';
    app.innerHTML = rescuePage(e);
    r = { name: 'fehler', params: [] };
  }
  document.body.dataset.view = r.name;

  if (focusKey) {
    const el = app.querySelector(`[data-fk="${CSS.escape(focusKey)}"]`);
    if (el) { el.focus({ preventScroll: true }); try { caret !== null && el.setSelectionRange(caret, caret); } catch { /* number-Felder */ } }
  }
  renderTabbar(r.name, s);
  renderRestbar();
  if (scrollTop) window.scrollTo(0, 0);
  else window.scrollTo(0, sameView ? y : scrollMem[key] || 0);
  current = key;
}

function rescuePage(e) {
  return `
    <h1 class="large-title">Hoppla</h1>
    <div class="card">
      <p>Diese Seite konnte nicht angezeigt werden. Deine Daten sind noch da.</p>
      <p class="muted" style="font-size:13px;margin-top:8px">${esc(String(e && e.message || e).slice(0, 200))}</p>
    </div>
    <div class="list" style="margin-top:14px">
      <button class="row" data-a="go" data-to="heute">${icon('home')}<div class="grow"><b>Zur Startseite</b></div></button>
      <button class="row" data-a="pf-export">${icon('download')}<div class="grow"><b>Sicherung exportieren</b><small>alle Daten als Datei</small></div></button>
      <button class="row" data-a="pf-reset" style="color:var(--rose)">${icon('trash')}<div class="grow"><b>Zurücksetzen</b><small>löscht alle Daten auf diesem Gerät</small></div></button>
    </div>`;
}

function renderTabbar(name, s) {
  const bar = document.getElementById('tabbar');
  const hidden = name === 'training' || name === 'start' || name === 'fertig' || name === 'fehler';
  bar.hidden = hidden;
  document.body.classList.toggle('no-tabbar', hidden);
  if (hidden) return;
  const active = TAB_OF[name] ?? name;
  const live = s.active ? `<button class="live-pill" data-a="go" data-to="training">${icon('timer')}<span>Training läuft</span><b data-tick="elapsed"></b></button>` : '';
  bar.innerHTML = `${live}<div class="tabs">${TABS.map(([id, label, ic]) => `
    <button class="tab ${active === id ? 'on' : ''}" data-a="go" data-to="${id}" aria-current="${active === id ? 'page' : 'false'}">
      ${icon(ic)}<span>${label}</span></button>`).join('')}</div>`;
}

// Ereignisse: data-a auf Klicks, data-in auf Eingaben, data-ch auf change.
document.addEventListener('click', (e) => {
  unlockAudio();
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.a];
  if (!fn) return;
  e.preventDefault();
  fn(el, e);
});

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-in]');
  if (el && actions[el.dataset.in]) actions[el.dataset.in](el, e);
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-ch]');
  if (el && actions[el.dataset.ch]) actions[el.dataset.ch](el, e);
});

// Enter im Zahlenfeld springt ins nächste Feld der Zeile bzw. schließt die Tastatur.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches('input.num')) return;
  e.preventDefault();
  const inputs = [...document.querySelectorAll('#app input.num')];
  const i = inputs.indexOf(e.target);
  if (inputs[i + 1]) inputs[i + 1].focus(); else e.target.blur();
});

window.addEventListener('popstate', () => {
  if (sheetIsOpen()) closeSheet();
  render();
});

store.subscribe(() => render());

let saveWarned = 0;
store.onSaveError(() => {
  if (Date.now() - saveWarned < 10000) return;
  saveWarned = Date.now();
  toast('Speichern fehlgeschlagen, bitte Sicherung exportieren');
});

// PWA und Safari-Tab gleichzeitig offen: Stand aus dem anderen Fenster übernehmen.
window.addEventListener('storage', (e) => {
  if (e.key === store.STORAGE_KEY) store.reload();
});

// Laufende Uhr für Training und Pausen.
setInterval(() => tickWorkout(), 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tickWorkout(true); });

store.load();
render();
requestAnimationFrame(() => document.getElementById('boot')?.classList.add('gone'));
setTimeout(() => document.getElementById('boot')?.remove(), 900);

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !location.search.includes('nosw')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

window.__kr = { store, go, render };
