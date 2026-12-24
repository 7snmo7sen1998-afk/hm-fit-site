// HMFit Cloud Functions: email the admin on every new payment request and every new chat message from a subscriber.
// Sends through the "Trigger Email from Firestore" extension (it watches the `mail` collection and sends with your SMTP).
// Needs the Blaze plan (pay as you go). At HMFit's volume this stays inside the free monthly quota.
// Deploy: firebase deploy --only functions   (set ADMIN_EMAIL when the CLI asks, or in functions/.env)
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineString } = require('firebase-functions/params');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();
const ADMIN_EMAIL = defineString('ADMIN_EMAIL');           // the inbox that gets the alerts
const SITE = 'https://hm-fit.com/#admin';
const REGION = 'europe-west1';                              // close to Egypt and the Gulf

const clean = (x, n = 300) => String(x == null ? '' : x).replace(/[<>]/g, '').slice(0, n);

async function mail(subject, lines) {
  await admin.firestore().collection('mail').add({
    to: ADMIN_EMAIL.value(),
    message: { subject, text: lines.join('\n') + '\n\n' + SITE },
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}

// payreq/{uid}: written by payReqSend() in index.html
exports.payreqAlert = onDocumentCreated({ document: 'payreq/{id}', region: REGION }, async (ev) => {
  const d = ev.data && ev.data.data();
  if (!d) return;
  const method = { vf: 'Vodafone Cash', ip: 'InstaPay', manual: 'Manual' }[d.method] || clean(d.method, 20);
  await mail(`HMFit: new payment request (${method})`, [
    `Plan: ${clean(d.plan, 20)}  Price: ${clean(d.price, 20)}  Edition: ${clean(d.region, 5)}`,
    `Coupon: ${clean(d.coupon, 30) || '-'}  Ref: ${clean(d.ref, 60) || '-'}`,
    `Subscriber: ${clean(d.email, 120)}`,
    'Open Admin > Payments to approve or reject.',
  ]);
});

// chats/{uid}/messages/{msgId}: only messages from the subscriber (from == 'user') send an alert
exports.chatAlert = onDocumentCreated({ document: 'chats/{uid}/messages/{msgId}', region: REGION }, async (ev) => {
  const m = ev.data && ev.data.data();
  if (!m || m.from !== 'user') return;
  const chat = await admin.firestore().collection('chats').doc(ev.params.uid).get();
  const c = chat.exists ? chat.data() : {};
  await mail(`HMFit chat: ${clean(c.name || c.email, 60)}`, [
    clean(m.text, 500),
    '',
    'Reply in Admin > Chats.',
  ]);
});

// Gift code: giftCodes/{CODE} = { days: 30|90|365, plan: 'full'|'workout', usedBy: null, createdAt }
// The app calls redeemGift({code}); the server adds the days to users/{uid}.subUntil (clients can't write subUntil).
exports.redeemGift = onCall({ region: REGION }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'sign in first');
  const code = clean(req.data && req.data.code, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!code) throw new HttpsError('invalid-argument', 'no code');
  const fs = admin.firestore();
  const gRef = fs.collection('giftCodes').doc(code);
  const uRef = fs.collection('users').doc(req.auth.uid);
  return fs.runTransaction(async (t) => {
    const g = await t.get(gRef);
    if (!g.exists) throw new HttpsError('not-found', 'code not found');
    const gd = g.data();
    const max = Math.max(1, Number(gd.maxUses) || 1), used = Number(gd.used) || (gd.usedBy ? 1 : 0);
    if (used >= max) throw new HttpsError('already-exists', 'code already used');
    const usedList = gd.usedList || (gd.usedBy ? [gd.usedBy] : []);
    if (usedList.includes(req.auth.uid)) throw new HttpsError('already-exists', 'you already used this code');
    const u = await t.get(uRef);
    const now = Date.now();
    const base = Math.max(now, (u.exists && u.data().subUntil) || 0);
    const subUntil = base + (Number(gd.days) || 30) * 86400000;
    t.set(uRef, { subUntil, plan: gd.plan || 'full', actNote: 'gift ' + code }, { merge: true });
    t.update(gRef, { used: used + 1, usedList: admin.firestore.FieldValue.arrayUnion(req.auth.uid), usedBy: req.auth.uid, usedAt: now });
    return { subUntil };
  });
});

// ===== HMFit v2: store subscriptions (RevenueCat webhook) =====
// RevenueCat > Project > Integrations > Webhooks: URL = this function's URL, Authorization header = the secret below.
// Set the secret once:  firebase functions:secrets:set RC_WEBHOOK_AUTH
// Maps entitlement 'full' / 'workout' + expiration to users/{uid}.subUntil and .plan (clients can't write these).
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const RC_WEBHOOK_AUTH = defineSecret('RC_WEBHOOK_AUTH');
exports.rcWebhook = onRequest({ region: REGION, secrets: [RC_WEBHOOK_AUTH] }, async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('POST only');
  if ((req.get('Authorization') || '') !== RC_WEBHOOK_AUTH.value()) return res.status(401).send('no');
  const e = (req.body && req.body.event) || {};
  const uid = clean(e.app_user_id, 128);
  if (!uid || uid.startsWith('$RCAnonymousID')) return res.status(200).send('skip anonymous');
  const ents = e.entitlement_ids || (e.entitlement_id ? [e.entitlement_id] : []);
  const plan = ents.includes('full') ? 'full' : (ents.includes('workout') ? 'workout' : null);
  const exp = Number(e.expiration_at_ms) || 0;
  const ref = admin.firestore().collection('users').doc(uid);
  const T = String(e.type || '');
  const up = { storeEvent: T, storeEventAt: Date.now(), storeStore: clean(e.store, 20) };
  if (['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT'].includes(T) && plan && exp) {
    up.subUntil = exp; up.plan = plan; up.blocked = false;
  } else if (T === 'EXPIRATION') {
    up.subUntil = Math.min(Date.now(), exp || Date.now());
  } // CANCELLATION keeps access until expiration; BILLING_ISSUE keeps the grace period RevenueCat sends
  await ref.set(up, { merge: true });
  res.status(200).send('ok');
});

// ===== HMFit 1.1.0: messages to everyone who has the app (Admin > الإشعارات) =====
// broadcasts/{id} is written by the admin page. broadcastSend sends a "now" message right away, broadcastTimer checks every
// 5 minutes for scheduled ones. Devices are pushTokens/{id} (written by js/push.js). Firebase Cloud Messaging itself is free.
// The in-app inbox reads one small doc, config/inbox (last 30 sent messages), so the app spends one read on it per start.
const { onDocumentDeleted } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const BIG = { region: REGION, timeoutSeconds: 540, memory: '512MiB' };

function bMatch(b, me) { // same rules as js/push.js (app) and nfMatch (admin)
  const a = b.aud || {};
  if (a.uid) return !!me.uid && me.uid === a.uid;
  const m = b.msg && b.msg[me.lang]; if (!m || !(m.t || m.b)) return false;
  if (a.gender && a.gender !== me.gender) return false;
  const w = a.who || 'all';
  if (w === 'paid' && me.plan === 'free') return false;
  if (w === 'free' && me.plan !== 'free') return false;
  if ((w === 'full' || w === 'workout') && me.plan !== w) return false;
  return true;
}
function bText(b, me) { const m = (b.msg && b.msg[me.lang]) || {}; const f = me.gender === 'f'; return { title: clean((f && m.tf) || m.t, 80), body: clean((f && m.bf) || m.b, 300) }; }

async function buildInbox() {
  const fs = admin.firestore();
  const q = await fs.collection('broadcasts').where('status', '==', 'sent').get();
  const items = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(b => !(b.aud && b.aud.uid))
    .sort((x, y) => (y.sentAt || 0) - (x.sentAt || 0)).slice(0, 30)
    .map(b => ({ id: b.id, msg: b.msg || {}, aud: { who: (b.aud && b.aud.who) || 'all', gender: (b.aud && b.aud.gender) || '' }, route: b.route || '', sentAt: b.sentAt || 0 }));
  await fs.collection('config').doc('inbox').set({ items, at: Date.now() });
}

async function sendBroadcast(id) {
  const fs = admin.firestore(), ref = fs.collection('broadcasts').doc(id);
  const b = await fs.runTransaction(async (t) => { // claim it once (the trigger and the timer may both see it)
    const d = await t.get(ref); if (!d.exists) return null; const x = d.data();
    if (x.status !== 'queued' || (x.sendAt || 0) > Date.now() + 30000) return null;
    t.update(ref, { status: 'sending', startedAt: Date.now() }); return x;
  });
  if (!b) return;
  try {
    const test = !!(b.aud && b.aud.uid), tokens = [];
    let q = fs.collection('pushTokens'); if (test) q = q.where('uid', '==', b.aud.uid);
    let last = null;
    for (;;) { // page through every device
      let p = q.orderBy(admin.firestore.FieldPath.documentId()).limit(1000); if (last) p = p.startAfter(last);
      const s = await p.get(); s.docs.forEach(d => tokens.push(Object.assign({ _id: d.id }, d.data())));
      if (s.size < 1000) break; last = s.docs[s.docs.length - 1];
    }
    const uids = [...new Set(tokens.map(t => t.uid).filter(Boolean))], users = {};
    for (let i = 0; i < uids.length; i += 100) { // the plan comes from the server copy, never from the device
      const docs = await fs.getAll(...uids.slice(i, i + 100).map(u => fs.collection('users').doc(u)), { fieldMask: ['subUntil', 'plan', 'blocked'] });
      docs.forEach(d => { if (d.exists) users[d.id] = d.data(); });
    }
    const nowMs = Date.now(), seen = new Set(), msgs = [], ids = [];
    tokens.forEach(t => {
      if (!t.token || seen.has(t.token)) return; seen.add(t.token);
      const u = t.uid && users[t.uid], paid = !!(u && (u.subUntil || 0) > nowMs && !u.blocked);
      const me = { uid: t.uid || '', lang: ['eg', 'ar', 'en'].includes(t.lang) ? t.lang : 'en', gender: t.gender === 'f' ? 'f' : t.gender === 'm' ? 'm' : '', plan: paid ? (u.plan === 'workout' ? 'workout' : 'full') : 'free' };
      if (!bMatch(b, me)) return;
      const { title, body } = bText(b, me), data = { route: String(b.route || 'inbox'), bid: id };
      msgs.push(t.plat === 'web'
        ? { token: t.token, data: Object.assign({ title, body }, data), webpush: { headers: { Urgency: 'high', TTL: '259200' } } }
        : { token: t.token, notification: { title, body }, data,
          android: { priority: 'high', ttl: 259200000, notification: { channelId: 'news', icon: 'ic_stat_hmfit', color: '#C8F542', sound: 'default', tag: id } },
          apns: { payload: { aps: { sound: 'default' } } } });
      ids.push(t._id);
    });
    let sent = 0, failed = 0; const bad = [];
    for (let i = 0; i < msgs.length; i += 500) {
      const r = await admin.messaging().sendEach(msgs.slice(i, i + 500));
      r.responses.forEach((x, k) => { if (x.success) sent++; else { failed++; const c = x.error && x.error.code; if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') bad.push(ids[i + k]); } });
    }
    for (let i = 0; i < bad.length; i += 400) { const w = fs.batch(); bad.slice(i, i + 400).forEach(x => w.delete(fs.collection('pushTokens').doc(x))); await w.commit(); } // phones that removed the app
    await ref.update({ status: 'sent', sent, failed, total: msgs.length, removed: bad.length, sentAt: Date.now() });
    if (!test) await buildInbox();
  } catch (e) {
    await ref.update({ status: 'failed', error: clean(e && e.message, 200) });
  }
}

exports.broadcastSend = onDocumentCreated(Object.assign({ document: 'broadcasts/{id}' }, BIG), async (ev) => {
  const b = ev.data && ev.data.data();
  if (b && b.status === 'queued' && (b.sendAt || 0) <= Date.now() + 30000) await sendBroadcast(ev.params.id);
});
exports.broadcastTimer = onSchedule(Object.assign({ schedule: 'every 5 minutes', timeZone: 'Africa/Cairo' }, BIG), async () => {
  const fs = admin.firestore();
  const q = await fs.collection('broadcasts').where('status', 'in', ['queued', 'sending']).get();
  for (const d of q.docs) {
    const b = d.data();
    if (b.status === 'queued' && (b.sendAt || 0) <= Date.now() + 30000) await sendBroadcast(d.id);
    else if (b.status === 'sending' && (b.startedAt || 0) < Date.now() - 20 * 60000) await d.ref.update({ status: 'failed', error: 'stopped while sending' });
  }
});
exports.broadcastGone = onDocumentDeleted({ document: 'broadcasts/{id}', region: REGION }, async (ev) => {
  const b = ev.data && ev.data.data();
  if (b && b.status === 'sent' && !(b.aud && b.aud.uid)) await buildInbox(); // a deleted message leaves the in-app inbox too
});
