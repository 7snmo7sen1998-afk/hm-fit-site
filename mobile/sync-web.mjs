// Copies the web app from the repo root into mobile/www for Capacitor. Admin, articles and old files stay out of the store app.
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const out = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'www');
const KEEP = ['index.html', 'manifest.webmanifest', 'css', 'js', 'data', 'fonts', 'img', 'vendor', 'media', 'lang'];
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
// media: only the small pictures and the list go inside the app (about 5 MB). Videos play from hm-fit.com/media/
// or from the phone after "Download all videos", so the app stays around 15 MB instead of 63 MB.
const skipVideo = s => !/\.(mp4|webm|mov)$/i.test(s);
for (const k of KEEP) { const s = path.join(root, k); if (fs.existsSync(s)) fs.cpSync(s, path.join(out, k), { recursive: true, filter: k === 'media' ? skipVideo : undefined }); else console.warn('missing', k); }
// the store app never loads the service worker (app.js skips it), and never shows website payment links
// Google Play build (npm run play / node sync-web.mjs --play): no self-update from hm-fit.com, Play updates the app itself (Play policy)
if (process.argv.includes('--play')) { const c = path.join(out, 'js', 'config.js'); fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/export const UPDATE_URL = '[^']*';/, "export const UPDATE_URL = '';")); console.log('Play build: update check off'); }
console.log('copied to', out);
