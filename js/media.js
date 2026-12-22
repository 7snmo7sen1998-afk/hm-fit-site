// Exercise media by library id. manifest.json: [{id, kind:'video'|'image', file, poster, v?, bytes, ...}]
// Bundled copy (./media/) + online copy (MEDIA_BASE). Per item, the newer version wins (v, else bytes); same version = bundled file.
import { MEDIA_BASE, MEDIA_LOCAL } from './config.js';
import { icon, esc } from './ui.js';
let M = {};
const norm = j => { const out = {}; (Array.isArray(j) ? j : Array.isArray(j && j.items) ? j.items : Object.entries(j || {}).map(([id, v]) => Object.assign({ id }, v))).forEach(x => { if (x && x.id) out[x.id] = x; }); return out; };
const getJSON = async u => { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? norm(await r.json()) : null; } catch (e) { return null; } };
const ver = x => String(x.v != null ? x.v : (x.bytes != null ? x.bytes : ''));
const sameOrigin = () => { try { return new URL(MEDIA_BASE).host === location.host; } catch (e) { return false; } };
export async function loadMedia() {
  const local = await getJSON(MEDIA_LOCAL + 'manifest.json');
  const remote = (MEDIA_BASE && !sameOrigin()) ? await getJSON(MEDIA_BASE + 'manifest.json') : null;
  M = {};
  if (local) for (const [id, x] of Object.entries(local)) M[id] = Object.assign({}, x, { base: MEDIA_LOCAL });
  if (remote) for (const [id, x] of Object.entries(remote)) if (!M[id] || ver(M[id]) !== ver(x)) M[id] = Object.assign({}, x, { base: MEDIA_BASE });
}
export function mediaOf(id) {
  const m = M[id]; if (!m) return null;
  const file = m.file || m.src || ''; if (!file) return null;
  const q = m.v != null ? '?v=' + encodeURIComponent(m.v) : '';
  const abs = f => /^https?:/.test(f) ? f : m.base + f + q;
  const type = (m.kind === 'video' || /\.(mp4|webm|mov)$/i.test(file)) ? 'video' : 'image';
  return { url: abs(file), type, poster: m.poster ? abs(m.poster) : '' };
}
// small = thumbnail (poster or still), big = autoplay loop video
export function mediaHTML(id, label, small = false) {
  const m = mediaOf(id);
  const cls = 'media' + (small ? ' sm' : '');
  if (!m) return `<div class="${cls}" role="img" aria-label="${esc(label)}"><span class="ph">${icon('play', small ? 18 : 28)}</span></div>`;
  if (m.type === 'image') return `<div class="${cls}"><img src="${esc(m.url)}" alt="${esc(label)}" loading="lazy"></div>`;
  if (small) return m.poster ? `<div class="${cls}"><img src="${esc(m.poster)}" alt="${esc(label)}" loading="lazy"></div>` : `<div class="${cls}"><video src="${esc(m.url)}#t=0.5" muted playsinline preload="metadata" aria-label="${esc(label)}"></video></div>`;
  return `<div class="${cls}"><video src="${esc(m.url)}" ${m.poster ? `poster="${esc(m.poster)}"` : ''} autoplay muted loop playsinline aria-label="${esc(label)}"></video></div>`;
}
