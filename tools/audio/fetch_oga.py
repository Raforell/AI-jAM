#!/usr/bin/env python3
"""Download CC0 sound packs from opengameart.org into a work dir.
usage: python -u fetch_oga.py WORKDIR [slug ...]   (default: every pack in packs.txt)
A page is skipped unless its licence field says CC0. Each pack is unpacked in its own empty dir;
only audio files are kept. Page metadata goes to WORKDIR/meta.json (used for docs/CREDITS.md)."""
import sys, re, os, json, html, subprocess, zipfile, shutil, urllib.parse
AUDIO = ('.wav', '.ogg', '.flac', '.mp3', '.aif', '.aiff')
work = sys.argv[1]
slugs = sys.argv[2:] or open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'packs.txt')).read().split()
os.makedirs(os.path.join(work, 'dl'), exist_ok=True); os.makedirs(os.path.join(work, 'un'), exist_ok=True)
mp = os.path.join(work, 'meta.json')
meta = json.load(open(mp)) if os.path.exists(mp) else {}
curl = lambda u, *a: subprocess.run(['curl', '-sL', '--max-time', '600', *a, u], capture_output=True).stdout
for s in slugs:
    url = 'https://opengameart.org/content/' + s
    t = curl(url).decode('utf8', 'replace')
    title = html.unescape((re.search(r'<title>(.*?)\s*\|', t) or [0, '?'])[1])
    lic = sorted(set(re.findall(r"license-name'?\"?>([^<]+)<", t)))
    m = re.search(r'field-name-author-submitter.*?<a [^>]*>([^<]+)</a>', t, re.S) or re.search(r'class="username"[^>]*>([^<]+)<', t)
    author = html.unescape(m[1]) if m else '?'
    att = re.search(r'field-name-field-art-attribution.*?field-item even">(.*?)</div>', t, re.S)
    files = sorted(f for f in set(re.findall(r'href="(https://opengameart.org/sites/default/files/[^"]+\.(?:zip|wav|ogg|flac|mp3|7z|rar|aiff?))"', t)) if 'Announcer' not in f)
    print(f'{s} | {title} | {author} | {lic} | {[os.path.basename(f) for f in files][:12]}')
    if 'CC0' not in lic: print('   SKIP: not CC0'); continue
    d = os.path.join(work, 'un', s); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    n = 0
    for f in files[:40]:
        base = urllib.parse.unquote(os.path.basename(f)); dl = os.path.join(work, 'dl', s + '__' + base)
        if not os.path.exists(dl): open(dl, 'wb').write(curl(f, '--max-filesize', '120000000'))
        if base.lower().endswith('.zip'):
            try:
                for i in zipfile.ZipFile(dl).infolist():
                    if i.is_dir() or not i.filename.lower().endswith(AUDIO) or '__MACOSX' in i.filename or i.file_size > 80e6: continue
                    n += 1
                    open(os.path.join(d, re.sub(r'[^\w.\-]', '_', i.filename)), 'wb').write(zipfile.ZipFile(dl).read(i))
            except Exception as e: print('   zip error', e)
        elif base.lower().endswith('.7z'):
            import py7zr, tempfile
            x = tempfile.mkdtemp(dir=work)
            try:
                with py7zr.SevenZipFile(dl) as z: z.extractall(x)
                for r, _, fs in os.walk(x):
                    for a in fs:
                        p = os.path.join(r, a)
                        if a.lower().endswith(AUDIO) and not os.path.islink(p): n += 1; shutil.move(p, os.path.join(d, re.sub(r'[^\w.\-]', '_', a)))
            except Exception as e: print('   7z error', e)
            shutil.rmtree(x, ignore_errors=True)
        elif base.lower().endswith(AUDIO): n += 1; shutil.copy(dl, os.path.join(d, re.sub(r'[^\w.\-]', '_', base)))
        else: print('   unsupported archive', base)
    print('   files', n)
    meta[s] = dict(title=title, author=author, url=url, licence='CC0 1.0', listed=lic, attribution=re.sub('<[^>]+>', ' ', att[1]).strip() if att else '')
    json.dump(meta, open(mp, 'w'), indent=1)
