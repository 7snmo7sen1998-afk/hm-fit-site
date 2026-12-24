// In-app update check for the Android app installed from hm-fit.com/download (not the website).
import { UPDATE_URL, VERSION, VERSION_CODE } from './config.js';
import { isNative } from './billing.js';
import { L, LF } from './i18n.js';
import { sheet, closeSheet, esc } from './ui.js';
const KEY = 'hmfit_update_later', DAY = 864e5;
export const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; };
export async function checkUpdate() {
  if (!UPDATE_URL || !isNative() || window.Capacitor.getPlatform() !== 'android') return;
  let v; try { const r = await fetch(UPDATE_URL, { cache: 'no-store' }); if (!r.ok) return; v = await r.json(); } catch (e) { return; } // offline: try next time
  const isNew = v && (Number(v.code) > 0 ? Number(v.code) > VERSION_CODE : /^\d+\.\d+\.\d+$/.test(v.version) && newer(v.version, VERSION)); // the code is the real order since 1.1.0
  if (!v || !isNew || !/^https:\/\/(hm-fit\.com|github\.com\/7snmo7sen1998-afk\/hm-fit-site)\//.test(v.apk)) return;
  try { const l = JSON.parse(localStorage.getItem(KEY) || 'null'); if (l && l.v === v.version && Date.now() - l.t < DAY) return; } catch (e) { }
  if (document.querySelector('.sheet-back')) return; // do not close something the user opened
  const s = sheet(`<h2>${L('فيه نسخة جديدة', 'يوجد إصدار جديد', 'A new version is ready')}</h2><p class="p">${LF('نزلت نسخة {0} من HMFit. تمارينك وأرقامك هتفضل زي ما هي.', 'صدر الإصدار {0} من HMFit. تمارينك وأرقامك ستبقى كما هي.', 'Version {0} of HMFit is out. Your workouts and numbers stay as they are.', [esc(v.name || v.version)])}</p>
<a class="btn" href="${esc(v.apk)}" target="_blank" rel="noopener" data-ok>${L('حمّل التحديث', 'حمّل التحديث', 'Download the update')}</a><button type="button" class="btn ghost" data-later>${L('بعدين', 'لاحقًا', 'Later')}</button>`);
  s.querySelector('[data-ok]').addEventListener('click', () => setTimeout(closeSheet, 300));
  s.querySelector('[data-later]').onclick = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: v.version, t: Date.now() })); } catch (e) { } closeSheet(); };
}
