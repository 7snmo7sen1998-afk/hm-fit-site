// Ramadan (1.1.0): iftar (Maghrib) and suhoor end (Fajr) worked out on the phone for the chosen city, every day, with no
// internet. Solar position from the NOAA formulas. Fajr angle by the method used there: Egypt 19.5°, Umm al-Qura
// (Saudi, Gulf) 18.5°, Muslim World League 18° elsewhere. Times are rounded to the minute; mosques may differ by 1-3 min.
import { db } from './store.js';
import { L } from './i18n.js';
// [key, eg, ar, en, lat, lon, utc offset (used when the phone has no time zone data), fajr angle]
export const CITIES = [
  ['cairo', 'القاهرة والجيزة', 'القاهرة والجيزة', 'Cairo & Giza', 30.044, 31.236, 2, 19.5], ['alex', 'إسكندرية', 'الإسكندرية', 'Alexandria', 31.200, 29.918, 2, 19.5],
  ['delta', 'طنطا والمنصورة', 'طنطا والمنصورة', 'Tanta & Mansoura', 30.9, 31.2, 2, 19.5], ['canal', 'بورسعيد والإسماعيلية والسويس', 'بورسعيد والإسماعيلية والسويس', 'Port Said, Ismailia, Suez', 30.6, 32.3, 2, 19.5],
  ['assiut', 'أسيوط والمنيا', 'أسيوط والمنيا', 'Assiut & Minya', 27.6, 30.9, 2, 19.5], ['luxor', 'الأقصر وقنا وسوهاج', 'الأقصر وقنا وسوهاج', 'Luxor, Qena, Sohag', 26.0, 32.5, 2, 19.5],
  ['aswan', 'أسوان', 'أسوان', 'Aswan', 24.089, 32.899, 2, 19.5], ['hurghada', 'الغردقة', 'الغردقة', 'Hurghada', 27.257, 33.811, 2, 19.5], ['sharm', 'شرم الشيخ', 'شرم الشيخ', 'Sharm El Sheikh', 27.915, 34.330, 2, 19.5],
  ['riyadh', 'الرياض', 'الرياض', 'Riyadh', 24.713, 46.675, 3, 18.5], ['jeddah', 'جدة', 'جدة', 'Jeddah', 21.485, 39.192, 3, 18.5], ['makkah', 'مكة', 'مكة المكرمة', 'Makkah', 21.389, 39.858, 3, 18.5],
  ['madinah', 'المدينة', 'المدينة المنورة', 'Madinah', 24.467, 39.611, 3, 18.5], ['dammam', 'الدمام والخبر', 'الدمام والخبر', 'Dammam & Khobar', 26.392, 49.977, 3, 18.5],
  ['dubai', 'دبي والشارقة', 'دبي والشارقة', 'Dubai & Sharjah', 25.205, 55.271, 4, 18.5], ['abudhabi', 'أبوظبي', 'أبوظبي', 'Abu Dhabi', 24.454, 54.377, 4, 18.5],
  ['kuwait', 'الكويت', 'الكويت', 'Kuwait City', 29.376, 47.977, 3, 18], ['doha', 'الدوحة', 'الدوحة', 'Doha', 25.285, 51.531, 3, 18], ['manama', 'المنامة', 'المنامة', 'Manama', 26.229, 50.586, 3, 18.5],
  ['muscat', 'مسقط', 'مسقط', 'Muscat', 23.588, 58.383, 4, 18], ['amman', 'عمّان', 'عمّان', 'Amman', 31.954, 35.911, 3, 18], ['baghdad', 'بغداد', 'بغداد', 'Baghdad', 33.315, 44.366, 3, 18],
  ['casablanca', 'الدار البيضاء', 'الدار البيضاء', 'Casablanca', 33.573, -7.590, 0, 19], ['london', 'لندن', 'لندن', 'London', 51.507, -0.128, 0, 18], ['ny', 'نيويورك', 'نيويورك', 'New York', 40.713, -74.006, -5, 18]
];
// Named time zones follow summer time by themselves. Casablanca stays on a fixed 0: Morocco went back to GMT for good on
// 20 Sep 2026, and phones with older time zone data would still say +1 and show Fajr an hour late.
const ZONE = { riyadh: 'Asia/Riyadh', jeddah: 'Asia/Riyadh', makkah: 'Asia/Riyadh', madinah: 'Asia/Riyadh', dammam: 'Asia/Riyadh', dubai: 'Asia/Dubai', abudhabi: 'Asia/Dubai', kuwait: 'Asia/Kuwait', doha: 'Asia/Qatar', manama: 'Asia/Bahrain', muscat: 'Asia/Muscat', amman: 'Asia/Amman', baghdad: 'Asia/Baghdad', casablanca: '', london: 'Europe/London', ny: 'America/New_York' };
export function cityOffset(key, date = new Date()) {
  const c = CITIES.find(x => x[0] === key), z = key in ZONE ? ZONE[key] : 'Africa/Cairo'; if (!z) return c[6];
  try {
    const at = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12), p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(at)).forEach(x => { p[x.type] = Number(x.value); });
    const o = (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at) / 36e5; return isFinite(o) ? o : c[6];
  } catch (e) { return c[6]; }
}
export const cityName = k => { const c = CITIES.find(x => x[0] === k); return c ? L(c[1], c[2], c[3]) : ''; };
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
// minutes after local midnight when the sun is `angle` degrees below the horizon (morning or evening)
function sunAt(date, lat, lon, tz, angle, evening) {
  const jd = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5 + 2440587.5; // Julian day at 0h UTC
  let t = 12 * 60; // iterate twice for accuracy
  for (let i = 0; i < 3; i++) {
    const T = (jd + (t - tz * 60) / 1440 - 2451545) / 36525;
    const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, M = 357.52911 + T * (35999.05029 - 0.0001537 * T), e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    const C = Math.sin(rad(M)) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * T) + Math.sin(rad(3 * M)) * 0.000289;
    const lam = L0 + C - 0.00569 - 0.00478 * Math.sin(rad(125.04 - 1934.136 * T)), eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(rad(125.04 - 1934.136 * T));
    const dec = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lam)))), yv = Math.tan(rad(eps / 2)) ** 2;
    const eqt = 4 * deg(yv * Math.sin(2 * rad(L0)) - 2 * e * Math.sin(rad(M)) + 4 * e * yv * Math.sin(rad(M)) * Math.cos(2 * rad(L0)) - 0.5 * yv * yv * Math.sin(4 * rad(L0)) - 1.25 * e * e * Math.sin(2 * rad(M)));
    const cosH = (Math.cos(rad(90 + angle)) - Math.sin(rad(lat)) * Math.sin(rad(dec))) / (Math.cos(rad(lat)) * Math.cos(rad(dec)));
    if (cosH > 1 || cosH < -1) return null;
    const H = deg(Math.acos(cosH)), noon = 720 - 4 * lon - eqt + tz * 60;
    t = evening ? noon + 4 * H : noon - 4 * H;
  }
  return t;
}
const hm = m => { m = Math.round(m); m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
// Minutes added to match the official local table, always on the safe side: iftar never before it, Fajr never after it.
// Casablanca was checked against the Ministry of Habous table (habous.gov.ma), every day from October to December 2026: 0 to 1 minute apart.
const LOCAL = { casablanca: [3, -1] };
// {iftar, fajr} as "HH:MM" for a city and day. Maghrib = sunset (0.833° below the horizon) + 2 minutes of care.
export function dayTimes(city, date = new Date()) {
  const c = CITIES.find(x => x[0] === city); if (!c) return null;
  const [, , , , lat, lon, , fa] = c, tz = cityOffset(city, date), [lm, lf] = LOCAL[city] || [0, 0]; const mg = sunAt(date, lat, lon, tz, 0.833, true), fj = sunAt(date, lat, lon, tz, fa, false);
  return mg == null || fj == null ? null : { iftar: hm(mg + 2 + lm), fajr: hm(fj + lf) };
}
// is this day in Ramadan (Umm al-Qura calendar)? null when the phone cannot tell. The moon sighting can move it by a day.
export function inRamadan(date = new Date()) {
  try { const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric' }); return f.resolvedOptions().calendar === 'islamic-umalqura' ? f.format(date) === '9' : null; } catch (e) { return null; }
}
// Ramadan mode was on during a Ramadan that ended at least two days ago. Someone who turned it on for other fasting days keeps it.
export function ramadanOver(p, now = Date.now()) {
  if (!p.ramadan) return false; const day = 864e5; if (inRamadan(new Date(now)) !== false || inRamadan(new Date(now - day)) !== false) return false;
  const from = Math.max(p.ramAt || now - 40 * day, now - 60 * day); for (let t = now - 2 * day; t >= from; t -= day) if (inRamadan(new Date(t))) return true;
  return false;
}
// today's iftar: the chosen city's, else the time typed in
export const iftarToday = () => { const p = db.profile; const t = p.ramCity && dayTimes(p.ramCity); return t ? t.iftar : (p.iftar || '18:00'); };
export const fajrToday = () => { const p = db.profile; const t = p.ramCity && dayTimes(p.ramCity); return t ? t.fajr : (p.fajr || '04:30'); };
