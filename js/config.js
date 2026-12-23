// HMFit v2 config. Everything you may need to change lives here.
export const VERSION = '2.3.0';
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
  entitlements: { full: 'full', workout: 'workout' },
  // product ids in Play Console / App Store Connect (prices come from the store, per country)
  products: {
    full: { m: 'full_monthly', q: 'full_quarterly', y: 'full_yearly' },
    workout: { m: 'workout_monthly', y: 'workout_yearly' }
  }
};

// Paid AI features run on a server you control. Leave '' and the screens show "coming soon".
export const AI = {
  photoEndpoint: '',   // POST image -> {name, kcal, p, c, f, unit}
  coachEndpoint: ''    // POST {messages, context} -> {reply}
};
export const PHOTO_PER_DAY = 3;
export const WA_SUPPORT = '';           // optional WhatsApp number for website support (never shown in store apps)
export const PRIVACY_URL = 'https://hm-fit.com/privacy.html';
export const TERMS_URL = 'https://hm-fit.com/terms.html';
export const DELETE_URL = 'https://hm-fit.com/delete-account.html'; // the "delete your account" page Google Play asks for
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.hmfit.app';
// Food search logging is free (no running cost). Photo and barcode need the full plan.
export const FREE_FOOD_LOG = true;
// Android app from hm-fit.com/download: on start it reads this file and offers a newer version.
// Set UPDATE_URL to '' in the build that goes to Google Play (Play updates the app itself and does not allow other update links).
export const UPDATE_URL = 'https://hm-fit.com/version.json';
