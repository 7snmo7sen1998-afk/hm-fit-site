// Share card: a 1080x1920 story picture with the numbers, drawn on the phone (nothing is uploaded).
import { L, isArabic } from './i18n.js';
import { sheet, btn } from './ui.js';
import { shareImage } from './device.js';
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// d = { kicker, title, stats: [[value, label]...max 3], note: '' }
export async function drawCard(d) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const cs = getComputedStyle(document.documentElement), fam = `${cs.getPropertyValue('--font-head').trim() || "'Readex Pro'"}, sans-serif`;
  const all = [d.kicker, d.title, d.note, ...d.stats.flat()].join(' ');
  await Promise.all([600, 700].map(w => document.fonts.load(`${w} 60px ${fam}`, all).catch(() => { })));
  const rtl = isArabic(), lime = '#C8F542', white = '#EEF3EF', mute = '#9DA8A2';
  x.fillStyle = '#0F1211'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, 620, 60, W / 2, 620, 760); g.addColorStop(0, 'rgba(200,245,66,.16)'); g.addColorStop(1, 'rgba(200,245,66,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 1400);
  try { // his picture inside the ring, same as the opening
    const im = await load('./img/intro-avatar.webp'); const cx = W / 2, cy = 600, r = 300;
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip(); x.drawImage(im, cx - r, cy - r, r * 2, r * 2); x.restore();
    x.lineWidth = 26; x.lineCap = 'round'; x.strokeStyle = '#232A27'; x.beginPath(); x.arc(cx, cy, r + 40, 0, 7); x.stroke();
    x.strokeStyle = lime; x.beginPath(); x.arc(cx, cy, r + 40, -Math.PI / 3, -Math.PI / 3 + Math.PI * 1.6); x.stroke();
  } catch (e) { }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.direction = rtl ? 'rtl' : 'ltr';
  const put = (t, y, size, col, w = 600, max = W - 140, cx = W / 2, dir) => { x.direction = dir || (rtl ? 'rtl' : 'ltr'); let s = size; do { x.font = `${w} ${s}px ${fam}`; s -= 2; } while (x.measureText(t).width > max && s > 22); x.fillStyle = col; x.fillText(t, cx, y); };
  put('HMFit', 150, 58, white, 700, 600, W / 2, 'ltr');
  put(d.kicker, 1080, 46, lime); put(d.title, 1180, 84, white, 700);
  const n = d.stats.length, gap = 28, bw = (W - 140 - gap * (n - 1)) / n;
  d.stats.forEach(([v, l], i) => { const k = rtl ? n - 1 - i : i, bx = 70 + k * (bw + gap), by = 1260; x.fillStyle = '#181D1B'; x.beginPath(); if (x.roundRect) x.roundRect(bx, by, bw, 230, 40); else x.rect(bx, by, bw, 230); x.fill();
    put(String(v), by + 118, 76, white, 700, bw - 40, bx + bw / 2, /[\u0600-\u06ff]/.test(v) ? 'rtl' : 'ltr'); put(l, by + 182, 36, mute, 600, bw - 30, bx + bw / 2); });
  if (d.note) { x.fillStyle = lime; x.beginPath(); if (x.roundRect) x.roundRect(70, 1530, W - 140, 130, 65); else x.rect(70, 1530, W - 140, 130); x.fill(); put(d.note, 1612, 44, '#10140F', 700, W - 220); }
  put('hm-fit.com', 1800, 44, mute, 600, 600, W / 2, 'ltr');
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('card')), 'image/jpeg', 0.92));
}
export async function cardSheet(d, text) {
  const blob = await drawCard(d), url = URL.createObjectURL(blob);
  const s = sheet(`<h2>${L('كارت التمرين', 'بطاقة التمرين', 'Workout card')}</h2><img src="${url}" alt="${L('صورة الكارت', 'صورة البطاقة', 'Card picture')}" class="cardpic">${btn(L('شارك الصورة', 'شارك الصورة', 'Share picture'), '', '', 'share', 'data-share')}`);
  s.querySelector('[data-share]').onclick = () => shareImage(blob, text);
}
