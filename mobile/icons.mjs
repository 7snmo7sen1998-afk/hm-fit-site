// Rebuilds the Android icon and splash from ../img. New icon: replace the PNGs in img/, then run: npm run icons
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), img = path.join(here, '..', 'img'), out = path.join(here, 'assets');
fs.mkdirSync(out, { recursive: true });
for (const [from, to] of [['icon-1024.png', 'icon-only.png'], ['icon-foreground-1024.png', 'icon-foreground.png'], ['splash-2732.png', 'splash.png'], ['splash-2732.png', 'splash-dark.png']]) fs.copyFileSync(path.join(img, from), path.join(out, to));
const sharp = (await import('sharp')).default;
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#0F1211' } }).png().toFile(path.join(out, 'icon-background.png'));
execSync('npx capacitor-assets generate --android --iconBackgroundColor #0F1211 --iconBackgroundColorDark #0F1211 --splashBackgroundColor #0F1211 --splashBackgroundColorDark #0F1211', { cwd: here, stdio: 'inherit' });
// the foreground PNG already has its safe margin, so drop the extra 16.7% inset
const dir = path.join(here, 'android/app/src/main/res/mipmap-anydpi-v26');
for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/16\.7%/g, '0%')); }
