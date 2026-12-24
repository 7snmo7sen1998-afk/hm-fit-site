// Logic: workout history (same format as the old app), targets, programs, meal plans and swaps.
import { db, dateKey, save } from './store.js';
import { blockedSet, isBlocked } from './allergy.js';
import { gearOk } from './gym.js';
import { D, exFind, exKey, foodsFor } from './data.js';
import { food } from './i18n.js';
export const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : 0; };
export const epley = (w, r) => { w = n(w); r = n(r); if (!(w > 0) || !(r > 0)) return 0; return r === 1 ? w : Math.round(w * (1 + Math.min(r, 15) / 30) * 10) / 10; };
const uid36 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// ---------- workout history ----------
// db.weights[name] = newest first [{w,r,note,d,s:dateKey}], last 3 sessions kept. db.whist[name] = [{k,max,rm,vol,sets}] forever.
export function sessionsOf(name) {
  const a = db.weights[name] || [], out = [], map = {};
  a.forEach((x, i) => { const k = x.s || ('old' + i); if (!map[k]) { map[k] = { k, d: x.d, sets: [] }; out.push(map[k]); } map[k].sets.push(x.note === 'drop' ? { w: x.w, r: x.r, drop: true } : { w: x.w, r: x.r }); });
  out.forEach(se => { se.sets.reverse(); se.max = Math.max(0, ...se.sets.map(t => n(t.w))); });
  return out;
}
// drop sets are left out here: "last time" and the next-weight advice compare normal sets only
export function lastSession(name) { const today = dateKey(); const s = sessionsOf(name).find(s => s.k !== today); return s ? Object.assign(s, { sets: s.sets.filter(t => !t.drop) }) : null; }
export function todaySets(name) { const s = sessionsOf(name)[0]; return s && s.k === dateKey() ? s.sets : []; }
export function wAdd(name, w, r, note = '') {
  if (!name || (!w && !r)) return;
  const a = db.weights[name] || [];
  a.unshift({ w: String(w), r: String(r), note, d: new Date().toLocaleString(), s: dateKey() });
  const keep = []; a.forEach((x, i) => { const k = x.s || ('old' + i); if (!keep.includes(k)) keep.push(k); });
  const last3 = keep.slice(0, 3); db.weights[name] = a.filter((x, i) => last3.includes(x.s || ('old' + i)));
  const k = dateKey(); const H = db.whist[name] = db.whist[name] || []; let row = H.find(h => h.k === k);
  if (!row) { row = { k, max: 0, rm: 0, vol: 0, sets: 0 }; H.push(row); }
  row.sets++; row.vol += Math.round(n(w) * n(r)); row.max = Math.max(row.max, n(w)); row.rm = Math.max(row.rm, epley(w, r));
  if (H.length > 400) H.splice(0, H.length - 400);
  const pr = db.prs[name]; if (n(w) > 0 && (!pr || n(w) > n(pr.w))) db.prs[name] = { w: String(w), r: String(r), d: k, rm: Math.max(epley(w, r), (pr && pr.rm) || 0) };
  else if (pr && epley(w, r) > (pr.rm || 0)) pr.rm = epley(w, r);
  if (!db.wdays.includes(k)) { db.wdays.push(k); if (db.wdays.length > 400) db.wdays = db.wdays.slice(-400); }
}
// today's numbers and the record of an exercise again from its sets, after a set was corrected or un-ticked
function recount(name, k) {
  const day = (db.weights[name] || []).filter(x => x.s === k), H = db.whist[name] || [], row = H.find(h => h.k === k); if (!row) return;
  if (!day.length) H.splice(H.indexOf(row), 1);
  else { row.sets = day.length; row.vol = day.reduce((s, x) => s + Math.round(n(x.w) * n(x.r)), 0); row.max = Math.max(0, ...day.map(x => n(x.w))); row.rm = Math.max(0, ...day.map(x => epley(x.w, x.r))); }
  const pr = db.prs[name]; if (!pr || pr.d !== k) return;
  const best = H.slice().sort((a, b) => b.max - a.max || String(a.k).localeCompare(String(b.k)))[0]; if (!best || !(best.max > 0)) { delete db.prs[name]; return; }
  const s = (db.weights[name] || []).find(x => x.s === best.k && n(x.w) === best.max); db.prs[name] = { w: String(best.max), r: s ? String(s.r) : '', d: best.k, rm: Math.max(0, ...H.map(h => n(h.rm))) };
}
// a ticked set whose weight or reps were corrected afterwards
export function wEdit(name, w0, r0, w, r, note = '') {
  const k = dateKey(), a = db.weights[name] || []; const x = a.find(z => z.s === k && String(z.w) === String(w0) && String(z.r) === String(r0));
  if (!x) { if (w || r) wAdd(name, w, r, note); return; }
  if (!w && !r) return wUndo(name, w0, r0);
  x.w = String(w); x.r = String(r); recount(name, k);
  const pr = db.prs[name]; if (n(w) > 0 && (!pr || n(w) > n(pr.w))) db.prs[name] = { w: String(w), r: String(r), d: k, rm: Math.max(epley(w, r), (pr && pr.rm) || 0) };
}
// remove the latest set logged today for an exercise (un-tick)
export function wUndo(name, w, r) {
  const a = db.weights[name] || []; const k = dateKey();
  const i = a.findIndex(x => x.s === k && String(x.w) === String(w) && String(x.r) === String(r)); if (i < 0) return;
  a.splice(i, 1); recount(name, k);
}
// weight unit per exercise: kg, or number of plates on the machine's stack. Plates keep their own history, so kg charts and bests stay right.
export const isPl = key => /#pl$/.test(key || '');
export const unitOf = name => (db.unit || {})[name] === 'pl' ? 'pl' : '';
export const setUnit = (name, u) => { db.unit = db.unit || {}; if (u) db.unit[name] = u; else delete db.unit[name]; };
export const hKey = x => x.name + (x.u === 'pl' ? '#pl' : '');
export const histVal = (key, h) => isPl(key) ? h.max : (h.rm || h.max); // an estimated 1RM means nothing in plates
export function exHist(name) {
  let H = (db.whist[name] || []).slice();
  if (!H.length) H = sessionsOf(name).slice().reverse().map(s => ({ k: s.k, max: s.max, rm: Math.max(0, ...s.sets.map(t => epley(t.w, t.r))), vol: s.sets.reduce((x, t) => x + n(t.w) * n(t.r), 0) }));
  return H.filter(h => h.max > 0 || h.rm > 0);
}
// next weight (double progression): every set of last time reached the top of the target reps -> one step up; otherwise keep the weight.
export const STEP = { db: 2, kb: 4, bar: 2.5, smith: 2.5, machine: 2.5, cable: 2.5 };
export function suggest(x, e = exFind(x.id || x.name)) {
  const hi = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(String(x.rep || '')); const last = lastSession(hKey(x));
  if (!hi || !last || !last.sets.length || db.profile.injury) return null; // timed sets, first time or injury mode: no advice
  const top = n(hi[2] || hi[1]), w = last.max; const pl = x.u === 'pl'; if (!(w > 0)) return null;
  const step = pl ? 1 : (STEP[e && e.eq] || 2.5); const full = last.sets.length >= (x.plan || x.sets.length) && last.sets.every(s => n(s.r) >= top);
  return full ? { up: true, w: Math.round((w + step) * 100) / 100, step, top } : { up: false, w, step: 0, top };
}
// 3 lighter sets before the first working set. Optional, never logged.
export function warmup(w, pl, eq) {
  w = n(w); const min = eq === 'bar' ? 20 : 0; const out = [];
  [[0.4, 10], [0.6, 6], [0.8, 3]].forEach(([p, r]) => { let v = pl ? Math.round(w * p) : Math.round(w * p / 2.5) * 2.5; v = Math.max(v, min, pl ? 1 : 2.5); if (v < w && !out.some(o => o.w === v)) out.push({ w: v, r }); });
  return out;
}
// weeks in a row. A week counts when at most one planned day was missed; the current week never breaks the chain.
// Weekly streak (1.1.0): a week counts when you train your planned days that week (profile.days). Rest days never
// break it. The week in progress doesn't break it either; it joins the streak once its days are done.
// The very first week only needs the days that were left in it after your first workout.
export function streak(first = 6, now = new Date()) {
  const set = new Set((db.wdays || []).concat(Object.keys(db.wlog || {}))); const goal = Math.max(1, Math.min(7, n(db.profile.days) || 3));
  const s = new Date(now); s.setHours(12, 0, 0, 0); s.setDate(s.getDate() - (s.getDay() - first + 7) % 7);
  const keys = [...set].filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort(); const firstKey = keys[0] || '';
  const week = off => Array.from({ length: 7 }, (_, i) => { const d = new Date(s); d.setDate(d.getDate() + off * 7 + i); return dateKey(d.getTime()); });
  const needOf = ks => { if (!firstKey || ks[0] > firstKey || ks[6] < firstKey) return goal; return Math.max(1, Math.min(goal, ks.filter(k => k >= firstKey).length)); }; // first week: only the days left
  const cnt = ks => ks.filter(k => set.has(k)).length;
  const curKeys = week(0), cur = curKeys.map(k => set.has(k)), done = cnt(curKeys), need = needOf(curKeys);
  let weeks = 0;
  for (let i = 1; i < 520; i++) { const ks = week(-i); if (ks[6] < firstKey || !firstKey) break; if (cnt(ks) >= needOf(ks)) weeks++; else break; }
  const complete = done >= need; if (complete) weeks++;
  return { weeks, days: cur, done, goal, need, complete, week: curKeys[0], any: set.size > 0 };
}
// sets per muscle in the last 7 days: a set counts 1 for the main muscle and 0.5 for a helper muscle. Target 10 a week (common hypertrophy guidance: about 10-20).
export const MUSCLES = ['chest', 'lats', 'traps', 'delts', 'biceps', 'triceps', 'abs', 'lowback', 'quads', 'hams', 'glutes', 'calves'];
export function weeklyMuscles(now = Date.now()) {
  const from = dateKey(now - 6 * 864e5), out = {}; MUSCLES.forEach(m => out[m] = 0);
  loggedNames().forEach(name => { const e = exFind(name); if (!e) return; sessionsOf(name).forEach(se => { const k = /^\d{4}-\d\d-\d\d$/.test(se.k) ? se.k : (se.d ? dateKey(se.d) : ''); if (!k || k < from) return; const c = se.sets.filter(t => n(t.r) > 0 || n(t.w) > 0).length;
    (e.mp || []).forEach(m => { if (m in out) out[m] += c; }); (e.ms || []).forEach(m => { if (m in out) out[m] += c / 2; }); }); });
  return out;
}
export const loggedNames = () => Object.keys(db.whist || {}).concat(Object.keys(db.weights || {})).filter((v, i, a) => a.indexOf(v) === i && exHist(v).length);
// ---------- targets (Mifflin-St Jeor; activity from training days) ----------
export function targets(p = db.profile) {
  const w = n(p.weight), h = n(p.height), a = Math.max(12, Math.min(95, n(p.age) || 27));
  if (!(w >= 25 && w <= 300) || !(h >= 100 && h <= 250)) return null; // a typing slip never becomes a calorie target
  const bmr = 10 * w + 6.25 * h - 5 * a + (p.gender === 'f' ? -161 : 5);
  const act = ({ 2: 1.375, 3: 1.45, 4: 1.55, 5: 1.6, 6: 1.7 })[Math.max(2, Math.min(6, n(p.days) || 3))];
  let k = bmr * act; const g = p.goal;
  if (g === 'lose') k *= 0.8; else if (g === 'gain') k *= 1.1;
  const floor = p.gender === 'f' ? 1200 : 1500; const low = k < floor; k = Math.max(k, floor);
  if (n(p.kcalOverride) > 0) k = Math.max(floor, n(p.kcalOverride)); // never under the safe minimum
  const kcal = Math.round(k / 50) * 50;
  const protein = Math.round(w * (g === 'lose' ? 2.0 : g === 'gain' ? 1.8 : 1.6));
  const fat = Math.round(kcal * 0.27 / 9), carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carbs, low, perKg: g === 'lose' ? 2.0 : g === 'gain' ? 1.8 : 1.6 };
}
// ---------- programs ----------
// [library id, sets, reps]
export const PROGRAMS = {
  fb_beg: { free: true, days: 3, ic: 'dumbbell', name: ['جسم كامل للمبتدئ', 'جسم كامل للمبتدئ', 'Beginner full body'], sub: ['3 أيام · 8 أسابيع', '3 أيام · 8 أسابيع', '3 days · 8 weeks'],
    plan: [['Full A', [['e46', 3, '8-10'], ['e04', 3, '10-12'], ['e13', 3, '10-12'], ['e24', 2, '10-12'], ['e51', 2, '10-12'], ['e60', 2, '30s']]],
      ['Full B', [['e49', 3, '10-12'], ['e02', 3, '8-10'], ['e15', 3, '10-12'], ['e25', 2, '12-15'], ['e70', 2, '10-12'], ['e38', 2, '10-12']]],
      ['Full C', [['n44', 3, '10-12'], ['e67', 3, '8-10'], ['e72', 3, '10-12'], ['n50', 3, '10-12'], ['e56', 2, '12-15'], ['e58', 2, '12-15']]]] },
  girls_fb: { free: false, days: 3, ic: 'dumbbell', name: ['بنات: جسم كامل وأرداف', 'للبنات: جسم كامل وأرداف', 'Women: Full Body & Glutes', 'Women: full body & glutes'], sub: ['3 أيام · 8 أسابيع', '3 أيام · 8 أسابيع', '3 days · 8 weeks'],
    plan: [['Glutes A', [['e55', 3, '8-12'], ['n44', 3, '10-12'], ['e13', 3, '10-12'], ['e04', 2, '10-12'], ['e104', 3, '12-15'], ['e60', 2, '30s']]],
      ['Glutes B', [['e53', 3, '8-10'], ['e71', 3, '10'], ['e15', 3, '10-12'], ['e22', 2, '10-12'], ['e105', 3, '12-15'], ['e120', 2, '10']]],
      ['Glutes C', [['e49', 3, '10-12'], ['e106', 3, '12'], ['e72', 3, '10-12'], ['e25', 2, '12-15'], ['e51', 2, '10-12'], ['n62', 2, '12']]]] },
  ul4: { free: false, days: 4, ic: 'dumbbell', name: ['Upper / Lower', 'Upper / Lower', 'Upper / Lower'], sub: ['4 أيام · متوسط', '4 أيام · متوسط', '4 days · intermediate'],
    plan: [['Upper A', [['e01', 4, '6-8'], ['e13', 3, '8-10'], ['e22', 3, '8-10'], ['e15', 3, '10-12'], ['e34', 2, '10-12'], ['e38', 2, '10-12']]],
      ['Lower A', [['e46', 4, '6-8'], ['e53', 3, '8-10'], ['e49', 3, '10-12'], ['e51', 3, '10-12'], ['e56', 3, '10-15'], ['e59', 2, '10-12']]],
      ['Upper B', [['e67', 3, '8-10'], ['e16', 3, '8-10'], ['e25', 3, '12-15'], ['e06', 2, '12-15'], ['e70', 2, '10-12'], ['e87', 2, '10-12']]],
      ['Lower B', [['e55', 3, '8-10'], ['e71', 3, '8-10'], ['e48', 3, '10-12'], ['e52', 3, '10-12'], ['e57', 3, '12-15'], ['e61', 2, '12-15']]]] },
  ppl6: { free: false, days: 6, ic: 'dumbbell', name: ['Push · Pull · Legs', 'Push · Pull · Legs', 'Push · Pull · Legs'], sub: ['6 أيام · متقدم', '6 أيام · متقدم', '6 days · advanced'],
    plan: [['Push', [['e01', 4, '6-8'], ['e22', 3, '8-10'], ['e67', 3, '8-10'], ['e25', 3, '12-15'], ['e38', 3, '10-12'], ['e87', 2, '10-12']]],
      ['Pull', [['e20', 3, '5'], ['e13', 3, '8-10'], ['e15', 3, '10-12'], ['e29', 3, '12-15'], ['e69', 3, '8-10'], ['e34', 2, '10-12']]],
      ['Legs', [['e46', 4, '6-8'], ['e53', 3, '8-10'], ['e49', 3, '10-12'], ['e50', 3, '12-15'], ['e51', 3, '10-12'], ['e56', 4, '10-15']]],
      ['Push 2', [['e66', 4, '6-8'], ['e24', 3, '10'], ['e04', 3, '10-12'], ['e26', 3, '12-15'], ['e41', 3, '10-12'], ['e06', 2, '12-15']]],
      ['Pull 2', [['e12', 3, '6-10'], ['e16', 3, '8-10'], ['e17', 3, '10'], ['e74', 3, '12-15'], ['e33', 3, '10-12'], ['e70', 2, '12']]],
      ['Legs 2', [['n16', 3, '6-8'], ['e48', 3, '10'], ['e71', 3, '10'], ['e52', 3, '12'], ['e55', 3, '10'], ['e57', 4, '12-15']]]] },
  // Hassan's own program (owner accounts only, see ADMINS). Machines, 3 days. 4th item = note shown under the exercise.
  hassan: { free: true, admin: true, days: 3, ic: 'star', name: ['تمريني: أبر · لور · فل بادي', 'تمريني: علوي · سفلي · كامل', 'My Program: Upper · Lower · Full Body', 'My program: Upper · Lower · Full'], sub: ['3 أيام · أجهزة', '3 أيام · أجهزة', '3 days · machines'],
    plan: [['Upper', [['e04', 3, '6-10'], ['e100', 3, '8-12'], ['e14', 2, '10-12', ['قبضة محايدة', 'قبضة محايدة', 'Neutral grip']], ['e73', 2, '8-12'], ['e26', 3, '12-15'], ['e38', 2, '10-15'], ['e70', 2, '10-12']]],
      ['Lower & Abs', [['e49', 3, '10-12', ['الرجلين عالي على الدواسة', 'القدمان أعلى المنصة', 'Feet high on the platform']], ['e51', 3, '10-12'], ['e50', 3, '12-15', ['خفيف وبطيء', 'وزن خفيف وببطء', 'Light and slow']], ['n55', 3, '8-12'], ['e57', 3, '12-15'], ['e61', 2, '10-15']]],
      ['Full Body', [['e73', 3, '8-12'], ['e18', 3, '8-12', ['جهاز بسند صدر', 'جهاز بمسند صدر', 'Chest-supported machine']], ['e52', 3, '10-12'], ['e26', 2, '12-15'], ['n23', 2, '12-15'], ['e87', 2, '10-15'], ['n35', 2, '10-12', ['جهاز بريتشر', 'جهاز بريتشر', 'Machine preacher']]]]] }
};
const mkEx = (id, sets, rep, note) => { const e = D.byId[id]; const x = { id, name: e ? exKey(e) : id, muscle: e ? e.g : '', sets: Array.from({ length: sets }, () => ({ w: '', r: '' })), rep }; if (note) x.note = note; return x; };
export function programFrom(key, name) {
  const P = PROGRAMS[key];
  return { id: uid36(), name, tpl: key, startedAt: Date.now(), days: P.plan.map(([dn, exs]) => ({ id: uid36(), name: dn, exercises: exs.map(x => mkEx(...x)) })) };
}
export const emptyProgram = (name, days = 3) => ({ id: uid36(), name, tpl: 'custom', startedAt: Date.now(), days: Array.from({ length: days }, (_, i) => ({ id: uid36(), name: 'Day ' + (i + 1), exercises: [] })) });
export const newEx = id => mkEx(id, 3, '8-12');
// ---------- split helper (free): pick days + split, get named empty days with their muscles; the user adds the exercises ----------
const M = { push: ['chest', 'shoulders', 'triceps'], pull: ['back', 'biceps', 'traps'], legs: ['quads', 'hamstrings', 'glutes', 'calves'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], lower: ['quads', 'hamstrings', 'glutes', 'calves', 'abs'], full: ['chest', 'back', 'quads', 'hamstrings', 'shoulders', 'abs'] };
// women (profile gender 'f'): lower-body days lead with glutes (2.4.0)
const MF = { legs: ['glutes', 'hamstrings', 'quads', 'adductors', 'calves'], lower: ['glutes', 'hamstrings', 'quads', 'adductors', 'abs'], full: ['glutes', 'quads', 'back', 'hamstrings', 'shoulders', 'abs'],
  gh: ['glutes', 'hamstrings', 'adductors', 'abs'], gq: ['glutes', 'quads', 'calves', 'abs'], ub: ['back', 'shoulders', 'chest', 'triceps', 'biceps'] };
const DN = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower', full: 'Full Body', gh: 'Glutes & Hamstrings', gq: 'Glutes & Quads', ub: 'Upper' }; // day and program names are English in every language (2.4.0)
// days: which day counts the split fits. plan(n) -> [[name, muscles]]
export const SPLITS = {
  glute: { days: [3, 4, 5], women: true, name: 'Glute Focus', sub: ['تركيز على الجلوتس والرجل، ويوم أو اتنين للجزء العلوي', 'تركيز على الأرداف والأرجل، ويوم أو يومان للجزء العلوي', 'Glutes and legs first, with one or two upper days'], plan: n => (n === 3 ? ['gh', 'ub', 'gq'] : n === 4 ? ['gh', 'ub', 'gq', 'ub'] : ['gh', 'ub', 'gq', 'ub', 'full']) },
  ppl: { days: [3, 6], name: 'Push / Pull / Legs', sub: ['دفع، سحب، رجل', 'دفع، سحب، أرجل', 'Push, pull, legs'], plan: n => (n === 6 ? ['push', 'pull', 'legs', 'push', 'pull', 'legs'] : ['push', 'pull', 'legs']) },
  ul: { days: [2, 4], name: 'Upper / Lower', sub: ['نص فوق ونص تحت', 'جزء علوي وجزء سفلي', 'Upper body and lower body'], plan: n => (n === 4 ? ['upper', 'lower', 'upper', 'lower'] : ['upper', 'lower']) },
  ulf: { days: [3], name: 'Upper / Lower / Full Body', sub: ['يوم فوق، يوم تحت، يوم جسم كامل', 'يوم علوي، يوم سفلي، يوم جسم كامل', 'Upper day, lower day, full-body day'], plan: () => ['upper', 'lower', 'full'] },
  pplul: { days: [5], name: 'PPL + Upper / Lower', sub: ['5 أيام', '5 أيام', '5 days'], plan: () => ['push', 'pull', 'legs', 'upper', 'lower'] },
  full: { days: [2, 3, 4], name: 'Full Body', sub: ['كل العضلات كل مرة', 'كل العضلات في كل مرة', 'Every muscle each session'], plan: n => Array(n).fill('full') },
  bro: { days: [5], name: 'Bro Split', sub: ['صدر، ضهر، رجل، كتف، دراعات', 'صدر، ظهر، أرجل، أكتاف، ذراعان', 'Chest, back, legs, shoulders, arms'], plan: () => ['b_chest', 'b_back', 'legs', 'b_shoulders', 'b_arms'] },
  custom: { days: [1, 2, 3, 4, 5, 6, 7], name: ['أيام فاضية', 'أيام فارغة', 'Empty days'], sub: ['تسمّيها وتملاها بنفسك', 'تسمّيها وتملؤها بنفسك', 'Name and fill them yourself'], plan: n => Array(n).fill('') }
};
const BRO = { b_chest: ['Chest', ['chest', 'triceps']], b_back: ['Back', ['back', 'biceps', 'traps']], b_shoulders: ['Shoulders', ['shoulders', 'traps', 'abs']], b_arms: ['Arms', ['biceps', 'triceps', 'abs']] };
// day and program names saved before 2.4.0 in Arabic -> English (the app shows them in English in every language)
// 1.1.0: the weekday is dropped from the name too (workouts go by turn, not by day of the week)
const OLD_DAY = { 'السبت · أبر': 'Upper', 'الاتنين · لور وبطن': 'Lower & Abs', 'الأربع/الخميس · فل بادي': 'Full Body', 'Sat · Upper': 'Upper', 'Mon · Lower & Abs': 'Lower & Abs', 'Wed/Thu · Full Body': 'Full Body' };
export function englishNames(p) {
  if (!p || !Array.isArray(p.days)) return false; let ch = false;
  p.days.forEach(d => { if (d && OLD_DAY[d.name]) { d.name = OLD_DAY[d.name]; ch = true; } });
  if (db.wlog) Object.values(db.wlog).forEach(a => (a || []).forEach(z => { if (z && OLD_DAY[z.day]) { z.day = OLD_DAY[z.day]; ch = true; } })); // keeps "volume vs last time" working
  if (db.live && OLD_DAY[db.live.name]) { db.live.name = OLD_DAY[db.live.name]; ch = true; }
  return ch;
}
export const splitsFor = (n, gender) => Object.keys(SPLITS).filter(k => SPLITS[k].days.includes(n) && (!SPLITS[k].women || gender === 'f'));
export function splitProgram(key, n, name, gender) {
  const S = SPLITS[key] || SPLITS.custom; const kinds = S.plan(n); const seen = {};
  const days = kinds.map((k, i) => {
    let dn, mus;
    if (BRO[k]) { dn = BRO[k][0]; mus = BRO[k][1]; } else if (k) { dn = DN[k]; mus = (gender === 'f' && MF[k]) || M[k] || MF[k]; } else { dn = 'Day ' + (i + 1); mus = []; }
    if (k && kinds.filter(x => x === k).length > 1) { seen[k] = (seen[k] || 0) + 1; dn += ' ' + 'ABCDEF'[seen[k] - 1]; }
    return { id: uid36(), name: dn, muscles: mus.slice(), exercises: [] };
  });
  return { id: uid36(), name, tpl: 'custom', split: key, startedAt: Date.now(), days };
}

// injury mode: exercises that load the joint get swapped for the closest safe alternative
const INJ = {
  neck: e => ['shrug'].includes(e.pat) || /overhead|military|behind|upright|neck|sit-up|crunch|farmer/i.test(e.n.en) && e.g !== 'triceps' || (e.pat === 'squat' && e.eq === 'bar'),
  shoulder: e => ['shoulders'].includes(e.g) && e.pat === 'press' || /dip|upright|behind|pike|overhead|pullover|lateral raise/i.test(e.n.en) || (e.g === 'chest' && e.eq === 'bar'),
  elbow: e => ['ext'].includes(e.pat) && ['triceps'].includes(e.g) || /skull|close-grip|dip|preacher|chin-up|reverse-grip/i.test(e.n.en),
  wrist: e => (e.eq === 'bar' && ['press', 'curl'].includes(e.pat)) || /push-up|front squat|plank|wrist|farmer|carry|clean/i.test(e.n.en),
  upback: e => ['row', 'pull', 'shrug'].includes(e.pat) && e.eq === 'bar' || /bent-over|t-bar|deadlift|rack pull|good morning|pullover/i.test(e.n.en),
  back: e => ['hinge'].includes(e.pat) && !/hyperextension|back extension|bird dog/i.test(e.n.en) || /bent-over barbell row|t-bar|good morning|deadlift|barbell back squat|front squat|rack pull|swing|sit-up|running/i.test(e.n.en),
  hip: e => ['lunge', 'abd', 'add'].includes(e.pat) || /deep|sumo|split|bulgarian|pistol|cossack|step-up|running|stair/i.test(e.n.en),
  knee: e => ['squat', 'lunge'].includes(e.pat) || /extension|sissy|jump|burpee|high knees|split jacks|running|stair/i.test(e.n.en) && e.g !== 'triceps' && e.g !== 'back',
  ankle: e => /jump|burpee|running|rope|high knees|calf|lunge|step-up|split jacks|stair|skater/i.test(e.n.en),
  hams: e => ['hinge'].includes(e.pat) || /sprint|running|good morning|swing|nordic|stiff/i.test(e.n.en),
  calf: e => /jump|running|rope|stair|high knees|burpee|skater|standing calf|donkey/i.test(e.n.en)
};
export const INJURIES = [['neck', 'الرقبة', 'الرقبة', 'Neck'], ['shoulder', 'الكتف', 'الكتف', 'Shoulder'], ['elbow', 'الكوع', 'المرفق', 'Elbow'], ['wrist', 'رسغ الإيد', 'الرسغ', 'Wrist'], ['upback', 'أعلى الضهر', 'أعلى الظهر', 'Upper back'], ['back', 'أسفل الضهر', 'أسفل الظهر', 'Lower back'], ['hip', 'الحوض (الفخدة)', 'الورك', 'Hip'], ['knee', 'الركبة', 'الركبة', 'Knee'], ['ankle', 'الكاحل', 'الكاحل', 'Ankle'], ['hams', 'العضلة الخلفية', 'العضلة الخلفية للفخذ', 'Hamstring'], ['calf', 'السمانة', 'ربلة الساق', 'Calf']];
// several areas at once: profile.injury can be 'knee' (older) or 'knee,back'
const injList = inj => String(inj || '').split(',').filter(k => INJ[k]);
export const injuryBad = (e, inj) => injList(inj).some(k => INJ[k](e));
export function safeAlt(e, inj, gear) {
  const ok = x => x && !injuryBad(x, inj) && gearOk(x, gear);
  if (ok(e)) return e; for (const id of e.alt) if (ok(D.byId[id])) return D.byId[id];
  return D.ex.find(x => x.g === e.g && ok(x)) || e;
}
export function applyInjury(prog, inj, gear) {
  prog.days.forEach(d => d.exercises.forEach(x => { const e = exFind(x.id || x.name); if (!e) return; const s = safeAlt(e, inj, gear); if (s !== e) { x.id = s.id; x.name = exKey(s); x.muscle = s.g; } }));
  return prog;
}
// staple exercises picked first (most common, easiest to load), in this order
const STAPLES = ['e01', 'e46', 'e13', 'e15', 'e22', 'e53', 'e55', 'e25', 'e34', 'e38', 'e51', 'e56', 'e49', 'e67', 'e02', 'e16', 'e17', 'e72', 'e24', 'e50', 'e52', 'e104', 'e70', 'e87', 'e61', 'e60', 'e59', 'e66', 'e06', 'e71', 'n44', 'e29', 'e28', 'e75', 'e76', 'e33', 'e41', 'e105', 'e106', 'e57', 'e05', 'e12', 'e14', 'e26', 'e48', 'n50'];
// auto program (paid): split from days, volume from level, exercises filtered by gender focus, gym gear and injury
export function autoProgram(p, name) {
  const days = Math.max(2, Math.min(6, n(p.days) || 3)), lvl = p.level || 'mid', f = p.gender === 'f';
  const sets = lvl === 'beg' ? 3 : lvl === 'adv' ? 4 : 3;
  const SL = {
    full: f ? [['glutes', 'thrust'], ['quads', 'squat'], ['back', 'pull'], ['chest', 'press'], ['hamstrings', 'curl'], ['shoulders', 'raise'], ['abs', 'core']]
      : [['quads', 'squat'], ['chest', 'press'], ['back', 'pull'], ['shoulders', 'press'], ['hamstrings', 'hinge'], ['biceps', 'curl'], ['abs', 'core']],
    upper: [['chest', 'press'], ['back', 'pull'], ['shoulders', 'press'], ['back', 'row'], ['shoulders', 'raise'], ['biceps', 'curl'], ['triceps', 'ext']],
    lower: f ? [['glutes', 'thrust'], ['quads', 'squat'], ['hamstrings', 'hinge'], ['glutes', 'abd'], ['hamstrings', 'curl'], ['calves', 'calf'], ['abs', 'core']]
      : [['quads', 'squat'], ['hamstrings', 'hinge'], ['quads', 'squat'], ['hamstrings', 'curl'], ['calves', 'calf'], ['abs', 'core']],
    push: [['chest', 'press'], ['shoulders', 'press'], ['chest', 'fly'], ['shoulders', 'raise'], ['triceps', 'ext'], ['triceps', 'press']],
    pull: [['back', 'pull'], ['back', 'row'], ['shoulders', 'raise'], ['traps', 'shrug'], ['biceps', 'curl'], ['biceps', 'curl']],
    legs: [['quads', 'squat'], ['hamstrings', 'hinge'], ['quads', 'other'], ['hamstrings', 'curl'], ['glutes', 'thrust'], ['calves', 'calf']]
  };
  const split = { 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['upper', 'lower', 'upper', 'lower'], 5: ['upper', 'lower', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }[days];
  const used = new Set(); const gear = p.gear && p.gear.length ? p.gear : null; const inj = p.injury || '';
  const pick = (g, pat, variant) => {
    const pool = D.ex.filter(x => x.g === g && !used.has(x.id) && !injuryBad(x, inj) && gearOk(x, gear));
    const best = pool.filter(x => x.pat === pat); const list = (best.length ? best : pool);
    const order = ['bar', 'db', 'machine', 'cable', 'smith', 'bw', 'band', 'kb'];
    const rank = x => { const i = STAPLES.indexOf(x.id); return i < 0 ? 100 + order.indexOf(x.eq) : i; };
    list.sort((a, b) => rank(a) - rank(b));
    const e = list[variant % Math.max(1, list.length)] || list[0]; if (e) used.add(e.id); return e;
  };
  const names = { full: 'Full', upper: 'Upper', lower: 'Lower', push: 'Push', pull: 'Pull', legs: 'Legs' };
  const cnt = {};
  const dd = split.map(k => { cnt[k] = (cnt[k] || 0) + 1; const v = cnt[k] - 1; const label = names[k] + ' ' + String.fromCharCode(65 + v);
    const exs = SL[k].slice(0, lvl === 'beg' ? 5 : 6).map(([g, pat], i) => { const e = pick(g, pat, v); return e ? mkEx(e.id, i < 2 ? sets + (lvl === 'adv' ? 0 : 0) : Math.max(2, sets - 1), i < 2 ? (lvl === 'beg' ? '8-10' : '6-8') : '10-12') : null; }).filter(Boolean);
    used.clear(); return { id: uid36(), name: label, exercises: exs }; });
  return { id: uid36(), name, tpl: 'auto', startedAt: Date.now(), days: dd };
}
// which day is next: the one after the last finished day
// Workouts go by turn, never by weekday (1.1.0): the day after the last one you finished is next, whatever today is.
// Finishing a day today moves the turn on straight away, so the finished day never stays "next".
export function nextDay(prog = db.program) {
  if (!prog || !prog.days || !prog.days.length) return null;
  const i = prog.days.findIndex(d => d.id === prog.lastDid);
  return prog.days[(i + 1) % prog.days.length];
}
export function doneToday(prog = db.program) { // the day finished today, if any
  if (!prog || !prog.days || prog.lastDate !== dateKey()) return null;
  return prog.days.find(d => d.id === prog.lastDid) || null;
}
// the days in the order they come: the one whose turn it is first, the one just finished last
export function turnOrder(prog = db.program) {
  if (!prog || !prog.days || !prog.days.length) return [];
  const k = Math.max(0, prog.days.indexOf(nextDay(prog)));
  return prog.days.slice(k).concat(prog.days.slice(0, k));
}
// ---------- meal plans ----------
const PROT_IDS = new Set(['greek_yogurt', 'quraish', 'cottage', 'white_cheese_lf', 'egg_white', 'whey', 'protein_milk', 'tuna_water']);
const isProt = f => f.g.startsWith('prot_') || PROT_IDS.has(f.id);
// meal templates: [food id, grams]. Scaled to the user's kcal + protein.
const T = {
  eg: [
    [['ful', 170], ['egg', 100], ['bread_baladi', 50], ['cucumber', 100], ['tomato', 100]], [['chicken_breast', 150], ['rice_white', 160], ['lettuce', 150], ['olive_oil', 14]], [['greek_yogurt', 170], ['banana', 120], ['oats', 40], ['almonds', 28]], [['tuna_water', 112], ['bread_ww', 60], ['quraish', 100]],
    [['oats', 60], ['milk_skim', 250], ['banana', 100], ['peanut_butter', 16]], [['beef_lean', 150], ['pasta', 200], ['zucchini', 150], ['olive_oil', 10]], [['yogurt', 170], ['apple', 150], ['peanuts', 20]], [['egg', 100], ['white_cheese_lf', 60], ['bread_baladi', 50], ['cucumber', 100]],
    [['shakshuka', 250], ['bread_baladi', 50]], [['tilapia', 200], ['rice_white', 160], ['molokhia', 200]], [['quraish', 150], ['guava', 150]], [['chicken_breast', 120], ['potato', 200], ['lettuce', 150], ['olive_oil', 10]],
    [['egg', 100], ['egg_white', 66], ['bread_baladi', 50], ['tomato', 100]], [['beef_mince_90', 120], ['freekeh', 160], ['okra', 150]], [['greek_yogurt', 170], ['dates', 30], ['oats', 30]], [['ful', 150], ['tahini', 15], ['bread_baladi', 50], ['cucumber', 100]]
  ],
  gulf: [
    [['egg', 100], ['labneh', 40], ['bread_samoli', 60], ['cucumber', 100], ['dates', 20]], [['chicken_breast', 150], ['rice_basmati', 180], ['tomato', 100], ['olive_oil', 10]], [['laban', 250], ['banana', 100], ['almonds', 20]], [['tuna_water', 112], ['bread_tamees', 60], ['lettuce', 100]],
    [['oats', 60], ['milk_low', 250], ['dates', 30]], [['kabsa_chicken', 350], ['cucumber', 100]], [['greek_yogurt', 170], ['apple', 150]], [['egg', 100], ['white_cheese_lf', 60], ['bread_pita_white', 60], ['tomato', 100]],
    [['ful', 170], ['bread_pita_white', 50], ['tomato', 100]], [['hammour', 200], ['rice_basmati', 160], ['broccoli', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['dates', 30], ['oats', 30]], [['chicken_breast', 120], ['bread_samoli', 60], ['lettuce', 150], ['tahini', 15]],
    [['egg', 100], ['egg_white', 66], ['bread_tamees', 50], ['cucumber', 100]], [['beef_lean', 150], ['bulgur', 180], ['zucchini', 150], ['olive_oil', 10]], [['laban', 250], ['pistachios', 20]], [['harees', 300], ['cucumber', 100]]
  ],
  intl: [
    [['oats', 60], ['greek_yogurt', 170], ['blueberries', 100], ['almonds', 15]], [['chicken_breast', 150], ['quinoa', 185], ['broccoli', 150], ['olive_oil', 10]], [['apple', 150], ['peanut_butter', 16]], [['salmon', 150], ['sweet_potato', 200], ['asparagus', 120]],
    [['egg', 100], ['bread_ww', 60], ['avocado', 50], ['tomato', 100]], [['turkey_breast', 120], ['tortilla', 60], ['mixed_salad', 100], ['mozzarella', 30]], [['cottage', 200], ['strawberries', 150]], [['beef_lean', 150], ['rice_brown', 180], ['bell_pepper', 150], ['olive_oil', 10]],
    [['greek_yogurt', 200], ['granola', 40], ['banana', 100]], [['tuna_water', 112], ['pasta', 200], ['mixed_salad', 100], ['olive_oil', 10]], [['protein_bar', 50], ['apple', 150]], [['chicken_breast', 150], ['potato', 250], ['green_beans', 150], ['butter', 10]],
    [['egg', 100], ['egg_white', 66], ['bagel', 90], ['spinach', 60]], [['tofu', 200], ['rice_white', 160], ['broccoli', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['raspberries', 100], ['walnuts', 15]], [['cod', 200], ['couscous', 180], ['zucchini', 150], ['olive_oil', 10]]
  ]
};
export const MEAL_NAMES = [['الفطار', 'الفطور', 'Breakfast'], ['الغدا', 'الغداء', 'Lunch'], ['سناك', 'وجبة خفيفة', 'Snack'], ['العشا', 'العشاء', 'Dinner']];
const round = g => g < 20 ? Math.round(g) : Math.round(g / 5) * 5;
// Ramadan (1.1.0): suhoor with slow carbs, protein and water-rich food; iftar opens with dates, water and soup, then a
// normal plate; a light snack and a small late meal. Same calories and protein as the normal plan.
const TR = {
  eg: [
    [['ful', 170], ['egg', 100], ['bread_baladi', 50], ['yogurt', 170], ['cucumber', 100]], [['dates', 30], ['lentil_soup', 250], ['chicken_breast', 150], ['rice_white', 160], ['mixed_salad', 150]], [['greek_yogurt', 170], ['banana', 100]], [['quraish', 100], ['bread_ww', 40], ['tomato', 100]],
    [['oats', 60], ['milk_skim', 250], ['dates', 20], ['peanut_butter', 16]], [['dates', 30], ['beef_lean', 150], ['freekeh', 160], ['molokhia', 200], ['mixed_salad', 100]], [['guava', 150], ['almonds', 20]], [['egg', 100], ['white_cheese_lf', 60], ['bread_baladi', 40], ['cucumber', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_ww', 60], ['quraish', 100], ['tomato', 100]], [['dates', 30], ['lentil_soup', 250], ['tilapia', 200], ['rice_white', 160], ['mixed_salad', 150]], [['yogurt', 170], ['dates', 20], ['oats', 30]], [['tuna_water', 112], ['bread_baladi', 40], ['lettuce', 100]],
    [['ful', 150], ['tahini', 15], ['egg', 100], ['bread_baladi', 50], ['cucumber', 100]], [['dates', 30], ['chicken_breast', 150], ['mahshi', 200], ['mixed_salad', 150]], [['greek_yogurt', 170], ['apple', 150]], [['cottage', 150], ['cucumber', 100]]
  ],
  gulf: [
    [['egg', 100], ['labneh', 50], ['bread_samoli', 60], ['laban', 250], ['cucumber', 100]], [['dates', 30], ['lentil_soup', 250], ['chicken_breast', 150], ['rice_basmati', 160], ['mixed_salad', 150]], [['greek_yogurt', 170], ['banana', 100]], [['white_cheese_lf', 60], ['bread_tamees', 50], ['tomato', 100]],
    [['oats', 60], ['milk_low', 250], ['dates', 20]], [['dates', 30], ['harees', 300], ['mixed_salad', 150]], [['laban', 250], ['almonds', 20]], [['egg', 100], ['bread_pita_white', 50], ['cucumber', 100]],
    [['ful', 170], ['bread_pita_white', 50], ['yogurt', 170], ['tomato', 100]], [['dates', 30], ['lentil_soup', 250], ['hammour', 200], ['rice_basmati', 160], ['mixed_salad', 150]], [['greek_yogurt', 170], ['dates', 20], ['oats', 30]], [['tuna_water', 112], ['bread_samoli', 50], ['lettuce', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_samoli', 60], ['labneh', 40], ['cucumber', 100]], [['dates', 30], ['kabsa_chicken', 330], ['mixed_salad', 150]], [['laban', 250], ['apple', 150]], [['cottage', 150], ['cucumber', 100]]
  ],
  intl: [
    [['oats', 60], ['greek_yogurt', 170], ['blueberries', 80], ['almonds', 20]], [['dates', 30], ['lentil_soup', 250], ['chicken_breast', 150], ['rice_basmati', 160], ['mixed_salad', 150]], [['banana', 120], ['peanut_butter', 16]], [['cottage', 150], ['cucumber', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_ww', 60], ['avocado', 50], ['tomato', 100]], [['dates', 30], ['salmon', 150], ['quinoa', 180], ['broccoli', 150]], [['greek_yogurt', 170], ['apple', 150]], [['turkey_slices', 80], ['bread_ww', 40], ['lettuce', 100]],
    [['oats', 60], ['milk_low', 250], ['dates', 20], ['peanut_butter', 16]], [['dates', 30], ['lentil_soup', 250], ['beef_lean', 150], ['sweet_potato', 200], ['mixed_salad', 150]], [['yogurt', 170], ['raspberries', 80]], [['egg', 100], ['bread_ww', 40], ['cucumber', 100]],
    [['egg', 100], ['cheddar', 30], ['bread_ww', 60], ['spinach', 80]], [['dates', 30], ['chicken_breast', 150], ['potato', 220], ['green_beans', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['banana', 100]], [['tuna_water', 112], ['rice_cakes', 20], ['cucumber', 100]]
  ]
};
// template day index -> 4 meals. day 0..6 rotate over 4 templates
export function planDay(dayIdx, tg, region = food()) {
  const tpl = (db.profile && db.profile.ramadan ? TR[region] || TR.eg : T[region] || T.eg); const d = dayIdx % 4;
  let meals = [0, 1, 2, 3].map(m => (tpl[d * 4 + m] || []).map(([id, g]) => ({ id, g })).filter(x => D.foodById[x.id] && x.g > 0));
  if (blockedSet().size) meals = meals.map(ms => ms.map(x => { if (!isBlocked(x.id)) return x; const s = swapList(x.id, x.g, region)[0]; return s ? { id: s.id, g: s.g } : null; }).filter(Boolean)); // allergies: closest safe food of the same group
  const items = meals.flat(); const fo = x => D.foodById[x.id];
  const sum = (arr, k) => arr.reduce((s, x) => s + fo(x)[k] * x.g / 100, 0);
  const P = items.filter(x => isProt(fo(x))), V = items.filter(x => fo(x).g === 'veg'), O = items.filter(x => !isProt(fo(x)) && fo(x).g !== 'veg');
  const Kp = sum(P, 'k'), Ko = sum(O, 'k'), Kv = sum(V, 'k'), Pp = sum(P, 'p'), Po = sum(O, 'p'), Pv = sum(V, 'p');
  let a = 1, b = 1;
  if (tg && tg.kcal) {
    const det = Kp * Po - Ko * Pp; // solve a*Kp + b*Ko = K-Kv ; a*Pp + b*Po = P-Pv
    const K = tg.kcal - Kv, Pt = tg.protein - Pv;
    if (Math.abs(det) > 1e-6) { a = (K * Po - Ko * Pt) / det; b = (Kp * Pt - K * Pp) / det; }
    a = Math.max(0.6, Math.min(2.6, a)); b = (K - a * Kp) / (Ko || 1); b = Math.max(0.35, Math.min(2.6, b));
  }
  meals = meals.map(ms => ms.map(x => { const f = fo(x); const s = isProt(f) ? a : f.g === 'veg' ? 1 : b; return { id: x.id, g: round(x.g * s) }; }));
  return meals;
}
export const itemK = x => { const f = D.foodById[x.id]; return f ? f.k * x.g / 100 : 0; };
export const itemP = x => { const f = D.foodById[x.id]; return f ? f.p * x.g / 100 : 0; };
export const itemM = (x, k) => { const f = D.foodById[x.id]; return f ? f[k] * x.g / 100 : 0; };
// swaps are kept apart for the Ramadan plan (its meals are different)
export const swapKey = (region, d) => (db.profile && db.profile.ramadan ? 'r:' : '') + region + ':' + (d % 7);
// user's swaps stored per day/meal/item; plan meals with swaps applied
export function planDayWithSwaps(dayIdx, tg, region = food()) {
  const meals = planDay(dayIdx, tg, region); const sw = (db.planSwaps || {})[swapKey(region, dayIdx)] || {};
  return meals.map((ms, mi) => ms.map((x, ii) => { const y = sw[mi + '-' + ii]; return y && !isBlocked(y.id) ? y : x; }));
}
// swaps: same group, same edition, same kcal; closest protein first
export function swapList(id, grams, region = food()) {
  const from = D.foodById[id]; if (!from) return [];
  const kcal = from.k * grams / 100, pFrom = from.p * grams / 100;
  return foodsFor(true, region).filter(f => f.g === from.g && f.id !== id && !isBlocked(f.id)).map(f => {
    const g = f.k > 0 ? round(kcal / f.k * 100) : 0; const p = f.p * g / 100;
    return { id: f.id, g, k: Math.round(f.k * g / 100), p: Math.round(p * 10) / 10, dp: Math.abs(p - pFrom) };
  }).filter(x => x.g > 0 && x.g < 1500).sort((x, y) => x.dp - y.dp);
}
// weekly shopping list
export function shoppingList(tg, region = food(), weeks = 1) {
  const tot = {};
  for (let d = 0; d < 7; d++) planDayWithSwaps(d, tg, region).flat().forEach(x => { tot[x.id] = (tot[x.id] || 0) + x.g * weeks; });
  return tot;
}
export function weekIndex() { const d = new Date(); return (d.getDay() + 1) % 7; } // 0 = Saturday
// calorie auto-adjust (approved): compare 7-day average weights two weeks apart
export function autoAdjust(prevAvg, nowAvg, kg, goal, kcal) {
  const wk = (nowAvg - prevAvg) / 2, pct = wk / kg * 100;
  if (goal === 'lose') { if (pct > -0.25) return kcal - 150; if (pct < -1.2) return kcal + 100; }
  if (goal === 'gain') { if (pct < 0.1) return kcal + 150; if (pct > 0.6) return kcal - 100; }
  if (goal === 'keep' || goal === 'fit') { if (Math.abs(pct) > 0.3) return kcal - Math.sign(pct) * 100; }
  return kcal;
}
export function weightSeries() { return (db.body || []).filter(b => n(b.weight) > 0).sort((a, b) => (a.ts || 0) - (b.ts || 0)); }
export function eatenToday() { const L = (db.flog || {})[dateKey()] || []; return { k: L.reduce((s, x) => s + n(x.kc), 0), p: L.reduce((s, x) => s + n(x.p), 0), c: L.reduce((s, x) => s + n(x.c), 0), f: L.reduce((s, x) => s + n(x.f), 0), list: L }; }
// deload: after 6 or more training weeks in a row (from the streak), one lighter week. db.deload = {until, last, snooze}
export const deloadOn = () => !!(db.deload && db.deload.until > Date.now());
export function deloadDue(now = Date.now()) {
  const d = db.deload || {}; if (deloadOn() || (d.snooze && d.snooze > now)) return false;
  const st = streak(); const since = d.last ? Math.floor((now - d.last) / (7 * 864e5)) : 99;
  return st.weeks >= 6 && since >= 6;
}
export function startDeload(now = Date.now()) { db.deload = { until: now + 7 * 864e5, last: now, snooze: 0 }; }
export function snoozeDeload(now = Date.now()) { db.deload = Object.assign({}, db.deload, { snooze: now + 14 * 864e5 }); }
export function logFood(entry) { const pBefore = eatenToday().p; const k = dateKey(); db.flog[k] = db.flog[k] || []; let t = Date.now(); while (db.flog[k].some(x => x.t === t)) t++; /* its own id, so deleting one never deletes the rest of the meal */ db.flog[k].push(Object.assign({ t }, entry)); const ks = Object.keys(db.flog).sort(); while (ks.length > 60) delete db.flog[ks.shift()]; save();
  try { const t = targets(); if (t && pBefore < t.protein && eatenToday().p >= t.protein) window.dispatchEvent(new CustomEvent('hmfit-protein')); } catch (e) { } }
// ---------- workout time ----------
// Only training time counts: a pause longer than 10 minutes adds 10 minutes, so a workout left open does not keep counting.
const IDLE = 10 * 60e3;
export const liveMs = (lv, now = Date.now()) => (lv.act || 0) + Math.min(Math.max(0, now - (lv.last || lv.start)), IDLE);
export const liveIdle = (lv, now = Date.now()) => now - (lv.last || lv.start) >= IDLE;
export function liveTouch(lv, now = Date.now()) { lv.act = liveMs(lv, now); lv.last = now; }
// most a workout can take for its number of sets (6 minutes a set with rest, plus 15 to warm up)
const maxMin = sets => n(sets) * 6 + 15;
// a saved time above that is a workout that was left open: use the usual time for its sets
export const realMin = (min, sets) => n(min) > maxMin(sets) ? Math.round(n(sets) * 3 + 6) : Math.max(1, Math.round(n(min)));
// sets ticked all together at the end: the usual time for that many sets, never more than the clock
export const liveMin = (lv, sets, now = Date.now()) => Math.max(1, Math.round(Math.min(maxMin(sets), (now - lv.start) / 60e3, Math.max(liveMs(lv, now) / 60e3, sets * 2.6 + 6))));
export function fixTimes() { let ch = false; Object.values(db.wlog || {}).forEach(a => (a || []).forEach(x => { const m = realMin(x.min, x.sets); if (m < n(x.min)) { x.min = m; ch = true; } })); return ch; } // times saved before 2.4.1
// strength training ~5 MET (2024 Adult Compendium, general weight training), minutes from finished sessions today
export function burnedToday() { const L = (db.wlog || {})[dateKey()] || []; const min = L.reduce((s, x) => s + realMin(x.min, x.sets), 0); const cd = ((db.cardio || {})[dateKey()] || []).reduce((s, x) => s + (Number(x.kcal) || 0), 0); return (L.length ? Math.round(5 * Math.max(30, Math.min(200, n(db.profile.weight) || 70)) * min / 60) : 0) + cd; }
