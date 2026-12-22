"""Replace or add exercise media by id, with no app update.
Usage: python tools/media_update.py <folder_with_new_files> [id id ...]
 - <folder> holds <id>.mp4 (+ <id>.webp poster) or <id>.webp (still), already converted like the first batch
   (1280x720, H.264, no audio, faststart; poster = a clear middle frame).
 - Copies them into media/ and updates media/manifest.json: kind, file, poster, bytes, v = today's stamp.
 - Then commit + push to the website branch. Website and store apps pick up the new version on next open.
"""
import json, os, shutil, sys, time
src = os.path.abspath(sys.argv[1]); want = set(sys.argv[2:])
repo = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); med = os.path.join(repo, 'media')
man_p = os.path.join(med, 'manifest.json'); man = json.load(open(man_p, encoding='utf-8'))
items = man if isinstance(man, list) else man['items']; by = {m['id']: m for m in items}
lib = {i['id'] for i in json.load(open(os.path.join(repo, 'data', 'exercises.json'), encoding='utf-8'))['items']}
stamp = time.strftime('%Y%m%d%H%M'); done = []
for f in sorted(os.listdir(src)):
    base, ext = os.path.splitext(f); ext = ext.lower()
    if ext not in ('.mp4', '.webp') or (want and base not in want): continue
    if base not in lib: print('skip, not a library id:', f); continue
    if ext == '.webp' and os.path.exists(os.path.join(src, base + '.mp4')): continue  # poster, handled with its video
    m = by.get(base) or {'id': base}
    if ext == '.mp4':
        shutil.copy2(os.path.join(src, f), os.path.join(med, f)); m.update(kind='video', file=f, bytes=os.path.getsize(os.path.join(src, f)))
        pst = base + '.webp'
        if os.path.exists(os.path.join(src, pst)): shutil.copy2(os.path.join(src, pst), os.path.join(med, pst)); m['poster'] = pst
        else: print('warning: no poster for', base)
    else:
        shutil.copy2(os.path.join(src, f), os.path.join(med, f)); m.update(kind='image', file=f, poster=None, duration_s=None, bytes=os.path.getsize(os.path.join(src, f)))
    m['v'] = stamp
    if base not in by: items.append(m); by[base] = m
    done.append(base)
items.sort(key=lambda x: x['id'])
json.dump(man, open(man_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('updated:', ' '.join(done) or 'nothing', '| version', stamp)
