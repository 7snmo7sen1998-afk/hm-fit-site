// Router + action registry shared by all screens.
export const A = {};           // actions: data-a="name" -> A.name(el, event)
export const R = {};           // routes: 'path' -> {tab, render(params) -> html, mount(root, params), full}
export const act = (name, fn) => { A[name] = fn; };
export const route = (path, def) => { R[path] = def; };
export const V = {};           // view state that does not need saving
let renderFn = () => { };
export const setRender = f => { renderFn = f; };
export const rerender = () => renderFn();
export function go(path, replace = false) {
  const h = '#/' + String(path).replace(/^#?\/?/, '');
  if (location.hash === h) { renderFn(); return; }
  try { if (replace) history.replaceState(null, '', h); else history.pushState(null, '', h); } catch (e) { V._hash = h; }
  renderFn(); window.scrollTo(0, 0);
}
export const back = (fallback = 'today') => { if (history.length > 1 && V._nav > 1) history.back(); else go(fallback, true); };
export function parse() {
  const raw = (V._hash || location.hash || '').replace(/^#\/?/, '');
  const [path, q] = raw.split('?'); const parts = path.split('/').filter(Boolean);
  const params = {}; if (q) q.split('&').forEach(kv => { const [k, v] = kv.split('='); params[k] = decodeURIComponent(v || ''); });
  for (let i = parts.length; i > 0; i--) { const key = parts.slice(0, i).join('/'); if (R[key]) return { key, rest: parts.slice(i), params }; }
  return { key: '', rest: [], params };
}
