// Subscription maths for the admin page (no Firebase here, so it can be tested). firebase/functions/sub.js has the same extendSub.
export const DAY = 86400000, STAFF_MAX_DAYS = 370;
const LEVEL = { full: 3, workout_ai: 2, food_ai: 2, workout: 1, food: 1 };
const real = p => (p && p !== 'full' && LEVEL[p] ? p : 'full'), base = p => p.replace(/_ai$/, '');
const cross = (a, b) => a !== 'full' && b !== 'full' && base(a) !== base(b); // training and food together
// days on top of what is left. An active full plan never drops to the workout plan because of a gift or a payment.
export function extendSub(u, plan, days, now = Date.now()) {
  const left = (u && Number(u.subUntil)) || 0, cur = left > now ? real(u.plan) : '', add = real(plan);
  if (cur && cross(cur, add)) return { subUntil: Math.max(left, now + Number(days) * DAY), plan: 'full' }; // training + food together = full, until the later date
  return { subUntil: Math.max(now, left) + Number(days) * DAY, plan: cur && LEVEL[cur] > LEVEL[add] ? cur : add };
}
// staff can help others, not themselves, and not for years
export const staffMay = (me, uid, days, owner) => !!owner || (me !== uid && Number(days) > 0 && Number(days) <= STAFF_MAX_DAYS);
// pictures that users send are shown only when they are plain base64 images: a quote or a tag inside never reaches the page
export const safeImg = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s) ? s : '';
