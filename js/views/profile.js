// Profil: Körperdaten, Ziele, Einstellungen, Datensicherung.
import * as store from '../store.js';
import { parseNum, fmt, STRENGTH_MET } from '../calc.js';
import { GOALS } from '../data/meta.js';
import { esc, icon, openSheet, confirmSheet, toast } from '../ui.js';
import { go } from '../app.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function render(s) {
  const p = s.profile;
  const total = s.history.length;
  const opt = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  return `
    <h1 class="large-title">Profil</h1>
    <div class="card">
      <label class="field"><span>Name</span><input class="input" data-in="pf-name" data-fk="pf-name" value="${esc(p.name)}" placeholder="Wie sollen wir dich nennen?" autocomplete="given-name"></label>
      <div class="grid2">
        <label class="field"><span>Gewicht in kg</span><input class="input" inputmode="decimal" data-in="pf-num" data-k="weight" data-min="30" data-max="300" value="${fmt(store.latestBodyweight())}"></label>
        <label class="field"><span>Größe in cm</span><input class="input" inputmode="numeric" data-in="pf-num" data-k="height" data-min="120" data-max="230" value="${p.height}"></label>
        <label class="field"><span>Alter</span><input class="input" inputmode="numeric" data-in="pf-num" data-k="age" data-min="12" data-max="99" value="${p.age}"></label>
        <label class="field"><span>Geschlecht</span><select class="select" data-ch="pf-sel" data-k="sex">${opt({ m: 'Männlich', w: 'Weiblich', d: 'Divers' }, p.sex)}</select></label>
      </div>
      <label class="field" style="margin-bottom:0"><span>Ziel</span><select class="select" data-ch="pf-sel" data-k="goal">${opt(GOALS, p.goal)}</select></label>
    </div>

    <h2 class="sub-title">Training</h2>
    <div class="list">
      <div class="row"><div class="grow"><b>Wochenziel</b><small>Trainings pro Woche für deine Serie</small></div>
        <div class="stepper"><button data-a="pf-step" data-k="weeklyTarget" data-d="-1" aria-label="Weniger">${icon('minus')}</button><span class="num cond">${p.weeklyTarget}</span><button data-a="pf-step" data-k="weeklyTarget" data-d="1" aria-label="Mehr">${icon('plus')}</button></div></div>
      <div class="row"><div class="grow"><b>Standardpause</b><small>für neu hinzugefügte Übungen</small></div>
        <div class="stepper"><button data-a="pf-step" data-k="restDefault" data-d="-15" aria-label="Kürzer">${icon('minus')}</button><span class="num cond">${p.restDefault}s</span><button data-a="pf-step" data-k="restDefault" data-d="15" aria-label="Länger">${icon('plus')}</button></div></div>
      <button class="row" data-a="pf-sound" role="switch" aria-checked="${p.sound}"><div class="grow"><b>Ton am Pausenende</b><small>Drei kurze Töne, wenn die Pause um ist</small></div><span class="switch ${p.sound ? 'on' : ''}"></span></button>
    </div>

    <h2 class="sub-title">Daten</h2>
    <div class="list">
      <button class="row" data-a="pf-export">${icon('download')}<div class="grow"><b>Daten sichern</b><small>${total} ${total === 1 ? 'Training' : 'Trainings'}, ${s.plans.length} ${s.plans.length === 1 ? 'Plan' : 'Pläne'} als Datei</small></div>${icon('chevR', 'chev')}</button>
      <label class="row" style="cursor:pointer">${icon('upload')}<div class="grow"><b>Sicherung einspielen</b><small>ersetzt alle Daten auf diesem Gerät</small></div>${icon('chevR', 'chev')}
        <input type="file" accept="application/json,.json" data-ch="pf-import" hidden></label>
      <button class="row" data-a="pf-kcal">${icon('info')}<div class="grow"><b>So rechnen wir Kalorien</b><small>Schätzung über MET und Körpergewicht</small></div>${icon('chevR', 'chev')}</button>
      <button class="row" data-a="pf-reset" style="color:var(--rose)">${icon('trash')}<div class="grow"><b>Alles zurücksetzen</b></div></button>
    </div>
    <p class="muted" style="font-size:13px;margin:14px 4px 0">Deine Daten bleiben nur auf diesem Gerät. Sichere sie ab und zu, besonders bevor du Safari-Daten löschst.</p>
    <p class="muted" style="font-size:12px;margin:10px 4px 0;color:var(--fog-2)">Kraftraum 1.0</p>
  `;
}

function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function exportData() {
  const s = store.get();
  const d = new Date();
  const name = `kraftraum-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const text = JSON.stringify({ app: 'kraftraum', exported: d.toISOString(), ...s }, null, 1);
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Kraftraum Sicherung' });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  download(name, text);
  toast(`${icon('check')}Sicherung gespeichert`);
}

async function importData(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('Die Datei ist keine gültige Sicherung'); return; }
  if (!data || typeof data !== 'object' || data.app !== 'kraftraum' || !Array.isArray(data.history) || !data.profile) { toast('Die Datei ist keine Kraftraum-Sicherung'); return; }
  const ok = await confirmSheet({ title: 'Sicherung einspielen?', text: `${data.history.length} Trainings und ${(data.plans || []).length} Pläne ersetzen alle Daten auf diesem Gerät.`, ok: 'Einspielen', danger: true });
  if (!ok) return;
  delete data.app; delete data.exported;
  let saved = false;
  try { saved = store.replaceState(data, { backup: true }); } catch (e) { console.error(e); }
  toast(saved ? `${icon('check')}Sicherung eingespielt` : 'Einspielen fehlgeschlagen');
}

function kcalInfo() {
  openSheet(`
    <div class="sheet-head"><h2 class="sheet-title">So rechnen wir Kalorien</h2><button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
    <ul class="cues" style="margin-top:4px">
      <li><span>Kalorien sind eine <b>Schätzung</b> über MET-Werte (Compendium of Physical Activities) mal Körpergewicht mal Zeit.</span></li>
      <li><span>Krafttraining zählt mit MET ${fmt(STRENGTH_MET)}. Gezählt wird die Trainingszeit, höchstens 4 Minuten pro abgehaktem Satz, damit ein vergessenes Beenden nichts verfälscht.</span></li>
      <li><span>Cardio rechnet mit dem MET der jeweiligen Übung und der eingetragenen Dauer.</span></li>
    </ul>
    <p class="muted" style="margin-top:16px;font-size:14px">Pulsuhren messen genauer. Für den Vergleich deiner Wochen reicht die Schätzung gut. Ein aktuelles Körpergewicht macht sie besser.</p>`);
}

const actions = {
  'pf-name': (el) => store.update((s) => { s.profile.name = el.value.trim().slice(0, 30); }, { render: false }),
  // Beim Tippen nur gültige Werte übernehmen, ohne neu zu zeichnen.
  'pf-num': (el) => {
    const k = el.dataset.k;
    const v = parseNum(el.value);
    if (v === null || v < +el.dataset.min || v > +el.dataset.max) return;
    store.update((s) => {
      s.profile[k] = k === 'weight' ? Math.round(v * 10) / 10 : Math.round(v);
      if (k === 'weight') {
        const d = new Date();
        const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        s.bodyweight = s.bodyweight.filter((b) => b.date !== date);
        s.bodyweight.push({ date, kg: s.profile.weight });
      }
    }, { render: false });
  },
  'pf-sel': (el) => store.update((s) => { s.profile[el.dataset.k] = el.value; }),
  'pf-step': (el) => store.update((s) => {
    const k = el.dataset.k;
    if (k === 'weeklyTarget') s.profile.weeklyTarget = clamp(s.profile.weeklyTarget + +el.dataset.d, 1, 7);
    if (k === 'restDefault') s.profile.restDefault = clamp(s.profile.restDefault + +el.dataset.d, 15, 300);
  }),
  'pf-sound': () => store.update((s) => { s.profile.sound = !s.profile.sound; }),
  'pf-export': () => exportData(),
  'pf-import': (el) => importData(el),
  'pf-kcal': () => kcalInfo(),
  'pf-reset': async () => {
    const ok = await confirmSheet({ title: 'Wirklich alles löschen?', text: 'Pläne, Trainings, Rekorde und Profil werden auf diesem Gerät gelöscht. Sichere vorher deine Daten, wenn du sie behalten willst.', ok: 'Alles löschen', danger: true });
    if (!ok) return;
    store.replaceState(store.defaultState());
    go('start', { replace: true });
  },
};

export default { render, actions };
