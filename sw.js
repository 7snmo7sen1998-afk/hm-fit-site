// HMFit v2 service worker (website only; the store apps load files from the app bundle).
const CACHE = 'hmfit-1.1.0-4';
const CORE = ['./', './index.html', './css/app.css', './css/stickers.css', './manifest.webmanifest', './img/logo.svg', './js/intro.js', './img/intro-mascot.webp', './img/hmfit-mark.svg', './img/intro-tagline.svg', './img/coach-avatar.webp',
  './js/boot.js', './js/app.js', './js/core.js', './js/config.js', './js/store.js', './js/i18n.js', './js/ent.js', './js/billing.js', './js/data.js', './js/media.js', './js/calc.js', './js/ui.js',
  './js/screens/onboarding.js', './img/bust.webp', './js/screens/today.js', './js/screens/train.js', './js/screens/food.js', './js/screens/body.js', './js/screens/more.js',
  './data/exercises.json', './data/foods.json', './data/ex-desc-eg.json', './data/ex-desc-ar.json', './data/ex-desc-en.json',
  './fonts/night_lime.css', './vendor/firebase-app-compat.js', './vendor/firebase-auth-compat.js', './vendor/firebase-firestore-compat.js', './vendor/firebase-app-check-compat.js', './vendor/firebase-functions-compat.js', './js/remote.js', './js/update.js', './js/device.js', './js/card.js', './js/report.js', './lang/index.json', './lang/eg.json', './lang/ar.json', './lang/en.json', './js/rate.js', './js/delete.js', './js/fx.js', './js/widget.js', './js/allergy.js', './js/gym.js', './js/ramadan.js', './js/stickers.js', './js/photo.js', './js/motion.js', './js/push.js', './js/cardio.js', './js/face.js', './img/art/cardio.webp', './img/art/cardio-sm.webp', './img/girls-deco.svg', './img/girls-corner.svg', './img/badge-72.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'hmfit-media').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // exercise media: cache after first view (works offline later)
  if (u.pathname.includes('/media/')) {
    // a video saved with "Download all videos" plays from the cache, also offline; otherwise the browser streams it
    if (e.request.headers.get('range')) { e.respondWith(caches.open('hmfit-media').then(c => c.match(e.request.url, { ignoreSearch: false })).then(r => r || fetch(e.request))); return; }
    e.respondWith(caches.open('hmfit-media').then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok && res.status === 200) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  // app files: network first so updates show, cache when offline
  e.respondWith(fetch(e.request).then(res => { if (res.ok) caches.open(CACHE).then(c => c.put(e.request, res.clone())); return res; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});

// 1.1.0: HMFit messages on the website. The Cloud Function sends data-only web push (title, body, link), shown here.
self.addEventListener('push', e => {
  let d = {}; try { const j = e.data ? e.data.json() : {}; d = j.data || j; } catch (x) { d = {}; }
  const title = d.title || 'HMFit';
  e.waitUntil(self.registration.showNotification(title, { body: d.body || '', icon: './img/icon-192.png', badge: './img/badge-72.png', tag: d.bid || 'hmfit', data: { route: d.route || 'inbox', url: d.url || '' }, dir: 'auto' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const route = (e.notification.data && e.notification.data.route) || 'inbox', url = e.notification.data && e.notification.data.url;
  if (url) { e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => x.url.includes('admin.html')); if (c) { c.postMessage({ hmAdmin: url }); return c.focus(); } return self.clients.openWindow(url); })); return; } // HMFit Admin alerts
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ hmPush: 1, route }); return c.focus(); }
    return self.clients.openWindow('./#/today?push=' + route);
  }));
});
