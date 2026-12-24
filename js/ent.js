// What the user can open (2.4.0). Free = workout logging with last weights + rest timer, 196-exercise library, own routine (split helper),
// weight + lift charts, 1 sample meal day. All food (daily calorie/protein number, logging, meal plan) = full plan only.
// Paid plans: 'workout' and 'full' (full includes workout). Admin = full.
import { S, isAdmin, db } from './store.js';
import { feat } from './remote.js';
import { food, lang, L } from './i18n.js';
import { PRICE_DEFAULT, PRICE_V } from './config.js';
let storePlan = null; // set by billing.js right after a store purchase (server webhook sets subUntil a bit later)
export const setStorePlan = p => { storePlan = p; };
export function plan() {
  if (isAdmin()) return 'full';
  if (storePlan) return storePlan;
  const s = S.sub || {};
  if (s.blocked) return 'free';
  if (s.subUntil && Date.now() < s.subUntil) return s.plan === 'workout' ? 'workout' : 'full';
  return 'free';
}
export const hasWorkout = () => plan() !== 'free';
export const hasFull = () => plan() === 'full';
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
// Plan prices shown in the app when the store price is not loaded (website, or before Google Play answers).
// The store always charges its own price (set it in Play Console). Admin > Settings > Prices overrides these
// through Firestore config/features.prices = {EGP:{full:{m,q,y},workout:{m,y}}, USD:{...}}. Empty = not shown.
export const currency = () => (food() === 'eg' || lang() === 'eg') ? 'EGP' : 'USD';
export function listPrice(pl, per, c = currency()) {
  const P0 = feat('prices', null); const P = P0 && P0.v === PRICE_V ? P0 : null; const o = P && P[c] && P[c][pl]; // older saves are ignored
  const v = o && o[per] != null ? (o[per] === '' ? null : Number(o[per])) : (PRICE_DEFAULT[c] && PRICE_DEFAULT[c][pl] || {})[per]; // '' saved in admin = hidden
  return v > 0 ? v : null;
}
export const priceText = (x, c = currency()) => c === 'EGP' ? Number(x).toLocaleString('en-US') + ' ' + L('جنيه', 'جنيه', 'EGP') : '$' + Number(x).toFixed(2).replace(/\.00$/, '');
