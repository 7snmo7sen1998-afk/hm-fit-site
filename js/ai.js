// The app side of the AI (server rules: firebase/functions/ai.js). The AI understands and suggests; everything below checks it, works it out and applies it.
// Nothing changes before the user presses "apply", and one undo brings everything back.
import { db, save, S, dateKey } from './store.js';
import { AI, COACH_CHARS } from './config.js';
import { L, LF, lang } from './i18n.js';
import { D, exName, exFind, exKey, partName } from './data.js';
import { trainAI, foodAI } from './ent.js';
import { gearOk } from './gym.js';
import { ALLERGENS, myAllergies, allergyName, vegOf } from './allergy.js';
import { INJURIES, injuryBad, injLevel, safeAlt, applyInjury, newEx, weekSets, RANGE, targets, dietOf, paceOf, setPace, mealCount, eatenToday, weightSeries, exHist, n } from './calc.js';
import { weekState, weekPlan, startWeek, DAY_SETS } from './week.js';
export const train = () => trainAI(), eat = () => foodAI();
const clone = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const gearNow = () => (db.program && db.program.home ? { home: db.program.home } : (db.profile.gear || []).length ? db.profile.gear : null);
const injuries = () => String(db.profile.injury || '').split(',').filter(Boolean);
// ---------- asking the server. Throws an error with .code: signin, plan, day, month, tries, ceiling, retake, nofood, net ... ----------
export async function ask(kind, body, url) {
  const fail = (code, data) => Object.assign(new Error(code), { code, data }); const u = window.firebase && window.firebase.auth && window.firebase.auth().currentUser; if (!u) throw fail('signin');
  let r, j; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 110000);
  try { r = await fetch(url, { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await u.getIdToken() }, body: JSON.stringify(Object.assign({ kind, lang: ['eg', 'ar'].includes(lang()) ? lang() : 'en' }, body)) }); j = await r.json(); } catch (e) { throw fail('net'); } finally { clearTimeout(t); }
  if (j && j.left) { db.aiLeft = Object.assign({ k: dateKey() }, j.left); save({ local: true }); } if (!r.ok) throw fail((j && j.err) || 'net', j); return j;
}
export const leftOf = (kind, max) => (db.aiLeft && String(db.aiLeft.k).slice(0, kind === 'body' ? 7 : 10) === dateKey().slice(0, kind === 'body' ? 7 : 10) && db.aiLeft[kind] != null ? n(db.aiLeft[kind]) : max);
export const errText = code => ({
  signin: L('سجّل دخول الأول.', 'سجّل الدخول أولًا.', 'Sign in first.'), plan: L('ده مش في باقتك.', 'هذا غير متاح في باقتك.', 'This is not in your plan.'),
  day: L('خلّصت عدد النهارده، ارجع بكرة.', 'استهلكت عدد اليوم، عد غدًا.', 'You used today’s number. Come back tomorrow.'), month: L('خلّصت التحليلين بتوع الشهر ده.', 'استهلكت تحليلَي هذا الشهر.', 'You used both checks this month.'),
  tries: L('محاولات كتير. جرّب بعدين.', 'محاولات كثيرة. حاول لاحقًا.', 'Too many tries. Try again later.'), ceiling: L('وصلت لحد الاستخدام الشهري. بيتجدد أول الشهر.', 'بلغت حد الاستخدام الشهري. يتجدد أول الشهر.', 'You reached this month’s limit. It renews on the 1st.'),
  nofood: L('مش شايفين أكل في الصورة. جرّب صورة أوضح.', 'لا نرى طعامًا في الصورة. جرّب صورة أوضح.', 'We see no food in the photo. Try a clearer one.'), refusal: L('مش هنقدر نرد على دي.', 'لا يمكننا الرد على هذا.', 'We cannot answer this one.')
})[code] || L('حصلت مشكلة، جرّب تاني. المحاولة دي ما اتحسبتش.', 'حدثت مشكلة، حاول مجددًا. لم تُحسب هذه المحاولة.', 'Something went wrong. Try again; this try was not counted.');
// ---------- what the coach reads: only what the user's plan covers, never a name, an email or a photo ----------
export function context() {
  const p = db.profile, T = train(), E = eat(), c = { goal: p.goal, gender: p.gender, age: n(p.age), weight_kg: n(p.weight), training_days: n(p.days), level: p.level };
  const ws = weightSeries().slice(-4).map(b => [dateKey(b.ts), n(b.weight)]); if (ws.length) c.weights = ws; if (p.ramadan) c.ramadan = true;
  if (T) { const pr = db.program, st = pr && weekState(); Object.assign(c, { injuries: injuries().map(k => k + ':' + injLevel(k)), place: pr && pr.home ? 'home' : 'gym', minutes_per_workout: (p.coachQ || {}).time || 'unknown' });
    if (pr) { c.routine = pr.days.slice(0, 7).map(d => ({ day: d.name, ex: d.exercises.slice(0, 14).map(x => { const e = exFind(x.id || x.name), h = e ? exHist(exKey(e)) : [], l = h[h.length - 1]; return [e ? e.id : '', e ? e.n.en : x.name, x.sets.length + ' sets', l && l.max ? 'last ' + l.max + ' kg' : ''].filter(Boolean).join(' | '); }) })); c.week = { trained: st ? st.trained : 0, can_change_to: st ? st.options : [], temporary: !!pr.week }; } }
  if (E) { const t = targets(), e = eatenToday(); if (t) c.food = { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, style: dietOf(p), speed: paceOf(p), meals: mealCount(p), allergies: myAllergies(), vegetarian: vegOf() || 'no', eaten_today: { kcal: Math.round(e.k), protein: Math.round(e.p) } }; }
  return c;
}
// ---------- 2 to 4 quick questions about what is missing, answered with buttons inside the app (free, never a message) ----------
export function questions() {
  const p = db.profile, q = p.coachQ || {}, out = [], yes = L('أيوه', 'نعم', 'Yes'), no = L('لأ', 'لا', 'No');
  if (train()) { if (!injuries().length && !q.inj) out.push({ k: 'inj', t: L('فيه وجع أو إصابة؟', 'هل لديك ألم أو إصابة؟', 'Any pain or injury?'), o: [['no', no], ['yes', yes]] });
    if (!q.time) out.push({ k: 'time', t: L('معاك وقت قد إيه للتمرين؟', 'كم من الوقت لديك للتمرين؟', 'How long can you train?'), o: [['45', LF('{0} دقيقة', '{0} دقيقة', '{0} min', [45])], ['60', LF('{0} دقيقة', '{0} دقيقة', '{0} min', [60])], ['75+', LF('{0} دقيقة أو أكتر', '{0} دقيقة أو أكثر', '{0} min or more', [75])]] }); }
  if (eat()) { if (!myAllergies().length && !q.all) out.push({ k: 'all', t: L('عندك حساسية من أكل؟', 'هل لديك حساسية من طعام؟', 'Any food allergy?'), o: [['no', no], ['yes', yes]] });
    if (!p.meals && !q.meals) out.push({ k: 'meals', t: L('بتحب تاكل كام وجبة؟', 'كم وجبة تفضّل؟', 'How many meals a day?'), o: (p.ramadan ? [2, 3, 4] : [2, 3, 4, 5]).map(x => [String(x), String(x)]) }); }
  return out.slice(0, 4);
}
export function answer(k, v) { const p = db.profile; p.coachQ = Object.assign({}, p.coachQ, { [k]: v }); if (k === 'meals') p.meals = Number(v); save(); return v === 'yes' ? k : ''; } // 'inj' / 'all': the screen opens the list
// ---------- suggestions ----------
const TRAIN = ['week_days', 'injury', 'exercises', 'swap'], EAT = ['meals', 'diet', 'pace', 'allergy'];
const rank = (x, e) => (e && x.pat === e.pat ? 0 : 2) + (x.cmp ? 0 : 1);
const inUse = () => new Set((db.program ? db.program.days : []).flatMap(d => d.exercises.map(x => x.id)));
function options(a) { // the exercises the user can go through with "swap": the same part, safe and doable with their equipment
  const used = inUse(), ok = x => !used.has(x.id) && !injuryBad(x, db.profile.injury) && gearOk(x, gearNow());
  if (a.type === 'swap') { const e = D.byId[a.key]; return e ? [...(e.alt || []).map(i => D.byId[i]), ...D.ex.filter(x => x.sub === e.sub)].filter((x, i, l) => x && l.indexOf(x) === i && ok(x)).map(x => x.id) : []; }
  return D.ex.filter(x => x.sub === a.key && ok(x)).sort((x, y) => rank(x) - rank(y)).map(x => x.id);
}
const groupOf = k => { const e = D.ex.find(x => x.sub === k); return e ? (e.g === 'traps' ? (/^fore/.test(k) ? 'fore' : 'traps_up') : e.g) : ''; };
// checks one suggestion. Returns { type, key, num, title, note, ids?, pool? } ready to show, or { no: why } or null when it makes no sense
export function propose(a) {
  if (!a || !(TRAIN.includes(a.type) ? train() : EAT.includes(a.type) && eat())) return null; const p = db.profile, k = String(a.key || ''), c = Math.round(n(a.num)), pr = db.program, mk = o => Object.assign({ type: a.type, key: k, num: c }, o);
  if (a.type === 'week_days') { const st = pr && weekState(); if (!st) return null; if (!st.options.includes(c)) return c === st.usual ? null : { no: LF('مش هينفع {0} أيام في الباقي من الأسبوع ده.', 'لا يمكن جعلها {0} أيام في المتبقي من هذا الأسبوع.', '{0} days do not fit in what is left of this week.', [c]) }; const w = weekPlan(c); 
    return mk({ long: Math.max(...w.sets) > DAY_SETS, title: LF('{0} أيام تمرين الأسبوع ده', '{0} أيام تمرين هذا الأسبوع', '{0} training days this week', [c]), note: LF('نفس تمارينك، {0} مجموعة في اليوم. روتينك وسعراتك زي ما هم.', 'تمارينك نفسها، {0} مجموعة في اليوم. روتينك وسعراتك كما هي.', 'Your same exercises, {0} sets a day. Your routine and calories stay.', [Math.min(...w.sets) + '-' + Math.max(...w.sets)]) }); }
  if (a.type === 'injury') { const i = INJURIES.find(x => x[0] === k), on = injuries().includes(k); if (!i || c < 0 || c > 3 || (c === 0 && !on) || (on && c === injLevel(k))) return null; const nm = L(...i.slice(1));
    return mk({ title: c ? LF('وضع الإصابة: {0}', 'وضع الإصابة: {0}', 'Injury mode: {0}', [nm]) : LF('شيل إصابة {0}', 'أزل إصابة {0}', 'Remove the {0} injury', [nm]), note: [L('التمارين بترجع زي ما كانت.', 'تعود التمارين كما كانت.', 'The exercises come back as they were.'), L('نبدّل التمارين اللي بتضغط عليه.', 'نستبدل التمارين التي تضغط عليه.', 'We swap the exercises that load it.'), L('نبدّل التمارين ونقلل المجموعات حواليه.', 'نستبدل التمارين ونقلل المجموعات حوله.', 'We swap exercises and cut the sets around it.'), L('نوقف تمرين المكان ده، ولازم تكشف عند دكتور.', 'نوقف تمرين هذه المنطقة، وراجع طبيبًا.', 'We stop training this area. See a doctor.')][c] }); }
  if (a.type === 'exercises') { const g = groupOf(k), nm = partName(k); if (!pr || !g || !nm || c < 1) return null; const max = RANGE[g] && RANGE[g][1], now = max ? weekSets(pr).by[g] || 0 : 0, room = max ? Math.floor((max + 2 - now) / 3) : 2; // never far past the weekly range
    if (room < 1) return { no: LF('{0}: عندك {1} مجموعة في الأسبوع، وده كفاية. التركيز على زيادة الوزن أحسن.', '{0}: لديك {1} مجموعة أسبوعيًا، وهذا كافٍ. التركيز على زيادة الوزن أفضل.', '{0}: you already have {1} sets a week, which is enough. Better to add weight.', [nm, now]) };
    const pool = options({ type: a.type, key: k }); return pool.length ? mk({ pool, ids: pool.slice(0, Math.min(3, c, room)), title: LF('زوّد تمارين: {0}', 'أضف تمارين: {0}', 'Add exercises: {0}', [nm]), note: L('3 مجموعات لكل تمرين، في اليوم المناسب من روتينك.', '3 مجموعات لكل تمرين، في اليوم المناسب من روتينك.', '3 sets each, on the day of your routine that suits it.') }) : { no: LF('مفيش تمرين مناسب لـ {0} مع أجهزتك أو إصابتك.', 'لا يوجد تمرين مناسب لـ {0} مع أجهزتك أو إصابتك.', 'No exercise for {0} suits your equipment or injury.', [nm]) }; }
  if (a.type === 'swap') { const e = D.byId[k]; if (!e || !inUse().has(k)) return null; const pool = options(a); return pool.length ? mk({ pool, ids: pool.slice(0, 1), title: LF('بدّل {0}', 'بدّل {0}', 'Swap {0}', [exName(e)]), note: L('نفس الجزء بالظبط، ونفس المجموعات.', 'الجزء نفسه بالضبط، والمجموعات نفسها.', 'Exactly the same part, same sets.') }) : { no: LF('مفيش بديل مناسب لـ {0}.', 'لا يوجد بديل مناسب لـ {0}.', 'No suitable swap for {0}.', [exName(e)]) }; }
  if (a.type === 'meals') return c >= 2 && c <= (p.ramadan ? 4 : 5) && c !== mealCount(p) ? mk({ title: LF('{0} وجبات في اليوم', '{0} وجبات في اليوم', '{0} meals a day', [c]), note: L('نفس السعرات والبروتين، بس متوزعين بشكل تاني.', 'السعرات والبروتين نفسها، لكن بتوزيع مختلف.', 'The same calories and protein, split differently.') }) : null;
  if (a.type === 'diet') { const t = { bal: L('متوازن', 'متوازن', 'Balanced'), high: L('كارب أعلى', 'كربوهيدرات أعلى', 'Higher carbs'), low: L('كارب أقل', 'كربوهيدرات أقل', 'Lower carbs') }[k]; return t && k !== dietOf(p) ? mk({ title: LF('نظام الأكل: {0}', 'نظام الطعام: {0}', 'Eating style: {0}', [t]), note: L('السعرات والبروتين ثابتين.', 'السعرات والبروتين ثابتة.', 'Calories and protein stay the same.') }) : null; }
  if (a.type === 'pace') { const t = { slow: L('هادية', 'هادئة', 'Slow'), mid: L('متوسطة', 'متوسطة', 'Medium') }[k]; return t && ['lose', 'gain'].includes(p.goal) && k !== paceOf(p) ? mk({ title: LF('السرعة: {0}', 'السرعة: {0}', 'Speed: {0}', [t]), note: L('سعراتك هتتحسب من جديد.', 'ستُحسب سعراتك من جديد.', 'Your calories are worked out again.') }) : null; } // the fast speed has its own rules: only from the settings
  if (a.type === 'allergy') return ALLERGENS.some(x => x[0] === k) && !myAllergies().includes(k) ? mk({ title: LF('حساسية: {0}', 'حساسية: {0}', 'Allergy: {0}', [allergyName(k)]), note: L('هنشيله من نظام أكلك.', 'سنزيله من نظام طعامك.', 'We take it out of your meal plan.') }) : null;
  return null;
}
// "swap" beside a suggested exercise: the next one that is not on the card already
export function nextPick(s, i) { const from = s.pool.indexOf(s.ids[i]); for (let k = 1; k < s.pool.length; k++) { const id = s.pool[(from + k) % s.pool.length]; if (!s.ids.includes(id)) { s.ids[i] = id; return true; } } return false; }
// ---------- apply and undo ----------
const PROF = ['injury', 'injLv', 'meals', 'diet', 'pace', 'fastAt', 'allergy'], KEYS = ['program', 'wgoal'];
const shot = () => { const o = { p: {}, d: {} }; PROF.forEach(k => { o.p[k] = clone(db.profile[k]); }); KEYS.forEach(k => { o.d[k] = clone(db[k]); }); return o; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let last = null; // { id, before, after }: kept until the app is closed
export function apply(s, id) {
  if (db.live && TRAIN.includes(s.type)) return 'live'; const before = shot(), p = db.profile, pr = db.program; let ok = true;
  if (s.type === 'week_days') ok = startWeek(s.num);
  else if (s.type === 'injury') { const l = injuries().filter(k => k !== s.key), lv = Object.assign({}, p.injLv); delete lv[s.key]; if (s.num) { l.push(s.key); if (s.num > 1) lv[s.key] = s.num; } p.injury = l.join(','); if (Object.keys(lv).length) p.injLv = lv; else delete p.injLv; if (pr) applyInjury(pr, p.injury, p.gear); }
  else if (s.type === 'exercises') s.ids.forEach(i => { const e = D.byId[i], score = d => { const same2 = d.exercises.filter(x => (D.byId[x.id] || {}).g === e.g).length, sets = d.exercises.reduce((q, x) => q + x.sets.length, 0); return sets - (same2 ? 8 : 0) + (same2 > 2 ? 12 : 0); }; const best = l => l.filter(x => !x.exercises.some(z => z.id === i)).sort((x, y) => score(x) - score(y))[0], d = best(pr.days); if (d) d.exercises.push(newEx(i)); else ok = false; if (pr.week) { const k = best(pr.week.keep.days); if (k) k.exercises.push(newEx(i)); } });
  else if (s.type === 'swap') { const e = D.byId[s.ids[0]]; pr.days.concat(pr.week ? pr.week.keep.days : []).forEach(d => d.exercises.forEach(x => { if (x.id === s.key) { Object.assign(x, { id: e.id, name: exKey(e), muscle: e.g }); delete x.o; delete x.u; x.sets.forEach(z => { z.w = ''; }); } })); }
  else if (s.type === 'meals') p.meals = s.num; else if (s.type === 'diet') p.diet = s.key; else if (s.type === 'pace') ok = setPace(s.key) !== false; else if (s.type === 'allergy') p.allergy = myAllergies().concat(s.key);
  if (!ok) { put(before); return 'fail'; } last = { id, before, after: shot() }; save(); return 'ok';
}
const put = o => { PROF.forEach(k => { if (o.p[k] === undefined) delete db.profile[k]; else db.profile[k] = clone(o.p[k]); }); KEYS.forEach(k => { if (o.d[k] === undefined) delete db[k]; else db[k] = clone(o.d[k]); }); };
export const canUndo = id => !!last && last.id === id;
export function undo(id) { if (!canUndo(id) || db.live || !same(shot(), last.after)) return false; put(last.before); last = null; save(); return true; } // changed or trained since: nothing is overwritten
// ---------- photos: made smaller on the phone before they are sent ----------
export async function shrink(file, max, q = 0.8) {
  const url = URL.createObjectURL(file); try { const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); return draw(img, img.naturalWidth, img.naturalHeight, max, q); } finally { URL.revokeObjectURL(url); }
}
export function draw(src, w, h, max, q = 0.8) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }
export const coachOn = () => !!AI.coachEndpoint;
export { COACH_CHARS };
