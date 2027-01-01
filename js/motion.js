// 1.1.0 motion. After each render: rings and bars grow to their value (from 0 on a new screen, from the old value when
import { numLocale } from './ui.js';
// something changed, e.g. a logged meal), numbers marked .cu count up, and Today's cards come in one after another.
// Nothing moves when the phone asks for reduced motion.
import { V } from './core.js';
const calm = () => { try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const raf = f => (window.requestAnimationFrame || (g => setTimeout(g, 16)))(f);
export function motion(root, enter) {
  if (!root || calm()) return;
  const key = V._here || ''; const mem = V._mo || (V._mo = {}); const prev = mem[key] || {}; const next = {};
  // rings (circle or heart): data-rp = 0..1, data-rc = full dash length
  root.querySelectorAll('[data-rp]').forEach((c, i) => {
    const k = 'r' + i, to = Number(c.dataset.rp), C = Number(c.dataset.rc); next[k] = to;
    const from = enter ? 0 : prev[k]; if (from == null || Math.abs(from - to) < 0.002 || !C) return;
    c.style.transition = 'none'; c.style.strokeDashoffset = String(C * (1 - from));
    raf(() => raf(() => { c.style.transition = 'stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)'; c.style.strokeDashoffset = String(C * (1 - to)); }));
  });
  // bars
  root.querySelectorAll('.bar > i').forEach((b, i) => {
    const k = 'b' + i, to = parseFloat(b.style.width) || 0; next[k] = to;
    const from = enter ? 0 : prev[k]; if (from == null || Math.abs(from - to) < 0.5) return;
    b.style.transition = 'none'; b.style.width = from + '%';
    raf(() => raf(() => { b.style.transition = 'width .8s cubic-bezier(.2,.8,.2,1)'; b.style.width = to + '%'; }));
  });
  // numbers that count up: <span class="cu" data-to="1234" data-d="0">
  root.querySelectorAll('.cu[data-to]').forEach((el, i) => {
    const k = 'n' + i, to = Number(el.dataset.to) || 0, d = Number(el.dataset.d) || 0; next[k] = to;
    const from = enter ? 0 : prev[k]; if (from == null || from === to) return;
    const t0 = performance.now(), dur = 700, fmt = v => v.toLocaleString(numLocale, { maximumFractionDigits: d, minimumFractionDigits: d });
    const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) raf(step); };
    raf(step);
  });
  mem[key] = next;
  if (enter && key.startsWith('today/')) { const cards = root.querySelectorAll('main > .card, main > button.card'); cards.forEach((c, i) => { c.classList.add('stag'); c.style.animationDelay = Math.min(i, 6) * 70 + 'ms'; }); }
}
// a number that counts up (used in place of plain text)
export const cu = (v, text, d = 0) => `<span class="cu" data-to="${Number(v) || 0}" data-d="${d}">${text}</span>`;
