// What the user can open (2.4.0). Free = workout logging with last weights + rest timer, 322-exercise library, own routine (split helper),
// weight + lift charts, 1 sample meal day. All food (daily calorie/protein number, logging, meal plan) = the food or the full plan.
// Paid plans: 'workout', 'food' and 'full' (both). Admin = full.
import { S, isAdmin, db } from './store.js';
import { feat } from './remote.js';
import { food, lang, L } from './i18n.js';
import { PRICE_DEFAULT, OFFER_DEFAULT, PRICE_V } from './config.js';
let storePlan = null; // set by billing.js right after a store purchase (server webhook sets subUntil a bit later)
export const setStorePlan = p => { storePlan = p; };
export function plan() {
  if (isAdmin()) return 'full';
  const s = S.sub || {};
  if (s.blocked) return 'free';
  const cloud = s.subUntil && Date.now() < s.subUntil ? (s.plan === 'workout' || s.plan === 'food' ? s.plan : 'full') : '';
  if (storePlan && cloud && storePlan !== cloud) return 'full'; // one of them is full (B12), or training from one side and food from the other
  return storePlan || cloud || 'free';
}
export const hasWorkout = () => plan() === 'full' || plan() === 'workout';
export const hasFood = () => plan() === 'full' || plan() === 'food';
export const isPaid = () => plan() !== 'free';
export const subUntil = () => (S.sub && S.sub.subUntil) || 0;
// themes: night_lime free; others need any paid plan. Keep the saved pick, fall back while not subscribed.
export const THEMES = ['night_lime', 'sand_olive', 'iron', 'classic', 'girl_rose', 'girl_velvet', 'girl_peach'];
export const GIRL_THEMES = ['girl_rose', 'girl_velvet', 'girl_peach'];
// the free look: night_lime, or the first girls theme when training type = women. Every other theme is for subscribers.
export const freeTheme = () => db.profile && db.profile.gender === 'f' ? 'girl_rose' : 'night_lime';
export function effectiveTheme() {
  const free = freeTheme(); const t = (db.profile && db.profile.theme) || free;
  return (t !== free && !isPaid()) ? free : (THEMES.includes(t) ? t : free);
}
// Plan prices shown when the store price is not loaded (website, or before the store answers). Admin > Settings > Prices overrides
// them through Firestore config/features.prices = {v, EGP:{full:{m,q,y},workout:{...},food:{...}}, SAR:{...}...}. Empty = not shown.
const TZ_EGP = /^(Africa\/Cairo|Egypt)$/, TZ_ARAB = /^(Asia\/(Kuwait|Bahrain|Muscat|Amman|Baghdad|Beirut|Damascus|Aden|Gaza|Hebron)|Africa\/(Tripoli|Tunis|Algiers|Casablanca|El_Aaiun|Khartoum|Nouakchott|Mogadishu|Djibouti)|Indian\/Comoro)$/;
// the price group of the country this device is in; the store itself uses the country of the person's store account
export function currency() {
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
  if (TZ_EGP.test(tz)) return 'EGP'; if (tz === 'Asia/Riyadh') return 'SAR'; if (tz === 'Asia/Dubai') return 'AED'; if (tz === 'Asia/Qatar') return 'QAR'; if (TZ_ARAB.test(tz)) return 'ARAB';
  return !tz || tz === 'UTC' ? (food() === 'eg' || lang() === 'eg' ? 'EGP' : 'USD') : 'USD';
}
const pick = (o, D, pl, per) => { const v = o && o[per] != null ? (o[per] === '' ? null : Number(o[per])) : (D && D[pl] || {})[per]; return v > 0 ? v : null; }; // '' saved in admin = hidden
export function listPrice(pl, per, c = currency()) {
  const P0 = feat('prices', null); const P = P0 && P0.v === PRICE_V ? P0 : null; // older saves are ignored
  return pick(P && P[c] && P[c][pl], PRICE_DEFAULT[c], pl, per);
}
// the launch offer on the website: off until Admin turns it on, and never above the normal price
export function offerPrice(pl, per, c = currency()) {
  if (feat('offer', false) !== true) return null; const v = pick(null, OFFER_DEFAULT[c], pl, per), b = listPrice(pl, per, c); return v && b && v < b ? v : null;
}
const SIGN = { EGP: () => L('جنيه', 'جنيه', 'EGP'), SAR: () => L('ريال', 'ريال', 'SAR'), AED: () => L('درهم', 'درهم', 'AED'), QAR: () => L('ريال قطري', 'ريال قطري', 'QAR') };
export const priceText = (x, c = currency()) => SIGN[c] ? Number(x).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + SIGN[c]() : '$' + Number(x).toFixed(2).replace(/\.00$/, '');
