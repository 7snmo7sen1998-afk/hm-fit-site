"""Apply HMFit v2 to a checkout of hm-fit-site. File operations only: git commands are run separately.
Usage: python apply_v2.py <repo_dir> <app_v2_dir> [<media_ready_dir>]
 - old index.html  -> legacy.html (old app kept as a fallback; its service worker registration is switched off)
 - app_v2/www/*    -> repo root (new index.html, admin.html, sw.js, lang/, js/, css/, data/, fonts/, img/, manifest.webmanifest, apple-touch-icon.png)
 - media_ready/*   -> repo/media/ (mp4 + webp + manifest.json), checked against data/exercises.json
 - app_v2/mobile, functions, firebase, tools -> repo/mobile, repo/firebase/functions, repo/firebase, repo/tools
"""
import json, os, shutil, sys
repo, app = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
media = os.path.abspath(sys.argv[3]) if len(sys.argv) > 3 else ''
www = os.path.join(app, 'www')
idx, adm = os.path.join(repo, 'index.html'), os.path.join(repo, 'legacy.html')
old = open(idx, encoding='utf-8').read()
if 'function swSetup()' in old and not os.path.exists(adm):
    old = old.replace("function swSetup(){navigator.serviceWorker.register('sw.js')", "function swSetup(){return;navigator.serviceWorker.register('sw.js')", 1)
    old = old.replace('<title>', '<meta name="robots" content="noindex"><title>', 1)
    open(adm, 'w', encoding='utf-8', newline='\n').write(old)
    print('legacy.html written from the old index.html')
elif os.path.exists(adm):
    print('legacy.html already there, kept')
else:
    sys.exit('index.html does not look like the old app and legacy.html is missing: stop')
def copy(src, dst):
    if os.path.isdir(src):
        shutil.copytree(src, dst, dirs_exist_ok=True)
    else:
        os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy2(src, dst)
for name in os.listdir(www):
    copy(os.path.join(www, name), os.path.join(repo, name))
copy(os.path.join(app, 'mobile'), os.path.join(repo, 'mobile'))
copy(os.path.join(app, 'functions'), os.path.join(repo, 'firebase', 'functions'))
copy(os.path.join(app, 'firebase'), os.path.join(repo, 'firebase'))
copy(os.path.join(app, 'tools'), os.path.join(repo, 'tools'))
print('app files copied')
if media:
    man = json.load(open(os.path.join(media, 'manifest.json'), encoding='utf-8'))
    items = man if isinstance(man, list) else man.get('items', [])
    ids = {i['id'] for i in json.load(open(os.path.join(repo, 'data', 'exercises.json'), encoding='utf-8'))['items']}
    got = {m['id'] for m in items}
    missing_files = [m['id'] for m in items if not os.path.exists(os.path.join(media, m['file'])) or (m.get('poster') and not os.path.exists(os.path.join(media, m['poster'])))]
    print('media items', len(items), '| library ids without media:', sorted(ids - got), '| media ids not in library:', sorted(got - ids), '| files missing:', missing_files)
    dst = os.path.join(repo, 'media'); os.makedirs(dst, exist_ok=True)
    for f in os.listdir(media):
        if f.lower().endswith(('.mp4', '.webp', '.json')): shutil.copy2(os.path.join(media, f), os.path.join(dst, f))
    print('media copied to', dst)
print('done. Next: tools/fetch_vendor.sh, then serve the repo root and test.')
