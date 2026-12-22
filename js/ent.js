// What the user can open. Free = workout logging, library, own routine, 2 beginner programs, calorie target, charts, 1 sample meal day.
// Paid plans: 'workout' and 'full' (full includes workout). Admin = full.
import { S, isAdmin, db } from './store.js';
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
export const THEMES = ['night_lime', 'sand_olive', 'iron', 'classic'];
export function effectiveTheme() {
  const t = (db.profile && db.profile.theme) || 'night_lime';
  return (t !== 'night_lime' && !isPaid()) ? 'night_lime' : (THEMES.includes(t) ? t : 'night_lime');
}
