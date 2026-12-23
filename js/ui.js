// UI-Helfer: Escaping, Icons, Bottom-Sheets, Toasts, Ton.

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  plans: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevR: '<path d="m9 5 7 7-7 7"/>',
  chevL: '<path d="m15 5-7 7 7 7"/>',
  chevD: '<path d="m5 9 7 7 7-7"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.6 1.2 2.5 2.2 2.5C11 8.5 11 6 12 3Z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  play: '<path d="M7 4.5v15L19.5 12 7 4.5Z" fill="currentColor" stroke="none"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/>',
  scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 9.5a6 6 0 0 1 8 0l-2.5 3a2 2 0 0 0-3 0L8 9.5Z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  bolt: '<path d="M13 3 5 13.5h6L10.5 21 19 10h-6L13 3Z"/>',
  note: '<path d="M5 4h14v11l-5 5H5V4Z"/><path d="M14 20v-5h5"/>',
  swap: '<path d="M7 4 4 7l3 3M4 7h12a4 4 0 0 1 0 8M17 20l3-3-3-3M20 17H8"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  volume: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>',
  sparkle: '<path d="M12 3.5 13.8 10 20.5 12l-6.7 2-1.8 6.5-1.8-6.5L3.5 12l6.7-2L12 3.5Z"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

// Bottom-Sheet. html wird in #sheet gesetzt, onClose optional.
let sheetClose = null;
export function openSheet(html, { onClose, tall = false, cls = '' } = {}) {
  const root = document.getElementById('sheet');
  root.innerHTML = `<div class="sheet-backdrop" data-a="sheet-close"></div>
    <section class="sheet ${tall ? 'tall' : ''} ${cls}" role="dialog" aria-modal="true">
      <div class="sheet-grip" data-a="sheet-close"></div>
      <div class="sheet-body">${html}</div>
    </section>`;
  root.classList.add('open');
  document.body.classList.add('sheet-open');
  sheetClose = onClose || null;
  requestAnimationFrame(() => root.classList.add('shown'));
  enableSheetSwipe(root.querySelector('.sheet'));
  return root.querySelector('.sheet-body');
}

export function updateSheet(html) {
  const body = document.querySelector('#sheet .sheet-body');
  if (body) {
    const scroll = body.scrollTop;
    body.innerHTML = html;
    body.scrollTop = scroll;
  }
}

export function sheetIsOpen() {
  return document.getElementById('sheet').classList.contains('open');
}

export function closeSheet() {
  const root = document.getElementById('sheet');
  if (!root.classList.contains('open')) return;
  root.classList.remove('shown');
  document.body.classList.remove('sheet-open');
  const cb = sheetClose; sheetClose = null;
  setTimeout(() => { if (!root.classList.contains('shown')) { root.classList.remove('open'); root.innerHTML = ''; } }, 260);
  cb && cb();
}

// Nach unten wischen schließt das Sheet (nur wenn ganz oben gescrollt).
function enableSheetSwipe(sheet) {
  let y0 = null, dy = 0;
  const body = sheet.querySelector('.sheet-body');
  sheet.addEventListener('touchstart', (e) => {
    if (body.scrollTop > 0 || e.target.closest('input,textarea,select')) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0;
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (y0 === null) return;
    sheet.style.transform = '';
    if (dy > 110) closeSheet();
    y0 = null;
  });
}

// Bestätigungsdialog als Sheet. Liefert ein Promise<boolean>.
export function confirmSheet({ title, text, ok = 'OK', danger = false, cancel = 'Abbrechen' }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; resolve(v); };
    openSheet(`<div class="confirm">
      <h2 class="sheet-title">${esc(title)}</h2>
      ${text ? `<p class="muted">${esc(text)}</p>` : ''}
      <div class="confirm-actions">
        <button class="btn ${danger ? 'danger' : 'primary'} block" id="cf-ok">${esc(ok)}</button>
        <button class="btn ghost block" id="cf-cancel">${esc(cancel)}</button>
      </div></div>`, { onClose: () => finish(false) });
    document.getElementById('cf-ok').onclick = () => { finish(true); closeSheet(); };
    document.getElementById('cf-cancel').onclick = () => closeSheet();
  });
}

let toastTimer = null;
export function toast(msg, kind = '', ms = 2600) {
  const t = document.getElementById('toast');
  t.className = `toast show ${kind}`;
  t.innerHTML = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, ms);
}

// Ton am Ende der Pause. iOS erlaubt Audio erst nach einer Berührung, unlockAudio() im ersten Tap aufrufen.
let actx = null;
export function unlockAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch { /* ohne Ton weiter */ }
}

export function beep(times = 3) {
  if (!actx) return;
  const t0 = actx.currentTime;
  for (let i = 0; i < times; i++) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.value = i === times - 1 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.28);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + i * 0.28 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.28 + 0.22);
    o.connect(g).connect(actx.destination);
    o.start(t0 + i * 0.28);
    o.stop(t0 + i * 0.28 + 0.25);
  }
}

export function haptic(ms = 12) {
  try { navigator.vibrate && navigator.vibrate(ms); } catch { /* iOS ohne Vibration */ }
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Gute Nacht';
  if (h < 11) return 'Guten Morgen';
  if (h < 17) return 'Hallo';
  if (h < 22) return 'Guten Abend';
  return 'Gute Nacht';
}

export const dateFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' });
export const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
export const weekdayShort = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
export const timeFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

export function relDay(ts, now = Date.now()) {
  const a = new Date(ts); a.setHours(0, 0, 0, 0);
  const b = new Date(now); b.setHours(0, 0, 0, 0);
  const d = Math.round((b - a) / 86400000);
  if (d === 0) return 'Heute';
  if (d === 1) return 'Gestern';
  if (d < 7) return `vor ${d} Tagen`;
  return dayMonth.format(ts);
}
