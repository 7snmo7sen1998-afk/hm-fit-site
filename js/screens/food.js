import { emptyState } from '../fx.js';
import { allergiesOf, maybeOf, myAllergies, productAllergies, allergyName } from '../allergy.js';
import { route, act, go, V, rerender, parse } from '../core.js';
import { db, save, dateKey } from '../store.js';
import { L, LF, food, isEN, lang, dayNames, fmtDate } from '../i18n.js';
import { icon, esc, btn, num, tag, bar, fmt, kicker, ibtn, seg, sheet, closeSheet, toast, lockpanel, hero } from '../ui.js';
import { targetCard } from './today.js';
import { minorNote, DIET_NAME, mealsRow } from './onboarding.js';
import { D, foodsFor, foodName, stateTag, foodMeasure, finds } from '../data.js';
import { targets, planDay, beforeCooking, planDayWithSwaps, swapList, itemK, itemP, itemM, MEAL_NAMES, shoppingList, planFit, weekIndex, eatenToday, eatenOn, logFood, logDay, shiftDay, mealOf, mealNow, foodEntry, flogSet, flogDel, FLOG_DAYS, n, swapKey, setSwap, dietOf, kindOf, MAIN, mealSlots } from '../calc.js';
import { shareText } from '../device.js';
import { hasFood, foodAI } from '../ent.js';
import { AI, PHOTO_PER_DAY, FOOD_CHARS, FREE_FOOD_LOG as FFL_DEFAULT } from '../config.js';
import { ask, leftOf, errText, shrink } from '../ai.js';
import { feat } from '../remote.js';
const FREE_FOOD_LOG_ON = () => FFL_DEFAULT; // 2.4.0: food logging is full plan only (the old admin switch no longer opens it)
// free users see one sample day built on an example number, so their own number stays in the full plan
const SAMPLE_T = { kcal: 2000, protein: 150 };
const RAMADAN_NAMES = [['السحور', 'السحور', 'Suhoor'], ['الفطار', 'الإفطار', 'Iftar'], ['سناك', 'وجبة خفيفة', 'Snack'], ['عشا خفيف بعد التراويح', 'عشاء خفيف بعد التراويح', 'Light meal after Taraweeh']];
// allergy marks: contains, may contain, or not known. Shown only to users who picked an allergy.
const alTag = (label, ks, warn) => ks.length ? ` <span class="tag" style="color:var(--${warn ? 'err' : 'text'})">${label}: ${ks.map(allergyName).join(isEN() ? ', ' : '، ')}</span>` : '';
const alTags = (yes, may) => alTag(L('حساسية', 'حساسية', 'Allergy'), yes, true) + alTag(L('ممكن يكون فيه', 'قد يحتوي على', 'May contain'), may);
const alUnknown = () => myAllergies().length ? ` <span class="tag">${L('الحساسية: غير معروف', 'الحساسية: غير معروف', 'Allergens: unknown')}</span>` : '';
const mealName = i => L(...((db.profile.ramadan && RAMADAN_NAMES[i]) || MEAL_NAMES[i]));
const used = ms => mealSlots().filter(i => ms[i] && ms[i].length); // the meals of this day, in order
const measureText = (x) => { const f = D.foodById[x.id]; if (!f || !f.m.g) return `${x.g} ${L('جم', 'جم', 'g')}`; const q = Math.round(x.g / f.m.g * 4) / 4; return `${x.g} ${L('جم', 'جم', 'g')} · ${q === 1 ? '' : fmt(q, 2) + ' × '}${esc(foodMeasure(f))}`; };
function mealCard(meal, mi, dayIdx, { swaps = false, check = false, next = false } = {}) {
  const k = sumK(meal);
  const doneKey = dateKey(); const done = check && (((db.mealDone || {})[doneKey]) || []).includes(mi);
  const rows = meal.map((x, ii) => { const f = D.foodById[x.id];
    return `<div class="row" style="gap:12px"><span class="col grow" style="gap:1px"><span style="font-size:14px">${esc(foodName(f))} ${stateTag(f)}</span><span class="p sm">${measureText(x)}</span>${beforeCooking(f, x.g) ? `<span class="p xs">${LF('حوالي {0} جم قبل الطبخ', 'نحو {0} جم قبل الطبخ', 'About {0} g before cooking', [beforeCooking(f, x.g)])}</span>` : ''}</span><span class="num" style="font-size:14px;color:var(--muted)">${Math.round(itemK(x))}</span>${swaps && ii < swaps[mi].length ? ibtn('swap', L('بدّل', 'استبدل', 'Swap'), 'swapOpen', `data-d="${dayIdx}" data-m="${mi}" data-i2="${ii}"`, 'sm') : ''}</div>`; }).join('');
  const chk = check ? `<button type="button" class="hit" data-a="mealDone" data-m="${mi}" data-d="${dayIdx}" aria-pressed="${done}" aria-label="${L('أكلتها', 'تناولتها', 'Ate it')}" style="width:28px;height:28px;border-radius:8px;border:1.5px solid ${done ? 'var(--acc)' : 'var(--line)'};background:${done ? 'var(--acc)' : 'transparent'};color:var(--accInk);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer">${done ? icon('check', 14, 2.6) : ''}</button>` : '';
  if (done) return `<div class="card tight" style="opacity:.72"><div class="row" style="gap:8px">${chk}<h2 class="grow" style="font-size:15px">${mealName(mi)}</h2><span class="p sm">${L('أكلتها', 'تناولتها', 'Eaten')}</span>${num(fmt(k), 16)}<span class="p xs">${L('سعر', 'سعرة', 'kcal')}</span></div></div>`;
  return `<div class="card${next ? ' hl' : ''}" style="gap:12px">${next ? `<span class="p sm" style="color:var(--accT);font-weight:600">${L('الدور على', 'التالي', 'Up next')}</span>` : ''}<div class="row" style="gap:8px">${chk}<h2 class="grow" style="font-size:16px">${mealName(mi)}</h2>${num(fmt(k), 18)}<span class="p xs">${L('سعر', 'سعرة', 'kcal')}</span></div><div class="divider"></div><div class="col" style="gap:12px">${rows}</div></div>`;
}
// each item is rounded first, as it is shown and logged, so a meal, its items and the log always give the same number
const sumK = l => l.reduce((s, x) => s + Math.round(itemK(x)), 0), sumP = l => l.reduce((s, x) => s + Math.round(itemP(x) * 10) / 10, 0);
const sumM = (l, k) => l.reduce((s, x) => s + itemM(x, k), 0);
const dayTotals = meals => { const all = meals.flat(); return { k: sumK(all), p: Math.round(sumP(all)), c: Math.round(sumM(all, 'c')), f: Math.round(sumM(all, 'f')), fi: Math.round(sumM(all, 'fi') || 0) }; };
route('food', {
  tab: 2, render: () => {
    const t = targets();
    if (hasFood()) return t ? planView(t) : `<h1>${L('التغذية', 'التغذية', 'Nutrition')}</h1>${hero('nutrition', `<h2>${L('محتاجين أرقامك', 'نحتاج أرقامك', 'We need your numbers')}</h2><p class="p sm">${L('محتاجين النوع والوزن والطول والسن عشان نحسب رقمك.', 'نحتاج النوع والوزن والطول والعمر لحساب رقمك.', 'We need your gender, weight, height and age to work out your number.')}</p>${btn(L('اكتب أرقامك', 'أدخل أرقامك', 'Add your numbers'), 'go', 'xs', '', 'data-v="settings/profile"')}`, { h: 200, eager: true })}`;
    // free and workout plan: everything about food is locked (visible, dimmed), except one sample day
    const tgt = `<button type="button" class="card" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><div class="col grow" style="gap:4px">${kicker(L('رقمك اليومي', 'رقمك اليومي', 'Your daily number'), '01')}<div class="row base" style="gap:8px;opacity:.4">${num('– – –', 30)}<span class="p">${L('سعر', 'سعرة', 'kcal')}</span></div><span class="p sm">${L('السعرات والبروتين محسوبين على وزنك وطولك وهدفك.', 'السعرات والبروتين محسوبة على وزنك وطولك وهدفك.', 'Calories and protein worked out from your weight, height and goal.')}</span></div><span style="color:var(--muted)">${icon('lock', 22)}</span></div>${tag(L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'lock', 'lock')}</button>`;
    const sample = planDay(0, SAMPLE_T); const tot = dayTotals(sample);
    const lockedTile = (ic, t2) => `<button class="card tight grow" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text)"><span style="opacity:.5">${icon(ic, 22)}</span><span class="p tx">${t2}</span>${tag(L('باقة الأكل', 'باقة الطعام', 'Food plan'), 'lock', 'lock')}</button>`;
    return `<h1>${L('التغذية', 'التغذية', 'Nutrition')}</h1>${hero('nutrition', `<span class="k">${L('أكل من بلدك', 'طعام من بلدك', 'Food from your region')}</span><h2 style="font-size:18px">${L('كُل صح من غير حرمان', 'كُل جيدًا بلا حرمان', 'Eat well without missing out')}</h2><p class="p sm">${L('قسم الأكل كله في باقة الأكل والباقة الكاملة. شوف يوم نموذج ببلاش.', 'قسم الطعام كله في باقة الطعام والباقة الكاملة. شاهد يومًا نموذجيًا مجانًا.', 'All food features come with the food plan or the full plan. See a free sample day.')}</p>`, { h: 150, eager: true })}${tgt}
<div class="row"><div class="col grow" style="gap:2px">${kicker(L('يوم نموذج ببلاش', 'يوم نموذجي مجانًا', 'Free sample day'), '02')}<p class="p sm">${LF("مثال على {0} سعر و{1} جم بروتين. نظامك في باقة الأكل بيتظبط على رقمك.", "مثال على {0} سعرة و{1} جم بروتين. نظامك في باقة الطعام يُضبط على رقمك.", "Example at {0} kcal and {1} g protein. With the food plan, meals match your own number.", [fmt(SAMPLE_T.kcal), SAMPLE_T.protein])}</p></div>${tag(L('ببلاش', 'مجاني', 'Free'), 'acc')}</div>
${used(sample).map(i => mealCard(sample[i], i, 0)).join('')}
${lockpanel(L('باقي الأيام مقفولة', 'باقي الأيام مقفلة', 'The rest is locked'), L('نظام كامل لكل أيام الأسبوع على رقمك، من أكل منطقتك، وبدائل من نفس الصنف، وقائمة مشتريات، وتسجيل أكلك.', 'نظام كامل لكل أيام الأسبوع على رقمك، من طعام منطقتك، وبدائل من نفس الصنف، وقائمة مشتريات، وتسجيل طعامك.', 'A full week at your number from your region’s food, same-kind swaps, a shopping list and food logging.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'))}
<div class="row" style="gap:8px">${lockedTile('search', L('سجّل أكلك', 'سجّل طعامك', 'Log your food'))}${lockedTile('camera', L('صوّر أكلك', 'صوّر طعامك', 'Snap your food'))}${lockedTile('barcode', L('امسح الباركود', 'امسح الباركود', 'Scan a barcode'))}</div>`;
  }
});
route('sample', {
  full: true, render: () => {
    const t = (hasFood() && targets()) || SAMPLE_T; const s = planDay(0, t); const tot = dayTotals(s);
    return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('يوم نموذج', 'يوم نموذجي', 'Sample day')}</span><span style="width:40px"></span></div>
<p class="p">${LF("{0} سعر · {1} جم بروتين، من أكل منطقتك.", "{0} سعرة · {1} جم بروتين، من طعام منطقتك.", "{0} kcal · {1} g protein, from your region’s food.", [fmt(tot.k), tot.p])}</p>${used(s).map(i => mealCard(s[i], i, 0)).join('')}
<p class="p sm">${L('الكميات تقريبية (المقاس المنزلي)، والقيم من مراجع عالمية.', 'الكميات تقريبية (المقياس المنزلي)، والقيم من مراجع عالمية.', 'Household measures are approximate; values from international references.')}</p>${btn(L('كمّل', 'تابع', 'Continue'), 'back')}`;
  }
});
function planView(t) {
  const sel = V.planDay != null ? V.planDay : weekIndex();
  const names = dayNames(true); const start = new Date(); start.setDate(start.getDate() - weekIndex());
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); const on = i === sel;
    return `<button type="button" data-a="planDay" data-v="${i}" aria-pressed="${on}" class="col" style="flex:1;align-items:center;gap:4px;padding:8px 0;border:none;border-radius:var(--r-sm);cursor:pointer;background:${on ? 'var(--acc)' : 'transparent'};color:${on ? 'var(--accInk)' : 'var(--text)'}"><span style="font-size:12px;opacity:.8">${names[d.getDay()]}</span><span class="num" style="font-size:16px">${d.getDate()}</span></button>`; }).join('');
  const base = planDay(sel, t), meals = planDayWithSwaps(sel, t); const tot = dayTotals(meals), fit = planFit(meals, t);
  const isToday = sel === weekIndex(); const e = eatenToday();
  // today: eaten meals go to the bottom, the next meal comes first
  const eaten = isToday ? ((db.mealDone || {})[dateKey()] || []) : []; const all = used(meals); const order = all.filter(i => !eaten.includes(i)).concat(all.filter(i => eaten.includes(i)));
  return `<div class="row"><h1 class="grow sm">${L('نظام أكلي', 'نظام طعامي', 'My meal plan')}</h1>${ibtn('cart', L('قائمة المشتريات', 'قائمة المشتريات', 'Shopping list'), 'go', 'data-v="shopping"')}${ibtn('calendar', L('سجل الأكل', 'سجل الطعام', 'Food log'), 'go', 'data-v="foodlog"')}${ibtn('plus', L('سجّل أكل', 'سجّل طعامًا', 'Log food'), 'go', 'data-v="logfood"')}${ibtn('gear', L('نظامي', 'نظامي', 'My system'), 'go', 'data-v="mysystem"')}</div>
<div class="row" style="gap:2px">${days}</div><div class="seg" role="group" aria-label="${L('شكل أكلك', 'شكل طعامك', 'Your eating style')}">${['bal', 'high', 'low'].map(k => `<button type="button" class="${dietOf(db.profile) === k ? 'on' : ''}" aria-pressed="${dietOf(db.profile) === k}" data-a="pset" data-f="diet" data-v="${k}">${DIET_NAME[k]()}</button>`).join('')}</div>${mealsRow(t)}${fit.ok ? '' : `<div class="card tight"><p class="p sm">${LF('اليوم ده بعيد شوية عن هدفك في: {0}. ممكن تبدّل صنف يقرّبه.', 'هذا اليوم بعيد قليلًا عن هدفك في: {0}. يمكن استبدال صنف ليقترب.', 'This day is a little off your target for: {0}. Swapping an item can bring it closer.', [[[fit.kcalOk, L('السعرات', 'السعرات', 'calories')], [fit.protOk, L('البروتين', 'البروتين', 'protein')], [fit.carbOk, L('الكارب', 'الكربوهيدرات', 'carbs')], [fit.fatOk, L('الدهون', 'الدهون', 'fat')]].filter(x => !x[0]).map(x => x[1]).join(L('، ', '، ', ', '))])}</p></div>`}${targetCard()}${minorNote(t)}
<div class="card tight"><div class="row" style="gap:12px"><div class="col grow" style="gap:2px"><span class="p sm">${L('هدف اليوم', 'هدف اليوم', 'Target')}</span>${num(fmt(t.kcal), 22)}</div><div class="col grow" style="gap:2px"><span class="p sm">${L('في النظام', 'في النظام', 'In plan')}</span>${num(fmt(tot.k), 20)}</div>${isToday ? `<div class="col grow" style="gap:2px"><span class="p sm">${L('فاضل', 'المتبقي', 'Left')}</span>${num(fmt(Math.max(0, t.kcal - e.k)), 20, 'var(--acc)')}</div>` : ''}</div>
<div class="row" style="gap:12px">${[[L('بروتين', 'بروتين', 'Protein'), tot.p, t.protein], [L('كارب', 'كربوهيدرات', 'Carbs'), tot.c, t.carbs], [L('دهون', 'دهون', 'Fat'), tot.f, t.fat]].map(([a, v, g]) => `<div class="col grow" style="gap:2px"><span class="p sm">${a}</span><span style="white-space:nowrap">${num(v, 18)}<span class="p sm"> / ${g} ${L('جم', 'جم', 'g')}</span></span></div>`).join('')}</div><p class="p xs">${LF('من الكارب {0} جم ألياف (الأفضل حوالي {1} جم في اليوم).', 'من الكربوهيدرات {0} جم ألياف (الأفضل نحو {1} جم في اليوم).', '{0} g of the carbs are fibre (about {1} g a day is best).', [tot.fi, t.fiber])}</p></div>
${db.profile.ramadan ? `<div class="card tight"><div class="row" style="gap:8px">${icon('moon', 18)}<span class="p tx grow">${L('وضع رمضان شغال: نفس السعرات والبروتين على وجبات بين الفطار والسحور، واشرب مية كفاية، واتمرن بعد الفطار بساعة لساعتين.', 'وضع رمضان مفعّل: نفس السعرات والبروتين على وجبات بين الإفطار والسحور، واشرب ماءً كافيًا، وتمرّن بعد الإفطار بساعة إلى ساعتين.', 'Ramadan mode is on: same calories and protein in meals between Iftar and Suhoor; drink enough water; train 1-2 h after Iftar.')}</span></div></div>` : ''}
${order.length && order.every(i => eaten.includes(i)) ? `<div class="card tight"><div class="row" style="gap:12px"><span style="color:var(--accT)">${icon('check', 20, 2.4)}</span><span class="grow" style="font-weight:600">${L('خلّصت وجبات النهارده', 'أكملت وجبات اليوم', "All of today's meals are done")}</span></div></div>` : ''}${order.map(i => mealCard(meals[i], i, sel, { swaps: base, check: isToday, next: isToday && i === order[0] && !eaten.includes(i) })).join('')}
<p class="p sm">${L('دوس ✓ على الوجبة اللي أكلتها تتسجل، أو بدّل أي صنف بصنف من نوعه (بروتين ببروتين، كارب بكارب). باقي اليوم بيتظبط لوحده.', 'اضغط ✓ على الوجبة التي تناولتها لتُسجَّل، أو استبدل أي صنف بصنف من نوعه (بروتين ببروتين، كربوهيدرات بكربوهيدرات). باقي اليوم يُضبط تلقائيًا.', 'Tick a meal you ate to log it, or swap any item for one of its kind (protein for protein, carbs for carbs). The rest of the day adjusts by itself.')}</p>`;
}
act('planDay', el => { V.planDay = Number(el.dataset.v); rerender(); });
act('mealDone', el => {
  const mi = Number(el.dataset.m), d = Number(el.dataset.d); const k = dateKey(); db.mealDone = db.mealDone || {}; const a = db.mealDone[k] = db.mealDone[k] || [];
  const meal = planDayWithSwaps(d, targets())[mi];
  if (a.includes(mi)) { a.splice(a.indexOf(mi), 1); db.flog[k] = (db.flog[k] || []).filter(x => x.meal !== mi); save(); rerender(); return; }
  a.push(mi); meal.forEach(x => logFood({ n: foodName(D.foodById[x.id]), g: x.g, kc: Math.round(itemK(x)), p: Math.round(itemP(x) * 10) / 10, c: Math.round(itemM(x, 'c')), f: Math.round(itemM(x, 'f')), id: x.id, meal: mi }));
  Object.keys(db.mealDone).sort().slice(0, -30).forEach(z => delete db.mealDone[z]); save(); rerender();
});
act('swapOpen', el => {
  const d = Number(el.dataset.d), mi = Number(el.dataset.m), ii = Number(el.dataset.i2);
  const x = planDayWithSwaps(d, targets())[mi][ii], orig = planDay(d, targets())[mi][ii]; const f = D.foodById[x.id];
  if (!orig) return; const list = swapList(orig.id, orig.g).filter(s => s.id !== x.id), keeps = ({ p: L('البدايل بنفس البروتين تقريبًا.', 'البدائل بنفس البروتين تقريبًا.', 'Swaps with about the same protein.'), c: L('البدايل بنفس الكارب تقريبًا.', 'البدائل بنفس الكربوهيدرات تقريبًا.', 'Swaps with about the same carbs.'), f: L('البدايل بنفس الدهون تقريبًا.', 'البدائل بنفس الدهون تقريبًا.', 'Swaps with about the same fat.'), k: L('البدايل بنفس السعرات تقريبًا.', 'البدائل بنفس السعرات تقريبًا.', 'Swaps with about the same calories.') })[MAIN[kindOf(f)]];
  sheet(`<div class="col" style="gap:4px"><h2>${L('بدّل ', 'استبدل ', 'Swap ')}${esc(foodName(f))}</h2><p class="p">${measureText(x)} · ${Math.round(itemK(x))} ${L('سعر', 'سعرة', 'kcal')}. ${keeps} ${L('ولو البديل غيّر حاجة تانية، بنظبط باقي اليوم.', 'وإن غيّر البديل شيئًا آخر، نضبط باقي اليوم.', 'If it changes anything else, we adjust the rest of the day.')}</p></div>
<div class="col" style="gap:8px">${list.map(s => { const sf = D.foodById[s.id]; return `<button type="button" class="opt" data-a="swapPick" data-d="${d}" data-m="${mi}" data-i2="${ii}" data-v="${s.id}"><span class="radio"></span><span class="col grow" style="gap:1px"><span style="font-size:15px;font-weight:600">${esc(foodName(sf))} ${stateTag(sf)}</span><span class="p sm">${measureText(s)}</span><span class="p xs">${LF('بروتين {0} · كارب {1} · دهون {2}', 'بروتين {0} · كربوهيدرات {1} · دهون {2}', 'Protein {0} · Carbs {1} · Fat {2}', [Math.round(s.p), s.c, s.f])}</span></span><span class="num" style="font-size:15px">${s.k}</span></button>`; }).join('') || `<p class="p">${L('مفيش بدايل للصنف ده', 'لا توجد بدائل لهذا الصنف', 'No swaps for this item')}</p>`}</div>
${(db.planSwaps || {})[swapKey(food(), d)] && db.planSwaps[swapKey(food(), d)][mi + '-' + ii] ? btn(L('رجّع الأصلي', 'أعد الأصلي', 'Back to original'), 'swapReset', 'ghost sm', '', `data-d="${d}" data-m="${mi}" data-i2="${ii}"`) : ''}`);
});
// meals of today that are already eaten never change after a swap
const eatenMeals = d => d === weekIndex() ? ((db.mealDone || {})[dateKey()] || []) : [];
function doSwap(el, id) {
  const moved = setSwap(Number(el.dataset.d), Number(el.dataset.m), Number(el.dataset.i2), id, targets(), food(), eatenMeals(Number(el.dataset.d))); save(); closeSheet(); rerender();
  if (!moved.length) return toast(L('اتبدّل، وباقي اليوم زي ما هو', 'تم الاستبدال، وباقي اليوم كما هو', 'Swapped. The rest of the day stays the same'));
  const g = L('جم', 'جم', 'g');
  sheet(`<h2>${L('ظبطنا باقي اليوم', 'ضبطنا باقي اليوم', 'We adjusted the rest of the day')}</h2><p class="p">${L('عشان تفضل على رقمك بعد التبديل، الكميات دي اتغيّرت:', 'لتبقى على رقمك بعد الاستبدال، تغيّرت هذه الكميات:', 'To keep you on your number after the swap, these amounts changed:')}</p><div class="col" style="gap:8px">${moved.map(x => `<div class="row" style="gap:12px"><span class="grow">${esc(foodName(D.foodById[x.id]))}</span><span class="p">${x.from ? LF('من {0} لـ {1} {2}', 'من {0} إلى {1} {2}', '{0} to {1} {2}', [x.from, x.to, g]) : LF('زوّدنا {0} {1}', 'أضفنا {0} {1}', 'Added {0} {1}', [x.to, g])}</span></div>`).join('')}</div>${btn(L('تمام', 'حسنًا', 'OK'), 'swapOk')}`);
}
act('swapPick', el => doSwap(el, el.dataset.v));
act('swapReset', el => doSwap(el, null));
act('swapOk', () => closeSheet());
// ---------------- log food: search (free), photo + barcode (full) ----------------
route('logfood', {
  full: true, render: rest => {
    const m = Number(V.logMode || 0), day = logDay(rest && rest[0]), now = day === dateKey();
    const s = `<div class="seg">${[['search', L('دوّر', 'ابحث', 'Search')], ['camera', L('صوّر', 'صوّر', 'Photo')], ['barcode', L('باركود', 'باركود', 'Barcode')]].map(([ic, t], i) => `<button type="button" class="${i === m ? 'on' : ''}" data-a="logMode" data-v="${i}">${icon(ic, 16)}${t}</button>`).join('')}</div>`;
    const top = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('سجّل أكل', 'سجّل طعامًا', 'Log food')}</span>${ibtn('calendar', L('سجل الأكل', 'سجل الطعام', 'Food log'), 'go', `data-v="foodlog/${day}"`, 'clear')}</div>${now ? '' : `<div class="card tight"><p class="p sm">${LF('بتسجّل في يوم {0}', 'تسجّل في يوم {0}', 'Logging on {0}', [dayName(day)])}</p></div>`}${s}`;
    const e = eatenOn(day);
    const today = e.list.length ? dayList(day, e.list) : emptyState('nutrition', now ? L('لسه ما سجّلتش أكل النهارده', 'لم تسجّل طعامًا اليوم بعد', 'No food logged today') : L('مفيش أكل متسجل في اليوم ده', 'لا يوجد طعام مسجل في هذا اليوم', 'No food logged on this day'), L('دوّر على أي صنف وسجّله في ثواني.', 'ابحث عن أي صنف وسجّله في ثوانٍ.', 'Search any food and log it in seconds.'));
    if (m === 0) {
      if (!FREE_FOOD_LOG_ON() && !hasFood()) return top + lockpanel(L('تسجيل الأكل مع باقة الأكل', 'تسجيل الطعام مع باقة الطعام', 'Food logging comes with the food plan'), '', L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
      const q = (V.fq || '').trim(), max = V.fMore || 30;
      const all = foodsFor(true).filter(f => finds(q, [f.n.eg, f.n.gulf, f.n.en])), res = all.slice(0, max);
      const mine = (db.myFoods || []).filter(f => finds(q, [f.n]));
      return `${top}<label class="row" style="height:48px;border-radius:var(--r-btn);background:var(--s1);border:1px solid var(--line);padding:0 16px;color:var(--muted)">${icon('search', 18)}<input id="fq" type="search" data-i="fq" value="${esc(V.fq || '')}" placeholder="${L('دوّر على أكل', 'ابحث عن طعام', 'Search food')}" style="flex:1;background:none;border:none;color:var(--text);height:100%;outline:none"></label>
<div class="card flat">${mine.map(f => `<button class="item" data-a="myFoodAdd" data-v="${esc(f.id)}"><span class="grow">${esc(f.n)} <span class="p xs">${L('أكلي', 'طعامي', 'Mine')}</span>${alUnknown()}</span><span class="num p" style="font-size:13px">${f.k}/${esc(f.u)}</span></button>`).join('')}${res.map(f => `<button class="item" data-a="foodAdd" data-v="${f.id}"><span class="col grow" style="gap:1px"><span>${esc(foodName(f))} ${stateTag(f)}${alTags(allergiesOf(f.id), maybeOf(f.id))}</span><span class="p sm">${esc(foodMeasure(f))}</span></span><span class="num p" style="font-size:13px">${Math.round(f.k * f.m.g / 100) || Math.round(f.k)}</span></button>`).join('')}${all.length || mine.length ? '' : `<p class="p" style="padding:12px 0">${L('ملقيناش الصنف ده. جرّب اسم تاني، أو ضيفه من عندك.', 'لم نجد هذا الصنف. جرّب اسمًا آخر، أو أضفه بنفسك.', 'We could not find it. Try another name, or add your own.')}</p>`}</div>${all.length > max ? btn(LF('شوف كمان ({0})', 'عرض المزيد ({0})', 'Show more ({0})', [all.length - max]), 'fMore', 'soft sm', 'down') : ''}
${btn(L('ضيف أكل من عندك', 'أضف طعامًا من عندك', 'Add my own food'), 'myFoodNew', 'ghost sm', 'plus')}<h2>${dayName(day)}</h2>${today}`;
    }
    if (!hasFood()) return top + lockpanel(m === 1 ? L('صوّر أكلك', 'صوّر طعامك', 'Snap your food') : L('امسح الباركود', 'امسح الباركود', 'Scan a barcode'), L('مع باقة الأكل: صوّر الأكل اللي برّا نظامك، أو امسح باركود أي منتج.', 'مع باقة الطعام: صوّر الطعام خارج نظامك، أو امسح باركود أي منتج.', 'Food plan: snap food outside your plan, or scan any product barcode.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    if (m === 1) {
      if (!foodAI()) return top + lockpanel(L('صوّر أكلك مع الكوتش الذكي', 'صوّر طعامك مع المدرب الذكي', 'Food photos come with the smart coach'), L('ضيف الكوتش الذكي على باقتك، أو سجّل بالبحث والباركود زي ما انت.', 'أضف المدرب الذكي إلى باقتك، أو سجّل بالبحث والباركود كالمعتاد.', 'Add the smart coach to your plan, or keep logging by search and barcode.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
      if (!AI.photoEndpoint || !feat('photo', true)) return top + `<div class="card"><h2>${L('تصوير الأكل جاي قريب', 'تصوير الطعام قريبًا', 'Food photos coming soon')}</h2><p class="p">${L('لحد ما يشتغل، دوّر على الصنف وسجّله.', 'حتى يعمل، ابحث عن الصنف وسجّله.', 'Until then, search the food and log it.')}</p></div>`;
      return top + photoView();
    }
    const bd = 'BarcodeDetector' in window;
    return top + `<div class="card"><h2>${L('امسح الباركود', 'امسح الباركود', 'Scan a barcode')}</h2>${bd ? `<label class="btn soft" style="cursor:pointer">${icon('camera', 18)}<span>${L('صوّر الباركود', 'صوّر الباركود', 'Photograph the barcode')}</span><input type="file" accept="image/*" capture="environment" data-c="barcodePick" class="sr"></label>` : ''}
<label class="field">${L('أو اكتب الرقم اللي تحت الباركود', 'أو اكتب الرقم أسفل الباركود', 'Or type the number under the barcode')}<input class="input ltr" inputmode="numeric" id="bcIn" placeholder="6221234567890"></label>${btn(L('دوّر', 'ابحث', 'Look up'), 'barcodeLookup', 'sm')}<div id="bcRes"></div><p class="p xs">${L('البيانات من Open Food Facts، اتأكد منها على العلبة.', 'البيانات من Open Food Facts، تأكد منها على العبوة.', 'Data from Open Food Facts; check it against the label.')}</p></div>`;
  }, mount: root => { const q = root.querySelector('#fq'); if (q && V.fqFocus) { q.focus(); V.fqFocus = false; } }
});
act('logMode', el => { V.logMode = Number(el.dataset.v); rerender(); });
let fqT = null; act('fMore', () => { V.fMore = (V.fMore || 30) + 30; rerender(); });
act('fq', el => { V.fq = el.value; V.fMore = 30; clearTimeout(fqT); fqT = setTimeout(() => { V.fqFocus = true; rerender(); }, 250); });
// ---------------- food log: any of the last 60 days, grouped by meal, every item can be changed (full, P2-1) ----------------
const dayName = k => k === dateKey() ? L('النهارده', 'اليوم', 'Today') : k === shiftDay(dateKey(), -1) ? L('إمبارح', 'أمس', 'Yesterday') : fmtDate(new Date(k + 'T12:00'), { weekday: 'long', day: 'numeric', month: 'short' });
const urlDay = () => { const p = parse(); return logDay(p.key === 'logfood' || p.key === 'foodlog' ? p.rest[0] : ''); };
const meals4 = (on = null) => [0, 4, 1, 2, 3].filter(i => on === 'all' || i === on || mealSlots().includes(i)).map(i => [i, mealName(i)]);
const logName = x => (x.id && D.foodById[x.id] ? foodName(D.foodById[x.id]) : '') || x.n; // in the app's language, also after it is changed
function dayList(day, list) {
  return meals4('all').concat([[null, L('من غير وجبة', 'بدون وجبة', 'No meal')]]).map(([i, name]) => { const xs = list.filter(x => mealOf(x) === i); if (!xs.length) return '';
    return `<div class="card flat"><div class="row" style="padding:8px 0 4px"><h2 class="grow" style="font-size:15px">${name}</h2>${num(fmt(xs.reduce((s, x) => s + n(x.kc), 0)), 16)}<span class="p xs">${L('سعر', 'سعرة', 'kcal')}</span></div>${xs.map(x => `<div class="item"><button type="button" class="row grow" data-a="flogEdit" data-v="${x.t}" data-k="${day}" aria-label="${esc(LF('عدّل {0}', 'عدّل {0}', 'Edit {0}', [logName(x)]))}" style="gap:8px;min-height:44px;background:none;border:none;color:var(--text);padding:0;text-align:start;cursor:pointer;font-size:14px"><span class="grow">${esc(logName(x))} <span class="p xs">${x.g ? x.g + ' ' + L('جم', 'جم', 'g') : ''}</span></span><span class="num" style="font-size:14px">${n(x.kc)}</span><span style="color:var(--muted)">${icon('edit', 16)}</span></button>${ibtn('trash', L('امسح', 'احذف', 'Delete'), 'flogDel', `data-v="${x.t}" data-k="${day}"`, 'sm clear')}</div>`).join('')}</div>`; }).join('');
}
route('foodlog', {
  full: true, render: rest => {
    const day = logDay(rest[0]), prev = shiftDay(day, -1), next = shiftDay(day, 1), first = logDay(prev) !== prev, last = day === dateKey();
    const top = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('سجل الأكل', 'سجل الطعام', 'Food log')}</span><span style="width:40px"></span></div>`;
    if (!hasFood()) return top + lockpanel(L('تسجيل الأكل مع باقة الأكل', 'تسجيل الطعام مع باقة الطعام', 'Food logging comes with the food plan'), '', L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    const e = eatenOn(day), cell = (t, v) => `<div class="col grow" style="gap:2px"><span class="p sm">${t}</span>${num(v, 20)}</div>`;
    const week = Array.from({ length: 7 }, (_, i) => shiftDay(dateKey(), -i)).map(k => [k, eatenOn(k)]).filter(x => x[1].list.length);
    return `${top}<div class="row">${ibtn('back', L('اليوم اللي قبله', 'اليوم السابق', 'Previous day'), 'foodDay', `data-v="${prev}"${first ? ' disabled style="opacity:.3"' : ''}`)}<h2 class="grow" style="text-align:center">${dayName(day)}</h2>${ibtn('fwd', L('اليوم اللي بعده', 'اليوم التالي', 'Next day'), 'foodDay', `data-v="${next}"${last ? ' disabled style="opacity:.3"' : ''}`)}</div>
<div class="card tight"><div class="row" style="gap:12px">${cell(L('سعرات', 'سعرات', 'Calories'), fmt(e.k))}${cell(L('بروتين', 'بروتين', 'Protein'), fmt(e.p))}${cell(L('كارب', 'كربوهيدرات', 'Carbs'), fmt(e.c))}${cell(L('دهون', 'دهون', 'Fat'), fmt(e.f))}</div></div>
${e.list.length ? dayList(day, e.list) : emptyState('nutrition', last ? L('لسه ما سجّلتش أكل النهارده', 'لم تسجّل طعامًا اليوم بعد', 'No food logged today') : L('مفيش أكل متسجل في اليوم ده', 'لا يوجد طعام مسجل في هذا اليوم', 'No food logged on this day'), '')}
${btn(L('سجّل أكل', 'سجّل طعامًا', 'Log food'), 'go', '', 'plus', `data-v="logfood/${day}"`)}
${week.length ? `<h2>${L('آخر 7 أيام', 'آخر 7 أيام', 'Last 7 days')}</h2><div class="card flat">${week.map(([k, d]) => `<button class="item" data-a="foodDay" data-v="${k}"><span class="grow">${dayName(k)}</span><span class="p sm">${LF('{0} جم بروتين', '{0} جم بروتين', '{0} g protein', [fmt(d.p)])}</span><span class="num" style="font-size:14px">${fmt(d.k)}</span></button>`).join('')}</div>` : ''}
<p class="p xs">${LF('السجل بيحفظ آخر {0} يوم. دوس على أي صنف تعدّله.', 'يحفظ السجل آخر {0} يومًا. اضغط على أي صنف لتعديله.', 'The log keeps the last {0} days. Tap an item to change it.', [FLOG_DAYS])}</p>`;
  }
});
act('foodDay', el => go('foodlog/' + el.dataset.v, true));
act('flogDel', el => { flogDel(logDay(el.dataset.k), el.dataset.v); rerender(); });
const mealPick = on => `<span class="p sm">${L('الوجبة', 'الوجبة', 'Meal')}</span><div class="row wrap" style="gap:8px" role="group">${meals4(on).map(([i, t]) => `<button type="button" class="chip ${i === on ? 'on' : ''}" aria-pressed="${i === on}" data-ml="${i}">${t}</button>`).join('')}</div>`;
function mealWire(s, on) { let ml = on; s.querySelectorAll('[data-ml]').forEach(b => { b.onclick = () => { ml = Number(b.dataset.ml); s.querySelectorAll('[data-ml]').forEach(z => { z.classList.toggle('on', z === b); z.setAttribute('aria-pressed', z === b); }); }; }); return () => ml; }
act('flogEdit', el => {
  const k = logDay(el.dataset.k), x = eatenOn(k).list.find(z => String(z.t) === el.dataset.v); if (!x) return;
  const s = sheet(`<h2>${esc(logName(x))}</h2>${x.g > 0 ? `<label class="field">${L('الكمية بالجرام', 'الكمية بالجرام', 'Amount in grams')}<input class="input" type="number" inputmode="decimal" id="eG" value="${x.g}"></label>` : `<div class="row" style="gap:8px"><label class="field grow">${L('سعرات', 'سعرات', 'kcal')}<input class="input" type="number" inputmode="decimal" id="eK" value="${n(x.kc)}"></label><label class="field grow">${L('بروتين', 'بروتين', 'Protein')}<input class="input" type="number" inputmode="decimal" id="eP" value="${n(x.p)}"></label></div>`}${mealPick(mealOf(x))}${btn(L('احفظ', 'احفظ', 'Save'), '', '', 'check', 'id="eOk"')}`);
  const ml = mealWire(s, mealOf(x));
  s.querySelector('#eOk').onclick = () => { const ch = { ml: ml() }, val = id => { const v = s.querySelector(id).value; return v === '' ? NaN : Number(v); };
    if (x.g > 0) { ch.g = val('#eG'); if (!(ch.g > 0 && ch.g <= 5000)) return toast(L('اكتب كمية صح', 'أدخل كمية صحيحة', 'Enter a valid amount')); }
    else { ch.kc = Math.round(val('#eK')); ch.p = val('#eP'); if (!(ch.kc >= 0 && ch.kc <= 10000 && ch.p >= 0 && ch.p <= 1000)) return toast(L('اكتب أرقام صح', 'أدخل أرقامًا صحيحة', 'Enter valid numbers')); }
    flogSet(k, x.t, ch); closeSheet(); toast(L('اتعدّل', 'تم التعديل', 'Changed')); rerender(); };
});
// item: { n, id } for a food in the list, { n, r: [kcal, protein, carbs, fat per 100 g] } for the rest
function qtySheet(item, defG, unitLabel) {
  const day = urlDay();
  const s = sheet(`<h2>${esc(item.n)}</h2><label class="field">${L('الكمية بالجرام', 'الكمية بالجرام', 'Amount in grams')}<input class="input" type="number" inputmode="decimal" id="qG" value="${defG}"></label><p class="p sm">${esc(unitLabel)}</p>${mealPick(V.logMeal != null ? V.logMeal : mealNow())}<div class="card tight"><div class="row" id="qOut"></div></div>${btn(L('سجّل', 'سجّل', 'Log'), '', '', 'check', 'id="qOk"')}`);
  const ml = mealWire(s, V.logMeal != null ? V.logMeal : mealNow());
  const upd = () => { const e = foodEntry(item, n(s.querySelector('#qG').value)); s.querySelector('#qOut').innerHTML = `<span class="grow">${num(e.kc, 22)} <span class="p sm">${L('سعر', 'سعرة', 'kcal')}</span></span><span class="p">${L('بروتين ', 'بروتين ', 'Protein ')}${e.p} ${L('جم', 'جم', 'g')}</span>`; };
  s.querySelector('#qG').oninput = upd; upd();
  s.querySelector('#qOk').onclick = () => { const g = n(s.querySelector('#qG').value); if (!(g > 0 && g <= 5000)) return toast(L('اكتب كمية صح', 'أدخل كمية صحيحة', 'Enter a valid amount')); V.logMeal = ml(); logFood(Object.assign(foodEntry(item, g), { ml: ml() }), day); closeSheet(); toast(L('اتسجل', 'تم التسجيل', 'Logged')); rerender(); };
}
act('foodAdd', el => { const f = D.foodById[el.dataset.v]; qtySheet({ n: foodName(f), id: f.id }, f.m.g || 100, foodMeasure(f) + (f.m.g ? ` = ${f.m.g} ${L('جم', 'جم', 'g')}` : '')); });
act('myFoodAdd', el => { const f = (db.myFoods || []).find(x => x.id === el.dataset.v); if (!f) return; qtySheet({ n: f.n, r: [f.k, f.p, f.c, f.f].map(v => n(v) * 100 / f.ug) }, f.ug, `${f.u} = ${f.ug} ${L('جم', 'جم', 'g')}`); });
act('myFoodNew', () => {
  const s = sheet(`<h2>${L('أكل من عندك', 'طعام من عندك', 'My own food')}</h2><p class="p sm">${L('بيتحفظ عندك بس، ومحدش بيشوفه.', 'يُحفظ لديك فقط ولا يراه أحد.', 'Saved privately, only for you.')}</p>
<label class="field">${L('الاسم', 'الاسم', 'Name')}<input class="input" id="mfN"></label><div class="row" style="gap:8px"><label class="field grow">${L('الكمية (جم)', 'الكمية (جم)', 'Serving (g)')}<input class="input" type="number" id="mfG" value="100"></label><label class="field grow">${L('سعرات', 'سعرات', 'kcal')}<input class="input" type="number" id="mfK"></label></div>
<div class="row" style="gap:8px"><label class="field grow">${L('بروتين', 'بروتين', 'Protein')}<input class="input" type="number" id="mfP"></label><label class="field grow">${L('كارب', 'كربوهيدرات', 'Carbs')}<input class="input" type="number" id="mfC"></label><label class="field grow">${L('دهون', 'دهون', 'Fat')}<input class="input" type="number" id="mfF"></label></div>${btn(L('احفظ', 'احفظ', 'Save'), '', '', '', 'id="mfOk"')}`);
  s.querySelector('#mfOk').onclick = () => { const g = id => s.querySelector(id).value; const nm = g('#mfN').trim(); if (!nm || g('#mfK') === '' || !(n(g('#mfK')) >= 0) || !(n(g('#mfG')) > 0)) return toast(L('اكتب الاسم والسعرات', 'اكتب الاسم والسعرات', 'Enter the name and calories'));
    db.myFoods = db.myFoods || []; db.myFoods.push({ id: 'my' + Date.now().toString(36), n: nm.slice(0, 40), ug: n(g('#mfG')), u: n(g('#mfG')) + ' ' + L('جم', 'جم', 'g'), k: n(g('#mfK')), p: n(g('#mfP')), c: n(g('#mfC')), f: n(g('#mfF')) }); save(); closeSheet(); rerender(); };
});
// ---------- food photo (AI): it lists the food and the amounts, the user corrects them, the app adds up and logs ----------
const phSum = l => l.reduce((s, x) => x.r.map((v, i) => s[i] + v * n(x.g) / 100), [0, 0, 0, 0]);
const phTot = l => { const [k, p, c, f] = phSum(l), g = L('جم', 'جم', 'g'); return `<div class="row base" style="gap:8px">${num('≈' + Math.round(k), 26)}<span class="p sm">${L('سعر تقريبًا', 'سعرة تقريبًا', 'kcal, roughly')}</span></div><div class="row wrap" style="gap:8px">${tag(L('بروتين ', 'بروتين ', 'Protein ') + Math.round(p) + ' ' + g)}${tag(L('كارب ', 'كربوهيدرات ', 'Carbs ') + Math.round(c) + ' ' + g)}${tag(L('دهون ', 'دهون ', 'Fat ') + Math.round(f) + ' ' + g)}</div>`; };
const phBad = x => (x.all || []).filter(a => myAllergies().includes(a) || (a === 'dairy' && myAllergies().includes('lactose')));
function photoView() {
  const p = V.phf || (V.phf = {}), left = leftOf('food', PHOTO_PER_DAY), pick = (t, cls) => `<label class="${cls}" style="cursor:pointer;${cls === 'media' ? 'aspect-ratio:4/3;flex-direction:column;gap:8px' : ''}">${icon('camera', cls === 'media' ? 36 : 18)}<span${cls === 'media' ? ' class="p"' : ''}>${t}</span><input type="file" accept="image/*" data-c="photoPick" class="sr" ${left ? '' : 'disabled'}></label>`;
  if (!p.img) return pick(left ? LF('فاضلك {0} صور النهارده', 'متبقٍ لك {0} صور اليوم', '{0} photos left today', [left]) : errText('day'), 'media') + `<p class="p sm">${LF('{0} صور في اليوم. القيم تقريبية وبتراجعها قبل ما تتسجل. الصورة بتتبعت لخدمة ذكاء اصطناعي، وإحنا مش بنحفظها.', '{0} صور يوميًا. القيم تقريبية وتراجعها قبل التسجيل. تُرسل الصورة إلى خدمة ذكاء اصطناعي، ولا نحتفظ بها.', '{0} photos a day. Values are estimates you check before logging. The photo goes to an AI service; we do not keep it.', [PHOTO_PER_DAY])}</p>`;
  const img = `<img src="${p.img}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:var(--r-sm)">`;
  if (!p.items) return img + `<label class="field">${L('اكتب اللي في الطبق عشان الحساب يبقى أدق (اختياري)', 'اكتب ما في الطبق ليكون الحساب أدق (اختياري)', 'Write what is in the dish for a better estimate (optional)')}<textarea class="input" rows="2" maxlength="${FOOD_CHARS}" data-i="phText" placeholder="${L('رز 200 جم، صدر فراخ، سلطة بزيت', 'أرز 200 جم، صدر دجاج، سلطة بزيت', 'Rice 200 g, chicken breast, salad with oil')}" ${p.busy ? 'disabled' : ''}>${esc(p.text || '')}</textarea></label>${p.busy ? '<div class="skel" style="height:120px"></div>' : btn(L('احسب', 'احسب', 'Estimate'), 'phAsk', '', 'spark', left ? '' : 'disabled') + pick(L('صورة تانية', 'صورة أخرى', 'Another photo'), 'btn ghost sm')}<p class="p xs center">${left ? LF('فاضلك {0} صور النهارده', 'متبقٍ لك {0} صور اليوم', '{0} photos left today', [left]) : errText('day')}</p>`;
  const bad = [...new Set(p.items.flatMap(phBad))];
  return img + (bad.length ? `<div class="card tight" style="border:1.5px solid var(--err)"><b style="font-size:14px;color:var(--err)">${LF('خد بالك: ممكن يكون فيه {0}', 'انتبه: قد يحتوي على {0}', 'Careful: it may contain {0}', [bad.map(allergyName).join(isEN() ? ', ' : '، ')])}</b><p class="p sm">${L('انت مسجل حساسية منه. اتأكد من المكونات قبل ما تاكل.', 'لديك حساسية مسجلة منه. تأكد من المكونات قبل الأكل.', 'You have it saved as an allergy. Check the ingredients before eating.')}</p></div>` : myAllergies().length ? `<p class="p xs">${L('الصورة ما بتأكدش إن الأكل خالي من الحساسية. اسأل عن المكونات.', 'لا تؤكد الصورة خلو الطعام من مسببات الحساسية. اسأل عن المكونات.', 'A photo cannot prove a dish is free of allergens. Ask about the ingredients.')}</p>` : '') + `<div class="card" style="gap:12px"><h2>${L('راجع وعدّل', 'راجع وعدّل', 'Check and correct')}</h2>${p.items.map((x, i) => `<div class="row" style="gap:8px"><span class="col grow" style="gap:1px;min-width:0"><input class="input" data-i="phName" data-v="${i}" maxlength="60" value="${esc(x.n)}" aria-label="${L('الاسم', 'الاسم', 'Name')}" style="height:42px;padding:0 12px">${alTag(L('حساسية', 'حساسية', 'Allergy'), phBad(x), true)}</span><input class="input ltr" type="number" inputmode="numeric" min="1" max="3000" data-i="phG" data-v="${i}" value="${x.g}" aria-label="${L('الكمية (جم)', 'الكمية (جم)', 'Serving (g)')}" style="width:84px;height:42px;padding:0 8px;text-align:center"><span class="p xs">${L('جم', 'جم', 'g')}</span>${ibtn('x', L('شيل', 'إزالة', 'Remove'), 'phDel', `data-v="${i}"`)}</div>`).join('')}${p.note ? `<p class="p xs">${esc(p.note)}</p>` : ''}<div id="phTot" class="col" style="gap:8px">${phTot(p.items)}</div>
${btn(L('سجّل', 'سجّل', 'Log'), 'phLog', '', 'check', p.items.length ? '' : 'disabled')}${btn(L('ألغي', 'إلغاء', 'Cancel'), 'phOff', 'ghost sm')}</div>`;
}
act('photoPick', async el => { const f = el.files && el.files[0]; el.value = ''; if (!f) return; try { V.phf = { img: await shrink(f, 1024), text: (V.phf || {}).text || '' }; rerender(); } catch (e) { toast(L('ما قدرناش نفتح الصورة', 'تعذر فتح الصورة', 'Could not open the photo')); } });
act('phText', el => { V.phf.text = el.value; });
act('phName', el => { V.phf.items[Number(el.dataset.v)].n = el.value; });
act('phG', el => { V.phf.items[Number(el.dataset.v)].g = Math.max(0, Math.min(3000, n(el.value))); const t = document.getElementById('phTot'); if (t) t.innerHTML = phTot(V.phf.items); });
act('phDel', el => { V.phf.items.splice(Number(el.dataset.v), 1); rerender(); });
act('phOff', () => { V.phf = null; rerender(); });
act('phAsk', async () => {
  const p = V.phf; if (!p || p.busy) return; p.busy = true; rerender();
  try { const r = await ask('food', { image: p.img, text: (p.text || '').trim().slice(0, FOOD_CHARS), allergies: myAllergies() }, AI.photoEndpoint); p.items = r.items; p.note = r.note || ''; } catch (e) { toast(errText(e.code), 3200); }
  p.busy = false; if (V.phf === p && location.hash.startsWith('#/logfood')) rerender();
});
act('phLog', () => { const p = V.phf, l = p.items.filter(x => n(x.g) > 0); if (!l.length) return toast(L('اكتب كمية صح', 'أدخل كمية صحيحة', 'Enter a valid amount')); const day = urlDay(), ml = V.logMeal != null && mealSlots().includes(V.logMeal) ? V.logMeal : mealNow(); l.forEach(x => logFood(Object.assign(foodEntry({ n: x.n.trim() || L('أكل', 'طعام', 'Food'), r: x.r }, n(x.g)), { ml, ai: 1 }), day)); V.phf = null; toast(L('اتسجل', 'تم التسجيل', 'Logged')); go('today'); });
act('barcodePick', async el => {
  const file = el.files && el.files[0]; if (!file) return;
  try { const bmp = await createImageBitmap(file); const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); const r = await det.detect(bmp); if (r[0]) { document.getElementById('bcIn').value = r[0].rawValue; barcodeLookup(); } else toast(L('مش واضح، قرّب أكتر', 'غير واضح، اقترب أكثر', 'Not clear, get closer')); } catch (e) { toast(L('ما قدرناش نقرا الباركود', 'تعذرت قراءة الباركود', 'Could not read the barcode')); }
});
async function barcodeLookup() {
  const code = (document.getElementById('bcIn').value || '').replace(/\D/g, ''); const box = document.getElementById('bcRes'); if (code.length < 8) return toast(L('الرقم ناقص', 'الرقم ناقص', 'Number too short'));
  box.innerHTML = '<div class="skel" style="height:80px"></div>';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ar,nutriments,serving_quantity,allergens_tags,traces_tags,ingredients_text`); const j = await r.json();
    const p = j.product; const nu = p && p.nutriments; if (!p || !nu || nu['energy-kcal_100g'] == null) throw 0;
    const name = (!isEN() && p.product_name_ar) || p.product_name || code; const per = { k: n(nu['energy-kcal_100g']), p: n(nu.proteins_100g) };
    const al = productAllergies(p), note = alTags(al.contains, al.may) + (al.known ? '' : alUnknown());
    box.innerHTML = `<div class="item"><span class="grow">${esc(name)}${note}</span><span class="num p" style="font-size:13px">${Math.round(per.k)}/100${L('جم', 'جم', 'g')}</span></div>`;
    qtySheet({ n: name, r: [per.k, per.p, n(nu.carbohydrates_100g), n(nu.fat_100g)] }, n(p.serving_quantity) || 100, L('القيم لكل 100 جم من العلبة', 'القيم لكل 100 جم من العبوة', 'Values per 100 g from the label') + (al.contains.length ? '. ' + L('انتبه، فيه حساسية عندك: ', 'انتبه، يحتوي على مسبب حساسية لديك: ', 'Careful, it contains your allergen: ') + al.contains.map(allergyName).join(isEN() ? ', ' : '، ') : al.known || !myAllergies().length ? '' : '. ' + L('مسببات الحساسية مش مكتوبة، اقرا العلبة.', 'مسببات الحساسية غير مذكورة، اقرأ العبوة.', 'Allergens are not listed. Read the pack.')));
  } catch (e) { box.innerHTML = `<p class="p">${L('المنتج مش موجود، سجّله كأكل من عندك.', 'المنتج غير موجود، سجّله كطعام من عندك.', 'Product not found. Add it as your own food.')}</p>`; }
}
act('barcodeLookup', barcodeLookup);
// ---------------- shopping list (full) ----------------
route('shopping', {
  full: true, render: () => {
    const top = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('قائمة المشتريات', 'قائمة المشتريات', 'Shopping list')}</span>${hasFood() ? ibtn('share', L('شارك القائمة', 'شارك القائمة', 'Share list'), 'shopShare') : '<span style="width:40px"></span>'}</div>`;
    if (!hasFood()) return top + lockpanel(L('قائمة المشتريات مع باقة الأكل', 'قائمة المشتريات مع باقة الطعام', 'The shopping list comes with the food plan'), '', L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    const w = V.shopW || 1; const tot = shoppingList(targets(), food(), w); const got = db.shopGot || {};
    const G = { prot: [L('بروتين', 'بروتين', 'Protein'), f => f.g.startsWith('prot_') || ['greek_yogurt', 'quraish', 'cottage', 'egg_white'].includes(f.id)], starch: [L('نشويات', 'نشويات', 'Carbs'), f => f.g === 'starch'], veg: [L('خضار وفاكهة', 'خضار وفاكهة', 'Fruit & veg'), f => f.g === 'veg' || f.g === 'fruit'], other: [L('ألبان وحاجات تانية', 'ألبان وأخرى', 'Dairy & other'), () => true] };
    const used = new Set(); const groups = Object.entries(G).map(([k, [t, fn]]) => { const items = Object.entries(tot).filter(([id]) => !used.has(id) && fn(D.foodById[id])); items.forEach(([id]) => used.add(id)); return [t, items]; }).filter(x => x[1].length);
    const qty = g => g >= 1000 ? fmt(g / 1000, 1) + ' ' + L('كجم', 'كجم', 'kg') : Math.round(g) + ' ' + L('جم', 'جم', 'g');
    return top + `<div class="row" style="gap:8px"><button class="chip ${w === 1 ? 'on' : ''}" data-a="shopW" data-v="1">${L('الأسبوع ده', 'هذا الأسبوع', 'This week')}</button><button class="chip ${w === 2 ? 'on' : ''}" data-a="shopW" data-v="2">${L('أسبوعين', 'أسبوعان', '2 weeks')}</button></div>
${groups.map(([t, items]) => `<div class="card" style="gap:12px"><p class="p sm" style="font-weight:700">${t}</p>${items.map(([id, g]) => { const on = !!got[id]; return `<button class="row" data-a="shopTog" data-v="${id}" aria-pressed="${on}" style="gap:12px;background:none;border:none;color:var(--text);padding:0;cursor:pointer;text-align:start"><span style="width:24px;height:24px;border-radius:8px;border:1.5px solid ${on ? 'var(--acc)' : 'var(--line)'};background:${on ? 'var(--acc)' : 'transparent'};color:var(--accInk);display:flex;align-items:center;justify-content:center">${on ? icon('check', 14, 2.6) : ''}</span><span class="grow" style="font-size:14px;${on ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(foodName(D.foodById[id]))} ${g.raw ? `<span class="p xs">(${L('قبل الطبخ', 'قبل الطبخ', 'before cooking')})</span>` : stateTag(D.foodById[id])}</span><span class="p sm">${qty(g.g)}</span></button>`; }).join('')}</div>`).join('')}
<p class="p xs">${L('الأوزان دي قبل الطبخ، زي ما هتشتريها، وتقريبية.', 'هذه الأوزان قبل الطبخ، كما ستشتريها، وهي تقريبية.', 'These are weights before cooking, as you buy them, and approximate.')}</p>`;
  }
});
act('shopW', el => { V.shopW = Number(el.dataset.v); rerender(); });
act('shopTog', el => { db.shopGot = db.shopGot || {}; db.shopGot[el.dataset.v] = !db.shopGot[el.dataset.v]; save({ local: true }); rerender(); });
act('shopShare', () => { const tot = shoppingList(targets(), food(), V.shopW || 1); const t = Object.entries(tot).map(([id, g]) => `- ${foodName(D.foodById[id])}: ${Math.round(g.g)} ${L('جم', 'جم', 'g')}${g.raw ? ' (' + L('قبل الطبخ', 'قبل الطبخ', 'before cooking') + ')' : ''}`).join('\n'); shareText({ title: L('قائمة المشتريات', 'قائمة المشتريات', 'Shopping list'), text: t }); });
