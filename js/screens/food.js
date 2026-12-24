import { emptyState } from '../fx.js';
import { allergiesOf, allergyName } from '../allergy.js';
import { route, act, go, V, rerender } from '../core.js';
import { db, save, dateKey } from '../store.js';
import { L, LF, food, isEN, lang, dayNames, fmtDate } from '../i18n.js';
import { icon, esc, btn, num, tag, bar, fmt, kicker, ibtn, seg, sheet, closeSheet, toast, lockpanel, hero } from '../ui.js';
import { D, foodsFor, foodName, foodState, foodMeasure } from '../data.js';
import { targets, planDay, planDayWithSwaps, swapList, itemK, itemP, itemM, MEAL_NAMES, shoppingList, weekIndex, eatenToday, logFood, n, swapKey } from '../calc.js';
import { shareText } from '../device.js';
import { hasFull } from '../ent.js';
import { AI, PHOTO_PER_DAY, FREE_FOOD_LOG as FFL_DEFAULT } from '../config.js';
import { feat } from '../remote.js';
const FREE_FOOD_LOG_ON = () => FFL_DEFAULT; // 2.4.0: food logging is full plan only (the old admin switch no longer opens it)
// free users see one sample day built on an example number, so their own number stays in the full plan
const SAMPLE_T = { kcal: 2000, protein: 150 };
const RAMADAN_NAMES = [['السحور', 'السحور', 'Suhoor'], ['الفطار', 'الإفطار', 'Iftar'], ['سناك', 'وجبة خفيفة', 'Snack'], ['عشا خفيف بعد التراويح', 'عشاء خفيف بعد التراويح', 'Light meal after Taraweeh']];
const mealName = i => L(...(db.profile.ramadan ? RAMADAN_NAMES : MEAL_NAMES)[i]);
const measureText = (x) => { const f = D.foodById[x.id]; if (!f || !f.m.g) return `${x.g} ${L('جم', 'جم', 'g')}`; const q = Math.round(x.g / f.m.g * 4) / 4; return `${x.g} ${L('جم', 'جم', 'g')} · ${q === 1 ? '' : fmt(q, 2) + ' × '}${esc(foodMeasure(f))}`; };
function mealCard(meal, mi, dayIdx, { swaps = false, check = false, next = false } = {}) {
  const k = Math.round(meal.reduce((s, x) => s + itemK(x), 0));
  const doneKey = dateKey(); const done = check && (((db.mealDone || {})[doneKey]) || []).includes(mi);
  const rows = meal.map((x, ii) => { const f = D.foodById[x.id];
    return `<div class="row" style="gap:12px"><span class="col grow" style="gap:1px"><span style="font-size:14px">${esc(foodName(f))} <span class="p xs">(${esc(foodState(f))})</span></span><span class="p sm">${measureText(x)}</span></span><span class="num" style="font-size:14px;color:var(--muted)">${Math.round(itemK(x))}</span>${swaps ? ibtn('swap', L('بدّل', 'استبدل', 'Swap'), 'swapOpen', `data-d="${dayIdx}" data-m="${mi}" data-i2="${ii}"`, 'sm') : ''}</div>`; }).join('');
  const chk = check ? `<button type="button" data-a="mealDone" data-m="${mi}" data-d="${dayIdx}" aria-pressed="${done}" aria-label="${L('أكلتها', 'تناولتها', 'Ate it')}" style="width:28px;height:28px;border-radius:8px;border:1.5px solid ${done ? 'var(--acc)' : 'var(--line)'};background:${done ? 'var(--acc)' : 'transparent'};color:var(--accInk);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer">${done ? icon('check', 14, 2.6) : ''}</button>` : '';
  if (done) return `<div class="card tight" style="opacity:.72"><div class="row" style="gap:8px">${chk}<h2 class="grow" style="font-size:15px">${mealName(mi)}</h2><span class="p sm">${L('أكلتها', 'تناولتها', 'Eaten')}</span>${num(fmt(k), 16)}<span class="p xs">${L('سعر', 'سعرة', 'kcal')}</span></div></div>`;
  return `<div class="card${next ? ' hl' : ''}" style="gap:12px">${next ? `<span class="p sm" style="color:var(--acc);font-weight:600">${L('الدور على', 'التالي', 'Up next')}</span>` : ''}<div class="row" style="gap:8px">${chk}<h2 class="grow" style="font-size:16px">${mealName(mi)}</h2>${num(fmt(k), 18)}<span class="p xs">${L('سعر', 'سعرة', 'kcal')}</span></div><div class="divider"></div><div class="col" style="gap:12px">${rows}</div></div>`;
}
const dayTotals = meals => { const all = meals.flat(); return { k: Math.round(all.reduce((s, x) => s + itemK(x), 0)), p: Math.round(all.reduce((s, x) => s + itemP(x), 0)) }; };
route('food', {
  tab: 2, render: () => {
    const t = targets();
    if (hasFull()) return t ? planView(t) : `<h1>${L('التغذية', 'التغذية', 'Nutrition')}</h1>${hero('nutrition', `<h2>${L('محتاجين أرقامك', 'نحتاج أرقامك', 'We need your numbers')}</h2><p class="p sm">${L('اكتب وزنك وطولك وسنك ونحسب رقمك.', 'أدخل وزنك وطولك وعمرك لنحسب رقمك.', 'Add your weight, height and age to get your number.')}</p>${btn(L('اكتب أرقامك', 'أدخل أرقامك', 'Add your numbers'), 'go', 'xs', '', 'data-v="settings/profile"')}`, { h: 200, eager: true })}`;
    // free and workout plan: everything about food is locked (visible, dimmed), except one sample day
    const tgt = `<button type="button" class="card" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text);text-align:start"><div class="row" style="gap:12px"><div class="col grow" style="gap:4px">${kicker(L('رقمك اليومي', 'رقمك اليومي', 'Your daily number'), '01')}<div class="row base" style="gap:8px;opacity:.4">${num('– – –', 30)}<span class="p">${L('سعر', 'سعرة', 'kcal')}</span></div><span class="p sm">${L('السعرات والبروتين محسوبين على وزنك وطولك وهدفك.', 'السعرات والبروتين محسوبة على وزنك وطولك وهدفك.', 'Calories and protein worked out from your weight, height and goal.')}</span></div><span style="color:var(--muted)">${icon('lock', 22)}</span></div>${tag(L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), 'lock', 'lock')}</button>`;
    const sample = planDay(0, SAMPLE_T); const tot = dayTotals(sample);
    const lockedTile = (ic, t2) => `<button class="card tight grow" data-a="go" data-v="plans" style="cursor:pointer;color:var(--text)"><span style="opacity:.5">${icon(ic, 22)}</span><span class="p tx">${t2}</span>${tag(L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'), 'lock', 'lock')}</button>`;
    return `<h1>${L('التغذية', 'التغذية', 'Nutrition')}</h1>${hero('nutrition', `<span class="k">${L('أكل من بلدك', 'طعام من بلدك', 'Food from your region')}</span><h2 style="font-size:18px">${L('كُل صح من غير حرمان', 'كُل جيدًا بلا حرمان', 'Eat well without missing out')}</h2><p class="p sm">${L('قسم الأكل كله في الباقة الكاملة. شوف يوم نموذج ببلاش.', 'قسم الطعام كله في الباقة الكاملة. شاهد يومًا نموذجيًا مجانًا.', 'All food features are in the full plan. See a free sample day.')}</p>`, { h: 150, eager: true })}${tgt}
<div class="row"><div class="col grow" style="gap:2px">${kicker(L('يوم نموذج ببلاش', 'يوم نموذجي مجانًا', 'Free sample day'), '02')}<p class="p sm">${LF("مثال على {0} سعر و{1} جم بروتين. نظامك في الباقة الكاملة بيتظبط على رقمك.", "مثال على {0} سعرة و{1} جم بروتين. نظامك في الباقة الكاملة يُضبط على رقمك.", "Example at {0} kcal and {1} g protein. Your full-plan meals match your own number.", [fmt(SAMPLE_T.kcal), SAMPLE_T.protein])}</p></div>${tag(L('ببلاش', 'مجاني', 'Free'), 'acc')}</div>
${sample.map((m, i) => mealCard(m, i, 0)).join('')}
${lockpanel(L('باقي الأيام مقفولة', 'باقي الأيام مقفلة', 'The rest is locked'), L('نظام كامل لكل أيام الأسبوع على رقمك، من أكل منطقتك، وبدائل بنفس السعرات، وقائمة مشتريات، وتسجيل أكلك.', 'نظام كامل لكل أيام الأسبوع على رقمك، من طعام منطقتك، وبدائل بنفس السعرات، وقائمة مشتريات، وتسجيل طعامك.', 'A full week at your number from your region’s food, same-calorie swaps, a shopping list and food logging.'), L('شوف الباقة الكاملة', 'اطّلع على الباقة الكاملة', 'See the full plan'))}
<div class="row" style="gap:8px">${lockedTile('search', L('سجّل أكلك', 'سجّل طعامك', 'Log your food'))}${lockedTile('camera', L('صوّر أكلك', 'صوّر طعامك', 'Snap your food'))}${lockedTile('barcode', L('امسح الباركود', 'امسح الباركود', 'Scan a barcode'))}</div>`;
  }
});
route('sample', {
  full: true, render: () => {
    const t = (hasFull() && targets()) || SAMPLE_T; const s = planDay(0, t); const tot = dayTotals(s);
    return `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('يوم نموذج', 'يوم نموذجي', 'Sample day')}</span><span style="width:40px"></span></div>
<p class="p">${LF("{0} سعر · {1} جم بروتين، من أكل منطقتك.", "{0} سعرة · {1} جم بروتين، من طعام منطقتك.", "{0} kcal · {1} g protein, from your region’s food.", [fmt(tot.k), tot.p])}</p>${s.map((m, i) => mealCard(m, i, 0)).join('')}
<p class="p sm">${L('الكميات تقريبية (المقاس المنزلي)، والقيم من مراجع عالمية.', 'الكميات تقريبية (المقياس المنزلي)، والقيم من مراجع عالمية.', 'Household measures are approximate; values from international references.')}</p>${btn(L('كمّل', 'تابع', 'Continue'), 'back')}`;
  }
});
function planView(t) {
  const sel = V.planDay != null ? V.planDay : weekIndex();
  const names = dayNames(true); const start = new Date(); start.setDate(start.getDate() - weekIndex());
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); const on = i === sel;
    return `<button type="button" data-a="planDay" data-v="${i}" aria-pressed="${on}" class="col" style="flex:1;align-items:center;gap:4px;padding:8px 0;border:none;border-radius:var(--r-sm);cursor:pointer;background:${on ? 'var(--acc)' : 'transparent'};color:${on ? 'var(--accInk)' : 'var(--text)'}"><span style="font-size:10px;opacity:.8">${names[d.getDay()]}</span><span class="num" style="font-size:16px">${d.getDate()}</span></button>`; }).join('');
  const meals = planDayWithSwaps(sel, t); const tot = dayTotals(meals);
  const isToday = sel === weekIndex(); const e = eatenToday();
  // today: eaten meals go to the bottom, the next meal comes first
  const eaten = isToday ? ((db.mealDone || {})[dateKey()] || []) : []; const all = meals.map((m, i) => i); const order = all.filter(i => !eaten.includes(i)).concat(all.filter(i => eaten.includes(i)));
  return `<div class="row"><h1 class="grow sm">${L('نظام أكلي', 'نظام طعامي', 'My meal plan')}</h1>${ibtn('cart', L('قائمة المشتريات', 'قائمة المشتريات', 'Shopping list'), 'go', 'data-v="shopping"')}${ibtn('plus', L('سجّل أكل', 'سجّل طعامًا', 'Log food'), 'go', 'data-v="logfood"')}</div>
<div class="row" style="gap:2px">${days}</div>
<div class="card tight"><div class="row" style="gap:12px"><div class="col grow" style="gap:2px"><span class="p sm">${L('هدف اليوم', 'هدف اليوم', 'Target')}</span>${num(fmt(t.kcal), 22)}</div><div class="col grow" style="gap:2px"><span class="p sm">${L('في النظام', 'في النظام', 'In plan')}</span>${num(fmt(tot.k), 20)}</div><div class="col grow" style="gap:2px"><span class="p sm">${L('بروتين', 'بروتين', 'Protein')}</span>${num(tot.p + ' ' + L('جم', 'جم', 'g'), 20)}</div>${isToday ? `<div class="col grow" style="gap:2px"><span class="p sm">${L('فاضل', 'المتبقي', 'Left')}</span>${num(fmt(Math.max(0, t.kcal - e.k)), 20, 'var(--acc)')}</div>` : ''}</div></div>
${db.profile.ramadan ? `<div class="card tight"><div class="row" style="gap:8px">${icon('moon', 18)}<span class="p tx grow">${L('وضع رمضان شغال: نفس السعرات والبروتين على 4 وجبات، واشرب مية بين الفطار والسحور، واتمرن بعد الفطار بساعة لساعتين.', 'وضع رمضان مفعّل: نفس السعرات والبروتين على 4 وجبات، واشرب الماء بين الإفطار والسحور، وتمرّن بعد الإفطار بساعة إلى ساعتين.', 'Ramadan mode is on: same calories and protein over 4 meals; drink water between Iftar and Suhoor; train 1-2 h after Iftar.')}</span></div></div>` : ''}
${order.length && order.every(i => eaten.includes(i)) ? `<div class="card tight"><div class="row" style="gap:12px"><span style="color:var(--acc)">${icon('check', 20, 2.4)}</span><span class="grow" style="font-weight:600">${L('خلّصت وجبات النهارده', 'أكملت وجبات اليوم', "All of today's meals are done")}</span></div></div>` : ''}${order.map(i => mealCard(meals[i], i, sel, { swaps: true, check: isToday, next: isToday && i === order[0] && !eaten.includes(i) })).join('')}
<p class="p sm">${L('دوس ✓ على الوجبة اللي أكلتها تتسجل، أو بدّل أي صنف بصنف من نفس المجموعة وبنفس السعرات.', 'اضغط ✓ على الوجبة التي تناولتها لتُسجَّل، أو استبدل أي صنف بصنف من نفس المجموعة وبنفس السعرات.', 'Tick a meal you ate to log it, or swap any item for one from the same group at the same calories.')}</p>`;
}
act('planDay', el => { V.planDay = Number(el.dataset.v); rerender(); });
act('mealDone', el => {
  const mi = Number(el.dataset.m), d = Number(el.dataset.d); const k = dateKey(); db.mealDone = db.mealDone || {}; const a = db.mealDone[k] = db.mealDone[k] || [];
  const meal = planDayWithSwaps(d, targets())[mi];
  if (a.includes(mi)) { a.splice(a.indexOf(mi), 1); db.flog[k] = (db.flog[k] || []).filter(x => x.meal !== mi); save(); rerender(); return; }
  a.push(mi); meal.forEach(x => logFood({ n: foodName(D.foodById[x.id]), g: x.g, kc: Math.round(itemK(x)), p: Math.round(itemP(x) * 10) / 10, c: Math.round(itemM(x, 'c')), f: Math.round(itemM(x, 'f')), meal: mi }));
  Object.keys(db.mealDone).sort().slice(0, -30).forEach(z => delete db.mealDone[z]); save(); rerender();
});
act('swapOpen', el => {
  const d = Number(el.dataset.d), mi = Number(el.dataset.m), ii = Number(el.dataset.i2);
  const x = planDayWithSwaps(d, targets())[mi][ii]; const f = D.foodById[x.id];
  const list = swapList(x.id, x.g).slice(0, 12);
  sheet(`<div class="col" style="gap:4px"><h2>${L('بدّل ', 'استبدل ', 'Swap ')}${esc(foodName(f))}</h2><p class="p">${measureText(x)} · ${Math.round(itemK(x))} ${L('سعر', 'سعرة', 'kcal')}. ${L('البدايل من نفس المجموعة وبنفس السعرات تقريبًا.', 'البدائل من نفس المجموعة وبنفس السعرات تقريبًا.', 'Swaps from the same group at about the same calories.')}</p></div>
<div class="col" style="gap:8px">${list.map(s => { const sf = D.foodById[s.id]; return `<button type="button" class="opt" data-a="swapPick" data-d="${d}" data-m="${mi}" data-i2="${ii}" data-v="${s.id}" data-g="${s.g}"><span class="radio"></span><span class="col grow" style="gap:1px"><span style="font-size:15px;font-weight:600">${esc(foodName(sf))} <span class="p xs">(${esc(foodState(sf))})</span></span><span class="p sm">${measureText(s)} · ${L('بروتين ', 'بروتين ', 'protein ')}${s.p} ${L('جم', 'جم', 'g')}</span></span><span class="num" style="font-size:15px">${s.k}</span></button>`; }).join('') || `<p class="p">${L('مفيش بدايل للصنف ده', 'لا توجد بدائل لهذا الصنف', 'No swaps for this item')}</p>`}</div>
${(db.planSwaps || {})[swapKey(food(), d)] && db.planSwaps[swapKey(food(), d)][mi + '-' + ii] ? btn(L('رجّع الأصلي', 'أعد الأصلي', 'Back to original'), 'swapReset', 'ghost sm', '', `data-d="${d}" data-m="${mi}" data-i2="${ii}"`) : ''}`);
});
act('swapPick', el => { const key = swapKey(food(), Number(el.dataset.d)); db.planSwaps = db.planSwaps || {}; (db.planSwaps[key] = db.planSwaps[key] || {})[el.dataset.m + '-' + el.dataset.i2] = { id: el.dataset.v, g: Number(el.dataset.g) }; save(); closeSheet(); rerender(); });
act('swapReset', el => { const key = swapKey(food(), Number(el.dataset.d)); delete db.planSwaps[key][el.dataset.m + '-' + el.dataset.i2]; save(); closeSheet(); rerender(); });
// ---------------- log food: search (free), photo + barcode (full) ----------------
route('logfood', {
  full: true, render: () => {
    const m = Number(V.logMode || 0);
    const s = `<div class="seg">${[['search', L('دوّر', 'ابحث', 'Search')], ['camera', L('صوّر', 'صوّر', 'Photo')], ['barcode', L('باركود', 'باركود', 'Barcode')]].map(([ic, t], i) => `<button type="button" class="${i === m ? 'on' : ''}" data-a="logMode" data-v="${i}">${icon(ic, 16)}${t}</button>`).join('')}</div>`;
    const top = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('سجّل أكل', 'سجّل طعامًا', 'Log food')}</span><span style="width:40px"></span></div>${s}`;
    const e = eatenToday();
    const today = e.list.length ? `<div class="card flat">${e.list.slice().reverse().slice(0, 12).map((x, i) => `<div class="item"><span class="grow">${esc(x.n)} <span class="p xs">${x.g ? x.g + ' ' + L('جم', 'جم', 'g') : ''}</span></span><span class="num" style="font-size:14px">${x.kc}</span>${ibtn('trash', L('امسح', 'احذف', 'Delete'), 'flogDel', `data-v="${x.t}"`, 'sm clear')}</div>`).join('')}</div>` : emptyState('nutrition', L('لسه ما سجّلتش أكل النهارده', 'لم تسجّل طعامًا اليوم بعد', 'No food logged today'), L('دوّر على أي صنف تحت وسجّله في ثواني.', 'ابحث عن أي صنف بالأسفل وسجّله في ثوانٍ.', 'Search any food below and log it in seconds.'));
    if (m === 0) {
      if (!FREE_FOOD_LOG_ON() && !hasFull()) return top + lockpanel(L('تسجيل الأكل مع الباقة الكاملة', 'تسجيل الطعام مع الباقة الكاملة', 'Food logging is in the full plan'), '', L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
      const q = (V.fq || '').trim().toLowerCase();
      const res = foodsFor(true).filter(f => !q || [f.n.eg, f.n.gulf, f.n.en].some(z => String(z).toLowerCase().includes(q))).slice(0, 30);
      const mine = (db.myFoods || []).filter(f => !q || f.n.toLowerCase().includes(q));
      return `${top}<label class="row" style="height:48px;border-radius:var(--r-btn);background:var(--s1);border:1px solid var(--line);padding:0 16px;color:var(--muted)">${icon('search', 18)}<input id="fq" type="search" data-i="fq" value="${esc(V.fq || '')}" placeholder="${L('دوّر على أكل', 'ابحث عن طعام', 'Search food')}" style="flex:1;background:none;border:none;color:var(--text);height:100%;outline:none"></label>
<div class="card flat">${mine.map(f => `<button class="item" data-a="myFoodAdd" data-v="${esc(f.id)}"><span class="grow">${esc(f.n)} <span class="p xs">${L('أكلي', 'طعامي', 'Mine')}</span></span><span class="num p" style="font-size:13px">${f.k}/${esc(f.u)}</span></button>`).join('')}${res.map(f => `<button class="item" data-a="foodAdd" data-v="${f.id}"><span class="col grow" style="gap:1px"><span>${esc(foodName(f))} <span class="p xs">(${esc(foodState(f))})</span>${allergiesOf(f.id).length ? ` <span class="tag" style="color:var(--err)">${L('حساسية', 'حساسية', 'Allergy')}: ${allergiesOf(f.id).map(allergyName).join('، ')}</span>` : ''}</span><span class="p sm">${esc(foodMeasure(f))}</span></span><span class="num p" style="font-size:13px">${Math.round(f.k * f.m.g / 100) || Math.round(f.k)}</span></button>`).join('')}</div>
${btn(L('ضيف أكل من عندك', 'أضف طعامًا من عندك', 'Add my own food'), 'myFoodNew', 'ghost sm', 'plus')}${today ? `<h2>${L('النهارده', 'اليوم', 'Today')}</h2>${today}` : ''}`;
    }
    if (!hasFull()) return top + lockpanel(m === 1 ? L('صوّر أكلك', 'صوّر طعامك', 'Snap your food') : L('امسح الباركود', 'امسح الباركود', 'Scan a barcode'), L('مع الباقة الكاملة: صوّر الأكل اللي برّا نظامك، أو امسح باركود أي منتج.', 'مع الباقة الكاملة: صوّر الطعام خارج نظامك، أو امسح باركود أي منتج.', 'Full plan: snap food outside your plan, or scan any product barcode.'), L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    if (m === 1) {
      const used = ((db.photoUse || {})[dateKey()] || 0); const left = Math.max(0, PHOTO_PER_DAY - used);
      if (!AI.photoEndpoint || !feat('photo', true)) return top + `<div class="card"><h2>${L('تصوير الأكل جاي قريب', 'تصوير الطعام قريبًا', 'Food photos coming soon')}</h2><p class="p">${L('لحد ما يشتغل، دوّر على الصنف وسجّله.', 'حتى يعمل، ابحث عن الصنف وسجّله.', 'Until then, search the food and log it.')}</p></div>`;
      return top + `<label class="media" style="aspect-ratio:4/3;cursor:pointer;flex-direction:column;gap:8px">${icon('camera', 36)}<span class="p">${LF("فاضلك {0} صور النهارده", "متبقٍ لك {0} صور اليوم", "{0} photos left today", [left])}</span><input type="file" accept="image/*" capture="environment" data-c="photoPick" class="sr" ${left ? '' : 'disabled'}></label><div id="photoRes"></div><p class="p sm">${LF("التصوير للأكل اللي برّا نظامك بس، {0} صور في اليوم. القيم تقريبية وتقدر تعدّلها.", "التصوير للطعام خارج نظامك فقط، {0} صور يوميًا. القيم تقريبية ويمكنك تعديلها.", "Photos are for food outside your plan, {0} a day. Values are estimates you can edit.", [PHOTO_PER_DAY])}</p>`;
    }
    const bd = 'BarcodeDetector' in window;
    return top + `<div class="card"><h2>${L('امسح الباركود', 'امسح الباركود', 'Scan a barcode')}</h2>${bd ? `<label class="btn soft" style="cursor:pointer">${icon('camera', 18)}<span>${L('صوّر الباركود', 'صوّر الباركود', 'Photograph the barcode')}</span><input type="file" accept="image/*" capture="environment" data-c="barcodePick" class="sr"></label>` : ''}
<label class="field">${L('أو اكتب الرقم اللي تحت الباركود', 'أو اكتب الرقم أسفل الباركود', 'Or type the number under the barcode')}<input class="input ltr" inputmode="numeric" id="bcIn" placeholder="6221234567890"></label>${btn(L('دوّر', 'ابحث', 'Look up'), 'barcodeLookup', 'sm')}<div id="bcRes"></div><p class="p xs">${L('البيانات من Open Food Facts، اتأكد منها على العلبة.', 'البيانات من Open Food Facts، تأكد منها على العبوة.', 'Data from Open Food Facts; check it against the label.')}</p></div>`;
  }, mount: root => { const q = root.querySelector('#fq'); if (q && V.fqFocus) { q.focus(); V.fqFocus = false; } }
});
act('logMode', el => { V.logMode = Number(el.dataset.v); rerender(); });
let fqT = null; act('fq', el => { V.fq = el.value; clearTimeout(fqT); fqT = setTimeout(() => { V.fqFocus = true; rerender(); }, 250); });
act('flogDel', el => { const k = dateKey(); const x = (db.flog[k] || []).find(z => String(z.t) === el.dataset.v); db.flog[k] = (db.flog[k] || []).filter(z => z !== x);
  if (x && x.meal != null && !db.flog[k].some(z => z.meal === x.meal) && db.mealDone && db.mealDone[k]) db.mealDone[k] = db.mealDone[k].filter(m => m !== x.meal); // the whole meal was deleted: it is not ticked any more
  save(); rerender(); });
function qtySheet(title, per100, defG, unitLabel, onAdd) {
  const s = sheet(`<h2>${esc(title)}</h2><label class="field">${L('الكمية بالجرام', 'الكمية بالجرام', 'Amount in grams')}<input class="input" type="number" inputmode="decimal" id="qG" value="${defG}"></label><p class="p sm">${esc(unitLabel)}</p><div class="card tight"><div class="row" id="qOut"></div></div>${btn(L('سجّل', 'سجّل', 'Log'), '', '', 'check', 'id="qOk"')}`);
  const upd = () => { const g = n(s.querySelector('#qG').value); s.querySelector('#qOut').innerHTML = `<span class="grow">${num(Math.round(per100.k * g / 100), 22)} <span class="p sm">${L('سعر', 'سعرة', 'kcal')}</span></span><span class="p">${L('بروتين ', 'بروتين ', 'Protein ')}${Math.round(per100.p * g / 10) / 10} ${L('جم', 'جم', 'g')}</span>`; };
  s.querySelector('#qG').oninput = upd; upd();
  s.querySelector('#qOk').onclick = () => { const g = n(s.querySelector('#qG').value); if (!(g > 0 && g <= 5000)) return toast(L('اكتب كمية صح', 'أدخل كمية صحيحة', 'Enter a valid amount')); onAdd(g); closeSheet(); toast(L('اتسجل', 'تم التسجيل', 'Logged')); rerender(); };
}
act('foodAdd', el => { const f = D.foodById[el.dataset.v]; qtySheet(foodName(f), f, f.m.g || 100, foodMeasure(f) + (f.m.g ? ` = ${f.m.g} ${L('جم', 'جم', 'g')}` : ''), g => logFood({ n: foodName(f), g, kc: Math.round(f.k * g / 100), p: Math.round(f.p * g / 10) / 10, c: Math.round(f.c * g / 100), f: Math.round(f.f * g / 100) })); });
act('myFoodAdd', el => { const f = (db.myFoods || []).find(x => x.id === el.dataset.v); if (!f) return; const per = { k: f.k / f.ug * 100, p: f.p / f.ug * 100 }; qtySheet(f.n, per, f.ug, `${f.u} = ${f.ug} ${L('جم', 'جم', 'g')}`, g => logFood({ n: f.n, g, kc: Math.round(per.k * g / 100), p: Math.round(per.p * g / 10) / 10, c: Math.round((f.c || 0) / f.ug * g), f: Math.round((f.f || 0) / f.ug * g) })); });
act('myFoodNew', () => {
  const s = sheet(`<h2>${L('أكل من عندك', 'طعام من عندك', 'My own food')}</h2><p class="p sm">${L('بيتحفظ عندك بس، ومحدش بيشوفه.', 'يُحفظ لديك فقط ولا يراه أحد.', 'Saved privately, only for you.')}</p>
<label class="field">${L('الاسم', 'الاسم', 'Name')}<input class="input" id="mfN"></label><div class="row" style="gap:8px"><label class="field grow">${L('الكمية (جم)', 'الكمية (جم)', 'Serving (g)')}<input class="input" type="number" id="mfG" value="100"></label><label class="field grow">${L('سعرات', 'سعرات', 'kcal')}<input class="input" type="number" id="mfK"></label></div>
<div class="row" style="gap:8px"><label class="field grow">${L('بروتين', 'بروتين', 'Protein')}<input class="input" type="number" id="mfP"></label><label class="field grow">${L('كارب', 'كربوهيدرات', 'Carbs')}<input class="input" type="number" id="mfC"></label><label class="field grow">${L('دهون', 'دهون', 'Fat')}<input class="input" type="number" id="mfF"></label></div>${btn(L('احفظ', 'احفظ', 'Save'), '', '', '', 'id="mfOk"')}`);
  s.querySelector('#mfOk').onclick = () => { const g = id => s.querySelector(id).value; const nm = g('#mfN').trim(); if (!nm || g('#mfK') === '' || !(n(g('#mfK')) >= 0) || !(n(g('#mfG')) > 0)) return toast(L('اكتب الاسم والسعرات', 'اكتب الاسم والسعرات', 'Enter the name and calories'));
    db.myFoods = db.myFoods || []; db.myFoods.push({ id: 'my' + Date.now().toString(36), n: nm.slice(0, 40), ug: n(g('#mfG')), u: n(g('#mfG')) + ' ' + L('جم', 'جم', 'g'), k: n(g('#mfK')), p: n(g('#mfP')), c: n(g('#mfC')), f: n(g('#mfF')) }); save(); closeSheet(); rerender(); };
});
act('photoPick', async el => {
  const file = el.files && el.files[0]; if (!file || !AI.photoEndpoint) return; const box = document.getElementById('photoRes'); box.innerHTML = '<div class="skel" style="height:120px"></div>';
  try {
    const fd = new FormData(); fd.append('image', file); fd.append('lang', lang());
    let headers = {}; try { const u = window.firebase && window.firebase.auth().currentUser; if (u) headers.Authorization = 'Bearer ' + await u.getIdToken(); } catch (e) { }
    const r = await fetch(AI.photoEndpoint, { method: 'POST', body: fd, headers }); if (!r.ok) throw 0; const j = await r.json();
    const k = dateKey(); db.photoUse = { [k]: ((db.photoUse || {})[k] || 0) + 1 }; save();
    box.innerHTML = `<div class="card"><div class="row"><div class="col grow" style="gap:2px"><span class="p sm">${L('تقدير من الصورة', 'تقدير من الصورة', 'Photo estimate')}</span><h2>${esc(j.name)}</h2></div><div class="col" style="align-items:center">${num(Math.round(j.kcal), 26)}<span class="p xs">${L('سعر تقريبًا', 'سعرة تقريبًا', 'kcal approx.')}</span></div></div><div class="row wrap" style="gap:8px">${tag(L('بروتين ', 'بروتين ', 'Protein ') + Math.round(j.p) + ' ' + L('جم', 'جم', 'g'))}${tag(L('كارب ', 'كربوهيدرات ', 'Carbs ') + Math.round(j.c) + ' ' + L('جم', 'جم', 'g'))}${tag(L('دهون ', 'دهون ', 'Fat ') + Math.round(j.f) + ' ' + L('جم', 'جم', 'g'))}</div><button class="btn" id="phOk">${L('سجّل', 'سجّل', 'Log')}</button></div>`;
    box.querySelector('#phOk').onclick = () => { logFood({ n: j.name, kc: Math.round(j.kcal), p: Math.round(j.p), c: Math.round(j.c), f: Math.round(j.f) }); toast(L('اتسجل', 'تم التسجيل', 'Logged')); go('today'); };
  } catch (e) { box.innerHTML = `<p class="p err">${L('ما قدرناش نقرا الصورة، جرّب تاني.', 'تعذرت قراءة الصورة، حاول مجددًا.', 'Could not read the photo. Try again.')}</p>`; }
});
act('barcodePick', async el => {
  const file = el.files && el.files[0]; if (!file) return;
  try { const bmp = await createImageBitmap(file); const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); const r = await det.detect(bmp); if (r[0]) { document.getElementById('bcIn').value = r[0].rawValue; barcodeLookup(); } else toast(L('مش واضح، قرّب أكتر', 'غير واضح، اقترب أكثر', 'Not clear, get closer')); } catch (e) { toast(L('ما قدرناش نقرا الباركود', 'تعذرت قراءة الباركود', 'Could not read the barcode')); }
});
async function barcodeLookup() {
  const code = (document.getElementById('bcIn').value || '').replace(/\D/g, ''); const box = document.getElementById('bcRes'); if (code.length < 8) return toast(L('الرقم ناقص', 'الرقم ناقص', 'Number too short'));
  box.innerHTML = '<div class="skel" style="height:80px"></div>';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ar,nutriments,serving_quantity`); const j = await r.json();
    const p = j.product; const nu = p && p.nutriments; if (!p || !nu || nu['energy-kcal_100g'] == null) throw 0;
    const name = (!isEN() && p.product_name_ar) || p.product_name || code; const per = { k: n(nu['energy-kcal_100g']), p: n(nu.proteins_100g) };
    box.innerHTML = `<div class="item"><span class="grow">${esc(name)}</span><span class="num p" style="font-size:13px">${Math.round(per.k)}/100${L('جم', 'جم', 'g')}</span></div>`;
    qtySheet(name, per, n(p.serving_quantity) || 100, L('القيم لكل 100 جم من العلبة', 'القيم لكل 100 جم من العبوة', 'Values per 100 g from the label'), g => logFood({ n: name, g, kc: Math.round(per.k * g / 100), p: Math.round(per.p * g / 10) / 10, c: Math.round(n(nu.carbohydrates_100g) * g / 100), f: Math.round(n(nu.fat_100g) * g / 100) }));
  } catch (e) { box.innerHTML = `<p class="p">${L('المنتج مش موجود، سجّله كأكل من عندك.', 'المنتج غير موجود، سجّله كطعام من عندك.', 'Product not found. Add it as your own food.')}</p>`; }
}
act('barcodeLookup', barcodeLookup);
// ---------------- shopping list (full) ----------------
route('shopping', {
  full: true, render: () => {
    const top = `<div class="topbar"><button class="ibtn clear" data-a="back" aria-label="${L('رجوع', 'رجوع', 'Back')}">${icon('back', 20)}</button><span class="t">${L('قائمة المشتريات', 'قائمة المشتريات', 'Shopping list')}</span>${hasFull() ? ibtn('share', L('شارك القائمة', 'شارك القائمة', 'Share list'), 'shopShare') : '<span style="width:40px"></span>'}</div>`;
    if (!hasFull()) return top + lockpanel(L('قائمة المشتريات مع الباقة الكاملة', 'قائمة المشتريات مع الباقة الكاملة', 'Shopping list is in the full plan'), '', L('شوف الباقات', 'اطّلع على الباقات', 'See plans'));
    const w = V.shopW || 1; const tot = shoppingList(targets(), food(), w); const got = db.shopGot || {};
    const G = { prot: [L('بروتين', 'بروتين', 'Protein'), f => f.g.startsWith('prot_') || ['greek_yogurt', 'quraish', 'cottage', 'egg_white'].includes(f.id)], starch: [L('نشويات', 'نشويات', 'Carbs'), f => f.g === 'starch'], veg: [L('خضار وفاكهة', 'خضار وفاكهة', 'Fruit & veg'), f => f.g === 'veg' || f.g === 'fruit'], other: [L('ألبان وحاجات تانية', 'ألبان وأخرى', 'Dairy & other'), () => true] };
    const used = new Set(); const groups = Object.entries(G).map(([k, [t, fn]]) => { const items = Object.entries(tot).filter(([id]) => !used.has(id) && fn(D.foodById[id])); items.forEach(([id]) => used.add(id)); return [t, items]; }).filter(x => x[1].length);
    const qty = g => g >= 1000 ? fmt(g / 1000, 1) + ' ' + L('كجم', 'كجم', 'kg') : Math.round(g) + ' ' + L('جم', 'جم', 'g');
    return top + `<div class="row" style="gap:8px"><button class="chip ${w === 1 ? 'on' : ''}" data-a="shopW" data-v="1">${L('الأسبوع ده', 'هذا الأسبوع', 'This week')}</button><button class="chip ${w === 2 ? 'on' : ''}" data-a="shopW" data-v="2">${L('أسبوعين', 'أسبوعان', '2 weeks')}</button></div>
${groups.map(([t, items]) => `<div class="card" style="gap:12px"><p class="p sm" style="font-weight:700">${t}</p>${items.map(([id, g]) => { const on = !!got[id]; return `<button class="row" data-a="shopTog" data-v="${id}" aria-pressed="${on}" style="gap:12px;background:none;border:none;color:var(--text);padding:0;cursor:pointer;text-align:start"><span style="width:24px;height:24px;border-radius:8px;border:1.5px solid ${on ? 'var(--acc)' : 'var(--line)'};background:${on ? 'var(--acc)' : 'transparent'};color:var(--accInk);display:flex;align-items:center;justify-content:center">${on ? icon('check', 14, 2.6) : ''}</span><span class="grow" style="font-size:14px;${on ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(foodName(D.foodById[id]))}</span><span class="p sm">${qty(g)}</span></button>`; }).join('')}</div>`).join('')}
<p class="p xs">${L('الكميات بوزن الأكل زي ما هو مكتوب في النظام (نيّ أو مطبوخ).', 'الكميات بوزن الطعام كما هو مكتوب في النظام (نيء أو مطبوخ).', 'Amounts are as listed in the plan (raw or cooked).')}</p>`;
  }
});
act('shopW', el => { V.shopW = Number(el.dataset.v); rerender(); });
act('shopTog', el => { db.shopGot = db.shopGot || {}; db.shopGot[el.dataset.v] = !db.shopGot[el.dataset.v]; save({ local: true }); rerender(); });
act('shopShare', () => { const tot = shoppingList(targets(), food(), V.shopW || 1); const t = Object.entries(tot).map(([id, g]) => `- ${foodName(D.foodById[id])}: ${Math.round(g)} ${L('جم', 'جم', 'g')}`).join('\n'); shareText({ title: L('قائمة المشتريات', 'قائمة المشتريات', 'Shopping list'), text: t }); });
