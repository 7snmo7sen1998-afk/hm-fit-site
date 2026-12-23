// Router + action registry shared by all screens.
export const A = {};           // actions: data-a="name" -> A.name(el, event)
export const R = Object.create(null);           // routes: 'path' -> {tab, render(params) -> html, mount(root, params), full}
export const act = (name, fn) => { A[name] = fn; };
export const route = (path, def) => { R[path] = def; };
export const V = {};           // view state that does not need saving
let renderFn = () => { };
export const setRender = f => { renderFn = f; };
export const rerender = () => renderFn();
export function go(path, replace = false) {
  const h = '#/' + String(path).replace(/^#?\/?/, '');
  if (location.hash === h) { renderFn(); return; }
  const c = cur();
  // after sign-in, onboarding or a finished workout, Today is the first screen again: back does not return to them
  const base = path === 'today' && /^#\/(start|welcome|region|about|number|signin|done)/.test(location.hash);
  try {
    if (replace) history.replaceState({ d: c.d, b: base ? c.d : c.b, nav: navNow() }, '', h);
    else { keepScroll(); history.pushState({ d: c.d + 1, b: base ? c.d + 1 : c.b, nav: navNow() }, '', h); }
  } catch (e) { V._hash = h; }
  renderFn(); window.scrollTo(0, 0);
}
// Back = the previous screen, also inside a page (Train tabs, picked muscle, meal plan day...). Each history entry keeps
// d = how deep we are, b = the depth where back should leave the app, nav = the page's inner tabs, y = scroll position.
const NAV = { trainTab: 0, libG: '', planDay: null, liftSel: '', logMode: '' };
const navNow = () => { const o = {}; for (const k in NAV) o[k] = V[k] == null ? NAV[k] : V[k]; return o; };
let depth = 0;
const cur = () => { const s = history.state || {}; return { d: s.d || 0, b: s.b || 0, nav: s.nav, y: s.y || 0 }; };
const keepScroll = () => { try { history.replaceState(Object.assign({}, history.state, { y: window.scrollY }), ''); } catch (e) { } };
export function track() { // after every render: an inner tab changed -> its own history entry
  const c = cur(), now = navNow();
  try {
    if (!c.nav) history.replaceState({ d: c.d, b: c.b, nav: now }, '');
    else if (JSON.stringify(c.nav) !== JSON.stringify(now)) { keepScroll(); history.pushState({ d: c.d + 1, b: c.b, nav: now }, ''); }
  } catch (e) { }
  depth = cur().d;
}
export function restore() { // after back/forward or a reload: put the inner tabs of this entry back
  const s = history.state;
  if (s && s.nav) { Object.assign(V, s.nav); return s.y || 0; }
  try { history.replaceState({ d: depth + 1, b: 0, nav: navNow() }, ''); } catch (e) { } // typed address or plain link
  return 0;
}
export const canBack = () => { const c = cur(); return c.d > c.b; };
export const back = (fallback = 'today') => { if (canBack()) history.back(); else go(fallback, true); };
export function parse() {
  const raw = (V._hash || location.hash || '').replace(/^#\/?/, '');
  const [path, q] = raw.split('?'); const parts = path.split('/').filter(Boolean);
  const params = {}; if (q) q.split('&').forEach(kv => { const [k, v] = kv.split('='); try { params[k] = decodeURIComponent(v || ''); } catch (e) { params[k] = ''; } });
  for (let i = parts.length; i > 0; i--) { const key = parts.slice(0, i).join('/'); if (R[key]) return { key, rest: parts.slice(i), params }; }
  return { key: '', rest: [], params };
}
