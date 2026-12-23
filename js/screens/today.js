import { route } from '../core.js';
import { db, S, dateKey } from '../store.js';
import { L, LF, fmtDate, isEN, isArabic, weekStart, dayNames } from '../i18n.js';
import { icon, esc, btn, num, ring, tag, bar, fmt, kicker, ibtn } from '../ui.js';
import { streak, targets, eatenToday, burnedToday, nextDay, weightSeries, deloadDue, deloadOn, startDeload, snoozeDeload } from '../calc.js';
import { act, go, rerender, V } from '../core.js';
import { save } from '../store.js';
import { emptyState } from '../fx.js';
import { toast } from '../ui.js';
import { hasFull, isPaid } from '../ent.js';
import { AI } from '../config.js';
import { hero } from '../ui.js';
import { exFind, exName } from '../data.js';
import { annc } from '../remote.js';
import { lang } from '../i18n.js';
export const weeksText = w => w === 1 ? L('أول أسبوع ليك', 'أسبوعك الأول', 'Your first week') : w === 2 ? L('أسبوعين ورا بعض', 'أسبوعان متتاليان', '2 weeks in a row') : w < 11 ? LF('{0} أسابيع ورا بعض', '{0} أسابيع متتالية', '{0} weeks in a row', [w]) : LF('{0} أسبوع ورا بعض', '{0} أسبوعًا متتاليًا', '{0} weeks in a row', [w]);
function streakCard() {
  const s = streak(weekStart()); if (!s.any) return ''; const nm = dayNames(true), first = weekStart(), today = (new Date().getDay() - first + 7) % 7;
  const left = s.need - s.done; const sub = left > 0 ? (s.weeks ? L('كمّل الأسبوع ده عشان السلسلة ما تقفش.', 'أكمل هذا الأسبوع لتستمر السلسلة.', 'Finish this week to keep it going.') : L('ابدأ سلسلتك الأسبوع ده.', 'ابدأ سلسلتك هذا الأسبوع.', 'Start your streak this week.')) : L('الأسبوع ده اتحسب. كمّل كده.', 'احتُسب هذا الأسبوع. واصل.', 'This week counts. Keep going.');
  return `<div class="card"><div class="row" style="gap:12px"><span class="wkring">${ring(s.done, s.goal, 56, `<span style="color:${s.weeks ? 'var(--acc)' : 'var(--muted)'}">${icon('flame', 20, 2)}</span>`)}</span><div class="col grow" style="gap:2px"><h2 style="font-size:16px">${s.weeks ? weeksText(s.weeks) : L('سلسلة الأسابيع', 'سلسلة الأسابيع', 'Weekly streak')}</h2><span class="p sm">${sub}</span></div><span class="num ltr" style="font-size:18px">${s.done}/${s.goal}</span></div>
<div class="weekdots">${s.days.map((on, i) => `<span class="${on ? 'on' : ''}${i === today ? ' now' : ''}"><i>${on ? icon('check', 13, 2.8) : ''}</i>${nm[(first + i) % 7]}</span>`).join('')}</div></div>`;
}
// deload week: after 6+ training weeks in a row, one lighter week (weights ~60%, fewer sets)
function deloadCard() {
  if (deloadOn()) return `<div class="card tight"><div class="row" style="gap:12px">${icon('down', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('أسبوع التخفيف شغال', 'أسبوع التخفيف مفعّل', 'Deload week is on')}</span><span class="p sm">${L('أوزان حوالي 60% ومجموعات أقل. جسمك بيرتاح عشان يرجع أقوى.', 'أوزان نحو 60% ومجموعات أقل. يرتاح جسمك ليعود أقوى.', 'About 60% weights and fewer sets, so you come back stronger.')}</span></div><button class="btn ghost xs" data-a="deloadEnd">${L('خلّصته', 'أنهيته', 'End')}</button></div></div>`;
  if (!deloadDue()) return '';
  return `<div class="card" style="border:1.5px solid var(--acc)"><div class="row top" style="gap:12px">${icon('refresh', 20)}<div class="col grow" style="gap:2px"><h2 style="font-size:16px">${L('وقت أسبوع تخفيف', 'حان وقت أسبوع التخفيف', 'Time for a deload week')}</h2><span class="p sm">${L('اتمرنت 6 أسابيع أو أكتر ورا بعض. أسبوع أوزان أخف بيريّح المفاصل والأعصاب وبيخليك تكسر أرقامك بعده.', 'تمرنت 6 أسابيع متتالية أو أكثر. أسبوع بأوزان أخف يريح المفاصل والأعصاب ويساعدك على كسر أرقامك بعده.', 'You trained 6+ weeks in a row. A lighter week rests joints and nerves and helps you beat your numbers after.')}</span></div></div>
<div class="row" style="gap:8px">${btn(L('ابدأ أسبوع تخفيف', 'ابدأ أسبوع التخفيف', 'Start deload week'), 'deloadStart', 'sm', '', 'style="flex:2;width:auto"')}${btn(L('بعدين', 'لاحقًا', 'Later'), 'deloadLater', 'ghost sm', '', 'style="flex:1;width:auto"')}</div></div>`;
}
act('deloadStart', () => { startDeload(); save(); rerender(); toast(L('أسبوع التخفيف بدأ', 'بدأ أسبوع التخفيف', 'Deload week started')); });
act('deloadLater', () => { snoozeDeload(); save(); rerender(); });
act('deloadEnd', () => { db.deload = Object.assign({}, db.deload, { until: 0 }); save(); rerender(); });
// Ramadan: on -> best training time; near Ramadan (about Feb 8 2027) -> suggestion to turn it on
const RAMADAN = [[Date.UTC(2027, 0, 28), Date.UTC(2027, 2, 10)], [Date.UTC(2028, 0, 18), Date.UTC(2028, 1, 27)]];
function ramadanCard() {
  const p = db.profile;
  if (p.ramadan) { const ift = p.iftar || '18:00'; return `<div class="card tight"><div class="row top" style="gap:12px">${icon('moon', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('أحسن وقت للتمرين في رمضان', 'أفضل وقت للتمرين في رمضان', 'Best time to train in Ramadan')}</span><span class="p sm">${LF('بعد الفطار بساعتين ({0}) لو تمرينك تقيل، أو قبل الفطار بساعة تمرين خفيف. اشرب مية كويس من الفطار للسحور.', 'بعد الإفطار بساعتين ({0}) للتمرين الثقيل، أو قبل الإفطار بساعة لتمرين خفيف. اشرب الماء جيدًا بين الإفطار والسحور.', 'Two hours after iftar ({0}) for hard sessions, or a light one an hour before iftar. Drink well between iftar and suhoor.', [addMin(ift, 120)])}</span></div>${ibtn('gear', L('ميعاد الفطار', 'موعد الإفطار', 'Iftar time'), 'go', 'data-v="more"', 'sm')}</div></div>`; }
  const t = Date.now(); if (!RAMADAN.some(([a, b]) => t >= a && t <= b) || p.ramHide) return '';
  return `<div class="card tight"><div class="row" style="gap:12px">${icon('moon', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('رمضان قرّب', 'اقترب رمضان', 'Ramadan is near')}</span><span class="p sm">${L('شغّل وضع رمضان: الوجبات فطار وسحور، وتذكير التمرين بعد الفطار.', 'فعّل وضع رمضان: وجبات إفطار وسحور، وتذكير التمرين بعد الإفطار.', 'Turn on Ramadan mode: iftar and suhoor meals, workout reminder after iftar.')}</span></div><button class="btn xs" data-a="ramOpen">${L('شغّله', 'فعّله', 'Turn on')}</button><button class="ibtn sm clear" data-a="ramHide" aria-label="${L('اقفل', 'إغلاق', 'Close')}">${icon('x', 16)}</button></div></div>`;
}
export const addMin = (hm, m) => { const [h, mi] = String(hm).split(':').map(Number); const t = ((h || 0) * 60 + (mi || 0) + m + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
act('ramHide', () => { db.profile.ramHide = true; save(); rerender(); });
act('ramOpen', () => { if (!hasFull()) return go('plans'); go('more'); setTimeout(() => { const b = document.querySelector('[data-a="ramTog"]'); if (b) b.scrollIntoView({ block: 'center' }); }, 300); });
// ---------- smart coach (AI) showcase: food photo = full plan, body check = both paid plans ----------
// The AI runs later on Firebase Cloud Functions (config.js AI endpoints). Until then subscribers get a short "coming soon".
export function coachCard() {
  const soon = !AI.photoEndpoint && !AI.bodyEndpoint; const paid = isPaid(), full = hasFull();
  const tile = (ic, t, s, need, a) => `<button type="button" class="card tight grow" data-a="${a}" style="cursor:pointer;color:var(--text);text-align:start;gap:6px;background:var(--s2)"><span style="color:var(--acc)">${icon(ic, 22)}</span><span style="font-size:14px;font-weight:700">${t}</span><span class="p xs" style="line-height:1.5">${s}</span>${need ? tag(need, 'lock', 'lock') : ''}</button>`;
  const foodNeed = full ? '' : L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan');
  const bodyNeed = paid ? '' : L('أي باقة', 'أي باقة', 'Any plan');
  const ex = (k, h, body) => `<div class="col" style="gap:4px;padding:12px;border-radius:var(--r-sm);border:1px dashed var(--line)"><span class="p xs" style="color:var(--acc);font-weight:700">${k}</span><span style="font-size:13px;font-weight:600">${h}</span>${body}</div>`;
  const macro = (t, v, c) => `<span class="col" style="gap:2px;align-items:center;flex:1"><span class="num ltr" style="font-size:16px;color:${c}">${v}</span><span class="p xs">${t}</span></span>`;
  const sampleFood = ex(L('مثال على نتيجة صورة أكل', 'مثال على نتيجة صورة طعام', 'Example food photo result'), L('صدر فراخ مشوي 150 جم، كوباية رز، وطبق سلطة', 'صدر دجاج مشوي 150 جم، كوب أرز، وطبق سلطة', 'Grilled chicken breast 150 g, a cup of rice, a side salad'),
    `<div class="row" style="gap:4px">${macro(L('سعر', 'سعرة', 'kcal'), '≈520', 'var(--text)')}${macro(L('بروتين', 'بروتين', 'Protein'), '52 ' + L('جم', 'جم', 'g'), 'var(--p)')}${macro(L('كارب', 'كربوهيدرات', 'Carbs'), '50 ' + L('جم', 'جم', 'g'), 'var(--c)')}${macro(L('دهون', 'دهون', 'Fat'), '10 ' + L('جم', 'جم', 'g'), 'var(--f)')}</div>`);
  const sampleBody = ex(L('مثال على تحليل الجسم', 'مثال على تحليل الجسم', 'Example body check'), L('الكتف الجانبي والضهر العريض محتاجين شغل أكتر', 'الكتف الجانبي وعرض الظهر يحتاجان عملًا أكثر', 'Side delts and lats need more work'),
    `<span class="p xs" style="line-height:1.6">${L('زوّد رفرفة جانبي وسحب عالي مرتين في الأسبوع، وكمّل باقي روتينك زي ما هو.', 'زد الرفرفة الجانبية والسحب العالي مرتين أسبوعيًا، وأكمل باقي روتينك كما هو.', 'Add lateral raises and lat pulldowns twice a week and keep the rest of your routine.')}</span>`);
  const cta = !paid ? btn(L('اشترك وافتح الكوتش الذكي', 'اشترك وافتح المدرب الذكي', 'Subscribe to unlock the smart coach'), 'go', '', 'spark', 'data-v="plans"')
    : soon ? btn(L('الكوتش الذكي قريب', 'المدرب الذكي قريبًا', 'Smart coach coming soon'), 'coachSoon', 'ghost', 'spark') : '';
  return `<div class="card coachai" style="gap:12px;border:1.5px solid var(--acc)">${hero('coach', `<span class="k">${L('كوتشك الذكي', 'مدربك الذكي', 'Your smart coach')}</span><h2 style="font-size:19px;line-height:1.35">${L('صوّر أكلك أو جسمك، والكوتش يقولك تعمل إيه', 'صوّر طعامك أو جسمك، ويخبرك المدرب بما تفعله', 'Snap your meal or your body, and the coach tells you what to do')}</h2>${soon ? tag(L('قريبًا', 'قريبًا', 'Coming soon'), '', 'timer') : ''}`, { h: 170, eager: true })}
<div class="row" style="gap:8px;align-items:stretch">${tile('camera', L('صوّر أكلك', 'صوّر طعامك', 'Snap your meal'), L('يحسبلك السعرات والبروتين والكارب والدهون', 'يحسب السعرات والبروتين والكربوهيدرات والدهون', 'Counts calories, protein, carbs and fat'), foodNeed, 'coachFood')}${tile('body', L('صوّر جسمك', 'صوّر جسمك', 'Snap your body'), L('يقولك تركّز على أنهي عضلة وتعدّل إيه في تمرينك', 'يخبرك بالعضلة التي تركّز عليها وما تعدّله في تمرينك', 'Tells you which muscles to focus on and what to change'), bodyNeed, 'coachBody')}</div>
${paid ? '' : sampleFood + sampleBody}${cta}</div>`;
}
const coachSoonToast = () => toast(L('الكوتش الذكي بيتجهز، وهيشتغل عندك أول ما يجهز', 'المدرب الذكي قيد التجهيز، وسيعمل لديك فور جاهزيته', 'The smart coach is being set up and will turn on for you when ready'), 3200);
act('coachSoon', coachSoonToast);
act('coachFood', () => { if (!hasFull()) return go('plans'); if (!AI.photoEndpoint) return coachSoonToast(); V.logMode = 1; go('logfood'); });
act('coachBody', () => { if (!isPaid()) return go('plans'); coachSoonToast(); });
// free users: the daily number stays visible but locked (food is in the full plan)
function lockedNumber() {
  return `<button type="button" class="card tight" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><span style="opacity:.45">${ring(0.72, 1, 64, `<span style="color:var(--muted)">${icon('lock', 18)}</span>`, 'var(--muted)')}</span><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${L('رقمك اليومي: سعرات وبروتين', 'رقمك اليومي: سعرات وبروتين', 'Your daily calories and protein')}</span><span class="p sm">${L('محسوب على وزنك وطولك وهدفك، ومعاه نظام أكل كامل.', 'محسوب على وزنك وطولك وهدفك، ومعه نظام طعام كامل.', 'Worked out from your weight, height and goal, with a full meal plan.')}</span></span>${tag(L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), 'lock', 'lock')}</div></button>`;
}
function greet() {
  const h = new Date().getHours(); const name = (db.profile.dname || (S.user && S.user.displayName) || '').split(' ')[0];
  const base = h < 12 ? L('صباح الخير', 'صباح الخير', 'Good morning') : h < 18 ? L('أهلًا', 'مرحبًا', 'Hello') : L('مساء الخير', 'مساء الخير', 'Good evening');
  return base + (name ? (isArabic() ? ' يا ' : ', ') + esc(name) : '');
}
route('today', {
  tab: 0, render: () => {
    const t = targets(); const e = eatenToday(); const burned = burnedToday();
    const macro = (nm, v, m, c) => `<div class="col grow" style="gap:8px"><div class="row between p sm"><span>${nm}</span><span class="num ltr" style="color:var(--text);font-size:12px">${fmt(v)}/${fmt(m)}</span></div>${bar(v, m, c, 6)}</div>`;
    let ringCard = '';
    if (!hasFull()) ringCard = lockedNumber();
    else if (t) {
      const left = Math.max(0, t.kcal - e.k); // the goal already counts the training days (targets), so the burned calories are not added again
      const inner = `${num(fmt(left), 34)}<span class="p sm">${L('فاضلك', 'المتبقي', 'left')}</span>`;
      ringCard = `<div class="card" style="gap:16px"><div class="row" style="gap:16px">${ring(e.k, t.kcal, 128, inner)}<div class="col grow" style="gap:12px">
<div class="col" style="gap:2px"><span class="p sm">${L('أكلت', 'أكلت', 'Eaten')}</span>${num(fmt(e.k), 22)}</div>
<div class="col" style="gap:2px"><span class="p sm">${L('هدفك', 'هدفك', 'Goal')}</span>${num(fmt(t.kcal), 22)}</div>
<div class="col" style="gap:2px"><span class="p sm">${L('حرقت في التمرين', 'حرقت في التمرين', 'Burned')}</span>${num(fmt(burned), 22, 'var(--acc2)')}${burned ? `<span class="p xs">${L('محسوبة أصلًا في هدفك', 'محسوبة ضمن هدفك', 'Already counted in your goal')}</span>` : ''}</div></div></div>
<div class="row" style="gap:12px">${macro(L('بروتين', 'بروتين', 'Protein'), e.p, t.protein, 'var(--p)')}${macro(L('كارب', 'كربوهيدرات', 'Carbs'), e.c, t.carbs, 'var(--c)')}${macro(L('دهون', 'دهون', 'Fat'), e.f, t.fat, 'var(--f)')}</div>
${btn(L('سجّل أكل', 'سجّل طعامًا', 'Log food'), 'go', 'soft sm', 'plus', 'data-v="logfood"')}</div>`;
    } else ringCard = `<div class="card"><h2>${L('احسب رقمك اليومي', 'احسب رقمك اليومي', 'Get your daily number')}</h2><p class="p">${L('اكتب وزنك وطولك ونحسبلك السعرات والبروتين.', 'أدخل وزنك وطولك لنحسب السعرات والبروتين.', 'Add your weight and height to get calories and protein.')}</p>${btn(L('اكتب أرقامك', 'أدخل أرقامك', 'Add your numbers'), 'go', '', '', 'data-v="settings/profile"')}</div>`;
    const d = nextDay();
    let wk;
    if (d) {
      const exs = d.exercises.map(x => exName(exFind(x.id || x.name)) || x.name);
      const done = db.program.lastDate === dateKey() && db.program.lastDid === d.id;
      const mins = Math.round(d.exercises.reduce((s, x) => s + x.sets.length, 0) * 2.6 + 6);
      wk = `<div class="card" style="gap:16px"><div class="row top"><div class="col grow" style="gap:4px">${kicker(L('تمرين النهارده', 'تمرين اليوم', "Today's workout"), '01')}<h2 class="num" style="font-size:22px"><bdi>${esc(d.name)}</bdi></h2></div>${tag(LF("{0} تمارين · {1} د", "{0} تمارين · {1} د", "{0} exercises · {1} min", [exs.length, mins]), '')}</div>
<div class="row wrap" style="gap:8px">${exs.slice(0, 4).map(x => `<span class="tag">${esc(x)}</span>`).join('')}${exs.length > 4 ? `<span class="p sm" style="padding:4px">+${exs.length - 4}</span>` : ''}</div>
${done ? `<div class="row">${tag(L('خلّصته النهارده', 'أنهيته اليوم', 'Done today'), 'acc', 'check')}</div>` : btn(db.live ? L('كمّل التمرين', 'تابع التمرين', 'Resume workout') : L('ابدأ التمرين', 'ابدأ التمرين', 'Start workout'), 'startDay', '', 'play', `data-v="${d.id}"`)}</div>`;
    } else wk = `<div class="card">${kicker(L('تمرين النهارده', 'تمرين اليوم', "Today's workout"), '01')}${emptyState('onboarding', L('لسه ما عملتش روتين', 'لم تنشئ روتينًا بعد', 'No routine yet'), (isPaid() ? L('ابني روتينك بنفسك أو اختار برنامج جاهز من تمرين.', 'ابنِ روتينك بنفسك أو اختر برنامجًا جاهزًا من التمرين.', 'Build your own routine or pick a ready program in Train.') : L('ابني روتينك ببلاش: اختار أيامك والتقسيمة، وضيف تمارين كل عضلة.', 'ابنِ روتينك مجانًا: اختر أيامك والتقسيم، وأضف تمارين كل عضلة.', 'Build your routine for free: pick your days and split, then add exercises for each muscle.')), btn(L('ابني روتينك', 'ابنِ روتينك', 'Build your routine'), 'newRoutine', '', 'plus'))}</div>`;
    const ws = weightSeries(); const lastW = ws.length ? ws[ws.length - 1].ts || 0 : 0; const days = lastW ? Math.floor((Date.now() - lastW) / 86400000) : 99;
    const alert = days >= 7 ? [L('وقت الوزن', 'حان وقت الوزن', 'Time to weigh in'), L('اتوزن الصبح قبل الفطار عشان الرقم يبقى مظبوط.', 'تَوزّن صباحًا قبل الفطور ليكون الرقم دقيقًا.', 'Before breakfast, for an accurate trend.'), 'go', 'body']
      : days === 6 ? [L('بكرة يوم الوزن', 'غدًا يوم الوزن', 'Weigh-in tomorrow'), L('اتوزن الصبح قبل الفطار عشان الرقم يبقى مظبوط.', 'تَوزّن صباحًا قبل الفطور ليكون الرقم دقيقًا.', 'Before breakfast, for an accurate trend.'), '', '']
        : null;
    const al = alert ? `<div class="card tight"><div class="row" style="gap:12px"><span style="width:40px;height:40px;border-radius:var(--r-sm);background:var(--s2);display:flex;align-items:center;justify-content:center;color:var(--acc)">${icon('scale', 20)}</span><div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:600">${alert[0]}</span><span class="p sm">${alert[1]}</span></div>${alert[2] ? `<button class="ibtn sm" data-a="go" data-v="${alert[3]}" aria-label="${alert[0]}">${icon('fwd', 16)}</button>` : ''}</div></div>` : '';
    const an = annc(); const anText = an && an.active && (!an.until || an.until > Date.now()) && an.text ? (an.text[lang()] || an.text.en || '') : '';
    const anCard = anText ? `<div class="card tight" style="border:1.5px solid var(--acc)"><div class="row top" style="gap:12px">${icon('bell', 18)}<span class="grow" style="font-size:14px;white-space:pre-wrap">${esc(anText)}</span></div></div>` : '';
    return `<div class="row"><div class="col grow" style="gap:2px"><span class="p">${fmtDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1 class="sm">${greet()}</h1></div>${S.user ? '' : ibtn('user', L('سجّل دخول', 'تسجيل الدخول', 'Sign in'), 'go', 'data-v="signin"')}</div>${anCard}${coachCard()}${ringCard}${wk}${streakCard()}${deloadCard()}${ramadanCard()}${al}`;
  }
});
