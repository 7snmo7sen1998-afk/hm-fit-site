// Photos (1.1.0). After a workout: take or pick a photo, choose a sticker with your numbers (10 guys / 15 girls styles),
// a filter (and Soft Skin for girls), drag the sticker, then share to Instagram, WhatsApp, TikTok... or save.
// Progress photos: "Day N", weight and change from day 1, and an automatic before/after with the first photo.
// Progress photos never get a filter or smoothing, so the comparison stays honest. They stay on the phone.
import { route, act, go, V, rerender } from './core.js';
import { db, save, S } from './store.js';
import { L, LF, isArabic } from './i18n.js';
import { icon, esc, btn, sheet, closeSheet, toast, seg } from './ui.js';
import { STICKERS, stickersFor, filtersFor, FILTERS, progressOverlay, ANY, anyFor } from './stickers.js';
import { celebrate } from './fx.js';
import { findFace, accHTML, makeupHTML, paintMakeup, ACCS } from './face.js';
import { dateKey } from './store.js';
import { nextDay, doneToday } from './calc.js';
import { streak, weightSeries } from './calc.js';
import { weekStart } from './i18n.js';
import { isNative } from './billing.js';
import { isPaid } from './ent.js';
import { buzz } from './device.js';
const W = 270, H = 480, K = 4; // stage size and export scale -> 1080 x 1920
const P = () => V.ph || (V.ph = {});
const girl = () => db.profile.gender === 'f' || document.documentElement.dataset.girl === '1';
// open the camera screen. mode 'workout' (after a workout) or 'progress' (a progress photo)
// the stickers use these three families; without them the preview falls back to another font while the saved photo does not
const ST_FONTS = ['girl_rose', 'iron', 'night_lime'];
const stickerFonts = () => ST_FONTS.forEach(f => { if (document.querySelector(`link[data-sf="${f}"]`)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `./fonts/${f}.css`; l.dataset.sf = f; document.head.appendChild(l); });
export function openSnap(mode, data, img = '') { stickerFonts(); V.ph = { mode, d: data, img, st: '', f: 'none', soft: 0, pos: { x: 0, y: 0 }, all: false, tab: 0, ba: false }; go('snap'); }
// numbers for the workout sticker
export function workoutData(done) {
  const s = streak(weekStart()); const now = new Date();
  const lifts = (done.prs || []).map(p => [String(p.name).replace(/#.*$/, ''), p.r ? `${p.w} ${p.u || 'kg'} × ${p.r}` : `${p.w} reps`, 1]);
  return { title: String(done.name || 'Workout').toUpperCase(), min: done.min || 0, vol: done.vol || 0, prs: (done.prs || []).length, weeks: s.weeks || 1, done: s.done, goal: s.need,
    name: String(db.profile.dname || (S.user && S.user.displayName) || '').split(' ')[0], date: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase(),
    lifts: lifts.concat((done.top || []).map(t => [t[0], t[1], 0])).slice(0, 3), muscles: done.muscles || [], trend: done.trend || [], up: done.prev ? Math.round((done.vol - done.prev) / done.prev * 100) : null };
}
// shrink a picked photo (max 1440 px on the long side) to keep memory low
export function loadPhoto(file) {
  return new Promise((ok, no) => { const url = URL.createObjectURL(file); const i = new Image();
    i.onload = () => { const sc = Math.min(1, 1440 / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = Math.round(i.width * sc); c.height = Math.round(i.height * sc); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.9)); };
    i.onerror = e => { URL.revokeObjectURL(url); no(e); }; i.src = url; });
}
const logo = '<img class="lg" src="./img/hmfit-mark.svg" alt="HMFit">';
// girls' glam tab: accessories that sit on the face, and a light makeup look. Never reshapes the face.
function glamUI(p) {
  if (!p.geo && p.fst !== 'busy') ensureFace();
  const st = p.fst === 'busy' ? L('بندوّر على وشك في الصورة…', 'نبحث عن وجهك في الصورة…', 'Finding your face…')
    : p.fst === 'ok' ? L('الإكسسوار بيتحط على وشك بالظبط.', 'توضع الإكسسوارات على وجهك بدقة.', 'Accessories sit right on your face.')
      : p.fst === 'noface' ? L('ما لقيناش وش واضح، فالإكسسوار اتحط في النص. جرّبي صورة الوش فيها باين.', 'لم نجد وجهًا واضحًا، فوُضعت الإكسسوارات في المنتصف. جرّبي صورة يظهر فيها الوجه.', "We couldn't find a clear face, so they sit in the middle. Try a photo where your face shows.")
        : p.fst === 'engine' ? L('الموبايل ده مش بيدعم تتبّع الوش، فالإكسسوار اتحط في النص.', 'هذا الهاتف لا يدعم تتبّع الوجه، فوُضعت الإكسسوارات في المنتصف.', "This phone can't track faces, so they sit in the middle.") : '';
  const pol = (STICKERS.concat(ANY).find(x => x.id === p.st) || {}).pola ? `<p class="p xs">${L('الإكسسوار مش بيظهر مع ستيكر البولارويد.', 'لا تظهر الإكسسوارات مع ملصق البولارويد.', "Accessories don't show with the polaroid sticker.")}</p>` : '';
  return `<p class="p xs">${st}</p>${pol}<label class="field">Soft Skin <input type="range" min="0" max="100" value="${Math.round((p.soft || 0) * 100)}" data-i="snapSoft" aria-label="Soft Skin"></label><div class="snaprow">${ACCS.map(([k, n]) => `<button type="button" class="chip ${(p.acc || []).includes(k) ? 'on' : ''}" aria-pressed="${(p.acc || []).includes(k)}" data-a="snapAcc" data-v="${k}">${L(...n)}</button>`).join('')}<button type="button" class="chip ${p.mk ? 'on' : ''}" aria-pressed="${!!p.mk}" data-a="snapMk">${L('ميكب خفيف ✦', 'مكياج خفيف ✦', 'Soft makeup ✦')}</button></div><p class="p xs">${L('من غير تنحيف ولا تغيير في ملامحك، لمسة حلوة بس.', 'بلا تنحيف ولا تغيير في ملامحك، لمسة جميلة فقط.', 'No slimming, no changes to your features, just a pretty touch.')}</p>`;
}
async function ensureFace() {
  const p = P(); if (!p.img || p.fst === 'busy') return; p.fst = 'busy'; const img = p.img;
  const r = await findFace(img).catch(() => ({ ok: false, reason: 'engine', geo: null }));
  if (P() !== p || p.img !== img) return; // another photo was picked meanwhile
  p.geo = r.geo; p.fst = r.ok ? 'ok' : r.reason; rerender();
}
const pickList = () => P().mode === 'any' ? anyFor(girl()) : stickersFor(girl());
// "snap anytime" from the home card: no workout numbers, only today's day name, the date and the streak
export function anyData() {
  const s = streak(weekStart()), now = new Date(), d = doneToday() || nextDay(), nm = d ? String(d.name || '') : '';
  const split = nm.replace(/\s*[·:-].*$/, '').replace(/^(Sat|Sun|Mon|Tue|Wed|Thu|Fri)\w*\s*/i, '').replace(/\s+[A-D\d]$/i, '').trim(); // Push A -> Push
  const day = !split ? 'GYM DAY' : /^full/i.test(split) ? 'FULL BODY' : /day$/i.test(split) ? split.toUpperCase() : (/^(lower|legs?|quads|glutes?)/i.test(split) ? 'LEG DAY' : split.toUpperCase() + ' DAY');
  const first = (db.wdays || [])[0] || dateKey(); const n = Math.max(1, Math.round((Date.now() - new Date(first + 'T00:00:00').getTime()) / 864e5) + 1);
  return { day, split: /^leg/i.test(day) ? 'leg' : split, n, date: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase(), weeks: s.weeks || 1, time: now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), name: String(db.profile.dname || '').split(' ')[0] };
}
// shares this week (counted when the photo goes to an app or is saved); the home card shows it
const wk = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() - weekStart() + 7) % 7)); return dateKey(d.getTime()); };
export const sharesThisWeek = () => (db.shares && db.shares.w === wk()) ? db.shares.n || 0 : 0;
function shared() {
  const n = sharesThisWeek() + 1; db.shares = { w: wk(), n, all: ((db.shares && db.shares.all) || 0) + 1 }; save();
  setTimeout(() => celebrate({ title: n === 1 ? L('أول صورة الأسبوع ده!', 'أول صورة هذا الأسبوع!', 'First photo this week!') : LF('صورتك رقم {0} الأسبوع ده', 'صورتك رقم {0} هذا الأسبوع', 'Photo {0} this week', [n]), text: L('كل صورة بتشجّع حد يبدأ. استمر!', 'كل صورة تشجّع أحدًا على البدء. استمر!', 'Every photo gets someone started. Keep going!'), art: 'biceps' }), 500);
}
const filt = () => FILTERS.find(f => f.id === P().f) || FILTERS[0];
const softCSS = v => v > 0 ? ` blur(${(v * 0.9).toFixed(2)}px) brightness(${(1 + v * 0.05).toFixed(3)})` : '';
function stageHTML(forExport = false, photoURL = null) {
  const p = P(); const f = filt(); const img = photoURL || p.img;
  if (p.mode === 'progress') {
    if (p.ba && p.first) return `<div class="pst"><div class="ba" style="position:absolute;inset:0"><div class="half"><img class="ph" src="${p.first.photo}" alt=""><span class="tg">${girl() ? 'Day 1' : 'DAY 1'}${p.first.kg ? ' · ' + esc(p.first.kg) + ' kg' : ''}</span></div><div class="half"><img class="ph" src="${img}" alt=""><span class="tg ${girl() ? 'accw' : 'acc'}">${girl() ? 'Day' : 'DAY'} ${p.d.day}${p.d.kg ? ' · ' + esc(p.d.kg) + ' kg' : ''}</span></div></div>${p.d.delta ? `<div class="st ${girl() ? 'p-baw' : 'p-ba'}">${girl() ? 'Glow Up ✦ ' : ''}${p.d.delta > 0 ? '+' : '−'}${Math.abs(p.d.delta).toFixed(1)} kg${girl() ? '' : ' in ' + p.d.day + ' days'}</div>` : ''}${logo}</div>`;
    return `<div class="pst"><img class="ph" src="${img}" alt="">${progressOverlay(p.d, girl())}${logo}</div>`;
  }
  const pool = p.mode === 'any' ? ANY : STICKERS, st = pool.find(s => s.id === p.st) || pickList()[0];
  const style = forExport ? '' : ` style="filter:${f.f === 'none' ? '' : f.f}${girl() ? softCSS(p.soft) : ''}"`;
  const wash = f.o && !forExport ? `<div class="fwash" style="background:${f.o[0]};mix-blend-mode:${f.o[1]}"></div>` : '';
  const pimg = `<img class="ph" src="${img}" alt=""${style}>`;
  const ap = p.accPos || { x: 0, y: 0 }, face = !st.pola && girl() && p.geo ? `${p.mk && !forExport ? makeupHTML(p.geo) : ''}<div class="accd" style="position:absolute;inset:0;z-index:3;pointer-events:none;transform:translate(${ap.x}px,${ap.y}px)">${accHTML(p.geo, p.acc)}</div>` : '';
  const body = st.pola ? `<div class="polabg" style="position:absolute;inset:0"></div>${st.html(p.d).replace('{{PHOTO}}', pimg)}` : `${pimg}${wash}${face}<div class="stw" style="position:absolute;inset:0;z-index:4;transform:translate(${p.pos.x}px,${p.pos.y}px)">${st.html(p.d)}</div>`;
  return `<div class="pst">${body}${st.nologo ? '' : logo}</div>`;
}
// each app gets the photo straight away; Instagram then asks Story / Post / Reels / Chats, and WhatsApp shows chats with "My status" on top
const SHARE = [['ig', 'Instagram', ['com.instagram.android'], 1, () => L('ستوري أو بوست', 'قصة أو منشور', 'Story or post')], ['wa', 'WhatsApp', ['com.whatsapp'], 0, () => L('شات أو حالة', 'محادثة أو حالة', 'Chat or status')], ['wab', 'WA Business', ['com.whatsapp.w4b'], 0], ['fb', 'Facebook', ['com.facebook.katana'], 1, () => L('ستوري أو بوست', 'قصة أو منشور', 'Story or post')], ['ms', 'Messenger', ['com.facebook.orca'], 0], ['tt', 'TikTok', ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill'], 1], ['snap', 'Snapchat', ['com.snapchat.android'], 1], ['tg', 'Telegram', ['org.telegram.messenger', 'org.telegram.messenger.web'], 0]];
route('snap', {
  full: true, render: () => {
    const p = P(); if (!p.mode) { setTimeout(() => go('today', true)); return ''; }
    const top = `<div class="row"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><h2 class="grow">${p.mode === 'progress' ? L('صورة التقدم', 'صورة التقدم', 'Progress photo') : p.mode === 'any' ? 'HMFit Cam' : L('صوّر تمرينك', 'صوّر تمرينك', 'Snap your workout')}</h2></div>`;
    if (!p.img) return `${top}<div class="card" style="align-items:center;text-align:center;gap:12px"><span style="color:var(--accT)">${icon('camera', 40)}</span><h2>${p.mode === 'any' ? L('صوّر نفسك في الجيم', 'صوّر نفسك في الصالة', 'Snap yourself at the gym') : L('صوّر نفسك بعد التمرين', 'صوّر نفسك بعد التمرين', 'Take a photo after your workout')}</h2><p class="p sm">${p.mode === 'any' ? L('اسم يومك والتاريخ والستريك بتاعك هيتحطوا على الصورة في ستيكر تختاره، وتشاركها في ثانية.', 'سيُضاف اسم يومك والتاريخ وسلسلتك على الصورة في ملصق تختاره، وتشاركها في ثانية.', 'Your day, the date and your streak go on the photo as a sticker you pick, ready to share.') : L('أرقام تمرينك هتتحط على الصورة في ستيكر تختاره، وتشاركها في ثانية.', 'ستُضاف أرقام تمرينك على الصورة في ملصق تختاره، وتشاركها في ثانية.', 'Your workout numbers go on the photo as a sticker you pick, ready to share.')}</p>
<div class="row" style="gap:8px;width:100%"><label class="btn" style="flex:1">${icon('camera', 18)}<span>${L('الكاميرا', 'الكاميرا', 'Camera')}</span><input type="file" accept="image/*" capture="user" class="sr" data-c="snapPick"></label><label class="btn ghost" style="flex:1">${icon('photo', 18)}<span>${L('من الصور', 'من الصور', 'Gallery')}</span><input type="file" accept="image/*" class="sr" data-c="snapPick"></label></div></div>`;
    const list = pickList(); const shown = p.all ? list : list.slice(0, 5);
    const tabs = p.mode === 'progress' ? '' : (girl() ? seg([L('ستيكر', 'ملصق', 'Sticker'), L('✦ إكسسوار', '✦ إكسسوار', '✦ Glam')], p.tab || 0, 'snapTab') : '');
    const pick = p.mode === 'progress' ? (p.first ? `<div class="row" style="gap:8px">${btn(L('يوم واحد', 'يوم واحد', 'Single'), 'snapBA', p.ba ? 'ghost sm' : 'sm', '', 'data-v="0" style="flex:1;width:auto"')}${btn(L('قبل وبعد', 'قبل وبعد', 'Before / after'), 'snapBA', p.ba ? 'sm' : 'ghost sm', '', 'data-v="1" style="flex:1;width:auto"')}</div>` : '') + `<p class="p xs center">${L('صور التقدم من غير فلاتر عشان المقارنة تفضل حقيقية.', 'صور التقدم بلا فلاتر لتبقى المقارنة حقيقية.', 'Progress photos stay unfiltered so the comparison is real.')}</p>`
      : (p.tab || 0) === 0 ? `<div class="snaprow">${shown.map((s, i) => `<button type="button" class="chip ${(p.st || list[0].id) === s.id ? 'on' : ''}" data-a="snapSt" data-v="${s.id}">${i + 1}. ${esc(s.name)}</button>`).join('')}${p.all ? '' : `<button type="button" class="chip" data-a="snapAll">${L('شوف كمان', 'شاهد المزيد', 'See more')} +${list.length - 5}</button>`}</div><p class="p xs center">${L('اسحب الصورة يمين وشمال للفلاتر، ودوس مطوّل على الستيكر وحرّكه', 'اسحب الصورة يمينًا ويسارًا للفلاتر، واضغط مطولًا على الملصق وحرّكه', 'Swipe the photo for filters. Long-press the sticker to move it')}</p>`
        : glamUI(p);
    return `${top}<div class="snapwrap"><div class="snapscale" id="snapStage">${stageHTML()}</div>${p.mode === 'progress' ? '' : fdots()}<div class="fname" id="fname" aria-live="polite"></div>${p.mode !== 'progress' && !db.snapTip ? tipHTML() : ''}</div>${tabs}${pick}
<div class="row" style="gap:8px">${btn(L('شارك', 'شارك', 'Share'), 'snapShare', '', 'share', 'style="flex:2;width:auto"')}${btn(L('احفظ', 'احفظ', 'Save'), 'snapSave', 'ghost', 'down', 'style="flex:1;width:auto"')}</div>
<label class="p sm center" style="cursor:pointer;text-decoration:underline">${L('غيّر الصورة', 'غيّر الصورة', 'Change photo')}<input type="file" accept="image/*" class="sr" data-c="snapPick"></label>`;
  },
  mount: root => { stickerFonts(); fit(root); gestures(root); }
});
function fit(root) { const w = root.querySelector('.snapwrap'), s = root.querySelector('.snapscale'); if (!w || !s) return; const k = Math.min(1.6, (w.clientWidth || 320) / W); s.style.transform = `scale(${k})`; w.style.height = Math.round(H * k) + 'px'; s.dataset.k = k; }
// 1.1.0 Snapchat-style: swipe the photo left/right to change the filter; long-press the sticker (or the accessories) and drag it
const fList = () => filtersFor(girl());
const fdots = () => { const l = fList(), k = Math.max(0, l.findIndex(f => f.id === P().f)); return `<div class="fdots" aria-hidden="true">${l.map((f, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}</div>`; };
const tipHTML = () => `<div class="snaptip" id="snapTip"><div><b>${icon('swap', 18)}</b><span>${L('اسحب يمين وشمال للفلاتر', 'اسحب يمينًا ويسارًا للفلاتر', 'Swipe for filters')}</span></div><div><b>☝︎</b><span>${L('دوس مطوّل على الستيكر وحرّكه', 'اضغط مطولًا على الملصق وحرّكه', 'Long-press the sticker to move it')}</span></div></div>`;
function tipOff() { const t = document.getElementById('snapTip'); if (t) { t.classList.add('out'); setTimeout(() => t.remove(), 250); } if (!db.snapTip) { db.snapTip = 1; save({ local: true }); } }
function flashName(txt) { const el = document.getElementById('fname'); if (!el) return; el.textContent = txt; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
function setFilter(step) {
  const p = P(), l = fList(), k = Math.max(0, l.findIndex(f => f.id === p.f)), f = l[(k + step + l.length) % l.length]; p.f = f.id;
  const st = document.getElementById('snapStage'); if (st) st.innerHTML = stageHTML();
  const d = document.querySelector('.snapwrap .fdots'); if (d) d.outerHTML = fdots();
  flashName(L(...f.n)); buzz(8);
}
function gestures(root) {
  const wrap = root.querySelector('.snapwrap'), s = root.querySelector('.snapscale'); if (!wrap || !s) return;
  if (P().mode !== 'progress' && !db.snapTip) setTimeout(tipOff, 5000);
  let g = null, lp = null;
  const hitAcc = e => [...wrap.querySelectorAll('.accd svg.acc')].some(a => { const r = a.getBoundingClientRect(); return e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8; });
  // the sticker layer covers the whole photo, so look at what is really drawn under the finger (a frame-style sticker counts everywhere)
  const hitSt = e => { const w = wrap.querySelector('.stw'); if (!w) return false; const f = wrap.getBoundingClientRect(), rs = [...w.querySelectorAll('*')].map(a => a.getBoundingClientRect()).filter(r => r.width > 4 && r.height > 4 && r.width * r.height < f.width * f.height * 0.6);
    return !rs.length || rs.some(r => e.clientX >= r.left - 10 && e.clientX <= r.right + 10 && e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10); };
  wrap.addEventListener('pointerdown', e => {
    if (e.button > 0 || P().mode === 'progress' && !e.target.closest('.stw')) { g = null; return; }
    const st0 = hitSt(e), ac0 = hitAcc(e), kind = ac0 && (!st0 || P().tab === 1) ? 'acc' : st0 ? 'st' : '';
    g = { x: e.clientX, y: e.clientY, kind, mode: '', k: Number(s.dataset.k) || 1, p0: Object.assign({}, kind === 'acc' ? (P().accPos || { x: 0, y: 0 }) : P().pos) };
    clearTimeout(lp); if (kind) lp = setTimeout(() => { if (!g || g.mode) return; g.mode = 'drag'; const el = wrap.querySelector(kind === 'st' ? '.stw' : '.accd'); if (el) el.classList.add('lift'); buzz(15); tipOff(); }, 300);
  });
  wrap.addEventListener('pointermove', e => {
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.mode === 'drag') {
      const np = { x: Math.max(-200, Math.min(200, g.p0.x + dx / g.k)), y: Math.max(-380, Math.min(380, g.p0.y + dy / g.k)) };
      if (g.kind === 'acc') { P().accPos = np; const el = wrap.querySelector('.accd'); if (el) el.style.transform = `translate(${np.x}px,${np.y}px)`; }
      else { P().pos = np; const el = wrap.querySelector('.stw'); if (el) el.style.transform = `translate(${np.x}px,${np.y}px)`; }
      return;
    }
    if (!g.mode && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) { clearTimeout(lp); g.mode = Math.abs(dx) > Math.abs(dy) && P().mode !== 'progress' ? 'swipe' : 'none'; }
    if (g.mode === 'swipe') { const st = wrap.querySelector('.snapscale img.ph'); if (st) st.style.opacity = String(Math.max(0.55, 1 - Math.abs(dx) / 400)); }
  });
  const end = e => {
    clearTimeout(lp); if (!g) return; const m = g.mode, dx = (e && e.clientX != null ? e.clientX : g.x) - g.x; wrap.querySelectorAll('.lift').forEach(x => x.classList.remove('lift'));
    const ph = wrap.querySelector('.snapscale img.ph'); if (ph) ph.style.opacity = '';
    g = null; if (m === 'swipe' && Math.abs(dx) > 40) { tipOff(); setFilter(dx < 0 ? 1 : -1); }
  };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', () => end(null));
  wrap.addEventListener('touchmove', e => { if (g && (g.mode === 'drag' || g.mode === 'swipe')) e.preventDefault(); }, { passive: false });
}
act('snapPick', async el => { const f = el.files && el.files[0]; if (!f) return; try { const p = P(); p.img = await loadPhoto(f); p.geo = null; p.fst = ''; rerender(); if (p.tab === 2 || (p.acc || []).length || p.mk) ensureFace(); } catch (e) { toast(L('ما قدرناش نفتح الصورة', 'تعذر فتح الصورة', 'Could not open the photo')); } el.value = ''; });
act('snapTab', el => { P().tab = Number(el.dataset.v); rerender(); });
act('snapAcc', el => { const p = P(), k = el.dataset.v; p.acc = (p.acc || []).includes(k) ? p.acc.filter(x => x !== k) : (p.acc || []).concat(k); rerender(); });
act('snapMk', () => { const p = P(); p.mk = !p.mk; rerender(); });
act('snapSt', el => { const p = P(); p.st = el.dataset.v; p.pos = { x: 0, y: 0 }; rerender(); });
act('snapAll', () => { P().all = true; rerender(); });
act('snapF', el => { P().f = el.dataset.v; rerender(); });
act('snapBA', el => { P().ba = el.dataset.v === '1'; rerender(); });
act('snapSoft', el => { const p = P(); p.soft = Number(el.value) / 100; const i = document.querySelector('#snapStage img.ph'); if (i) i.style.filter = (filt().f === 'none' ? '' : filt().f) + softCSS(p.soft); });
// ---------- export: photo with filter + Soft Skin on a canvas, then the sticker drawn on top (SVG foreignObject) ----------
let fontCSS = null;
async function inlineFonts() {
  if (fontCSS != null) return fontCSS; let out = '';
  for (const f of ST_FONTS) {
    try { const css = await (await fetch(`./fonts/${f}.css`)).text(); const parts = await Promise.all(css.split('@font-face').slice(1).map(async b => { const m = b.match(/url\(\.\/([^)]+)\)/); if (!m) return ''; const buf = await (await fetch('./fonts/' + m[1])).arrayBuffer(); let bin = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return '@font-face' + b.replace(m[0], `url(data:font/woff2;base64,${btoa(bin)})`); })); out += parts.join(''); } catch (e) { }
  }
  return (fontCSS = out);
}
let stickerCSS = null;
const getCSS = async () => stickerCSS != null ? stickerCSS : (stickerCSS = await (await fetch('./css/stickers.css')).text().catch(() => ''));
const toData = async url => { if (url.startsWith('data:')) return url; const b = await (await fetch(url)).blob(); return await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); };
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// the photo, cropped to 9:16 like the stage, with the filter, colour wash and Soft Skin baked in
async function bakedPhoto() {
  const p = P(), f = filt(); const img = await loadImg(p.img); const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; const x = c.getContext('2d');
  const sc = Math.max(c.width / img.width, c.height / img.height), dw = img.width * sc, dh = img.height * sc, dx = (c.width - dw) / 2, dy = (c.height - dh) / 2;
  const useF = p.mode !== 'progress';
  x.filter = useF && f.f !== 'none' ? f.f : 'none'; x.drawImage(img, dx, dy, dw, dh);
  if (useF && girl() && p.soft > 0) { // Soft Skin: a blurred copy laid over the photo, so skin looks smoother while edges stay
    x.globalAlpha = Math.min(0.75, p.soft * 0.8); x.filter = `blur(${Math.round(6 + p.soft * 10)}px) brightness(1.05)` + (f.f !== 'none' ? ' ' + f.f : ''); x.drawImage(img, dx, dy, dw, dh); x.globalAlpha = 1; x.filter = 'none';
    x.globalCompositeOperation = 'soft-light'; x.globalAlpha = 0.18 * p.soft; x.fillStyle = '#ffe2d6'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  }
  x.filter = 'none';
  const stp = (p.mode === 'any' ? ANY : STICKERS).find(z => z.id === p.st) || pickList()[0];
  if (useF && girl() && p.mk && p.geo && !(stp && stp.pola)) paintMakeup(x, p.geo, K); // light makeup is drawn into the photo
  if (useF && f.o) { // colour wash: draw as SVG so gradients work the same as on screen
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${c.width}px;height:${c.height}px;background:${f.o[0]}"></div></foreignObject></svg>`;
    try { const o = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); x.globalCompositeOperation = f.o[1] === 'normal' ? 'source-over' : f.o[1]; x.drawImage(o, 0, 0); x.globalCompositeOperation = 'source-over'; } catch (e) { }
  }
  return c;
}
async function render1080() {
  const p = P(); const base = await bakedPhoto(); const photoURL = base.toDataURL('image/jpeg', 0.92);
  const [fonts, css, logoURL] = await Promise.all([inlineFonts(), getCSS(), toData('./img/hmfit-mark.svg')]);
  let html = stageHTML(true, photoURL).split('./img/hmfit-mark.svg').join(logoURL);
  if (p.mode !== 'progress') html = html.replace(/<img class="ph" src="[^"]*" alt=""[^>]*>/, `<img class="ph" src="${photoURL}" alt="">`);
  const xhtml = new XMLSerializer().serializeToString(new DOMParser().parseFromString(`<div xmlns="http://www.w3.org/1999/xhtml">${html}</div>`, 'text/html').body.firstChild);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * K}" height="${H * K}"><foreignObject width="${W}" height="${H}" transform="scale(${K})"><style>${fonts}${css}</style>${xhtml}</foreignObject></svg>`;
  const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; const x = c.getContext('2d');
  try { const im = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); x.drawImage(im, 0, 0); }
  catch (e) { x.drawImage(base, 0, 0); } // the photo alone if the sticker could not be drawn
  return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
}
const caption = () => P().mode === 'progress' ? 'HMFit ✦ hm-fit.com' : (girl() ? 'Glow up with HMFit ✦ hm-fit.com' : 'Trained with HMFit 💪 hm-fit.com');
async function saveTemp(blob) {
  const F = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem; if (!F) return null;
  const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  const { uri } = await F.writeFile({ path: 'hmfit-photo.jpg', data, directory: 'CACHE' }); return uri;
}
act('snapShare', () => {
  const native = isNative() && window.Capacitor.Plugins.HMNative && window.Capacitor.Plugins.HMNative.shareTo;
  sheet(`<h2>${L('شارك صورتك', 'شارك صورتك', 'Share your photo')}</h2>${native ? `<div class="sharegrid">${SHARE.map(([k, t, , , sub]) => `<button type="button" class="shbtn sh-${k}" data-a="snapTo" data-v="${k}"><b>${t}</b>${sub ? `<small>${sub()}</small>` : ''}</button>`).join('')}</div>` : ''}
${btn(native ? L('تطبيقات تانية', 'تطبيقات أخرى', 'Other apps') : L('شارك', 'شارك', 'Share'), 'snapTo', native ? 'ghost' : '', 'share', 'data-v="any"')}${btn(L('احفظ في الصور', 'احفظ في الصور', 'Save to photos'), 'snapSave', 'ghost', 'down')}${btn(isPaid() ? L('ابعتها للكوتش', 'أرسلها للمدرب', 'Send to the coach') : L('ابعتها للكوتش · للمشتركين', 'أرسلها للمدرب · للمشتركين', 'Send to the coach · subscribers'), 'snapCoach', 'ghost', isPaid() ? 'chat' : 'lock')}
${P().mode === 'progress' ? `<p class="p xs">${L('صور التقدم بتفضل على موبايلك بس، ومش بتترفع في أي مكان غير لو انت شاركتها.', 'تبقى صور التقدم على هاتفك فقط، ولا تُرفع إلا إذا شاركتها.', 'Progress photos stay on your phone unless you share them.')}</p>` : ''}`);
});
act('snapTo', async el => {
  const k = el.dataset.v; toast(L('بنجهز الصورة…', 'جارٍ تجهيز الصورة…', 'Preparing the photo…'), 1500);
  try {
    const blob = await render1080(); const t = SHARE.find(x => x[0] === k);
    if (t && isNative()) { const uri = await saveTemp(blob); let r = { ok: false }; if (uri) for (const pkg of t[2]) { r = await window.Capacitor.Plugins.HMNative.shareTo({ path: uri, pkg, story: !!t[3], text: caption() }); if (r && r.ok) break; }
      if (r && r.ok) { closeSheet(); shared(); return; } toast(LF('{0} مش متسطب، اختار تطبيق تاني', '{0} غير مثبت، اختر تطبيقًا آخر', '{0} is not installed. Pick another app.', [t[1]]), 2600); }
    const { shareImage } = await import('./device.js'); const ok = await shareImage(blob, caption()); closeSheet(); if (ok !== false) shared();
  } catch (e) { toast(L('ما قدرناش نجهز الصورة', 'تعذر تجهيز الصورة', 'Could not prepare the photo')); }
});
// 1.1.0 add-on: send the finished photo to the coach chat (paid plans; a small JPEG, like the profile photo)
async function small(blob, maxW = 720) {
  const i = await loadImg(URL.createObjectURL(blob)); const sc = Math.min(1, maxW / i.width), c = document.createElement('canvas'); c.width = Math.round(i.width * sc); c.height = Math.round(i.height * sc); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  for (const q of [0.72, 0.6, 0.5, 0.4]) { const d = c.toDataURL('image/jpeg', q); if (d.length <= 280000) return d; }
  return null;
}
act('snapCoach', async el => {
  if (!isPaid()) { closeSheet(); toast(L('الكوتش للمشتركين. اشترك وابعتله صورك.', 'المدرب للمشتركين. اشترك وأرسل له صورك.', 'The coach is for subscribers. Subscribe to send your photos.'), 3200); return go('plans'); }
  if (!S.user) { closeSheet(); return go('signin'); }
  el.disabled = true; toast(L('بنبعت الصورة للكوتش…', 'جارٍ إرسال الصورة للمدرب…', 'Sending to the coach…'), 1500);
  try { const blob = await render1080(); const img = await small(blob); if (!img) throw new Error('big');
    const { sendChatImage } = await import('./screens/body.js'); await sendChatImage(img);
    closeSheet(); toast(L('الصورة وصلت للكوتش ✓ هيرد عليك في الشات', 'وصلت الصورة للمدرب ✓ سيرد عليك في المحادثة', 'Sent to the coach ✓ The reply comes in the chat'), 3200); shared();
  } catch (e) { el.disabled = false; toast(L('ما اتبعتتش، جرّب تاني', 'لم تُرسل، حاول مجددًا', 'Not sent. Try again.')); }
});
act('snapSave', async () => {
  try { const blob = await render1080(); const F = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem;
    const HM = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.HMNative; let done = false;
    if (HM && HM.saveImage && isNative()) { const uri = await saveTemp(blob); const r = uri ? await HM.saveImage({ path: uri }) : null; done = !!(r && r.ok); if (done) toast(L('الصورة اتحفظت في الصور', 'تم حفظ الصورة في الصور', 'Saved to your photos')); }
    if (!done && F && isNative()) { const data = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(blob); }); await F.writeFile({ path: `Pictures/HMFit/hmfit-${Date.now()}.jpg`, data, directory: 'EXTERNAL_STORAGE', recursive: true }).catch(async () => { await F.writeFile({ path: `HMFit/hmfit-${Date.now()}.jpg`, data, directory: 'DOCUMENTS', recursive: true }); }); toast(L('الصورة اتحفظت', 'تم حفظ الصورة', 'Photo saved')); }
    else if (!done) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `hmfit-${Date.now()}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(L('الصورة نزلت عندك', 'تم تنزيل الصورة', 'Photo saved')); }
    shared(); closeSheet();
  } catch (e) { toast(L('ما قدرناش نحفظ الصورة', 'تعذر حفظ الصورة', 'Could not save the photo')); }
});
// progress photo: Day N from the first progress photo, its weight and the change from day 1
export function openProgress(b) {
  const list = (db.body || []).filter(x => x.photo).sort((a, z) => a.ts - z.ts); const first = list[0];
  const ws = weightSeries(); const near = t => { let best = null; ws.forEach(w => { if (!best || Math.abs((w.ts || 0) - t) < Math.abs((best.ts || 0) - t)) best = w; }); return best && Math.abs((best.ts || 0) - t) < 10 * 864e5 ? Number(best.w || best.weight || best.v) : null; };
  const kg = Number(b.weight) || near(b.ts), kg1 = first ? (Number(first.weight) || near(first.ts)) : null;
  const day = first ? Math.max(1, Math.round((b.ts - first.ts) / 864e5) + 1) : 1;
  V.ph = { mode: 'progress', img: b.photo, d: { day, kg: kg ? kg.toFixed(1) : '', delta: kg && kg1 && first !== b ? kg - kg1 : 0 }, first: first && first !== b ? { photo: first.photo, kg: kg1 ? kg1.toFixed(1) : '' } : null, ba: false, pos: { x: 0, y: 0 }, f: 'none', soft: 0 };
  go('snap');
}
