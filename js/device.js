// Phone features: keep the screen on, rest sounds, reminders and sharing. In the Android/iOS app they use Capacitor plugins; on the website the browser's own.
import { db, save, dateKey } from './store.js';
import { L } from './i18n.js';
import { isNative } from './billing.js';
import { toast } from './ui.js';
const P = k => (isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins[k]) || null;
// ---------- screen stays on during a workout ----------
let wantOn = false, isOn = false, lock = null;
export async function awake(on) {
  wantOn = on; if (on === isOn) return; isOn = on;
  try {
    const K = P('KeepAwake'); if (K) return void await (on ? K.keepAwake() : K.allowSleep());
    if (!navigator.wakeLock) return;
    if (on) { const l = await navigator.wakeLock.request('screen'); if (!wantOn) return void l.release(); lock = l; l.addEventListener('release', () => { if (lock === l) { lock = null; isOn = false; } }); }
    else if (lock) { const l = lock; lock = null; await l.release(); }
  } catch (e) { isOn = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantOn && !isOn) awake(true); }); // the browser drops the lock when the page is hidden
// ---------- rest sounds: 3 soft ticks, then a higher tone ----------
let ac = null;
export const soundOn = () => db.profile.sound !== false;
export function soundReady() { // browsers allow sound only after a tap, so this runs when a set is ticked
  if (!soundOn()) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => { }); } catch (e) { }
}
export function beep(end = false) {
  if (!soundOn() || !ac || ac.state !== 'running') return;
  const tone = (f, at, len, vol) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02); };
  if (end) { tone(880, 0, 0.18, 0.28); tone(1318, 0.14, 0.4, 0.28); } else tone(660, 0, 0.13, 0.18);
}
export const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
// ---------- reminders (phone app only; everything is off until the user turns it on) ----------
const LN = () => P('LocalNotifications');
export const canRemind = () => !!LN();
const DAYS = { 2: [0, 3], 3: [6, 1, 3], 4: [6, 0, 2, 3], 5: [6, 0, 1, 3, 4], 6: [6, 0, 1, 2, 3, 4] }; // first suggestion from the training days in the profile
export const rem = () => Object.assign({ wo: false, time: '18:00', days: DAYS[Number(db.profile.days)] || DAYS[3], we: false, weDay: 5, weTime: '09:00', rest: false, wa: false, waFrom: '10:00', waTo: '22:00', waEvery: 2 }, db.profile.rem || {});
let granted = false;
export const remGranted = () => granted;
export async function askRemind() {
  const N = LN(); if (!N) return false;
  try { let r = await N.checkPermissions(); if (r.display !== 'granted') r = await N.requestPermissions(); granted = r.display === 'granted'; } catch (e) { granted = false; }
  return granted;
}
// rest-end alerts must fire on the second; Android 12+ has a separate switch for that
export async function askExact() {
  const N = LN(); if (!N || !N.checkExactNotificationSetting || window.Capacitor.getPlatform() !== 'android') return true;
  try { const r = await N.checkExactNotificationSetting(); if (r.exact_alarm === 'granted') return true; await N.changeExactNotificationSetting(); return (await N.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (e) { return true; }
}
const REST_ID = 300, LONG = 28; // ids: 1-99 workout days, 101-199 weigh-ins, 201-224 water (daily, repeating), 300 rest
const at = (d, t) => { const [h, m] = String(t).split(':').map(Number), x = new Date(d); x.setHours(h || 0, m || 0, 0, 0); return x; };
// the next 4 weeks are planned again every time the app opens, so a day you already trained is skipped
export function remindList(now = new Date()) {
  const r = rem(), out = [], today = dateKey(now.getTime());
  const trained = (db.wdays || []).includes(today) || !!((db.wlog || {})[today] || []).length, weighed = (db.body || []).some(b => b.ts && b.weight && dateKey(b.ts) === today);
  for (let i = 0; i < LONG; i++) {
    const d = new Date(now); d.setDate(d.getDate() + i); const wd = d.getDay();
    if (r.wo && r.days.includes(wd) && !(i === 0 && trained)) { const t = at(d, r.time); if (t > now) out.push({ id: 1 + i, channelId: 'rem', title: L('ميعاد تمرينك', 'موعد تمرينك', 'Workout time'), body: L('جاهز؟ افتح روتينك وابدأ.', 'هل أنت جاهز؟ افتح روتينك وابدأ.', 'Ready? Open your routine and start.'), schedule: { at: t, allowWhileIdle: true }, extra: { go: 'train' } }); }
    if (r.we && wd === r.weDay && !(i === 0 && weighed)) { const t = at(d, r.weTime); if (t > now) out.push({ id: 101 + i, channelId: 'rem', title: L('وقت الوزن', 'حان وقت الوزن', 'Time to weigh in'), body: L('اتوزن قبل الفطار وسجّل الرقم.', 'تَوزّن قبل الفطور وسجّل الرقم.', 'Weigh in before breakfast and log it.'), schedule: { at: t, allowWhileIdle: true }, extra: { go: 'body' } }); }
  }
  if (r.wa) waterTimes(r).forEach((t, i) => out.push({ id: 201 + i, channelId: 'rem', title: L('اشرب مية', 'اشرب ماء', 'Drink water'), body: L('كوباية مية دلوقتي.', 'كوب ماء الآن.', 'A glass of water now.'), schedule: { on: { hour: t[0], minute: t[1] }, allowWhileIdle: true }, extra: { go: 'food' } }));
  return out;
}
// water: every N hours between two times, the same every day (at most 24)
export function waterTimes(r = rem()) {
  const p = s => { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const a = p(r.waFrom), b = p(r.waTo), step = Math.max(1, Number(r.waEvery) || 2) * 60, out = [];
  for (let t = a; t <= (b >= a ? b : b + 1440) && out.length < 24; t += step) out.push([Math.floor(t / 60) % 24, t % 60]);
  return out;
}
export async function planReminders() {
  const N = LN(); if (!N) return;
  try {
    granted = (await N.checkPermissions()).display === 'granted';
    const old = (await N.getPending()).notifications.filter(x => Number(x.id) < REST_ID).map(x => ({ id: Number(x.id) })); if (old.length) await N.cancel({ notifications: old });
    if (!granted) return;
    const list = remindList(); if (list.length) await N.schedule({ notifications: list });
  } catch (e) { console.error(e); }
}
let restQ = Promise.resolve(); // one after the other, so a quick "skip" cannot be overtaken by the schedule before it
export function restAlert(end) { // end = time the rest finishes, 0 = cancel
  const N = LN(); if (!N || !granted || !rem().rest) return;
  restQ = restQ.then(async () => {
    await N.cancel({ notifications: [{ id: REST_ID }] });
    if (end > Date.now() + 1500) await N.schedule({ notifications: [{ id: REST_ID, channelId: 'rest', title: L('الراحة خلصت', 'انتهت الراحة', 'Rest is over'), body: L('يلا على المجموعة اللي بعدها.', 'هيا إلى المجموعة التالية.', 'On to the next set.'), schedule: { at: new Date(end), allowWhileIdle: true }, extra: { go: 'log' } }] });
  }).catch(() => { });
}
export async function initDevice(open) {
  const N = LN(); if (!N) return;
  try {
    N.addListener('localNotificationActionPerformed', a => { const to = a && a.notification && a.notification.extra && a.notification.extra.go; if (to) open(to); });
    if (window.Capacitor.getPlatform() === 'android') {
      await N.createChannel({ id: 'rem', name: L('التذكير بالتمرين والوزن والمية', 'التذكير بالتمرين والوزن والماء', 'Workout, weigh-in and water reminders'), importance: 3 });
      await N.createChannel({ id: 'rest', name: L('نهاية الراحة', 'نهاية الراحة', 'End of rest'), importance: 4, vibration: true });
    }
  } catch (e) { }
  planReminders();
}
export const setRem = o => { db.profile.rem = Object.assign(rem(), o); save(); planReminders(); };
// ---------- sharing ----------
const copied = t => { try { navigator.clipboard && navigator.clipboard.writeText(t).catch(() => { }); } catch (e) { } toast(L('اتنسخ', 'تم النسخ', 'Copied')); };
export async function shareText({ title = 'HMFit', text = '', url = '' }) {
  const all = [text, url].filter(Boolean).join('\n');
  try {
    const Sh = P('Share'); if (Sh) return void await Sh.share({ title, text, url: url || undefined, dialogTitle: title });
    if (navigator.share) return void await navigator.share(url ? { title, text, url } : { title, text });
  } catch (e) { if (/cancel|abort/i.test(String(e && (e.name + e.message)))) return; }
  copied(all);
}
export async function shareImage(blob, text) {
  try {
    const Sh = P('Share'), F = P('Filesystem');
    if (Sh && F) {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const { uri } = await F.writeFile({ path: 'hmfit-card.jpg', data, directory: 'CACHE' }); return void await Sh.share({ title: 'HMFit', text, files: [uri] });
    }
    const f = new File([blob], 'hmfit.jpg', { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) return void await navigator.share({ files: [f], text });
  } catch (e) { if (/cancel|abort/i.test(String(e && (e.name + e.message)))) return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hmfit.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(L('الصورة نزلت عندك', 'تم تنزيل الصورة', 'Image saved'));
}
// ---------- lock-screen rest timer (Android app 2.3.0+): a notification that counts down while the phone is locked ----------
// Native part: HMNativePlugin.java (restShow/restClear). Nothing happens on the website or older apps.
const HN = () => (isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins.HMNative) || null;
export function restShow(end) { const H = HN(); if (!H) return; try { H.restShow({ end: Math.round(end), title: L('راحة', 'راحة', 'Rest'), text: L('المجموعة الجاية بعد', 'المجموعة التالية بعد', 'Next set in') }).catch(() => { }); } catch (e) { } }
export function restClear() { const H = HN(); if (!H) return; try { H.restClear().catch(() => { }); } catch (e) { } }
// ---------- home-screen widget data ----------
export function widgetUpdate(d) { const H = HN(); if (!H) return; try { H.widget(d).catch(() => { }); } catch (e) { } }
