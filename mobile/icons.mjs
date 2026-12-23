// Rebuilds the Android icon and splash from the PNGs in mobile/assets. New icon: replace the PNGs there, then run: npm run icons
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), assets = path.join(here, 'assets'), res = path.join(here, 'android/app/src/main/res');
const sharp = (await import('sharp')).default;
// 2.4.0: the opening pictures (assets/splash*.png, assets/android/splash_icon-*.png) and icons come ready-made from the logo set
// (HM + dumbbell). Do not redraw them here; just turn them into Android resources.
execSync('npx capacitor-assets generate --android --assetPath assets --iconBackgroundColor "#0F1211" --iconBackgroundColorDark "#0F1211" --splashBackgroundColor "#0F1211" --splashBackgroundColorDark "#0F1211"', { cwd: here, stdio: 'inherit' });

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
