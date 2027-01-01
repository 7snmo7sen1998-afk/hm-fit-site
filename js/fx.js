// Small rewards: a short overlay with the mascot, a light vibration and a burst of dots.
// Used for a new personal record and for reaching the protein goal. Taps or 2.6 s close it. Respects "reduce motion".
import { L, LF } from './i18n.js';
import { esc, isGirlTheme, heart, sparkle } from './ui.js';
import { db } from './store.js';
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
// 1.3.0: the rest timer reached zero: two rings and 16 sparkles (hearts for women) with a short cheer, about 2 seconds.
// It never catches taps (pointer-events: none), so the next set can be logged at once. With "reduce motion" only the card shows.
let restFx = null;
export function restDone() {
  if (typeof document === 'undefined' || document.hidden) return null; if (restFx) restFx.remove();
  const g = db.profile.gender === 'f', calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const bits = calm ? '' : '<i class="rr"></i><i class="rr b"></i>' + Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r = 120 + (i % 3) * 34; return `<i class="rp${i % 2 ? ' b' : ''}" style="--dx:${Math.round(Math.cos(a) * r)}px;--dy:${Math.round(Math.sin(a) * r)}px;--rt:${i % 2 ? 160 : -160}deg;animation-delay:${(i % 4) * 40}ms">${g ? heart(18, 'st') : sparkle(18)}</i>`; }).join('');
  const el = document.createElement('div'); el.className = 'restfx' + (calm ? ' calm' : ''); el.setAttribute('role', 'status');
  el.innerHTML = `${bits}<div class="rmsg"><b>${g ? L('يلا يا بطلة!', 'هيا يا بطلة!', "Let's go, champ!") : L('يلا يا وحش!', 'هيا يا بطل!', "Let's go, beast!")}</b><span>${L('الراحة خلصت، المجموعة الجاية', 'انتهت الراحة، المجموعة التالية', 'Rest is over. Next set')}</span></div>`;
  document.body.appendChild(el); restFx = el; setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); if (restFx === el) restFx = null; }, 220); }, 2000);
  return el;
}
// empty screen with the mascot: picture, one line of encouragement and a start button
export const emptyState = (art, title, text, btnHtml = '') => `<div class="empty"><img src="./img/art/${art}-sm.webp" alt="" loading="lazy"><h2>${title}</h2><p class="p">${text}</p>${btnHtml}</div>`;
