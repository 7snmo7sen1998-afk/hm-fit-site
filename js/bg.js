// The drawings behind every screen: hearts and butterflies in the girls looks, dumbbells and plates in the others.
// They float slowly, drift with the scroll, and get a little clearer while scrolling so the cards stay easy to read at rest.
// Only "transform" moves (cheap on phones). Everything stops while the app is hidden, when the phone asks for reduced motion,
// or when the user turns it off (More > App look). The choice stays on this device.
const P = {
  heart: '<path d="M32 57C14 43 5 33 5 21.5 5 12.5 12 6 20 6c5.3 0 9.7 2.9 12 7.500C34.3 8.9 38.7 6 44 6c8 0 15 6.5 15 15.500C59 33 50 43 32 57z"/>',
  fly: '<g class="wl"><path d="M31 31C28 15 15 6 7 11 1 15 4 28 13 32c6 2.6 13 2 18-1z"/><path d="M31 34c-7-2-16 0-19 6-3 7 2 14 8 14 7 0 11-10 11-20z" opacity=".75"/></g><g class="wr"><path d="M33 31C36 15 49 6 57 11c6 4 3 17-6 21-6 2.6-13 2-18-1z"/><path d="M33 34c7-2 16 0 19 6 3 7-2 14-8 14-7 0-11-10-11-20z" opacity=".75"/></g><rect x="30.6" y="20" width="2.8" height="30" rx="1.4"/><path d="M31.5 21c-1-6-4-9-8-10M32.5 21c1-6 4-9 8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  spark: '<path d="M32 6c2.6 17 9 23.4 26 26-17 2.6-23.4 9-26 26-2.6-17-9-23.4-26-26 17-2.6 23.4-9 26-26z"/>',
  bell: '<rect x="2" y="25" width="6" height="14" rx="2.5"/><rect x="9" y="16" width="9" height="32" rx="3"/><rect x="19" y="28.5" width="26" height="7" rx="1.5"/><rect x="46" y="16" width="9" height="32" rx="3"/><rect x="56" y="25" width="6" height="14" rx="2.5"/>',
  plate: '<path fill-rule="evenodd" d="M32 3a29 29 0 1 0 0 58 29 29 0 0 0 0-58zm0 5a24 24 0 1 1 0 48 24 24 0 0 1 0-48z"/><path fill-rule="evenodd" d="M32 11a21 21 0 1 0 0 42 21 21 0 0 0 0-42zm0 15.500a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM27 16h10a2 2 0 0 1 0 4H27a2 2 0 0 1 0-4zM17.2 36.300a2 2 0 0 1 3.5-2l5 8.700a2 2 0 0 1-3.5 2zM43.3 34.300a2 2 0 0 1 3.5 2l-5 8.700a2 2 0 0 1-3.5-2z"/>',
  kettle: '<path fill-rule="evenodd" d="M23 6h18c5 0 8 4 7 9l-2 9a20 20 0 1 1-28 0l-2-9c-1-5 2-9 7-9zm1.5 6c-2 0-3 1.2-2.6 3l1.3 5.200a20 20 0 0 1 17.6 0L42 15c.4-1.8-.6-3-2.6-3z"/>'
};
// [drawing, left %, top % of the screen, size px, turn deg, seconds per float, how much it follows the scroll]. The last ones show on wide screens only.
const GIRL = [['heart', 6, 10, 46, -14, 11, .1], ['fly', 74, 17, 62, 16, 13, .17], ['heart', 86, 40, 30, 12, 9, .24], ['fly', 3, 47, 48, -20, 12, .2], ['spark', 48, 33, 20, 0, 8, .3], ['heart', 60, 62, 56, 10, 14, .12], ['spark', 20, 72, 16, 0, 7, .28], ['fly', 78, 84, 44, 24, 11, .22], ['heart', 14, 92, 34, -8, 10, .16],
  ['fly', 14, 26, 70, -12, 14, .14], ['heart', 92, 66, 60, 14, 12, .1], ['heart', 27, 55, 38, -16, 10, .2], ['fly', 69, 48, 54, 18, 12, .18]];
const MEN = [['bell', 68, 12, 84, -24, 14, .12], ['plate', 2, 30, 72, 0, 17, .16], ['kettle', 80, 45, 50, 10, 13, .22], ['bell', 8, 62, 66, 20, 12, .2], ['plate', 62, 74, 92, 0, 19, .1], ['bell', 30, 94, 58, -12, 13, .24],
  ['plate', 12, 12, 96, 0, 18, .1], ['bell', 86, 30, 100, 28, 15, .14], ['bell', 20, 80, 90, -20, 14, .16], ['plate', 90, 88, 80, 0, 17, .12]];
const NARROW = { girl: 9, men: 6 }, KEY = 'hmfit_bg';
let box = null, items = [], kind = '', tick = 0, idle = 0, bound = false;
const H = () => innerHeight || 800;
export const bgMoves = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
export function setBgMoves(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { } if (box) box.classList.toggle('still', !on); place(); }
// each drawing leaves at one edge and comes back at the other, so long pages are never empty
function place() {
  tick = 0; if (!box) return; const y = bgMoves() ? (window.scrollY || 0) : 0, span = H() + 160;
  for (const i of items) { const t = ((i.top / 100 * H() - y * i.f + 80) % span + span) % span - 80; i.el.style.transform = `translate3d(0,${t.toFixed(1)}px,0)`; }
}
function onScroll() {
  if (!box || !bgMoves()) return; if (!tick) tick = requestAnimationFrame(place);
  box.classList.add('live'); clearTimeout(idle); idle = setTimeout(() => box && box.classList.remove('live'), 700);
}
export function drawBg(girl) {
  const k = girl ? 'girl' : 'men'; if (box && kind === k) return; if (typeof document === 'undefined' || !document.body || !document.body.insertBefore) return;
  kind = k; if (!box) { box = document.createElement('div'); box.className = 'bgfx'; box.setAttribute('aria-hidden', 'true'); document.body.insertBefore(box, document.body.firstChild); }
  const list = girl ? GIRL : MEN; box.classList.toggle('still', !bgMoves());
  box.innerHTML = list.map(([n, x, , s, r, d], i) => `<i class="bgi${i >= NARROW[k] ? ' wide' : ''}${i % 3 === 1 ? ' b' : ''}" style="left:${x}%;width:${s}px;height:${s}px"><b style="--r:${r}deg;animation-duration:${d}s;animation-delay:-${(i * 2.3).toFixed(1)}s"><svg viewBox="0 0 64 64" fill="currentColor" class="k-${n}">${P[n]}</svg></b></i>`).join('');
  items = [...box.children].map((el, i) => ({ el, top: list[i][2], f: list[i][6] })); place();
  if (!bound) { bound = true; addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { if (!tick) tick = requestAnimationFrame(place); }); document.addEventListener('visibilitychange', () => box.classList.toggle('off', document.hidden)); }
}
