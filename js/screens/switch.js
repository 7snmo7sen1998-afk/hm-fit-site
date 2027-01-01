// Which routine is on: a different number of days for this week only (week.js), training at home, and moving between the gym and home routines.
import { act, go, V, rerender } from '../core.js';
import { db, save } from '../store.js';
import { L, LF, isEN } from '../i18n.js';
import { icon, esc, btn, sheet, closeSheet, toast, confirmSheet } from '../ui.js';
import { autoProgram, applyInjury, readyFrom, n } from '../calc.js';
import { HOME } from '../gym.js';
import { exFind, exName, partName } from '../data.js';
import { hasWorkout } from '../ent.js';
import { weekState, weekPlan, startWeek, endWeek, weekOn, DAY_SETS } from '../week.js';
const chip = (on, a, v, t) => `<button type="button" class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-a="${a}" data-v="${v}">${t}</button>`;
const busy = () => { if (!db.live) return false; toast(L('خلّص التمرين الشغال الأول', 'أنهِ التمرين الجاري أولًا', 'Finish the running workout first')); return true; };
const redraw = (s, h) => { s.innerHTML = '<span class="grab"></span>' + h; };
// ---------- one routine for the gym, one for home: the other one waits and comes back as it was ----------
export function setProgram(np) {
  if (weekOn()) endWeek(); const cur = db.program;
  if (np && np.home) { if (cur && !cur.home) db.progGym = cur; delete db.progHome; } else { if (cur && cur.home) db.progHome = cur; delete db.progGym; }
  db.program = np; V.selDay = null;
}
export const levelNames = () => [['beg', L('مبتدئ', 'مبتدئ', 'Beginner')], ['mid', L('متوسط', 'متوسط', 'Intermediate')], ['adv', L('متقدم', 'متقدم', 'Advanced')]];
// puts a ready program in place of the routine. History, records and logged weights are in other parts of the database and are not touched.
export function useReady(key) {
  const P = hasWorkout() && !db.live ? readyFrom(key) : null; if (!P) return false;
  setProgram(P); if (db.profile.injury || (db.profile.gear || []).length) applyInjury(db.program, db.profile.injury, db.profile.gear);
  V.trainTab = 0; V.selDay = null; return true;
}
const other = () => (db.program && db.program.home ? 'progGym' : 'progHome');
act('switchProg', () => {
  if (busy()) return; const k = other(), p = db[k]; if (!p) return; if (k === 'progHome' && !hasWorkout()) return go('plans');
  delete db[k]; setProgram(p); if (db.profile.injury || (db.profile.gear || []).length || p.home) applyInjury(p, db.profile.injury, db.profile.gear); save(); toast(p.home ? L('رجعنا لروتين البيت', 'عدنا إلى روتين المنزل', 'Back to your home routine') : L('رجعنا لروتين الجيم', 'عدنا إلى روتين النادي', 'Back to your gym routine')); rerender();
});
// under the routine card: the temporary week and the way back to the other routine
export function weekBox() {
  const p = db.program, w = p && p.week, k = other();
  return (w ? `<div class="card tight"><div class="row top" style="gap:12px">${icon('calendar', 20)}<div class="col grow" style="gap:2px"><span style="font-size:14px;font-weight:700">${LF('الأسبوع ده {0} أيام', 'هذا الأسبوع {0} أيام', '{0} days this week', [w.days])}</span><span class="p sm">${L('روتينك الأصلي بيرجع لوحده أول الأسبوع الجاي، وسعراتك زي ما هي. أي تعديل على الأيام دي للأسبوع ده بس.', 'يعود روتينك الأصلي تلقائيًا أول الأسبوع القادم، وسعراتك كما هي. أي تعديل على هذه الأيام لهذا الأسبوع فقط.', 'Your own routine comes back by itself next week and your calories stay the same. Edits to these days count for this week only.')}</span></div></div><div class="row" style="gap:8px">${btn(L('رجّع روتيني دلوقتي', 'أعد روتيني الآن', 'Bring my routine back'), 'weekBack', 'ghost sm')}${btn(L('غيّر الأيام', 'غيّر الأيام', 'Change days'), 'weekOpen', 'soft sm')}</div></div>` : btn(L('غيّر أيام الأسبوع ده', 'غيّر أيام هذا الأسبوع', 'Change this week’s days'), 'weekOpen', 'soft sm', 'calendar'))
    + (db[k] ? btn(k === 'progGym' ? L('ارجع لروتين الجيم', 'عُد إلى روتين النادي', 'Back to the gym routine') : L('كمّل روتين البيت', 'تابع روتين المنزل', 'Back to the home routine'), 'switchProg', 'ghost sm', 'swap') : '');
}
// ---------- a different number of days, this week only ----------
function weekSheet() {
  const st = weekState(), o = st ? st.options : [], sel = o.includes(V.wkDays) ? V.wkDays : o.find(x => x > st.usual) || o[0], full = weekPlan(sel, false), long = full && Math.max(...full.sets) > DAY_SETS, w = long && V.wkTrim ? weekPlan(sel, true) : full; V.wkDays = sel;
  return `<h2>${L('غيّر أيام الأسبوع ده', 'غيّر أيام هذا الأسبوع', 'Change this week’s days')}</h2><p class="p sm">${L('نفس تمارينك ومجموعاتك وأوزانك، متوزعة على عدد أيام تاني للأسبوع ده بس. السعرات ما بتتغيرش.', 'تمارينك ومجموعاتك وأوزانك نفسها، موزعة على عدد أيام مختلف لهذا الأسبوع فقط. لا تتغير السعرات.', 'Your same exercises, sets and weights on a different number of days, this week only. Calories do not change.')}</p>
${st.trained ? `<p class="p sm">${LF('اتمرنت {0} الأسبوع ده، فهنوزع الباقي بس.', 'تمرّنت {0} هذا الأسبوع، لذا نوزع المتبقي فقط.', 'You already trained {0} this week, so only the rest is shared out.', [st.trained])}</p>` : ''}
<span class="p sm" style="font-weight:600">${L('هتتمرن كام يوم الأسبوع ده؟', 'كم يومًا ستتمرن هذا الأسبوع؟', 'How many days this week?')}</span><div class="row wrap" style="gap:8px" role="group">${o.map(k => chip(k === sel, 'wkDays', k, k)).join('')}</div>
${long ? `<p class="p sm">${LF('اليوم هيبقى طويل: لحد {0} مجموعة. تحب نشيل التمارين الأقل أهمية للأسبوع ده؟', 'سيكون اليوم طويلًا: حتى {0} مجموعة. هل نزيل التمارين الأقل أهمية لهذا الأسبوع؟', 'The day gets long: up to {0} sets. Leave out the less important exercises this week?', [Math.max(...full.sets)])}</p><div class="row wrap" style="gap:8px">${chip(!V.wkTrim, 'wkTrim', '', L('سيبها كلها', 'أبقِها كلها', 'Keep them all'))}${chip(!!V.wkTrim, 'wkTrim', 1, L('شيل الأقل أهمية', 'أزل الأقل أهمية', 'Leave out the small ones'))}</div>` : ''}
<div class="card flat">${w.days.map((d, i) => `<div class="item" style="cursor:default"><span class="col grow" style="gap:2px"><span style="font-weight:600"><bdi>${esc(d.name)}</bdi></span><span class="p xs">${d.exercises.map(x => esc(exName(exFind(x.id || x.name)) || x.name)).join(' · ')}</span></span><span class="p sm">${LF('{0} مجموعة', '{0} مجموعة', '{0} sets', [w.sets[i]])}</span></div>`).join('')}</div>
${w.out.length ? `<p class="p xs">${LF('هيتشال الأسبوع ده: {0}', 'سيُزال هذا الأسبوع: {0}', 'Left out this week: {0}', [w.out.map(x => esc(exName(exFind(x.id || x.name)) || x.name)).join(isEN() ? ', ' : '، ')])}</p>` : ''}${btn(L('طبّق للأسبوع ده', 'طبّق لهذا الأسبوع', 'Use it this week'), 'wkGo', '', 'check')}`;
}
let wkS = null;
act('weekOpen', () => { if (busy()) return; const st = weekState(); if (!st || !st.options.length) return toast(L('مفيش أيام أو تمارين كفاية باقية في الأسبوع ده', 'لا تكفي الأيام أو التمارين المتبقية في هذا الأسبوع', 'Not enough days or exercises left this week'), 3000); V.wkDays = null; V.wkTrim = false; wkS = sheet(weekSheet()); });
act('wkDays', el => { V.wkDays = Number(el.dataset.v); redraw(wkS, weekSheet()); });
act('wkTrim', el => { V.wkTrim = !!el.dataset.v; redraw(wkS, weekSheet()); });
act('wkGo', () => { if (!startWeek(V.wkDays, !!V.wkTrim)) return; save(); V.selDay = null; closeSheet(); toast(L('الأسبوع ده اتوزع، وروتينك هيرجع لوحده', 'وُزع هذا الأسبوع، وسيعود روتينك تلقائيًا', 'This week is set. Your routine comes back by itself'), 3000); rerender(); });
act('weekBack', () => { if (busy()) return; endWeek(); save(); V.selDay = null; toast(L('روتينك رجع', 'عاد روتينك', 'Your routine is back')); rerender(); });
// ---------- training at home (paid) ----------
const homeSheet = () => `<h2>${L('تمارين البيت', 'تمارين المنزل', 'Home workouts')}</h2><p class="p sm">${L('علّم على اللي عندك، ولو مفيش حاجة سيبها فاضية. كرسي وحيطة وشنطة ضهر موجودين في كل بيت، فبنستخدمهم.', 'حدد ما لديك، وإن لم يكن لديك شيء فاتركها فارغة. الكرسي والحائط وحقيبة الظهر متوفرة في كل بيت فنستخدمها.', 'Tick what you have, or leave it empty. A chair, a wall and a backpack are in every home, so we use them.')}</p>
<div class="row wrap" style="gap:8px" role="group">${HOME.map(x => chip(V.hmGear.includes(x[0]), 'hmGear', x[0], L(x[1], x[2], x[3]))).join('')}</div>
<span class="p sm" style="font-weight:600">${L('كام يوم في الأسبوع؟', 'كم يومًا في الأسبوع؟', 'Days a week')}</span><div class="row wrap" style="gap:8px" role="group">${[3, 4, 5, 6].map(d => chip(V.hmDays === d, 'hmDays', d, d)).join('')}</div>
${V.hmDays !== n(db.profile.days) ? `<p class="p xs">${L('أيام تمرينك في بياناتك هتتغير كمان، وسعراتك بتتحسب عليها.', 'ستتغير أيام تمرينك في بياناتك أيضًا، وتُحسب سعراتك عليها.', 'Your training days in your details change too, and your calories follow them.')}</p>` : ''}
<p class="p xs">${L('روتين الجيم بتاعك بيفضل محفوظ وترجعله وقت ما تحب.', 'يبقى روتين النادي محفوظًا وتعود إليه متى شئت.', 'Your gym routine stays saved and you can go back to it any time.')}</p>${btn(L('ابنيلي روتين البيت', 'ابنِ لي روتين المنزل', 'Build my home routine'), 'hmGo', '', 'check')}`;
let hmS = null;
act('homeProg', () => { if (!hasWorkout()) return go('plans'); if (busy()) return; V.hmGear = (db.profile.homeGear || []).slice(); V.hmDays = Math.max(3, Math.min(6, n(db.profile.days) || 3)); hmS = sheet(homeSheet()); });
act('hmGear', el => { const g = V.hmGear, i = g.indexOf(el.dataset.v); if (i < 0) g.push(el.dataset.v); else g.splice(i, 1); redraw(hmS, homeSheet()); });
act('hmDays', el => { V.hmDays = Number(el.dataset.v); redraw(hmS, homeSheet()); });
const make = () => {
  const p = db.profile; p.homeGear = V.hmGear.slice(); p.days = V.hmDays; const made = autoProgram(Object.assign({}, p, { place: 'home' }), 'My Home Routine'), miss = made.miss || []; delete made.miss;
  setProgram(made); save(); V.trainTab = 0; closeSheet(); go('train');
  if (miss.length) sheet(`<h2>${L('أجزاء مالهاش تمرين في البيت', 'أجزاء بلا تمرين في المنزل', 'Parts with no home exercise')}</h2><p class="p">${L('باللي عندك دلوقتي ملقيناش تمرين مباشر للأجزاء دي. لو في جزء قريب من نفس العضلة زوّدنا مجموعاته، والباقي سيبناه:', 'بما لديك الآن لم نجد تمرينًا مباشرًا لهذه الأجزاء. إن وُجد جزء قريب من العضلة نفسها زدنا مجموعاته، وتركنا الباقي:', 'With what you have, these parts have no direct exercise. Where a close part of the same muscle exists we gave it more sets; the rest is left out:')}</p><p class="p tx" style="font-weight:600">${miss.map(k => esc(partName(k))).join(' · ')}</p>${btn(L('تمام', 'تم', 'Done'), 'closeS')}`);
};
act('hmGo', () => { if (db.program && db.program.home) confirmSheet(L('تبني روتين بيت جديد؟', 'بناء روتين منزل جديد؟', 'Build a new home routine?'), L('هيتبدّل روتين البيت الحالي. أوزانك المسجلة مش هتتمسح.', 'سيُستبدل روتين المنزل الحالي. لن تُحذف أوزانك المسجلة.', 'It replaces your current home routine. Your logged weights stay.'), L('ابنيه', 'ابنِه', 'Build it'), L('لأ', 'لا', 'No'), make); else make(); });
