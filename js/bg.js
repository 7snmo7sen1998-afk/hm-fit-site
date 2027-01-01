// The drawings behind every screen (1.3.0): plates, dumbbells and kettlebells for men, rising hearts and twinkling stars for women.
// They stand still while the page scrolls and show only in the gaps: the cards are solid. Only transform and opacity move (cheap on phones).
// Everything stops while the app is hidden, when the phone asks for reduced motion, or when the user turns it off (More > App look). The choice stays on this device.
const P = {
  db: ['0 0 64 28', '<rect x="0" y="6" width="7" height="16" rx="2"/><rect x="8" y="1" width="9" height="26" rx="2.5"/><rect x="17" y="11.5" width="30" height="5" rx="2"/><rect x="47" y="1" width="9" height="26" rx="2.5"/><rect x="57" y="6" width="7" height="16" rx="2"/>'],
  pl: ['0 0 40 40', '<circle cx="20" cy="20" r="18" fill="none" stroke-width="5"/><circle cx="20" cy="20" r="9" fill="none" stroke-width="3"/><circle cx="20" cy="20" r="3"/>'],
  kb: ['0 0 40 44', '<path d="M12 14a8 8 0 0 1 16 0" fill="none" stroke-width="5"/><circle cx="20" cy="29" r="14"/>'],
  heart: ['0 0 24 24', '<path d="M12 20.5S3.5 15.3 3.5 9.4A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.5 2.1c0 5.9-8.5 11.1-8.5 11.1z"/>'],
  spark: ['0 0 24 24', '<path d="M12 2.5l1.8 6.7 6.7 1.8-6.7 1.8L12 19.5l-1.8-6.7L3.5 11l6.7-1.8z"/>']
};
// [drawing, left %, top %, width px, turn deg]
const MEN = [['db', 8, 14, 90, -18], ['pl', 72, 22, 64, 0], ['kb', 14, 46, 46, 8], ['db', 64, 58, 110, 22], ['pl', 6, 78, 80, 0], ['db', 58, 88, 74, -8], ['pl', 82, 4, 40, 0], ['kb', 80, 72, 38, -10], ['pl', 40, 36, 30, 0]];
// hearts: [left %, size px, filled]; stars: [left %, top %]
const HEARTS = [[8, 22, 1], [22, 14, 0], [36, 28, 1], [52, 12, 1], [66, 20, 0], [80, 30, 1], [90, 16, 1], [14, 18, 0], [44, 24, 1], [72, 14, 1], [58, 34, 0], [30, 12, 1], [86, 22, 0], [4, 26, 1]];
const STARS = [[12, 10], [78, 8], [46, 46], [88, 52], [20, 64], [64, 80], [34, 30]];
const KEY = 'hmfit_bg'; let box = null, kind = '';
const svg = (n, attr = 'fill="currentColor" stroke="currentColor"') => `<svg viewBox="${P[n][0]}" ${attr}>${P[n][1]}</svg>`;
const men = () => MEN.map(([n, x, y, w, r], i) => `<i class="bm" style="left:${x}%;top:${y}%;width:${w}px;--r:${r}deg;--r2:${r + (i % 2 ? -14 : 14)}deg;--mx:${i % 2 ? -12 : 12}px;--my:${i % 3 ? 16 : -16}px;animation-duration:${18 + i * 3 > 40 ? 40 : 18 + i * 3}s">${svg(n)}</i>`).join('');
const women = () => HEARTS.map(([x, s, f], i) => `<i class="bh${i % 3 === 1 ? ' b' : ''}" style="left:${x}%;width:${s}px;--k:${(0.7 + (i % 4) * 0.15).toFixed(2)};--o:${f ? 2.1 : 1.6};--sw:${i % 2 ? -18 : 18}px;animation-duration:${14 + (i * 5) % 11}s;animation-delay:-${(i * 2.3).toFixed(1)}s">${svg('heart', f ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"')}</i>`).join('')
  + STARS.map(([x, y], i) => `<i class="bs" style="left:${x}%;top:${y}%;width:${10 + (i % 3) * 5}px;animation-duration:${(2.2 + i * 0.4).toFixed(1)}s">${svg('spark', 'fill="currentColor"')}</i>`).join('');
export const bgMoves = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
export function setBgMoves(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { } if (box) box.classList.toggle('still', !on); }
export function drawBg(girl) {
  const k = girl ? 'girl' : 'men'; if (box && kind === k) return; if (typeof document === 'undefined' || !document.body || !document.body.insertBefore) return;
  kind = k; if (!box) { box = document.createElement('div'); box.className = 'bgfx'; box.setAttribute('aria-hidden', 'true'); document.body.insertBefore(box, document.body.firstChild); document.addEventListener('visibilitychange', () => box.classList.toggle('off', document.hidden)); }
  box.classList.toggle('still', !bgMoves()); box.innerHTML = girl ? women() : men();
}
