// Logic: workout history (same format as the old app), targets, programs, meal plans and swaps.
import { db, dateKey, save } from './store.js';
import { blockedSet, isBlocked, vegOf } from './allergy.js';
import { WEEKS, SNACKS, vegWeek } from './meals.js';
import { gearOk } from './gym.js';
import { D, exFind, exKey, foodsFor, useMine, norm } from './data.js';
import { food } from './i18n.js';
export const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : 0; };
export const epley = (w, r) => { w = n(w); r = n(r); if (!(w > 0) || !(r > 0)) return 0; return r === 1 ? w : Math.round(w * (1 + Math.min(r, 15) / 30) * 10) / 10; };
const uid36 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// ---------- workout history ----------
// db.weights[name] = newest first [{w,r,note,d,s:dateKey}], last SETS_KEEP sessions kept, so they can be opened and corrected later. db.whist[name] = [{k,max,rm,vol,sets,reps}] forever (reps = most reps in a set without a weight).
export const SETS_KEEP = 10;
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
  const kept = keep.slice(0, SETS_KEEP); db.weights[name] = a.filter((x, i) => kept.includes(x.s || ('old' + i)));
  const k = dateKey(); const H = db.whist[name] = db.whist[name] || []; let row = H.find(h => h.k === k);
  if (!row) { row = { k, max: 0, rm: 0, vol: 0, sets: 0 }; H.push(row); }
  row.sets++; row.vol += Math.round(n(w) * n(r)); row.max = Math.max(row.max, n(w)); row.rm = Math.max(row.rm, epley(w, r)); if (!(n(w) > 0)) row.reps = Math.max(n(row.reps), n(r));
  if (H.length > 400) H.splice(0, H.length - 400);
  const pr = db.prs[name]; if (n(w) > 0 && (!pr || n(w) > n(pr.w))) db.prs[name] = { w: String(w), r: String(r), d: k, rm: Math.max(epley(w, r), (pr && pr.rm) || 0) };
  else if (pr && epley(w, r) > (pr.rm || 0)) pr.rm = epley(w, r);
  if (!db.wdays.includes(k)) { db.wdays.push(k); if (db.wdays.length > 400) db.wdays = db.wdays.slice(-400); }
}
// every set of the day was un-ticked: it was not a training day (unless a finished workout or cardio is saved on it)
function dayGone(k) {
  if (((db.wlog || {})[k] || []).length || ((db.cardio || {})[k] || []).length || Object.values(db.whist).some(H => (H || []).some(h => h.k === k))) return;
  db.wdays = (db.wdays || []).filter(d => d !== k);
}
// today's numbers and the record of an exercise again from its sets, after a set was corrected or un-ticked
function recount(name, k) {
  const day = (db.weights[name] || []).filter(x => x.s === k), H = db.whist[name] || [], row = H.find(h => h.k === k); if (!row) return;
  if (!day.length) { H.splice(H.indexOf(row), 1); dayGone(k); }
  else { row.sets = day.length; row.vol = day.reduce((s, x) => s + Math.round(n(x.w) * n(x.r)), 0); row.max = Math.max(0, ...day.map(x => n(x.w))); row.rm = Math.max(0, ...day.map(x => epley(x.w, x.r))); const free = Math.max(0, ...day.filter(x => !(n(x.w) > 0)).map(x => n(x.r))); if (free) row.reps = free; else delete row.reps; }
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
// ---------- past workouts (P2-5) ----------
export const pastDays = () => [...new Set(Object.keys(db.wlog || {}).filter(k => (db.wlog[k] || []).length).concat(Object.values(db.whist || {}).flatMap(H => (H || []).map(h => h.k))))].filter(k => /^\d{4}-/.test(k)).sort().reverse();
// every exercise of a day; sets = null when only the day's numbers are kept (older than SETS_KEEP sessions of it)
export const dayLifts = k => Object.entries(db.whist || {}).map(([name, H]) => { const row = (H || []).find(h => h.k === k); if (!row) return null; const se = sessionsOf(name).find(z => z.k === k); return { name, row, sets: se && se.sets.length ? se.sets : null }; }).filter(Boolean);
const volOf = sets => sets.reduce((s, x) => s + n(x.w) * n(x.r), 0);
// writes the sets of one exercise on one day again (an empty list removes it), with its chart, record and the day's totals
export function setPast(name, k, sets) {
  const a = db.weights[name] || [], was = a.filter(x => x.s === k), row = ((db.whist || {})[name] || []).find(h => h.k === k); if (!row) return;
  const old = { v: was.length ? volOf(was) : n(row.vol), c: was.length || n(row.sets) }, d = (was[0] || {}).d || k;
  const fresh = sets.filter(x => n(x.w) > 0 || n(x.r) > 0).map(x => ({ w: String(x.w == null ? '' : x.w), r: String(x.r == null ? '' : x.r), note: x.drop ? 'drop' : '', d, s: k })).reverse();
  const rest = a.filter(x => x.s !== k); let i = rest.findIndex(x => !x.s || x.s < k); if (i < 0) i = rest.length; rest.splice(i, 0, ...fresh); if (rest.length) db.weights[name] = rest; else delete db.weights[name];
  recount(name, k); const H = db.whist[name] || [], now = H.find(h => h.k === k), pr = db.prs[name];
  if (now && now.max > 0 && (!pr || now.max > n(pr.w))) { const s = fresh.find(x => n(x.w) === now.max); db.prs[name] = { w: String(now.max), r: s ? s.r : '', d: k, rm: 0 }; }
  if (db.prs[name] && H.length) db.prs[name].rm = Math.max(0, ...H.map(h => n(h.rm))); if (!H.length) { delete db.whist[name]; if (!db.weights[name]) delete db.prs[name]; }
  const L = (db.wlog || {})[k] || [], w = L[L.length - 1]; if (w) { w.sets = Math.max(0, n(w.sets) + fresh.length - old.c); if (!isPl(name)) w.vol = Math.max(0, Math.round(n(w.vol) + volOf(fresh) - old.v)); }
  save();
}
export function delPastDay(k) { dayLifts(k).forEach(x => setPast(x.name, k, [])); if (db.wlog) delete db.wlog[k]; if (db.program && db.program.doneDays) delete db.program.doneDays[k]; dayGone(k); save(); }
// ---------- own and favourite exercises (P2-5) ----------
// 'name' = no name, 'dup' = the library or the user already has it, else the saved exercise
export function saveMyEx(o) {
  const nm = String(o.n || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (nm.length < 2) return 'name'; const list = db.myEx = db.myEx || [], own = list.find(x => x.id === o.id);
  const t = norm(nm); if (D.all.concat(D.mine).some(e => e.id !== o.id && [e.n.eg, e.n.ar, e.n.en].some(z => norm(z) === t))) return 'dup';
  let key = nm, i = 2; while (!own && (db.whist[key] || db.weights[key] || D.byName[key] || list.some(x => x.key === key))) key = nm + ' ' + i++; // a deleted one with the same name keeps its own history
  const x = own || { id: 'u' + uid36(), key }; Object.assign(x, { n: nm, g: o.g, eq: o.eq }); if (!own) list.push(x); useMine(list); save(); return x;
}
export function delMyEx(id) { const x = (db.myEx || []).find(z => z.id === id); if (!x) return; x.del = 1; if (db.fav) delete db.fav[id]; useMine(db.myEx); save(); } // marked, so another phone does not bring it back; its history stays
export const isFav = id => !!(db.fav || {})[id];
export function favTog(id) { db.fav = db.fav || {}; db.fav[id] = isFav(id) ? 0 : 1; save(); return isFav(id); }
export const isPl = key => /#pl$/.test(key || '');
export const unitOf = name => { const u = (db.unit || {})[name]; return u === 'pl' || u === 'lb' ? u : ''; };
// Pounds are only a way to type and read a weight: kilos are what is saved, under the same name, so the chart, records and volume of an
// exercise stay one line whatever unit it is in. Three decimals are kept, so the pounds come back exactly as typed (100 lb stays 100).
export const LB = 2.2;
export const isLb = key => !isPl(key) && unitOf(key) === 'lb';
export const toKg = (w, u) => u === 'lb' && n(w) > 0 ? String(Math.round(n(w) / LB * 1000) / 1000) : String(w == null ? '' : w);
export const fromKg = (w, u) => !(n(w) > 0) || u === 'pl' ? String(w == null ? '' : w) : u === 'lb' ? String(Math.round(n(w) * LB * 100) / 100) : /\.\d{3,}$/.test(String(w)) ? String(Math.round(n(w) * 10) / 10) : String(w);
// the kilos of a ticked set (s.k when they were saved from pounds)
export const setKg = (x, s) => s.k != null ? s.k : toKg(s.w, x.u);
// last time, in the unit the exercise is in now
export function lastOf(x) { const l = lastSession(hKey(x)); if (!l) return null; const sets = l.sets.map(s => Object.assign({}, s, { w: fromKg(s.w, x.u) })); return Object.assign({}, l, { sets, max: Math.max(0, ...sets.map(s => n(s.w))) }); }
export const setUnit = (name, u) => { db.unit = db.unit || {}; if (u) db.unit[name] = u; else if (db.unit[name]) db.unit[name] = ''; }; // '' and not deleted: another phone would bring the old unit back
export const hKey = x => x.name + (x.u === 'pl' ? '#pl' : '');
export const topW = (key, w) => n(fromKg(w, isPl(key) ? 'pl' : isLb(key) ? 'lb' : ''));
export const histVal = (key, h) => isPl(key) ? (h.max || n(h.reps)) : (h.rm || h.max) ? topW(key, h.rm || h.max) : n(h.reps); // an estimated 1RM means nothing in plates
export function exHist(name) {
  let H = (db.whist[name] || []).slice();
  if (!H.length) H = sessionsOf(name).slice().reverse().map(s => ({ k: s.k, max: s.max, rm: Math.max(0, ...s.sets.map(t => epley(t.w, t.r))), vol: s.sets.reduce((x, t) => x + n(t.w) * n(t.r), 0), reps: Math.max(0, ...s.sets.filter(t => !(n(t.w) > 0)).map(t => n(t.r))) }));
  const kg = H.filter(h => h.max > 0 || h.rm > 0); if (kg.length) return kg; // one chart, one unit: kilos when there are any, reps for a bodyweight exercise
  const S = sessionsOf(name); return H.map(h => n(h.reps) ? h : Object.assign({}, h, { reps: Math.max(0, ...((S.find(z => z.k === h.k) || { sets: [] }).sets.map(t => n(t.r)))) })).filter(h => h.reps > 0); // saved before reps were kept
}
export const repsOnly = name => { const H = exHist(name); return H.length > 0 && !H.some(h => h.max > 0 || h.rm > 0); };
// most reps in one set of a bodyweight exercise, before a day (0 = never done)
export const bestReps = (name, before) => repsOnly(name) ? Math.max(0, ...exHist(name).filter(h => !before || h.k < before).map(h => n(h.reps))) : 0;
// next weight (double progression): every set of last time reached the top of the target reps -> one step up; otherwise keep the weight.
export const STEP = { db: 2, kb: 4, bar: 2.5, smith: 2.5, machine: 2.5, cable: 2.5 };
export const STEP_LB = 5; // the smallest pair of common pound plates (2 x 2.5) and the usual dumbbell step
export function suggest(x, e = exFind(x.id || x.name)) {
  const hi = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(String(x.rep || '')); const last = lastOf(x), lb = x.u === 'lb';
  if (!hi || !last || !last.sets.length || db.profile.injury) return null; // timed sets, first time or injury mode: no advice
  const top = n(hi[2] || hi[1]), w = last.max; const pl = x.u === 'pl'; if (!(w > 0)) return null;
  const step = pl ? 1 : lb ? STEP_LB : (STEP[e && e.eq] || 2.5); const full = last.sets.length >= (x.plan || x.sets.length) && last.sets.every(s => n(s.r) >= top);
  return full ? { up: true, w: stepUp(w, step, lb), step, top } : { up: false, w, step: 0, top };
}
// kilos that became pounds (49.5) go to the nearest weight pound plates can make
export const stepUp = (w, step, lb) => lb ? Math.round((n(w) + step) / 5) * 5 : Math.round((n(w) + step) * 100) / 100;
// 3 lighter sets before the first working set. Optional, never logged.
export function warmup(w, u, eq) {
  const pl = u === true || u === 'pl', q = u === 'lb' ? 5 : 2.5;
  w = n(w); const min = eq === 'bar' ? (u === 'lb' ? 45 : 20) : 0; const out = [];
  [[0.4, 10], [0.6, 6], [0.8, 3]].forEach(([p, r]) => { let v = pl ? Math.round(w * p) : Math.round(w * p / q) * q; v = Math.max(v, min, pl ? 1 : q); if (v < w && !out.some(o => o.w === v)) out.push({ w: v, r }); });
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
  const goalFor = ks => { const k = ks.find(z => (db.wgoal || {})[z]); return k ? Math.min(goal, n(db.wgoal[k])) : goal; }; // a temporary week with fewer days (week.js)
  const needOf = ks => { const goal = goalFor(ks); if (!firstKey || ks[0] > firstKey || ks[6] < firstKey) return goal; return Math.max(1, Math.min(goal, ks.filter(k => k >= firstKey).length)); }; // first week: only the days left
  const cnt = ks => ks.filter(k => set.has(k)).length;
  const curKeys = week(0), cur = curKeys.map(k => set.has(k)), done = cnt(curKeys), need = needOf(curKeys);
  let weeks = 0;
  for (let i = 1; i < 520; i++) { const ks = week(-i); if (ks[6] < firstKey || !firstKey) break; if (cnt(ks) >= needOf(ks)) weeks++; else break; }
  const complete = done >= need; if (complete) weeks++;
  return { weeks, days: cur, done, goal, need, complete, week: curKeys[0], any: set.size > 0 };
}
// sets per muscle in the last 7 days: a set counts 1 for the main muscle and 0.5 for a helper muscle. Target 10 a week (common hypertrophy guidance: about 10-20).
export const MUSCLES = ['chest', 'lats', 'traps', 'delts', 'biceps', 'triceps', 'abs', 'lowback', 'quads', 'hams', 'glutes', 'calves', 'fore'];
export function weeklyMuscles(now = Date.now()) {
  const from = dateKey(now - 6 * 864e5), out = {}; MUSCLES.forEach(m => out[m] = 0);
  loggedNames().forEach(name => { const e = exFind(name); if (!e) return; const by = {}; // every day from whist: the sets themselves are kept for the last 3 sessions only
    sessionsOf(name).forEach(se => { const k = /^\d{4}-\d\d-\d\d$/.test(se.k) ? se.k : (se.d ? dateKey(se.d) : ''); if (k) by[k] = (by[k] || 0) + se.sets.filter(t => n(t.r) > 0 || n(t.w) > 0).length; });
    (db.whist[name] || []).forEach(h => { by[h.k] = Math.max(by[h.k] || 0, n(h.sets)); });
    Object.entries(by).forEach(([k, c]) => { if (k < from) return; (e.mp || []).forEach(m => { if (m in out) out[m] += c; }); (e.ms || []).forEach(m => { if (m in out) out[m] += c / 2; }); }); });
  return out;
}
export const loggedNames = () => Object.keys(db.whist || {}).concat(Object.keys(db.weights || {})).filter((v, i, a) => a.indexOf(v) === i && exHist(v).length);
// ---------- targets (Mifflin-St Jeor; activity from training days) ----------
// Owner's decision D1 (docs/DECISIONS.md): protein is counted on the body weight up to BMI 30, so a heavy user never gets 260 g. A product rule, not a medical formula; change it here.
export const PROT_BMI = 30, ADULT = 18;
// ---- the three systems (owner's decision D2): share of calories from fat. Protein goes by weight in all of them, carbs take the rest.
export const DIETS = { bal: 0.27, high: 0.22, low: 0.35 };
export const dietOf = p => DIETS[p && p.diet] ? p.diet : 'bal';
const LOW_CARBS = 100; // the lower-carb system stays above this many grams (it is not a keto plan): fat gives way first
// ---- speed (owner's decision D3). Fast lasts 3 weeks, goes back to medium by itself, and cannot start again for 4 weeks after that.
export const PACES = { lose: { slow: 0.85, mid: 0.80, fast: 0.70 }, gain: { slow: 1.05, mid: 1.10, fast: 1.15 } };
export const FAST_DAYS = 21, FAST_REST = 28, LOW_BMI = 20;
const DAY = 864e5, fastAge = (p, now) => n(p.fastAt) > 0 ? (now - n(p.fastAt)) / DAY : Infinity;
// why fast is not available: 'minor', 'light' (a cut at a low weight), 'rest' (used in the last weeks), or ''
export function fastLock(p = db.profile, now = Date.now()) {
  if (n(p.age) < ADULT) return 'minor';
  if (p.goal === 'lose' && n(p.height) > 0 && n(p.weight) / (n(p.height) / 100) ** 2 < LOW_BMI) return 'light';
  const d = fastAge(p, now); return d >= FAST_DAYS && d < FAST_DAYS + FAST_REST ? 'rest' : '';
}
// the speed that counts today, and the days left: of fast while it runs, of the break after it
export const paceOf = (p = db.profile, now = Date.now()) => !PACES[p.goal] ? 'mid' : p.pace === 'slow' ? 'slow' : p.pace === 'fast' && !fastLock(p, now) && fastAge(p, now) < FAST_DAYS ? 'fast' : 'mid';
export function fastLeft(p = db.profile, now = Date.now()) { const d = fastAge(p, now); return d < FAST_DAYS ? Math.ceil(FAST_DAYS - d) : d < FAST_DAYS + FAST_REST ? Math.ceil(FAST_DAYS + FAST_REST - d) : 0; }
export function setPace(v, p = db.profile, now = Date.now()) {
  if (v === 'fast') { if (fastLock(p, now)) return false; if (!(fastAge(p, now) < FAST_DAYS)) p.fastAt = now; } // leaving fast and coming back does not start a new 3 weeks
  p.pace = v; return true;
}
// the details a calorie change was made for: when they change, that change no longer applies
export const basisOf = p => Object.assign({ goal: p.goal, days: n(p.days) || 3, gender: p.gender, height: n(p.height), age: n(p.age), weight: n(p.weight) }, paceOf(p) === 'mid' ? {} : { pace: paceOf(p) });
// the change accepted in the weekly summary (kcal above or below the formula), or 0 when it was made for other details
export function kcalAdjOf(p) {
  const a = p.kcalAdj; if (!a || !n(a.d)) return 0; const b = basisOf(p);
  const same = a.goal === b.goal && a.days === b.days && a.gender === b.gender && a.height === b.height && (a.pace || 'mid') === (b.pace || 'mid') && Math.abs(a.age - b.age) <= 1 && Math.abs(a.weight - b.weight) <= a.weight * 0.05;
  return !same || (b.age < ADULT && a.d < 0) ? 0 : n(a.d);
}
// null = a detail is missing or impossible: age and gender are asked for, never guessed
export function targets(p = db.profile) {
  const w = n(p.weight), h = n(p.height), a = n(p.age);
  if (!(w >= 25 && w <= 300) || !(h >= 100 && h <= 250) || !(a >= 12 && a <= 95) || !['m', 'f'].includes(p.gender)) return null; // a typing slip never becomes a calorie target
  const minor = a < ADULT, g = minor && p.goal === 'lose' ? 'keep' : p.goal; // under 18: never a calorie deficit
  const bmr = 10 * w + 6.25 * h - 5 * a + (p.gender === 'f' ? -161 : 5);
  const act = ({ 2: 1.375, 3: 1.45, 4: 1.55, 5: 1.6, 6: 1.7 })[Math.max(2, Math.min(6, n(p.days) || 3))];
  const floor = p.gender === 'f' ? 1200 : 1500;
  const base = Math.round(Math.max(floor, bmr * act * (PACES[g] ? PACES[g][paceOf(p)] : 1)) / 50) * 50;
  const kcal = Math.max(floor, base + kcalAdjOf(p)); // never under the safe minimum
  const perKg = g === 'lose' ? 2.0 : g === 'gain' ? 1.8 : 1.6, pw = Math.min(w, PROT_BMI * (h / 100) ** 2);
  const protein = Math.round(pw * perKg);
  const diet = dietOf(p), share = diet === 'low' ? Math.max(DIETS.bal, Math.min(DIETS.low, (kcal - protein * 4 - LOW_CARBS * 4) / kcal)) : DIETS[diet];
  const fat = Math.round(kcal * share / 9), carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carbs, fiber: Math.round(kcal * 14 / 1000), diet, pace: paceOf(p), low: kcal <= floor, perKg, base, floor, raw: bmr * act, minor, noCut: minor && p.goal === 'lose', protKg: pw < w ? Math.round(pw) : 0 };
}
// keep a new calorie number as a difference from the formula, with the details it was made for
export function setKcal(v, p = db.profile) {
  const t = targets(p); if (!t) return; p.kcalAdj = Object.assign({ d: Math.max(t.floor, n(v)) - t.base }, basisOf(p)); p.kcalAt = Date.now(); delete p.kcalOverride; seenTarget();
}
// ---------- "why did my number change" ----------
// db.tgt = the number the user last saw and its details. 0 = new user, nothing seen yet. undefined = data from before this version.
const snapOf = (t, p) => ({ k: t.kcal, p: t.protein, b: basisOf(p), d: kcalAdjOf(p) });
export function seenTarget() { const t = targets(); if (t) db.tgt = snapOf(t, db.profile); }
// what the version before this one showed (fixed override, protein on the whole weight, a deficit at any age)
function before(p, t) {
  const g = p.goal, w = n(p.weight), k = n(p.kcalOverride) > 0 ? Math.max(t.floor, Math.round(n(p.kcalOverride) / 50) * 50) : t.noCut ? Math.max(t.floor, Math.round(t.raw * 0.8 / 50) * 50) : t.base;
  return { k, p: Math.round(w * (g === 'lose' ? 2.0 : g === 'gain' ? 1.8 : 1.6)), old: true };
}
// null, or { from, to, fields: changed details, dropped: an old calorie change no longer counts, rule: the calculation itself changed }
export function targetChange() {
  const p = db.profile, t = targets(p); if (!t) return null;
  const s = db.tgt === undefined ? before(p, t) : db.tgt; if (!s) { seenTarget(); return null; }
  if (s.k === t.kcal && Math.abs(s.p - t.protein) < 5) { if (s.old) seenTarget(); return null; }
  const b = basisOf(p), fields = s.b ? [...new Set(Object.keys(b).concat(Object.keys(s.b)))].filter(k => b[k] !== s.b[k]) : [];
  return { from: { k: s.k, p: s.p }, to: { k: t.kcal, p: t.protein }, fields, dropped: !!(s.old ? n(p.kcalOverride) > 0 : s.d && !kcalAdjOf(p)), rule: !fields.length };
}
// ---------- programs ----------
const mkEx = (id, sets, rep, note) => { const e = D.byId[id]; const x = { id, name: e ? exKey(e) : id, muscle: e ? e.g : '', sets: Array.from({ length: sets }, () => ({ w: '', r: '' })), rep }; if (note) x.note = note; return x; };
// "1-2 reps in reserve" on the big lifts of a day, and small muscles two by two with no rest between them, so a day stays about 60-75 minutes
const RIR = ['سيب عدة أو اتنين في المخزون', 'اترك تكرارًا أو تكرارين في المخزون', 'Leave 1-2 reps in reserve'];
const SMALL = new Set(['sh_side', 'sh_rear', 'gl_med', 'biceps', 'brach', 'tri_long', 'tri_lat', 'calf_stand', 'calf_seat', 'traps_up', 'abs_up', 'abs_low', 'obl', 'core', 'fore_flex', 'fore_ext']);
function finishDay(d) {
  const L = d.exercises, e = x => D.byId[x.id] || {}, small = x => SMALL.has(e(x).sub) && !e(x).cmp; let big = 0;
  L.forEach(x => { if (e(x).cmp && !x.note && big < 2) { x.note = RIR.slice(); big++; } });
  for (let i = 0; i + 1 < L.length; i++) if (small(L[i]) && small(L[i + 1]) && e(L[i]).g !== e(L[i + 1]).g && L[i].sets.length === L[i + 1].sets.length) { L[i].ss = true; i++; }
  return d;
}
// ---------- the 96 ready programs: 4 splits x 3 to 6 days x level x men/women, in data/programs.json (made by tools/programs.py). No AI. They still need the coach's review. ----------
export const READY_DAYS = [3, 4, 5, 6], LEVELS = ['beg', 'mid', 'adv'];
export const readyDays = d => Math.max(3, Math.min(6, Math.round(n(d)) || 3));
// the splits for these answers, the most suitable one first
export function readyList(days, level, gender) {
  const d = readyDays(days), l = LEVELS.includes(level) ? level : 'mid', g = gender === 'f' ? 'f' : 'm';
  return ((D.ready && D.ready.programs) || []).filter(p => p.d === d && p.l === l && p.g === g).sort((a, b) => b.best - a.best);
}
export const readyKey = (days, level, gender) => (readyList(days, level, gender)[0] || { k: '' }).k; // the most suitable one
export const readyProg = key => (D.ready && D.ready.programs.find(x => x.k === key)) || null;
export function readyFrom(key) {
  const P = readyProg(key); if (!P) return null;
  return { id: uid36(), name: P.n, tpl: 'r_' + key, startedAt: Date.now(), goal: (db.profile || {}).goal || '', days: P.days.map(([name, , x]) => finishDay({ id: uid36(), name, exercises: x.map(q => mkEx(...q)) })) };
}
// why another split suits better: 'six' (a beginner on 6 days), 'once' (a muscle trained about once a week), 'hard' (a split made for later), or ''
export const readyWhy = P => !P || (P.best && !(P.l === 'beg' && P.d === 6)) ? '' : P.l === 'beg' && P.d === 6 ? 'six' : P.s === 'bro' || P.s === 'ppl' ? 'once' : P.l === 'beg' && ['arnold', 'pplpp', 'pp2'].includes(P.s) ? 'hard' : '';
// ---------- before and after the workout: a short warm-up and stretches for that day's muscles, from the library ----------
const WARM = { up: [['p115', '8'], ['n29', '15'], ['p109', '12'], ['p111', '10']], low: [['p113', '8'], ['n49', '12'], ['p074', '10'], ['p081', '12']] };
const STRETCH = [['p125', ['chest', 'shoulders', 'biceps']], ['p114', ['back', 'shoulders', 'triceps']], ['p126', ['quads']], ['p124', ['hamstrings']], ['p113', ['glutes', 'adductors']], ['p116', ['calves']], ['p123', ['quads', 'glutes', 'abs']], ['p115', ['back', 'abs']]];
const LOW_G = ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'];
const okNow = id => { const e = D.byId[id], p = db.profile || {}; return !!e && !injuryBad(e, p.injury, p.injLv) && gearOk(e, db.program && db.program.home ? { home: db.program.home } : p.gear && p.gear.length ? p.gear : null); };
const musclesOf = xs => xs.map(x => (exFind(x.id || x.name) || {}).g).filter(Boolean);
export function warmSteps(xs) {
  const g = musclesOf(xs), low = g.filter(k => LOW_G.includes(k)).length, up = g.filter(k => ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'traps'].includes(k)).length;
  if (!low && !up) return []; const both = low > 1 && up > 1, a = WARM.up.filter(x => okNow(x[0])), b = WARM.low.filter(x => okNow(x[0]));
  return both ? a.slice(0, 2).concat(b.slice(0, 2)) : low > up ? b : a;
}
export function stretchSteps(xs) { const g = musclesOf(xs), c = k => g.filter(z => z === k).length; return STRETCH.map(([id, m]) => [id, m.reduce((s, k) => s + c(k), 0)]).filter(x => x[1] && okNow(x[0])).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]); }
// ---------- "keep it, change the exercises, or a new program?" ----------
export const ASK_WEEKS = 8, ASK_AGAIN = 28;
// the main lifts of the routine: trained 3 times or more in the last 3 weeks with nothing better than before
export function stalled(p = db.program, now = Date.now()) {
  const from = dateKey(now - 21 * 864e5), names = [...new Set((p ? p.days : []).flatMap(d => d.exercises.filter(x => (exFind(x.id || x.name) || {}).cmp).slice(0, 2).map(x => x.name)))]; let seen = 0; const out = [];
  for (const name of names) for (const key of [name, name + '#pl']) { const H = exHist(key), v = h => Math.max(n(h.rm), n(h.max), n(h.reps) && !(n(h.max) > 0) ? n(h.reps) : 0), old = H.filter(h => h.k < from), cur = H.filter(h => h.k >= from); if (!old.length || cur.length < 3) continue; seen++; if (Math.max(...cur.map(v)) <= Math.max(...old.map(v))) out.push(name); }
  return out.length >= 2 && out.length * 2 >= seen ? out : [];
}
// '' or why to ask: 'fit' (the days, the level or the goal changed), 'stall', 'time'
export function progAsk(now = Date.now()) {
  const p = db.program, u = db.profile || {}; if (!p || p.week || p.home || db.live || deloadOn() || n(p.askAt) > now) return '';
  const P = String(p.tpl || '').startsWith('r_') ? readyProg(p.tpl.slice(2)) : null;
  if (P && n(u.days) >= 3 && (P.d !== readyDays(u.days) || (u.level && P.l !== u.level) || (p.goal && u.goal && p.goal !== u.goal))) return 'fit';
  const wk = (now - n(p.startedAt)) / 6048e5; if (!n(p.startedAt)) return '';
  return wk >= 4 && stalled(p, now).length ? 'stall' : wk >= ASK_WEEKS && Object.keys(p.doneDays || {}).length >= ASK_WEEKS ? 'time' : '';
}
export function askLater(now = Date.now()) { const p = db.program, u = db.profile || {}; if (!p) return; p.askAt = now + ASK_AGAIN * 864e5; if (p.goal) p.goal = u.goal || p.goal; }
// the same days, sets and reps with the closest other exercise for each part. The old exercises keep their history.
export function freshExercises(p = db.program) {
  const u = db.profile || {}, gear = u.gear && u.gear.length ? u.gear : null, now = new Set(p.days.flatMap(d => d.exercises.map(x => x.id))); let c = 0;
  p.days.forEach(d => d.exercises.forEach(x => { const e = D.byId[x.id]; if (!e || x.o) return; const b = (e.alt || []).map(id => D.byId[id]).find(a => a && !now.has(a.id) && !!a.cmp === !!e.cmp && a.pat === e.pat && ['bar', 'db', 'machine', 'cable', 'smith'].includes(a.eq) && !injuryBad(a, u.injury, u.injLv) && gearOk(a, gear)); if (!b) return; now.add(b.id); x.id = b.id; x.name = exKey(b); delete x.u; x.sets.forEach(q => { q.w = ''; q.r = ''; }); c++; }));
  p.startedAt = Date.now(); delete p.askAt; return c;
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
  neck: e => ['shrug'].includes(e.pat) || /handstand|push press|overhead|military|behind|upright|neck|sit-up|crunch|farmer/i.test(e.n.en) && e.g !== 'triceps' || (e.pat === 'squat' && e.eq === 'bar'),
  shoulder: e => ['shoulders'].includes(e.g) && e.pat === 'press' || /handstand|snow angel|renegade|shoulder tap|doorway|dip|upright|behind|pike|overhead|pullover|lateral raise/i.test(e.n.en) || (e.g === 'chest' && e.eq === 'bar'),
  elbow: e => ['ext'].includes(e.pat) && ['triceps'].includes(e.g) || /bodyweight triceps|zottman|skull|close-grip|dip|preacher|chin-up|reverse-grip/i.test(e.n.en),
  wrist: e => (e.eq === 'bar' && ['press', 'curl'].includes(e.pat)) || /handstand|bear hold|renegade|cat-cow|fire hydrant|gripper|pinch|towel wring|zottman|bodyweight triceps|push-up|front squat|plank|wrist|farmer|carry|clean/i.test(e.n.en),
  upback: e => ['row', 'pull', 'shrug'].includes(e.pat) && e.eq === 'bar' || /renegade|bent-over|t-bar|deadlift|rack pull|good morning|pullover/i.test(e.n.en),
  back: e => ['hinge'].includes(e.pat) && !/hyperextension|back extension|bird dog/i.test(e.n.en) || /pendlay|underhand barbell|smith machine row|backpack row|renegade|box squat|jump squat|sled|v-up|flutter|toes-to-bar|glute-ham|bent-over barbell row|t-bar|good morning|deadlift|barbell back squat|front squat|rack pull|swing|sit-up|running/i.test(e.n.en),
  hip: e => ['lunge', 'abd', 'add'].includes(e.pat) || /jump|skater|sled|90\/90|ball squeeze|deep|sumo|split|bulgarian|pistol|cossack|step-up|running|stair/i.test(e.n.en),
  knee: e => ['squat', 'lunge'].includes(e.pat) || /extension|sissy|jump|burpee|high knees|split jacks|running|stair|reverse nordic|skater|sled|quad stretch|kneeling/i.test(e.n.en) && !['triceps', 'back', 'traps'].includes(e.g),
  ankle: e => /sled|tibialis|jump|burpee|running|rope|high knees|calf|lunge|step-up|split jacks|stair|skater/i.test(e.n.en),
  hams: e => ['hinge'].includes(e.pat) || /sprint|running|good morning|swing|nordic|stiff|glute-ham|sliding leg|sled|hamstring/i.test(e.n.en),
  calf: e => e.sub === 'calf_stand' || /sled|calf stretch|jump|running|rope|stair|high knees|burpee|skater|standing calf|donkey/i.test(e.n.en)
};
export const INJURIES = [['neck', 'الرقبة', 'الرقبة', 'Neck'], ['shoulder', 'الكتف', 'الكتف', 'Shoulder'], ['elbow', 'الكوع', 'المرفق', 'Elbow'], ['wrist', 'رسغ الإيد', 'الرسغ', 'Wrist'], ['upback', 'أعلى الضهر', 'أعلى الظهر', 'Upper back'], ['back', 'أسفل الضهر', 'أسفل الظهر', 'Lower back'], ['hip', 'الحوض (الفخدة)', 'الورك', 'Hip'], ['knee', 'الركبة', 'الركبة', 'Knee'], ['ankle', 'الكاحل', 'الكاحل', 'Ankle'], ['hams', 'العضلة الخلفية', 'العضلة الخلفية للفخذ', 'Hamstring'], ['calf', 'السمانة', 'ربلة الساق', 'Calf']];
// several areas at once: profile.injury can be 'knee' (older) or 'knee,back'
const injList = inj => String(inj || '').split(',').filter(k => INJ[k]);
// how bad it is, per area: profile.injLv = { knee: 2 }. 1 (or nothing, as before) = swap what loads it. 2 = also a third fewer sets for the muscles around it.
// 3 (sharp pain, swelling, numbness) = no training for that area at all until a doctor says so.
const NEAR = { neck: ['neck', 'traps_up'], shoulder: ['shoulders', 'chest', 'cuff'], elbow: ['biceps', 'triceps', 'fore_flex', 'fore_ext', 'fore_rot'], wrist: ['fore_flex', 'fore_ext', 'fore_rot', 'grip'], upback: ['back', 'traps'], back: ['lowback', 'hamstrings', 'abs'], hip: ['glutes', 'adductors', 'st_hip', 'st_front'], knee: ['quads', 'hamstrings', 'st_front'], ankle: ['calves'], hams: ['hamstrings', 'st_ham'], calf: ['calves', 'st_calf'] };
export const injNear = (e, k) => (NEAR[k] || []).some(z => z === e.g || z === e.sub);
export const injLevel = (k, lv = db.profile.injLv) => { const v = n(lv && lv[k]); return v === 2 || v === 3 ? v : 1; };
export const injuryBad = (e, inj, lv = db.profile.injLv) => injList(inj).some(k => INJ[k](e) || (injLevel(k, lv) === 3 && injNear(e, k)));
// the closest exercise that is safe for these areas, trains the very same part, fits the gym and is not in the day already; null when there is none.
// The rules above are product rules, not medical advice, and still need a physiotherapist's review before launch.
export function safeAlt(e, inj, gear, used, lv = db.profile.injLv) {
  const fits = x => x && !injuryBad(x, inj, lv) && gearOk(x, gear), ok = x => fits(x) && !(used && used.has(x.id));
  if (fits(e)) return e; for (const id of e.alt) if (ok(D.byId[id])) return D.byId[id];
  const same = D.ex.filter(x => (e.sub ? x.sub === e.sub : x.g === e.g) && ok(x)); return same.find(x => x.pat === e.pat) || same[0] || null;
}
const toEx = (x, e) => { x.id = e.id; x.name = exKey(e); x.muscle = e.g; };
// Swapped exercises keep what they were (x.o) and removed ones wait in day.out, so turning the mode off gives the routine back.
// Whatever the user changed in between stays as the user left it.
export function undoInjury(prog) {
  prog.days.forEach(d => {
    d.exercises.forEach(x => { if (x.o && x.id === x.o.to && D.byId[x.o.id]) toEx(x, D.byId[x.o.id]); delete x.o; if (x.so && x.sets.length === x.so.c) x.sets.push(...x.so.s); delete x.so; });
    (d.out || []).forEach(o => { if (!d.exercises.some(x => x.id === o.x.id)) d.exercises.splice(Math.min(o.i, d.exercises.length), 0, o.x); }); delete d.out;
  });
  return prog;
}
// swaps what is not safe or not in the gym; what has no safe replacement is taken out and listed in day.out
export function applyInjury(prog, inj, gear, lv = db.profile.injLv) {
  undoInjury(prog); if (prog.home) gear = { home: prog.home }; // a home routine stays a home routine
  const mid = injList(inj).filter(k => injLevel(k, lv) === 2);
  prog.days.forEach(d => {
    const all = d.exercises.map(x => ({ x, e: exFind(x.id || x.name) })), used = new Set(all.filter(({ e }) => e && safeAlt(e, inj, gear, null, lv) === e).map(({ e }) => e.id)), keep = [], out = [];
    all.forEach(({ x, e }, i) => {
      const s = e ? safeAlt(e, inj, gear, used, lv) : null; if (!e || s === e) { keep.push(x); return; }
      if (!s) { out.push({ i, x }); return; }
      x.o = { id: e.id, to: s.id }; toEx(x, s); used.add(s.id); keep.push(x);
    });
    if (mid.length) keep.forEach(x => { const e = D.byId[x.id], c = Math.max(1, Math.ceil(x.sets.length * 2 / 3)); if (e && c < x.sets.length && mid.some(k => injNear(e, k))) x.so = { c, s: x.sets.splice(c) }; }); // fewer sets, the others wait in x.so
    if (out.length) d.out = out; d.exercises = keep;
  });
  return prog;
}
// staple exercises picked first (most common, easiest to load), in this order
const STAPLES = ['e01', 'e46', 'e13', 'e15', 'e22', 'e53', 'e55', 'e25', 'e34', 'e38', 'e51', 'e56', 'e49', 'e67', 'e02', 'e16', 'e17', 'e72', 'e24', 'e50', 'e52', 'e104', 'e70', 'e87', 'e61', 'e60', 'e59', 'e66', 'e06', 'e71', 'n44', 'e29', 'e28', 'e75', 'e76', 'e33', 'e41', 'e105', 'e106', 'e57', 'e05', 'e12', 'e14', 'e26', 'e48', 'n50'];
// ---------- weekly sets (approved by the owner): direct sets a week for every part, by training days. ----------
// Low end at 3 days, high end at 6. Two days cannot hold them all: every muscle is trained, the small parts take turns with their neighbours.
const WEEK_DAYS = [2, 3, 4, 5, 6];
export const WEEK = { chest_mid: [3, 4, 4, 5, 5], chest_up: [3, 3, 4, 4, 4], chest_low: [0, 2, 2, 2, 3], lats: [3, 4, 5, 5, 6], midback: [3, 4, 5, 5, 5], lowback: [2, 2, 2, 2, 3], quads: [6, 9, 10, 11, 12], hams: [4, 6, 7, 8, 10],
  gl_max: [2, 3, 4, 4, 5], gl_med: [0, 2, 2, 2, 3], sh_front: [2, 3, 3, 4, 4], sh_side: [2, 3, 4, 4, 5], sh_rear: [2, 2, 3, 3, 3], biceps: [2, 2, 3, 4, 5], brach: [0, 2, 2, 2, 3], tri_long: [2, 2, 3, 3, 4], tri_lat: [0, 2, 2, 3, 4],
  calf_stand: [2, 2, 3, 3, 4], calf_seat: [0, 2, 2, 3, 4], abs_up: [2, 2, 2, 2, 3], abs_low: [2, 2, 2, 3, 3], obl: [0, 2, 2, 2, 2], traps_up: [2, 2, 3, 3, 4], fore_flex: [2, 2, 2, 2, 2], fore_ext: [0, 2, 2, 2, 2] };
const WEEK_F = { gl_max: [4, 5, 5, 5, 5], gl_med: [2, 3, 3, 3, 3] }; // women: the top of the glute range
export const RANGE = { chest: [9, 12], back: [10, 14], quads: [9, 12], hamstrings: [6, 10], glutes: [4, 8], shoulders: [8, 12], biceps: [4, 8], triceps: [4, 8], calves: [4, 8], abs: [4, 8], traps_up: [2, 4], fore: [2, 4] };
const rangeKey = e => e.g === 'traps' ? (e.sub === 'traps_up' ? 'traps_up' : /^fore_/.test(e.sub) ? 'fore' : '') : e.g;
// direct sets a week of a program: { chest: 9, ... } and by part
export function weekSets(prog) {
  const by = {}, part = {}; Object.keys(RANGE).forEach(k => { by[k] = 0; });
  prog.days.forEach(d => d.exercises.forEach(x => { const e = exFind(x.id || x.name); if (!e) return; const k = rangeKey(e), c = x.sets.length; if (k in by) by[k] += c; if (e.sub) part[e.sub] = (part[e.sub] || 0) + c; }));
  return { by, part };
}
// which movement to use for a part, first the main one; the order parts come in a day; the days a part may go on
const MOVE = { chest_mid: ['press', 'fly'], chest_up: ['press', 'fly'], chest_low: ['press'], lats: ['pull'], midback: ['row'], lowback: ['ext'], quads: ['squat', 'press', 'ext', 'lunge'], hams: ['hinge', 'curl', 'curl'], gl_max: ['thrust', 'ext'], gl_med: ['abd'],
  sh_front: ['press'], sh_side: ['raise'], sh_rear: ['fly'], biceps: ['curl'], brach: ['curl'], tri_long: ['ext'], tri_lat: ['ext'], calf_stand: ['raise'], calf_seat: ['raise'], abs_up: ['core'], abs_low: ['core'], obl: ['core'], traps_up: ['shrug'], fore_flex: ['curl'], fore_ext: ['curl'] };
const FIRST = ['quads', 'chest_mid', 'lats', 'hams', 'chest_up', 'midback', 'gl_max', 'sh_front', 'chest_low', 'lowback', 'sh_side', 'biceps', 'sh_rear', 'tri_long', 'gl_med', 'brach', 'calf_stand', 'tri_lat', 'abs_low', 'traps_up', 'calf_seat', 'abs_up', 'fore_flex', 'obl', 'fore_ext'];
const UP = ['chest_mid', 'chest_up', 'chest_low', 'sh_front', 'sh_side', 'tri_long', 'tri_lat'], PULL = ['lats', 'midback', 'sh_rear', 'biceps', 'brach', 'traps_up', 'fore_flex', 'fore_ext'], LEG = ['quads', 'hams', 'gl_max', 'gl_med', 'calf_stand', 'calf_seat', 'lowback'], ABS = ['abs_up', 'abs_low', 'obl'];
const ON = { full: [...UP, ...PULL, ...LEG, ...ABS], upper: [...UP, ...PULL], lower: [...LEG, ...ABS], push: [...UP, ...ABS], pull: [...PULL, 'lowback'], legs: [...LEG, ...ABS] };
const HOLD = new Set(['e60', 'e65', 'p062', 'p097', 'n72']), HARD = new Set(['e59', 'e63', 'e12', 'e91', 'n74', 'p069', 'p100', 'p063', 'p028']); // held for time / not for a beginner
// training at home: harder moves a beginner does not start with, the part that takes the sets when there is no equipment for one, and how to make a move harder without weights
const H_HARD = new Set(['n11', 'p012', 'p005', 'n40', 'p027', 'p056', 'n74', 'p071', 'p070']);
const HOME_FOR = { lats: 'midback', chest_low: 'chest_mid', sh_side: 'sh_front', brach: 'biceps', tri_lat: 'tri_long', calf_seat: 'calf_stand', fore_ext: 'fore_flex' };
const HARDER = ['لما تعدّي 20 عدة بسهولة: انزل في 3 ثواني، أو اختار تمرين أصعب', 'عندما تتجاوز 20 تكرارًا بسهولة: انزل في 3 ثوانٍ، أو اختر تمرينًا أصعب', 'When 20 reps feel easy: lower for 3 seconds, or pick a harder move'];
// auto program (paid): split from days, weekly sets per part, exercises filtered by gym gear and injury.
// prog.miss = parts with no suitable exercise (injury or equipment), so the user is told and nothing else is put in their place.
export function autoProgram(p, name) {
  const days = Math.max(2, Math.min(6, n(p.days) || 3)), lvl = p.level || 'mid', f = p.gender === 'f', home = p.place === 'home', gear = home ? { home: p.homeGear || [] } : p.gear && p.gear.length ? p.gear : null, inj = p.injury || '';
  const split = { 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['upper', 'lower', 'upper', 'lower'], 5: ['upper', 'lower', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }[days];
  const col = WEEK_DAYS.indexOf(lvl === 'beg' ? Math.min(days, 3) : lvl === 'adv' && days > 3 ? Math.min(6, days + 1) : days); // beginners stay at the low end
  const order = ['bar', 'db', 'machine', 'cable', 'smith', 'bw', 'band', 'kb', 'other'], rank = x => { const i = STAPLES.indexOf(x.id); return (lvl === 'beg' && (HARD.has(x.id) || (home && H_HARD.has(x.id))) ? 1000 : 0) - (home && lvl === 'beg' && x.id === 'n07' ? 500 : 0) + (i < 0 ? 100 + order.indexOf(x.eq) : i); };
  const week = new Set(), plan = split.map(k => ({ k, list: [], sets: 0 })), miss = [], more = {};
  const can = part => D.ex.some(x => x.sub === part && !injuryBad(x, inj, p.injLv) && gearOk(x, gear));
  // at home without the equipment for a part, its sets go to the closest part of the same muscle (and the user is told)
  if (home) for (const [a, b] of Object.entries(HOME_FOR)) { const w = ((f && WEEK_F[a]) || WEEK[a])[col]; if (w && !can(a) && can(b)) { more[b] = (more[b] || 0) + w; miss.push(a); } }
  const pick = (part, pat, day) => {
    const pool = D.ex.filter(x => x.sub === part && !injuryBad(x, inj, p.injLv) && gearOk(x, gear) && !day.list.some(q => q.e.id === x.id)), best = pool.filter(x => x.pat === pat);
    return (best.length ? best : pool).sort((a, b) => (week.has(a.id) - week.has(b.id)) || rank(a) - rank(b))[0];
  };
  for (const part of (f ? ['gl_max', ...FIRST.filter(k => k !== 'gl_max')] : FIRST)) {
    if (miss.includes(part)) continue; const total = ((f && WEEK_F[part]) || WEEK[part])[col] + (more[part] || 0); if (!total) continue;
    const parts = Math.max(1, Math.round(total / 3)), sizes = Array.from({ length: parts }, (_, i) => Math.floor(total / parts) + (i < total % parts ? 1 : 0)); let placed = 0;
    sizes.forEach((c, i) => {
      const g = D.ex.find(x => x.sub === part).g, open = plan.filter(d => ON[d.k].includes(part)), load = d => d.list.filter(q => q.e.sub === part).length * 100 + d.list.filter(q => q.e.g === g).length * 6 + d.sets;
      for (const d of open.sort((a, b) => load(a) - load(b))) { const e = pick(part, MOVE[part][i % MOVE[part].length], d); if (!e) continue; week.add(e.id); d.list.push({ e, c, i }); d.sets += c; placed += c; break; }
    });
    // no more different exercises for this part: the sets that are left go on the ones already there
    let left = total - placed; if (placed) while (left > 0) { const q = plan.flatMap(d => d.list.filter(z => z.e.sub === part)).sort((a, b) => a.c - b.c)[0]; if (q.c >= 6) break; q.c++; left--; } else miss.push(part);
  }
  const names = { full: 'Full', upper: 'Upper', lower: 'Lower', push: 'Push', pull: 'Pull', legs: 'Legs' }, cnt = {}, at = q => (f && q.e.sub === 'gl_max' ? -1 : FIRST.indexOf(q.e.sub)) + (q.e.cmp ? 0 : 100);
  const dd = plan.map(d => { cnt[d.k] = (cnt[d.k] || 0) + 1; let big = 0;
    const exs = d.list.sort((a, b) => at(a) - at(b)).map(q => mkEx(q.e.id, q.c, HOLD.has(q.e.id) ? '30s' : home && q.e.eq === 'bw' ? '10-20' : q.e.cmp ? (big++ < 2 && lvl !== 'beg' && ['bar', 'smith'].includes(q.e.eq) ? '6-8' : '8-12') : ['calves', 'abs', 'traps'].includes(q.e.g) ? '12-15' : '10-15'));
    return finishDay({ id: uid36(), name: names[d.k] + ' ' + String.fromCharCode(64 + cnt[d.k]), exercises: exs }); });
  const out = { id: uid36(), name, tpl: 'auto', startedAt: Date.now(), days: dd };
  if (home) { out.home = (p.homeGear || []).slice(); dd.forEach(d => { const x = d.exercises.find(z => D.byId[z.id].eq === 'bw' && z.rep === '10-20'); if (x) x.note = HARDER.slice(); }); }
  if (inj && injList(inj).some(k => injLevel(k, p.injLv) === 2)) applyInjury(out, inj, gear, p.injLv);
  const full = out.days.filter(d => d.exercises.length || (d.out || []).length); if (full.length) out.days = full; // injuries can leave a day with nothing safe to do: no empty day in the routine
  if (miss.length) out.miss = miss; return out;
}
// which day is next: the one after the last finished day
// Workouts go by turn, never by weekday (1.1.0): the day after the last one you finished is next, whatever today is.
// Finishing a day today moves the turn on straight away, so the finished day never stays "next".
export function nextDay(prog = db.program) {
  if (!prog || !prog.days || !prog.days.length) return null;
  const i = prog.days.findIndex(d => d.id === prog.lastDid), L = prog.days.length;
  for (let k = 1; k <= L; k++) { const d = prog.days[(i + k) % L]; if (d.exercises.length || !(d.out || []).length) return d; } // a day whose exercises are all resting for an injury is passed over
  return prog.days[(i + 1) % L];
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
const PROT_IDS = new Set(['greek_yogurt', 'quraish', 'cottage', 'white_cheese_lf', 'egg_white', 'whey', 'protein_milk', 'tuna_water', 'skyr', 'quark_low', 'quark', 'lor', 'paneer_lf', 'paneer']);
const isProt = f => f.g.startsWith('prot_') || PROT_IDS.has(f.id);
// meal templates: [food id, grams]. Scaled to the user's kcal + protein.
const T = {
  eg: [
    [['ful', 170], ['egg', 100], ['bread_baladi', 50], ['cucumber', 100], ['tomato', 100]], [['chicken_breast', 150], ['rice_white', 160], ['lettuce', 150], ['olive_oil', 14]], [['greek_yogurt', 170], ['banana', 120], ['oats', 40], ['almonds', 28]], [['tuna_water', 112], ['bread_ww', 60], ['quraish', 100]],
    [['oats', 60], ['milk_skim', 250], ['banana', 100], ['peanut_butter', 16]], [['beef_lean', 150], ['pasta', 200], ['zucchini', 150], ['olive_oil', 10]], [['yogurt', 170], ['apple', 150], ['peanuts', 20]], [['egg', 100], ['white_cheese_lf', 60], ['bread_baladi', 50], ['cucumber', 100]],
    [['shakshuka', 250], ['bread_baladi', 50]], [['tilapia', 200], ['rice_white', 160], ['molokhia', 200]], [['quraish', 150], ['guava', 150]], [['chicken_breast', 120], ['potato', 200], ['lettuce', 150], ['olive_oil', 10]],
    [['egg', 100], ['egg_white', 66], ['bread_baladi', 50], ['tomato', 100]], [['beef_mince_90', 120], ['freekeh', 160], ['okra', 150]], [['greek_yogurt', 170], ['dates', 30], ['oats', 30]], [['ful', 150], ['tahini', 15], ['bread_baladi', 50], ['cucumber', 100]],
    [['bread_baladi', 75], ['white_cheese_lf', 60], ['egg', 50], ['tomato', 100]], [['chicken_thigh', 150], ['rice_white', 180], ['green_beans', 150], ['olive_oil', 7]], [['yogurt', 170], ['mango', 165], ['peanuts', 15]], [['lentil_soup', 250], ['tuna_water', 112], ['bread_baladi', 50], ['lettuce', 100]],
    [['oats', 50], ['milk_skim', 245], ['dates', 24], ['almonds', 14]], [['beef_lean', 130], ['potato', 250], ['mixed_salad', 150], ['olive_oil', 10]], [['quraish', 100], ['orange', 130]], [['egg', 100], ['ful', 120], ['bread_baladi', 50], ['cucumber', 100]],
    [['ful', 170], ['egg', 50], ['tahini', 10], ['bread_baladi', 50], ['arugula', 40]], [['shrimp', 180], ['rice_white', 180], ['mixed_salad', 150], ['olive_oil', 14]], [['greek_yogurt', 170], ['strawberries', 150], ['honey', 10]], [['chicken_breast', 120], ['pasta', 150], ['zucchini', 150], ['olive_oil', 7]]
  ],
  gulf: [
    [['egg', 100], ['labneh', 40], ['bread_samoli', 60], ['cucumber', 100], ['dates', 20]], [['chicken_breast', 150], ['rice_basmati', 180], ['tomato', 100], ['olive_oil', 10]], [['laban', 250], ['banana', 100], ['almonds', 20]], [['tuna_water', 112], ['bread_tamees', 60], ['lettuce', 100]],
    [['oats', 60], ['milk_low', 250], ['dates', 30]], [['beef_lean', 150], ['bulgur', 180], ['zucchini', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['apple', 150]], [['chicken_breast', 120], ['bread_samoli', 60], ['lettuce', 150], ['tahini', 15]],
    [['ful', 170], ['bread_pita_white', 50], ['tomato', 100]], [['kabsa_chicken', 350], ['cucumber', 100]], [['greek_yogurt', 170], ['dates', 30], ['oats', 30]], [['egg', 100], ['white_cheese_lf', 60], ['bread_pita_white', 60], ['tomato', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_tamees', 50], ['cucumber', 100]], [['hammour', 200], ['rice_basmati', 160], ['broccoli', 150], ['olive_oil', 10]], [['laban', 250], ['pistachios', 20]], [['harees', 300], ['cucumber', 100]],
    [['bread_ragag', 60], ['egg', 100], ['white_cheese_lf', 30], ['tomato', 100]], [['mandi_lamb', 300], ['chicken_breast', 80], ['cucumber', 150]], [['greek_yogurt', 170], ['mango', 165], ['cashews', 15]], [['shrimp', 150], ['vermicelli', 140], ['bell_pepper', 120], ['olive_oil', 10]],
    [['oats', 50], ['milk_low', 245], ['banana', 120], ['almonds', 14]], [['kanad', 180], ['rice_basmati', 180], ['okra', 160], ['olive_oil', 7]], [['cottage', 150], ['orange', 130]], [['lentil_soup', 250], ['chicken_breast', 100], ['bread_pita_white', 60], ['lettuce', 100]],
    [['jareesh', 250], ['egg', 100], ['cucumber', 100]], [['chicken_thigh', 150], ['bulgur', 180], ['eggplant', 100], ['tomato', 100]], [['laban', 240], ['dates', 32], ['pistachios', 14]], [['tuna_water', 112], ['potato', 200], ['mixed_salad', 150], ['olive_oil', 10]]
  ],
  intl: [
    [['oats', 60], ['greek_yogurt', 170], ['blueberries', 100], ['almonds', 15]], [['chicken_breast', 150], ['quinoa', 185], ['broccoli', 150], ['olive_oil', 10]], [['quark_low', 150], ['apple', 150], ['hazelnuts', 14]], [['salmon', 150], ['sweet_potato', 200], ['asparagus', 120]],
    [['egg', 100], ['bread_ww', 60], ['avocado', 50], ['tomato', 100]], [['turkey_breast', 120], ['tortilla', 60], ['mixed_salad', 100], ['mozzarella', 30]], [['cottage', 200], ['strawberries', 150]], [['beef_lean', 150], ['rice_brown', 180], ['bell_pepper', 150], ['olive_oil', 10]],
    [['skyr', 200], ['muesli', 50], ['banana', 100]], [['tuna_water', 112], ['pasta', 200], ['mixed_salad', 100], ['olive_oil', 10]], [['protein_bar', 50], ['apple', 150]], [['chicken_breast', 150], ['potato', 250], ['red_cabbage', 150], ['rapeseed_oil', 10]],
    [['egg', 100], ['egg_white', 66], ['bagel', 90], ['spinach', 60]], [['tofu', 200], ['rice_white', 160], ['broccoli', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['raspberries', 100], ['walnuts', 15]], [['cod', 200], ['couscous', 180], ['zucchini', 150], ['olive_oil', 10]],
    [['egg', 100], ['rye_bread', 90], ['mushrooms', 100], ['gouda', 20]], [['chicken_breast', 150], ['black_beans', 130], ['rice_brown', 120], ['bell_pepper', 120]], [['cottage', 150], ['pineapple', 165]], [['shrimp', 180], ['pasta', 180], ['zucchini', 150], ['olive_oil', 14]],
    [['oats', 50], ['kefir', 240], ['strawberries', 150], ['chia', 12]], [['beef_mince_90', 130], ['potato', 220], ['mixed_salad', 150], ['olive_oil', 7]], [['greek_yogurt', 170], ['peach', 150], ['almonds', 14]], [['trout', 150], ['potato', 200], ['leek', 125], ['creme_fraiche', 20]],
    [['bread_ww', 60], ['peanut_butter', 16], ['banana', 120], ['greek_yogurt', 170]], [['salmon', 140], ['rice_basmati', 180], ['asparagus', 150]], [['skyr', 200], ['plum', 140]], [['chicken_breast', 130], ['chickpeas', 120], ['mixed_salad', 150], ['olive_oil', 10]]
  ]
};
export const MEAL_NAMES = [['الفطار', 'الفطور', 'Breakfast'], ['الغدا', 'الغداء', 'Lunch'], ['سناك', 'وجبة خفيفة', 'Snack'], ['العشا', 'العشاء', 'Dinner'], ['سناك الضحى', 'وجبة خفيفة صباحية', 'Morning snack']];
const round = g => g < 20 ? Math.round(g) : Math.round(g / 5) * 5;
// lower-carb system: eggs, fish, meat, cheese, nuts and olive oil carry the day; bread, rice and potato stay in small amounts
const TL = {
  eg: [
    [['egg', 150], ['white_cheese_lf', 60], ['bread_baladi', 75], ['cucumber', 100], ['olives', 20]], [['chicken_thigh', 180], ['potato', 230], ['mixed_salad', 150], ['olive_oil', 14]], [['greek_yogurt', 170], ['strawberries', 180], ['almonds', 28]], [['tuna_water', 112], ['bread_ww', 60], ['lettuce', 150], ['olive_oil', 10]],
    [['ful', 120], ['egg', 100], ['tahini', 15], ['tomato', 100]], [['beef_mince_90', 150], ['rice_white', 120], ['zucchini', 150], ['olive_oil', 7]], [['yogurt', 170], ['apple', 120], ['peanuts', 28]], [['quraish', 150], ['cucumber', 150], ['bread_baladi', 75], ['olive_oil', 10]],
    [['shakshuka', 250], ['egg', 50], ['bread_baladi', 75]], [['mullet', 200], ['rice_white', 120], ['arugula', 60], ['tahini', 20]], [['guava', 180], ['almonds', 28]], [['chicken_breast', 130], ['green_beans', 150], ['lettuce', 100], ['olive_oil', 14]],
    [['egg', 150], ['romi', 28], ['bread_ww', 60], ['tomato', 100]], [['beef_lean', 160], ['freekeh', 150], ['okra', 150], ['olive_oil', 14]], [['greek_yogurt', 170], ['peanut_butter', 16], ['orange', 160]], [['sardines', 90], ['bread_baladi', 75], ['mixed_salad', 150]],
    [['quraish', 150], ['olives', 20], ['bread_baladi', 75], ['tomato', 100], ['olive_oil', 7]], [['salmon', 160], ['potato', 180], ['spinach', 150]], [['yogurt', 170], ['strawberries', 180], ['almonds', 20]], [['egg', 100], ['white_cheese_lf', 60], ['cucumber', 100], ['bread_ww', 60]],
    [['egg', 150], ['ful', 100], ['cucumber', 100], ['olive_oil', 7]], [['chicken_breast', 170], ['molokhia', 200], ['rice_white', 140], ['ghee', 7]], [['quraish', 100], ['peach', 180], ['peanuts', 20]], [['tuna_water', 112], ['bell_pepper', 120], ['bread_baladi', 75], ['tahini', 20]],
    [['oats', 50], ['greek_yogurt', 170], ['almonds', 20], ['apple', 120]], [['lamb', 130], ['bulgur', 150], ['eggplant', 100], ['mixed_salad', 100]], [['egg', 100], ['cucumber', 100]], [['shrimp', 180], ['zucchini', 150], ['bread_baladi', 75], ['olive_oil', 14]]
  ],
  gulf: [
    [['egg', 150], ['labneh', 40], ['bread_samoli', 70], ['cucumber', 100], ['olives', 20]], [['chicken_thigh', 180], ['rice_basmati', 140], ['mixed_salad', 150], ['olive_oil', 10]], [['laban', 250], ['almonds', 28]], [['tuna_water', 112], ['bread_pita_white', 60], ['lettuce', 150], ['tahini', 20]],
    [['egg', 100], ['white_cheese_lf', 60], ['bread_tamees', 75], ['tomato', 100]], [['salmon', 170], ['bulgur', 140], ['zucchini', 150]], [['greek_yogurt', 170], ['strawberries', 180], ['pistachios', 20]], [['chicken_breast', 130], ['mixed_salad', 150], ['avocado', 70], ['bread_pita_white', 60]],
    [['ful', 120], ['egg', 100], ['olive_oil', 10], ['tomato', 100]], [['lamb', 140], ['rice_basmati', 140], ['okra', 150], ['cucumber', 100]], [['laban', 250], ['cashews', 20]], [['shrimp', 170], ['bell_pepper', 120], ['bread_samoli', 70], ['olive_oil', 14]],
    [['egg', 150], ['cheddar', 28], ['cucumber', 100], ['bread_pita_white', 60]], [['kanad', 190], ['rice_basmati', 140], ['spinach', 150], ['olive_oil', 14]], [['cottage', 150], ['kiwi', 90], ['almonds', 20]], [['beef_lean', 130], ['mixed_salad', 150], ['chickpeas', 60], ['tahini', 20]],
    [['labneh', 60], ['egg', 100], ['bread_tamees', 75], ['olives', 20], ['tomato', 100]], [['chicken_breast', 170], ['jareesh', 230], ['eggplant', 100], ['olive_oil', 10]], [['greek_yogurt', 170], ['dates', 16], ['pistachios', 28]], [['sardines', 90], ['bread_pita_white', 60], ['lettuce', 150]],
    [['egg', 150], ['white_cheese_lf', 60], ['bread_samoli', 70], ['arugula', 40]], [['beef_mince_90', 160], ['potato', 180], ['green_beans', 150], ['olive_oil', 7]], [['yogurt', 170], ['apple', 120], ['almonds', 20]], [['hammour', 170], ['broccoli', 150], ['olive_oil', 14]],
    [['oats', 50], ['laban', 240], ['almonds', 20], ['dates', 16]], [['shrimp', 200], ['vermicelli', 140], ['tomato', 100], ['olive_oil', 14]], [['cottage', 150], ['cantaloupe', 190], ['cashews', 15]], [['egg', 150], ['avocado', 70], ['bread_pita_white', 60], ['cucumber', 100]]
  ],
  intl: [
    [['egg', 150], ['avocado', 70], ['bread_ww', 60], ['tomato', 100]], [['chicken_thigh', 180], ['quinoa', 150], ['broccoli', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['raspberries', 140], ['walnuts', 20]], [['salmon', 140], ['sweet_potato', 150], ['asparagus', 150], ['olive_oil', 7]],
    [['quark_low', 250], ['blueberries', 120], ['flaxseed', 10], ['almonds', 20]], [['tuna_water', 168], ['mixed_salad', 150], ['avocado', 70], ['bread_ww', 90]], [['apple', 180], ['peanut_butter', 24]], [['beef_lean', 160], ['potato', 180], ['green_beans', 150], ['olive_oil', 14]],
    [['egg', 100], ['gouda', 28], ['spinach', 100], ['rye_whole', 75]], [['salmon', 160], ['rice_brown', 140], ['cauliflower', 125], ['olive_oil', 7]], [['cottage', 150], ['strawberries', 180], ['almonds', 20]], [['turkey_breast', 130], ['mixed_salad', 150], ['feta', 42], ['olive_oil', 10]],
    [['egg', 150], ['mushrooms', 100], ['mozzarella', 28], ['bread_ww', 60]], [['chicken_breast', 170], ['couscous', 150], ['zucchini', 150], ['olive_oil', 14]], [['greek_yogurt', 170], ['kiwi', 90], ['walnuts', 20]], [['shrimp', 180], ['avocado', 70], ['mixed_salad', 150], ['bread_ww', 60]],
    [['oats', 50], ['greek_yogurt', 170], ['almond_butter', 16], ['strawberries', 120]], [['beef_mince_90', 160], ['black_beans', 80], ['bell_pepper', 150], ['avocado', 50]], [['egg', 100], ['cucumber', 100]], [['cod', 200], ['potato', 180], ['brussels', 150], ['olive_oil', 14]],
    [['egg', 100], ['turkey_slices', 56], ['bagel', 75], ['tomato', 100]], [['salmon', 150], ['chickpeas', 80], ['mixed_salad', 150], ['olive_oil', 7]], [['kefir', 240], ['almonds', 28]], [['chicken_breast', 150], ['broccoli', 150], ['cheddar', 28], ['rice_brown', 90]],
    [['cottage', 200], ['peach', 180], ['walnuts', 20]], [['ribeye', 150], ['sweet_potato', 180], ['asparagus', 150]], [['skyr', 170], ['plum', 140], ['hazelnuts', 20]], [['egg', 150], ['spinach', 100], ['bread_ww', 90], ['olive_oil', 7]]
  ]
};
// Ramadan (1.1.0): suhoor with slow carbs, protein and water-rich food; iftar opens with dates, water and soup, then a
// normal plate; a light snack and a small late meal. Same calories and protein as the normal plan.
const TR = {
  eg: [
    [['ful', 170], ['egg', 100], ['bread_baladi', 50], ['yogurt', 170], ['cucumber', 100]], [['dates', 30], ['lentil_soup', 250], ['chicken_breast', 150], ['rice_white', 160], ['mixed_salad', 150]], [['greek_yogurt', 170], ['banana', 100]], [['quraish', 100], ['bread_ww', 40], ['tomato', 100]],
    [['oats', 60], ['milk_skim', 250], ['dates', 20], ['peanut_butter', 16]], [['dates', 30], ['beef_lean', 150], ['freekeh', 160], ['molokhia', 200], ['mixed_salad', 100]], [['guava', 150], ['almonds', 20]], [['egg', 100], ['white_cheese_lf', 60], ['bread_baladi', 40], ['cucumber', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_ww', 60], ['quraish', 100], ['tomato', 100]], [['dates', 30], ['lentil_soup', 250], ['tilapia', 200], ['rice_white', 160], ['mixed_salad', 150]], [['yogurt', 170], ['dates', 20], ['oats', 30]], [['tuna_water', 112], ['bread_baladi', 40], ['lettuce', 100]],
    [['ful', 150], ['tahini', 15], ['egg', 100], ['bread_baladi', 50], ['cucumber', 100]], [['dates', 30], ['chicken_breast', 150], ['mahshi', 200], ['mixed_salad', 150]], [['greek_yogurt', 170], ['apple', 150]], [['cottage', 150], ['cucumber', 100]],
    [['ful', 170], ['quraish', 100], ['bread_baladi', 50], ['cucumber', 100]], [['dates', 24], ['lentil_soup', 250], ['chicken_thigh', 150], ['potato', 220], ['mixed_salad', 150]], [['yogurt', 170], ['orange', 130]], [['egg', 100], ['bread_ww', 60], ['tomato', 100]],
    [['oats', 60], ['greek_yogurt', 170], ['banana', 120]], [['dates', 24], ['shrimp', 180], ['rice_white', 180], ['molokhia', 200], ['olive_oil', 10]], [['strawberries', 150], ['almonds', 20]], [['tuna_water', 112], ['bread_baladi', 50], ['cucumber', 100]],
    [['egg', 100], ['ful', 120], ['bread_baladi', 50], ['yogurt', 170]], [['dates', 24], ['lentil_soup', 250], ['beef_lean', 140], ['pasta', 180], ['mixed_salad', 150]], [['mango', 165], ['peanuts', 15]], [['quraish', 150], ['bread_ww', 30], ['tomato', 100]]
  ],
  gulf: [
    [['egg', 100], ['labneh', 50], ['bread_samoli', 60], ['laban', 250], ['cucumber', 100]], [['dates', 30], ['lentil_soup', 250], ['chicken_breast', 150], ['rice_basmati', 160], ['mixed_salad', 150]], [['greek_yogurt', 170], ['banana', 100]], [['white_cheese_lf', 60], ['bread_tamees', 50], ['tomato', 100]],
    [['oats', 60], ['milk_low', 250], ['dates', 20]], [['dates', 30], ['lentil_soup', 250], ['hammour', 200], ['rice_basmati', 160], ['mixed_salad', 150]], [['laban', 250], ['almonds', 20]], [['egg', 100], ['bread_pita_white', 50], ['cucumber', 100]],
    [['ful', 170], ['bread_pita_white', 50], ['yogurt', 170], ['tomato', 100]], [['dates', 30], ['harees', 300], ['mixed_salad', 150]], [['greek_yogurt', 170], ['dates', 20], ['oats', 30]], [['tuna_water', 112], ['bread_samoli', 50], ['lettuce', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_samoli', 60], ['labneh', 40], ['cucumber', 100]], [['dates', 30], ['kabsa_chicken', 330], ['mixed_salad', 150]], [['laban', 250], ['apple', 150]], [['cottage', 150], ['cucumber', 100]],
    [['oats', 60], ['laban', 240], ['banana', 120]], [['dates', 24], ['lentil_soup', 250], ['kanad', 180], ['rice_basmati', 180], ['mixed_salad', 150]], [['greek_yogurt', 170], ['mango', 165]], [['egg', 100], ['bread_samoli', 70], ['cucumber', 100]],
    [['ful', 170], ['egg', 50], ['bread_pita_white', 60], ['cucumber', 100]], [['dates', 24], ['jareesh', 200], ['chicken_breast', 150], ['mixed_salad', 150]], [['yogurt', 170], ['orange', 130], ['almonds', 14]], [['white_cheese_lf', 60], ['bread_tamees', 50], ['tomato', 100]],
    [['cottage', 150], ['bread_samoli', 70], ['cucumber', 100], ['olives', 20]], [['dates', 24], ['lentil_soup', 250], ['beef_lean', 150], ['bulgur', 180], ['mixed_salad', 150]], [['laban', 240], ['pistachios', 14]], [['tuna_water', 112], ['potato', 150], ['lettuce', 100]]
  ],
  intl: [
    [['oats', 60], ['greek_yogurt', 170], ['blueberries', 80], ['almonds', 20]], [['dates', 30], ['lentil_soup', 250], ['chicken_breast', 150], ['rice_basmati', 160], ['mixed_salad', 150]], [['banana', 120], ['peanut_butter', 16]], [['cottage', 150], ['cucumber', 100]],
    [['egg', 100], ['egg_white', 66], ['bread_ww', 60], ['avocado', 50], ['tomato', 100]], [['dates', 30], ['salmon', 150], ['quinoa', 180], ['broccoli', 150]], [['greek_yogurt', 170], ['apple', 150]], [['turkey_slices', 80], ['bread_ww', 40], ['lettuce', 100]],
    [['oats', 60], ['milk_low', 250], ['dates', 20], ['peanut_butter', 16]], [['dates', 30], ['lentil_soup', 250], ['beef_lean', 150], ['sweet_potato', 200], ['mixed_salad', 150]], [['yogurt', 170], ['raspberries', 80]], [['egg', 100], ['bread_ww', 40], ['cucumber', 100]],
    [['egg', 100], ['gouda', 30], ['rye_bread', 90], ['spinach', 80]], [['dates', 30], ['chicken_breast', 150], ['potato', 220], ['green_beans', 150], ['olive_oil', 10]], [['greek_yogurt', 170], ['banana', 100]], [['tuna_water', 112], ['rice_cakes', 20], ['cucumber', 100]],
    [['skyr', 200], ['muesli', 50], ['strawberries', 150]], [['dates', 24], ['lentil_soup', 250], ['turkey_breast', 140], ['rice_brown', 180], ['mixed_salad', 150]], [['apple', 150], ['almonds', 20]], [['egg', 100], ['bread_ww', 60], ['spinach', 90]],
    [['oats', 60], ['kefir', 240], ['banana', 120], ['chia', 12]], [['dates', 24], ['shrimp', 180], ['pasta', 180], ['zucchini', 150], ['olive_oil', 10]], [['cottage', 150], ['pineapple', 165]], [['chicken_breast', 100], ['tortilla', 50], ['lettuce', 100]],
    [['egg', 100], ['bread_ww', 60], ['cottage', 100], ['tomato', 100]], [['dates', 24], ['pea_soup', 250], ['cod', 180], ['potato', 220], ['green_beans', 125], ['olive_oil', 10]], [['protein_milk', 330], ['peach', 150]], [['turkey_slices', 84], ['bread_ww', 60], ['cucumber', 100]]
  ]
};
// ---------- how many meals (2 to 5) ----------
// A meal keeps its number whatever the count is (0 breakfast, 1 lunch, 2 snack, 3 dinner, 4 the second snack before lunch), so the
// ticked meals and the food log stay right when the user changes the count. A meal that is not used that day is an empty list.
const SLOTS = { 2: [1, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3], 5: [0, 4, 1, 2, 3] }, RAM_SLOTS = { 2: [0, 1], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
export const mealCount = (p = db.profile) => { const c = n(p && p.meals), v = c >= 2 && c <= 5 ? Math.round(c) : 4; return p && p.ramadan ? Math.min(4, v) : v; };
export const mealSlots = (p = db.profile) => (p && p.ramadan ? RAM_SLOTS : SLOTS)[mealCount(p)]; // in the order of the day
// the second snack: the first of these with nothing the day already has
const SNACK2 = [[['laban', 240], ['dates', 24]], [['yogurt', 170], ['apple', 150]], [['milk_skim', 245], ['banana', 120]], [['kefir', 240], ['strawberries', 150]], [['quraish', 100], ['orange', 130]], [['cottage', 113], ['pineapple', 165]], [['greek_yogurt', 170], ['strawberries', 150]], [['rice_cakes', 18], ['peanut_butter', 16]], [['egg', 100], ['cucumber', 100]], [['turkey_slices', 56], ['bread_ww', 30]], [['orange', 130], ['walnuts', 14]], [['apple', 150], ['cashews', 14]], [['guava', 150], ['pistachios', 14]], [['banana', 120], ['peanuts', 14]]];
const SNACK2_LOW = [[['egg', 100], ['cucumber', 100]], [['greek_yogurt', 170], ['strawberries', 150]], [['cheddar', 28], ['walnuts', 14]], [['cottage', 113], ['tomato', 100]], [['turkey_slices', 56], ['olives', 30]], [['yogurt', 170], ['cashews', 14]], [['quraish', 100], ['cucumber', 100]], [['apple', 150], ['peanut_butter', 16]], [['strawberries', 150], ['pistachios', 14]]];
const BOWL = new Set(['oats', 'granola', 'cornflakes', 'chia', 'honey', 'peanut_butter', 'almond_butter', 'muesli', 'flaxseed', 'makhana', 'pekmez', 'jaggery']); // breakfast bowls do not go on a dinner plate
function mealsFor(ms, count, ramadan, low, d, region) {
  if (count === 4) return ms; const out = copy(ms), put = (to, x) => { const o = out.flat().find(y => y.id === x.id); if (o) o.g += Math.round(x.g / 2); else out[to].push(x); };
  if (count === 5) { const have = new Set(out.flat().map(x => x.id)), pool = new Set(foodsFor(true, region).map(f => f.id)), S2 = low ? SNACK2_LOW : SNACK2, L = SNACKS[region] ? SNACKS[region].concat(S2) : S2, ok = L.map((_, i) => L[(i + d * 2) % L.length]).filter(s => s.every(([id]) => pool.has(id) && !isBlocked(id))); const s = ok.find(q => q.every(([id]) => !have.has(id))) || ok[0] || [['apple', 150]]; out[4] = s.map(([id, g]) => ({ id, g })); return out; }
  const kinds = m => new Set(out[m].map(x => kindOf(D.foodById[x.id])));
  if (ramadan) { // the late meal goes into suhoor and iftar, and with two meals the snack too
    const late = out[3]; out[3] = []; late.forEach(x => { const k = kindOf(D.foodById[x.id]); if (!kinds(0).has(k)) put(0, x); });
    if (count === 2) { const s = out[2]; out[2] = []; s.forEach(x => put(['milk', 'cheese'].includes(kindOf(D.foodById[x.id])) ? 0 : 1, x)); } return out; }
  const snack = out[2]; out[2] = []; // the snack: fruit after lunch, dairy with dinner, the rest with breakfast
  snack.forEach(x => { const k = kindOf(D.foodById[x.id]); if (count === 2 && BOWL.has(x.id)) return; put(k === 'fruit' ? 1 : count === 3 && !['milk', 'cheese', 'protein', 'supp'].includes(k) ? 0 : 3, x); });
  if (count === 2) { const b = out[0]; out[0] = []; b.forEach(x => { const k = kindOf(D.foodById[x.id]); if (k === 'fruit') return put(1, x); if (BOWL.has(x.id) || k === 'milk') return; if (['protein', 'cheese', 'legume', 'dish'].includes(k) ? out[3].length < 7 : !kinds(3).has(k)) put(3, x); }); }
  return out;
}
// ---------- one day of meals that reaches the number ----------
// Accepted limits for calories, protein, carbs and fat. planFit says which ones a day is inside; the screen warns when one is not.
// Carbs are total carbs (the fibre inside them is shown apart: f.fi).
export const PLAN_LIMITS = { kcal: 0.05, protein: 0.05, carbs: 0.05, fat: 0.05 };
// foods counted in pieces: [grams of one step]. An egg is never 85 g.
const PIECE = { egg: 50, egg_white: 33 };
const GRAM_STEP = Object.assign({ bread_baladi: 25, bread_ww: 15, bread_white: 14, bread_pita_white: 15, bread_fino: 15, bread_samoli: 35, bread_tamees: 25, bread_ragag: 15, bagel: 25, tortilla: 25, rice_cakes: 9, bakhsamat: 15, dates: 8, protein_bar: 30, tuna_water: 28, turkey_slices: 28, falafel: 17, olive_oil: 1, sunflower_oil: 1, ghee: 1, butter: 1, almonds: 2, walnuts: 2, cashews: 2, pistachios: 2, peanuts: 2, tahini: 3, peanut_butter: 2, almond_butter: 2, chia: 2,
  roti: 20, jowar_roti: 25, paratha: 40, naan: 45, idli: 40, dosa: 40, simit: 55, lavash: 30, pide_bread: 25, rye_bread: 45, rye_whole: 25, baguette: 20, crispbread: 10, croissant: 30, dried_apricot: 8, dried_figs: 20, hazelnuts: 2, sunflower_seeds: 2, flaxseed: 2, mustard_oil: 1, rapeseed_oil: 1, pastirma: 15, sucuk: 10, sarma: 25, samosa: 40, baklava: 45 }, PIECE);
// the most of one food in one meal (grams), so a big target adds food instead of one huge plate
const MOST = { egg: 200, egg_white: 165, oats: 100, whey: 60, protein_bar: 60, olives: 60, chia: 24, lentil_soup: 400, granola: 80, cornflakes: 90, rice_cakes: 54, tuna_water: 224, dates: 64, avocado: 140, honey: 21, protein_milk: 330, turkey_slices: 140, white_cheese_lf: 120, labneh: 90, cheddar: 56, romi: 56, mozzarella: 84, feta: 84, halawa: 30, hummus: 100, falafel: 102, beef_liver: 150, sujuk_eg: 150, sausage_chicken: 150, turkey_bacon: 48,
  menemen: 250, egg_curry: 250, gozleme: 200, iskender: 380, borek: 180, makhana: 40, muesli: 80, crispbread: 50, soya_chunks: 210, paneer: 120, paneer_lf: 210, roasted_chana: 60, sucuk: 50, pastirma: 60, kasar: 56, beyaz_peynir: 90, gouda: 56, emmental: 56, camembert: 60, parmesan: 20, halloumi: 84, goat_cheese: 60, ricotta: 150, lor: 210, dried_apricot: 48, dried_figs: 60, jaggery: 15, pekmez: 20, salmon_smoked: 100, flaxseed: 20, coconut: 30, ezogelin: 400, tarhana: 400, pea_soup: 400, sambar: 300, raita: 250, cacik: 250, poha: 320, upma: 320, dal_tadka: 320, moong_dal: 320, rajma: 320, chole: 320, keema: 320, palak_paneer: 320, paneer_masala: 250, butter_chicken: 320, chicken_curry: 380, fish_curry: 380 };
const mostOf4 = f => MOST[f.id] || (f.g.startsWith('prot_') ? 280 : f.g === 'fat' ? (f.k > 700 ? 28 : 42) : f.g === 'starch' ? (f.k > 200 ? 200 : 380) : f.g === 'dairy' ? 340 : f.g === 'mixed' ? 450 : f.g === 'sugar' ? 60 : 320);
// fewer meals = bigger plates
const mostOf = f => mostOf4(f) * (f.g === 'fat' ? 1 : { 2: 1.6, 3: 1.25 }[mealCount()] || 1);
const stepOf = f => GRAM_STEP[f.id] || (f.g === 'veg' || f.g === 'fruit' ? 10 : 5);
const whole = (f, g) => { const p = PIECE[f.id] || (GRAM_STEP[f.id] > 5 ? GRAM_STEP[f.id] : 0); return p ? Math.max(p, Math.round(g / p) * p) : round(g); };
// the four numbers of a day. A target without fat or carbs (the sample day) gets the balanced ones.
const goalOf = tg => { const f = tg.fat || tg.kcal * DIETS.bal / 9; return [tg.kcal, tg.protein, Math.max(20, tg.carbs || (tg.kcal - tg.protein * 4 - f * 9) / 4), f]; };
export const totalsOf = xs => xs.reduce((s, x) => { const f = D.foodById[x.id], g = x.g / 100; s.k += f.k * g; s.p += f.p * g; s.c += f.c * g; s.f += f.f * g; s.fi += n(f.fi) * g; return s; }, { k: 0, p: 0, c: 0, f: 0, fi: 0 });
export const planFit = (meals, tg) => { const s = totalsOf(meals.flat()), T4 = goalOf(tg), L4 = Object.values(PLAN_LIMITS), ok = [s.k, s.p, s.c, s.f].map((v, i) => Math.abs(v - T4[i]) <= T4[i] * L4[i]); return Object.assign(s, { kcalOk: ok[0], protOk: ok[1], carbOk: ok[2], fatOk: ok[3], ok: ok.every(Boolean) }); };
// how far a day is: small up to about 2%, steep from 3.5% on
const cost4 = r => { let s = 0; for (let m = 0; m < 4; m++) { const e = Math.abs(r[m]), o = e - 0.035; s += 2500 * e * e; if (o > 0) s += 40000 * o * o + 300 * o; } return s; };
// rows of the day: a = share of each target in one gram, lo/hi = allowed grams, g0 = the amount in the template
// whole eggs never grow past what eggCap gave this day
const rowsOf = (items, T4) => items.map(x => { const f = D.foodById[x.id], st = stepOf(f), a = [f.k, f.p, f.c, f.f].map((v, m) => v / 100 / T4[m]);
  if (x.lock) return { x, st, a, lo: x.g, hi: x.g, g: x.g, g0: x.g, fix: true };
  const hi = x.id === 'egg' ? x.g : Math.max(st, Math.floor(Math.max(mostOf(f), x.g) / st) * st), veg = f.g === 'veg', g0 = x.g; return { x, st, a, lo: Math.min(hi, Math.max(st, Math.ceil(x.g * (veg ? 0.6 : 0.35) / st) * st)), hi: veg ? Math.min(hi, Math.max(st, Math.ceil(x.g * 1.4 / st) * st)) : hi, g: g0, g0 }; });
const missing = xs => { const r = [-1, -1, -1, -1]; for (const i of xs) for (let m = 0; m < 4; m++) r[m] += i.a[m] * i.g; return r; };
// the amounts closest to the template that reach the four numbers (least squares; a food that hits its limit stays there)
function solve(xs) {
  const LAM = 1 / 2500, held = new Set(xs.filter(i => i.fix)); xs.forEach(i => { i.g = Math.min(i.hi, Math.max(i.lo, i.g0)); });
  for (let turn = 0; turn < 8; turn++) {
    const free = xs.filter(i => !held.has(i)); if (!free.length) break; free.forEach(i => { i.g = i.g0; }); const r = missing(xs);
    const M = [0, 1, 2, 3].map(a => [0, 1, 2, 3].map(b => (a === b ? LAM : 0) + free.reduce((s, i) => s + i.a[a] * i.a[b] * i.g0 * i.g0, 0)).concat(-r[a]));
    for (let c = 0; c < 4; c++) { let p = c; for (let q = c + 1; q < 4; q++) if (Math.abs(M[q][c]) > Math.abs(M[p][c])) p = q; [M[c], M[p]] = [M[p], M[c]]; for (let q = 0; q < 4; q++) if (q !== c) { const z = M[q][c] / M[c][c]; for (let k = c; k < 5; k++) M[q][k] -= z * M[c][k]; } }
    const y = M.map((row, k) => row[4] / row[k]); let out = 0;
    for (const i of free) { const g = i.g0 * (1 + i.g0 * i.a.reduce((s, v, m) => s + v * y[m], 0)); i.g = Math.min(i.hi, Math.max(i.lo, g)); if (g < i.lo - 1e-6 || g > i.hi + 1e-6) { held.add(i); out++; } }
    if (!out) break;
  }
  return cost4(missing(xs));
}
// whole steps (one food, or one up and one down) while the day gets closer to the numbers
function polish(xs) {
  const free = xs.filter(i => !i.fix), off = (i, g) => 0.6 * Math.log(g / i.g0) ** 2; free.forEach(i => { i.g = Math.min(i.hi, Math.max(i.lo, Math.round(i.g / i.st) * i.st)); });
  const r = missing(xs), t = [0, 0, 0, 0];
  for (let turn = 0; turn < 80; turn++) {
    const now = cost4(r); let best = -1e-6, mv = null; const moves = [];
    for (const i of free) for (const m of [-4, -2, -1, 1, 2, 4]) { const d = m * i.st; if (i.g + d < i.lo || i.g + d > i.hi) continue; const c = off(i, i.g + d) - off(i, i.g); moves.push([i, d, c]); for (let q = 0; q < 4; q++) t[q] = r[q] + i.a[q] * d; const v = cost4(t) - now + c; if (v < best) { best = v; mv = [[i, d]]; } }
    if (!mv) for (const [i, d, c] of moves) if (d > 0) for (const [j, e, h] of moves) { if (i === j || e > 0) continue; for (let q = 0; q < 4; q++) t[q] = r[q] + i.a[q] * d + j.a[q] * e; const v = cost4(t) - now + c + h; if (v < best) { best = v; mv = [[i, d], [j, e]]; } }
    if (!mv) break; for (const [i, d] of mv) { i.g += d; for (let q = 0; q < 4; q++) r[q] += i.a[q] * d; }
  }
  free.forEach(i => { i.x.g = i.g; }); return cost4(r);
}
const fitDay = (items, T4) => { const xs = rowsOf(items, T4); solve(xs); return polish(xs); };
// what can be added when the day is still short: [food, first amount, best meal]
const EXTRA = [['greek_yogurt', 170, 2], ['egg_white', 99, 0], ['tuna_water', 112, 3], ['chicken_breast', 100, 1], ['quraish', 100, 3], ['cottage', 113, 3], ['turkey_slices', 84, 3], ['shrimp', 100, 3], ['beef_lean', 80, 1], ['tofu', 100, 1], ['whey', 30, 2], ['rice_white', 160, 1], ['rice_basmati', 160, 1], ['potato', 150, 3], ['oats', 40, 0], ['bread_baladi', 50, 3], ['bread_ww', 60, 3], ['bread_pita_white', 60, 3], ['banana', 120, 2], ['apple', 150, 2], ['dates', 24, 2], ['almonds', 20, 2], ['peanuts', 20, 2], ['walnuts', 20, 2], ['avocado', 70, 3], ['peanut_butter', 16, 0], ['tahini', 15, 1], ['salmon', 100, 3], ['olive_oil', 7, 1], ['lentils', 150, 1], ['chickpeas', 120, 1],
  ['paneer_lf', 100, 3], ['soya_chunks', 120, 1], ['lor', 100, 3], ['skyr', 150, 2], ['quark_low', 150, 2], ['moong_dal', 200, 3], ['roti', 80, 3], ['lavash', 60, 3], ['hazelnuts', 20, 2]];
// an allergy removed a whole group (all dairy): protein food for protein food, anything else for fruit or starch
const INSTEAD = { prot: ['turkey_slices', 'tuna_water', 'chicken_breast', 'shrimp', 'beef_lean', 'tofu', 'camel', 'gizzards', 'soya_chunks', 'lentils', 'chickpeas', 'whey', 'paneer_lf', 'lor'], other: ['apple', 'orange', 'banana', 'oats', 'potato', 'rice_white', 'rice_basmati', 'olive_oil', 'almonds'] };
// vegetarian without eggs: the egg of the plan becomes a cheese, not a second plate of soya
const EGG_TO = ['paneer_lf', 'quraish', 'lor', 'cottage', 'skyr', 'tofu'];
function safeFor(x, used, region) {
  if (vegOf() === 'noegg' && (x.id === 'egg' || x.id === 'egg_white')) { const pool = new Set(foodsFor(true, region).map(f => f.id)), id = EGG_TO.find(z => pool.has(z) && !isBlocked(z) && !used.has(z)); if (id) return { id, g: whole(D.foodById[id], D.foodById[x.id].p * x.g / D.foodById[id].p) }; }
  const s = swapList(x.id, x.g, region).find(y => !used.has(y.id)) || null; if (s) return { id: s.id, g: s.g };
  const f = D.foodById[x.id], ok = new Set(foodsFor(true, region).map(z => z.id)), prot = isProt(f) || f.g === 'dairy'; const id = INSTEAD[prot ? 'prot' : 'other'].find(z => ok.has(z) && !isBlocked(z) && !used.has(z)); if (!id) return null;
  const y = D.foodById[id]; return { id, g: whole(y, prot && f.p > 5 ? f.p * x.g / y.p : f.k * x.g / y.k) };
}
// the meal an added food goes to when its usual one is not used
const slotFor = (m, slots) => slots.includes(m) ? m : m === 2 ? slots[slots.length - 1] : slots[0];
// ---- whole eggs (owner's decision): at most 7 a week and 2 a day in the plan, the rest are whites. With diabetes or high cholesterol: 3 a week, 1 a day.
export const EGGS = { week: 7, day: 2, lowWeek: 3, lowDay: 1 }, EGG_IN = { shakshuka: 2, menemen: 2, egg_curry: 2 }; // a plate of these counts as 2
const lowEgg = () => !!(db.profile && db.profile.lowEgg);
const eggsOf = xs => xs.reduce((s, x) => s + (x.id === 'egg' ? x.g / 50 : EGG_IN[x.id] || 0), 0);
// the eggs of each day of the week: every day that has eggs gets one first, then a second one while the week allows it
function eggWeek(dayOf) {
  const lo = lowEgg(), days = [0, 1, 2, 3, 4, 5, 6].map(d => dayOf(d).flat()), out = days.map(() => 0); let left = lo ? EGGS.lowWeek : EGGS.week;
  if (!lo) days.forEach((xs, d) => { const q = xs.reduce((a, x) => a + (EGG_IN[x.id] || 0), 0); left -= q; if (q) out[d] = -1; }); // the dish already is that day's eggs
  for (let turn = 1; turn <= (lo ? EGGS.lowDay : EGGS.day); turn++) days.forEach((xs, d) => { const e = xs.reduce((a, x) => a + (x.id === 'egg' ? x.g / 50 : 0), 0); if (left > 0 && out[d] >= 0 && out[d] === turn - 1 && e >= turn) { out[d] = turn; left--; } });
  return out.map(x => Math.max(0, x));
}
function eggCap(meals, allow, region) {
  let left = allow; const pool = new Set(foodsFor(true, region).map(f => f.id));
  return meals.map(ms => { const out = [], add = (id, g) => { const o = out.find(y => y.id === id); if (o) o.g += g; else out.push({ id, g }); };
    ms.forEach(x => {
      if (EGG_IN[x.id] && lowEgg()) { const id = ['ful', 'quraish', 'cottage', 'lor', 'paneer_lf'].find(z => pool.has(z) && !isBlocked(z) && !ms.some(y => y.id === z)); return id ? add(id, id === 'ful' ? 170 : 150) : add('egg_white', 99); }
      if (x.id !== 'egg') return add(x.id, x.g);
      const q = Math.round(x.g / 50), yes = Math.min(q, left); left -= yes; if (yes) add('egg', yes * 50); if (q > yes) add('egg_white', (q - yes) * 33 + (yes ? 0 : 33)); });
    return out; });
}
const planCache = new Map();
const copy = ms => ms.map(m => m.map(x => ({ id: x.id, g: x.g })));
export function planDay(dayIdx, tg, region = food()) {
  const ramadan = !!(db.profile && db.profile.ramadan), low = tg && tg.diet === 'low', base = ramadan ? TR : low ? TL : T, kind = ramadan ? 'ram' : low ? 'low' : 'bal', veg = vegOf(), has = id => !!D.foodById[id] && D.foodById[id].ed.includes(region), tpl = veg ? vegWeek(region, kind, has) : base[region] || WEEKS[kind][region] || base.eg, d = ((dayIdx % 7) + 7) % 7, count = mealCount(), slots = mealSlots();
  const raw = d => [0, 1, 2, 3].map(m => (tpl[d * 4 + m] || []).map(([id, g]) => ({ id, g })).filter(x => D.foodById[x.id] && x.g > 0)), dayOf = d => mealsFor(raw(d), count, ramadan, low, d, region);
  const block = [...blockedSet()].sort();
  const key = tg && tg.kcal ? [region, veg, ramadan, count, low, lowEgg(), d, tg.kcal, tg.protein, tg.fat || '', tg.carbs || '', block.join(), D.foods.length, D.foods.reduce((s, f) => s + f.k + f.p * 7 + f.f * 3 + f.c * 2, 0)].join('|') : ''; // the last part changes when the admin edits a food
  if (key && planCache.has(key)) return copy(planCache.get(key));
  let meals = dayOf(d);
  if (block.length) { const used = new Set(meals.flat().map(x => x.id)); meals = meals.map(ms => ms.map(x => { if (!isBlocked(x.id)) return x; const s = safeFor(x, used, region); if (s) used.add(s.id); return s; }).filter(Boolean)); // many allergies at once: a meal is never left empty
    meals = meals.map((ms, m) => { if (ms.length || !slots.includes(m)) return ms; const id = ['potato', 'rice_white', 'chicken_breast', 'apple'].find(z => !isBlocked(z)); return id ? [{ id, g: 150 }] : ms; }); }
  if (!isBlocked('egg')) meals = eggCap(meals, eggWeek(dayOf)[d], region);
  if (key) {
    const T4 = goalOf(tg), pool = new Set(foodsFor(true, region).map(f => f.id)), base0 = copy(meals); let cost = fitDay(meals.flat(), T4), tpl0 = base0;
    // still off: add one food, or take one away, whichever helps most (up to 5 times)
    for (let turn = 0; turn < 5 && cost > 3; turn++) {
      const have = new Set(tpl0.flat().map(x => x.id)), tries = [];
      const look = t => tries.push({ t, c: solve(rowsOf(t.flat(), T4)) });
      for (const [id, g, m] of EXTRA) if (!have.has(id) && pool.has(id) && !isBlocked(id)) { const t = copy(tpl0); t[slotFor(m, slots)].push({ id, g }); look(t); }
      tpl0.forEach((ms, m) => ms.forEach((x, i) => { const f = D.foodById[x.id]; if (ms.length < 2 || f.g === 'veg' || (m === 1 && f.g.startsWith('prot_'))) return; const t = copy(tpl0); t[m].splice(i, 1); look(t); }));
      let best = null; tries.sort((a, b) => a.c - b.c).slice(0, 4).forEach(({ t }) => { const p = copy(t), c = fitDay(p.flat(), T4); if (!best || c < best.c) best = { c, p, t }; });
      if (!best || best.c > cost * 0.9) break; meals = best.p; tpl0 = best.t; cost = best.c;
    }
    if (planCache.size > 120) planCache.clear(); planCache.set(key, copy(meals));
  }
  return meals;
}
export const itemK = x => { const f = D.foodById[x.id]; return f ? f.k * x.g / 100 : 0; };
export const itemP = x => { const f = D.foodById[x.id]; return f ? f.p * x.g / 100 : 0; };
export const itemM = (x, k) => { const f = D.foodById[x.id]; return f ? f[k] * x.g / 100 : 0; };
// swaps are kept apart for the Ramadan plan (its meals are different)
export const swapKey = (region, d) => (db.profile && db.profile.ramadan ? 'r:' : '') + (mealCount() === 4 ? '' : mealCount() + 'm:') + region + ':' + (d % 7);
// ---------- swaps: the same kind of food only, the amount worked out on what that food is eaten for ----------
const KIND = { milk: ['milk_whole', 'milk_skim', 'milk_low', 'laban', 'yogurt', 'greek_yogurt', 'raib', 'kefir', 'protein_milk', 'skyr', 'quark_low', 'quark', 'buttermilk', 'ayran', 'suzme', 'chaas'], legume: ['ful', 'falafel', 'lentils', 'lentil_soup', 'chickpeas', 'white_beans', 'black_beans', 'hummus', 'moong_dal', 'dal_tadka', 'dal_makhani', 'rajma', 'chole', 'sambar', 'roasted_chana', 'kuru_fasulye', 'nohut', 'ezogelin', 'lentil_kofte', 'pea_soup', 'lentil_stew'], supp: ['whey', 'protein_bar'], drink: ['soda', 'orange_juice', 'lassi', 'masala_chai'], syrup: ['honey', 'sugar', 'molasses', 'date_syrup', 'maple_syrup', 'jam', 'jaggery', 'pekmez'] };
const KIND_OF = Object.fromEntries(Object.entries(KIND).flatMap(([k, ids]) => ids.map(i => [i, k])));
export const kindOf = f => KIND_OF[f.id] || (f.g.startsWith('prot_') ? 'protein' : ({ starch: 'carb', dairy: 'cheese', mixed: 'dish', sugar: 'sweet' })[f.g] || f.g);
// what the amount keeps: protein, carbs, fat, or the calories when a food is a mix
export const MAIN = { protein: 'p', supp: 'p', milk: 'p', cheese: 'p', carb: 'c', fruit: 'c', veg: 'c', syrup: 'c', drink: 'c', fat: 'f', legume: 'k', dish: 'k', sweet: 'k' };
// grams of b that stand in for g grams of a, or 0 when it would take too much of it
function swapGrams(a, g, b) {
  const kind = kindOf(b), m = MAIN[kind]; if (!(b[m] > 0) || !(a[m] > 0)) return 0; let w = a[m] * g / b[m];
  if (kind === 'veg') w = Math.min(g * 1.5, Math.max(g * 0.5, w)); // vegetables: about the same plate
  const top = mostOf(b); if (w > top) { if (top < w * (kind === 'milk' || kind === 'cheese' ? 0.35 : 0.6)) return 0; w = Math.floor(top / stepOf(b)) * stepOf(b); } // the rest of the day covers what is missing
  return whole(b, w);
}
const goodSwap = (x, y) => { const a = D.foodById[x.id], b = y && D.foodById[y.id]; return !!b && b.id !== a.id && !isBlocked(b.id) && (!y.from || y.from === x.id) && kindOf(a) === kindOf(b) && swapGrams(a, x.g, b) > 0; };
// every food of the same kind from this region, closest in the other numbers first
export function swapList(id, grams, region = food()) {
  const a = D.foodById[id]; if (!a) return []; const kind = kindOf(a), was = ['p', 'c', 'f'].map(m => a[m] * grams / 100);
  return foodsFor(true, region).filter(f => f.id !== id && f.id !== 'egg' && !(EGG_IN[f.id] && lowEgg()) && kindOf(f) === kind && !isBlocked(f.id)) /* whole eggs come from the plan only, so the week stays inside its limit */.map(f => {
    const g = swapGrams(a, grams, f), v = ['p', 'c', 'f'].map(m => f[m] * g / 100);
    return { id: f.id, g, k: Math.round(f.k * g / 100), p: Math.round(v[0] * 10) / 10, c: Math.round(v[1]), f: Math.round(v[2]), d: Math.abs(v[0] - was[0]) * 4 + Math.abs(v[1] - was[1]) * 4 + Math.abs(v[2] - was[2]) * 9 };
  }).filter(x => x.g > 0 && (kind === 'veg' || D.foodById[x.id][MAIN[kind]] * x.g / 100 <= a[MAIN[kind]] * grams / 100 * 1.35 + 4)).sort((x, y) => x.d - y.d); // a food whose smallest portion is far more than what it replaces is left out
}
// ---- the day with the user's swaps. db.planSwaps[day] = { 'meal-item': { id, g, from }, $: { s: the numbers it was made for, g: amounts of the whole day } }
const sigOf = tg => [tg.kcal, tg.protein, Math.round(goalOf(tg)[2]), Math.round(goalOf(tg)[3])].join('/');
// put the swaps in, then move the other amounts until the day is back on its numbers. done: meals already eaten, they stay as they were (now)
function withSwaps(base, sw, tg, region, done = [], now = null) {
  const out = copy(base); let any = false;
  base.forEach((ms, m) => ms.forEach((x, i) => { const y = sw[m + '-' + i]; if (y && goodSwap(x, y)) { out[m][i] = { id: y.id, g: swapGrams(D.foodById[x.id], x.g, D.foodById[y.id]), sw: true }; any = true; } }));
  if (!any || !tg || !tg.kcal) return out;
  if (now) done.forEach(m => { if (now[m]) out[m] = now[m].map(x => ({ id: x.id, g: x.g, lock: true })); });
  out.flat().forEach(x => { if (x.sw) x.lock = true; }); const T4 = goalOf(tg), first = copy(out);
  let cost = fitDay(out.flat(), T4);
  if (cost > 3) { // the other foods are not enough: let the new one move a little too
    const again = first.map((ms, m) => ms.map((x, i) => Object.assign(x, out[m][i].lock && !out[m][i].sw ? { lock: true } : {}))); const xs = rowsOf(again.flat(), T4), tags = out.flat();
    xs.forEach((r, i) => { if (!tags[i].sw) return; r.lo = Math.max(r.st, Math.ceil(r.g0 * 0.8 / r.st) * r.st); r.hi = Math.max(r.lo, Math.min(r.hi, Math.floor(r.g0 * 1.2 / r.st) * r.st)); });
    solve(xs); const c = polish(xs); if (c < cost) { cost = c; again.forEach((ms, m) => ms.forEach((x, i) => { out[m][i].g = x.g; })); }
  }
  if (cost > 12) { // still off (an egg became a lean fish, and there is nothing left to raise): add one small thing to a meal that is not eaten yet
    const have = new Set(out.flat().map(x => x.id)), pool = new Set(foodsFor(true, region).map(f => f.id)); let best = null;
    for (const [id, g, m] of EXTRA) { if (have.has(id) || !pool.has(id) || isBlocked(id)) continue; const at = slotFor(m, mealSlots()), to = done.includes(at) ? mealSlots().slice().reverse().find(z => !done.includes(z)) : at; if (to == null) break;
      const t = out.map((ms, z) => ms.map(x => ({ id: x.id, g: x.g, lock: x.lock })).concat(z === to ? [{ id, g }] : [])), c = solve(rowsOf(t.flat(), T4)); if (!best || c < best.c) best = { c, t }; }
    if (best) { const c = fitDay(best.t.flat(), T4); if (c < cost * 0.7) return copy(best.t); }
  }
  return copy(out);
}
export function planDayWithSwaps(dayIdx, tg, region = food()) {
  const base = planDay(dayIdx, tg, region), sw = (db.planSwaps || {})[swapKey(region, dayIdx)]; if (!sw || !tg || !tg.kcal) return base;
  const keep = sw.$; // the amounts the user saw when they made the swap, while the numbers are the same
  if (keep && keep.s === sigOf(tg) && Array.isArray(keep.g) && keep.g.length === base.length && keep.b === dayKey(base)) { // one text a meal: 'id grams,id grams' (a food added at the end has no place in the plan itself)
    const out = keep.g.map((t, m) => !t ? [] : String(t).split(',').map((q, k) => { const [id, v] = q.split(' '), g = Number(v), x = base[m][k], y = sw[m + '-' + k]; return D.foodById[id] && g > 0 && !isBlocked(id) && (!x || id === x.id || (y && y.id === id && goodSwap(x, y))) ? { id, g } : null; }));
    if (out.every((ms, m) => ms.length >= base[m].length && ms.every(Boolean))) return out; }
  return withSwaps(base, sw, tg, region);
}
const dayKey = ms => ms.map(m => m.map(x => x.id + x.g).join('+')).join('|');
// make or undo (to = null) one swap. Gives back the other foods whose amounts moved: [{ id, from, to }]
export function setSwap(dayIdx, mi, ii, to, tg, region = food(), done = []) {
  const key = swapKey(region, dayIdx), base = planDay(dayIdx, tg, region), now = planDayWithSwaps(dayIdx, tg, region), all = db.planSwaps = db.planSwaps || {}, sw = all[key] = all[key] || {}, slot = mi + '-' + ii;
  if (to && to !== base[mi][ii].id) sw[slot] = { id: to, g: swapGrams(D.foodById[base[mi][ii].id], base[mi][ii].g, D.foodById[to]), from: base[mi][ii].id }; else delete sw[slot];
  delete sw.$; if (!Object.keys(sw).length && !done.length) delete all[key];
  const next = Object.keys(sw).length ? withSwaps(base, sw, tg, region, done, now) : base.map((ms, m) => done.includes(m) ? copy([now[m]])[0] : ms);
  if (all[key]) sw.$ = { s: sigOf(tg), b: dayKey(base), g: next.map(ms => ms.map(x => x.id + ' ' + x.g).join(',')) };
  const moved = []; next.forEach((ms, m) => ms.forEach((x, i) => { const o = now[m] && now[m][i]; if (o && o.id === x.id && o.g !== x.g) moved.push({ id: x.id, from: o.g, to: x.g }); else if (i >= base[m].length && !o) moved.push({ id: x.id, from: 0, to: x.g }); })); return moved;
}
// weekly shopping list: { id: { g, raw } }. raw = a cooked weight turned into what to buy.
// Dry goods: calories of the cooked food / calories of the dry one (USDA), because cooking only adds water. Meat and fish lose about a quarter of their weight.
const DRY = { rice_white: 0.36, rice_basmati: 0.36, rice_brown: 0.31, bulgur: 0.24, freekeh: 0.36, jareesh: 0.33, pasta: 0.43, vermicelli: 0.43, couscous: 0.3, quinoa: 0.33, lentils: 0.33, chickpeas: 0.43, white_beans: 0.42, black_beans: 0.39, moong_dal: 0.3, soya_chunks: 0.33, tr_pilaf: 0.33, bulgur_pilaf: 0.27 };
// boiled or roasted vegetables lose about a tenth; leaves (spinach, molokhia) shrink too differently to give one number
const VEG_COOK = ['potato', 'sweet_potato', 'corn', 'zucchini', 'eggplant', 'okra', 'cabbage', 'cauliflower', 'broccoli', 'green_beans', 'peas', 'asparagus', 'bottle_gourd', 'bitter_gourd', 'leek', 'brussels', 'red_cabbage', 'beetroot'];
// bought cooked (doner) or with the shell (mussels): a raw weight would only confuse
const NO_RAW = ['doner_beef', 'doner_chicken', 'mussels'];
export const buyWeight = (f, g) => f.st.en !== 'cooked' || NO_RAW.includes(f.id) ? { g, raw: false } : DRY[f.id] ? { g: g * DRY[f.id], raw: true } : f.g.startsWith('prot_') ? { g: g / 0.75, raw: true } : VEG_COOK.includes(f.id) ? { g: g / 0.9, raw: true } : { g, raw: false };
// the weight before cooking, for the plan screen: 0 = the food is not weighed cooked, or there is no good number
export const beforeCooking = (f, g) => { const b = f ? buyWeight(f, g) : null; return b && b.raw ? Math.round(b.g / 5) * 5 : 0; };
export function shoppingList(tg, region = food(), weeks = 1) {
  const tot = {};
  for (let d = 0; d < 7; d++) planDayWithSwaps(d, tg, region).flat().forEach(x => { tot[x.id] = (tot[x.id] || 0) + x.g * weeks; });
  return Object.fromEntries(Object.entries(tot).map(([id, g]) => [id, buyWeight(D.foodById[id], g)]));
}
export function weekIndex() { const d = new Date(); return (d.getDay() + 1) % 7; } // 0 = Saturday
// calorie auto-adjust (approved): compare 7-day average weights two weeks apart
export function autoAdjust(prevAvg, nowAvg, kg, goal, kcal, floor = 0, minor = false) {
  const v = paceKcal(prevAvg, nowAvg, kg, minor && goal === 'lose' ? 'keep' : goal, kcal); return Math.max(minor ? kcal : floor, v); // never under the safe minimum, and never lower under 18
}
export function paceKcal(prevAvg, nowAvg, kg, goal, kcal) {
  const wk = (nowAvg - prevAvg) / 2, pct = wk / kg * 100;
  if (goal === 'lose') { if (pct > -0.25) return kcal - 150; if (pct < -1.2) return kcal + 100; }
  if (goal === 'gain') { if (pct < 0.1) return kcal + 150; if (pct > 0.6) return kcal - 100; }
  if (goal === 'keep' || goal === 'fit') { if (Math.abs(pct) > 0.3) return kcal - Math.sign(pct) * 100; }
  return kcal;
}
export function weightSeries() { return (db.body || []).filter(b => n(b.weight) > 0).sort((a, b) => (a.ts || 0) - (b.ts || 0)); }
export function eatenOn(k) { const L = (db.flog || {})[k] || []; return { k: L.reduce((s, x) => s + n(x.kc), 0), p: L.reduce((s, x) => s + n(x.p), 0), c: L.reduce((s, x) => s + n(x.c), 0), f: L.reduce((s, x) => s + n(x.f), 0), list: L }; }
export const eatenToday = () => eatenOn(dateKey());
// ---- food log (P2-1). An entry: { t: its id, n, g, kc, p, c, f, meal: ticked in the plan, ml: meal chosen by the user, id: food in the list, r: values per 100 g for the rest }
export const FLOG_DAYS = 60; // the log keeps 60 days
export const mealOf = x => x.ml != null ? x.ml : x.meal != null ? x.meal : null; // old entries have no meal
export const shiftDay = (k, d) => { const [y, m, z] = k.split('-').map(Number); return dateKey(new Date(y, m - 1, z + d, 12).getTime()); };
export function logDay(k) { const now = dateKey(); return /^\d{4}-\d\d-\d\d$/.test(k || '') && shiftDay(k, 0) === k && k <= now && k > shiftDay(now, -FLOG_DAYS) ? k : now; } // a wrong or a far day = today
export function mealNow(h = new Date().getHours()) { const ram = db.profile && db.profile.ramadan, m = ram ? (h < 6 ? 0 : h < 20 ? 1 : 3) : h < 11 && h > 3 ? 0 : h < 17 && h > 3 ? 1 : 3; return mealSlots().includes(m) ? m : m === 0 ? mealSlots()[0] : ram ? 1 : 3; }
const vals = ([k, p, c, f], g) => ({ kc: Math.round(k * g / 100), p: Math.round(p * g / 10) / 10, c: Math.round(c * g / 100), f: Math.round(f * g / 100) });
export function foodEntry(o, g) { const f = o.id && D.foodById[o.id], r = f ? [f.k, f.p, f.c, f.f] : o.r.map(x => Math.round(n(x) * 100) / 100); return Object.assign({ n: o.n, g }, vals(r, g), f ? { id: o.id } : { r }); }
export function flogSet(k, t, ch) { // change an entry: { g } works the values out again, { kc, p } are for entries without an amount, { ml } moves it
  const x = ((db.flog || {})[k] || []).find(z => String(z.t) === String(t)); if (!x) return false;
  if (ch.g > 0 && ch.g !== x.g) { const f = x.id && D.foodById[x.id], r = f ? [f.k, f.p, f.c, f.f] : x.r || (x.g > 0 ? [x.kc, x.p, x.c, x.f].map(v => n(v) * 100 / x.g) : null); if (r) { if (!f && !x.r) x.r = r; Object.assign(x, vals(r, ch.g)); x.g = ch.g; } }
  if (ch.kc != null) x.kc = ch.kc; if (ch.p != null) x.p = ch.p; if (ch.ml != null && ch.ml !== mealOf(x)) x.ml = ch.ml; save(); return true;
}
export function flogDel(k, t) {
  const l = (db.flog || {})[k] || [], x = l.find(z => String(z.t) === String(t)); if (!x) return; db.flog[k] = l.filter(z => z !== x);
  if (x.meal != null && !db.flog[k].some(z => z.meal === x.meal) && db.mealDone && db.mealDone[k]) db.mealDone[k] = db.mealDone[k].filter(m => m !== x.meal); // the whole meal was deleted: it is not ticked any more
  save();
}
// deload: after 6 or more training weeks in a row (from the streak), one lighter week. db.deload = {until, last, snooze}
export const deloadOn = () => !!(db.deload && db.deload.until > Date.now());
export function deloadDue(now = Date.now()) {
  const d = db.deload || {}; if (deloadOn() || (d.snooze && d.snooze > now)) return false;
  const st = streak(); const since = d.last ? Math.floor((now - d.last) / (7 * 864e5)) : 99;
  return st.weeks >= 6 && since >= 6;
}
export function startDeload(now = Date.now()) { db.deload = { until: now + 7 * 864e5, last: now, snooze: 0 }; }
export function snoozeDeload(now = Date.now()) { db.deload = Object.assign({}, db.deload, { snooze: now + 14 * 864e5 }); }
export function logFood(entry, k = dateKey()) { const pBefore = eatenToday().p; db.flog[k] = db.flog[k] || []; let t = Date.now(); while (db.flog[k].some(x => x.t === t)) t++; /* its own id, so deleting one never deletes the rest of the meal */ db.flog[k].push(Object.assign({ t }, entry)); const ks = Object.keys(db.flog).sort(); while (ks.length > FLOG_DAYS) delete db.flog[ks.shift()]; save();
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
