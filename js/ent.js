// What the user can open (2.4.0). Free = workout logging with last weights + rest timer, 322-exercise library, own routine (split helper),
// weight + lift charts, 1 sample meal day. All food (daily calorie/protein number, logging, meal plan) = the food or the full plan.
// Paid plans: 'workout', 'food' and 'full' (both). Admin = full.
// The smart coach (AI): always in the full plan; 'workout_ai' / 'food_ai' = that plan with the AI (in Egypt it is an option, elsewhere it is included).
import { S, isAdmin, db, OLD_THEMES } from './store.js';
import { feat } from './remote.js';
import { food, lang, L, locale, isArabic } from './i18n.js';
import { PRICE_DEFAULT, OFFER_DEFAULT, PRICE_V } from './config.js';
let storePlan = null; // set by billing.js right after a store purchase (server webhook sets subUntil a bit later)
export const setStorePlan = p => { storePlan = p; };
const KINDS = ['workout', 'food', 'workout_ai', 'food_ai'], base = p => String(p || '').replace(/_ai$/, '');
export function rawPlan() { // the plan with its "_ai" part
  if (isAdmin()) return 'full';
  const s = S.sub || {};
  if (s.blocked) return 'free';
  const cloud = s.subUntil && Date.now() < s.subUntil ? (KINDS.includes(s.plan) ? s.plan : 'full') : '';
  if (storePlan && cloud && storePlan !== cloud) return base(storePlan) === base(cloud) ? base(cloud) + '_ai' : 'full'; // one of them is full (B12), or training from one side and food from the other
  return storePlan || cloud || 'free';
}
export const plan = () => base(rawPlan());
export const hasWorkout = () => plan() === 'full' || plan() === 'workout';
export const hasFood = () => plan() === 'full' || plan() === 'food';
export const isPaid = () => plan() !== 'free';
export const isFull = () => plan() === 'full';
export const hasAI = () => isFull() || /_ai$/.test(rawPlan());
export const trainAI = () => hasAI() && hasWorkout();
export const foodAI = () => hasAI() && hasFood();
export const subUntil = () => (S.sub && S.sub.subUntil) || 0;
// themes (1.3.0): 4 for men, 4 for women, by number. The first of your group is free; the other three come with any paid plan.
// The pick stays saved in the profile, so it comes back when the plan does.
export const MEN = ['m1', 'm2', 'm3', 'm4'], WOMEN = ['f1', 'f2', 'f3', 'f4'], THEMES = MEN.concat(WOMEN), GIRL_THEMES = WOMEN;
export const themeId = t => OLD_THEMES[t] || (THEMES.includes(t) ? t : '');
export const myThemes = () => db.profile && db.profile.gender === 'f' ? WOMEN : MEN;
export const freeTheme = () => myThemes()[0];
let settled = false; // the phone's store has answered (billing.js)
export const planSettled = () => { settled = true; };
export function effectiveTheme() {
  const free = freeTheme(), t = themeId(db.profile && db.profile.theme), pick = myThemes().includes(t) ? t : free; if (pick === free || isPaid()) return pick;
  // still starting: the plan is not known yet, so keep the look this phone showed last time instead of flashing the free one
  if (!S.ready || !settled) { let last = ''; try { last = localStorage.getItem('hmfit_theme') || ''; } catch (e) { } if (themeId(last) === pick) return pick; }
  return free;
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
// Egypt sells training and food with or without the AI; everywhere else the AI is part of them
export const aiOption = (c = currency()) => c === 'EGP';
// the launch offer on the website: off until Admin turns it on, and never above the normal price
export function offerPrice(pl, per, c = currency()) {
  if (feat('offer', false) !== true) return null; const v = pick(null, OFFER_DEFAULT[c], pl, per), b = listPrice(pl, per, c); return v && b && v < b ? v : null;
}
const SIGN = { EGP: () => L('جنيه', 'جنيه', 'EGP'), SAR: () => L('ريال', 'ريال', 'SAR'), AED: () => L('درهم', 'درهم', 'AED'), QAR: () => L('ريال قطري', 'ريال قطري', 'QAR') };
// Arabic and English as they were; the other languages write the number and the sign their own way (79,99 $, $ 79,99, 2.199 EGP)
const localPrice = (x, c) => { const usd = !SIGN[c], v = Number(x); return new Intl.NumberFormat(locale(), { style: 'currency', currency: usd ? 'USD' : c, currencyDisplay: usd ? 'narrowSymbol' : 'code', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v); };
export const priceText = (x, c = currency()) => !isArabic() && lang() !== 'en' ? localPrice(x, c) : SIGN[c] ? Number(x).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + SIGN[c]() : '$' + Number(x).toFixed(2).replace(/\.00$/, '');
