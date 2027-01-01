// Small UI kit: escaping, icons, components, sheets, toast.
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  dumbbell: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  food: '<path d="M3 11h18a9 9 0 0 1-18 0zM9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>',
  body: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  more: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  play: '<path d="M8 5l11 7-11 7z"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  barcode: '<path d="M4 5v14M7 5v14M10 5v10M13 5v14M16 5v10M20 5v14"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', swap: '<path d="M7 4L4 7l3 3M4 7h13M17 20l3-3-3-3M20 17H7"/>', check: '<path d="M5 12l5 5 9-10"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  steps: '<path d="M8 3.5c1.7 0 2.5 2 2.5 4.5S9.7 12.5 8 12.5 5.5 10.5 5.5 8 6.3 3.5 8 3.5zM6 15h4v2.5a2 2 0 0 1-4 0zM16 6.5c1.7 0 2.5 2 2.5 4.5s-.8 4.5-2.5 4.5-2.5-2-2.5-4.5.8-4.5 2.5-4.5zM14 18h4v.5a2 2 0 0 1-4 0z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>', back: '<path d="M9 6l6 6-6 6"/>', fwd: '<path d="M15 6l-6 6 6 6"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-9z"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>', cart: '<path d="M3 4h2l2 12h11l2-8H6"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 21h6"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  scale: '<path d="M5 4h14l2 16H3zM9 9a3 3 0 0 1 6 0"/>', shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>', edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', eyeoff: '<path d="M3 3l18 18M10.6 6.1A9 9 0 0 1 21 12a9 9 0 0 1-2.4 3.3M6.5 6.6A9 9 0 0 0 3 12a9 9 0 0 0 12.4 5"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>', send: '<path d="M21 3L3 11l7 3 3 7z"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  pause: '<path d="M8 5v14M16 5v14"/>', refresh: '<path d="M20 11a8 8 0 1 0-2 5.3M20 4v7h-7"/>'
};
const DIRECTIONAL = { back: 1, fwd: 1, send: 1 };
export function icon(n, s = 20, sw = 1.8, cls = '') {
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="${DIRECTIONAL[n] ? 'flip ' : ''}${cls}" style="flex-shrink:0">${IC[n] || ''}</svg>`;
}
export const num = (v, size = 24, color = '') => `<span class="num" style="font-size:${size}px${color ? ';color:' + color : ''}">${v}</span>`;
export let numLocale = 'en-US'; export const setNumLocale = l => { numLocale = l; };
export const fmt = (n, d = 0) => { const v = Number(n) || 0; return v.toLocaleString(numLocale, { maximumFractionDigits: d, minimumFractionDigits: 0 }); };
export const tag = (t, kind = '', ic = '') => `<span class="tag ${kind}">${ic ? icon(ic, 13, 2.2) : ''}${t}</span>`;
export const kicker = (t, n = '') => `<div class="kicker">${n ? `<b>${n}</b>` : ''}<span>${t}</span></div>`;
export const ibtn = (ic, label, act, extra = '', cls = '') => `<button type="button" class="ibtn ${cls}" aria-label="${esc(label)}" ${act ? `data-a="${act}"` : ''} ${extra}>${icon(ic, 18)}</button>`;
export const btn = (t, act, kind = '', ic = '', extra = '') => `<button type="button" class="btn ${kind}" ${act ? `data-a="${act}"` : ''} ${extra}>${ic ? icon(ic, 18, 2) : ''}<span>${t}</span></button>`;
export const bar = (v, m, col = 'var(--acc)', h = 8) => `<div class="bar" style="height:${h}px"><i style="width:${Math.max(0, Math.min(100, m ? v / m * 100 : 0))}%;background:${col}"></i></div>`;
export const toggle = (on, act, label, extra = '') => `<button type="button" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}" class="toggle ${on ? 'on' : ''}" data-a="${act}" ${extra}></button>`;
export function seg(items, on, act) {
  return `<div class="seg" role="tablist">${items.map((t, i) => `<button type="button" role="tab" aria-selected="${i === on}" class="${i === on ? 'on' : ''}" data-a="${act}" data-v="${i}">${t}</button>`).join('')}</div>`;
}
// tab bar icons (1.3.0, from the approved kit): the plate with fork and knife, and a strong man or a girl with dumbbells for "Body"
const TI = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/>',
  dumbbell: '<path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/>',
  food: '<circle cx="12" cy="12.5" r="5.4"/><circle cx="12" cy="12.5" r="2.9" opacity=".55"/><path d="M2.6 3.5v5.2a1.4 1.4 0 0 0 2.8 0V3.5M4 9.9V21M21.4 3.5c-1.8 1.1-2.4 4.2-2.4 7.6h2.4V21"/>',
  body: '<circle cx="12" cy="4.3" r="2.2" fill="currentColor" stroke="none"/><path d="M8.3 8.1Q12 7.2 15.7 8.1L14.4 14.6Q12 15.2 9.6 14.6Z" fill="currentColor" stroke="none"/><path d="M8.4 9C6.4 9.4 4.4 9.8 4.3 6.4M15.6 9C17.6 9.4 19.6 9.8 19.7 6.4M10.6 15 9.9 21M13.4 15l.7 6" stroke-width="2.3"/><circle cx="4.3" cy="5.3" r="1.6" fill="currentColor" stroke="none"/><circle cx="19.7" cy="5.3" r="1.6" fill="currentColor" stroke="none"/><circle cx="6.1" cy="8.5" r="1.7" fill="currentColor" stroke="none"/><circle cx="17.9" cy="8.5" r="1.7" fill="currentColor" stroke="none"/>',
  bodyF: '<circle cx="12" cy="4.4" r="2.1" fill="currentColor" stroke="none"/><path d="M13.4 2.9c2.6-.6 3.9 1.3 3.2 4.1-.5-1.4-1.3-2.1-2.6-2.2" fill="currentColor" stroke="none"/><path d="M10 8.1Q12 7.5 14 8.1L13.3 11.6Q14.7 13.3 14.4 15.2H9.6Q9.3 13.3 10.7 11.6Z" fill="currentColor" stroke="none"/><path d="M10.1 9 6 10.2M13.9 9 18 10.2M10.7 15.2 10.2 21M13.3 15.2l.5 5.8" stroke-width="2"/><path d="M4.6 8.6v3.4M7 8.6v3.4M17 8.6v3.4M19.4 8.6v3.4" stroke-width="2.2"/>',
  camera: '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.7l1.5-2.5h6.6L16.8 7h2.7A1.5 1.5 0 0 1 21 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/><circle cx="12" cy="13" r="3.6"/>',
  more: '<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/>'
};
const HEART = '<path d="M12 20.5S3.5 15.3 3.5 9.4A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.5 2.1c0 5.9-8.5 11.1-8.5 11.1z"/>';
export const sparkle = (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l1.8 6.7 6.7 1.8-6.7 1.8L12 19.5l-1.8-6.7L3.5 11l6.7-1.8z"/></svg>`;
export const heart = (size = 16, cls = '') => `<svg class="hbeat ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${HEART}</svg>`;
export const isGirlTheme = () => typeof document !== 'undefined' && document.documentElement.dataset.girl === '1';
export const tabIcon = (name, size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TI[name === 'body' && isGirlTheme() ? 'bodyF' : name]}</svg>`;
// heart-shaped ring for the girls themes: the same value, drawn around a heart
let rgN = 0; // the big ring fills with the theme's two ring colours
const rgDef = id => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--rg1)"/><stop offset="1" style="stop-color:var(--rg2)"/></linearGradient></defs>`;
export function heartRing(v, m, size, inner, col) {
  const pct = Math.max(0, Math.min(1, m ? v / m : 0)); const sw = Math.max(7, Math.round(size / 11));
  const gid = col ? '' : 'rg' + (++rgN), stroke = col || `url(#${gid})`;
  const d = 'M50 90C22 70 6 52 6 33 6 18 17 8 30 8c9 0 16 5 20 13 4-8 11-13 20-13 13 0 24 10 24 25 0 19-16 37-44 57z';
  const half = ['M50 90C22 70 6 52 6 33 6 18 17 8 30 8c9 0 16 5 20 13', 'M50 90C78 70 94 52 94 33 94 18 83 8 70 8c-9 0-16 5-20 13']; // the two sides fill up together from the tip, so it always looks like a heart
  return `<div class="hring" style="position:relative;width:${size}px;height:${size}px;flex-shrink:0"><svg width="${size}" height="${size}" viewBox="-4 -2 108 102" aria-hidden="true">${gid ? rgDef(gid).replace('<linearGradient ', '<linearGradient gradientUnits="userSpaceOnUse" ').replace('x2="1" y2="1"', 'x2="100" y2="92"') : ''}
<path d="${d}" fill="none" stroke="var(--s2)" stroke-width="${sw * 100 / size}" stroke-linejoin="round"/>
${half.map(h => `<path d="${h}" fill="none" stroke="${stroke}" stroke-width="${sw * 100 / size}" stroke-linecap="${pct ? 'round' : 'butt'}" stroke-linejoin="round" pathLength="100" stroke-dasharray="100 200" stroke-dashoffset="${100 * (1 - pct)}" data-rp="${pct}" data-rc="100"/>`).join('')}</svg>
<div style="position:absolute;inset:0;padding-bottom:${Math.round(size * .1)}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">${inner}</div></div>`;
}
export function ring(v, m, size = 128, inner = '', col = '') { // no colour given: the gradient on the big ring, the accent on small ones
  if (!col && size < 100) col = 'var(--acc)';
  if (isGirlTheme() && size >= 64) return heartRing(v, m, size, inner, col);
  const sw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ring-w')) || 14;
  const cap = (getComputedStyle(document.documentElement).getPropertyValue('--ring-cap') || 'round').trim();
  const gid = col ? '' : 'rg' + (++rgN), stroke = col || `url(#${gid})`;
  const r = (size - sw) / 2, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, m ? v / m : 0));
  return `<div style="position:relative;width:${size}px;height:${size}px;flex-shrink:0"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" style="transform:rotate(-90deg)">${gid ? rgDef(gid) : ''}
<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--s2)" stroke-width="${sw}"/>
<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="${cap}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" data-rp="${pct}" data-rc="${c}"/></svg>
<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">${inner}</div></div>`;
}
export function linechart(pts, { col = 'var(--acc)', labels = null, w = 330, h = 120, label = '' } = {}) {
  if (!pts.length) return '';
  if (pts.length === 1) return `<svg width="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" style="display:block">${[0, 1, 2].map(k => `<line x1="0" x2="${w}" y1="${12 + k * (h - 34) / 2}" y2="${12 + k * (h - 34) / 2}" stroke="var(--line)" stroke-width="1"/>`).join('')}<line x1="40" x2="${w - 20}" y1="${12 + (h - 34) / 2}" y2="${12 + (h - 34) / 2}" stroke="${col}" stroke-width="2" stroke-dasharray="3 7" stroke-opacity=".45"/><circle cx="40" cy="${12 + (h - 34) / 2}" r="6" fill="${col}"/><circle cx="40" cy="${12 + (h - 34) / 2}" r="11" fill="${col}" fill-opacity=".2"/>${labels && labels[0] ? `<text x="40" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(labels[0])}</text>` : ''}</svg>`; // the first point: a dot, and a dashed line that waits for the next one
  const lo = Math.min(...pts), hi = Math.max(...pts), n = pts.length;
  const xs = pts.map((_, i) => 12 + i * (w - 24) / (n - 1)), ys = pts.map(v => 12 + (hi - v) * (h - 34) / ((hi - lo) || 1));
  const poly = xs.map((x, i) => `${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
  const grid = [0, 1, 2].map(k => `<line x1="0" x2="${w}" y1="${(12 + k * (h - 34) / 2).toFixed(1)}" y2="${(12 + k * (h - 34) / 2).toFixed(1)}" stroke="var(--line)" stroke-width="1"/>`).join('');
  const lx = xs[n - 1].toFixed(1), ly = ys[n - 1].toFixed(1);
  const lab = labels ? labels.map((t, i) => t && (n <= 5 || i === n - 1 || (i % Math.ceil(n / 4) === 0 && n - 1 - i >= n * 0.22)) ? `<text x="${Math.min(w - 26, Math.max(26, xs[i])).toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(t)}</text>` : '').join('') : '';
  return `<svg width="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" style="display:block">${grid}<polyline class="lnd" pathLength="100" points="${poly}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${lx}" cy="${ly}" r="5" fill="${col}"/><circle cx="${lx}" cy="${ly}" r="9" fill="${col}" fill-opacity=".2"/>${lab}</svg>`;
}
export function bodymap(primary = [], secondary = [], w = 300, labels = ['', ''], aria = '', levels = null) {
  // levels {muscle: 0..1}: heat map (weekly sets vs target); otherwise primary / secondary muscles of one exercise
  const f = k => levels && typeof levels[k] === 'string' ? levels[k] : levels ? (levels[k] > 0 ? `fill="var(--acc)" fill-opacity="${(0.18 + 0.82 * Math.min(1, levels[k])).toFixed(2)}"` : 'fill="var(--s2)"') : primary.includes(k) ? 'fill="var(--acc)"' : secondary.includes(k) ? 'fill="var(--acc)" fill-opacity=".42"' : 'fill="var(--s2)"';
  const n = 'var(--s2)';
  const fig = (ox, back) => {
    const g = [`<circle cx="${ox + 60}" cy="18" r="12" fill="${n}"/>`, `<rect x="${ox + 54}" y="29" width="12" height="9" fill="${n}"/>`,
      `<ellipse cx="${ox + 37}" cy="49" rx="11" ry="9" ${f('delts')}/><ellipse cx="${ox + 83}" cy="49" rx="11" ry="9" ${f('delts')}/>`];
    if (!back) {
      g.push(`<path d="M${ox + 46} 42h13v24c-8 1-13-2-15-9z" ${f('chest')}/><path d="M${ox + 74} 42h-13v24c8 1 13-2 15-9z" ${f('chest')}/>`,
        `<rect x="${ox + 48}" y="70" width="24" height="42" rx="7" ${f('abs')}/>`,
        `<rect x="${ox + 23}" y="60" width="12" height="32" rx="6" ${f('biceps')}/><rect x="${ox + 85}" y="60" width="12" height="32" rx="6" ${f('biceps')}/>`,
        `<rect x="${ox + 44}" y="116" width="15" height="52" rx="7" ${f('quads')}/><rect x="${ox + 61}" y="116" width="15" height="52" rx="7" ${f('quads')}/>`);
    } else {
      g.push(`<path d="M${ox + 48} 34l12 6 12-6 4 12-16 4-16-4z" ${f('traps')}/>`, `<path d="M${ox + 44} 52h32l-4 34c-4 4-20 4-24 0z" ${f('lats')}/>`,
        `<rect x="${ox + 51}" y="90" width="18" height="20" rx="5" ${f('lowback')}/>`,
        `<rect x="${ox + 23}" y="60" width="12" height="32" rx="6" ${f('triceps')}/><rect x="${ox + 85}" y="60" width="12" height="32" rx="6" ${f('triceps')}/>`,
        `<rect x="${ox + 45}" y="112" width="30" height="20" rx="9" ${f('glutes')}/>`,
        `<rect x="${ox + 44}" y="134" width="15" height="34" rx="7" ${f('hams')}/><rect x="${ox + 61}" y="134" width="15" height="34" rx="7" ${f('hams')}/>`);
    }
    g.push(`<rect x="${ox + 19}" y="95" width="10" height="32" rx="5" ${f('fore')}/><rect x="${ox + 91}" y="95" width="10" height="32" rx="5" ${f('fore')}/>`,
      `<rect x="${ox + 46}" y="172" width="11" height="36" rx="5" ${f('calves')}/><rect x="${ox + 63}" y="172" width="11" height="36" rx="5" ${f('calves')}/>`);
    return g.join('');
  };
  const h = Math.round(w * 230 / 260);
  return `<svg width="${w}" height="${h}" viewBox="0 0 260 230" role="img" aria-label="${esc(aria)}" style="max-width:100%;height:auto">${fig(0)}${fig(140, true)}<text x="60" y="226" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(labels[0])}</text><text x="200" y="226" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(labels[1])}</text></svg>`;
}
export function lockpanel(title, text, cta, act = 'go', v = 'plans') {
  return `<div class="lockpanel"><span class="lk">${icon('lock', 20)}</span><h2>${title}</h2><p class="p" style="max-width:300px">${text}</p>${btn(cta, act, '', '', `data-v="${v}"`)}</div>`;
}
// sheets / dialogs
let sheetEl = null;
export function sheet(html, onMount) {
  closeSheet();
  sheetEl = document.createElement('div');
  sheetEl.className = 'sheet-back';
  sheetEl.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><span class="grab"></span>${html}</div>`;
  sheetEl.addEventListener('click', e => { if (e.target === sheetEl) closeSheet(); });
  document.body.appendChild(sheetEl);
  if (onMount) onMount(sheetEl.querySelector('.sheet'));
  return sheetEl.querySelector('.sheet');
}
export function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; } }
export function toast(t, ms = 2400) {
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), ms);
}
export function confirmSheet(title, text, okLabel, cancelLabel, onOk, danger = false) {
  const s = sheet(`<h2>${esc(title)}</h2><p class="p">${esc(text)}</p><button class="btn" data-ok ${danger ? 'style="background:var(--err);color:#fff"' : ''}>${esc(okLabel)}</button><button class="btn ghost" data-cancel>${esc(cancelLabel)}</button>`);
  s.querySelector('[data-ok]').onclick = () => { closeSheet(); onOk(); };
  s.querySelector('[data-cancel]').onclick = closeSheet;
}
// mascot art (img/art/<name>.webp, man on one side, dark empty side for text). Small file on phones, bigger on wide screens.
const ART_W = {"chest":[370,794],"back":[289,620],"shoulders":[280,600],"traps":[280,600],"biceps":[280,600],"triceps":[280,600],"quads":[306,657],"hamstrings":[280,600],"glutes":[361,774],"calves":[280,600],"adductors":[292,626],"abs":[282,604],"cardio":[324,695],"onboarding":[280,600],"nutrition":[280,600],"progress":[280,600],"subscribe":[280,600],"coach":[339,727]}; // [small, big] widths, small is 420px tall, big 900px
export const ART = Object.keys(ART_W);
export function artImg(name, eager = false, h = 168) {
  if (name === 'mobility') name = 'adductors'; // stretching has no picture of its own yet
  const w = ART_W[name]; if (!w) return '';
  const shown = Math.round(h * w[0] / 420); // css px width at this height
  return `<img class="art-img" src="./img/art/${name}-sm.webp" srcset="./img/art/${name}-sm.webp ${w[0]}w, ./img/art/${name}.webp ${w[1]}w" sizes="${shown}px" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" alt="">`;
}
// hero: picture on one side, text on the other. h = height in px.
export function hero(name, inner, { h = 168, cls = '', eager = false, attrs = '' } = {}) {
  return `<div class="hero ${cls}" style="--hh:${h}px" ${attrs}>${artImg(name, eager, h)}<div class="hero-txt">${inner}</div></div>`;
}
