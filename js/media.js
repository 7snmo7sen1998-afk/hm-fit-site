// Exercise media by library id. manifest.json: [{id, kind:'video'|'image', file, poster, v?, bytes, ...}]
// Website: everything comes from the site itself (./media/), the service worker keeps what was watched.
// Phone app (2.2.0+): only the small pictures (posters) are inside the app. Videos play from MEDIA_BASE on open,
// or from the phone after "Download all videos" (Settings), so the app stays small and works offline after that.
// Per item, the newer version wins (v, else bytes); a new online version is used without an app update.
import { MEDIA_BASE, MEDIA_LOCAL } from './config.js';
import { icon, esc } from './ui.js';
import { isNative } from './billing.js';
let M = {}, LOCAL = {}, fileBase = '';
const MKEY = 'hmfit_media_m', DLKEY = 'hmfit_media_dl', DIR = 'media';
const norm = j => { const out = {}; (Array.isArray(j) ? j : Array.isArray(j && j.items) ? j.items : Object.entries(j || {}).map(([id, v]) => Object.assign({ id }, v))).forEach(x => { if (x && x.id) out[x.id] = x; }); return out; };
const getJSON = async u => { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? norm(await r.json()) : null; } catch (e) { return null; } };
const ver = x => String(x.v != null ? x.v : (x.bytes != null ? x.bytes : ''));
const sameOrigin = () => { try { return new URL(MEDIA_BASE).host === location.host; } catch (e) { return false; } };
const isVid = m => m.kind === 'video' || /\.(mp4|webm|mov)$/i.test(m.file || m.src || '');
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const lsPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const FS = () => (isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) || null;
export async function loadMedia() {
  LOCAL = (await getJSON(MEDIA_LOCAL + 'manifest.json')) || {};
  let remote = (MEDIA_BASE && !sameOrigin()) ? await getJSON(MEDIA_BASE + 'manifest.json') : null;
  if (remote) lsPut(MKEY, remote); else if (MEDIA_BASE && !sameOrigin()) remote = lsGet(MKEY, null); // offline: last list we saw
  M = {};
  for (const [id, x] of Object.entries(LOCAL)) M[id] = Object.assign({}, x, { base: MEDIA_LOCAL });
  if (remote) for (const [id, x] of Object.entries(remote)) if (!M[id] || ver(M[id]) !== ver(x)) M[id] = Object.assign({}, x, { base: MEDIA_BASE });
  const F = FS();
  if (F && !fileBase) { try { const { uri } = await F.getUri({ directory: 'DATA', path: DIR }); fileBase = window.Capacitor.convertFileSrc(uri) + '/'; } catch (e) { } }
}
export function mediaOf(id) {
  const m = M[id]; if (!m) return null;
  const file = m.file || m.src || ''; if (!file) return null;
  const q = m.v != null ? '?v=' + encodeURIComponent(m.v) : '';
  const native = isNative() && MEDIA_BASE && !sameOrigin();
  const loc = LOCAL[id] && ver(LOCAL[id]) === ver(m);
  // pictures: the copy inside the app when it is the same version, else online
  const pic = f => /^https?:/.test(f) ? f : ((loc ? MEDIA_LOCAL : (native ? MEDIA_BASE : m.base)) + f + q);
  const type = isVid(m) ? 'video' : 'image';
  let url;
  if (type === 'video' && native) { const dl = lsGet(DLKEY, {}); url = (fileBase && dl[id] === ver(m)) ? fileBase + file : MEDIA_BASE + file + q; }
  else url = type === 'image' ? pic(file) : (/^https?:/.test(file) ? file : m.base + file + q);
  return { url, type, poster: m.poster ? pic(m.poster) : '' };
}
// small = thumbnail (poster or still), big = autoplay loop video
export function mediaHTML(id, label, small = false) {
  const m = mediaOf(id);
  const cls = 'media' + (small ? ' sm' : '');
  if (!m) return `<div class="${cls}" role="img" aria-label="${esc(label)}"><span class="ph">${icon('play', small ? 18 : 28)}</span></div>`;
  if (m.type === 'image') return `<div class="${cls}"><img src="${esc(m.url)}" alt="${esc(label)}" loading="lazy"></div>`;
  if (small) return m.poster ? `<div class="${cls}"><img src="${esc(m.poster)}" alt="${esc(label)}" loading="lazy"></div>` : `<div class="${cls}"><video src="${esc(m.url)}#t=0.5" muted playsinline preload="metadata" aria-label="${esc(label)}"></video></div>`;
  return `<div class="${cls}"><video src="${esc(m.url)}" ${m.poster ? `poster="${esc(m.poster)}"` : ''} autoplay muted loop playsinline preload="auto" aria-label="${esc(label)}"></video></div>`;
}
// ---------- "Download all videos" for offline use ----------
const wantList = () => { const dl = lsGet(DLKEY, {}); return Object.values(M).filter(m => isVid(m) && dl[m.id] !== ver(m)); };
export function videoStats() {
  const all = Object.values(M).filter(isVid), left = wantList();
  const mb = a => Math.max(1, Math.round(a.reduce((s, m) => s + (Number(m.bytes) || 600000), 0) / 1048576));
  return { total: all.length, left: left.length, done: all.length - left.length, mbLeft: left.length ? mb(left) : 0, mbAll: all.length ? mb(all) : 0 };
}
export const netType = () => { const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection; return (c && c.type) || 'unknown'; }; // wifi | cellular | ethernet | none | unknown
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
let running = null;
export const downloading = () => !!running;
// onStep(done, total) after each file. Resolves {ok, failed}. stop() ends it after the files in progress.
export function downloadAll(onStep) {
  if (running) return running.p;
  const list = wantList(); const total = list.length; let done = 0, failed = 0, i = 0; const ctl = { stop: false };
  const F = FS(); const dl = lsGet(DLKEY, {});
  const one = async m => {
    const file = m.file || m.src; const q = m.v != null ? '?v=' + encodeURIComponent(m.v) : '';
    const url = (F ? MEDIA_BASE : (m.base || MEDIA_LOCAL)) + file + q;
    try {
      if (F) { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw 0; await F.writeFile({ path: DIR + '/' + file, data: await b64(await r.blob()), directory: 'DATA', recursive: true }); }
      else { const c = await caches.open('hmfit-media'); const r = await fetch(url); if (!r.ok) throw 0; await c.put(new URL(url, location.href).href, r); }
      dl[m.id] = ver(m); lsPut(DLKEY, dl);
    } catch (e) { failed++; }
    done++; onStep && onStep(done, total);
  };
  const worker = async () => { while (!ctl.stop && i < list.length) await one(list[i++]); };
  const p = Promise.all([worker(), worker(), worker()]).then(() => { running = null; return { ok: done - failed, failed, stopped: ctl.stop }; });
  running = { p, ctl }; return p;
}
export const stopDownload = () => { if (running) running.ctl.stop = true; };
export async function removeDownloads() {
  const F = FS();
  try { if (F) await F.rmdir({ path: DIR, directory: 'DATA', recursive: true }); else await caches.delete('hmfit-media'); } catch (e) { }
  lsPut(DLKEY, {});
}
