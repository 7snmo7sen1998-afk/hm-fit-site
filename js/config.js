// HMFit v2 config. Everything you may need to change lives here.
// 1.1.0: the name people see starts again at 1.1.0. VERSION keeps rising (2.5.0) so older installed apps still
// see the update, and VERSION_CODE is the Play Store version code (version.json "code").
export const VERSION = '2.7.0';
export const VERSION_NAME = '1.3.0';
export const VERSION_CODE = 20700;
// Web push (website only): Firebase console > Project settings > Cloud Messaging > Web Push certificates > key pair.
// Empty = the website shows the inbox but doesn't offer notifications. The phone app doesn't need it.
export const VAPID_KEY = '';
export const FB_CONFIG = {
  apiKey: 'AIzaSyA4ZzZSxvOro9cZpj8dH2Cp2MODyFV3Cj8',
  authDomain: (/^(www\.)?hm-fit\.com$/.test(location.hostname) ? location.hostname : 'hm-fit-15515.firebaseapp.com'),
  projectId: 'hm-fit-15515',
  storageBucket: 'hm-fit-15515.firebasestorage.app',
  messagingSenderId: '486420299391',
  appId: '1:486420299391:web:082fb31fec3890f198494a'
};
// Same App Check key as the old site (reCAPTCHA Enterprise). Web only; store apps need Play Integrity / App Attest set up in Firebase.
export const APPCHECK_KEY = '6LdJnDYuAAAAALNkXxkz8J7eF8gFqQLx-QZ2m1XG';
// Turn on only when it works on the server: Apple = enabled in Firebase > Authentication; gift codes = Cloud Functions deployed (redeemGift).
export const APPLE_SIGNIN = false;
export const GIFT_CODES = false;
export const ADMINS = ['hmohsen282@gmail.com', '7snmo7sen1998@gmail.com'];

// Exercise media. MEDIA_BASE + manifest.json from the media step (D:\hmfit-media-ready).
// manifest.json from the media step: [{id, kind:'video'|'image', file, poster, width, height, duration_s, bytes}] (an object keyed by id also works)
// Leave MEDIA_BASE '' to use the copy bundled in the app at ./media/ (works offline, bigger app).
// Media live in the repo's media/ folder, served free by GitHub Pages at hm-fit.com/media/ and bundled in the store app.
// The store app reads the online manifest too: an exercise whose online version (v) is newer plays from the web,
// so replacing a video needs only a push to the site, no app update. Offline, the bundled copy plays.
export const MEDIA_BASE = 'https://hm-fit.com/media/';
export const MEDIA_LOCAL = './media/';
// 2.2.0: the phone app carries only the pictures (posters); videos stream from MEDIA_BASE or play from the phone after "Download all videos".

// Store billing (RevenueCat). Public SDK keys only. Leave '' until the store products exist.
export const BILLING = {
  rcAndroidKey: '',
  rcIosKey: '',
  // the "ai" entitlement goes on every *_ai product (next to workout or food); the full plan always has the AI
  entitlements: { full: 'full', workout: 'workout', food: 'food', ai: 'ai' },
  // product ids in Play Console / App Store Connect (prices come from the store, per country).
  // workout_* and food_* (no AI) are sold in Egypt only; workout_ai_* and food_ai_* are sold in every country
  products: {
    full: { m: 'full_monthly', q: 'full_quarterly', y: 'full_yearly' },
    workout: { m: 'workout_monthly', q: 'workout_quarterly', y: 'workout_yearly' },
    food: { m: 'food_monthly', q: 'food_quarterly', y: 'food_yearly' },
    workout_ai: { m: 'workout_ai_monthly', q: 'workout_ai_quarterly', y: 'workout_ai_yearly' },
    food_ai: { m: 'food_ai_monthly', q: 'food_ai_quarterly', y: 'food_ai_yearly' }
  }
};

// Plan list prices: shown on the website, and in the app until the store price loads. The store always charges the price
// set per country in Play Console / App Store Connect (docs/OWNER_STEPS.md has the table to enter there).
// Each key is a price group (a currency, or the two USD groups): ARAB = the other Arab countries, USD = everywhere else.
// Admin > Settings > Prices overrides them. PRICE_V stamps admin saves: a save made before this version is ignored.
const one = (m, q, y) => ({ workout: { m, q, y }, food: { m, q, y } }), group = (single, full) => ({ full: { m: full[0], q: full[1], y: full[2] }, ...one(...single) });
const GULF = [[19.99, 49.99, 149.99], [29.99, 74.99, 199.99]];
export const PRICE_DEFAULT = {
  // Egypt: training or food alone is without the AI; *_ai is the same plan with the smart coach. Everywhere else workout/food include it.
  EGP: { ...group([149, 379, 1099], [299, 749, 2199]), workout_ai: { m: 199, q: 499, y: 1499 }, food_ai: { m: 199, q: 499, y: 1499 } }, SAR: group(...GULF), AED: group(...GULF), QAR: group(...GULF),
  ARAB: group([4.99, 12.99, 39.99], [7.99, 19.99, 52.99]), USD: group([6.99, 16.99, 49.99], [11.99, 29.99, 79.99])
};
// Egypt launch offer. The store applies it by itself (an introductory price); the website shows it only while Admin > Settings turns it on.
// Monthly: the offer price for the first 3 months. 3 months / year: the first payment only. Then the normal price.
export const OFFER_DEFAULT = {}; // no launch offer now (cancelled 2026-12-31)
export const PRICE_V = 4;

// Paid AI features run on a server you control. Leave '' and the screens show "coming soon".
export const AI = {
  // all three are the address of the same function (exports.ai in firebase/functions/index.js); empty = that feature is off
  photoEndpoint: '',
  coachEndpoint: '',   // while empty, the coach chat goes to the team as before
  bodyEndpoint: ''
};
export const PHOTO_PER_DAY = 5, FOOD_CHARS = 200, COACH_PER_DAY = 3, COACH_CHARS = 300, BODY_PER_MONTH = 2; // the server has the same limits and decides (firebase/functions/ai.js)
export const WA_SUPPORT = '';           // optional WhatsApp number for website support (never shown in store apps)
export const PRIVACY_URL = 'https://hm-fit.com/privacy.html';
export const TERMS_URL = 'https://hm-fit.com/terms.html';
export const DELETE_URL = 'https://hm-fit.com/delete-account.html'; // the "delete your account" page Google Play asks for
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.hmfit.app';
// 2.4.0: everything about food (logging, the daily calorie and protein number, the meal plan) is in the full plan only.
// Free users see one sample meal day. Keep this false.
export const FREE_FOOD_LOG = false;
// Android app from hm-fit.com/download: on start it reads this file and offers a newer version.
// Set UPDATE_URL to '' in the build that goes to Google Play (Play updates the app itself and does not allow other update links).
export const UPDATE_URL = 'https://hm-fit.com/version.json';
