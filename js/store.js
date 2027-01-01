// Local data + Firebase sync. Same storage as the old app (localStorage 'hmfit_v4',
// Firestore users/{uid} + users/{uid}/data/main {db: JSON string, u}), so old accounts keep their data.
import { FB_CONFIG, ADMINS, APPCHECK_KEY, VERSION_NAME, VERSION_CODE } from './config.js';
const country = () => { try { const r = (Intl.DateTimeFormat().resolvedOptions().timeZone || ''); const m = { 'Africa/Cairo': 'EG', 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Kuwait': 'KW', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Amman': 'JO', 'Asia/Baghdad': 'IQ', 'Africa/Casablanca': 'MA', 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Africa/Tripoli': 'LY', 'Asia/Beirut': 'LB', 'Europe/London': 'GB', 'Europe/Berlin': 'DE', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Los_Angeles': 'US' }; return m[r] || (String(navigator.language || '').split('-')[1] || '').toUpperCase().slice(0, 2); } catch (e) { return ''; } };
export const LS_KEY = 'hmfit_v4';
export const OLD_THEMES = { night_lime: 'm1', classic: 'm1', iron: 'm2', sand_olive: 'm4', girl_rose: 'f1', girl_velvet: 'f2', girl_peach: 'f3' };
const uid36 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const dateKey = t => { const d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function blankProfile() {
  return { onboarded: false, days: 3, weight: '', height: '', age: '', gender: '', goal: 'lose', level: 'mid', notif: { on: false, time: '20:00', days: [0, 1, 2, 3, 4, 5, 6] }, rest: 90 };
}
export function blankDB() { return { v: 5, uid: uid36(), profile: blankProfile(), program: null, weights: {}, prs: {}, body: [], whist: {}, wdays: [], flog: {}, tgt: 0 }; }
export let db = blankDB();
export const S = { user: null, sub: null, fbOK: false, ready: false, listeners: [] };
export const onChange = fn => S.listeners.push(fn);
const emit = () => S.listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });

// old region (eg / ar / en) -> new separate language + food region
export function migrate() {
  const p = db.profile = Object.assign(blankProfile(), db.profile || {});
  if (!p.lang || !p.food) {
    let r = p.region; try { r = localStorage.getItem('hmfit_region') || r; } catch (e) { }
    if (r === 'eg' || r === 'ar' || r === 'en') { p.lang = p.lang || r; p.food = p.food || ({ eg: 'eg', ar: 'gulf', en: 'intl' })[r]; }
  }
  if (OLD_THEMES[p.theme]) p.theme = OLD_THEMES[p.theme]; // 1.3.0: the 7 old looks became 8 numbered ones
  if (p.goal === 'lose' || p.goal === 'gain' || p.goal === 'keep' || p.goal === 'fit') { } else p.goal = 'lose';
  db.weights = db.weights || {}; db.prs = db.prs || {}; db.body = db.body || []; db.whist = db.whist || {}; db.wdays = db.wdays || []; db.flog = db.flog || {};
  db.v = 5;
}
export function load() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) db = JSON.parse(raw); } catch (e) { db = blankDB(); }
  if (!db || typeof db !== 'object') db = blankDB();
  migrate();
}
let cloudT = null, fullAt = 0;
// 1.3.0: the phone copy is written at once; the account copy goes out at most once every 5 minutes, and always when the app is
// left, a workout ends or the user signs out. If the app is killed before that, the next opening sends it (sync: _u is newer than _su).
export const CLOUD_GAP = 300000, CLOUD_FIRST = 20000, CLOUD_NOW = 1500;
export const cloudWait = (last, now, soon) => soon ? CLOUD_NOW : Math.max(CLOUD_FIRST, (last || 0) + CLOUD_GAP - now);
const store = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(db)); return true; } catch (e) { return false; } };
export function save(opts = {}) {
  db._u = Date.now(); const ok = store();
  if (!ok && !opts.quiet && Date.now() - fullAt > 60000) { fullAt = Date.now(); dispatchEvent(new Event('hmfit-full')); } // app.js tells the user; the cloud copy still goes out
  if (!opts.local) { SY.dirty = true; if (opts.now) clearTimeout(cloudT); if (opts.now || !cloudT) cloudT = setTimeout(pushCloud, cloudWait(SY.at, Date.now(), opts.now)); }
  return ok;
}
// device-only data (progress photos never leave the phone)
function cloudSnap() {
  const c = JSON.parse(JSON.stringify(db));
  (c.body || []).forEach(b => { if (b && b.photo && String(b.photo).startsWith('data:')) b.photo = ''; });
  if (c.profile && c.profile.photo && String(c.profile.photo).startsWith('data:')) c.profile.photo = '';
  delete c.live; delete c._uid; delete c._su; delete c._guest; // sync marks belong to this device
  return JSON.stringify(c);
}
export const isAdmin = () => !!(S.user && S.user.emailVerified !== false && ADMINS.includes(String(S.user.email || '').toLowerCase()));
const fs = () => window.firebase.firestore();
const userRef = () => fs().collection('users').doc(S.user.uid);
// Sync marks kept on the device: db._uid = the account this data belongs to, db._su = the version last seen in the cloud,
// db._guest = made before signing in. Nothing is written to the cloud until its copy was read once (S.synced), so a new phone can never blank an account.
let pushU = 0;
// ---- what the user sees about saving (P0-6). The live rules refuse a copy over 950,000 characters.
export const CLOUD_MAX = 950000, CLOUD_WARN = 0.8;
const SY = { dirty: false, err: '', at: 0, sent: 0, size: 0, tries: 0, t: null, last: '' };
// guest = no account · saved · saving · waiting (no internet yet) · error (the server refused or failed) · big (over the limit)
export function syncState() {
  const state = !S.user ? 'guest' : SY.err === 'big' ? 'big' : SY.err ? 'error' : !SY.dirty && S.synced ? 'saved' : navigator.onLine === false || !S.synced || (SY.sent && Date.now() - SY.sent > 12000) ? 'waiting' : 'saving';
  return { state, code: SY.err, at: SY.at, size: SY.size, near: SY.size > CLOUD_MAX * CLOUD_WARN };
}
const tellSync = () => { const s = syncState().state; if (s !== SY.last) { SY.last = s; try { dispatchEvent(new Event('hmfit-sync')); } catch (e) { } } };
function syncFail(code) {
  SY.err = code; SY.sent = 0; clearTimeout(SY.t); tellSync();
  if (code !== 'big') SY.t = setTimeout(() => { if (SY.err && !cloudT) pushCloud(); }, Math.min(300000, 15000 * 2 ** SY.tries++)); // 15 s, 30 s, 1 min ... 5 min
}
export function pushCloud() {
  clearTimeout(cloudT); cloudT = null;
  if (!S.fbOK || !S.user || !S.synced || window.__hmDeleting) return Promise.resolve(false); // never write back while the account is being deleted
  const u = db._u || Date.now(), uid = S.user.uid; const p = db.profile; const snap = cloudSnap(); SY.size = snap.length;
  if (snap.length > CLOUD_MAX) { syncFail('big'); return Promise.resolve(false); } // it stays safe on this phone
  pushU = Math.max(pushU, u); SY.sent = Date.now(); if (SY.err === 'big') SY.err = ''; setTimeout(tellSync, 12500); tellSync();
  return userRef().collection('data').doc('main').set({ db: snap, updatedAt: Date.now(), u }, { merge: true })
    .then(() => userRef().set({ dataU: u, email: S.user.email || '', name: String(p.dname || S.user.displayName || '').slice(0, 80), region: p.lang || 'eg', lang: p.lang || '', food: p.food || '',
      theme: p.theme || 'm1', height: p.height || '', weight: p.weight || '', goal: p.goal || '', lastSeen: Date.now(),
      firstSeen: db.first || (db.first = Date.now()), gender: p.gender || '', appV: VERSION_NAME + '/' + VERSION_CODE, country: country() }, { merge: true })) // 1.1.0: for the admin (new users, app versions, filters)
    .then(() => { if (S.user && S.user.uid === uid && db._uid === uid) { db._su = Math.max(db._su || 0, u); store(); if (!cloudT) SY.dirty = false; SY.err = ''; SY.at = Date.now(); SY.sent = 0; SY.tries = 0; clearTimeout(SY.t); tellSync(); } return true; })
    .catch(e => { if (S.user && S.user.uid === uid) syncFail(String(e && e.code || 'unknown').replace(/^firestore\//, '')); return false; });
}
export function flush() { if (cloudT) { clearTimeout(cloudT); cloudT = null; pushCloud(); } }
const some = o => !!o && Object.keys(o).length > 0;
export const hasData = d => !!d && !!((d.profile && (d.profile.onboarded || d.profile.weight)) || d.program || some(d.whist) || some(d.weights) || some(d.flog) || some(d.wlog) || (d.body || []).length || (d.meas || []).length);
// both copies changed: a wins, and days, sets, weigh-ins or photos that only b has are added, so nothing logged is lost
export function mergeDB(a, b) {
  const byKey = (x, y, k) => { const seen = new Set((x || []).map(z => z[k])); return (x || []).concat((y || []).filter(z => z && !seen.has(z[k]))); };
  const out = a; const days = new Set(Object.keys(a.flog || {}));
  out.mealDone = Object.assign({}, Object.fromEntries(Object.entries(b.mealDone || {}).filter(([k]) => !days.has(k))), a.mealDone);
  for (const k of ['flog', 'wlog', 'unit']) out[k] = Object.assign({}, b[k], a[k]);
  out.whist = Object.assign({}, a.whist); Object.entries(b.whist || {}).forEach(([nm, H]) => { out.whist[nm] = byKey(out.whist[nm], H, 'k').sort((x, y) => String(x.k).localeCompare(String(y.k))); });
  out.weights = Object.assign({}, a.weights); Object.entries(b.weights || {}).forEach(([nm, H]) => { const own = out.weights[nm] || [], have = new Set(own.map(x => x.s)); const all = own.concat(H.filter(x => x.s && !have.has(x.s))).sort((x, y) => String(y.s || '').localeCompare(String(x.s || '')));
    const keep = [...new Set(all.map(x => x.s || ''))].slice(0, 10); out.weights[nm] = own.length ? all.filter(x => keep.includes(x.s || '')) : H; });
  out.prs = Object.assign({}, a.prs); Object.entries(b.prs || {}).forEach(([nm, r]) => { if (!out.prs[nm] || parseFloat(r.w) > parseFloat(out.prs[nm].w)) out.prs[nm] = r; });
  out.wdays = [...new Set((a.wdays || []).concat(b.wdays || []))].sort().slice(-400);
  out.body = byKey(a.body, b.body, 'ts').sort((x, y) => (x.ts || 0) - (y.ts || 0)); addPhotos(out, b.body);
  out.meas = byKey(a.meas, b.meas, 'k').sort((x, y) => String(x.k).localeCompare(String(y.k))); out.myFoods = byKey(a.myFoods, b.myFoods, 'id');
  out.cardio = Object.assign({}, b.cardio); Object.entries(a.cardio || {}).forEach(([k, l]) => { out.cardio[k] = byKey(l, (b.cardio || {})[k], 't'); }); // 1.1.0
  if (a.myEx || b.myEx) { const gone = new Set((b.myEx || []).filter(x => x.del).map(x => x.id)); out.myEx = byKey(a.myEx, b.myEx, 'id').map(x => gone.has(x.id) ? Object.assign({}, x, { del: 1 }) : x); } if (a.fav || b.fav) out.fav = Object.assign({}, b.fav, a.fav);
  if (a.first || b.first) out.first = Math.min(a.first || Infinity, b.first || Infinity);
  out.program = a.program || b.program || null; for (const k of ['progGym', 'progHome']) if (a[k] || b[k]) out[k] = a[k] || b[k]; if (a.wgoal || b.wgoal) out.wgoal = Object.assign({}, b.wgoal, a.wgoal);
  return out;
}
function addPhotos(d, list) {
  (list || []).forEach(o => { if (!o || !String(o.photo || '').startsWith('data:')) return; const t = (d.body = d.body || []).find(x => x.ts === o.ts); if (t) t.photo = t.photo || o.photo; else d.body.push(o); });
  d.body && d.body.sort((x, y) => (x.ts || 0) - (y.ts || 0));
}
// progress photos stay on the phone only, so signing out keeps them here for the same account (and the whole data when the last save could not reach the cloud)
const keepKey = uid => 'hmfit_v5_' + uid;
function keepLocal(uid, all) {
  try {
    const photos = (db.body || []).filter(b => b && String(b.photo || '').startsWith('data:')).map(b => ({ ts: b.ts, date: b.date, weight: b.weight || '', photo: b.photo }));
    localStorage.removeItem(LS_KEY); if (photos.length || all) localStorage.setItem(keepKey(uid), JSON.stringify(all ? { db } : { photos })); else localStorage.removeItem(keepKey(uid));
  } catch (e) { }
}
function takeKept(uid) { try { const k = JSON.parse(localStorage.getItem(keepKey(uid)) || 'null'); return k && k.profile ? { photos: k.body } : k; } catch (e) { return null; } } // before 2.4.1 the whole data was kept
let syncing = false;
async function sync(s, uid) {
  if (syncing) return; syncing = true;
  try {
    const kept = takeKept(uid);
    if (db._uid && db._uid !== uid) { db = blankDB(); migrate(); } // another account's data never goes into this one
    if (kept && kept.db && !hasData(db)) { db = kept.db; db._uid = uid; migrate(); }
    const mine = db._uid === uid, su = db._su || 0, cu = s.dataU || 0; let lu = db._u || 0, push = false;
    if (mine && cu <= su) push = lu > su;
    else {
      const dd = cu ? await userRef().collection('data').doc('main').get() : null; if (!S.user || S.user.uid !== uid) return;
      const c = dd && dd.exists ? JSON.parse(dd.data().db || 'null') : null; const old = db; lu = db._u || 0; // read again: something may have been logged while waiting
      if (!hasData(c)) push = hasData(old);
      else {
        if (!hasData(old) || (mine && lu <= su)) { db = c; addPhotos(db, old.body); }
        else { db = lu > cu && !old._guest ? mergeDB(old, c) : mergeDB(c, old); db._u = Date.now(); push = true; }
        if (old.live) db.live = old.live; else delete db.live;
        migrate(); const p = db.profile, q = old.profile || {}; p.healthOk = p.healthOk || q.healthOk; p.langPicked = p.langPicked || q.langPicked;
      }
      db._su = Math.max(cu, su);
    }
    if (kept) addPhotos(db, kept.photos);
    db._uid = uid; delete db._guest; S.synced = true; if (store() && kept) localStorage.removeItem(keepKey(uid));
    SY.dirty = push; if (push) pushCloud(); else tellSync();
  } finally { syncing = false; }
}
const SUBKEY = 'hmfit_sub';
const subPart = s => ({ subUntil: s.subUntil || 0, plan: s.plan || '', blocked: !!s.blocked, gift: s.gift && s.gift.at ? { plan: s.gift.plan || '', days: Number(s.gift.days) || 0, at: Number(s.gift.at) || 0, msg: String(s.gift.msg || '').slice(0, 120) } : null });
let unsub = null, retryT = null;
function onUser(u) {
  if (unsub) { unsub(); unsub = null; } clearTimeout(retryT);
  S.user = u; S.sub = null; S.synced = false; pushU = 0; clearTimeout(SY.t); Object.assign(SY, { dirty: false, err: '', at: 0, sent: 0, size: 0, tries: 0, last: '' });
  if (!u) { if (!db._uid && hasData(db) && !db._guest) { db._guest = 1; store(); } S.ready = true; emit(); return; }
  try { const c = JSON.parse(localStorage.getItem(SUBKEY) || 'null'); if (c && c.uid === u.uid) S.sub = c; } catch (e) { } // the plan keeps working without internet until it ends
  let seen = false;
  const listen = () => { unsub = userRef().onSnapshot(async snap => {
    if (!snap.exists && snap.metadata && snap.metadata.fromCache) { S.ready = true; emit(); return; } // offline: this is not an answer from the server
    const s = snap.exists ? snap.data() : {}; const before = JSON.stringify(subPart(S.sub || {})); S.sub = s;
    try { localStorage.setItem(SUBKEY, JSON.stringify(Object.assign({ uid: u.uid }, subPart(s)))); } catch (e) { }
    let fresh = !seen; const other = (s.dataU || 0) > Math.max(db._su || 0, pushU) && !(snap.metadata && snap.metadata.hasPendingWrites);
    if (!S.synced || other) { fresh = true; try { await sync(s, u.uid); } catch (e) { if (S.user === u) { clearTimeout(retryT); retryT = setTimeout(() => { if (S.user === u) { if (unsub) unsub(); listen(); } }, 20000); } } }
    seen = true; S.ready = true;
    if (fresh || JSON.stringify(subPart(s)) !== before) emit(); // our own saves come back here too: redrawing then would close the keyboard
  }, () => { S.ready = true; emit(); }); };
  listen();
}
export function initFirebase() {
  try {
    if (!window.firebase) throw 0;
    if (!window.firebase.apps.length) window.firebase.initializeApp(FB_CONFIG);
    try {
      const FAC = native() && window.Capacitor.Plugins && window.Capacitor.Plugins.FirebaseAppCheck; // B27: Play Integrity in the phone app
      if (window.firebase.appCheck && FAC) {
        const on = FAC.initialize({ isTokenAutoRefreshEnabled: true }); on.catch(() => { });
        window.firebase.appCheck().activate(new window.firebase.appCheck.CustomProvider({ getToken: () => Promise.race([on.then(() => FAC.getToken({ forceRefresh: false })), new Promise((ok, no) => setTimeout(() => no(new Error('app check: no answer')), 8000))]).then(t => ({ token: t.token, expireTimeMillis: t.expireTimeMillis || Date.now() + 30 * 60e3 })) }), true);
      } else if (APPCHECK_KEY && window.firebase.appCheck && !native()) window.firebase.appCheck().activate(new window.firebase.appCheck.ReCaptchaEnterpriseProvider(APPCHECK_KEY), true);
    } catch (e) { }
    S.fbOK = true;
  } catch (e) { S.fbOK = false; S.ready = true; return; }
  const auth = window.firebase.auth();
  auth.onAuthStateChanged(onUser);
  try { auth.getRedirectResult().catch(() => { }); } catch (e) { }
  setTimeout(() => { if (!S.ready) { S.ready = true; emit(); } }, 6000);
  addEventListener('online', () => { if (SY.err && SY.err !== 'big') pushCloud(); else flush(); tellSync(); }); addEventListener('offline', tellSync); document.addEventListener('visibilitychange', () => { if (document.hidden && !(db.live && Date.now() - SY.at < CLOUD_GAP)) flush(); }); // the screen locks between sets: not a save each time
  addEventListener('pagehide', flush);
}
// ---- sign-in. Native apps need @capacitor-firebase/authentication (popups don't work in a WebView).
const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
function nativeAuth() { return native() && window.Capacitor.Plugins && window.Capacitor.Plugins.FirebaseAuthentication; }
export async function signInGoogle() {
  const fa = nativeAuth();
  if (fa) { const r = await fa.signInWithGoogle(); const cred = window.firebase.auth.GoogleAuthProvider.credential(r.credential && r.credential.idToken); return window.firebase.auth().signInWithCredential(cred); }
  const p = new window.firebase.auth.GoogleAuthProvider();
  return window.firebase.auth().signInWithPopup(p).catch(e => { if (/popup|blocked|closed/.test(String(e && e.code))) return window.firebase.auth().signInWithRedirect(p); throw e; });
}
export async function signInApple() {
  const fa = nativeAuth();
  if (fa) { const r = await fa.signInWithApple(); const p = new window.firebase.auth.OAuthProvider('apple.com'); return window.firebase.auth().signInWithCredential(p.credential({ idToken: r.credential.idToken, rawNonce: r.credential.nonce })); }
  const p = new window.firebase.auth.OAuthProvider('apple.com'); p.addScope('email'); p.addScope('name');
  return window.firebase.auth().signInWithPopup(p);
}
export async function signOut() {
  const uid = S.user && S.user.uid; clearTimeout(cloudT); cloudT = null;
  const ok = (db._uid === uid && (db._u || 0) <= (db._su || 0)) || await Promise.race([pushCloud(), new Promise(r => setTimeout(() => r(false), 6000))]);
  await window.firebase.auth().signOut();
  if (uid) keepLocal(uid, !ok && hasData(db)); try { localStorage.removeItem(LS_KEY); localStorage.removeItem(SUBKEY); } catch (e) { }
  const fa = nativeAuth(); if (fa) fa.signOut().catch(() => { });
  clearTimeout(cloudT); cloudT = null; db = blankDB(); migrate(); emit();
}
export function setDB(x) { db = x; migrate(); save(); }
