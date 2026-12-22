import { load, initFirebase, S, onChange, db, save } from './store.js';
import { applyDir, L, loadLangs, loadPack, refreshRemoteLangs, lang } from './i18n.js';
import { refreshRemote } from './remote.js';
import { effectiveTheme } from './ent.js';
import { loadData } from './data.js';
import { loadMedia } from './media.js';
import { billingInit, billingLogin } from './billing.js';
import { A, R, V, parse, setRender, go } from './core.js';
import { icon, esc, closeSheet } from './ui.js';
import './screens/onboarding.js';
import './screens/today.js';
import './screens/train.js';
import './screens/food.js';
import './screens/body.js';
import './screens/more.js';

const TABS = [['today', 'home', ['النهارده', 'اليوم', 'Today']], ['train', 'dumbbell', ['تمرين', 'التمرين', 'Train']], ['food', 'food', ['التغذية', 'التغذية', 'Nutrition']], ['body', 'body', ['جسمي', 'جسمي', 'Body']], ['more', 'more', ['المزيد', 'المزيد', 'More']]];
export function applyTheme() {
  const t = effectiveTheme(); const root = document.documentElement;
  if (root.dataset.theme !== t) root.dataset.theme = t;
  try { localStorage.setItem('hmfit_theme', t); } catch (e) { }
  const link = document.getElementById('themeFont'); const href = `./fonts/${t}.css`;
  if (link && !link.href.endsWith(href.slice(1))) link.href = href;
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
}
V._nav = 0;
function render() {
  applyDir(); applyTheme();
  const app = document.getElementById('app');
  let { key, rest, params } = parse();
  if (!db.profile.onboarded && !['start', 'welcome', 'lang', 'region', 'about', 'number', 'signin', 'sample', 'plans', 'ex', 'legal'].includes(key)) { go('start', true); return; }
  if (!key) { go(db.profile.onboarded ? 'today' : 'start', true); return; }
  const r = R[key];
  let html = '';
  try { html = r.render(rest, params); } catch (e) { console.error(e); html = `<div class="page"><h1>${L('حصلت مشكلة', 'حدثت مشكلة', 'Something went wrong')}</h1><p class="p">${esc(e && e.message)}</p></div>`; }
  const tab = r.tab;
  const tabbar = tab != null ? `<nav class="tabbar" aria-label="${L('التنقل', 'التنقل', 'Navigation')}"><div class="in">${TABS.map(([k, ic, t], i) => `<a href="#/${k}" class="${i === tab ? 'on' : ''}" ${i === tab ? 'aria-current="page"' : ''}>${icon(ic, 22)}<span>${L(...t)}</span></a>`).join('')}</div></nav>` : '';
  app.innerHTML = `<main class="page${r.full ? ' full' : ''}${r.fill ? ' fill' : ''}" id="main">${html}</main>${tabbar}`;
  if (r.mount) try { r.mount(app.querySelector('main'), rest, params); } catch (e) { console.error(e); }
}
setRender(render);
// one listener for every button in the app
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = A[el.dataset.a]; if (!fn) return;
  e.preventDefault(); fn(el, e);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el && A[el.dataset.c]) A[el.dataset.c](el, e); });
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && A[el.dataset.i]) A[el.dataset.i](el, e); });
addEventListener('popstate', () => { closeSheet(); render(); });
addEventListener('hashchange', () => { V._nav++; if (V._hash) { V._hash = null; render(); } });
A.go = el => go(el.dataset.v);
A.back = () => history.length > 1 ? history.back() : go('today', true);

(async function start() {
  load(); applyDir(); applyTheme();
  await loadLangs(); applyDir();
  try { await loadData(); } catch (e) { document.getElementById('app').innerHTML = '<div class="page"><h1>HMFit</h1><p class="p">Offline. Data files missing.</p></div>'; return; }
  loadMedia().then(() => render());
  initFirebase();
  if (window.firebase && window.firebase.apps && window.firebase.apps.length) { refreshRemoteLangs(render); refreshRemote(render); }
  let lastLang = lang();
  onChange(() => { if (lang() !== lastLang) { lastLang = lang(); loadPack(lastLang).then(() => { render(); if (window.firebase && window.firebase.apps.length) refreshRemoteLangs(render); }); } });
  let lastUid = null;
  onChange(() => { if (S.user && S.user.uid !== lastUid) { lastUid = S.user.uid; billingLogin(S.user.uid); } render(); });
  billingInit().then(ok => { if (ok) render(); });
  render();
  if ('serviceWorker' in navigator && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) navigator.serviceWorker.register('./sw.js').catch(() => { });
})();
