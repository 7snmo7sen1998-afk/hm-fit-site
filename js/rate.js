// Rating prompt (phone app only): after a week of use and 3 workouts, one friendly question.
// Liked it -> Google Play's own rating card (In-App Review; works when the app was installed from Play) or the Play page.
// Not really -> the suggestion screen, so problems reach the admin instead of a low rating. Asked at most 3 times, 2 weeks apart.
import { db } from './store.js';
import { L } from './i18n.js';
import { isNative } from './billing.js';
import { sheet, closeSheet } from './ui.js';
import { go } from './core.js';
import { PLAY_URL } from './config.js';
const KEY = 'hmfit_rate', FIRST = 'hmfit_first', DAY = 864e5;
const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { n: 0, t: 0, done: false }; } catch (e) { return { n: 0, t: 0, done: false }; } };
const put = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { } };
export function firstUse() { try { let f = Number(localStorage.getItem(FIRST)); if (!f) { f = Date.now(); localStorage.setItem(FIRST, String(f)); } return f; } catch (e) { return Date.now(); } }
async function storeReview() {
  const R = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.InAppReview;
  try { if (R) return void await R.requestReview(); } catch (e) { }
  window.open(PLAY_URL, '_blank', 'noopener');
}
export function maybeRate() {
  if (!isNative() || document.querySelector('.sheet-back') || db.live) return;
  const r = get(); if (r.done || r.n >= 3 || Date.now() - r.t < 14 * DAY) return;
  const workouts = (db.wdays || []).length || Object.keys(db.wlog || {}).length;
  if (Date.now() - firstUse() < 7 * DAY || workouts < 3) return;
  put({ n: r.n + 1, t: Date.now(), done: false });
  const s = sheet(`<div class="col center" style="gap:12px;align-items:center;text-align:center"><img src="./img/coach-avatar.webp" alt="" width="72" height="72" style="border-radius:999px"><h2>${L('عاجبك HMFit؟', 'هل أعجبك HMFit؟', 'Enjoying HMFit?')}</h2><p class="p">${L('رأيك بيفرق معانا وبيساعد ناس تانية تلاقي التطبيق.', 'رأيك يهمنا ويساعد آخرين على إيجاد التطبيق.', 'Your opinion helps us and helps others find the app.')}</p></div>
<button type="button" class="btn" data-yes>${L('أيوه، عاجبني', 'نعم، أعجبني', 'Yes, I like it')}</button><button type="button" class="btn ghost" data-no>${L('فيه حاجات محتاجة تتحسن', 'هناك أشياء تحتاج تحسينًا', 'Some things need work')}</button><button type="button" class="btn ghost sm" data-later>${L('بعدين', 'لاحقًا', 'Later')}</button>`);
  s.querySelector('[data-yes]').onclick = () => { put(Object.assign(get(), { done: true })); closeSheet(); storeReview(); };
  s.querySelector('[data-no]').onclick = () => { put(Object.assign(get(), { done: true })); closeSheet(); go('feedback'); };
  s.querySelector('[data-later]').onclick = closeSheet;
}
