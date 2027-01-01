// Store subscriptions through RevenueCat (@revenuecat/purchases-capacitor). Works only inside the store apps.
// On the website the plans screen explains that subscribing happens in the app.
import { BILLING } from './config.js';
import { setStorePlan } from './ent.js';
import { S } from './store.js';
export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const RC = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Purchases) || null;
const platform = () => (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform()) || 'web';
let ready = false, subs = []; // subs = store products this person pays for now
export const billingReady = () => ready;
export async function billingInit() {
  const P = RC(); if (!isNative() || !P) return false;
  const key = platform() === 'ios' ? BILLING.rcIosKey : BILLING.rcAndroidKey; if (!key) return false;
  try {
    await P.configure({ apiKey: key, appUserID: S.user ? S.user.uid : undefined });
    ready = true; await refresh(); return true;
  } catch (e) { return false; }
}
export async function billingLogin(uid) { const P = RC(); if (ready && P && uid) { try { await P.logIn({ appUserID: uid }); await refresh(); } catch (e) { } } }
function fromInfo(info) {
  const a = (info && info.entitlements && info.entitlements.active) || {};
  const E = BILLING.entitlements; subs = (info && info.activeSubscriptions) || [];
  if (a[E.full] || (a[E.workout] && a[E.food])) return 'full'; const p = a[E.workout] ? 'workout' : a[E.food] ? 'food' : null; return p && a[E.ai] ? p + '_ai' : p;
}
async function refresh() { const P = RC(); try { const r = await P.getCustomerInfo(); setStorePlan(fromInfo(r.customerInfo)); } catch (e) { } }
// {full:{m,q,y}, workout:{...}, food:{...}}: the store's own price for this person's country, and the introductory price when the
// store gives them one ({text, cycles}). Nothing here is worked out by us, so what is shown is what the store charges.
export async function prices() {
  const P = RC(); if (!ready || !P) return null;
  try {
    const o = await P.getOfferings();
    const pkgs = (o.current && o.current.availablePackages) || []; const out = { full: {}, workout: {}, food: {}, workout_ai: {}, food_ai: {} };
    // the App Store lists the introductory price even for people who already used it: ask who can still get it. Google Play sends it only to those who can.
    const fresh = {}; if (platform() === 'ios') try { Object.assign(fresh, await P.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: pkgs.map(x => x.product.identifier) })); } catch (e) { }
    const may = id => platform() !== 'ios' || !!(fresh[id] && fresh[id].status === 2);
    for (const pl of Object.keys(out)) for (const [per, id] of Object.entries(BILLING.products[pl])) {
      const k = pkgs.find(x => x.product && (x.product.identifier === id || String(x.product.identifier).startsWith(id + ':')));
      if (!k) continue; const p = k.product, i = p.introPrice;
      out[pl][per] = { price: p.priceString, value: Number(p.price) || 0, perMonth: p.pricePerMonthString || '', intro: i && may(p.identifier) && Number(i.price) > 0 && Number(i.price) < Number(p.price) ? { text: i.priceString, cycles: Number(i.cycles) || 1 } : null, pkg: k };
    }
    return out;
  } catch (e) { return null; }
}
export async function buy(pkg) {
  const P = RC(); if (!P) throw new Error('billing');
  const id = x => String(x).split(':')[0], old = subs.map(id).find(x => x !== id(pkg.product.identifier));
  // Google Play: a different plan replaces the current one (never two subscriptions at once). The App Store does this by itself inside one group.
  const r = await P.purchasePackage(Object.assign({ aPackage: pkg }, old && platform() === 'android' ? { googleProductChangeInfo: { oldProductIdentifier: old } } : {})); const pl = fromInfo(r.customerInfo); setStorePlan(pl); return pl;
}
export async function restore() { const P = RC(); if (!P) return null; const r = await P.restorePurchases(); const pl = fromInfo(r.customerInfo); setStorePlan(pl); return pl; }
