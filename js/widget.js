// Feeds the Android home-screen widget (today's workout + calories left) and handles the long-press icon shortcuts.
import { db, onChange, dateKey } from './store.js';
import { L, LF } from './i18n.js';
import { targets, eatenToday, burnedToday, nextDay } from './calc.js';
import { widgetUpdate } from './device.js';
import { isNative } from './billing.js';
import { hasFull } from './ent.js';
let t = null, last = '';
function push() {
  t = null; const tg = hasFull() ? targets() : null; /* the daily number is in the full plan */ const e = eatenToday(); const d = nextDay();
  const done = d && db.program && db.program.lastDid === d.id && db.program.lastDate === dateKey();
  const data = {
    head: L('تمرين النهارده', 'تمرين اليوم', "Today's workout"),
    workout: d ? (done ? L('خلّصته ✓', 'أنهيته ✓', 'Done ✓') : d.name) : L('اختار روتين', 'اختر روتينًا', 'Pick a routine'),
    kcal: tg ? String(Math.max(0, Math.round(tg.kcal - e.k + burnedToday()))) : '—',
    kcalLabel: tg ? L('سعرات فاضلة', 'سعرات متبقية', 'kcal left') : L('الباقة الكاملة', 'الباقة الكاملة', 'Full plan'),
    start: L('ابدأ', 'ابدأ', 'Start'), meal: L('سجّل أكل', 'سجّل طعامًا', 'Log food')
  };
  const s = JSON.stringify(data); if (s === last) return; last = s; widgetUpdate(data);
}
export function initWidget(open) {
  if (!isNative()) return;
  onChange(() => { clearTimeout(t); t = setTimeout(push, 800); }); document.addEventListener('visibilitychange', () => { if (document.hidden) push(); }); setTimeout(push, 2000);
  // shortcuts and widget buttons open hmfit://start or hmfit://food
  const App = window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (!App) return;
  const go = url => { const m = /hmfit:\/\/(start|food|today)/.exec(String(url || '')); if (m) open(m[1]); };
  App.addListener('appUrlOpen', e => go(e && e.url));
  App.getLaunchUrl && App.getLaunchUrl().then(r => r && go(r.url)).catch(() => { });
}
