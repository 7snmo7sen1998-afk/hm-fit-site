// Exercise library (322) + foods (179). Loaded once from ./data.
import { db } from './store.js';
import { lang, food, L, tx, isArabic } from './i18n.js';
export const D = { ex: null, all: null, byId: {}, byName: {}, groups: [], merged: {}, desc: {}, foods: [], foodById: {}, over: {} };
export async function loadData() {
  const [ex, foods, ready] = await Promise.all([fetch('./data/exercises.json').then(r => r.json()), fetch('./data/foods.json').then(r => r.json()), fetch('./data/programs.json').then(r => r.json()).catch(() => null)]);
  D.ready = ready;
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
// the user's own exercises (P2-5): db.myEx = [{ id, key, n, g, eq }]. key = the name it was made with, its history stays under it when it is renamed.
// They are kept out of D.ex, so the automatic program and the injury replacements never pick them.
D.mine = []; let mineSig = '';
export function useMine(list) {
  const sig = JSON.stringify(list || []); if (sig === mineSig || !D.all) return; mineSig = sig;
  D.mine.forEach(e => { if (D.byId[e.id] === e) delete D.byId[e.id]; if (D.byName[e.n.eg] === e) delete D.byName[e.n.eg]; });
  D.mine = (Array.isArray(list) ? list : []).filter(x => x && /^u[a-z0-9]+$/.test(x.id) && x.key && !x.del && D.groups.some(g => g.key === x.g)).map(x => { const n = String(x.n || x.key); return { id: x.id, own: true, n: { eg: x.key, ar: n, en: n }, g: x.g, eq: EQ_NAMES[x.eq] ? x.eq : 'bw', pat: '', cmp: false, mp: [], ms: [], alt: D.ex.filter(e => e.g === x.g).slice(0, 8).map(e => e.id) }; });
  D.mine.forEach(e => { D.byId[e.id] = e; if (!D.byName[e.n.eg]) D.byName[e.n.eg] = e; });
}
// an exercise stored in an old program by its Egyptian name still resolves
export const exFind = key => { const k = String(key || '').replace(/#pl$/, ''); return D.byId[k] || D.byName[k] || null; };
// 2.4.0: exercise names show in English in Egyptian and Arabic too (descriptions and muscle names stay in the app language)
export const exName = e => e ? (isArabic() ? e.n.en : (tx('ex:' + e.id) || e.n[lang()] || e.n.en)) : '';
export const exKey = e => e.n.eg; // weights/history are keyed by the Egyptian name (same as the old app)
export const groupName = k => { const g = D.groups.find(x => x.key === k); return g ? (tx('group:' + k) || g.n[lang()] || (isArabic() ? g.n.ar : g.n.en)) : k; };
// the exact part an exercise trains (upper chest, side shoulder ...). A swap is only ever offered inside the same part.
export const partsOf = g => { const x = D.groups.find(z => z.key === g); return (x && x.parts) || []; };
export const partName = k => { for (const g of D.groups) { const p = (g.parts || []).find(z => z.key === k); if (p) return tx('part:' + k) || p.n[lang()] || (isArabic() ? p.n.ar : p.n.en); } return ''; };
export const partTag = e => e && e.sub && partsOf(e.g).length > 1 ? partName(e.sub) : ''; // empty when the muscle has one part only
export const EQ_NAMES = { bar: ['بار', 'بار', 'Barbell'], db: ['دمبل', 'دمبل', 'Dumbbell'], machine: ['جهاز', 'جهاز', 'Machine'], cable: ['كابل', 'كابل', 'Cable'], bw: ['وزن جسم', 'وزن الجسم', 'Bodyweight'], smith: ['سميث', 'سميث', 'Smith'], band: ['أستيك', 'شريط مقاومة', 'Band'], kb: ['كيتل بل', 'كيتل بل', 'Kettlebell'], other: ['أداة تانية', 'أداة أخرى', 'Other'] };
export const eqName = k => { const a = EQ_NAMES[k] || [k, k, k]; return L(a[0], a[1], a[2]); };
// foods for the user's food region. swap-only items (kabsa in Egypt) appear only in swap lists.
const ED = { eg: 'eg', gulf: 'gulf', intl: 'intl', in: 'in', tr: 'tr' };
// protein a vegetarian can buy anywhere, also where it is not a food of the region
const VEG_PROT = ['tofu', 'soya_chunks'];
export function foodsFor(forSwap = false, region = food()) {
  const e = ED[region] || 'eg', veg = !!(db.profile && db.profile.veg);
  return D.foods.filter(f => !f.hidden && (f.ed.includes(e) || (veg && VEG_PROT.includes(f.id))) && (forSwap || !(e === 'eg' && f.so)));
}
// food search: the foods of the region first, then the rest of the list once something is typed
export const searchFoods = q => { const mine = new Set(foodsFor(true)), hit = f => finds(q, [f.n.eg, f.n.gulf, f.n.en, foodName(f)]); return [...mine].filter(hit).concat(q ? D.foods.filter(f => !f.hidden && !mine.has(f) && hit(f)) : []); };
export const foodName = (f, region = food()) => f ? (tx('food:' + f.id) || (!isArabic() ? f.n.en : (region === 'gulf' ? f.n.gulf : (region === 'eg' || (region !== 'intl' && lang() === 'eg') ? f.n.eg : (f.n.gulf || f.n.eg))))) : '';
// only what changes in the pot is marked: its grams are the weight after cooking
export const foodState = f => f && f.st.en === 'cooked' ? L('بعد الطبخ', 'بعد الطبخ', 'after cooking') : '';
export const stateTag = f => { const t = foodState(f); return t ? `<span class="p xs">(${t})</span>` : ''; };
export const foodMeasure = f => f ? (isArabic() ? f.m.ar : tx(f.m.en) || f.m.en) : '';
// search text: Arabic letters people type in more than one way count as the same letter, and marks are ignored
export const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g, ' ').trim().replace(/(^| )(ال)?ارز(?= |$)/g, '$1$2رز');
// every typed word is somewhere in one of the names
export const finds = (q, names) => { const w = norm(q).split(' ').filter(Boolean); return !w.length || names.some(x => { const t = norm(x); return w.every(z => t.includes(z)); }); };
