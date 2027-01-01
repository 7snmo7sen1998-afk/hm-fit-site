// HMFit 1.1.0: messages from HMFit (the admin's "الإشعارات" screen).
// Phone app: Firebase Cloud Messaging through @capacitor-firebase/messaging. Website: web push (Chrome/Edge/Android,
// iPhone only after "Add to Home Screen"). Each device saves one doc pushTokens/{sha256(token)}; a Cloud Function sends.
// Every message also lands in the in-app inbox (Firestore config/inbox, one small doc the function keeps up to date).
import { db, save, S } from './store.js';
import { L, lang } from './i18n.js';
import { plan } from './ent.js';
import { VAPID_KEY, VERSION_CODE } from './config.js';
import { go, V } from './core.js';

const FM = () => (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.Plugins && window.Capacitor.Plugins.FirebaseMessaging) || null;
const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const KEY = 'hmfit_push', IKEY = 'hmfit_inbox';
const fs = () => (window.firebase && window.firebase.apps && window.firebase.apps.length ? window.firebase.firestore() : null);
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
export const newsOn = () => !(db.profile && db.profile.news === false);
let onNews = null, inbox = ls(IKEY) || [], started = false;

// ---------- who gets a message (same rules as the Cloud Function) ----------
export function matches(b, me) {
  const a = b.aud || {};
  if (a.uid) return !!me.uid && me.uid === a.uid;      // "send a test to me"
  const m = b.msg && b.msg[me.lang]; if (!m || !(m.t || m.b)) return false;
  if (a.gender && a.gender !== me.gender) return false;
  const w = a.who || 'all';
  if (w === 'paid' && me.plan === 'free') return false;
  if (w === 'free' && me.plan !== 'free') return false;
  if (['full', 'workout', 'food'].includes(w) && me.plan !== w) return false;
  return true;
}
export function textFor(b, me) { const m = (b.msg && b.msg[me.lang]) || {}; const f = me.gender === 'f'; return { t: (f && m.tf) || m.t || '', b: (f && m.bf) || m.b || '' }; }
const me = () => ({ uid: (S.user && S.user.uid) || '', lang: ['eg', 'ar', 'en'].includes(lang()) ? lang() : 'en', gender: db.profile.gender === 'f' ? 'f' : db.profile.gender === 'm' ? 'm' : '', plan: plan() });

// ---------- inbox ----------
export const inboxItems = () => inbox.filter(b => matches(b, me())).sort((x, y) => (y.sentAt || 0) - (x.sentAt || 0)).map(b => Object.assign({}, b, textFor(b, me())));
export const unread = () => inboxItems().filter(b => (b.sentAt || 0) > (db.inboxSeen || 0)).length;
export function markRead() { const top = inboxItems()[0]; if (top && (top.sentAt || 0) > (db.inboxSeen || 0)) { db.inboxSeen = top.sentAt; save({ local: true }); } }
export async function refreshInbox() {
  const f = fs(); if (!f) return;
  try { const d = await f.collection('config').doc('inbox').get(); const items = (d.exists && Array.isArray(d.data().items)) ? d.data().items : []; inbox = items.slice(0, 30); ls(IKEY, inbox); if (onNews) onNews(); } catch (e) { }
}

// ---------- device token ----------
async function sha(s) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 40); } catch (e) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return 'h' + (h >>> 0).toString(16) + s.length; } }
async function saveToken(token, plat) {
  const f = fs(); if (!f || !token) return;
  const m = me(), id = await sha(token);
  const doc = { token, plat, uid: m.uid, lang: m.lang, gender: m.gender, region: String(db.profile.food || ''), plan: m.plan, v: VERSION_CODE, at: Date.now() };
  const sig = [id, doc.uid, doc.lang, doc.gender, doc.region, doc.plan].join('|'), old = ls(KEY);
  if (old && old.sig === sig && Date.now() - old.at < 7 * 86400000) return; // nothing changed this week
  try { await f.collection('pushTokens').doc(id).set(doc); ls(KEY, { id, sig, at: Date.now(), plat }); } catch (e) { }
}
async function dropToken() {
  const old = ls(KEY), f = fs(); if (!old || !f) return;
  try { await f.collection('pushTokens').doc(old.id).delete(); } catch (e) { }
  ls(KEY, null);
  try { if (FM()) await FM().deleteToken(); } catch (e) { }
}

// phone: ask once, after the first run (Android 13+ shows its own question); website: only from a button (a tap is needed)
export async function pushPermission() {
  if (FM()) { try { return (await FM().checkPermissions()).receive; } catch (e) { return 'denied'; } }
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return iosNeedsHome() ? 'home' : 'unsupported';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
}
export const iosNeedsHome = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) && !navigator.standalone;
export async function enablePush() { // from a tap
  if (!newsOn()) { db.profile.news = true; save(); }
  if (FM()) {
    try { let p = await FM().checkPermissions(); if (p.receive !== 'granted') p = await FM().requestPermissions(); if (p.receive !== 'granted') return false; await nativeToken(); return true; } catch (e) { return false; }
  }
  return webToken(true);
}
async function nativeToken() {
  const f = FM(); if (!f) return;
  try { const { token } = await f.getToken(); await saveToken(token, window.Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'); } catch (e) { }
}
let fmLoad = null;
function loadMessaging() { // web SDK only when needed (it is not part of the cached app files)
  if (window.firebase && window.firebase.messaging) return Promise.resolve(true);
  if (!fmLoad) fmLoad = new Promise(ok => { const s = document.createElement('script'); s.src = './vendor/firebase-messaging-compat.js'; s.onload = () => ok(!!(window.firebase && window.firebase.messaging)); s.onerror = () => ok(false); document.head.appendChild(s); });
  return fmLoad;
}
async function webToken(ask) {
  if (!VAPID_KEY || !fs() || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return false;
  try {
    if (Notification.permission === 'default' && ask) await Notification.requestPermission();
    if (Notification.permission !== 'granted') return false;
    if (!await loadMessaging()) return false;
    const reg = await navigator.serviceWorker.ready;
    const token = await window.firebase.messaging().getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    await saveToken(token, 'web'); return !!token;
  } catch (e) { return false; }
}

// called once after start; again whenever the account, language, gender or plan may have changed (cheap: writes only on a change)
export async function pushSync() {
  if (!newsOn()) { if (ls(KEY)) dropToken(); return; }
  if (FM()) {
    const p = await pushPermission();
    if (p === 'granted') return nativeToken();
    if (p === 'prompt' && db.profile.onboarded && !db.pushAsked) { db.pushAsked = 1; save({ local: true }); setTimeout(async () => { try { const r = await FM().requestPermissions(); if (r.receive === 'granted') nativeToken(); } catch (e) { } }, 2500); }
    return;
  }
  if (!native() && 'Notification' in window && Notification.permission === 'granted') webToken(false);
}
export async function setNews(on) { db.profile.news = !!on; save(); if (on) return enablePush(); await dropToken(); return true; }

export function initPush(rerender, ping, toast) {
  if (started) return; started = true; onNews = rerender;
  refreshInbox();
  const f = FM();
  if (f) {
    try {
      f.createChannel && f.createChannel({ id: 'news', name: L('رسايل HMFit', 'رسائل HMFit', 'HMFit messages'), description: L('عروض ومميزات جديدة ونصايح', 'عروض وميزات جديدة ونصائح', 'Offers, new features and tips'), importance: 4, visibility: 1, vibration: true, lights: true, lightColor: '#C8F542' }).catch(() => { });
      f.addListener('tokenReceived', e => { if (newsOn()) saveToken(e.token, window.Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'); });
      // the app is open: show it inside the app instead of the system bar
      f.addListener('notificationReceived', e => { const n = (e && e.notification) || {}; if (n.data && n.data.route === 'coach') return; /* the chat listener shows it */ refreshInbox(); try { ping(); } catch (x) { } toast(`${n.title ? n.title + ': ' : ''}${n.body || ''}`.slice(0, 160), 4500); });
      f.addListener('notificationActionPerformed', e => { const d = (e && e.notification && e.notification.data) || {}; refreshInbox().then(() => openFrom(d.route)); });
    } catch (e) { }
  }
  if (!native() && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.hmPush) { refreshInbox(); if (e.data.route) openFrom(e.data.route); } });
  const q = (location.hash.match(/[?&]push=([a-z/]+)/) || [])[1]; if (q) setTimeout(() => openFrom(q), 600);
}
const ROUTES = ['today', 'train', 'food', 'body', 'more', 'plans', 'inbox', 'coach'];
function openFrom(r) { V.inboxFrom = 1; go(ROUTES.includes(r) ? r : 'inbox'); }
