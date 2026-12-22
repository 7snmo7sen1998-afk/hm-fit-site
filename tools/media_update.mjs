/* Replace or add exercise media by id, with no app update. Needs Node only (no Python).
Usage: node tools/media_update.mjs <folder_with_new_files> [id id ...]
 - <folder> holds <id>.mp4 (+ <id>.webp poster) or <id>.webp (still), already converted like the first batch
   (1280x720, H.264, no audio, faststart; poster = a clear middle frame).
 - Copies them into media/ and updates media/manifest.json: kind, file, poster, bytes, v = today's stamp.
 - Then commit + push to the website branch. Website and store apps pick up the new version on next open.
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [srcArg, ...ids] = process.argv.slice(2);
if (!srcArg || !fs.existsSync(srcArg)) { console.error('Usage: node tools/media_update.mjs <folder> [id id ...]'); process.exit(1); }
const src = path.resolve(srcArg), want = new Set(ids.map(i => i.toLowerCase()));
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), med = path.join(repo, 'media');
const manPath = path.join(med, 'manifest.json');
const readJSON = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const man = readJSON(manPath), items = Array.isArray(man) ? man : man.items;
const by = new Map(items.map(m => [m.id, m]));
const lib = new Set(readJSON(path.join(repo, 'data', 'exercises.json')).items.map(i => i.id));
const d = new Date(), p2 = n => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}`;

// A video wins over a still with the same id (then the .webp is its poster)
const files = new Map();
for (const f of fs.readdirSync(src).sort()) {
  const ext = path.extname(f).toLowerCase(), id = path.basename(f, path.extname(f)).toLowerCase();
  if (ext === '.mp4' || ext === '.webp') files.set(id, Object.assign(files.get(id) || {}, { [ext.slice(1)]: path.join(src, f) }));
}
const done = [];
for (const [id, f] of files) {
  if (want.size && !want.has(id)) continue;
  if (!lib.has(id)) { console.log('skip, not a library id:', id); continue; }
  const m = by.get(id) || { id };
  if (f.mp4) {
    fs.copyFileSync(f.mp4, path.join(med, id + '.mp4'));
    Object.assign(m, { kind: 'video', file: id + '.mp4', bytes: fs.statSync(f.mp4).size });
    if (f.webp) { fs.copyFileSync(f.webp, path.join(med, id + '.webp')); m.poster = id + '.webp'; }
    else console.log('warning: no poster for', id, '(the old one, if any, is kept)');
  } else {
    if (m.kind === 'video') { console.log('skip, only a .webp for a video exercise (send its .mp4 too):', id); continue; }
    fs.copyFileSync(f.webp, path.join(med, id + '.webp'));
    Object.assign(m, { kind: 'image', file: id + '.webp', poster: null, duration_s: null, bytes: fs.statSync(f.webp).size });
  }
  m.v = stamp;
  if (!by.has(id)) { items.push(m); by.set(id, m); }
  done.push(id);
}
for (const id of want) if (!files.has(id)) console.log('not found in the folder:', id);
if (done.length) fs.writeFileSync(manPath, JSON.stringify(man, null, 2));
console.log('updated:', done.join(' ') || 'nothing', '| version', stamp);
