// HMFit Cam face accessories (1.1.0 add-on, girls' photos). On the phone only: MediaPipe Face Landmarker finds the face in
// the photo she took, then sunglasses, a crown, a bow or hearts sit on it (sized and turned with the face), plus an
// optional light makeup look (soft blush on the cheeks and a gentle glow). Nothing reshapes the face: no slimming, no
// changes to nose, eyes or jaw. Never on progress photos. The engine (vendor/mediapipe, about 13 MB) loads only the
// first time the accessories tab opens; if it can't run on the phone, the accessories go to a sensible default place.
const MP = './vendor/mediapipe/';
let fl = null, loading = null, dead = false;
async function landmarker() {
  if (fl || dead) return fl;
  if (!loading) loading = (async () => {
    const abs = p => new URL(p, location.href).href;
    const v = await import(abs(MP + 'vision_bundle.mjs'));
    const files = await v.FilesetResolver.forVisionTasks(abs(MP + 'wasm'));
    for (const delegate of ['GPU', 'CPU']) {
      try { fl = await v.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: abs(MP + 'face_landmarker.task'), delegate }, runningMode: 'IMAGE', numFaces: 1 }); return fl; } catch (e) { }
    }
    throw new Error('no face engine');
  })().catch(() => { dead = true; return null; });
  return loading;
}
const timeout = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]);
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// the person cut out of the photo (for the number that stands behind the body): a PNG of the photo with a soft-edged mask, or null
let sg = null, sgL = null;
async function segmenter() {
  if (sg) return sg;
  if (!sgL) sgL = (async () => {
    const abs = p => new URL(p, location.href).href, v = await import(abs(MP + 'vision_bundle.mjs')), files = await v.FilesetResolver.forVisionTasks(abs(MP + 'wasm'));
    for (const delegate of ['GPU', 'CPU']) { try { return (sg = await v.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: abs(MP + 'selfie_segmenter.tflite'), delegate }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false })); } catch (e) { } }
    return null;
  })().catch(() => null);
  return sgL;
}
export async function findPerson(src) {
  const img = await timeout(loadImg(src).catch(() => null), 8000), m = img && img.width && await timeout(segmenter(), 15000); if (!m) return null;
  let out = null; const r = m.segment(img); try {
    const k = r.confidenceMasks && r.confidenceMasks[r.confidenceMasks.length - 1]; if (!k) return null; const f = k.getAsFloat32Array(), w = k.width, h = k.height; let on = 0;
    const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mx = mc.getContext('2d'), d = mx.createImageData(w, h);
    for (let i = 0; i < f.length; i++) { const a = Math.max(0, Math.min(1, (f[i] - 0.35) / 0.4)); if (a > 0.5) on++; d.data[i * 4 + 3] = Math.round(a * 255); } mx.putImageData(d, 0, 0);
    const share = on / f.length; if (share > 0.04 && share < 0.92) { const sc = Math.min(1, 1440 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); const x = c.getContext('2d');
      x.drawImage(mc, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.drawImage(img, 0, 0, c.width, c.height); out = { url: c.toDataURL('image/png'), share }; }
  } finally { r.close && r.close(); }
  return out;
}

// face geometry on the 270 x 480 stage (the photo is drawn with object-fit: cover, centred)
export async function findFace(src, W = 270, H = 480) {
  const img = await timeout(loadImg(src).catch(() => null), 8000);
  if (!img || !img.width) return { ok: false, reason: 'engine', geo: fallback(W, H) };
  const m = await timeout(landmarker(), 15000);
  if (!m) return { ok: false, reason: 'engine', geo: fallback(W, H) };
  let r; try { r = m.detect(img); } catch (e) { return { ok: false, reason: 'engine', geo: fallback(W, H) }; }
  const L = r && r.faceLandmarks && r.faceLandmarks[0]; if (!L) return { ok: false, reason: 'noface', geo: fallback(W, H) };
  const sc = Math.max(W / img.width, H / img.height), dw = img.width * sc, dh = img.height * sc, ox = (W - dw) / 2, oy = (H - dh) / 2;
  const P = i => ({ x: ox + L[i].x * dw, y: oy + L[i].y * dh });
  const le = L[468] ? P(468) : P(33), re = L[473] ? P(473) : P(263); // iris centres when present
  const a = le.x <= re.x ? le : re, b = le.x <= re.x ? re : le;
  const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  const side1 = P(234), side2 = P(454), faceW = Math.hypot(side2.x - side1.x, side2.y - side1.y);
  return { ok: true, geo: { a, b, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, eye: Math.hypot(b.x - a.x, b.y - a.y), ang, top: P(10), chin: P(152), faceW, c1: P(205), c2: P(425), nose: P(1) } };
}
function fallback(W, H) { // a face roughly in the upper middle, as in most mirror selfies
  const a = { x: W / 2 - 24, y: H * 0.33 }, b = { x: W / 2 + 24, y: H * 0.33 };
  return { a, b, mid: { x: W / 2, y: H * 0.33 }, eye: 48, ang: 0, top: { x: W / 2, y: H * 0.33 - 52 }, chin: { x: W / 2, y: H * 0.33 + 78 }, faceW: 112, c1: { x: W / 2 - 34, y: H * 0.33 + 30 }, c2: { x: W / 2 + 34, y: H * 0.33 + 30 }, nose: { x: W / 2, y: H * 0.33 + 24 } };
}

// the drawings. viewBox sizes are fixed, so each one only needs a width, a centre and an angle
const ART = {
  glasses: { vb: [220, 80], svg: `<defs><linearGradient id="fgL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6FAE" stop-opacity=".92"/><stop offset="1" stop-color="#7A2E8E" stop-opacity=".9"/></linearGradient><linearGradient id="fgF" x1="0" x2="1"><stop offset="0" stop-color="#FFD1E6"/><stop offset=".5" stop-color="#FF4F9A"/><stop offset="1" stop-color="#FFB3D1"/></linearGradient></defs><g stroke="url(#fgF)" stroke-width="7" stroke-linejoin="round"><path fill="url(#fgL)" d="M58 74C26 54 8 38 8 22 8 11 17 4 28 4c12 0 21 7 30 18 9-11 18-18 30-18 11 0 20 7 20 18 0 16-18 32-50 52z"/><path fill="url(#fgL)" d="M162 74c-32-20-50-36-50-52 0-11 9-18 20-18 12 0 21 7 30 18 9-11 18-18 30-18 11 0 20 7 20 18 0 16-18 32-50 52z"/><path fill="none" d="M100 22c4-5 16-5 20 0"/></g><path d="M30 20c4-6 12-8 18-6" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M134 20c4-6 12-8 18-6" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>` },
  crown: { vb: [200, 120], svg: `<defs><linearGradient id="fcG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7B0"/><stop offset=".55" stop-color="#F2B66B"/><stop offset="1" stop-color="#D98AA0"/></linearGradient></defs><path fill="url(#fcG)" stroke="#fff" stroke-opacity=".55" stroke-width="2" d="M14 104 4 30l46 36L100 6l50 60 46-36-10 74z"/><rect x="14" y="98" width="172" height="16" rx="8" fill="#F2B66B" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><circle cx="100" cy="64" r="11" fill="#FF4F9A"/><circle cx="52" cy="80" r="7" fill="#C9A2FF"/><circle cx="148" cy="80" r="7" fill="#C9A2FF"/><circle cx="4" cy="30" r="6" fill="#FFF4D6"/><circle cx="100" cy="6" r="6" fill="#FFF4D6"/><circle cx="196" cy="30" r="6" fill="#FFF4D6"/><path d="M96 58l3-6 3 6" stroke="#fff" stroke-width="2" fill="none"/>` },
  bow: { vb: [160, 100], svg: `<defs><linearGradient id="fbG" x1="0" x2="1"><stop offset="0" stop-color="#FF4F9A"/><stop offset="1" stop-color="#FF9CC6"/></linearGradient></defs><path fill="url(#fbG)" d="M80 50C60 26 22 4 10 18-2 32 6 72 18 84c12 12 46-8 62-34zM80 50c20-24 58-46 70-32 12 14 4 54-8 66-12 12-46-8-62-34z"/><path fill="#E23C87" d="M70 38h20c6 0 8 6 8 12s-2 12-8 12H70c-6 0-8-6-8-12s2-12 8-12z"/><path d="M28 30c10-6 26 2 38 14M132 30c-10-6-26 2-38 14" stroke="#fff" stroke-opacity=".55" stroke-width="4" fill="none" stroke-linecap="round"/>` },
  hearts: { vb: [240, 120], svg: [[20, 96, 14, '#FF4F9A'], [46, 52, 18, '#FF8FB8'], [86, 22, 12, '#C9A2FF'], [120, 10, 20, '#FF4F9A'], [154, 22, 12, '#FFB38A'], [194, 52, 18, '#FF8FB8'], [220, 96, 14, '#C9A2FF']].map(([x, y, s, c], i) => i % 3 === 2 ? `<path transform="translate(${x} ${y})" fill="#FFF3B0" d="M0 -${s}L${s * .28} -${s * .28}L${s} 0L${s * .28} ${s * .28}L0 ${s}L-${s * .28} ${s * .28}L-${s} 0L-${s * .28} -${s * .28}z"/>` : `<path transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 100})" fill="${c}" d="M50 92C18 70 0 52 0 30 0 13 13 0 30 0c9 0 16 5 20 13 4-8 11-13 20-13 17 0 30 13 30 30 0 22-18 40-50 62z"/>`).join('') }
};
export const ACCS = [['glasses', ['نضارة قلوب', 'نظارة قلوب', 'Heart shades']], ['crown', ['تاج', 'تاج', 'Crown']], ['bow', ['فيونكة', 'فيونكة', 'Bow']], ['hearts', ['قلوب حوالين الوش', 'قلوب حول الوجه', 'Hearts halo']]];
const el = (k, w, cx, cy, ang) => { const [vw, vh] = ART[k].vb, h = w * vh / vw; return `<svg class="acc" viewBox="0 0 ${vw} ${vh}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" style="position:absolute;left:${(cx - w / 2).toFixed(1)}px;top:${(cy - h / 2).toFixed(1)}px;transform:rotate(${ang.toFixed(1)}deg);overflow:visible">${ART[k].svg}</svg>`; };
// HTML of the chosen accessories on the stage
export function accHTML(geo, on) {
  if (!geo || !on || !on.length) return '';
  const g = geo, r = g.ang * Math.PI / 180, up = (d) => ({ x: Math.sin(r) * d, y: -Math.cos(r) * d }); // "up" along the face
  const hAbove = (pt, d) => { const u = up(d); return { x: pt.x + u.x, y: pt.y + u.y }; };
  const out = [];
  if (on.includes('hearts')) { const c = hAbove(g.top, g.faceW * 0.18); out.push(el('hearts', g.faceW * 1.55, c.x, c.y, g.ang)); }
  if (on.includes('crown')) { const w = g.faceW * 0.72, c = hAbove(g.top, w * 0.6 * 0.5 + g.faceW * 0.14); out.push(el('crown', w, c.x, c.y, g.ang)); }
  if (on.includes('bow')) { const w = g.faceW * 0.5, s = { x: g.top.x + Math.cos(r) * g.faceW * 0.32, y: g.top.y + Math.sin(r) * g.faceW * 0.32 }, c = hAbove(s, g.faceW * 0.16); out.push(el('bow', w, c.x, c.y, g.ang + 18)); }
  if (on.includes('glasses')) out.push(el('glasses', g.eye * 2.35, g.mid.x, g.mid.y + g.eye * 0.05, g.ang));
  return `<div class="accw" style="position:absolute;inset:0;z-index:3;pointer-events:none">${out.join('')}</div>`;
}
// light makeup on screen (the saved photo gets the same look drawn into it by paintMakeup)
export function makeupHTML(geo) {
  if (!geo) return '';
  const g = geo, rr = g.faceW * 0.2;
  const cheek = c => `<i style="position:absolute;left:${(c.x - rr).toFixed(1)}px;top:${(c.y - rr * 0.75).toFixed(1)}px;width:${(rr * 2).toFixed(1)}px;height:${(rr * 1.5).toFixed(1)}px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,95,140,.42),rgba(255,95,140,0));mix-blend-mode:multiply"></i>`;
  const glow = `<i style="position:absolute;left:${(g.nose.x - g.faceW * 0.75).toFixed(1)}px;top:${(g.nose.y - g.faceW * 0.85).toFixed(1)}px;width:${(g.faceW * 1.5).toFixed(1)}px;height:${(g.faceW * 1.6).toFixed(1)}px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,236,226,.38),rgba(255,236,226,0));mix-blend-mode:soft-light"></i>`;
  return `<div class="mku" style="position:absolute;inset:0;z-index:2;pointer-events:none">${cheek(g.c1)}${cheek(g.c2)}${glow}</div>`;
}
export function paintMakeup(x, geo, k) { // x = canvas 2D context at k times the stage size
  if (!geo) return;
  const g = geo, rr = g.faceW * 0.2 * k;
  const blob = (cx, cy, rx, ry, col, mode) => { x.save(); x.globalCompositeOperation = mode; x.translate(cx * k, cy * k); x.scale(1, ry / rx); const gr = x.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore(); };
  blob(g.c1.x, g.c1.y, rr, rr * 0.75, 'rgba(255,95,140,0.42)', 'multiply');
  blob(g.c2.x, g.c2.y, rr, rr * 0.75, 'rgba(255,95,140,0.42)', 'multiply');
  blob(g.nose.x, g.nose.y - g.faceW * 0.05, g.faceW * 0.75 * k, g.faceW * 0.8 * k, 'rgba(255,236,226,0.38)', 'soft-light');
}
export const faceReady = () => !!fl;
