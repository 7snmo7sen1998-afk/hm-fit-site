// Rebuilds the Android icon and splash from mobile/assets. New icon: replace the PNGs there, then run: npm run icons
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), assets = path.join(here, 'assets'), res = path.join(here, 'android/app/src/main/res');
const sharp = (await import('sharp')).default;
// opening picture = the first frame of the app's own intro (js/intro.js): his picture + the ring, no letters. size = px of the ring box (188dp in the intro)
async function opening(canvas, size, file, bg = { r: 0, g: 0, b: 0, alpha: 0 }) {
  const ring = Buffer.from(`<svg width="${size}" height="${size}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="none" stroke="#C8F542" stroke-width="5" stroke-linecap="round" stroke-dasharray="236.25 295.31" transform="rotate(-60 50 50)"/></svg>`);
  const av = await sharp(path.join(here, '../img/intro-avatar.webp')).resize(Math.round(size * .82)).png().toBuffer();
  await sharp({ create: { width: canvas, height: canvas, channels: 4, background: bg } }).composite([{ input: av, gravity: 'center' }, { input: ring, gravity: 'center' }]).png().toFile(file);
}
for (const f of ['splash.png', 'splash-dark.png']) await opening(2732, 900, path.join(assets, f), '#0F1211');
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) await opening(288 * k, 188 * k, path.join(assets, `android/splash_icon-${d}.png`));
execSync('npx capacitor-assets generate --android --assetPath assets --iconBackgroundColor #0F1211 --iconBackgroundColorDark #0F1211 --splashBackgroundColor #0F1211 --splashBackgroundColorDark #0F1211', { cwd: here, stdio: 'inherit' });

for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  const dir = path.join(res, `drawable-${d}`); fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(assets, `android/splash_icon-${d}.png`), path.join(dir, 'splash_icon.png')); // Android 12+ opening screen
  fs.copyFileSync(path.join(assets, `android/notification/ic_stat_hmfit-${d}.png`), path.join(dir, 'ic_stat_hmfit.png')); // for notifications later
  await sharp(path.join(assets, 'icon-monochrome.png')).resize(108 * k, 108 * k).png().toFile(path.join(res, `mipmap-${d}`, 'ic_launcher_monochrome.png')); // Android 13 themed icon
}
// the PNGs already have their safe margin, so drop the extra 16.7% inset; add the themed-icon layer
const any = path.join(res, 'mipmap-anydpi-v26');
for (const f of fs.readdirSync(any)) {
  const p = path.join(any, f); let x = fs.readFileSync(p, 'utf8').replace(/16\.7%/g, '0%');
  if (!x.includes('<monochrome>')) x = x.replace('</adaptive-icon>', '    <monochrome>\n        <inset android:drawable="@mipmap/ic_launcher_monochrome" android:inset="0%" />\n    </monochrome>\n</adaptive-icon>');
  fs.writeFileSync(p, x);
}
