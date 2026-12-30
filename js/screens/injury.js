// Injury mode: where it hurts and how bad. The rules are product rules, not medical advice; a physiotherapist reviews them before launch (docs/OWNER_STEPS.md).
import { act, V, A, rerender } from '../core.js';
import { db, save } from '../store.js';
import { L, LF } from '../i18n.js';
import { btn, sheet, closeSheet, toast } from '../ui.js';
import { INJURIES, applyInjury, injLevel } from '../calc.js';
export const INJ_LV = [[1, () => L('خفيف', 'خفيف', 'Mild')], [2, () => L('متوسط', 'متوسط', 'Medium')], [3, () => L('شديد أو ورم أو تنميل', 'شديد أو تورم أو تنميل', 'Severe, swelling or numbness')]];
const WHAT = { 1: () => L('هنبدّل التمارين اللي بتضغط عليه ببدايل لنفس الجزء.', 'سنستبدل التمارين التي تضغط عليه ببدائل للجزء نفسه.', 'We swap the exercises that load it for others of the same part.'), 2: () => L('هنبدّل التمارين، ونقلل مجموعات العضلات اللي حواليه.', 'سنستبدل التمارين، ونقلل مجموعات العضلات المحيطة به.', 'We swap the exercises and cut the sets of the muscles around it.'),
  3: () => L('هنوقف تمرين المكان ده خالص. لازم تكشف عند دكتور قبل ما ترجعله.', 'سنوقف تمرين هذه المنطقة تمامًا. راجع طبيبًا قبل العودة إليها.', 'We stop training this area. See a doctor before you go back to it.') };
const draw = () => `<h2>${L('وضع الإصابة', 'وضع الإصابة', 'Injury mode')}</h2><p class="p">${L('اختار مكان الوجع، ممكن أكتر من مكان، وقولنا شدته. لو الوجع زاد أو فضل أكتر من أسبوع، اكشف عند دكتور.', 'اختر مكان الألم، ويمكن أكثر من مكان، وحدد شدته. إن زاد الألم أو استمر أكثر من أسبوع، راجع طبيبًا.', 'Pick where it hurts, one or more, and how bad it is. If the pain grows or lasts over a week, see a doctor.')}</p>
<div class="row wrap" style="gap:8px" id="injChips">${INJURIES.map(([k, ...t]) => `<button type="button" class="chip ${V.injSel.includes(k) ? 'on' : ''}" aria-pressed="${V.injSel.includes(k)}" data-a="injTog" data-v="${k}">${L(...t)}</button>`).join('')}</div>
${V.injSel.map(k => { const t = L(...INJURIES.find(x => x[0] === k).slice(1)), lv = injLevel(k, V.injLv); return `<div class="col" style="gap:8px"><span class="p sm" style="font-weight:600">${LF('شدة الوجع: {0}', 'شدة الألم: {0}', 'How bad: {0}', [t])}</span><div class="row wrap" style="gap:8px" role="group" aria-label="${t}">${INJ_LV.map(([v, nm]) => `<button type="button" class="chip ${lv === v ? 'on' : ''}" aria-pressed="${lv === v}" data-a="injLv" data-k="${k}" data-v="${v}">${nm()}</button>`).join('')}</div><p class="p xs"${lv === 3 ? ' style="color:var(--err)"' : ''}>${WHAT[lv]()}</p></div>`; }).join('')}
<div class="row" style="gap:8px">${btn(L('تمام', 'تم', 'Done'), 'setInjury', '', 'check', 'style="flex:2;width:auto"')}${btn(L('مفيش وجع', 'لا ألم', 'No pain'), 'injClear', 'ghost', '', 'style="flex:1;width:auto"')}</div>`;
let box = null; const redraw = () => { if (box) box.innerHTML = '<span class="grab"></span>' + draw(); };
export function injSheet() { V.injSel = String(db.profile.injury || '').split(',').filter(k => INJURIES.some(x => x[0] === k)); V.injLv = Object.assign({}, db.profile.injLv); box = sheet(draw()); }
act('injTog', el => { const k = el.dataset.v, a = V.injSel, i = a.indexOf(k); if (i >= 0) { a.splice(i, 1); delete V.injLv[k]; } else a.push(k); redraw(); });
act('injLv', el => { V.injLv[el.dataset.k] = Number(el.dataset.v); redraw(); });
act('injClear', () => { V.injSel = []; A.setInjury(); });
// saves the areas and levels and brings the routine in line with them
export function saveInjury(areas, lv) {
  const v = areas.join(','), o = {}; areas.forEach(k => { const l = injLevel(k, lv); if (l > 1) o[k] = l; }); db.profile.injury = v; if (Object.keys(o).length) db.profile.injLv = o; else delete db.profile.injLv;
  if (db.program) applyInjury(db.program, v, db.profile.gear); save(); return db.program ? db.program.days.reduce((s, d) => s + (d.out || []).length, 0) : 0;
}
act('setInjury', () => {
  const v = V.injSel || [], out = saveInjury(v, V.injLv || {}), bad = v.some(k => injLevel(k) === 3); closeSheet();
  toast(v.length && out ? LF('اتبدّلت التمارين، و{0} اتشالوا لأن مالهمش بديل مناسب', 'تم استبدال التمارين، وأُزيل {0} لعدم وجود بديل مناسب', 'Routine updated, {0} taken out with no suitable replacement', [out]) : v.length ? L('اتبدّلت التمارين في روتينك', 'تم استبدال التمارين في روتينك', 'Your routine was updated') : L('وضع الإصابة اتقفل وروتينك رجع', 'تم إيقاف وضع الإصابة وعاد روتينك', 'Injury mode off, your routine is back')); rerender();
  if (bad) setTimeout(() => sheet(`<h2>${L('اكشف عند دكتور', 'راجع طبيبًا', 'See a doctor')}</h2><p class="p">${L('الوجع الشديد أو الورم أو التنميل محتاج كشف. وقفنا تمرين المكان ده، وما ترجعلوش غير لما الدكتور يقولك.', 'الألم الشديد أو التورم أو التنميل يحتاج إلى فحص. أوقفنا تمرين هذه المنطقة، ولا تعد إليها إلا بموافقة الطبيب.', 'Severe pain, swelling or numbness needs a check. We stopped training this area; go back to it only when a doctor says so.')}</p>${btn(L('تمام', 'تم', 'Done'), 'closeS')}`), 250);
});
