// A temporary week: the same exercises and sets on more (or fewer) days, for this week only. The user's own routine comes back by itself.
// db.program.week = { until, days: K, keep: { days, lastDid }, order: [ids of the days that were shared out] } while it is on. The daily calories do not change (profile.days stays).
import { db, dateKey } from './store.js';
import { D, exFind } from './data.js';
import { weekStart } from './i18n.js';
import { applyInjury, n } from './calc.js';
const DAY = 864e5, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const monday = (now = Date.now()) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() - weekStart() + 7) % 7); return d; };
export const weekKeys = (now = Date.now()) => Array.from({ length: 7 }, (_, i) => { const d = monday(now); d.setDate(d.getDate() + i); return dateKey(d.getTime() + DAY / 2); });
const weekEnd = now => { const d = monday(now); d.setDate(d.getDate() + 7); return d.getTime(); };
export const weekOn = (p = db.program) => !!(p && p.week);
// where this week stands: the days of the routine not done yet, how many days were trained, how many days are left in the week
export function weekState(now = Date.now()) {
  const p = db.program; if (!p || !p.days.length) return null; const ks = weekKeys(now), today = dateKey(now), did = p.doneDays || {}, done = new Set(ks.map(k => did[k]).filter(Boolean)), src = p.week ? p.week.keep.days : p.days;
  const trained = ks.filter(k => did[k]).length, left = src.filter(d => !done.has(d.id) && (d.exercises || []).length), room = ks.filter(k => k > today || (k === today && !did[k])).length;
  const max = Math.min(room, left.reduce((s, d) => s + d.exercises.length, 0), 6 - trained); return { trained, left, room, options: Array.from({ length: Math.max(0, max) }, (_, i) => i + 1).map(k => k + trained).filter(k => k >= 2 && k - trained !== left.length), usual: trained + left.length };
}
// ---------- sharing the exercises out ----------
const SMALLS = new Set(['abs', 'calves', 'traps', 'adductors']);
const gOf = x => { const e = exFind(x.id || x.name); return e ? e.g : x.muscle || ''; }, big = x => { const e = exFind(x.id || x.name); return !!(e && e.cmp); };
// a superset stays together
function unitsOf(days) {
  const out = []; days.forEach(d => { let cur = null; d.exercises.forEach((x, i) => { if (!cur) { cur = { xs: [], day: d.id }; out.push(cur); } cur.xs.push(x); if (!x.ss || i === d.exercises.length - 1) cur = null; }); });
  out.forEach((u, i) => { u.i = i; u.s = u.xs.reduce((s, x) => s + x.sets.length, 0); u.m = {}; u.xs.forEach(x => { const g = gOf(x); u.m[g] = (u.m[g] || 0) + x.sets.length * (SMALLS.has(g) ? 0.4 : 1); }); }); return out;
}
function costOf(bins, want) {
  const mus = bins.map(b => { const m = {}; b.forEach(u => Object.entries(u.m).forEach(([g, v]) => { m[g] = (m[g] || 0) + v; })); return m; }); let c = 0;
  bins.forEach((b, i) => { const s = b.reduce((q, u) => q + u.s, 0); c += (s - want) ** 2 * 1.5 + (b.length ? 0 : 1000); const ids = b.flatMap(u => u.xs.map(x => x.id || x.name)); c += (ids.length - new Set(ids).size) * 60; // the same exercise twice in a day
    Object.values(mus[i]).forEach(v => { if (v > 8) c += (v - 8) ** 2; }); if (i) Object.entries(mus[i]).forEach(([g, v]) => { c += 6 * Math.min(v, mus[i - 1][g] || 0); }); }); return c; // the same muscle two days in a row
}
function share(units, k) {
  const want = units.reduce((s, u) => s + u.s, 0) / k, bins = Array.from({ length: k }, () => []);
  units.slice().sort((a, b) => b.s - a.s || a.i - b.i).forEach(u => { let best = null; bins.forEach((b, i) => { b.push(u); const c = costOf(bins, want); b.pop(); if (!best || c < best.c) best = { c, i }; }); bins[best.i].push(u); });
  let now = costOf(bins, want);
  for (let turn = 0; turn < 60; turn++) { let best = null;
    for (let a = 0; a < k; a++) for (let i = 0; i < bins[a].length; i++) for (let b = 0; b < k; b++) { if (a === b) continue;
      for (let j = -1; j < bins[b].length; j++) { if (j >= 0 && b < a) continue; const A = bins[a].slice(), B = bins[b].slice(), u = A[i]; if (j < 0) { A.splice(i, 1); B.push(u); } else { A[i] = B[j]; B[j] = u; }
        const t = bins.slice(); t[a] = A; t[b] = B; const c = costOf(t, want); if (c < now - 1e-6 && (!best || c < best.c)) best = { c, t }; } }
    if (!best) break; now = best.c; best.t.forEach((b, i) => { bins[i] = b; }); }
  return bins.map(b => b.sort((x, y) => (big(y.xs[0]) - big(x.xs[0])) || x.i - y.i).flatMap(u => u.xs));
}
// fewer days: leave out what matters least first (small isolation work of the muscles with the most sets), never the last exercise of a muscle
export const DAY_SETS = 24;
function lighten(days, k) {
  const L = days.map(d => Object.assign({}, d, { exercises: d.exercises.slice() })), out = [], all = () => L.flatMap(d => d.exercises), sets = () => all().reduce((s, x) => s + x.sets.length, 0);
  while (sets() > k * DAY_SETS) { const by = {}, cnt = {}; all().forEach(x => { const g = gOf(x); by[g] = (by[g] || 0) + x.sets.length; cnt[g] = (cnt[g] || 0) + 1; });
    const pick = all().filter(x => cnt[gOf(x)] > 1).sort((a, b) => (big(a) - big(b)) || by[gOf(b)] - by[gOf(a)] || a.sets.length - b.sets.length)[0]; if (!pick) break;
    const d = L.find(q => q.exercises.includes(pick)), i = d.exercises.indexOf(pick); if (i && d.exercises[i - 1].ss) d.exercises[i - 1] = Object.assign({}, d.exercises[i - 1], { ss: false }); d.exercises.splice(i, 1); out.push(pick); }
  return { L, out };
}
const EN = k => (D.groups.find(g => g.key === k) || { n: { en: 'Day' } }).n.en;
function nameOf(xs, seen) { const c = {}; xs.forEach(x => { const g = gOf(x); if (g) c[g] = (c[g] || 0) + x.sets.length * (SMALLS.has(g) ? 0.5 : 1); }); const nm = Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 2).map(EN).join(' & ') || 'Day'; seen[nm] = (seen[nm] || 0) + 1; return seen[nm] > 1 ? nm + ' ' + seen[nm] : nm; }
// the days a temporary week would have. total = training days this week, the ones already done included
export function weekPlan(total, trim = false, now = Date.now()) {
  const st = weekState(now); if (!st || !st.options.includes(total)) return null; const k = total - st.trained, t = trim ? lighten(st.left, k) : { L: st.left, out: [] }, seen = {};
  const days = share(unitsOf(t.L), k).map(xs => ({ id: uid(), name: nameOf(xs, seen), exercises: xs.map(x => { const c = JSON.parse(JSON.stringify(x)); delete c.o; delete c.so; return c; }) }));
  return { days, out: t.out, sets: days.map(d => d.exercises.reduce((s, x) => s + x.sets.length, 0)), order: st.left.map(d => d.id) };
}
export function startWeek(total, trim = false, now = Date.now()) {
  const p = db.program, w = weekPlan(total, trim, now); if (!w || db.live) return false; const keep = p.week ? p.week.keep : { days: p.days, lastDid: p.lastDid || '' };
  p.week = { until: weekEnd(now), days: total, keep, order: w.order }; p.days = w.days; if (!p.days.some(d => d.id === p.lastDid)) p.lastDid = '';
  db.wgoal = Object.fromEntries(Object.entries(db.wgoal || {}).sort().slice(-20)); db.wgoal[weekKeys(now)[0]] = total; return true;
}
// back to the routine: the weights used this week go with it, and the turn moves past every day whose exercises were all done
export function endWeek(p = db.program) {
  const w = p && p.week; if (!w) return false; const did = new Set(Object.values(p.doneDays || {})), temp = p.days, seen = {}, K = w.keep.days;
  temp.forEach(d => d.exercises.forEach(x => { const o = K.flatMap(q => q.exercises).find(z => z.id === x.id && (z.u || '') === (x.u || '')); if (o) x.sets.forEach((s, i) => { if (n(s.w) > 0 && o.sets[i]) o.sets[i].w = s.w; }); if (did.has(d.id)) seen[x.id] = (seen[x.id] || 0) + 1; }));
  let last = w.keep.lastDid; const doneTemp = temp.some(d => did.has(d.id)), old = K.filter(d => did.has(d.id) && d.id === p.lastDid)[0]; if (old) last = old.id;
  if (doneTemp) for (const id of turn(K, last).filter(z => w.order.includes(z))) { const d = K.find(q => q.id === id); if (!d || !d.exercises.every(x => seen[x.id] > 0)) break; d.exercises.forEach(x => { seen[x.id]--; }); last = id; }
  p.days = K; p.lastDid = last; delete p.week; const hurt = db.profile.injury || (db.profile.gear || []).length || p.home || K.some(d => d.out || d.exercises.some(x => x.o || x.so)); if (hurt) applyInjury(p, db.profile.injury, db.profile.gear); return true;
}
const turn = (days, last) => { const i = days.findIndex(d => d.id === last) + 1; return days.slice(i).concat(days.slice(0, i)).map(d => d.id); };
// called on every draw: true when the week was over and the routine is back. A running workout is never pulled away.
export const weekOver = (now = Date.now()) => weekOn() && !db.live && now >= db.program.week.until ? endWeek() : false;
