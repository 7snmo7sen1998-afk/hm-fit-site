// Languages come from translation packs: ./lang/<code>.json (bundled) + Firestore config/lang_<code> (admin edits, new languages).
// Adding a language = admin page > Translations > add + import, no code change, no app update.
// L(eg, ar, en) keeps the 3 built-in texts inline as the fallback; key = English text ("English|Egyptian" when one English text has several meanings).
import { db } from './store.js';
import { setNumLocale } from './ui.js';
const BUILTIN = { eg: { code: 'eg', name: 'المصري', dir: 'rtl', locale: 'ar-EG' }, ar: { code: 'ar', name: 'العربية', dir: 'rtl', locale: 'ar' }, en: { code: 'en', name: 'English', dir: 'ltr', locale: 'en-GB' } };
let LANGS = Object.values(BUILTIN).map(x => Object.assign({}, x));
let PACK = null; // {code, name, dir, locale, t}
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
export const langs = () => LANGS.filter(x => x.enabled !== false);
export const langInfo = (c = lang()) => LANGS.find(x => x.code === c) || BUILTIN[c] || { code: c, name: c, dir: 'ltr', locale: c };
// The language of the first start: the phone's language when the app has it. When it does not: Arabic in the Arab countries
// (Egyptian in Egypt), English everywhere else. The user can change it on the first screen and later in More.
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };
const ARAB = /Riyadh|Dubai|Kuwait|Qatar|Bahrain|Muscat|Baghdad|Amman|Beirut|Damascus|Aden|Tripoli|Tunis|Algiers|Casablanca|El_Aaiun|Khartoum|Gaza|Hebron|Nouakchott|Djibouti|Mogadishu|Comoro/;
export function detectLang(tz = zone()) {
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map(String);
  for (const n of list) {
    if (/^ar/i.test(n)) return /-EG$/i.test(n) || (/^ar$/i.test(n) && tz === 'Africa/Cairo') ? 'eg' : 'ar';
    const base = n.split('-')[0].toLowerCase(); if (langs().some(x => x.code === base)) return base;
  }
  return tz === 'Africa/Cairo' ? 'eg' : ARAB.test(tz) ? 'ar' : 'en';
}
export function detectFood() {
  const n = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
  if (/-EG$/i.test(n)) return 'eg';
  // the phone's own country or language first: an Indian phone in Dubai still gets Indian food
  if (/^(hi|ur|bn|ta|te|ml|mr|gu|kn|pa|ne|si)\b/i.test(n) || /-(IN|PK|BD|NP|LK)$/i.test(n)) return 'in';
  if (/^tr\b/i.test(n) || /-TR$/i.test(n)) return 'tr';
  if (tz === 'Africa/Cairo') return 'eg';
  if (/^ar/i.test(n) || /Riyadh|Dubai|Kuwait|Qatar|Bahrain|Muscat|Baghdad|Amman|Beirut|Damascus|Aden|Tripoli|Tunis|Algiers|Casablanca|Khartoum|Gaza|Hebron/.test(tz)) return 'gulf';
  if (/Kolkata|Calcutta|Karachi|Dhaka|Kathmandu|Katmandu|Colombo/.test(tz)) return 'in';
  if (/Istanbul/.test(tz)) return 'tr';
  return 'intl';
}
export const lang = () => (db.profile && db.profile.lang) || detectLang();
export const food = () => (db.profile && db.profile.food) || detectFood();
export const dir = () => langInfo().dir || 'ltr';
export const isRTL = () => dir() === 'rtl';
export const isEN = () => !isRTL(); // left-to-right languages share the English layout choices
export const isArabic = () => lang() === 'eg' || lang() === 'ar';
const fb = (l, eg, ar, en) => l === 'eg' ? eg : l === 'ar' ? ar : en;
// 1.1.0: girls get Arabic in the feminine form (اتمرني، صوّري، يا بطلة). The pack's "tf" maps each masculine text to its
// feminine one; "tfe" (admin edits, keyed like "t") wins over it. English has no gender, so it never changes.
export const isFem = () => !!(db.profile && db.profile.gender === 'f');
function fem(v, eg, en) {
  const a = PACK.tfe && (PACK.tfe[en + '|' + eg] || PACK.tfe[en]); if (a) return a;
  const b = PACK.tf && PACK.tf[v]; return b || v;
}
export function L(eg, ar, en) {
  const l = lang(); let v = null;
  if (PACK && PACK.code === l && PACK.t) { const a = PACK.t[en + '|' + eg]; if (a != null && a !== '') v = a; else { const w = PACK.t[en]; if (w != null && w !== '') v = w; } }
  if (v == null) v = fb(l, eg, ar, en);
  return isFem() && PACK && PACK.code === l && (l === 'eg' || l === 'ar') ? fem(v, eg, en) : v;
}
export const LF = (eg, ar, en, vars) => L(eg, ar, en).replace(/\{(\d+)\}/g, (m, i) => vars[i] == null ? '' : vars[i]);
// extra keys a pack may hold: "ex:<id>" exercise name, "food:<id>" food name, "group:<key>" muscle group
export const tx = key => (PACK && PACK.code === lang() && PACK.t && PACK.t[key]) || '';
export const locale = () => langInfo().locale || lang();
export const nm = o => o ? (o[lang()] || (isArabic() ? o.ar || o.eg : o.en) || o.eg || '') : '';
export function applyDir() { document.documentElement.lang = isArabic() ? 'ar' : lang(); document.documentElement.dir = dir();
  setNumLocale(isArabic() || lang() === 'en' ? 'en-US' : locale()); // 1,250 in Arabic and English as before, 1.250 in German ...
  if (lang() === 'tr' && !document.getElementById('trFont')) { const l = document.createElement('link'); l.id = 'trFont'; l.rel = 'stylesheet'; l.href = './fonts/tr.css'; document.head.appendChild(l); } }
export function dayNames(short = true) {
  const l = lang();
  if (l === 'eg') return short ? ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'] : ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  if (l === 'ar') return short ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] : ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  try { const f = new Intl.DateTimeFormat(locale(), { weekday: short ? 'short' : 'long' }); return Array.from({ length: 7 }, (_, i) => f.format(new Date(2024, 0, 7 + i))); } catch (e) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; }
}
export const weekStart = () => isArabic() ? 6 : 1;
export function fmtDate(t, opts = { day: 'numeric', month: 'short' }) { try { return new Date(t).toLocaleDateString(locale(), opts); } catch (e) { return ''; } }
// ---- loading packs
async function getJSON(u) { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? r.json() : null; } catch (e) { return null; } }
export async function loadLangs() {
  const idx = await getJSON('./lang/index.json');
  if (idx && idx.langs) idx.langs.forEach(x => { if (!LANGS.find(y => y.code === x.code)) LANGS.push(x); });
  const remote = lsGet('hmfit_langs'); if (remote) mergeLangList(remote);
  await loadPack(lang());
}
function mergeLangList(list) { (list || []).forEach(x => { const i = LANGS.findIndex(y => y.code === x.code); if (i < 0) LANGS.push(x); else LANGS[i] = Object.assign({}, LANGS[i], x); }); }
export const packReady = () => !!(PACK && PACK.code === lang());
// then: runs together with the switch to the new texts, so no screen is ever drawn half in the old language
export async function loadPack(code, then) {
  const base = code === 'en' ? null : await getJSON(`./lang/${code}.json`);
  const over = lsGet('hmfit_lang_' + code);
  const P = Object.assign({ code, t: {} }, base || {}, over ? { name: over.name || (base && base.name), dir: over.dir || (base && base.dir), locale: over.locale || (base && base.locale) } : {});
  P.t = Object.assign({}, (base && base.t) || {}, (over && over.t) || {});
  P.tf = (base && base.tf) || {}; P.tfe = Object.assign({}, (base && base.tfe) || {}, (over && over.tfe) || {});
  const li = langInfo(code); if (P.dir && !li.dir) li.dir = P.dir;
  PACK = P; if (then) then();
}
// called after Firebase starts: admin edits and added languages (config/langs, config/lang_<code>)
export async function refreshRemoteLangs(onChange) {
  try {
    const fs = window.firebase.firestore();
    const ls = await fs.collection('config').doc('langs').get();
    if (ls.exists) { const list = ls.data().list || []; lsSet('hmfit_langs', list); mergeLangList(list); }
    const code = lang(); const d = await fs.collection('config').doc('lang_' + code).get();
    const prev = JSON.stringify(lsGet('hmfit_lang_' + code));
    if (d.exists) lsSet('hmfit_lang_' + code, d.data()); else localStorage.removeItem('hmfit_lang_' + code);
    if (JSON.stringify(lsGet('hmfit_lang_' + code)) !== prev) { await loadPack(code); onChange && onChange(); }
  } catch (e) { }
}
