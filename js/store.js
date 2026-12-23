// Local data + Firebase sync. Same storage as the old app (localStorage 'hmfit_v4',
// Firestore users/{uid} + users/{uid}/data/main {db: JSON string, u}), so old accounts keep their data.
import { FB_CONFIG, ADMINS, APPCHECK_KEY } from './config.js';
export const LS_KEY = 'hmfit_v4';
const uid36 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const dateKey = t => { const d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function blankProfile() {
  return { onboarded: false, days: 3, weight: '', height: '', age: '', gender: 'm', goal: 'lose', level: 'mid', notif: { on: false, time: '20:00', days: [0, 1, 2, 3, 4, 5, 6] }, rest: 90 };
}
export function blankDB() { return { v: 5, uid: uid36(), profile: blankProfile(), program: null, weights: {}, prs: {}, body: [], whist: {}, wdays: [], flog: {} }; }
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
  if (p.goal === 'lose' || p.goal === 'gain' || p.goal === 'keep' || p.goal === 'fit') { } else p.goal = 'lose';
  db.weights = db.weights || {}; db.prs = db.prs || {}; db.body = db.body || []; db.whist = db.whist || {}; db.wdays = db.wdays || []; db.flog = db.flog || {};
  db.v = 5;
}
export function load() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) db = JSON.parse(raw); } catch (e) { db = blankDB(); }
  if (!db || typeof db !== 'object') db = blankDB();
  migrate();
}
let cloudT = null;
export function save(opts = {}) {
  db._u = Date.now();
  try { localStorage.setItem(LS_KEY, JSON.stringify(db)); } catch (e) { return false; }
  if (!opts.local) { clearTimeout(cloudT); cloudT = setTimeout(pushCloud, 4000); }
  return true;
}
// device-only data (progress photos never leave the phone)
function cloudSnap() {
  const c = JSON.parse(JSON.stringify(db));
  (c.body || []).forEach(b => { if (b && b.photo && String(b.photo).startsWith('data:')) b.photo = ''; });
  if (c.profile && c.profile.photo && String(c.profile.photo).startsWith('data:')) c.profile.photo = '';
  delete c.live;
  return JSON.stringify(c);
}
export const isAdmin = () => !!(S.user && ADMINS.includes(String(S.user.email || '').toLowerCase()));
const fs = () => window.firebase.firestore();
const userRef = () => fs().collection('users').doc(S.user.uid);
export function pushCloud() {
  if (!S.fbOK || !S.user || window.__hmDeleting) return Promise.resolve(false); // never write back while the account is being deleted
  const u = db._u || Date.now(); const p = db.profile;
  return userRef().collection('data').doc('main').set({ db: cloudSnap(), updatedAt: Date.now(), u }, { merge: true })
    .then(() => userRef().set({ dataU: u, email: S.user.email || '', name: p.dname || S.user.displayName || '', region: p.lang || 'eg', lang: p.lang || '', food: p.food || '',
      theme: p.theme || 'night_lime', height: p.height || '', weight: p.weight || '', goal: p.goal || '', lastSeen: Date.now() }, { merge: true }))
    .then(() => true).catch(() => false);
}
export function flush() { if (cloudT) { clearTimeout(cloudT); cloudT = null; pushCloud(); } }
function onUser(u) {
  S.user = u; S.sub = null;
  if (!u) { S.ready = true; emit(); return; }
  userRef().onSnapshot(snap => {
    const s = snap.exists ? snap.data() : {};
    const first = S.sub === null; S.sub = s;
    if (first) {
      const lu = db._u || 0;
      if ((s.dataU || 0) > lu) {
        userRef().collection('data').doc('main').get().then(dd => {
          try {
            const c = dd.exists ? JSON.parse(dd.data().db || 'null') : null;
            if (c && (c._u || 0) > lu) {
              const photos = {}; (db.body || []).forEach(b => { if (b && b.photo) photos[b.ts] = b.photo; });
              (c.body || []).forEach(b => { if (b && !b.photo && photos[b.ts]) b.photo = photos[b.ts]; });
              const live = db.live; db = c; if (live) db.live = live; migrate();
              localStorage.setItem(LS_KEY, JSON.stringify(db));
            }
          } catch (e) { }
          S.ready = true; emit();
        }).catch(() => { S.ready = true; emit(); });
        return;
      }
      if (lu > (s.dataU || 0)) pushCloud();
      S.ready = true;
    }
    emit();
  }, () => { S.ready = true; emit(); });
}
export function initFirebase() {
  try {
    if (!window.firebase) throw 0;
    if (!window.firebase.apps.length) window.firebase.initializeApp(FB_CONFIG);
    try { if (APPCHECK_KEY && window.firebase.appCheck && !native()) window.firebase.appCheck().activate(new window.firebase.appCheck.ReCaptchaEnterpriseProvider(APPCHECK_KEY), true); } catch (e) { }
    S.fbOK = true;
  } catch (e) { S.fbOK = false; S.ready = true; return; }
  const auth = window.firebase.auth();
  auth.onAuthStateChanged(onUser);
  try { auth.getRedirectResult().catch(() => { }); } catch (e) { }
  if (auth.isSignInWithEmailLink && auth.isSignInWithEmailLink(location.href)) {
    let em = ''; try { em = localStorage.getItem('hmfit_mail') || ''; } catch (e) { }
    const go = m => auth.signInWithEmailLink(m, location.href).then(() => { history.replaceState(null, '', location.pathname + '#/today'); }).catch(() => { });
    if (em) go(em); else askMailSheet(go);
  }
  setTimeout(() => { if (!S.ready) { S.ready = true; emit(); } }, 6000);
  addEventListener('online', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); addEventListener('pagehide', flush);
}
// opened the sign-in link on another device: ask for the email in a bottom sheet (no browser prompt)
function askMailSheet(go) {
  Promise.all([import('./ui.js'), import('./i18n.js')]).then(([ui, i]) => {
    const L = i.L;
    ui.sheet(`<h2>${L('أكّد إيميلك', 'أكّد بريدك الإلكتروني', 'Confirm your email')}</h2>
<p class="p sm">${L('اكتب نفس الإيميل اللي بعتنالك عليه اللينك.', 'اكتب البريد الذي وصلك عليه الرابط.', 'Type the email the sign-in link was sent to.')}</p>
<label class="field">${L('الإيميل', 'البريد الإلكتروني', 'Email')}<input class="input ltr" type="email" id="lmEm" placeholder="name@mail.com" autocomplete="email"></label>
<button class="btn" id="lmGo">${L('كمّل', 'متابعة', 'Continue')}</button>`, el => {
      const inp = el.querySelector('#lmEm'); setTimeout(() => inp.focus(), 50);
      const ok = () => { const v = inp.value.trim(); if (!/.+@.+\..+/.test(v)) { inp.focus(); return; } ui.closeSheet(); go(v); };
      el.querySelector('#lmGo').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    });
  }).catch(() => { });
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
export function sendEmailLink(email) {
  try { localStorage.setItem('hmfit_mail', email); } catch (e) { }
  const url = native() ? 'https://hm-fit.com/' : location.origin + location.pathname;
  return window.firebase.auth().sendSignInLinkToEmail(email, { url, handleCodeInApp: true });
}
export function signOut() {
  flush();
  try { if (S.user) localStorage.setItem('hmfit_v5_' + S.user.uid, localStorage.getItem(LS_KEY) || ''); } catch (e) { }
  return window.firebase.auth().signOut().then(() => { db = blankDB(); db.profile.onboarded = false; localStorage.removeItem(LS_KEY); emit(); });
}
export function setDB(x) { db = x; migrate(); save(); }
