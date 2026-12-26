#!/usr/bin/env python3
"""Foto-Texturen, Schmutzmasken und Umgebungsbilder für das Spiel – alles CC0 (Poly Haven, ambientCG).
  python3 -I tools/photo.py fetch <raw> ph:id acg:Id …      1k-Karten laden (Farbe, Normale, Rauheit)
  python3 -I tools/photo.py build <raw> [name …]            assets/tex/*.webp + src/data/phototex.js (Liste: tools/photo_list.json)
  python3 -I tools/photo.py masks <raw>                     Schmutz-, Kratz- und Laufspuren (mask_world, mask_prop)
  python3 -I tools/photo.py env <raw>                       Umgebungsbilder für Spiegelungen (env_*)
Farbe liegt als WebP vor. Normale (x, y) und Rauheit stehen als drei graue Kacheln untereinander, weil WebP
Farbkanäle vergröbert. `grey` nimmt Farbstich heraus, damit das Spiel frei einfärben kann."""
import sys, os, io, re, json, zipfile, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'tex')
UA = {'User-Agent': 'asset-fetcher/1.0'}
LIST = json.load(open(os.path.join(ROOT, 'tools', 'photo_list.json')))
ENV = {'klinik': 'hospital_room', 'keller': 'debris_basement_corridor', 'garage': 'parking_garage', 'nacht': 'cobblestone_street_night'}

def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r: return r.read()
        except Exception:
            if i == tries - 1: raise
def fetch(raw, src):
    kind, aid = src.split(':'); os.makedirs(raw, exist_ok=True)
    if kind == 'ph':
        files = None
        for m, k in (('Diffuse', 'c'), ('nor_gl', 'n'), ('Rough', 'r')):
            p = os.path.join(raw, f'{aid}_{m}.jpg')
            if os.path.exists(p): continue
            files = files or json.loads(get(f'https://api.polyhaven.com/files/{aid}'))
            key = next((x for x in (m, m.lower()) if x in files), None)
            if key: open(p, 'wb').write(get(files[key]['1k']['jpg']['url']))
    elif not any(f.startswith(aid + '_') for f in os.listdir(raw)):
        z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={aid}_1K-JPG.zip')))
        for n in z.namelist():
            m = re.search(r'_(Color|NormalGL|Roughness|Opacity)\.jpg$', n)
            if m and z.getinfo(n).file_size < 20_000_000: open(os.path.join(raw, f'{aid}_{m.group(1)}.jpg'), 'wb').write(z.read(n))
def paths(raw, src):
    kind, a = src.split(':')
    return [os.path.join(raw, f'{a}_{m}.jpg') for m in (('Diffuse', 'nor_gl', 'Rough') if kind == 'ph' else ('Color', 'NormalGL', 'Roughness'))]
def one(raw, name, o):
    pc, pn, pr = paths(raw, o['src'])
    im = Image.open(pc).convert('RGB'); w, h = im.size
    c = np.asarray(im.resize((o['c'], round(o['c'] * h / w)), Image.LANCZOS), dtype=np.float32) / 255
    g = c @ np.array([.3, .59, .11], dtype=np.float32); k = o.get('grey', 0)
    if k:   # Farbstich herausnehmen: jede Farbe zur Helligkeit hin, getönt mit dem eigenen Mittel → nur die Abweichung bleibt
        c = c * (1 - k) + g[..., None] * k
    c = np.clip(c * o.get('gain', 1), 0, 1)
    ds = o['n']; dh = round(ds * h / w)
    # Relief und Rauheit auf den vollen Wertebereich spreizen (Faktoren stehen im Verzeichnis), sonst frisst die Kompression feine Strukturen
    n = np.asarray(Image.open(pn).convert('RGB').resize((ds, dh), Image.LANCZOS), dtype=np.float32) / 127.5 - 1; r = np.asarray(Image.open(pr).convert('L').resize((ds, dh), Image.LANCZOS), dtype=np.float32) / 255
    xy = n[..., :2] - n[..., :2].reshape(-1, 2).mean(0); nk = max(.02, float(np.percentile(np.abs(xy), 99.7))); r0, r1 = float(np.percentile(r, .5)), float(np.percentile(r, 99.5)); r1 = max(r1, r0 + .02)
    pack = np.vstack([xy[..., 0] / nk * .5 + .5, xy[..., 1] / nk * .5 + .5, (r - r0) / (r1 - r0)])
    a = save(Image.fromarray((c * 255 + .5).astype('uint8')), name + '_c.webp', o.get('kb', 170 if o['c'] >= 1024 else 60)); b = save(Image.fromarray((np.clip(pack, 0, 1) * 255 + .5).astype('uint8')).convert('RGB'), name + '_n.webp', 110 if ds >= 512 else 36)
    m = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).reshape(-1, 3).mean(0)
    print(f"{name:10s} {o['src']:32s} Farbe {a[0]:4d} KB (q{a[1]})  Relief {b[0]:4d} KB (q{b[1]})  Mittel {[round(float(v), 3) for v in m]} Rauheit {r.mean():.2f} Relief-Faktor {nk:.2f}")
    return name, dict(m=o['m'], c=[round(float(v), 4) for v in m], r=round(float(r.mean()), 3), a=round(h / w, 3), n=round(nk, 3), rr=[round(r0, 3), round(r1, 3)]), a[0] + b[0]
def save(im, fn, kb):
    for q in (92, 88, 84, 80, 75, 70, 64, 58, 52, 46):
        f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=5)
        if len(f.getvalue()) <= kb * 1024: break
    open(os.path.join(OUT, fn), 'wb').write(f.getvalue()); return len(f.getvalue()) // 1024, q
def build(raw, only):
    os.makedirs(OUT, exist_ok=True)
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(lambda o: fetch(raw, o['src']), LIST.values()))
    js = os.path.join(ROOT, 'src', 'data', 'phototex.js'); man = {}
    if only and os.path.exists(js): man = json.loads(re.search(r'PHOTO = (\{.*\});', open(js).read()).group(1))
    with cf.ProcessPoolExecutor(3) as ex: res = list(ex.map(one, [raw] * len(LIST), LIST.keys(), LIST.values())) if not only else [one(raw, n, LIST[n]) for n in only]
    for n, d, _ in res: man[n] = d
    open(js, 'w').write('// Automatisch erzeugt (tools/photo.py): m = Meter pro Kachel, c = mittlere Farbe (linear), r = mittlere Rauheit, a = Höhe/Breite\nexport const PHOTO = ' + json.dumps(man, separators=(',', ':')) + ';\n')
    print('gesamt', sum(s for *_, s in res), 'KB')
def grey(raw, f, s=512, inv=False):
    a = np.asarray(Image.open(os.path.join(raw, f)).convert('L').resize((s, s), Image.LANCZOS), dtype=np.float32) / 255
    return 1 - a if inv else a
def norm(a, lo=2, hi=98):
    l, h = np.percentile(a, [lo, hi]); return np.clip((a - l) / max(1e-4, h - l), 0, 1)
def fbm(s, seed, base=4, octv=6):
    rng = np.random.default_rng(seed); out = np.zeros((s, s), np.float32); amp = 1.0; tot = 0
    y, x = np.mgrid[0:s, 0:s] / s
    for o in range(octv):
        p = base << o; g = rng.random((p, p), dtype=np.float32); xf, yf = x * p, y * p; xi, yi = xf.astype(int), yf.astype(int); fx, fy = xf - xi, yf - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); x1, y1 = (xi + 1) % p, (yi + 1) % p
        out += amp * ((g[yi, xi] * (1 - fx) + g[yi, x1] * fx) * (1 - fy) + (g[y1, xi] * (1 - fx) + g[y1, x1] * fx) * fy); tot += amp; amp *= .55
    return out / tot
def masks(raw):
    for s in ('Leaking001', 'Leaking005', 'Leaking009', 'SurfaceImperfections016', 'SurfaceImperfections001', 'Scratches003', 'Scratches005', 'Fingerprints002'): fetch(raw, 'acg:' + s)
    dark = lambda a: grey(raw, a + '_Opacity.jpg') * (1 - .6 * grey(raw, a + '_Color.jpg'))
    w = [norm(dark('Leaking001'), 0, 99.5), norm(dark('Leaking005'), 0, 99.5), norm(dark('Leaking009'), 0, 99.5), norm(fbm(512, 7), 1, 99)]
    pick = lambda a: norm(grey(raw, a + ('_Opacity.jpg' if os.path.exists(os.path.join(raw, a + '_Opacity.jpg')) else '_Roughness.jpg')), 1, 99.5)
    p = [np.clip(pick('SurfaceImperfections016') * .6 + pick('SurfaceImperfections001') * .5, 0, 1), np.clip(pick('Scratches003') * .8 + pick('Scratches005') * .5, 0, 1), pick('Fingerprints002'), norm(fbm(512, 21, 5), 1, 99)]
    for n, l in (('mask_world', w), ('mask_prop', p)):
        Image.fromarray((np.vstack(l) * 255).astype('uint8')).convert('RGB').save(os.path.join(OUT, n + '.webp'), quality=62, method=6); print(n, os.path.getsize(os.path.join(OUT, n + '.webp')) // 1024, 'KB', [round(float(x.mean()), 2) for x in l])
def rgbe(b):
    i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); h, w = map(int, re.match(rb'-Y (\d+) \+X (\d+)', b[i:j]).groups()); d = np.frombuffer(b, np.uint8, offset=j + 1); out = np.zeros((h, w, 4), np.uint8); p = 0
    for y in range(h):
        assert d[p] == 2 and d[p + 1] == 2; p += 4
        for ch in range(4):
            x = 0
            while x < w:
                n = int(d[p]); p += 1
                if n > 128: out[y, x:x + n - 128, ch] = d[p]; p += 1; x += n - 128
                else: out[y, x:x + n, ch] = d[p:p + n]; p += n; x += n
    return out[..., :3].astype(np.float32) * np.exp2(out[..., 3:].astype(np.float32) - 136)
def env(raw):
    """Spiegelbild 256×128: Mittelwert 1, gespeichert als Wurzel(x / 12); hell genug für Lampen, klein genug fürs Handy."""
    for name, aid in ENV.items():
        p = os.path.join(raw, aid + '.hdr')
        if not os.path.exists(p): open(p, 'wb').write(get(json.loads(get(f'https://api.polyhaven.com/files/{aid}'))['hdri']['1k']['hdr']['url']))
        a = rgbe(open(p, 'rb').read()); h, w, _ = a.shape; a = np.minimum(a, np.percentile(a, 99.95) * 4); a = a.reshape(128, h // 128, 256, w // 256, 3).mean((1, 3))
        lum = a @ np.array([.3, .59, .11]); cw = np.cos((np.arange(128) + .5) / 128 * np.pi - np.pi / 2)[:, None]; mean = (lum * cw).sum() / (cw.sum() * 256)
        g = lum[..., None]; a = (a * .55 + g * .45) / mean   # Farbstich halb herausnehmen, die Farbe kommt vom Licht im Raum
        Image.fromarray((np.sqrt(np.clip(a / 12, 0, 1)) * 255 + .5).astype('uint8')).save(os.path.join(OUT, f'env_{name}.webp'), quality=88, method=6); print('env', name, os.path.getsize(os.path.join(OUT, f'env_{name}.webp')) // 1024, 'KB  max', round(float(a.max()), 1))
if __name__ == '__main__':
    cmd, raw = sys.argv[1], sys.argv[2]; os.makedirs(raw, exist_ok=True)
    if cmd == 'fetch':
        with cf.ThreadPoolExecutor(8) as ex: list(ex.map(lambda a: fetch(raw, a), sys.argv[3:]))
    elif cmd == 'build': build(raw, sys.argv[3:])
    elif cmd == 'masks': masks(raw)
    elif cmd == 'env': env(raw)
