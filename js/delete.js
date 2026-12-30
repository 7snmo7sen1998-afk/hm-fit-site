// Delete my account (Google Play rule): removes the sign-in account and the data saved with it.
// 1) users/{uid}/data/main deleted, users/{uid} emptied and marked deleted, delreq/{uid} left for the admin to clear the rest (coach chat, suggestions)
// 2) the Firebase sign-in account itself is deleted. Firebase asks for a fresh sign-in first if the last one is old.
// 3) everything on the phone is cleared. A store subscription is not cancelled by this (the store owns it), the screen says so.
import { S, db, signInGoogle, signInApple, signOut } from './store.js';
import { L } from './i18n.js';
import { isNative } from './billing.js';
import { hasPassword, passAgain } from './mail.js';
const PROFILE_BLANK = { name: '', email: '', height: '', weight: '', goal: '', photo: '', region: '', lang: '', food: '', theme: '' };
async function wipeCloud(uid, email) {
  const fs = window.firebase.firestore(); const ref = fs.collection('users').doc(uid);
  await ref.collection('data').doc('main').delete();
  try { const ph = await ref.collection('photos').get(); await Promise.all(ph.docs.map(d => d.ref.delete())); } catch (e) { } // progress photos saved online by the first version of the app
  await ref.set({ gender: '', country: '', firstSeen: 0, appV: '', lastSeen: 0 }, { merge: true }).catch(() => { }); // its own write: the rule for the last one accepts only the fields it lists
  const last = x => ref.set(Object.assign({}, PROFILE_BLANK, { deleted: true, deletedAt: Date.now() }, x), { merge: true });
  await last({ gift: null }).catch(() => last()).catch(() => { }); // rules from before 2027 do not let the user clear the gift, so the rest is still cleared then
  await fs.collection('delreq').doc(uid).set({ uid, email: email || '', ts: Date.now() }).catch(() => { });
}
function wipePhone() {
  try { Object.keys(localStorage).filter(k => k.startsWith('hmfit')).forEach(k => localStorage.removeItem(k)); } catch (e) { }
  try { indexedDB.deleteDatabase('hmfit-body'); } catch (e) { } // the body check photos
  try { const FA = isNative() && window.Capacitor.Plugins.FirebaseAuthentication; if (FA) FA.signOut().catch(() => { }); } catch (e) { }
}
// returns 'done' | 'cancel' | 'other' (a different account was picked, nothing deleted) | 'password' (ask for the account's password and call again with it) | 'badpass' | 'relogin' (the user has to sign out and in again, then press delete again) | 'error'
export async function deleteAccount(pass = '') {
  let u = window.firebase.auth().currentUser; if (!u) return 'error'; const uid0 = u.uid;
  // Firebase deletes a sign-in account only right after a sign-in, so sign in again first when the last one is old
  try {
    const t = await u.getIdTokenResult(); const at = Date.parse(t.authTime || 0) || 0;
    if (Date.now() - at > 4 * 60e3) {
      const ids = (u.providerData || []).map(p => p && p.providerId), prov = ids.find(p => p === 'google.com' || p === 'apple.com') || ids[0];
      if (hasPassword(u) && prov === 'password') {
        if (!pass) return 'password';
        try { await passAgain(pass); } catch (e) { return /wrong-password|invalid-credential|invalid-login/.test(String(e && e.code)) ? 'badpass' : 'error'; }
      } else if (prov === 'google.com') await signInGoogle(); else if (prov === 'apple.com') await signInApple(); else return 'relogin';
      u = window.firebase.auth().currentUser; if (!u) return 'error';
      if (u.uid !== uid0) return 'other'; // another account was picked in the sign-in window: never delete that one
    }
  } catch (e) { return /cancel|closed/i.test(String(e && (e.code || e.message))) ? 'cancel' : 'relogin'; }
  const uid = u.uid, email = u.email; window.__hmDeleting = true;
  try { await wipeCloud(uid, email); } catch (e) { if (e && e.code !== 'not-found') { window.__hmDeleting = false; return 'error'; } }
  try { await u.delete(); } catch (e) { await window.firebase.auth().signOut().catch(() => { }); /* data is gone already; the admin clears the sign-in from delreq */ }
  wipePhone();
  return 'done';
}
export const deleteNote = () => L('هنمسح حسابك وكل بياناتك: الأوزان والروتين والأكل والقياسات والرسايل. ده مش بيترجع. لو مشترك من جوجل بلاي أو آب ستور، الغي التجديد من المتجر الأول عشان الحذف مش بيلغيه.',
  'سنحذف حسابك وكل بياناتك: الأوزان والروتين والطعام والقياسات والرسائل. لا يمكن التراجع. إن كنت مشتركًا عبر جوجل بلاي أو آب ستور، ألغِ التجديد من المتجر أولًا لأن الحذف لا يلغيه.',
  'We delete your account and all your data: lifts, routine, food log, measurements and messages. This cannot be undone. If you subscribe through Google Play or the App Store, cancel the renewal in the store first, because deleting does not cancel it.');
export { signOut, db, S };
