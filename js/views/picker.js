// Übungsauswahl als Sheet (Pläne und Training).
import * as store from '../store.js';
import { MUSCLES, MUSCLE_GROUPS, EQUIPMENT, musclesOf } from '../data/meta.js';
import { esc, icon, openSheet, updateSheet, closeSheet } from '../ui.js';

export function norm(s) {
  return String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}

// Muskelfilter: '' (alle), 'g:<bereich>' (z. B. g:beine) oder ein Muskelschlüssel.
// Eine Übung passt über Haupt- und Nebengruppen, erscheint also unter mehreren Gruppen.
export function matchesMuscle(ex, filter) {
  if (!filter) return true;
  const ms = musclesOf(ex);
  if (filter.startsWith('g:')) return ms.some((m) => MUSCLES[m].group === filter.slice(2));
  return ms.includes(filter);
}

// 0: Hauptgruppe passt, 1: nur über Nebengruppen.
function muscleRank(ex, filter) {
  if (!filter) return 0;
  if (filter.startsWith('g:')) return MUSCLES[ex.muscle]?.group === filter.slice(2) ? 0 : 1;
  return ex.muscle === filter ? 0 : 1;
}

export function searchExercises(list, q, muscle, equip) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  return list.filter((e) => {
    if (!matchesMuscle(e, muscle)) return false;
    if (equip && e.equipment !== equip) return false;
    if (!words.length) return true;
    const ms = musclesOf(e);
    const hay = norm(`${e.name} ${e.variant || ''} ${EQUIPMENT[e.equipment] || ''} ${ms.map((m) => `${MUSCLES[m].label} ${MUSCLE_GROUPS[MUSCLES[m].group]}`).join(' ')}`);
    return words.every((w) => hay.includes(w));
  });
}

// Treffer mit passender Hauptgruppe zuerst, dann alphabetisch.
export function sortExercises(list, muscle) {
  return list.sort((a, b) => muscleRank(a, muscle) - muscleRank(b, muscle) || a.name.localeCompare(b.name, 'de') || (a.variant || '').localeCompare(b.variant || '', 'de'));
}

// Vorschläge zum Ersetzen: erst gleiche Hauptgruppe, dann Überschneidung bei den Nebengruppen.
export function replacementGroups(list, orig) {
  const om = musclesOf(orig);
  const same = [], near = [];
  for (const e of list) {
    if (e.id === orig.id) continue;
    if (e.muscle === orig.muscle) { same.push(e); continue; }
    const shared = musclesOf(e).filter((m) => om.includes(m));
    if (shared.length) near.push({ e, score: (om.includes(e.muscle) ? 2 : 0) + shared.length });
  }
  const byName = (a, b) => a.name.localeCompare(b.name, 'de') || (a.variant || '').localeCompare(b.variant || '', 'de');
  same.sort(byName);
  near.sort((a, b) => b.score - a.score || byName(a.e, b.e));
  return { same, near: near.map((x) => x.e) };
}

// Zwei Chipreihen: Bereiche, darunter die feinen Gruppen des gewählten Bereichs.
export function muscleChips(sel, attr) {
  const group = sel.startsWith('g:') ? sel.slice(2) : MUSCLES[sel]?.group || '';
  const subs = group ? Object.entries(MUSCLES).filter(([, m]) => m.group === group) : [];
  return `<div class="chips scroll-x">
      <button class="chip ${!sel ? 'on' : ''}" ${attr}="">Alle</button>
      ${Object.entries(MUSCLE_GROUPS).map(([k, l]) => `<button class="chip ${group === k ? 'on' : ''}" ${attr}="g:${k}">${esc(l)}</button>`).join('')}
    </div>
    ${subs.length > 1 ? `<div class="chips scroll-x sub">
      <button class="chip ${sel === `g:${group}` ? 'on' : ''}" ${attr}="g:${group}">Alle ${esc(MUSCLE_GROUPS[group])}</button>
      ${subs.map(([k, m]) => `<button class="chip ${sel === k ? 'on' : ''}" ${attr}="${k}">${esc(m.label)}</button>`).join('')}
    </div>` : ''}`;
}

export function exBadge(ex, attrs = '') {
  const m = MUSCLES[ex?.muscle];
  return `<span class="ex-badge m-${ex?.muscle} g-${m?.group || 'ganz'}" ${attrs}>${esc(m?.short || '?')}</span>`;
}

export function recentExerciseIds(limit = 8) {
  const seen = [];
  const h = [...store.get().history].sort((a, b) => b.start - a.start);
  for (const s of h) for (const e of s.exercises) if (!seen.includes(e.exId)) seen.push(e.exId);
  return seen.slice(0, limit);
}

export function exRow(ex, { selected = false, action = 'pick-toggle', extra = '' } = {}) {
  return `<button class="ex-row ${selected ? 'sel' : ''}" data-a="${action}" data-id="${esc(ex.id)}">
    ${exBadge(ex)}
    <span class="ex-txt"><b>${esc(ex.name)}</b><small>${esc([ex.variant, MUSCLES[ex.muscle]?.label].filter(Boolean).join(', '))}</small></span>
    ${extra}${selected ? `<span class="tick">${icon('check')}</span>` : ''}
  </button>`;
}

// like: id der Übung, die ersetzt wird. Dann erst passende Übungen, Schalter hebt den Filter auf.
export function openPicker({ title = 'Übung hinzufügen', single = false, onPick, like = null }) {
  const st = { q: '', muscle: '', sel: [], all: false };
  const orig = like ? store.exOf(like) : null;
  const row = (e) => exRow(e, { selected: st.sel.includes(e.id) });
  const none = `<p class="empty-inline">Keine Übung gefunden. Lege sie unter Übungen als eigene Übung an.</p>`;

  const listHtml = () => {
    const list = searchExercises(store.allExercises(), st.q, st.muscle, '');
    if (orig && !st.all) {
      const { same, near } = replacementGroups(list, orig);
      if (!same.length && !near.length) return `<p class="empty-inline">Keine passende Übung. Schalte „Alle Übungen anzeigen“ ein.</p>`;
      return `${same.length ? `<h3 class="list-h">Gleiche Hauptgruppe: ${esc(MUSCLES[orig.muscle]?.label || '')}</h3>${same.map(row).join('')}` : ''}
        ${near.length ? `<h3 class="list-h">Überschneidung bei den Muskelgruppen</h3>${near.map(row).join('')}` : ''}`;
    }
    const recent = !st.q && !st.muscle && !orig ? recentExerciseIds().map(store.exOf).filter(Boolean) : [];
    sortExercises(list, st.muscle);
    return `${recent.length ? `<h3 class="list-h">Zuletzt trainiert</h3>${recent.map(row).join('')}<h3 class="list-h">Alle Übungen</h3>` : ''}
      ${list.length ? list.map(row).join('') : none}`;
  };

  const html = () => `<div class="picker">
      <div class="sheet-head"><h2 class="sheet-title">${esc(title)}</h2>
        <button class="icon-btn" data-a="sheet-close" aria-label="Schließen">${icon('x')}</button></div>
      ${orig ? `<p class="pk-orig">Statt <b>${esc(store.exName(orig))}</b></p>` : ''}
      <label class="search">${icon('search')}<input id="pk-q" type="search" placeholder="Übung suchen" value="${esc(st.q)}" autocomplete="off" autocorrect="off"></label>
      ${orig ? `<button class="row pk-all" id="pk-all" role="switch" aria-checked="${st.all}"><span class="grow">Alle Übungen anzeigen</span><span class="switch ${st.all ? 'on' : ''}"></span></button>` : ''}
      ${muscleChips(st.muscle, 'data-pk-m')}
      <div class="pk-list">${listHtml()}</div>
      ${single ? '' : `<div class="pk-foot"><button class="btn primary block" id="pk-ok" ${st.sel.length ? '' : 'disabled'}>${st.sel.length ? `${st.sel.length} ${st.sel.length === 1 ? 'Übung' : 'Übungen'} hinzufügen` : 'Übungen auswählen'}</button></div>`}
    </div>`;

  const body = openSheet(html(), { tall: true });
  const wire = () => {
    const q = body.querySelector('#pk-q');
    q.oninput = () => {
      st.q = q.value;
      const pos = q.selectionStart;
      refresh();
      const nq = body.querySelector('#pk-q');
      nq.focus(); nq.setSelectionRange(pos, pos);
    };
    body.querySelectorAll('[data-pk-m]').forEach((b) => { b.onclick = () => { st.muscle = b.dataset.pkM; refresh(); }; });
    const allSw = body.querySelector('#pk-all');
    if (allSw) allSw.onclick = () => { st.all = !st.all; refresh(); };
    body.querySelectorAll('[data-a="pick-toggle"]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const id = b.dataset.id;
        if (single) { closeSheet(); onPick([id]); return; }
        st.sel = st.sel.includes(id) ? st.sel.filter((x) => x !== id) : [...st.sel, id];
        refresh();
      };
    });
    const ok = body.querySelector('#pk-ok');
    if (ok) ok.onclick = () => { const ids = st.sel; closeSheet(); onPick(ids); };
  };
  const refresh = () => { updateSheet(html()); wire(); };
  wire();
}
