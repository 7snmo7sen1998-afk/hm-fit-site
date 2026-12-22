// Store subscriptions through RevenueCat (@revenuecat/purchases-capacitor). Works only inside the store apps.
// On the website the plans screen explains that subscribing happens in the app.
import { BILLING } from './config.js';
import { setStorePlan } from './ent.js';
import { S } from './store.js';
export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const RC = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Purchases) || null;
const platform = () => (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform()) || 'web';
let ready = false, offerings = null;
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
  if (a[BILLING.entitlements.full]) return 'full'; if (a[BILLING.entitlements.workout]) return 'workout'; return null;
}
async function refresh() { const P = RC(); try { const r = await P.getCustomerInfo(); setStorePlan(fromInfo(r.customerInfo)); } catch (e) { } }
// returns {full:{m,q,y}, workout:{m,y}} with store price strings in the user's currency
export async function prices() {
  const P = RC(); if (!ready || !P) return null;
  try {
    const o = await P.getOfferings(); offerings = o;
    const pkgs = (o.current && o.current.availablePackages) || []; const out = { full: {}, workout: {} };
    for (const pl of ['full', 'workout']) for (const [per, id] of Object.entries(BILLING.products[pl])) {
      const k = pkgs.find(x => x.product && (x.product.identifier === id || String(x.product.identifier).startsWith(id + ':')));
      if (k) out[pl][per] = { price: k.product.priceString, pkg: k };
    }
    return out;
  } catch (e) { return null; }
}
export async function buy(pkg) {
  const P = RC(); if (!P) throw new Error('billing');
  const r = await P.purchasePackage({ aPackage: pkg }); const pl = fromInfo(r.customerInfo); setStorePlan(pl); return pl;
}
export async function restore() { const P = RC(); if (!P) return null; const r = await P.restorePurchases(); const pl = fromInfo(r.customerInfo); setStorePlan(pl); return pl; }
