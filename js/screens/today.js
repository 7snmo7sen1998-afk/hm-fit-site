import { route } from '../core.js';
import { unread } from '../push.js';
import { cardioCard } from '../cardio.js';
import { stepsCard } from '../steps.js';
import { openSnap, anyData, sharesThisWeek } from '../photo.js';
import { ANY } from '../stickers.js';
import { db, S, dateKey } from '../store.js';
import { L, LF, fmtDate, isEN, isArabic, weekStart, dayNames } from '../i18n.js';
import { icon, esc, btn, num, ring, tag, bar, fmt, kicker, ibtn, heart } from '../ui.js';
import { streak, targets, eatenToday, burnedToday, nextDay, doneToday, weightSeries, deloadDue, deloadOn, startDeload, snoozeDeload, targetChange, seenTarget } from '../calc.js';
import { act, go, rerender, V } from '../core.js';
import { save } from '../store.js';
import { emptyState } from '../fx.js';
import { cu } from '../motion.js';
import { iftarToday, cityName } from '../ramadan.js';
import { toast } from '../ui.js';
import { hasFood, hasWorkout, isPaid, hasAI, trainAI, foodAI } from '../ent.js';
import { AI } from '../config.js';
import { hero } from '../ui.js';
import { exFind, exName } from '../data.js';
import { annc } from '../remote.js';
import { lang } from '../i18n.js';
export const weeksText = w => w === 1 ? L('أول أسبوع ليك', 'أسبوعك الأول', 'Your first week') : w === 2 ? L('أسبوعين ورا بعض', 'أسبوعان متتاليان', '2 weeks in a row') : w < 11 ? LF('{0} أسابيع ورا بعض', '{0} أسابيع متتالية', '{0} weeks in a row', [w]) : LF('{0} أسبوع ورا بعض', '{0} أسبوعًا متتاليًا', '{0} weeks in a row', [w]);
// red flame (1.1.0): bigger, flickers while the streak is alive, jumps once when this week's days are done
export const flameSVG = (sz = 30, cls = '') => `<svg class="fl ${cls}" width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="flg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FF2D2D"/><stop offset=".6" stop-color="#FF5A1F"/><stop offset="1" stop-color="#FFB020"/></linearGradient></defs><path fill="url(#flg)" d="M12 2c1.2 4.3 6.5 6.4 6.5 12a6.5 6.5 0 0 1-13 0c0-3.3 2.1-4.6 2.3-7.7 2 1.1 3.1 3.1 3.1 5.3C12 9.4 12.3 5.6 12 2z"/><path fill="#FFE08A" d="M12 12.5c.6 1.8 2.6 2.6 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.3.8-1.9 1-3.1.8.5 1.2 1.2 1.2 2 .4-1 .6-2.3.4-3.5z" opacity=".9"/></svg>`;
function streakCard() {
  const s = streak(weekStart()); if (!s.any) return ''; const nm = dayNames(true), first = weekStart(), today = (new Date().getDay() - first + 7) % 7;
  const left = s.need - s.done;
  const sub = left > 0 ? (s.weeks ? LF('فاضلك {0} من {1} أيام تمرين الأسبوع ده عشان السلسلة تكمل.', 'تبقّى {0} من {1} أيام تدريب هذا الأسبوع لتستمر السلسلة.', '{0} of your {1} training days left this week to keep it going.', [left, s.need]) : LF('اتمرن {0} أيام الأسبوع ده وتبدأ سلسلتك. أيام الراحة ما بتكسرهاش.', 'تدرّب {0} أيام هذا الأسبوع لتبدأ سلسلتك. أيام الراحة لا تكسرها.', 'Train {0} days this week to start your streak. Rest days never break it.', [s.need])) : L('أيامك الأسبوع ده كملت. السلسلة شغالة.', 'اكتملت أيامك هذا الأسبوع. السلسلة مستمرة.', 'This week’s days are done. Your streak is on.');
  const burst = s.complete && db.flameWeek !== s.week; if (burst) { db.flameWeek = s.week; save(); } // plays once per completed week
  const live = s.weeks > 0 || s.done > 0;
  return `<div class="card streak"><div class="row top" style="gap:12px"><span class="wkring up">${ring(s.done, s.need, 76, `<span class="flw ${live ? 'live' : 'off'} ${burst ? 'burst' : ''}">${flameSVG(34)}</span>`, '#FF4A2A')}</span><div class="col grow" style="gap:2px;padding-top:6px"><h2 style="font-size:16px">${s.weeks ? weeksText(s.weeks) : L('سلسلة الأسابيع', 'سلسلة الأسابيع', 'Weekly streak')}</h2><span class="p sm">${sub}</span></div><span class="num ltr" style="font-size:18px;padding-top:6px">${s.done}/${s.need}</span></div>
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
// 1.1.0 add-on: "HMFit Cam" — snap a gym photo any time with a sticker (day name, date, streak) and share it.
// The little phone on the left plays 3 real stickers one after the other, so people see what they'll get.
// two home cards can be hidden with the small x, and come back from More > Home cards
export const homeOff = k => !!((db.profile.homeOff || {})[k]);
const hideable = (k, html) => homeOff(k) || !html ? '' : `<div class="hidew">${html}<button type="button" class="ibtn sm clear hidex" data-a="homeHide" data-v="${k}" aria-label="${L('اخفي الكارت', 'إخفاء البطاقة', 'Hide this card')}">${icon('x', 14)}</button></div>`;
act('homeHide', el => { db.profile.homeOff = Object.assign({}, db.profile.homeOff, { [el.dataset.v]: 1 }); save(); rerender(); toast(L('اتخفى. ترجّعه من المزيد، شكل الرئيسية.', 'تم إخفاؤها. أعدها من المزيد، شكل الرئيسية.', 'Hidden. Bring it back from More, Home cards.'), 3500); });
function snapCard() {
  const g = db.profile.gender === 'f', a = anyData(), ids = g ? ['b_day', 'b_glow', 'b_logo'] : ['a_go', 'a_day', 'a_logo'];
  const layers = ids.map((id, i) => { const st = ANY.find(x => x.id === id); return `<div class="sv sv${i + 1}">${st ? st.html(a) : ''}</div>`; }).join('');
  const bg = g ? '<div class="ph sbg"></div>' : '<img class="ph" src="./img/art/biceps-sm.webp" alt="">';
  const n = sharesThisWeek();
  const foot = n ? LF('🔥 شاركت {0} صور الأسبوع ده', '🔥 شاركت {0} صور هذا الأسبوع', '🔥 {0} photos shared this week', [n]) : L('أول صورة ليك الأسبوع ده؟', 'ما رأيك بأول صورة هذا الأسبوع؟', 'Your first photo this week?');
  return `<div class="card snapc"><div class="snapv" aria-hidden="true"><div class="snapph"><div class="pst">${bg}${layers}</div></div></div><div class="col grow" style="gap:6px;min-width:0"><span class="kicker"><b>${icon('camera', 13)}</b><span>HMFit Cam</span></span><h2>${L('صوّر تمرينك وشاركه', 'صوّر تمرينك وشاركه', 'Snap your workout, share it')}</h2><p class="p sm">${L('ستيكرات HMFit على صورتك في ثانية، لانستجرام وواتساب وتيك توك.', 'ملصقات HMFit على صورتك في ثانية، لإنستغرام وواتساب وتيك توك.', 'HMFit stickers on your photo in a second, for Instagram, WhatsApp and TikTok.')}</p>${btn(L('صوّر دلوقتي', 'صوّر الآن', 'Snap now'), 'snapAny', 'sm', 'camera', 'style="width:auto;align-self:flex-start"')}<span class="snapft"><i class="ad ig"></i><i class="ad wa"></i><i class="ad tt"></i><span class="p xs">${foot}</span></span></div></div>`;
}
act('snapAny', () => openSnap('any', anyData()));
function ramadanCard() {
  const p = db.profile;
  if (p.ramadan) { const ift = iftarToday(); return `<div class="card tight"><div class="row top" style="gap:12px">${icon('moon', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${LF('الفطار النهارده {0}', 'الإفطار اليوم {0}', 'Iftar today {0}', [ift])}${p.ramCity ? ' · ' + cityName(p.ramCity) : ''}</span><span class="p sm">${LF('بعد الفطار بساعتين ({0}) لو تمرينك تقيل، أو قبل الفطار بساعة تمرين خفيف. اشرب مية كويس من الفطار للسحور.', 'بعد الإفطار بساعتين ({0}) للتمرين الثقيل، أو قبل الإفطار بساعة لتمرين خفيف. اشرب الماء جيدًا بين الإفطار والسحور.', 'Two hours after iftar ({0}) for hard sessions, or a light one an hour before iftar. Drink well between iftar and suhoor.', [addMin(ift, 120)])}</span></div>${ibtn('gear', L('ميعاد الفطار', 'موعد الإفطار', 'Iftar time'), 'go', 'data-v="more"', 'sm')}</div></div>`; }
  const t = Date.now(); if (!RAMADAN.some(([a, b]) => t >= a && t <= b) || p.ramHide) return '';
  return `<div class="card tight"><div class="row" style="gap:12px">${icon('moon', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${L('رمضان قرّب', 'اقترب رمضان', 'Ramadan is near')}</span><span class="p sm">${L('شغّل وضع رمضان: الوجبات فطار وسحور، وتذكير التمرين بعد الفطار.', 'فعّل وضع رمضان: وجبات إفطار وسحور، وتذكير التمرين بعد الإفطار.', 'Turn on Ramadan mode: iftar and suhoor meals, workout reminder after iftar.')}</span></div><button class="btn xs" data-a="ramOpen">${L('شغّله', 'فعّله', 'Turn on')}</button><button class="ibtn sm clear" data-a="ramHide" aria-label="${L('اقفل', 'إغلاق', 'Close')}">${icon('x', 16)}</button></div></div>`;
}
export const addMin = (hm, m) => { const [h, mi] = String(hm).split(':').map(Number); const t = ((h || 0) * 60 + (mi || 0) + m + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
act('ramHide', () => { db.profile.ramHide = true; save(); rerender(); });
act('ramOpen', () => { if (!hasFood()) return go('plans'); go('more'); setTimeout(() => { const b = document.querySelector('[data-a="ramTog"]'); if (b) b.scrollIntoView({ block: 'center' }); }, 300); });
// ---------- smart coach (AI) showcase: food photo = food or full plan, body check = workout or full plan ----------
// The AI runs later on Firebase Cloud Functions (config.js AI endpoints). Until then subscribers get a short "coming soon".
export function coachCard() {
  const soon = !AI.photoEndpoint && !AI.bodyEndpoint; const paid = hasAI(), eats = foodAI(), trains = trainAI(), withAI = L('مع الكوتش الذكي', 'مع المدرب الذكي', 'With the smart coach');
  const tile = (ic, t, s, need, a) => `<button type="button" class="card tight grow" data-a="${a}" style="cursor:pointer;color:var(--text);text-align:start;gap:6px;background:var(--s2)"><span style="color:var(--accT)">${icon(ic, 22)}</span><span style="font-size:14px;font-weight:700">${t}</span><span class="p xs" style="line-height:1.5">${s}</span>${need ? tag(need, 'lock', 'lock') : ''}</button>`;
  const foodNeed = eats ? '' : hasFood() ? withAI : L('باقة الأكل', 'باقة الطعام', 'Food plan');
  const bodyNeed = trains ? '' : hasWorkout() ? withAI : L('باقة التمارين', 'باقة التمارين', 'Workout plan');
  const ex = (k, h, body) => `<div class="col" style="gap:4px;padding:12px;border-radius:var(--r-sm);border:1px dashed var(--line)"><span class="p xs" style="color:var(--accT);font-weight:700">${k}</span><span style="font-size:13px;font-weight:600">${h}</span>${body}</div>`;
  const macro = (t, v, c) => `<span class="col" style="gap:2px;align-items:center;flex:1"><span class="num ltr" style="font-size:16px;color:${c}">${v}</span><span class="p xs">${t}</span></span>`;
  const sampleFood = ex(L('مثال على نتيجة صورة أكل', 'مثال على نتيجة صورة طعام', 'Example food photo result'), L('صدر فراخ مشوي 150 جم، كوباية رز، وطبق سلطة', 'صدر دجاج مشوي 150 جم، كوب أرز، وطبق سلطة', 'Grilled chicken breast 150 g, a cup of rice, a side salad'),
    `<div class="row" style="gap:4px">${macro(L('سعر', 'سعرة', 'kcal'), '≈520', 'var(--text)')}${macro(L('بروتين', 'بروتين', 'Protein'), '52 ' + L('جم', 'جم', 'g'), 'var(--p)')}${macro(L('كارب', 'كربوهيدرات', 'Carbs'), '50 ' + L('جم', 'جم', 'g'), 'var(--c)')}${macro(L('دهون', 'دهون', 'Fat'), '10 ' + L('جم', 'جم', 'g'), 'var(--f)')}</div>`);
  const sampleBody = ex(L('مثال على تحليل الجسم', 'مثال على تحليل الجسم', 'Example body check'), L('الكتف الجانبي والضهر العريض محتاجين شغل أكتر', 'الكتف الجانبي وعرض الظهر يحتاجان عملًا أكثر', 'Side delts and lats need more work'),
    `<span class="p xs" style="line-height:1.6">${L('زوّد رفرفة جانبي وسحب عالي مرتين في الأسبوع، وكمّل باقي روتينك زي ما هو.', 'زد الرفرفة الجانبية والسحب العالي مرتين أسبوعيًا، وأكمل باقي روتينك كما هو.', 'Add lateral raises and lat pulldowns twice a week and keep the rest of your routine.')}</span>`);
  const cta = !paid ? btn(L('اشترك وافتح الكوتش الذكي', 'اشترك وافتح المدرب الذكي', 'Subscribe to unlock the smart coach'), 'go', '', 'spark', 'data-v="plans"')
    : soon ? btn(L('الكوتش الذكي قريب', 'المدرب الذكي قريبًا', 'Smart coach coming soon'), 'coachSoon', 'ghost', 'spark') : '';
  const min = !!db.profile.coachMin; // 1.1.0: fixed-height header; the rest folds away and the choice is kept
  const head = `<div class="hero coachhd" style="--hh:124px">${artImgFixed()}<div class="hero-txt"><span class="k">${L('كوتشك الذكي', 'مدربك الذكي', 'Your smart coach')}</span><b class="cht">${L('صوّر أكلك أو جسمك، والكوتش يقولك تعمل إيه', 'صوّر طعامك أو جسمك، ويخبرك المدرب بما تفعله', 'Snap your meal or your body, and the coach tells you what to do')}</b>${soon ? tag(L('قريبًا', 'قريبًا', 'Coming soon'), '', 'timer') : ''}</div><button type="button" class="ibtn sm chtog" data-a="coachFold" aria-expanded="${!min}" aria-label="${min ? L('افتح', 'افتح', 'Open') : L('صغّر', 'صغّر', 'Fold')}">${icon(min ? 'down' : 'up', 16)}</button></div>`;
  return `<div class="card coachai ${min ? 'min' : ''}" style="gap:12px;border:1.5px solid var(--acc)">${head}${min ? '' : `
<div class="row" style="gap:8px;align-items:stretch">${tile('camera', L('صوّر أكلك', 'صوّر طعامك', 'Snap your meal'), L('يحسبلك السعرات والبروتين والكارب والدهون', 'يحسب السعرات والبروتين والكربوهيدرات والدهون', 'Counts calories, protein, carbs and fat'), foodNeed, 'coachFood')}${tile('body', L('صوّر جسمك', 'صوّر جسمك', 'Snap your body'), L('يقولك تركّز على أنهي عضلة وتعدّل إيه في تمرينك', 'يخبرك بالعضلة التي تركّز عليها وما تعدّله في تمرينك', 'Tells you which muscles to focus on and what to change'), bodyNeed, 'coachBody')}</div>
${paid ? '' : sampleFood + sampleBody}${cta}`}</div>`;
}
// the mascot at a fixed size, so the card never jumps while the picture loads
const artImgFixed = () => `<img class="art-img" src="./img/art/coach-sm.webp" alt="" width="124" height="124" decoding="async" style="height:124px;width:auto;max-width:46%">`;
act('coachFold', () => { db.profile.coachMin = !db.profile.coachMin; save(); rerender(); });
const coachSoonToast = () => toast(L('الكوتش الذكي بيتجهز، وهيشتغل عندك أول ما يجهز', 'المدرب الذكي قيد التجهيز، وسيعمل لديك فور جاهزيته', 'The smart coach is being set up and will turn on for you when ready'), 3200);
act('coachSoon', coachSoonToast);
act('coachFood', () => { if (!foodAI()) return go('plans'); if (!AI.photoEndpoint) return coachSoonToast(); V.logMode = 1; go('logfood'); });
act('coachBody', () => { if (!trainAI()) return go('plans'); if (!AI.bodyEndpoint) return coachSoonToast(); go('bodycheck'); });
// free users: the daily number stays visible but locked (food is in the full plan)
function lockedNumber() {
  return `<button type="button" class="card tight" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><span style="opacity:.45">${ring(0.72, 1, 64, `<span style="color:var(--muted)">${icon('lock', 18)}</span>`, 'var(--muted)')}</span><span class="col grow" style="gap:2px"><span style="font-size:15px;font-weight:700">${L('رقمك اليومي: سعرات وبروتين', 'رقمك اليومي: سعرات وبروتين', 'Your daily calories and protein')}</span><span class="p sm">${L('محسوب على وزنك وطولك وهدفك، ومعاه نظام أكل كامل.', 'محسوب على وزنك وطولك وهدفك، ومعه نظام طعام كامل.', 'Worked out from your weight, height and goal, with a full meal plan.')}</span></span>${tag(L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'lock', 'lock')}</div></button>`;
}
function greet() {
  const h = new Date().getHours(); const name = (db.profile.dname || (S.user && S.user.displayName) || '').split(' ')[0];
  const base = h < 12 ? L('صباح الخير', 'صباح الخير', 'Good morning') : h < 18 ? L('أهلًا', 'مرحبًا', 'Hello') : L('مساء الخير', 'مساء الخير', 'Good evening');
  const girl = db.profile.gender === 'f';
  return base + (name ? (isArabic() ? ' يا ' : ', ') + esc(name) : girl && isArabic() ? L(' يا بطلة', ' يا بطلة', '') : '') + (girl ? ' ' + heart(18) : '');
}
// today's workout (1.1.0): same look as the cardio card. Shows the day whose turn it is, a running workout first,
// and after a finished day a small "done" line while the next day takes its place.
const ART = new Set(['abs', 'adductors', 'back', 'biceps', 'calves', 'chest', 'glutes', 'hamstrings', 'quads', 'shoulders', 'traps', 'triceps']);
function dayArt(d) {
  const c = {}; (d.exercises || []).forEach(x => { const e = exFind(x.id || x.name); if (e && ART.has(e.g)) c[e.g] = (c[e.g] || 0) + x.sets.length; });
  const top = Object.keys(c).sort((a, b) => c[b] - c[a])[0] || (d.muscles || []).find(m => ART.has(m));
  return top || (db.profile.gender === 'f' ? 'glutes' : 'biceps');
}
function workoutCard() {
  const p = db.program, lv = db.live && p && p.days.find(x => x.id === db.live.dayId);
  const d = lv || nextDay(), dt = doneToday();
  if (!d) return NO_ROUTINE();
  const exs = d.exercises.map(x => exName(exFind(x.id || x.name)) || x.name);
  const mins = Math.round(d.exercises.reduce((s, x) => s + x.sets.length, 0) * 2.6 + 6);
  const kick = lv ? L('شغال دلوقتي', 'جارٍ الآن', 'In progress') : dt ? L('عليه الدور', 'التالي', 'Up next') : L('تمرين النهارده', 'تمرين اليوم', "Today's workout");
  const head = lv ? L('كمّل التمرين', 'تابع التمرين', 'Resume workout') : esc(d.name);
  const sub = lv ? `<bdi>${esc(d.name)}</bdi> · ${LF('{0} من {1} تمارين', '{0} من {1} تمارين', '{0} of {1} exercises', [db.live.ex.filter(x => x.sets.every(z => z.done)).length, db.live.ex.length])}`
    : LF('{0} تمارين · {1} د', '{0} تمارين · {1} د', '{0} exercises · {1} min', [exs.length, mins]);
  const list = !lv && exs.length ? `<span class="p xs wkl">${exs.slice(0, 3).map(esc).join(' · ')}${exs.length > 3 ? ' +' + (exs.length - 3) : ''}</span>` : '';
  const doneLine = dt && !lv ? `<span class="wkdone">${icon('check', 13, 2.6)}${LF('خلّصت {0} النهارده', 'أنهيت {0} اليوم', 'You did {0} today', [`<bdi>${esc(dt.name)}</bdi>`])}</span>` : '';
  const empty = !d.exercises.length;
  return `<button type="button" class="card cardioc wkc" data-a="startDay" data-v="${d.id}" aria-label="${esc(lv ? L('كمّل التمرين', 'تابع التمرين', 'Resume workout') : L('ابدأ ', 'ابدأ ', 'Start ') + d.name)}"><img src="./img/art/${dayArt(d)}-sm.webp" alt="" width="120" height="155" loading="lazy"><span class="col grow" style="gap:4px;min-width:0"><span class="kicker"><b>01</b><span>${kick}</span></span><b class="ct num"><bdi>${head}</bdi></b><span class="p sm">${empty ? L('اليوم ده فاضي، دوس وضيف تمارينه', 'هذا اليوم فارغ، اضغط وأضف تمارينه', 'This day is empty. Tap to add exercises') : sub}</span>${list}${doneLine}</span><span class="cgo">${icon('play', 20)}</span></button>`;
}
const NO_ROUTINE = () => `<div class="card">${kicker(L('تمرين النهارده', 'تمرين اليوم', "Today's workout"), '01')}${emptyState('onboarding', L('لسه ما عملتش روتين', 'لم تنشئ روتينًا بعد', 'No routine yet'), (isPaid() ? L('ابني روتينك بنفسك أو اختار برنامج جاهز من تمرين.', 'ابنِ روتينك بنفسك أو اختر برنامجًا جاهزًا من التمرين.', 'Build your own routine or pick a ready program in Train.') : L('ابني روتينك ببلاش: اختار أيامك والتقسيمة، وضيف تمارين كل عضلة.', 'ابنِ روتينك مجانًا: اختر أيامك والتقسيم، وأضف تمارين كل عضلة.', 'Build your routine for free: pick your days and split, then add exercises for each muscle.')), btn(L('ابني روتينك', 'ابنِ روتينك', 'Build your routine'), 'newRoutine', '', 'plus'))}</div>`;
// full plan: the daily number is not the one seen last time, so say what it was, what it is and why
const FIELD = { goal: () => L('الهدف', 'الهدف', 'goal'), days: () => L('أيام التمرين', 'أيام التمرين', 'training days'), gender: () => L('النوع', 'النوع', 'gender'), height: () => L('الطول', 'الطول', 'height'), age: () => L('السن', 'العمر', 'age'), weight: () => L('الوزن', 'الوزن', 'weight'), pace: () => L('السرعة', 'السرعة', 'speed') };
export function targetCard() {
  const c = hasFood() ? targetChange() : null; if (!c) return '';
  const g = L('جم بروتين', 'جم بروتين', 'g protein'), k = L('سعر', 'سعرة', 'kcal');
  const why = [c.fields.length ? LF('السبب إن بياناتك اتغيّرت: {0}.', 'السبب أن بياناتك تغيّرت: {0}.', 'Your details changed: {0}.', [c.fields.map(f => FIELD[f]()).join(L('، ', '، ', ', '))]) : '',
    c.rule ? L('حدّثنا طريقة الحساب عشان تبقى أدق وأأمن.', 'حدّثنا طريقة الحساب لتكون أدق وأكثر أمانًا.', 'We updated the calculation to be more accurate and safer.') : '',
    c.dropped ? L('والتعديل القديم للسعرات اتلغى لأنه كان محسوب على بيانات قديمة.', 'وأُلغي التعديل القديم للسعرات لأنه كان محسوبًا على بيانات قديمة.', 'The earlier calorie change was dropped because it was made for older details.') : ''].filter(Boolean).join(' ');
  return `<div class="card" style="border:1.5px solid var(--acc)"><div class="row" style="gap:8px">${icon('flame', 20)}<h2 style="font-size:16px">${L('رقمك اليومي اتغيّر', 'تغيّر رقمك اليومي', 'Your daily number changed')}</h2></div>
<p class="p">${LF('دلوقتي {0} {1} و{2} {3}.', 'الآن {0} {1} و{2} {3}.', 'Now {0} {1} and {2} {3}.', [fmt(c.to.k), k, c.to.p, g])}</p><p class="p sm">${LF('كان {0} {1} و{2} {3}.', 'كان {0} {1} و{2} {3}.', 'It was {0} {1} and {2} {3}.', [fmt(c.from.k), k, c.from.p, g])} ${why}</p>${btn(L('تمام', 'حسنًا', 'OK'), 'tgtOk', 'sm')}</div>`;
}
act('tgtOk', () => { seenTarget(); save(); rerender(); });
route('today', {
  tab: 0, render: () => {
    const t = targets(); const e = eatenToday(); const burned = burnedToday();
    const macro = (nm, v, m, c) => `<div class="col grow" style="gap:8px"><div class="row between p sm"><span>${nm}</span><span class="num ltr" style="color:var(--text);font-size:12px">${fmt(v)}/${fmt(m)}</span></div>${bar(v, m, c, 6)}</div>`;
    let ringCard = '';
    if (!hasFood()) ringCard = lockedNumber();
    else if (t) {
      const left = Math.max(0, t.kcal - e.k); // the goal already counts the training days (targets), so the burned calories are not added again
      const inner = `${num(cu(left, fmt(left)), 34)}<span class="p sm">${L('فاضلك', 'المتبقي', 'left')}</span>`;
      ringCard = `<div class="card" style="gap:16px"><div class="row" style="gap:16px">${ring(e.k, t.kcal, 128, inner)}<div class="col grow" style="gap:12px">
<div class="col" style="gap:2px"><span class="p sm">${L('أكلت', 'أكلت', 'Eaten')}</span>${num(cu(e.k, fmt(e.k)), 22)}</div>
<div class="col" style="gap:2px"><span class="p sm">${L('هدفك', 'هدفك', 'Goal')}</span>${num(fmt(t.kcal), 22)}</div>
<div class="col" style="gap:2px"><span class="p sm">${L('حرقت في التمرين', 'حرقت في التمرين', 'Burned')}</span>${num(fmt(burned), 22, 'var(--acc2)')}${burned ? `<span class="p xs">${L('محسوبة أصلًا في هدفك', 'محسوبة ضمن هدفك', 'Already counted in your goal')}</span>` : ''}</div></div></div>
<div class="row" style="gap:12px">${macro(L('بروتين', 'بروتين', 'Protein'), e.p, t.protein, 'var(--p)')}${macro(L('كارب', 'كربوهيدرات', 'Carbs'), e.c, t.carbs, 'var(--c)')}${macro(L('دهون', 'دهون', 'Fat'), e.f, t.fat, 'var(--f)')}</div>
${btn(L('سجّل أكل', 'سجّل طعامًا', 'Log food'), 'go', 'soft sm', 'plus', 'data-v="logfood"')}</div>`;
    } else ringCard = `<div class="card"><h2>${L('احسب رقمك اليومي', 'احسب رقمك اليومي', 'Get your daily number')}</h2><p class="p">${L('محتاجين النوع والوزن والطول والسن عشان نحسب رقمك.', 'نحتاج النوع والوزن والطول والعمر لحساب رقمك.', 'We need your gender, weight, height and age to work out your number.')}</p>${btn(L('اكتب أرقامك', 'أدخل أرقامك', 'Add your numbers'), 'go', '', '', 'data-v="settings/profile"')}</div>`;
    const wk = workoutCard();
    const ws = weightSeries(); const lastW = ws.length ? ws[ws.length - 1].ts || 0 : 0; const days = lastW ? Math.floor((Date.now() - lastW) / 86400000) : 99;
    const alert = days >= 7 ? [L('وقت الوزن', 'حان وقت الوزن', 'Time to weigh in'), L('اتوزن الصبح قبل الفطار عشان الرقم يبقى مظبوط.', 'تَوزّن صباحًا قبل الفطور ليكون الرقم دقيقًا.', 'Before breakfast, for an accurate trend.'), 'go', 'body']
      : days === 6 ? [L('بكرة يوم الوزن', 'غدًا يوم الوزن', 'Weigh-in tomorrow'), L('اتوزن الصبح قبل الفطار عشان الرقم يبقى مظبوط.', 'تَوزّن صباحًا قبل الفطور ليكون الرقم دقيقًا.', 'Before breakfast, for an accurate trend.'), '', '']
        : null;
    const al = alert ? `<div class="card tight"><div class="row" style="gap:12px"><span style="width:40px;height:40px;border-radius:var(--r-sm);background:var(--s2);display:flex;align-items:center;justify-content:center;color:var(--accT)">${icon('scale', 20)}</span><div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:600">${alert[0]}</span><span class="p sm">${alert[1]}</span></div>${alert[2] ? `<button class="ibtn sm" data-a="go" data-v="${alert[3]}" aria-label="${alert[0]}">${icon('fwd', 16)}</button>` : ''}</div></div>` : '';
    const an = annc(); const anText = an && an.active && (!an.until || an.until > Date.now()) && (!an.from || an.from <= Date.now()) && an.text ? (an.text[lang()] || an.text.en || '') : '';
    const anCard = anText ? `<div class="card tight" style="border:1.5px solid var(--acc)"><div class="row top" style="gap:12px">${icon('bell', 18)}<span class="grow" style="font-size:14px;white-space:pre-wrap">${esc(anText)}</span></div>${an.route ? btn(an.btn && an.btn[lang()] ? esc(an.btn[lang()]) : L('افتح', 'افتح', 'Open'), 'go', 'sm', '', `data-v="${esc(an.route)}" style="width:auto;align-self:flex-start"`) : ''}</div>` : '';
    return `<div class="row"><div class="col grow" style="gap:2px"><span class="p">${fmtDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1 class="sm">${greet()}</h1></div><div class="row" style="gap:6px"><span class="bellw">${ibtn('bell', L('رسايل HMFit', 'رسائل HMFit', 'HMFit messages'), 'go', 'data-v="inbox"')}${unread() ? `<i class="bdot" aria-hidden="true"></i>` : ''}</span>${S.user ? '' : ibtn('user', L('سجّل دخول', 'تسجيل الدخول', 'Sign in'), 'go', 'data-v="signin"')}</div></div>${isPaid() ? '' : hideable('snap', snapCard())}${anCard}${coachCard()}${targetCard()}${hideable('ring', ringCard)}${isPaid() ? hideable('snap', snapCard()) : ''}${wk}${cardioCard()}${hasWorkout() ? stepsCard() : ''}${streakCard()}${deloadCard()}${ramadanCard()}${al}`;
  }
});
