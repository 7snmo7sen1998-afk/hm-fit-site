import { load, initFirebase, S, onChange, db, save, isAdmin, syncState } from './store.js';
import { applyDir, L, LF, loadLangs, loadPack, packReady, refreshRemoteLangs, lang } from './i18n.js';
import { refreshRemote, feat } from './remote.js';
import { effectiveTheme, setStorePlan, planSettled, GIRL_THEMES } from './ent.js';
import { loadData, useMine } from './data.js';
import { englishNames, fixTimes } from './calc.js';
import { loadMedia } from './media.js';
import { billingInit, billingLogin } from './billing.js';
import { A, R, V, parse, setRender, go, back, canBack, track, restore } from './core.js';
import { icon, esc, closeSheet, toast, tabIcon, heart, isGirlTheme } from './ui.js';
import { checkUpdate } from './update.js';
import { maybeRate, firstUse } from './rate.js';
import { proteinCelebrate, celebrate } from './fx.js';
import { initWidget } from './widget.js';
import { initSteps } from './steps.js';
import { awake, initDevice, stopRamadan, themeBars } from './device.js';
import { ramadanOver } from './ramadan.js';
import { report, flushErrors } from './report.js';
import './screens/onboarding.js';
import './screens/today.js';
import { closeStale } from './screens/train.js';
import { weekOver } from './week.js';
import './screens/food.js';
import { motion } from './motion.js';
import { chatReset, coachWatch } from './screens/body.js';
import './screens/more.js';
import './screens/supps.js';
import './screens/check.js';
import './photo.js';
import { cardioRunning } from './cardio.js';
import { initPush, pushSync, unread } from './push.js';
import { ping } from './device.js';
import { drawBg } from './bg.js';
import { logoSVG } from './logo.js';

const TABS = [['today', 'home', ['النهارده', 'اليوم', 'Today']], ['train', 'dumbbell', ['تمرين', 'التمرين', 'Train']], ['food', 'food', ['التغذية', 'التغذية', 'Nutrition']], ['body', 'body', ['جسمي', 'جسمي', 'Body']], ['camera', 'camera', ['كاميرا', 'الكاميرا', 'Camera']], ['more', 'more', ['المزيد', 'المزيد', 'More']]];
let shown = '';
export function applyTheme() {
  const t = effectiveTheme(); const root = document.documentElement;
  if (root.dataset.theme !== t) root.dataset.theme = t;
  const girl = GIRL_THEMES.includes(t) ? '1' : ''; if ((root.dataset.girl || '') !== girl) root.dataset.girl = girl; drawBg(!!girl);
  try { localStorage.setItem('hmfit_theme', t); } catch (e) { }
  const link = document.getElementById('themeFont'); const href = `./fonts/${t}.css`;
  if (link && !link.href.endsWith(href.slice(1))) link.href = href;
  const cs = getComputedStyle(root), bg = cs.getPropertyValue('--bg').trim(); if (bg && t !== shown) { shown = t; root.style.background = bg; themeBars(t, bg, /light/.test(cs.getPropertyValue('color-scheme'))); const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = bg; }
}
V._nav = 0;
function render() {
  applyDir(); applyTheme(); useMine(db.myEx);
  if ([englishNames(db.program), fixTimes(), weekOver()].some(Boolean)) save(); // 2.4.0: old Arabic day names -> English
  const app = document.getElementById('app');
  let { key, rest, params } = parse();
  if (!db.profile.onboarded && !['start', 'welcome', 'lang', 'region', 'about', 'number', 'signin', 'sample', 'plans', 'ex', 'legal', 'health'].includes(key)) { go('start', true); return; }
  if (db.profile.langPicked && !db.profile.healthOk && !['start', 'lang', 'health', 'legal'].includes(key)) { go('health', true); return; } // health note once, also for people who had the app before 2.2.0
  if (!key) { go(db.profile.onboarded ? 'today' : 'start', true); return; }
  { const mt = feat('maint'); if (mt && mt.on && !isAdmin()) { // 1.1.0 add-on: the admin can put the app in maintenance (Admin > التحكم في التطبيق)
    const t = (mt.text && (mt.text[lang()] || mt.text.en)) || L('بنحسّن التطبيق دلوقتي، ارجع بعد شوية.', 'نحسّن التطبيق الآن، عد بعد قليل.', "We're improving the app right now. Please come back soon.");
    app.innerHTML = `<main class="page" style="min-height:100vh;justify-content:center;text-align:center;align-items:center;gap:14px"><img src="./img/intro-mascot.webp" alt="" width="184" height="160"><h1>${L('صيانة سريعة', 'صيانة سريعة', 'Quick maintenance')}</h1><p class="p" style="max-width:320px;white-space:pre-wrap">${esc(t)}</p></main>`; if (window.__hmIntroReady) window.__hmIntroReady(); return; } }
  const r = R[key];
  if (key !== 'feedback') V._prevView = key + (rest.length ? '/' + rest.join('/') : ''); // sent with a note, so the admin knows which screen it was about
  let html = '';
  try { html = r.render(rest, params); } catch (e) { console.error(e); report(e); html = `<div class="page"><h1>${L('حصلت مشكلة', 'حدثت مشكلة', 'Something went wrong')}</h1><p class="p">${esc(e && e.message)}</p></div>`; }
  // the HMFit mark, small, on every screen: in the empty end of the top bar, or on a thin line above the page
  if (!/pglogo|aria-label="HMFit"/.test(html)) { const gap = '<span style="width:40px"></span></div>'; html = html.includes(gap) ? html.replace(gap, `<span class="pglogo end">${logoSVG(22)}</span></div>`) : `<div class="pglogo">${logoSVG(22)}</div>` + html; }
  const tab = r.tab;
  const tabbar = tab != null ? `<nav class="tabbar" aria-label="${L('التنقل', 'التنقل', 'Navigation')}"><div class="in">${TABS.map(([k, ic, t], i) => k === 'camera' ? `<button type="button" data-a="snapAny"><span class="gtab">${tabIcon(ic)}</span><span class="tl">${L(...t)}</span></button>` : `<a href="#/${k}" class="${i === tab ? 'on' : ''}" ${i === tab ? 'aria-current="page"' : ''}><span class="gtab">${tabIcon(ic)}</span>${i === tab && isGirlTheme() ? heart(14, 'tbh') : ''}${k === 'more' && V.coachUnread ? `<span class="tbadge">${V.coachUnread}</span>` : ''}<span class="tl">${L(...t)}</span></a>`).join('')}</div></nav>` : '';
  const here = key + '/' + rest.join('/') + '|' + (key === 'train' ? (V.trainTab || 0) + (V.libG || '') : ''); const enter = here !== V._here; V._here = here; // a new screen slides in, a refresh of the same one does not
  app.innerHTML = `<main class="page${r.full ? ' full' : ''}${r.fill ? ' fill' : ''}${enter ? ' enter' : ''}" id="main">${html}</main>${tabbar}`;
  if (r.mount) try { r.mount(app.querySelector('main'), rest, params); } catch (e) { console.error(e); report(e); }
  track(); awake((!!db.live && (key === 'log' || key === 'ex')) || (key === 'cardio' && cardioRunning())); coachWatch();
  motion(app, enter);
}
setRender(render);
// one listener for every button in the app
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#/"]'); if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(link.getAttribute('href')); return; }
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = A[el.dataset.a]; if (!fn) return;
  e.preventDefault(); window.__hmStep && window.__hmStep(el.dataset.a); fn(el, e);
});
// cards that act like buttons (role=button) answer Enter and Space too
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-a]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el && A[el.dataset.c]) A[el.dataset.c](el, e); });
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && A[el.dataset.i]) A[el.dataset.i](el, e); });
try { history.scrollRestoration = 'manual'; } catch (e) { }
addEventListener('popstate', () => { closeSheet(); const y = restore(); render(); scrollTo(0, y); });
addEventListener('hashchange', () => { V._nav++; if (V._hash) { V._hash = null; render(); } });
A.go = el => go(el.dataset.v);
A.back = () => back();
// Android back button: close the open sheet, else the previous screen; on the first screen press twice to leave
function backButton() {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (!App || !App.addListener) return;
  let last = 0;
  App.addListener('backButton', () => {
    if (document.querySelector('.sheet-back')) return closeSheet();
    if (canBack()) return history.back();
    if (db.profile.onboarded && parse().key !== 'today') return go('today', true);
    if (Date.now() - last < 2000) return App.minimizeApp();
    last = Date.now(); toast(L('دوس رجوع تاني عشان تخرج', 'اضغط رجوع مرة أخرى للخروج', 'Press back again to leave'), 2000);
  });
}

(async function start() {
  load(); applyDir(); applyTheme(); if (history.state && history.state.nav) restore(); backButton();
  await loadLangs(); applyDir();
  try { await loadData(); } catch (e) { document.getElementById('app').innerHTML = '<div class="page"><h1>HMFit</h1><p class="p">Offline. Data files missing.</p></div>'; if (window.__hmIntroReady) window.__hmIntroReady(); return; }
  loadMedia().then(() => render());
  closeStale(); initFirebase();
  if (window.firebase && window.firebase.apps && window.firebase.apps.length) { refreshRemoteLangs(render); refreshRemote(render); }
  let lastLang = lang();
  onChange(() => { if (lang() !== lastLang) { lastLang = lang(); (packReady() ? Promise.resolve() : loadPack(lastLang)).then(() => { render(); if (window.firebase && window.firebase.apps.length) refreshRemoteLangs(render); }); } });
  let lastUid = null;
  onChange(() => { if (lastUid && (!S.user || S.user.uid !== lastUid)) { chatReset(); setStorePlan(null); V.prices = undefined; V.pricesAsked = false; if (!S.user) lastUid = null; }
    if (S.user && S.user.uid !== lastUid) { lastUid = S.user.uid; billingLogin(S.user.uid); flushErrors(); } render(); });
  setTimeout(() => { planSettled(); applyTheme(); }, 8000); billingInit().then(ok => { planSettled(); if (ok || S.ready) render(); }, planSettled);
  render();
  if (window.__hmIntroReady) window.__hmIntroReady(); // the opening screen can leave now
  initPush(render, ping, toast); setTimeout(pushSync, 4000); // HMFit messages (admin broadcasts)
  { let sig = ''; onChange(() => { const k = [S.user && S.user.uid, lang(), db.profile.gender, db.profile.food, db.profile.onboarded, S.sub && S.sub.subUntil > Date.now()].join('|'); if (S.ready && k !== sig) { const first = !sig; sig = k; if (!first) pushSync(); } }); }
  // 1.1.0: a gift subscription from HMFit Admin shows once, the first time the app sees it
  onChange(() => { const g = S.sub && S.sub.gift; if (!S.ready || !g || !g.at || g.at <= (db.giftSeen || 0) || !(S.sub.subUntil > Date.now()) || ((feat('maint') || {}).on && !isAdmin())) return;
    db.giftSeen = g.at; save({ local: true }); const pl = g.plan === 'workout' ? L('باقة التمارين', 'باقة التمارين', 'the workout plan') : g.plan === 'food' ? L('باقة الأكل', 'باقة الطعام', 'the food plan') : L('الباقة الكاملة', 'الباقة الكاملة', 'the full plan');
    setTimeout(() => { celebrate({ title: L('عندك اشتراك هدية 🎁', 'لديك اشتراك هدية 🎁', 'You got a gift subscription 🎁'), text: LF('{0} يوم في {1} هدية من HMFit.', '{0} يومًا في {1} هدية من HMFit.', '{0} days of {1}, a gift from HMFit.', [g.days, pl]) + (g.msg ? ' ' + g.msg : ''), art: 'subscribe' }); render(); }, 1200); });
  initDevice(to => { closeSheet(); if (to === 'train') V.trainTab = 0; go(to === 'log' && !db.live ? 'today' : to); });
  setTimeout(checkUpdate, 3000); // after the intro
  firstUse(); setTimeout(maybeRate, 9000);
  addEventListener('hmfit-full', () => toast(L('مساحة التطبيق اتملت. امسح صور تقدّم قديمة من شاشة جسمي.', 'امتلأت مساحة التطبيق. احذف صور تقدم قديمة من شاشة جسمي.', 'App storage is full. Delete some old progress photos in Body.'), 5000));
  addEventListener('hmfit-sync', () => { const s = syncState();
    if (s.state === 'error') toast(L('آخر تعديل متسجل على الموبايل بس، ما وصلش لحسابك. هنجرّب تاني لوحدنا.', 'آخر تعديل محفوظ على الهاتف فقط ولم يصل إلى حسابك. سنحاول مجددًا تلقائيًا.', 'Your last change is only on this phone. We will keep trying to save it to your account.'), 5000);
    if (s.state === 'big') toast(L('سجلك كبر عن المساحة المسموحة للحساب. بياناتك على الموبايل بس، ابعتلنا ملاحظة نساعدك.', 'تجاوز سجلك المساحة المسموحة للحساب. بياناتك على الهاتف فقط، أرسل لنا ملاحظة لنساعدك.', 'Your log is over the account limit. It is only on this phone for now. Send us a note and we will help.'), 7000);
    if (parse().key === 'more' && !document.querySelector('.sheet-back')) render(); });
  if (ramadanOver(db.profile)) { stopRamadan(); save(); setTimeout(() => toast(L('وضع رمضان اتقفل، كل سنة وانت طيب', 'أُوقف وضع رمضان، كل عام وأنتم بخير', 'Ramadan mode is off now. Happy Eid'), 4000), 2500); }
  addEventListener('hmfit-protein', () => setTimeout(proteinCelebrate, 400));
  initSteps();
  initWidget(to => { closeSheet(); if (to === 'start') { const nd = db.program && db.program.days && db.program.days.length; if (db.live) return go('log'); V.trainTab = 0; return go(nd ? 'train' : 'today'); } go(to === 'food' ? 'logfood' : 'today'); });
  if ('serviceWorker' in navigator && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) navigator.serviceWorker.register('./sw.js').catch(() => { });
})();
