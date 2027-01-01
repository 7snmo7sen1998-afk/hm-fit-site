import { route, act, go, V, rerender } from '../core.js';
import { db, save, dateKey, S } from '../store.js';
import { L, LF, fmtDate, dayNames, weekStart, isEN } from '../i18n.js';
import { icon, esc, btn, num, tag, bar, fmt, kicker, ibtn, sheet, closeSheet, toast, linechart, lockpanel, confirmSheet, hero, bodymap } from '../ui.js';
import { emptyState } from '../fx.js';
import { cu } from '../motion.js';
import { openProgress } from '../photo.js';
import { exFind, exName } from '../data.js';
import { streak, isPl, isLb, histVal, weightSeries, exHist, repsOnly, loggedNames, targets, autoAdjust, paceKcal, setKcal, n, weeklyMuscles, MUSCLES } from '../calc.js';
import { shareText, ping, notifyNow } from '../device.js';
import { cardSheet } from '../card.js';
import { report } from '../report.js';
import { weeksText } from './today.js';
import { hasWorkout, isPaid, isFull, hasAI, trainAI, foodAI } from '../ent.js';
import { AI } from '../config.js';
import { coachView, coachMount } from './coach.js';
import { feat } from '../remote.js';
const kgT = () => L('كجم', 'كجم', 'kg');
const unitT = key => repsOnly(key) ? L('عدة', 'تكرارًا', 'reps') : isPl(key) ? L('بلاطة', 'بلاطة', 'plates') : isLb(key) ? L('باوند', 'رطل', 'lb') : kgT();
route('body', {
  tab: 3, render: () => {
    const ws = weightSeries(); const last = ws[ws.length - 1]; const cur = last ? n(last.weight) : n(db.profile.weight);
    const m4 = ws.filter(b => b.ts > Date.now() - 28 * 864e5); const diff = m4.length > 1 ? n(m4[m4.length - 1].weight) - n(m4[0].weight) : 0;
    const pts = ws.slice(-10); const labels = pts.map((b, i) => (i === 0 || i === pts.length - 1) ? fmtDate(b.ts) : '');
    const wt = `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('وزنك', 'وزنك', 'Your weight'), '01')}<div class="row base" style="gap:8px">${num(cur ? cu(cur, fmt(cur, 1), 1) : '—', 34)}<span class="p">${kgT()}</span></div></div>${diff ? `<span class="warr ${diff > 0 ? 'u' : 'd'}${V.wNew ? ' go' : ''}">${tag((diff > 0 ? '+' : '−') + fmt(Math.abs(diff), 1) + L(' في 4 أسابيع', ' خلال 4 أسابيع', ' in 4 weeks'), 'acc', diff > 0 ? 'up' : 'down')}</span>` : ''}</div>
${pts.length ? linechart(pts.map(b => n(b.weight)), { labels, label: L('رسم الوزن', 'رسم الوزن', 'Weight chart') }) + (pts.length === 1 ? `<p class="p sm">${L('الوزن الجاي هيكمّل الخط.', 'الوزن القادم سيُكمل الخط.', 'The next weight completes the line.')}</p>` : '') : `<p class="p sm">${L('سجّل وزنك مرة في الأسبوع والرسم هيظهر هنا.', 'سجّل وزنك مرة أسبوعيًا وسيظهر الرسم هنا.', 'Log your weight weekly and the chart shows here.')}</p>`}${btn(L('سجّل وزن النهارده', 'سجّل وزن اليوم', "Log today's weight"), 'logWeight', 'soft sm', 'plus')}${ws.length ? btn(L('كل الأوزان', 'كل الأوزان', 'All weights'), 'weightList', 'ghost sm', 'edit') : ''}</div>`;
    // the last three exercises that were logged, each with how far it came
    const recent = loggedNames().map(k => { const H = exHist(k), h = H[H.length - 1]; return { k, H, at: String((h && h.k) || '') }; }).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3), trains = hasWorkout();
    const lift = recent.length ? `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('أوزانك', 'أوزانك', 'Your lifts'), '02')}<span class="p sm">${L('آخر 3 تمارين سجّلتها', 'آخر 3 تمارين سجّلتها', 'The last 3 exercises you logged')}</span></div><button class="chip" data-a="trainLifts">${L('كلها', 'الكل', 'All')}</button></div>
<div class="col" style="gap:4px">${recent.map(({ k, H }) => { const e = exFind(k), v = H.map(h => histVal(k, h)), last = v[v.length - 1], d = Math.round((last - v[0]) * 10) / 10;
      return `<button type="button" class="item" data-a="trainLifts" data-v="${esc(k)}" style="gap:12px"><span class="col grow" style="gap:2px;text-align:start"><span style="font-size:14px;font-weight:700">${esc(e ? exName(e) : k)}</span><span class="p sm">${num(fmt(last, 1), 15)} ${unitT(k)}${H.length > 1 ? ' · ' + LF('{0} مرات', '{0} مرات', '{0} sessions', [H.length]) : ''}</span></span>${!trains ? '' : H.length > 1 ? `<span style="width:72px;flex-shrink:0">${linechart(v.slice(-8), { col: 'var(--c)', w: 110, h: 54, label: L('رسم التقدم', 'رسم التقدم', 'Progress chart') })}</span>` + (d ? tag((d > 0 ? '+' : '−') + fmt(Math.abs(d), 1), d > 0 ? 'acc' : '', d > 0 ? 'up' : 'down') : '') : tag(L('أول مرة', 'أول مرة', 'First time'), '')}</button>`; }).join('')}</div>${trains ? '' : `<p class="p xs">${L('رسم التقدم مع باقة التمارين.', 'رسم التقدم مع باقة التمارين.', 'Progress charts come with the workout plan.')}</p>`}</div>` : '';
    // month calendar with completion %
    const now = new Date(); const y = now.getFullYear(), mo = now.getMonth(); const dim = new Date(y, mo + 1, 0).getDate();
    const first = new Date(y, mo, 1).getDay(); const offset = (first - weekStart() + 7) % 7;
    const doneDays = new Set(Object.keys(db.wlog || {}).concat(db.wdays || []));
    const planned = Math.max(1, Math.round((n(db.profile.days) || 3) * Math.min(now.getDate(), dim) / 7));
    const doneThisMonth = [...doneDays].filter(k => k.startsWith(`${y}-${String(mo + 1).padStart(2, '0')}`)).length;
    const pct = Math.min(100, Math.round(doneThisMonth / planned * 100));
    const cells = Array.from({ length: offset }, () => '<span style="opacity:.35"></span>').join('') + Array.from({ length: dim }, (_, i) => { const k = `${y}-${String(mo + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`; const on = doneDays.has(k);
      return `<span style="${on ? 'background:var(--acc);color:var(--accInk)' : ''}${i + 1 === now.getDate() ? ';outline:1.5px solid var(--acc)' : ''}">${i + 1}</span>`; }).join('');
    const names7 = dayNames(true); const hdr = Array.from({ length: 7 }, (_, i) => `<span style="background:none">${names7[(weekStart() + i) % 7]}</span>`).join('');
    const calLocked = !hasWorkout();
    const cal = `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('تقويم ', 'تقويم ', '') + fmtDate(now, { month: 'long' }), '03')}<div class="row base" style="gap:8px">${num(calLocked ? '—' : pct + '%', 26)}<span class="p sm">${L('من تمارينك اتعملت', 'من تمارينك أُنجزت', 'of your workouts done')}</span></div></div>${calLocked ? tag(L('باقة التمارين', 'باقة التمارين', 'Workout plan'), 'lock', 'lock') : ''}</div>
<div class="cal" style="${calLocked ? 'opacity:.45' : ''}">${hdr}${cells}</div>${calLocked ? btn(L('افتحها بباقة التمارين', 'افتحه بباقة التمارين', 'Unlock with the workout plan'), 'go', 'ghost sm', '', 'data-v="plans"') : ''}</div>`;
    const photos = (db.body || []).filter(b => b.photo).slice(-3);
    const ph = b => `<button type="button" class="col grow" data-a="photoOpen" data-v="${b.ts}" aria-label="${L('افتح الصورة', 'افتح الصورة', 'Open photo')}" style="gap:8px;background:none;border:none;padding:0;color:var(--text);cursor:pointer"><div style="aspect-ratio:3/4;border-radius:var(--r-sm);background:var(--s2);overflow:hidden"><img src="${esc(b.photo)}" alt="${L('صورة تقدّم', 'صورة تقدم', 'Progress photo')}" style="width:100%;height:100%;object-fit:cover"></div><span class="p sm center">${fmtDate(b.ts)}</span></button>`;
    const phCard = `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('صور التقدّم', 'صور التقدم', 'Progress photos'), '05')}<div class="row" style="gap:8px">${icon('eyeoff', 14)}<span class="p sm">${L('على موبايلك بس، محدش بيشوفها', 'على هاتفك فقط، لا يراها أحد', 'Only on your phone, nobody else sees them')}</span></div></div>${isPaid() ? `<label class="chip" style="cursor:pointer">${icon('camera', 16)}${L('صوّر', 'صوّر', 'Add')}<input type="file" accept="image/*" capture="user" class="sr" data-c="photoAdd"></label>` : `<button type="button" class="chip" data-a="go" data-v="plans">${icon('lock', 14)}${L('للمشتركين', 'للمشتركين', 'Members')}</button>`}</div>
${photos.length ? `<div class="row top" style="gap:8px">${photos.map(ph).join('')}</div>` : `<p class="p sm">${L('صورة كل أسبوعين بنفس الإضاءة والمكان بتوضّح الفرق أحسن من الميزان.', 'صورة كل أسبوعين بنفس الإضاءة والمكان توضح الفرق أفضل من الميزان.', 'A photo every 2 weeks in the same light shows change better than the scale.')}</p>`}</div>`;
    const more = `<div class="row" style="gap:8px">${btn(L('ملخص الأسبوع', 'ملخص الأسبوع', 'Weekly summary'), 'go', 'soft sm', 'chart', 'data-v="weekly" style="flex:1;width:auto"')}</div>`;
    const top = ws.length < 3 ? hero('progress', `<span class="k">${L('تقدّمك', 'تقدّمك', 'Your progress')}</span><h2 style="font-size:18px">${L('كل أسبوع بيفرق', 'كل أسبوع يُحدث فرقًا', 'Every week counts')}</h2><p class="p sm">${L('سجّل وزنك وشوف وصلت لفين.', 'سجّل وزنك واعرف إلى أين وصلت.', 'Log your weight and see how far you have come.')}</p>`, { h: 150, eager: true }) : '';
    return `<h1>${L('جسمي', 'جسمي', 'Body')}</h1>${top}${wt}${more}${lift}${muscleCard()}${cal}${measCard()}${phCard}`;
  }
});
// muscle heat map: weekly sets per muscle vs a target of 10
const MN = { chest: ['صدر', 'الصدر', 'Chest'], lats: ['ضهر', 'الظهر', 'Back'], traps: ['ترابيس', 'الترابيس', 'Traps'], delts: ['كتف', 'الكتف', 'Shoulders'], biceps: ['باي', 'البايسبس', 'Biceps'], triceps: ['تراي', 'الترايسبس', 'Triceps'], abs: ['بطن', 'البطن', 'Abs'], lowback: ['أسفل الضهر', 'أسفل الظهر', 'Lower back'], quads: ['أمامية', 'الفخذ الأمامي', 'Quads'], hams: ['خلفية', 'الفخذ الخلفي', 'Hamstrings'], glutes: ['أرداف', 'الأرداف', 'Glutes'], calves: ['سمانة', 'السمانة', 'Calves'], fore: ['ساعد', 'الساعد', 'Forearms'] };
const TARGET = 10;
// 1.1.0: each muscle is coloured by its sets in the last 7 days (helper muscle = half a set). Research on muscle
// growth (Schoenfeld 2017 meta-analysis and later reviews) puts about 10-20 hard sets a week per muscle as the best range.
export const BANDS = [[0, 6, 'low', '#F5A524'], [6, 10, 'ok', 'var(--acc)', 0.45], [10, 20.01, 'best', 'var(--acc)', 1], [20.01, 999, 'high', '#FF5470']];
export const bandOf = v => BANDS.find(b => v >= b[0] && v < b[1]) || BANDS[0];
const bandName = k => ({ low: L('قليل', 'قليل', 'Low'), ok: L('كويس', 'جيد', 'Good'), best: L('الأحسن', 'الأفضل', 'Best'), high: L('كتير', 'كثير', 'A lot') })[k];
const bandFill = v => { const b = bandOf(v); return `fill="${b[3]}"${b[4] != null ? ` fill-opacity="${b[4]}"` : ''}`; };
function muscleCard() {
  if (!hasWorkout()) return `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('خريطة العضلات', 'خريطة العضلات', 'Muscle map'), '')}<span class="p sm">${L('كل عضلة بتتلوّن حسب شغلك عليها في آخر 7 أيام.', 'تتلوّن كل عضلة حسب عملك عليها في آخر 7 أيام.', 'Each muscle is coloured by the work it got in the last 7 days.')}</span></div>${tag(L('باقة التمارين', 'باقة التمارين', 'Workout plan'), 'lock', 'lock')}</div>${btn(L('افتحها بباقة التمارين', 'افتحه بباقة التمارين', 'Unlock with the workout plan'), 'go', 'ghost sm', '', 'data-v="plans"')}</div>`;
  const w = weeklyMuscles(); const any = Object.values(w).some(v => v > 0);
  if (!any) return `<div class="card">${kicker(L('خريطة العضلات', 'خريطة العضلات', 'Muscle map'), '')}${emptyState('back', L('سجّل تمرينة وشوف عضلاتك بتنوّر', 'سجّل تمرينًا لترى عضلاتك تضيء', 'Log a workout and watch your muscles light up'), L('الخريطة بتلوّن كل عضلة حسب عدد المجموعات اللي لعبتها في آخر 7 أيام.', 'تلوّن الخريطة كل عضلة حسب عدد المجموعات في آخر 7 أيام.', 'Each muscle fills up with the sets you did in the last 7 days.'), btn(L('ابدأ تمرين', 'ابدأ تمرينًا', 'Start a workout'), 'go', 'soft sm', 'play', 'data-v="train"'))}</div>`;
  const lv = {}; Object.keys(w).forEach(k => lv[k] = w[k] > 0 ? bandFill(w[k]) : 'fill="var(--s2)"');
  const low = MUSCLES.filter(m => m !== 'fore' && w[m] < 6).map(m => L(...MN[m])), high = MUSCLES.filter(m => w[m] > 20).map(m => L(...MN[m]));
  const legend = `<div class="mlegend">${BANDS.map(b => `<span><i style="background:${b[3]};opacity:${b[4] != null ? Math.max(.45, b[4]) : 1}"></i>${bandName(b[2])} <span class="ltr">${b[2] === 'low' ? '<6' : b[2] === 'ok' ? '6-9' : b[2] === 'best' ? '10-20' : '20+'}</span></span>`).join('')}</div>`;
  return `<div class="card" style="gap:12px">${kicker(L('خريطة العضلات · مجموعات آخر 7 أيام', 'خريطة العضلات · مجموعات آخر 7 أيام', 'Muscle map · sets in the last 7 days'), '')}<div style="display:flex;justify-content:center">${bodymap([], [], 260, [L('أمام', 'أمام', 'Front'), L('خلف', 'خلف', 'Back')], L('خريطة العضلات', 'خريطة العضلات', 'Muscle map'), lv)}</div>${legend}
<div class="musc">${MUSCLES.filter(m => w[m] > 0).sort((a, b) => w[b] - w[a]).map(m => { const b = bandOf(w[m]); return `<span class="col" style="gap:4px"><span class="p sm">${L(...MN[m])} · <b style="color:${b[3]}">${bandName(b[2])}</b></span>${bar(Math.min(w[m], 20), 20, b[3], 6)}</span><span class="num ltr" style="font-size:13px">${fmt(w[m], 1)}</span>`; }).join('')}</div>
<p class="p xs">${L('الأحسن لنمو العضلة من 10 لـ 20 مجموعة في الأسبوع لكل عضلة. العضلة المساعدة في التمرين بتتحسب نص مجموعة.', 'الأفضل لنمو العضلة من 10 إلى 20 مجموعة أسبوعيًا لكل عضلة. العضلة المساعدة تُحسب نصف مجموعة.', 'About 10 to 20 sets a week per muscle works best for growth. A helper muscle counts as half a set.')}</p>
${low.length ? `<p class="p xs">${LF('محتاجة شغل أكتر الأسبوع ده: {0}', 'تحتاج عملًا أكثر هذا الأسبوع: {0}', 'Needs more work this week: {0}', [low.slice(0, 5).join(L('، ', '، ', ', '))])}</p>` : ''}${high.length ? `<p class="p xs">${LF('كتير شوية، ممكن تخفف: {0}', 'كثير قليلًا، يمكنك التخفيف: {0}', 'A lot, you can ease off: {0}', [high.slice(0, 5).join(L('، ', '، ', ', '))])}</p>` : ''}</div>`;
}
// body measurements: optional, kept with the user's own data
const MEAS = [['waist', 'الوسط', 'الخصر', 'Waist'], ['chest', 'الصدر', 'الصدر', 'Chest'], ['arm', 'الدراع', 'الذراع', 'Arm'], ['hips', 'الأرداف', 'الأرداف', 'Hips'], ['thigh', 'الفخدة', 'الفخذ', 'Thigh']];
const measOf = k => (db.meas || []).filter(m => n(m[k]) > 0);
function measCard() {
  const cm = L('سم', 'سم', 'cm'); const has = MEAS.filter(([k]) => measOf(k).length);
  return `<div class="card"><div class="row"><div class="col grow" style="gap:4px">${kicker(L('قياسات الجسم', 'قياسات الجسم', 'Measurements'), '04')}${has.length ? '' : `<span class="p sm">${L('اختياري. بتوضّح الفرق لما الميزان ما يتحركش.', 'اختياري. توضّح الفرق حين لا يتحرك الميزان.', 'Optional. They show change when the scale does not.')}</span>`}</div><button type="button" class="chip" data-a="measAdd">${icon('plus', 15)}${L('سجّل', 'سجّل', 'Add')}</button></div>
${has.length ? `<div class="measgrid">${has.map(([k, ...t]) => { const a = measOf(k), v = n(a[a.length - 1][k]), d = Math.round((v - n(a[0][k])) * 10) / 10; return `<button type="button" class="col" data-a="measChart" data-v="${k}" style="gap:2px;background:none;border:none;color:var(--text);text-align:start;cursor:pointer;padding:0"><span class="p sm">${L(...t)} ${a.length > 1 ? icon('chart', 12) : ''}</span><span>${num(fmt(v, 1), 20)} <span class="p xs">${cm}</span></span><span class="p xs ltr" style="text-align:start">${a.length > 1 && d ? (d > 0 ? '+' : '−') + fmt(Math.abs(d), 1) : '—'}</span></button>`; }).join('')}</div>` : ''}</div>`;
}
act('measChart', el => { const k = el.dataset.v, t = MEAS.find(x => x[0] === k); const a = measOf(k); if (!t || !a.length) return;
  sheet(`<h2>${L(...t.slice(1))} (${L('سم', 'سم', 'cm')})</h2>${linechart(a.map(m => n(m[k])), { labels: a.map(m => fmtDate(m.ts || Date.parse(m.k), { day: 'numeric', month: 'short' })), label: L(...t.slice(1)) })}<div class="row between p sm"><span>${LF('أول قياس: {0}', 'أول قياس: {0}', 'First: {0}', [fmt(n(a[0][k]), 1)])}</span><span>${LF('آخر قياس: {0}', 'آخر قياس: {0}', 'Latest: {0}', [fmt(n(a[a.length - 1][k]), 1)])}</span></div>`); });
act('measAdd', () => {
  const s = sheet(`<h2>${L('قياسات النهارده', 'قياسات اليوم', "Today's measurements")}</h2><p class="p sm">${L('اكتب اللي عاوزه بس، والباقي سيبه فاضي.', 'اكتب ما تريده فقط واترك الباقي فارغًا.', 'Fill in only what you want.')}</p><div class="measgrid two">${MEAS.map(([k, ...t]) => { const a = measOf(k); return `<label class="numbox"><span class="p sm">${L(...t)} (${L('سم', 'سم', 'cm')})</span><input type="number" inputmode="decimal" step="0.5" data-m="${k}" placeholder="${a.length ? esc(a[a.length - 1][k]) : ''}"></label>`; }).join('')}</div>${btn(L('احفظ', 'احفظ', 'Save'), '', '', '', 'data-ok')}`);
  s.querySelector('[data-ok]').onclick = () => {
    const m = {}; let bad = false; s.querySelectorAll('[data-m]').forEach(i => { if (i.value === '') return; const v = n(i.value); if (v < 10 || v > 250) bad = true; else m[i.dataset.m] = v; });
    if (bad || !Object.keys(m).length) return toast(L('اكتب رقم صح بالسنتيمتر', 'أدخل رقمًا صحيحًا بالسنتيمتر', 'Enter a valid number in cm'));
    const k = dateKey(); db.meas = db.meas || []; const t = db.meas.find(x => x.k === k); if (t) Object.assign(t, m); else db.meas.push(Object.assign({ k, ts: Date.now() }, m)); if (db.meas.length > 200) db.meas = db.meas.slice(-200);
    save(); closeSheet(); toast(L('اتحفظ', 'تم الحفظ', 'Saved')); rerender(); };
});
act('trainLifts', el => { V.trainTab = 3; if (el && el.dataset.v) V.liftSel = el.dataset.v; go('train'); });
// every weight, newest first: correct a wrong one or delete it
const weightOk = v => v > 25 && v < 300;
const syncWeight = () => { const ws = weightSeries(), w = ws[ws.length - 1]; if (w) db.profile.weight = String(w.weight); }; // the newest one is the weight the calories are counted on
export function weightFix(ts, v) { const b = (db.body || []).find(x => String(x.ts) === String(ts)); if (!b || (v != null && !weightOk(v))) return false;
  if (v != null) b.weight = String(v); else if (b.photo) b.weight = ''; else db.body = db.body.filter(x => x !== b); syncWeight(); return true; }
function weightList() {
  const ws = weightSeries().reverse(); if (!ws.length) return closeSheet();
  sheet(`<h2>${L('كل الأوزان', 'كل الأوزان', 'All weights')}</h2><div class="card flat" style="max-height:60vh;overflow:auto">${ws.map(b => `<div class="item"><span class="grow">${fmtDate(b.ts, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span class="num" style="font-size:15px">${fmt(n(b.weight), 1)} <span class="p xs">${kgT()}</span></span>${ibtn('edit', L('عدّل', 'تعديل', 'Edit'), 'weightEdit', `data-v="${b.ts}"`, 'sm clear')}${ibtn('trash', L('امسح', 'احذف', 'Delete'), 'weightDel', `data-v="${b.ts}"`, 'sm clear')}</div>`).join('')}</div>`);
}
act('weightList', weightList);
act('weightEdit', el => {
  const b = (db.body || []).find(x => String(x.ts) === el.dataset.v); if (!b) return;
  const s = sheet(`<h2>${fmtDate(b.ts, { day: 'numeric', month: 'long', year: 'numeric' })}</h2><label class="numbox"><span class="p sm">${kgT()}</span><input type="number" inputmode="decimal" step="0.1" id="wEd" value="${esc(b.weight)}"></label>${btn(L('احفظ', 'احفظ', 'Save'), '', '', '', 'id="wEdOk"')}`);
  s.querySelector('#wEdOk').onclick = () => { if (!weightFix(b.ts, n(s.querySelector('#wEd').value))) return toast(L('اكتب وزن صح', 'أدخل وزنًا صحيحًا', 'Enter a valid weight')); save(); rerender(); weightList(); };
});
act('weightDel', el => confirmSheet(L('تمسح الوزن ده؟', 'حذف هذا الوزن؟', 'Delete this weight?'), L('هيتشال من الرسم ومن حساب المتوسط.', 'سيُزال من الرسم ومن حساب المتوسط.', 'It leaves the chart and the average.'), L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => { weightFix(el.dataset.v); save(); rerender(); }, true));
act('logWeight', () => {
  const s = sheet(`<h2>${L('وزنك النهارده', 'وزنك اليوم', "Today's weight")}</h2><p class="p sm">${L('اتوزن الصبح قبل الفطار.', 'تَوزّن صباحًا قبل الفطور.', 'Weigh in the morning before breakfast.')}</p><label class="numbox"><span class="p sm">${kgT()}</span><input type="number" inputmode="decimal" step="0.1" id="wIn" value="${esc(db.profile.weight)}"></label>${btn(L('احفظ', 'احفظ', 'Save'), '', '', '', 'id="wOk"')}`);
  s.querySelector('#wOk').onclick = () => { const v = n(s.querySelector('#wIn').value); if (!(v > 25 && v < 300)) return toast(L('اكتب وزن صح', 'أدخل وزنًا صحيحًا', 'Enter a valid weight'));
    const k = dateKey(); db.body = (db.body || []).filter(b => !(b.ts && dateKey(b.ts) === k && !b.photo)); db.body.push({ ts: Date.now(), date: new Date().toLocaleString(), weight: String(v), fat: '', photo: '' }); db.profile.weight = String(v); save(); closeSheet(); V.wNew = 1; rerender(); V.wNew = 0; };
});
act('photoAdd', el => {
  const f = el.files && el.files[0]; if (!f) return; const img = new Image(); const url = URL.createObjectURL(f);
  img.onload = () => { const max = 720, sc = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    db.body.push({ ts: Date.now(), date: new Date().toLocaleString(), weight: '', photo: c.toDataURL('image/jpeg', 0.72) }); URL.revokeObjectURL(url);
    if (!save({ quiet: true })) { db.body.pop(); save(); toast(L('المساحة على الموبايل مليانة', 'مساحة الهاتف ممتلئة', 'Phone storage is full')); } rerender(); };
  img.onerror = () => { URL.revokeObjectURL(url); toast(L('ما قدرناش نفتح الصورة', 'تعذر فتح الصورة', 'Could not open the photo')); };
  img.src = url; el.value = '';
});
act('photoOpen', el => {
  const b = (db.body || []).find(x => String(x.ts) === el.dataset.v); if (!b) return;
  const s = sheet(`<h2>${fmtDate(b.ts)}</h2><img src="${esc(b.photo)}" alt="${L('صورة تقدّم', 'صورة تقدم', 'Progress photo')}" style="width:100%;max-height:62vh;object-fit:contain;border-radius:var(--r-sm)">${btn(L('شاركها بيوم التقدم والوزن', 'شاركها بيوم التقدم والوزن', 'Share with day and weight'), '', 'sm', 'share', 'data-sh')}${btn(L('امسح الصورة', 'احذف الصورة', 'Delete photo'), '', 'ghost sm', 'trash', 'data-del')}`);
  s.querySelector('[data-sh]').onclick = () => { closeSheet(); openProgress(b); };
  s.querySelector('[data-del]').onclick = () => confirmSheet(L('تمسح الصورة دي؟', 'حذف هذه الصورة؟', 'Delete this photo?'), L('الصورة على موبايلك بس، ومش هترجع بعد المسح.', 'الصورة على هاتفك فقط، ولا يمكن استعادتها بعد الحذف.', 'It is only on your phone and cannot be recovered.'), L('امسح', 'احذف', 'Delete'), L('لأ', 'لا', 'No'), () => {
    if (n(b.weight) > 0) b.photo = ''; else db.body = db.body.filter(x => x !== b); save(); rerender(); }, true);
});
// ---------------- weekly summary (full plan) ----------------
route('weekly', {
  full: true, render: () => {
    const top = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('ملخص الأسبوع', 'ملخص الأسبوع', 'Weekly summary')}</span><span style="width:40px"></span></div>`;
    if (!isFull()) return top + lockpanel(L('الملخص الأسبوعي في الباقة الكاملة', 'الملخص الأسبوعي في الباقة الكاملة', 'The weekly summary is in the full plan'), L('تمارينك وحجمك ووزنك وأيام البروتين، واقتراح لتعديل سعراتك كل أسبوعين.', 'تمارينك وحجمك ووزنك وأيام البروتين، واقتراح لتعديل سعراتك كل أسبوعين.', 'Workouts, volume, weight and protein days, plus a calorie suggestion every 2 weeks.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; }); const keys = days.map(d => dateKey(d.getTime()));
    const prevKeys = days.map(d => dateKey(d.getTime() - 7 * 864e5));
    const vol = ks => ks.reduce((s, k) => s + ((db.wlog || {})[k] || []).reduce((a, x) => a + n(x.vol), 0), 0);
    const sessions = keys.filter(k => ((db.wlog || {})[k] || []).length).length;
    const v1 = vol(keys), v0 = vol(prevKeys); const t = targets();
    const protDays = t ? keys.filter(k => ((db.flog || {})[k] || []).reduce((s, x) => s + n(x.p), 0) >= t.protein * 0.9).length : 0;
    const ws = weightSeries(); const avg = (from, to) => { const a = ws.filter(b => b.ts >= from && b.ts < to).map(b => n(b.weight)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; };
    const now = Date.now(), wNow = avg(now - 7 * 864e5, now + 1), wPrev = avg(now - 21 * 864e5, now - 14 * 864e5);
    const st = (l, v, d, up) => `<div class="card tight grow" style="gap:8px;min-width:0"><span class="p sm">${l}</span>${num(v, 24)}${d ? `<div class="row" style="gap:4px">${icon(up ? 'up' : 'down', 14, 2.4)}<span style="font-size:12px">${d}</span></div>` : ''}</div>`;
    const names = dayNames(true); const maxV = Math.max(1, ...keys.map(k => vol([k])));
    const bars = keys.map((k, i) => { const h = Math.round(vol([k]) / maxV * 100); return `<div class="col grow" style="align-items:center;gap:8px"><div style="height:110px;width:100%;display:flex;align-items:flex-end"><div style="width:100%;height:${Math.max(h, 3)}%;border-radius:8px 8px 3px 3px;background:${h ? 'var(--acc)' : 'var(--s2)'}"></div></div><span class="p xs">${names[days[i].getDay()]}</span></div>`; }).join('');
    let adj = '';
    if (t && wNow && wPrev && !(n(db.profile.kcalAt) > now - 13 * 864e5)) { /* one change every two weeks */ const kg = n(db.profile.weight) || wNow, nk = autoAdjust(wPrev, wNow, kg, db.profile.goal, t.kcal, t.pace === 'fast' && db.profile.goal === 'lose' ? Math.max(t.floor, t.kcal) : t.floor, t.minor), held = nk > paceKcal(wPrev, wNow, kg, t.noCut ? 'keep' : db.profile.goal, t.kcal);
      adj = nk === t.kcal ? `<div class="card"><div class="row" style="gap:8px">${icon('flame', 20)}<h2 style="font-size:16px">${LF("سعراتك هتفضل {0}", "ستبقى سعراتك {0}", "Your calories stay at {0}", [fmt(t.kcal)])}</h2></div><p class="p">${held ? (t.minor ? L('تحت 18 سنة مش بننزّل السعرات.', 'دون 18 سنة لا نخفض السعرات.', 'We do not lower calories under 18.') : t.pace === 'fast' && t.kcal > t.floor ? L('انت على السرعة السريعة، فمش هننزّل السعرات أكتر من كده.', 'أنت على السرعة السريعة، فلن نخفض السعرات أكثر من ذلك.', 'You are on the fast speed, so we will not lower calories any further.') : L('ده أقل رقم آمن، فمش هننزّل السعرات أكتر. ممكن نزوّد الحركة أو نسأل دكتور تغذية.', 'هذا أدنى رقم آمن، فلن نخفض السعرات أكثر. يمكن زيادة الحركة أو استشارة أخصائي تغذية.', 'This is the lowest safe number, so we will not lower it. More movement can help, or a dietitian’s advice.')) : L('وزنك ماشي بمعدل كويس، فمش محتاجين نغيّر حاجة.', 'وزنك يسير بمعدل جيد، فلا حاجة للتغيير.', 'Your weight is moving at a good pace, so no change needed.')}</p></div>`
        : `<div class="card"><div class="row" style="gap:8px">${icon('flame', 20)}<h2 style="font-size:16px">${LF("نقترح {0} سعر بدل {1}", "نقترح {0} سعرة بدل {1}", "We suggest {0} kcal instead of {1}", [fmt(nk), fmt(t.kcal)])}</h2></div><p class="p">${L('على حسب متوسط وزنك في آخر أسبوعين.', 'بناءً على متوسط وزنك في آخر أسبوعين.', 'Based on your average weight over the last 2 weeks.')}</p>${btn(L('غيّرها', 'غيّرها', 'Apply'), 'kcalSet', 'sm', '', `data-v="${nk}"`)}</div>`; }
    return top + `<div class="col" style="gap:4px"><h1 class="sm">${sessions >= (n(db.profile.days) || 3) ? L('أسبوع قوي', 'أسبوع قوي', 'A strong week') : L('أسبوعك', 'أسبوعك', 'Your week')}</h1><p class="p">${fmtDate(days[0])} – ${fmtDate(days[6])}</p></div>
<div class="row" style="gap:8px;align-items:stretch">${st(L('التمارين', 'التمارين', 'Workouts'), `${sessions}/${n(db.profile.days) || 3}`, '', true)}${st(L('حجم التمرين', 'حجم التمرين', 'Volume'), fmt(v1), v0 ? (v1 >= v0 ? '+' : '') + Math.round((v1 - v0) / v0 * 100) + '%' : '', v1 >= v0)}</div>
<div class="row" style="gap:8px;align-items:stretch">${st(L('الوزن', 'الوزن', 'Weight'), wNow ? fmt(wNow, 1) : '—', wNow && wPrev ? fmt(wNow - wPrev, 1) + ' ' + kgT() : '', wNow > wPrev)}${st(L('أيام البروتين', 'أيام البروتين', 'Protein days'), `${protDays}/7`, '', true)}</div>
<div class="card">${kicker(L('الحجم في كل يوم', 'الحجم لكل يوم', 'Volume per day'), '01')}<div class="row" style="gap:8px">${bars}</div></div>${adj}
<div class="spacer"></div>${btn(L('شارك الملخص', 'شارك الملخص', 'Share summary'), 'weekShare', '', 'share', `data-v="${sessions}|${Math.round(v1)}"`)}`;
  }
});
act('kcalSet', el => { setKcal(el.dataset.v); save(); toast(L('اتغيّرت', 'تم التغيير', 'Updated')); rerender(); });
act('weekShare', el => { const [s, v] = el.dataset.v.split('|'); const t = `HMFit · ${L('أسبوعي', 'أسبوعي', 'My week')}: ${s} ${L('تمارين', 'تمارين', 'workouts')} · ${fmt(v)} kg`; 
  const stats = [[s, L('تمارين', 'تمارين', 'workouts')], ...(Number(v) ? [[fmt(v), L('كجم حجم', 'كجم حجم', 'kg volume')]] : [])]; const st = streak(weekStart());
  cardSheet({ kicker: L('ملخص الأسبوع', 'ملخص الأسبوع', 'Weekly summary'), title: L('أسبوعي', 'أسبوعي', 'My week'), stats, note: st.weeks > 1 ? weeksText(st.weeks) : '' }, t + '\nhttps://hm-fit.com/').catch(e => { report(e); shareText({ text: t, url: 'https://hm-fit.com/' }); }); });
// ---------------- coach (any paid plan) ----------------
let chatUnsub = null;
export function chatReset() { if (chatUnsub) chatUnsub(); chatUnsub = null; V.chat = undefined; if (headUnsub) headUnsub(); headUnsub = null; V.coachUnread = 0; headSeen = -1; }
// 1.1.0: the coach chat lives in More. One small listener on the chat header (1 document) tells the app when the coach
// replied: a badge on More and on the coach row, a short sound and a message, and a phone notification if the app is in the background.
let headUnsub = null, headSeen = -1;
export function coachWatch() {
  if (headUnsub || !S.user || !isPaid() || !window.firebase || !window.firebase.firestore) return;
  try {
    const uid = S.user.uid;
    headUnsub = window.firebase.firestore().collection('chats').doc(uid).onSnapshot(d => {
      const x = d.exists ? d.data() : {}; const u = Number(x.unreadUser) || 0; const was = V.coachUnread || 0; V.coachUnread = location.hash.startsWith('#/coach') ? 0 : u;
      if (location.hash.startsWith('#/coach') && u) window.firebase.firestore().collection('chats').doc(uid).set({ unreadUser: 0 }, { merge: true }).catch(() => { });
      if (headSeen >= 0 && u > was && !location.hash.startsWith('#/coach')) coachPing(String(x.lastText || ''));
      headSeen = u; rerender();
    }, () => { });
  } catch (e) { }
}
function coachPing(text) {
  ping(); toast(L('الكوتش رد عليك', 'ردّ المدرب عليك', 'The coach replied'), 2600);
  if (document.hidden && !feat('replyPush', false)) notifyNow(L('الكوتش رد عليك', 'ردّ المدرب عليك', 'The coach replied'), text.slice(0, 90), 'coach');
} // signed out: the next account never sees this chat
const coachHead = (t, sub, img, open) => `<div class="row"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><img class="coach-av" src="./img/${img}" alt="" width="40" height="40"><div class="col grow" style="gap:0"><h2>${t}</h2><span class="p xs">${sub}</span></div>${open ? '' : tag(L('للمشتركين', 'للمشتركين', 'Members'), 'lock', 'lock')}</div><div class="divider"></div>`;
// the smart coach: AI only, on its own screen. The person who answers is in "coach".
route('smart', {
  full: true, fill: true, render: () => {
    const hdr = coachHead(L('الكوتش الذكي', 'المدرب الذكي', 'Smart coach'), L('ذكاء اصطناعي. بيقترح، وانت اللي بتقرر.', 'ذكاء اصطناعي. يقترح، وأنت من يقرر.', 'It is AI. It suggests, you decide.'), 'art/coach-sm.webp', hasAI());
    if (!hasAI()) return hdr + hero('coach', `<span class="k">${L('الكوتش الذكي', 'المدرب الذكي', 'Smart coach')}</span><h2 style="font-size:18px">${L('اسأل وخد رد على طول', 'اسأل واحصل على رد فوري', 'Ask and get an answer right away')}</h2>`, { h: 170, eager: true }) + lockpanel(L('الكوتش الذكي مش في باقتك', 'المدرب الذكي ليس في باقتك', 'The smart coach is not in your plan'), L('أسئلة عن تمرينك وأكلك، وصورة الطبق تحسب سعراتها، وتحليل صور الجسم.', 'أسئلة عن تمرينك وطعامك، وصورة الطبق تُحسب سعراتها، وتحليل صور الجسم.', 'Questions about training and food, calories from a plate photo, and a body photo check.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    const tiles = [foodAI() && ['camera', L('صوّر أكلك', 'صوّر طعامك', 'Snap your meal'), 'coachFood'], trainAI() && ['body', L('صوّر جسمك', 'صوّر جسمك', 'Snap your body'), 'coachBody']].filter(Boolean).map(([ic, t, a]) => btn(t, a, 'ghost sm', ic, 'style="flex:1;width:auto"')).join('');
    if (!AI.coachEndpoint) return hdr + `<div class="card"><div class="row">${tag(L('قريبًا', 'قريبًا', 'Coming soon'), '', 'timer')}</div><p class="p">${L('الكوتش الذكي بيتجهز، وهيشتغل عندك أول ما يجهز', 'المدرب الذكي قيد التجهيز، وسيعمل لديك فور جاهزيته', 'The smart coach is being set up and will turn on for you when ready')}</p>${btn(L('كلّم الكوتش', 'تحدّث مع المدرب', 'Talk to the coach'), 'go', 'ghost sm', 'send', 'data-v="contact"')}</div>`;
    if (!S.user) return hdr + `<div class="card"><p class="p">${L('سجّل دخول عشان تكلّم الكوتش.', 'سجّل الدخول لتتحدث مع المدرب.', 'Sign in to message the coach.')}</p>${btn(L('سجّل دخول', 'تسجيل الدخول', 'Sign in'), 'go', '', '', 'data-v="signin"')}</div>`;
    return hdr + `<div class="row" style="gap:8px">${tiles}</div>` + coachView();
  }, mount: () => { if (AI.coachEndpoint && hasAI() && S.user) coachMount(); }
});
route('coach', {
  full: true, fill: true, render: () => {
    const hdr = coachHead(L('الكوتش', 'المدرب', 'Coach'), L('رسالتك بتوصل للكوتش ويرد عليك هنا', 'تصل رسالتك للمدرب ويرد عليك هنا', 'Your message reaches the coach, who replies here'), 'coach-avatar.webp', isPaid());
    if (!isPaid()) return hdr + hero('coach', `<span class="k">${L('كلّم الكوتش', 'تحدّث مع المدرب', 'Talk to the coach')}</span><h2 style="font-size:18px">${L('اسأل، والكوتش يرد عليك بنفسه', 'اسأل، ويرد عليك المدرب بنفسه', 'Ask, and the coach answers in person')}</h2>`, { h: 170, eager: true }) + lockpanel(L('المحادثة للمشتركين', 'المحادثة للمشتركين', 'The chat is for members'), L('لو عندك اقتراح أو مشكلة، ابعتها من «كلّم الكوتش» من غير اشتراك.', 'إن كان لديك اقتراح أو مشكلة فأرسلها من «تحدّث مع المدرب» دون اشتراك.', 'A suggestion or a problem can be sent from “Talk to the coach” without a plan.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    if (!feat('coachChat', true)) return hdr + `<div class="card"><p class="p">${L('الكوتش مش متاح دلوقتي، جرّب بعد شوية.', 'المدرب غير متاح الآن، حاول لاحقًا.', 'The coach is not available right now. Try again later.')}</p></div>`;
    if (!S.user) return hdr + `<div class="card"><p class="p">${L('سجّل دخول عشان تكلّم الكوتش.', 'سجّل الدخول لتتحدث مع المدرب.', 'Sign in to message the coach.')}</p>${btn(L('سجّل دخول', 'تسجيل الدخول', 'Sign in'), 'go', '', '', 'data-v="signin"')}</div>`;
    const msgs = V.chat || [];
    const waiting = V.chat === undefined;
    return hdr + `<div class="col" id="chatBox" style="gap:12px">${waiting ? `<div class="skel" style="height:44px;width:70%;border-radius:18px"></div><div class="skel" style="height:44px;width:55%;border-radius:18px;align-self:flex-end"></div><div class="skel" style="height:64px;width:75%;border-radius:18px"></div>` : msgs.length ? msgs.map((m, i) => `<div class="bubble ${m.from === 'user' ? 'me' : 'bot'}${i === msgs.length - 1 && (m.fresh || V.chatFresh === msgs.length) ? ' fly' : ''}">${m.img && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(m.img) ? `<img class="cimg" src="${m.img}" alt="" data-a="chatImg" data-v="${i}">` : ''}${m.img && m.text === '📷' ? '' : esc(m.text)}</div>`).join('') + (V.typing ? '<div class="bubble bot typing" aria-label="…"><i></i><i></i><i></i></div>' : '') : `${hero('coach', `<span class="k">${L('الكوتش', 'المدرب', 'Coach')}</span><h2 style="font-size:18px">${L('أنا معاك', 'أنا معك', "I've got you")}</h2><p class="p sm">${L('للاستفسار بس، مش متابعة تمرين.', 'للاستفسار فقط، وليست متابعة تدريب.', 'For questions only; it is not personal coaching.')}</p>`, { h: 160, eager: true })}<div class="bubble bot">${L('أهلًا! اكتب استفسارك وهرد عليك هنا.', 'أهلًا! اكتب استفسارك وسأرد عليك هنا.', 'Hi! Write your question and I will answer here.')}</div>`}</div>
<div class="row wrap" style="gap:8px">${[L('عندي استفسار عن باقتي', 'لديّ استفسار عن باقتي', 'I have a question about my plan'), L('حاجة في التطبيق مش واضحة', 'شيء في التطبيق غير واضح', 'Something in the app is not clear')].map(q => `<button class="chip" data-a="chatQuick" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
<div class="spacer"></div><p class="p xs center">${L('صور التقدم مش بتتبعت للكوتش غير لو انت بعتها.', 'لا تُرسل صور التقدم للمدرب إلا إذا أرسلتها أنت.', 'Progress photos only reach the coach if you send them.')}</p>
<div class="row" style="gap:8px;background:var(--s1);border:1px solid var(--line);border-radius:var(--r-btn);padding:8px"><input id="chatIn" maxlength="1000" placeholder="${L('اكتب للكوتش…', 'اكتب للمدرب…', 'Message the coach…')}" style="flex:1;background:none;border:none;color:var(--text);padding:0 12px;height:40px;outline:none"><button class="ibtn" data-a="chatSend" aria-label="${L('ابعت', 'إرسال', 'Send')}" style="background:var(--acc);color:var(--accInk)">${icon('send', 18)}</button></div>`;
  }, mount: () => { if (isPaid() && S.user && !chatUnsub) chatListen(); const b = document.getElementById('chatBox'); if (b) b.lastElementChild && b.lastElementChild.scrollIntoView({ block: 'end' }); }
});
function chatListen() {
  try { chatUnsub = window.firebase.firestore().collection('chats').doc(S.user.uid).collection('messages').orderBy('at').limitToLast(100)
    .onSnapshot(s => { const had = (V.chat || []).length; V.chat = s.docs.map(d => d.data()); if (had && V.chat.length > had) V.chatFresh = V.chat.length; if (location.hash.startsWith('#/coach')) rerender(); }, () => { V.chat = V.chat || []; if (location.hash.startsWith('#/coach')) rerender(); }); } catch (e) { V.chat = V.chat || []; }
}
async function sendChat(text) {
  text = String(text || '').trim().slice(0, 1000); if (!text) return;
  const fs = window.firebase.firestore(), uid = S.user.uid, now = Date.now(), c = fs.collection('chats').doc(uid);
  await c.set({ name: db.profile.dname || S.user.displayName || '', email: S.user.email || '', lastAt: now, lastText: text.slice(0, 120), unreadAdmin: window.firebase.firestore.FieldValue.increment(1), unreadUser: 0 }, { merge: true });
  await c.collection('messages').add({ from: 'user', text, at: now });
}
// 1.1.0 add-on: a photo from the camera screen goes straight into the coach chat (small JPEG inside the message)
export async function sendChatImage(img, text = '') {
  const fs = window.firebase.firestore(), uid = S.user.uid, now = Date.now(), c = fs.collection('chats').doc(uid), t = String(text || '').trim().slice(0, 300) || '📷';
  await c.set({ name: db.profile.dname || S.user.displayName || '', email: S.user.email || '', lastAt: now, lastText: t === '📷' ? '📷 صورة' : t.slice(0, 120), unreadAdmin: window.firebase.firestore.FieldValue.increment(1), unreadUser: 0 }, { merge: true });
  await c.collection('messages').add({ from: 'user', text: t, at: now, img });
}
act('chatImg', el => { const m = (V.chat || [])[Number(el.dataset.v)]; if (m && m.img) sheet(`<img src="${m.img}" alt="" style="width:100%;border-radius:16px;display:block">`); });
act('chatSend', () => { const i = document.getElementById('chatIn'); const v = i.value; i.value = ''; sendChat(v).catch(() => { const j = document.getElementById('chatIn'); if (j && !j.value) j.value = v; toast(L('ما اتبعتتش', 'لم تُرسل', 'Not sent')); }); });
act('chatQuick', el => sendChat(el.dataset.v).catch(() => toast(L('ما اتبعتتش', 'لم تُرسل', 'Not sent'))));
