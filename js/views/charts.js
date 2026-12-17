// Kleine SVG-Diagramme ohne Bibliothek. Farben kommen aus dem CSS (.chart ...).
import { fmt } from '../calc.js';
import { esc } from '../ui.js';

const W = 340;

// Balken je Woche. points: [{ label, value }], letzter Balken ist die laufende Woche.
export function barChart(points, { height = 130, target = null, hit = null, unit = '', digits = 0 } = {}) {
  const n = points.length;
  if (!n) return '';
  const top = 18, bottom = 20, h = height - top - bottom;
  const max = Math.max(1, target || 0, ...points.map((p) => p.value)) * 1.08;
  const gap = n > 20 ? 2 : 5;
  const bw = (W - gap * (n - 1)) / n;
  const y = (v) => top + h - (v / max) * h;
  const labelEvery = Math.ceil(n / 6);
  let out = '';
  for (let k = 0; k <= 2; k++) {
    const gy = top + (h / 2) * k;
    out += `<line class="grid" x1="0" x2="${W}" y1="${gy}" y2="${gy}"/>`;
  }
  points.forEach((p, i) => {
    const x = i * (bw + gap);
    const bh = Math.max(p.value > 0 ? 3 : 0, (p.value / max) * h);
    const cls = i === n - 1 ? 'bar cur' : hit && hit(p) ? 'bar hit' : 'bar';
    out += `<rect class="${cls}" x="${x.toFixed(1)}" y="${(top + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(4, bw / 3).toFixed(1)}"><title>${esc(p.label)}: ${fmt(p.value, digits)} ${esc(unit)}</title></rect>`;
    if ((n - 1 - i) % labelEvery === 0) out += `<text x="${(x + bw / 2).toFixed(1)}" y="${height - 4}" text-anchor="middle">${esc(p.label)}</text>`;
  });
  const last = points[n - 1];
  if (last.value > 0) {
    const x = (n - 1) * (bw + gap) + bw / 2;
    out += `<text class="vlabel" x="${Math.min(W - 6, x).toFixed(1)}" y="${(y(last.value) - 5).toFixed(1)}" text-anchor="${x > W - 20 ? 'end' : 'middle'}">${fmt(last.value, digits)}</text>`;
  }
  if (target) out += `<line class="target" x1="0" x2="${W}" y1="${y(target).toFixed(1)}" y2="${y(target).toFixed(1)}"/>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${height}" role="img">${out}</svg>`;
}

// Linie über Zeit. points: [{ t, value, label }] aufsteigend nach t.
export function lineChart(points, { height = 140, unit = '', digits = 1 } = {}) {
  if (points.length < 2) return '';
  const top = 18, bottom = 20, left = 4, right = 30, h = height - top - bottom, w = W - left - right;
  const vals = points.map((p) => p.value);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max((hi - lo) * 0.2, hi * 0.02, 1);
  lo -= pad; hi += pad;
  const t0 = points[0].t, t1 = points[points.length - 1].t || t0 + 1;
  const x = (t) => left + ((t - t0) / Math.max(1, t1 - t0)) * w;
  const y = (v) => top + h - ((v - lo) / (hi - lo)) * h;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const area = `${d} L${x(t1).toFixed(1)} ${top + h} L${x(t0).toFixed(1)} ${top + h} Z`;
  let out = `<defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#F4B740" stop-opacity=".28"/><stop offset="1" stop-color="#F4B740" stop-opacity="0"/></linearGradient></defs>`;
  for (let k = 0; k <= 2; k++) {
    const gy = top + (h / 2) * k;
    const v = hi - ((hi - lo) / 2) * k;
    out += `<line class="grid" x1="0" x2="${W - right + 4}" y1="${gy}" y2="${gy}"/><text x="${W}" y="${gy + 3.5}" text-anchor="end">${fmt(v, v >= 100 || hi - lo > 6 ? 0 : digits)}</text>`;
  }
  out += `<path class="area" d="${area}"/><path class="line" d="${d}"/>`;
  const first = points[0], last = points[points.length - 1];
  out += `<text x="${left}" y="${height - 4}">${esc(first.label)}</text><text x="${W - right}" y="${height - 4}" text-anchor="end">${esc(last.label)}</text>`;
  points.forEach((p) => { out += `<circle class="dot" cx="${x(p.t).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="${points.length > 24 ? 2.5 : 3.5}"><title>${esc(p.label)}: ${fmt(p.value, digits)} ${esc(unit)}</title></circle>`; });
  return `<svg class="chart" viewBox="0 0 ${W} ${height}" role="img">${out}</svg>`;
}
