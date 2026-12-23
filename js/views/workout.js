// Laufendes Training: Sätze abhaken, Pausentimer, live kcal.
import * as store from '../store.js';
import { sessionStats, previousSets, setIsPR, fmtClock, fmtTons, parseNum, detectPRs, fmt } from '../calc.js';
import { MUSCLES, SET_KINDS } from '../data/meta.js';
import { esc, icon, openSheet, closeSheet, confirmSheet, toast, beep, haptic } from '../ui.js';
import { go } from '../app.js';
import { openPicker } from './picker.js';
import { fieldsFor, toInput, fromInput, numInput, setText } from './fields.js';
import { openExercise } from './exercises.js';

let popKey = null;

const exUidOf = (s, uid) => s.active?.exercises.find((e) => e.uid === uid);

const isWarm = (x) => x?.kind === 'warmup';
const workOf = (sets) => sets.filter((x) => !isWarm(x));

function setLabel(sets, j) {
  const s = sets[j];
  if (isWarm(s)) return icon('flame');
  const n = sets.slice(0, j + 1).filter((x) => !isWarm(x)).length;
  return s.kind === 'drop' ? `${n}D` : s.kind === 'failure' ? `${n}V` : String(n);
}

function setName(sets, j) {
  if (isWarm(sets[j])) return 'Aufwärmsatz';
  return `Satz ${sets.slice(0, j + 1).filter((x) => !isWarm(x)).length}`;
}

const has = (v) => v !== undefined && v !== '' && v !== null;
const VALS = ['w', 'r', 'sec', 'km'];

// Satz der letzten Einheit zum Vergleich: Arbeitssatz n zu Arbeitssatz n, Aufwärmen zu Aufwärmen.
function prevFor(prev, sets, j) {
  if (isWarm(sets[j])) return prev.find(isWarm) || null;
  const pw = workOf(prev);
  const n = sets.slice(0, j).filter((x) => !isWarm(x)).length;
  return pw[n] || pw[pw.length - 1] || null;
}

// Platzhalter eines Satzes.
// Arbeitssatz: Planziel, sonst Wert der letzten Einheit, sonst Wert des Arbeitssatzes darüber.
// Aufwärmsatz: eigenes Aufwärmgewicht, sonst Planziel, sonst etwa 50 % des ersten Arbeitssatzes.
function hint(s, e, j, k, prev = previousSets(s.history, e.exId)) {
  const set = e.sets[j];
  if (isWarm(set)) {
    const ex = store.exOf(e.exId);
    const ww = s.exSettings?.[e.exId]?.ww;
    if (k === 'w' && has(ww)) return ww;
    if (has(set.target?.[k])) return set.target[k];
    const fj = e.sets.findIndex((x) => !isWarm(x));
    const work = {};
    if (fj >= 0) for (const f of VALS) work[f] = has(e.sets[fj][f]) ? e.sets[fj][f] : hint(s, e, fj, f, prev);
    const v = store.warmupSuggestion(ex, work, ww)[k];
    return has(v) ? v : '';
  }
  const t = set.target?.[k];
  if (has(t)) return t;
  const p = prevFor(prev, e.sets, j);
  if (has(p?.[k])) return p[k];
  for (let i = j - 1; i >= 0; i--) if (!isWarm(e.sets[i]) && has(e.sets[i][k])) return e.sets[i][k];
  return '';
}

// Werte eines Arbeitssatzes an alle folgenden offenen Arbeitssätze weitergeben,
// die noch nicht von Hand geändert oder abgehakt wurden. vals: nur die Felder, die übernommen werden.
function propagate(e, j, vals) {
  if (isWarm(e.sets[j])) return;
  for (let i = j + 1; i < e.sets.length; i++) {
    const x = e.sets[i];
    if (isWarm(x) || x.done || x.m) continue;
    for (const [k, v] of Object.entries(vals)) if (k in x && has(v)) x[k] = v;
  }
}

// Felder einer Übungskarte nach Weitergabe neu befüllen, ohne neu zu zeichnen (Fokus bleibt).
function refreshInputs(uid) {
  const s = store.get();
  const e = exUidOf(s, uid);
  if (!e) return;
  const fs = fieldsFor(store.exOf(e.exId));
  const prev = previousSets(s.history, e.exId);
  e.sets.forEach((set, j) => {
    for (const f of fs) {
      const el = document.querySelector(`[data-fk="v-${uid}-${j}-${f.k}"]`);
      if (!el) continue;
      el.placeholder = toInput(f, hint(s, e, j, f.k, prev));
      if (el !== document.activeElement) el.value = toInput(f, set[f.k]);
    }
  });
}

function render(s) {
  const a = s.active;
  if (!a) {
    return `<div class="topbar"><button class="back-btn" data-a="go" data-to="heute">${icon('chevL')}Heute</button></div>
      <section class="empty section"><h3>Kein Training aktiv</h3><p>Starte einen Plan oder trainiere frei.</p>
      <button class="btn primary block" data-a="go" data-to="plaene">Zu den Plänen</button></section>`;
  }
  const bw = store.latestBodyweight();
  const st = sessionStats(a, store.exOf, bw);
  const all = a.exercises.reduce((n, e) => n + workOf(e.sets).length, 0);
  return `
    <header class="wo-top">
      <div class="wo-bar">
        <button class="icon-btn" data-a="go" data-to="heute" aria-label="Training minimieren">${icon('chevD')}</button>
        <div class="wo-clock" data-tick="elapsed">${fmtClock((Date.now() - a.start) / 1000)}</div>
        <button class="btn small mint" data-a="wo-finish">Beenden</button>
      </div>
      <div class="wo-meta">
        <span>${icon('flame')}<b data-tick="kcal">${st.kcal}</b>kcal</span>
        <span><b>${fmtTons(st.volume).replace(/ (kg|t)$/, '')}</b>${st.volume >= 10000 ? 't' : 'kg'}</span>
        <span><b>${st.sets}</b>von ${all} Sätzen</span>
      </div>
      <div class="wo-progress"><i style="width:${all ? (st.sets / all) * 100 : 0}%"></i></div>
    </header>
    <input class="wo-name" value="${esc(a.name)}" data-in="wo-name" data-fk="wo-name" aria-label="Name des Trainings" maxlength="40">
    ${a.exercises.map((e) => exCard(s, e)).join('')}
    <div class="wo-actions">
      <button class="btn ghost block" data-a="wo-add">${icon('plus')}Übung hinzufügen</button>
      <button class="btn quiet block" data-a="wo-discard" style="color:var(--rose)">Training verwerfen</button>
    </div>`;
}

function exCard(s, e) {
  const ex = store.exOf(e.exId);
  const fs = fieldsFor(ex);
  const prev = previousSets(s.history, e.exId);
  const cls = ex?.type === 'duration' ? 'dur' : ex?.type === 'cardio' ? 'car' : '';
  const work = workOf(e.sets);
  const complete = work.length && work.every((x) => x.done);
  const doneWork = work.filter((x) => x.done);
  return `<section class="wx ${complete ? 'complete' : ''}" id="wx-${e.uid}">
    <div class="wx-head">
      <button class="ex-badge m-${ex?.muscle}" data-a="ex-open" data-id="${esc(e.exId)}" aria-label="Übung ansehen">${esc(MUSCLES[ex?.muscle]?.short || '?')}</button>
      <div class="ex-txt"><b>${esc(ex?.name || 'Unbekannt')}</b><small>${esc([ex?.variant, ex?.type !== 'cardio' ? `Pause ${e.rest}s` : ''].filter(Boolean).join(', '))}${doneWork.length && complete ? ' · fertig' : ''}</small></div>
      <button class="icon-btn plain" data-a="wx-menu" data-u="${e.uid}" aria-label="Optionen">${icon('more')}</button>
    </div>
    ${store.exNote(s, e.exId) ? `<div class="wx-note">${esc(store.exNote(s, e.exId))}</div>` : ''}
    <div class="wx-grid ${cls} wx-cols"><span>Satz</span><span>Zuletzt</span>${fs.map((f) => `<span>${esc(f.head)}</span>`).join('')}<span></span></div>
    ${e.sets.map((set, j) => {
      const warm = isWarm(set);
      const p = warm ? null : prevFor(prev, e.sets, j);
      const key = `${e.uid}-${j}`;
      const pr = set.done && setIsPR(set, ex, s.history);
      return `<div class="wx-grid ${cls} wx-set ${set.done ? 'done' : ''} ${warm ? 'warm' : ''}">
        <button class="set-no k-${set.kind}" data-a="set-menu" data-u="${e.uid}" data-j="${j}" aria-label="${setName(e.sets, j)} Optionen">${setLabel(e.sets, j)}</button>
        ${warm ? `<span class="warm-lbl">Aufwärmen</span>`
          : `<button class="prev ${p ? 'tap' : ''}" data-a="set-prev" data-u="${e.uid}" data-j="${j}" ${p ? '' : 'disabled'} aria-label="Werte der letzten Einheit übernehmen">${p ? esc(setText(ex, p)) : '–'}</button>`}
        ${fs.map((f) => numInput(f, toInput(f, set[f.k]), `data-in="set-val" data-fk="v-${key}-${f.k}" data-u="${e.uid}" data-j="${j}" data-k="${f.k}"`, toInput(f, hint(s, e, j, f.k, prev)))).join('')}
        <button class="chk ${set.done ? 'on' : ''} ${popKey === key ? 'pop' : ''}" data-a="set-check" data-u="${e.uid}" data-j="${j}" aria-pressed="${set.done}" aria-label="Satz abhaken">${icon('check')}${pr ? '' : ''}</button>
      </div>${pr ? `<div class="wx-grid ${cls}" style="margin:-2px 0 4px"><span></span><span class="tag amber" style="grid-column:2 / -1;justify-self:start">${icon('trophy')}Neuer Rekord</span></div>` : ''}`;
    }).join('')}
    <div class="wx-foot">
      <button class="btn ghost" data-a="set-remove" data-u="${e.uid}" aria-label="Letzten offenen Satz entfernen" ${lastOpen(e.sets) < 0 ? 'disabled style="opacity:.35"' : ''}>${icon('minus')}Satz</button>
      <button class="btn ghost" data-a="set-add" data-u="${e.uid}">${icon('plus')}Satz</button>
    </div>
  </section>`;
}

// Nächster offener Satz einer Übung. Ausgelassenes Aufwärmen zählt nicht mehr, sobald ein Arbeitssatz erledigt ist.
function nextOpen(sets) {
  const started = workOf(sets).some((x) => x.done);
  return sets.findIndex((x) => !x.done && !(started && isWarm(x)));
}

// Pausenleiste (auch auf anderen Seiten sichtbar).
export function renderRestbar() {
  const bar = document.getElementById('restbar');
  const s = store.get();
  const r = s.active?.rest;
  if (!r) { bar.hidden = true; bar.innerHTML = ''; return; }
  const e = exUidOf(s, r.exUid);
  const ex = e && store.exOf(e.exId);
  const next = e ? nextOpen(e.sets) : -1;
  let label = 'Pause';
  let sub = '';
  if (e && next >= 0) { label = ex?.name || ''; sub = setName(e.sets, next); }
  else {
    const idx = s.active.exercises.indexOf(e);
    const isOpen = (x) => workOf(x.sets).some((y) => !y.done);
    // Erst die folgenden Übungen, dann ausgelassene weiter oben.
    const n = s.active.exercises.slice(idx + 1).find(isOpen) || s.active.exercises.find(isOpen);
    label = n ? store.exOf(n.exId)?.name || '' : 'Alles geschafft';
    sub = n ? 'nächste Übung' : '';
  }
  bar.hidden = false;
  bar.innerHTML = `<i class="rb-fill"></i><div class="rb-time" data-tick="rest"></div>
    <div class="rb-label" data-sub="${esc(sub)}"><b>${esc(label)}</b><span data-tick="rest-sub">${sub ? `Gleich ${esc(sub)}` : 'Pause'}</span></div>
    <button class="btn small" data-a="rest-add" data-d="-15" aria-label="15 Sekunden weniger">-15</button>
    <button class="btn small" data-a="rest-add" data-d="15" aria-label="15 Sekunden mehr">+15</button>
    <button class="btn small" data-a="rest-skip" aria-label="Pause beenden">${icon('x')}</button>`;
  tickWorkout(true);
}

export function tickWorkout() {
  const s = store.get();
  const a = s.active;
  if (!a) return;
  const now = Date.now();
  document.querySelectorAll('[data-tick="elapsed"]').forEach((el) => { el.textContent = fmtClock((now - a.start) / 1000); });
  const kc = document.querySelector('[data-tick="kcal"]');
  if (kc) kc.textContent = sessionStats(a, store.exOf, store.latestBodyweight()).kcal;
  const r = a.rest;
  if (!r) return;
  const left = (r.until - now) / 1000;
  const bar = document.getElementById('restbar');
  const t = bar.querySelector('[data-tick="rest"]');
  if (t) {
    t.textContent = left > 0 ? fmtClock(Math.ceil(left)) : `+${fmtClock(-left)}`;
    bar.classList.toggle('over', left <= 0);
    const sub = bar.querySelector('[data-tick="rest-sub"]');
    if (sub) { const nx = sub.parentElement.dataset.sub; sub.textContent = left > 0 ? (nx ? `Gleich ${nx}` : 'Pause') : (nx ? `Los, ${nx}` : 'Pause vorbei'); }
    const fill = bar.querySelector('.rb-fill');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, (1 - left / r.total) * 100))}%`;
  }
  if (left <= 0 && !r.fired) {
    store.update((st) => { st.active.rest.fired = true; }, { render: false });
    if (s.profile.sound) beep(3);
    haptic(300);
  }
  if (left < -45) {
    store.update((st) => { st.active.rest = null; }, { render: false });
    renderRestbar();
  }
}

// Nach dem Aufwärmsatz höchstens 60 Sekunden Pause.
function startRest(st, e, warm = false) {
  let sec = e.rest ?? st.profile.restDefault;
  if (warm) sec = Math.min(sec, 60);
  if (!sec) { st.active.rest = null; return; }
  st.active.rest = { until: Date.now() + sec * 1000, total: sec, exUid: e.uid, fired: false };
}

const openWork = (a) => a.exercises.some((e) => workOf(e.sets).some((x) => !x.done));

// Ein Satz darf weg, solange danach noch ein Arbeitssatz übrig bleibt.
const canRemove = (sets, j) => !!sets[j] && workOf(sets.filter((_, i) => i !== j)).length > 0;

// Letzter offener Arbeitssatz, -1 wenn keiner entfernt werden kann.
function lastOpen(sets) {
  for (let j = sets.length - 1; j >= 0; j--) if (!isWarm(sets[j]) && !sets[j].done) return canRemove(sets, j) ? j : -1;
  return -1;
}

function removeSet(uid, pick) {
  let gone = null, at = -1;
  act((st, a) => {
    const e = a.exercises.find((y) => y.uid === uid);
    const j = e ? pick(e.sets) : -1;
    if (j < 0 || !canRemove(e.sets, j)) return;
    [gone] = e.sets.splice(j, 1);
    at = j;
    if (!openWork(a)) a.rest = null;
  });
  if (!gone?.done) return;
  toast(`Satz gelöscht<button class="toast-act" type="button">Rückgängig</button>`, 'act', 6000);
  document.querySelector('#toast .toast-act').onclick = () => {
    act((st, a) => { a.exercises.find((y) => y.uid === uid)?.sets.splice(at, 0, gone); });
    toast('Satz ist wieder da');
  };
}

const act = (fn, opts) => store.update((st) => { if (st.active) fn(st, st.active); }, opts);

function moveEx(uid, dir) {
  act((st, a) => {
    const i = a.exercises.findIndex((x) => x.uid === uid), j = i + dir;
    if (i < 0 || j < 0 || j >= a.exercises.length) return;
    [a.exercises[i], a.exercises[j]] = [a.exercises[j], a.exercises[i]];
  });
}

// Schalter für den Aufwärmsatz im Übungsmenü, mit Hinweis auf eigenes Aufwärmgewicht.
function warmRow(s, ex) {
  const on = store.warmupOn(s, ex);
  const ww = s.exSettings?.[ex.id]?.ww;
  const unit = ex.type === 'assisted' ? 'kg Hilfe' : 'kg';
  const sub = ex.type === 'duration' ? 'Etwa halbe Haltezeit' : has(ww) ? `Eigenes Aufwärmgewicht: ${fmt(ww)} ${unit}` : 'Gewicht automatisch, etwa 50 % vom Arbeitsgewicht';
  return `<div class="list" style="margin-bottom:12px">
    <div class="row"><div class="grow"><b>Aufwärmsatz</b><small>${esc(sub)}</small></div>
      ${has(ww) && ex.type !== 'duration' ? `<button class="btn small quiet" id="wm-wreset">Auto</button>` : ''}
      <button class="icon-btn plain" id="wm-warm" role="switch" aria-checked="${on}" aria-label="Aufwärmsatz an oder aus"><span class="switch ${on ? 'on' : ''}"></span></button></div>
  </div>`;
}

function exMenu(uid) {
  const s = store.get();
  const e = exUidOf(s, uid);
  if (!e) return;
  const ex = store.exOf(e.exId);
  const body = openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">${esc(ex?.name || '')}</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="field"><span>Notiz für diese Übung</span><textarea class="textarea" id="wm-note" maxlength="300" placeholder="z. B. Sitz auf Stufe 4, Griff eng">${esc(store.exNote(s, e.exId))}</textarea><small class="muted">Bleibt bei der Übung gespeichert und erscheint in jedem Training wieder.</small></div>
    ${ex?.type !== 'cardio' ? `<div class="row" style="padding:6px 4px 14px"><div class="grow">Pause nach jedem Satz</div>
      <div class="stepper"><button id="wm-rminus" aria-label="kürzer">${icon('minus')}</button><span class="num" id="wm-rest">${e.rest}s</span><button id="wm-rplus" aria-label="länger">${icon('plus')}</button></div></div>` : ''}
    ${ex && ex.type !== 'cardio' ? warmRow(s, ex) : ''}
    <div class="list">
      <button class="row" id="wm-info">${icon('info')}<span class="grow">Ausführung und Verlauf</span>${icon('chevR', 'chev')}</button>
      <button class="row" id="wm-swap">${icon('swap')}<span class="grow">Übung ersetzen</span>${icon('chevR', 'chev')}</button>
      <button class="row" id="wm-up">${icon('up')}<span class="grow">Nach oben</span></button>
      <button class="row" id="wm-down">${icon('down')}<span class="grow">Nach unten</span></button>
      <button class="row" id="wm-del" style="color:var(--rose)">${icon('trash')}<span class="grow">Aus diesem Training entfernen</span></button>
    </div>`, { onClose: () => {
      const v = document.getElementById('wm-note')?.value;
      // Immer neu zeichnen, damit auch eine geänderte Pause in der Karte steht.
      act((st, a) => { const x = a.exercises.find((y) => y.uid === uid); if (x && v !== undefined) { store.setExNote(st, x.exId, v); x.note = store.exNote(st, x.exId); } });
    } });
  const wSw = body.querySelector('#wm-warm');
  if (wSw) wSw.onclick = () => {
    const on = !store.warmupOn(store.get(), ex);
    act((st, a) => {
      store.exSetting(st, e.exId).warmup = on;
      // Wieder eingeschaltet: gilt auch für Pläne, die ohne Aufwärmsatz gespeichert wurden.
      if (on) for (const p of st.plans) for (const it of p.items) if (it.exId === e.exId) delete it.warmup;
      for (const x of a.exercises) if (x.exId === e.exId) x.sets = store.withWarmup(st, ex, x.sets);
    });
    wSw.setAttribute('aria-checked', String(on));
    wSw.querySelector('.switch').classList.toggle('on', on);
  };
  const wReset = body.querySelector('#wm-wreset');
  if (wReset) wReset.onclick = () => {
    act((st, a) => {
      delete store.exSetting(st, e.exId).ww;
      for (const x of a.exercises) if (x.exId === e.exId) for (const y of x.sets) if (isWarm(y) && !y.done) { y.w = ''; delete y.m; }
    });
    wReset.closest('.row').querySelector('small').textContent = 'Gewicht automatisch, etwa 50 % vom Arbeitsgewicht';
    wReset.remove();
  };
  const restEl = body.querySelector('#wm-rest');
  const setRest = (d) => act((st, a) => { const x = a.exercises.find((y) => y.uid === uid); x.rest = Math.max(0, Math.min(600, x.rest + d)); restEl.textContent = `${x.rest}s`; }, { render: false });
  body.querySelector('#wm-rminus')?.addEventListener('click', () => setRest(-15));
  body.querySelector('#wm-rplus')?.addEventListener('click', () => setRest(15));
  body.querySelector('#wm-info').onclick = () => { closeSheet(); setTimeout(() => openExercise(e.exId), 280); };
  body.querySelector('#wm-up').onclick = () => { closeSheet(); moveEx(uid, -1); };
  body.querySelector('#wm-down').onclick = () => { closeSheet(); moveEx(uid, 1); };
  body.querySelector('#wm-swap').onclick = () => {
    closeSheet();
    setTimeout(() => openPicker({ title: 'Übung ersetzen', single: true, like: e.exId, onPick: ([id]) => act((st, a) => {
      const x = a.exercises.find((y) => y.uid === uid);
      const nex = store.exOf(id);
      // Ursprüngliche Übung merken, damit "Plan aktualisieren" sie an ihrem Platz ersetzt.
      const from = x.from || x.exId;
      if (from === id) delete x.from; else x.from = from;
      x.exId = id;
      // Arbeitssätze behalten ihre Art, der Aufwärmsatz richtet sich nach der neuen Übung.
      const work = x.sets.filter((old) => !isWarm(old)).map((old) => ({ ...store.newSet(nex, {}), kind: old.kind, done: false }));
      x.sets = store.withWarmup(st, nex, work.length ? work : store.defaultSetsFor(nex));
    }) }), 280);
  };
  body.querySelector('#wm-del').onclick = async () => {
    closeSheet();
    await new Promise((r) => setTimeout(r, 280));
    const done = e.sets.some((x) => x.done);
    if (done && !(await confirmSheet({ title: 'Übung entfernen?', text: 'Erledigte Sätze dieser Übung gehen verloren.', ok: 'Entfernen', danger: true }))) return;
    act((st, a) => { a.exercises = a.exercises.filter((y) => y.uid !== uid); if (a.rest?.exUid === uid) a.rest = null; });
  };
}

function setMenu(uid, j) {
  const e = exUidOf(store.get(), uid);
  if (!e) return;
  const set = e.sets[j];
  const body = openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">${setName(e.sets, j)}</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <div class="list">${Object.entries(SET_KINDS).map(([k, v]) => `<button class="row" data-kind="${k}"><span class="set-no k-${k}" style="width:30px">${v.short || workOf(e.sets.slice(0, j)).length + 1}</span><span class="grow">${v.label}</span>${set.kind === k ? icon('check') : ''}</button>`).join('')}</div>
    <button class="btn danger block section" id="sm-del" ${canRemove(e.sets, j) ? '' : 'disabled'}>${icon('trash')}Satz löschen</button>`);
  body.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { closeSheet(); act((st, a) => { a.exercises.find((y) => y.uid === uid).sets[j].kind = b.dataset.kind; }); }; });
  body.querySelector('#sm-del').onclick = () => { closeSheet(); removeSet(uid, () => j); };
}

async function finish() {
  const s = store.get();
  const a = s.active;
  if (!a) return;
  const done = a.exercises.reduce((n, e) => n + workOf(e.sets).filter((x) => x.done).length, 0);
  const open = a.exercises.reduce((n, e) => n + workOf(e.sets).filter((x) => !x.done).length, 0);
  if (!done) {
    const ok = await confirmSheet({ title: 'Noch kein Satz abgehakt', text: 'Ohne erledigte Sätze wird nichts gespeichert. Training verwerfen?', ok: 'Verwerfen', danger: true, cancel: 'Weiter trainieren' });
    if (ok) { store.update((st) => { st.active = null; }, { render: false }); go('heute', { replace: true }); }
    return;
  }
  if (open) {
    const ok = await confirmSheet({ title: 'Training beenden?', text: `${open} ${open === 1 ? 'Satz ist' : 'Sätze sind'} nicht abgehakt und ${open === 1 ? 'wird' : 'werden'} nicht gespeichert.`, ok: 'Beenden und speichern', cancel: 'Weiter trainieren' });
    if (!ok) return;
  }
  const session = store.finalizeSession(a);
  session.prs = detectPRs(session, s.history, store.exOf);
  store.update((st) => { st.history.push(session); st.active = null; }, { render: false });
  go(`fertig/${session.id}`, { replace: true });
}

const actions = {
  'wo-name': (el) => act((st, a) => { a.name = el.value; }, { render: false }),
  'set-val': (el) => {
    act((st, a) => {
      const e = a.exercises.find((y) => y.uid === el.dataset.u);
      if (!e) return;
      const j = +el.dataset.j, k = el.dataset.k;
      const f = fieldsFor(store.exOf(e.exId)).find((x) => x.k === k);
      const set = e.sets[j];
      const v = fromInput(f, el.value);
      set[k] = v;
      if (VALS.some((x) => has(set[x]))) set.m = true; else delete set.m;
      if (isWarm(set)) {
        // Eigenes Aufwärmgewicht merken, gilt ab jetzt für diese Übung.
        if (k === 'w') { const cfg = store.exSetting(st, e.exId); if (has(v)) cfg.ww = v; else delete cfg.ww; }
      } else if (has(v)) propagate(e, j, { [k]: v });
    }, { render: false });
    refreshInputs(el.dataset.u);
  },
  'set-check': (el) => {
    const s = store.get();
    const e = exUidOf(s, el.dataset.u);
    if (!e) return;
    const j = +el.dataset.j;
    const set = e.sets[j];
    const ex = store.exOf(e.exId);
    if (set.done) { act((st, a) => { a.exercises.find((y) => y.uid === e.uid).sets[j].done = false; }); return; }
    // Leere Felder mit dem Platzhalter füllen.
    const fill = {};
    for (const f of fieldsFor(ex)) {
      const v = set[f.k];
      if (!has(v)) { const h = hint(s, e, j, f.k); if (h !== '') fill[f.k] = parseNum(h); }
    }
    const merged = { ...set, ...fill };
    const need = ex?.type === 'duration' || ex?.type === 'cardio' ? 'sec' : 'r';
    if (!parseNum(merged[need])) {
      toast(need === 'sec' ? 'Trag zuerst die Zeit ein' : 'Trag zuerst die Wiederholungen ein');
      document.querySelector(`[data-fk="v-${e.uid}-${j}-${need}"]`)?.focus();
      return;
    }
    popKey = `${e.uid}-${j}`;
    haptic(15);
    act((st, a) => {
      const x = a.exercises.find((y) => y.uid === e.uid);
      Object.assign(x.sets[j], fill, { done: true });
      const vals = {};
      for (const f of fieldsFor(ex)) vals[f.k] = x.sets[j][f.k];
      propagate(x, j, vals);
      const left = openWork(a);
      if (ex?.type !== 'cardio' && left) startRest(st, x, isWarm(set)); else if (!left) a.rest = null;
    });
    popKey = null;
    if (setIsPR({ ...merged, done: true }, ex, s.history)) toast(`${icon('trophy')}Neuer Rekord: ${esc(ex.name)}`, 'pr');
    document.activeElement?.blur?.();
  },
  'set-prev': (el) => {
    const s = store.get();
    const e = exUidOf(s, el.dataset.u);
    if (!e) return;
    const prev = previousSets(s.history, e.exId);
    const j = +el.dataset.j;
    const p = prevFor(prev, e.sets, j);
    if (!p) return;
    act((st, a) => {
      const ae = a.exercises.find((y) => y.uid === e.uid);
      const x = ae?.sets[j];
      if (!x) return;
      const vals = {};
      for (const k of VALS) if (p[k] !== undefined && k in x) { x[k] = p[k]; vals[k] = p[k]; }
      x.m = true;
      propagate(ae, j, vals);
    });
  },
  'set-add': (el) => act((st, a) => {
    const e = a.exercises.find((y) => y.uid === el.dataset.u);
    const last = e.sets[e.sets.length - 1];
    const ns = store.newSet(store.exOf(e.exId), {});
    if (last) { ns.target = last.target ? { ...last.target } : undefined; for (const k of ['w', 'r', 'sec', 'km']) if (k in ns && last[k] !== '' && last[k] !== undefined) ns.target = { ...(ns.target || {}), [k]: last[k] }; }
    e.sets.push(ns);
  }),
  'set-remove': (el) => removeSet(el.dataset.u, lastOpen),
  'set-menu': (el) => setMenu(el.dataset.u, +el.dataset.j),
  'wx-menu': (el) => exMenu(el.dataset.u),
  'wo-add': () => openPicker({
    onPick: (ids) => act((st, a) => {
      for (const id of ids) {
        const ex = store.exOf(id);
        a.exercises.push({ uid: store.uid(), exId: id, rest: ex?.mechanic === 'compound' ? Math.max(st.profile.restDefault, 120) : st.profile.restDefault, note: '', sets: store.withWarmup(st, ex, store.defaultSetsFor(ex).map((x) => ({ ...store.newSet(ex, {}), kind: 'normal', target: store.cleanSet(x) }))) });
      }
    }),
  }),
  'wo-finish': () => finish(),
  'wo-discard': async () => {
    const ok = await confirmSheet({ title: 'Training verwerfen?', text: 'Alle Sätze dieser Einheit gehen verloren.', ok: 'Verwerfen', danger: true });
    if (!ok) return;
    store.update((st) => { st.active = null; }, { render: false });
    go('heute', { replace: true });
  },
  'rest-add': (el) => {
    act((st, a) => {
      if (!a.rest) return;
      a.rest.until += +el.dataset.d * 1000;
      a.rest.total = Math.max(15, a.rest.total + +el.dataset.d);
      if (a.rest.until > Date.now()) a.rest.fired = false;
    }, { render: false });
    tickWorkout();
  },
  'rest-skip': () => { act((st, a) => { a.rest = null; }, { render: false }); renderRestbar(); },
};

export default { render, actions };
