// Eingabefelder je Übungstyp. Cardio-Dauer wird in Minuten eingegeben, aber in Sekunden gespeichert.
import { parseNum, fmt } from '../calc.js';
import { esc } from '../ui.js';

export function fieldsFor(ex) {
  switch (ex?.type) {
    case 'bodyweight': return [{ k: 'w', u: '+kg', head: 'Zusatz', mode: 'decimal' }, { k: 'r', u: 'Wdh', head: 'Wdh.', mode: 'numeric' }];
    case 'assisted': return [{ k: 'w', u: '-kg', head: 'Hilfe', mode: 'decimal' }, { k: 'r', u: 'Wdh', head: 'Wdh.', mode: 'numeric' }];
    case 'duration': return [{ k: 'sec', u: 'Sek', head: 'Sekunden', mode: 'numeric' }];
    case 'cardio': return [{ k: 'sec', u: 'Min', head: 'Minuten', mode: 'decimal', min: true }, { k: 'km', u: 'km', head: 'km', mode: 'decimal' }];
    default: return [{ k: 'w', u: 'kg', head: 'kg', mode: 'decimal' }, { k: 'r', u: 'Wdh', head: 'Wdh.', mode: 'numeric' }];
  }
}

// Gespeicherten Wert für die Anzeige im Feld umwandeln.
export function toInput(f, v) {
  if (v === '' || v === null || v === undefined) return '';
  const n = parseNum(v);
  if (n === null) return '';
  if (f.min) return fmt(n / 60, 1);
  return fmt(n, 2);
}

// Eingabe in gespeicherten Wert umwandeln.
export function fromInput(f, raw) {
  const n = parseNum(raw);
  if (n === null || n < 0) return '';
  return f.min ? Math.round(n * 60) : n;
}

export function numInput(f, value, attrs, placeholder = '') {
  return `<label class="num-in"><input class="num" type="text" inputmode="${f.mode}" enterkeyhint="next" autocomplete="off" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="${esc(f.head)}" ${attrs}><span class="u">${esc(f.u)}</span></label>`;
}

// Kurztext eines Satzes, z. B. "60 × 8" oder "12 Min. · 2,1 km".
export function setText(ex, s) {
  if (!s) return '';
  const w = parseNum(s.w), r = parseNum(s.r), sec = parseNum(s.sec), km = parseNum(s.km);
  switch (ex?.type) {
    case 'duration': return sec ? `${fmt(sec, 0)} s` : '';
    case 'cardio': return [sec ? `${fmt(sec / 60, 0)} Min.` : '', km ? `${fmt(km, 2)} km` : ''].filter(Boolean).join(' · ');
    case 'bodyweight': return r ? (w ? `+${fmt(w)} × ${r}` : `${r} Wdh.`) : '';
    case 'assisted': return r ? `-${fmt(w || 0)} × ${r}` : '';
    default: return r ? `${fmt(w || 0)} × ${r}` : '';
  }
}
