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
