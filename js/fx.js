// Small rewards: a short overlay with the mascot, a light vibration and a burst of dots.
// Used for a new personal record and for reaching the protein goal. Taps or 2.6 s close it. Respects "reduce motion".
import { L, LF } from './i18n.js';
import { esc, isGirlTheme } from './ui.js';
import { buzz } from './device.js';
let busy = false;
export function celebrate({ title, text, art = 'coach' }) {
  if (busy || document.hidden) return; busy = true;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = isGirlTheme(); // girls themes: hearts and sparkles fly out instead of square dots
  const dots = calm ? '' : Array.from({ length: 18 }, (_, i) => `<i class="${g ? 'gh' : ''}" style="--a:${i * 20}deg;--d:${70 + (i % 3) * 30}px;--c:${['var(--acc)', 'var(--p)', 'var(--c)', 'var(--f)'][i % 4]}">${g ? (i % 3 === 2 ? '✦' : '♥') : ''}</i>`).join('');
  const el = document.createElement('div'); el.className = 'cele'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="cele-in"><div class="cele-burst">${dots}</div><img src="./img/art/${art}-sm.webp" alt="" class="cele-art"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>`;
  const close = () => { if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => { el.remove(); busy = false; }, 220); };
  el.addEventListener('click', close); document.body.appendChild(el); buzz([30, 60, 30]); setTimeout(close, 2600);
}
export const prCelebrate = (name, w, unit) => celebrate({ title: L('رقم قياسي جديد!', 'رقم قياسي جديد!', 'New personal record!'), text: LF('{0}: {1} {2}', '{0}: {1} {2}', '{0}: {1} {2}', [name, w, unit]), art: 'biceps' });
export const proteinCelebrate = () => celebrate({ title: L('وصلت لهدف البروتين!', 'وصلت إلى هدف البروتين!', 'Protein goal reached!'), text: L('عضلاتك بتشكرك النهارده.', 'عضلاتك تشكرك اليوم.', 'Your muscles thank you today.'), art: 'nutrition' });
// a short "pop" on any element (a ticked set, a filled bar)
export function pop(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
// empty screen with the mascot: picture, one line of encouragement and a start button
export const emptyState = (art, title, text, btnHtml = '') => `<div class="empty"><img src="./img/art/${art}-sm.webp" alt="" loading="lazy"><h2>${title}</h2><p class="p">${text}</p>${btnHtml}</div>`;
