// Exercise library (196) + foods (179). Loaded once from ./data.
import { lang, food, L, tx, isArabic } from './i18n.js';
export const D = { ex: null, all: null, byId: {}, byName: {}, groups: [], merged: {}, desc: {}, foods: [], foodById: {}, over: {} };
export async function loadData() {
  const [ex, foods] = await Promise.all([fetch('./data/exercises.json').then(r => r.json()), fetch('./data/foods.json').then(r => r.json())]);
  D.ex = ex.items; D.groups = ex.groups; D.merged = ex.merged || {};
  ex.items.forEach(i => { D.byId[i.id] = i; D.byName[i.n.eg] = i; D.byName[i.n.ar] = i; D.byName[i.n.en] = i; });
  Object.entries(D.merged).forEach(([old, kept]) => { if (D.byName[kept]) D.byName[old] = D.byName[kept]; });
  D.foods = foods; foods.forEach(f => { D.foodById[f.id] = f; });
  D.all = D.ex.slice();
  try { applyContent(JSON.parse(localStorage.getItem('hmfit_content') || 'null')); } catch (e) { }
}
// admin overrides from Firestore config/content: {exHidden:[ids], foods:{id:{k,p,c,f,m}}, foodsHidden:[ids], desc:{lang:{id:{...}}}}
export function applyContent(c) {
  if (!c || !D.all) return; D.over = c;
  const hid = new Set(c.exHidden || []); D.ex = D.all.filter(e => !hid.has(e.id));
  Object.entries(c.foods || {}).forEach(([id, v]) => { if (D.foodById[id]) Object.assign(D.foodById[id], v); });
  const fh = new Set(c.foodsHidden || []); D.foods.forEach(f => { f.hidden = fh.has(f.id); });
  D.desc = {};
}
// descriptions: bundled file for the language, else Firestore config/exdesc_<code> (added from admin), else English
export async function loadDesc(l = lang()) {
  if (D.desc[l]) return D.desc[l];
  let d = await fetch(`./data/ex-desc-${l}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!d) { try { const x = await window.firebase.firestore().collection('config').doc('exdesc_' + l).get(); if (x.exists) d = x.data().d; } catch (e) { } }
  if (!d && l !== 'en') d = await loadDesc('en');
  D.desc[l] = Object.assign({}, d || {}, (D.over.desc && D.over.desc[l]) || {});
  return D.desc[l];
}
// an exercise stored in an old program by its Egyptian name still resolves
export const exFind = key => { const k = String(key || '').replace(/#pl$/, ''); return D.byId[k] || D.byName[k] || null; };
// 2.4.0: exercise names show in English in Egyptian and Arabic too (descriptions and muscle names stay in the app language)
export const exName = e => e ? (isArabic() ? e.n.en : (tx('ex:' + e.id) || e.n[lang()] || e.n.en)) : '';
export const exKey = e => e.n.eg; // weights/history are keyed by the Egyptian name (same as the old app)
export const groupName = k => { const g = D.groups.find(x => x.key === k); return g ? (tx('group:' + k) || g.n[lang()] || (isArabic() ? g.n.ar : g.n.en)) : k; };
export const EQ_NAMES = { bar: ['بار', 'بار', 'Barbell'], db: ['دمبل', 'دمبل', 'Dumbbell'], machine: ['جهاز', 'جهاز', 'Machine'], cable: ['كابل', 'كابل', 'Cable'], bw: ['وزن جسم', 'وزن الجسم', 'Bodyweight'], smith: ['سميث', 'سميث', 'Smith'], band: ['أستيك', 'شريط مقاومة', 'Band'], kb: ['كيتل بل', 'كيتل بل', 'Kettlebell'] };
export const eqName = k => { const a = EQ_NAMES[k] || [k, k, k]; return L(a[0], a[1], a[2]); };
// foods for the user's food region. swap-only items (kabsa in Egypt) appear only in swap lists.
const ED = { eg: 'eg', gulf: 'gulf', intl: 'intl' };
export function foodsFor(forSwap = false, region = food()) {
  const e = ED[region] || 'eg';
  return D.foods.filter(f => !f.hidden && f.ed.includes(e) && (forSwap || !(e === 'eg' && f.so)));
}
export const foodName = (f, region = food()) => f ? (tx('food:' + f.id) || (!isArabic() ? f.n.en : (region === 'gulf' ? f.n.gulf : (region === 'intl' ? (f.n.gulf || f.n.eg) : f.n.eg)))) : '';
export const foodState = f => f ? (isArabic() ? f.st.ar : f.st.en) : '';
export const foodMeasure = f => f ? (isArabic() ? f.m.ar : f.m.en) : '';
