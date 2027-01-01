// Today's steps on the home page (1.3.0). Android: read from Health Connect (capacitor-health), READ_STEPS only.
// The number stays in memory on the phone: it is not saved in the user's data and not sent anywhere. Website and iPhone: "soon".
import { act, rerender } from './core.js';
import { db, save } from './store.js';
import { L, LF } from './i18n.js';
import { icon, btn, bar, fmt, sheet, closeSheet, toast, esc } from './ui.js';
import { isNative } from './billing.js';
const ST = { state: '', n: 0, busy: false }; // state: '' not checked yet | 'off' not connected | 'none' no Health Connect | 'on'
export const STEP_GOALS = [5000, 6000, 8000, 10000, 12000, 15000];
export const stepGoal = () => { const g = Math.round(Number(db.profile.stepGoal)); return g >= 1000 && g <= 50000 ? g : 8000; };
const onAndroid = () => isNative() && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android';
const HP = () => (onAndroid() && window.Capacitor.Plugins && window.Capacitor.Plugins.HealthPlugin) || null;
const PERM = { permissions: ['READ_STEPS'] }, granted = r => !!(r && r.permissions && r.permissions.READ_STEPS);
// local midnight until now, one bucket: Health Connect itself removes the steps counted twice by a phone and a watch
export const todayRange = (now = Date.now()) => { const a = new Date(now); a.setHours(0, 0, 0, 0); return { startDate: a.toISOString(), endDate: new Date(Math.max(now, a.getTime() + 1000)).toISOString(), dataType: 'steps', bucket: 'day' }; };
export const sumSteps = r => Math.max(0, Math.round(((r && r.aggregatedData) || []).reduce((s, x) => s + (Number(x && x.value) || 0), 0)));
async function read(P) { ST.n = sumSteps(await P.queryAggregated(todayRange())); ST.state = 'on'; }
export async function refreshSteps() {
  const P = HP(); if (!P || ST.busy) return; ST.busy = true; const was = ST.state + ST.n;
  try { if (!(await P.isHealthAvailable()).available) ST.state = 'none'; else if (granted(await P.checkHealthPermissions(PERM))) await read(P); else ST.state = 'off'; } catch (e) { if (!ST.state) ST.state = 'off'; }
  ST.busy = false; if (was !== ST.state + ST.n && /^(#\/today)?$/.test(location.hash) && !document.querySelector('.sheet')) rerender();
}
export function initSteps() { if (!HP()) return; refreshSteps(); document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSteps(); }); setInterval(() => { if (!document.hidden) refreshSteps(); }, 120000); }
export function stepsCard(s = ST, soon = !HP()) {
  const g = stepGoal(), on = !soon && s.state === 'on';
  const right = soon ? `<span class="tag">${L('قريبًا', 'قريبًا', 'Soon')}</span>` : on ? `<button type="button" class="ibtn sm" data-a="stepGoal" aria-label="${esc(L('هدف الخطوات', 'هدف الخطوات', 'Step goal'))}">${icon('edit', 16)}</button>` : '';
  const sub = soon ? L('عدّاد خطواتك هيبقى هنا.', 'سيظهر عدّاد خطواتك هنا.', 'Your step counter will be here.') : on ? L('من Health Connect', 'من Health Connect', 'From Health Connect') : s.state === 'none' ? L('محتاج تطبيق Health Connect على موبايلك.', 'تحتاج إلى تطبيق Health Connect على هاتفك.', 'You need the Health Connect app on your phone.') : L('بنقرا خطواتك بس، والرقم بيفضل على موبايلك.', 'نقرأ خطواتك فقط، ويبقى الرقم على هاتفك.', 'We only read your steps, and the number stays on your phone.');
  return `<div class="card tight stepsc"><div class="row" style="gap:12px"><span class="stepi">${icon('steps', 22)}</span><div class="col grow" style="gap:2px"><span class="kicker"><b>03</b><span>${L('خطواتك', 'خطواتك', 'Steps')}</span></span>${on ? `<b class="num ltr" style="font-size:20px;text-align:start">${fmt(s.n)} <span class="p sm">/ ${fmt(g)}</span></b>` : ''}<span class="p sm">${sub}</span></div>${right}</div>${on ? bar(s.n, g) : ''}${!soon && !on && s.state ? btn(s.state === 'none' ? L('نزّل Health Connect', 'ثبّت Health Connect', 'Get Health Connect') : L('وصّل Health Connect', 'اربط Health Connect', 'Connect Health Connect'), 'stepsLink', 'soft sm', 'steps') : ''}</div>`;
}
act('stepsLink', async () => {
  const P = HP(); if (!P) return;
  try {
    if (!(await P.isHealthAvailable()).available) { ST.state = 'none'; rerender(); return P.showHealthConnectInPlayStore(); }
    if (granted(await P.requestHealthPermissions(PERM))) { await read(P); toast(L('الخطوات اتوصّلت', 'تم ربط الخطوات', 'Steps connected')); return rerender(); }
    // Android stops showing the request after two refusals: its own settings page is the only way left
    ST.state = 'off'; toast(L('الإذن مقفول. افتحه لـ HMFit من Health Connect.', 'الإذن غير مفعّل. فعّله لـ HMFit من Health Connect.', 'Not allowed yet. Turn it on for HMFit in Health Connect.'), 4000); const again = localStorage.getItem('hmfit_stepask'); localStorage.setItem('hmfit_stepask', '1'); if (again) await P.openHealthConnectSettings();
  } catch (e) { toast(L('Health Connect مش راضي يفتح. جرّب تاني.', 'تعذّر فتح Health Connect. حاول مرة أخرى.', 'Health Connect did not open. Try again.')); }
});
act('stepGoal', () => sheet(`<h2>${L('هدف الخطوات في اليوم', 'هدف الخطوات اليومي', 'Daily step goal')}</h2><div class="row wrap" style="gap:8px">${STEP_GOALS.map(g => `<button type="button" class="chip ${stepGoal() === g ? 'on' : ''}" aria-pressed="${stepGoal() === g}" data-a="setStepGoal" data-v="${g}">${fmt(g)}</button>`).join('')}</div>`));
act('setStepGoal', el => { db.profile.stepGoal = Number(el.dataset.v); save(); closeSheet(); rerender(); });
export const stepGoalText = () => LF('{0} خطوة', '{0} خطوة', '{0} steps', [fmt(stepGoal())]);
