// 1.1.0: cardio is back (it was on the home screen of the first HMFit). A card under today's workout opens a list of the
// 12 cardio exercises from the library; pick minutes, start, and a timer runs with the screen on. Each finished round is
// saved in db.cardio[date] = [{ id, min, kcal, t }] and its calories show in "burned today".
import { route, act, go, rerender, V } from './core.js';
import { db, save, dateKey } from './store.js';
import { L, LF } from './i18n.js';
import { icon, esc, btn, toast, lockpanel } from './ui.js';
import { D, exName } from './data.js';
import { mediaHTML } from './media.js';
import { awake, beep, buzz, soundReady } from './device.js';
import { n } from './calc.js';
import { hasWorkout } from './ent.js';

// minutes to offer, the default, and the energy cost (MET, Compendium of Physical Activities 2024, moderate pace)
const C = {
  e79: [[10, 15, 20, 30, 45], 20, 3.5], n69: [[10, 15, 20, 30], 15, 6.0], e80: [[5, 10, 15, 20, 30], 15, 9.0], e81: [[10, 15, 20, 30, 45], 20, 6.8],
  e82: [[10, 15, 20, 30], 15, 5.0], e84: [[5, 10, 15, 20], 10, 7.0], n68: [[5, 10, 15, 20], 10, 9.0], e83: [[3, 5, 8, 10], 5, 11.0],
  e88: [[2, 3, 5, 8], 3, 8.0], e89: [[2, 3, 5, 8], 3, 8.0], e90: [[2, 3, 5], 3, 8.0], n70: [[2, 3, 5], 3, 8.0],
};
const ORDER = ['e79', 'n69', 'e80', 'e81', 'e82', 'e84', 'n68', 'e83', 'e88', 'e89', 'e90', 'n70'];
const kg = () => Math.max(35, Math.min(200, n(db.profile.weight) || 70));
const kcalOf = (id, min) => Math.round(((C[id] || [0, 0, 6])[2]) * kg() * min / 60);
export const cardioToday = () => ((db.cardio || {})[dateKey()] || []);
export const cardioKcalToday = () => cardioToday().reduce((s, x) => s + (Number(x.kcal) || 0), 0);
const minToday = () => cardioToday().reduce((s, x) => s + (Number(x.min) || 0), 0);
const weekMin = () => { const c = db.cardio || {}; let s = 0; for (let i = 0; i < 7; i++) s += ((c[dateKey(Date.now() - i * 864e5)] || []).reduce((a, x) => a + (Number(x.min) || 0), 0)); return s; };

// home card, right under today's workout
export function cardioCard() {
  const open = hasWorkout(); // cardio and the step counter come with the workout plan; what was logged before stays visible inside
  const m = minToday(), k = cardioKcalToday();
  const sub = !open ? L('كارديو بمؤقت وعدّاد خطواتك.', 'كارديو بمؤقت وعدّاد خطواتك.', 'Timed cardio and your step counter.') : m ? LF('النهارده: {0} دقيقة · حوالي {1} سعر', 'اليوم: {0} دقيقة · نحو {1} سعرة', 'Today: {0} min · about {1} kcal', [m, k]) : L('مشي، جري، عجلة ونط، بمؤقت', 'مشي وجري ودراجة ونط، بمؤقت', 'Walk, run, bike and jump, with a timer');
  return `<button type="button" class="card cardioc" data-a="go" data-v="cardio" aria-label="${esc(L('كارديو', 'كارديو', 'Cardio'))}"><img src="./img/art/cardio-sm.webp" alt="" width="120" height="155" loading="lazy"><span class="col grow" style="gap:4px"><span class="kicker"><b>02</b><span>${L('كارديو', 'كارديو', 'Cardio')}</span></span><b class="ct">${m ? L('كمّل الكارديو', 'أكمل الكارديو', 'More cardio') : L('ابدأ كارديو', 'ابدأ الكارديو', 'Start cardio')}</b><span class="p sm">${sub}</span></span><span class="cgo">${icon(open ? 'play' : 'lock', 20)}</span></button>`;
}

function lockedView() {
  const c = db.cardio || {}, days = Object.keys(c).filter(k => (c[k] || []).length).sort().reverse().slice(0, 30);
  return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('كارديو', 'كارديو', 'Cardio')}</span><span style="width:40px"></span></div>${lockpanel(L('الكارديو والخطوات مع باقة التمارين', 'الكارديو والخطوات مع باقة التمارين', 'Cardio and steps come with the workout plan'), L('12 تمرين كارديو بمؤقت، وعدّاد خطوات اليوم من موبايلك.', '12 تمرين كارديو بمؤقت، وعدّاد خطوات اليوم من هاتفك.', '12 timed cardio exercises, and today’s steps from your phone.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'))}${days.length ? `<div class="card flat">${days.map(k => `<div class="item"><span class="col grow" style="gap:2px"><span>${esc(c[k].map(x => D.byId[x.id] ? exName(D.byId[x.id]) : '').filter(Boolean).join(L('، ', '، ', ', ')))}</span><span class="p sm ltr" style="text-align:start">${esc(k)}</span></span><span class="num p" style="font-size:13px">${LF('{0} دقيقة', '{0} دقيقة', '{0} min', [c[k].reduce((a, x) => a + (Number(x.min) || 0), 0)])}</span></div>`).join('')}</div>` : ''}`;
}
route('cardio', {
  full: true, render: () => {
    const run = V.cd;
    if (!hasWorkout() && !run) return lockedView();
    if (run) return timerView(run);
    const items = ORDER.map(id => D.byId[id]).filter(Boolean);
    const m = minToday(), w = weekMin();
    const head = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('كارديو', 'كارديو', 'Cardio')}</span><span style="width:40px"></span></div>`;
    const hero = `<div class="card cardioh"><img src="./img/art/cardio.webp" alt="" width="230" height="297"><div class="col" style="gap:6px;position:relative"><h2 style="font-size:20px">${L('كارديو بمؤقت', 'كارديو بمؤقت', 'Timed cardio')}</h2><p class="p sm">${L('اختار التمرين والوقت ودوس ابدأ. الشاشة هتفضل منوّرة لحد ما تخلّص.', 'اختر التمرين والمدة واضغط ابدأ. ستبقى الشاشة مضاءة حتى تنتهي.', 'Pick an exercise and minutes, then Start. The screen stays on until you finish.')}</p><div class="row" style="gap:16px;margin-top:4px"><span class="col"><b class="num" style="font-size:22px">${m}</b><span class="p xs">${L('دقيقة النهارده', 'دقيقة اليوم', 'min today')}</span></span><span class="col"><b class="num" style="font-size:22px">${w}</b><span class="p xs">${L('دقيقة في 7 أيام', 'دقيقة في 7 أيام', 'min in 7 days')}</span></span></div><p class="p xs">${w >= 150 ? L('وصلت لـ 150 دقيقة في الأسبوع، دي النصيحة العالمية للصحة.', 'بلغت 150 دقيقة أسبوعيًا، وهي التوصية العالمية للصحة.', 'You reached 150 minutes this week, the global health advice.') : L('النصيحة العالمية: 150 دقيقة في الأسبوع على الأقل.', 'التوصية العالمية: 150 دقيقة أسبوعيًا على الأقل.', 'Global advice: at least 150 minutes a week.')}</p></div></div>`;
    const list = items.map(e => { const c = C[e.id], sel = (V.cdSel || {})[e.id] || c[1];
      return `<div class="card cardrow"><button type="button" class="cthumb" data-a="openEx" data-v="${e.id}" aria-label="${esc(exName(e))}">${mediaHTML(e.id, exName(e), true)}</button><div class="col grow" style="gap:8px;min-width:0"><div class="row" style="gap:8px"><h2 class="grow" style="font-size:15.5px">${esc(exName(e))}</h2><span class="p xs">${LF('~{0} سعر', '~{0} سعرة', '~{0} kcal', [kcalOf(e.id, sel)])}</span></div>
<div class="row wrap" style="gap:6px">${c[0].map(v => `<button type="button" class="chip sm ${v === sel ? 'on' : ''}" aria-pressed="${v === sel}" data-a="cdMin" data-id="${e.id}" data-v="${v}">${LF('{0} د', '{0} د', '{0} m', [v])}</button>`).join('')}</div></div>${btn(L('ابدأ', 'ابدأ', 'Start'), 'cdStart', 'sm', 'play', `data-v="${e.id}" style="width:auto;align-self:center"`)}</div>`; }).join('');
    const done = cardioToday().length ? `<div class="card tight"><h2 style="font-size:15px">${L('اللي عملته النهارده', 'ما أنجزته اليوم', 'Your cardio today')}</h2>${cardioToday().map((x, i) => `<div class="row" style="gap:8px"><span class="grow">${esc(exName(D.byId[x.id]) || x.id)}</span><span class="p sm">${LF('{0} دقيقة · {1} سعر', '{0} دقيقة · {1} سعرة', '{0} min · {1} kcal', [x.min, x.kcal])}</span><button class="ibtn clear sm" data-a="cdDel" data-v="${i}" aria-label="${L('امسح', 'احذف', 'Delete')}">${icon('x', 16)}</button></div>`).join('')}</div>` : '';
    return `${head}${hero}${done}${list}`;
  }
});

function timerView(r) {
  const e = D.byId[r.id], total = r.min * 60, left = Math.max(0, Math.round(((r.paused ? r.left : (r.end - Date.now())) / 1000)));
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  const C2 = 2 * Math.PI * 110, frac = total ? (total - left) / total : 0;
  return `<div class="topbar"><button class="ibtn clear" data-a="cdStop" aria-label="${L('وقّف', 'أوقف', 'Stop cardio')}">${icon('x', 20)}</button><span class="t">${esc(exName(e))}</span><span style="width:40px"></span></div>
<div class="col cdt" style="align-items:center;gap:18px"><div class="cdring"><svg viewBox="0 0 240 240" width="240" height="240" aria-hidden="true"><circle cx="120" cy="120" r="110" fill="none" stroke="var(--line)" stroke-width="12"/><circle id="cdArc" cx="120" cy="120" r="110" fill="none" stroke="var(--acc)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C2.toFixed(1)}" stroke-dashoffset="${(C2 * (1 - frac)).toFixed(1)}" transform="rotate(-90 120 120)"/></svg><div class="cdin"><b id="cdT" class="num ltr" role="timer" aria-live="off">${mm}:${ss}</b><span class="p sm">${LF('من {0} دقيقة', 'من {0} دقيقة', 'of {0} min', [r.min])}</span></div></div>
<img src="./img/art/cardio-sm.webp" alt="" class="cdmas ${r.paused ? '' : 'run'}" width="120" height="155">
<p class="p" id="cdK">${LF('حرقت حوالي {0} سعر لحد دلوقتي', 'حرقت نحو {0} سعرة حتى الآن', 'About {0} kcal burned so far', [kcalOf(r.id, (total - left) / 60)])}</p>
<div class="row" style="gap:10px;width:100%;max-width:360px">${btn(r.paused ? L('كمّل', 'تابع', 'Resume') : L('استراحة', 'إيقاف مؤقت', 'Pause'), 'cdPause', 'ghost', r.paused ? 'play' : 'pause')}${btn(L('+دقيقة', '+دقيقة', '+1 min'), 'cdPlus', 'ghost', 'plus')}</div>
${btn(L('خلّصت', 'انتهيت', "I'm done"), 'cdFinish', '', 'check', 'style="max-width:360px"')}</div>`;
}
let tick = null;
function loop() {
  clearInterval(tick); tick = setInterval(() => {
    const r = V.cd; if (!r) return clearInterval(tick);
    if (r.paused) return;
    const left = Math.max(0, Math.round((r.end - Date.now()) / 1000)), t = document.getElementById('cdT');
    if (t) { t.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0'); const a = document.getElementById('cdArc'); if (a) { const C2 = 2 * Math.PI * 110, tot = r.min * 60; a.setAttribute('stroke-dashoffset', (C2 * (left / tot)).toFixed(1)); } const k = document.getElementById('cdK'); if (k) k.textContent = LF('حرقت حوالي {0} سعر لحد دلوقتي', 'حرقت نحو {0} سعرة حتى الآن', 'About {0} kcal burned so far', [kcalOf(r.id, (r.min * 60 - left) / 60)]); }
    if (left <= 3 && left > 0 && r.lastBeep !== left) { r.lastBeep = left; beep(false); }
    if (left <= 0) { clearInterval(tick); beep(true); buzz([200, 100, 200]); finish(r.min); }
  }, 250);
}
function finish(minDone) {
  const r = V.cd; if (!r) return; V.cd = null; clearInterval(tick); awake(false);
  const min = Math.max(0, Math.round(minDone * 10) / 10);
  if (min >= 1) { const k = dateKey(); db.cardio = db.cardio || {}; (db.cardio[k] = db.cardio[k] || []).push({ id: r.id, min, kcal: kcalOf(r.id, min), t: Date.now() }); save();
    toast(LF('عاش! {0} دقيقة كارديو، حوالي {1} سعر', 'أحسنت! {0} دقيقة كارديو، نحو {1} سعرة', 'Nice! {0} min of cardio, about {1} kcal', [min, kcalOf(r.id, min)]), 3500); }
  rerender();
}
act('cdMin', el => { V.cdSel = Object.assign({}, V.cdSel, { [el.dataset.id]: Number(el.dataset.v) }); rerender(); });
act('cdStart', el => { const id = el.dataset.v, min = (V.cdSel || {})[id] || C[id][1]; soundReady(); V.cd = { id, min, end: Date.now() + min * 60000, paused: false }; awake(true); rerender(); loop(); });
act('cdPause', () => { const r = V.cd; if (!r) return; if (r.paused) { r.end = Date.now() + r.left; r.paused = false; loop(); awake(true); } else { r.left = r.end - Date.now(); r.paused = true; awake(false); } rerender(); });
act('cdPlus', () => { const r = V.cd; if (!r) return; r.min += 1; if (r.paused) r.left += 60000; else r.end += 60000; rerender(); });
act('cdFinish', () => { const r = V.cd; if (!r) return; const left = r.paused ? r.left : r.end - Date.now(); finish(r.min - Math.max(0, left) / 60000); });
act('cdStop', () => { const r = V.cd; if (!r) return; const left = r.paused ? r.left : r.end - Date.now(), did = r.min - Math.max(0, left) / 60000; if (did >= 1) return finish(did); V.cd = null; clearInterval(tick); awake(false); rerender(); });
act('cdDel', el => { const a = cardioToday(); a.splice(Number(el.dataset.v), 1); save(); rerender(); });
export const cardioRunning = () => !!(V.cd && !V.cd.paused);
