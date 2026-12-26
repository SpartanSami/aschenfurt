# Standbilder für Ladebild und Kapitelauswahl: python3 tools/stills.py <abschnitt>=<bild.png> …
# Verkleinert auf 1280×720, hellt dunkle Stellen leicht auf und speichert als WebP in assets/bilder.
import os, sys
from PIL import Image
ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'bilder'); os.makedirs(ziel, exist_ok=True)
for a in sys.argv[1:]:
    ch, p = a.split('=', 1); im = Image.open(p).convert('RGB').resize((1280, 720), Image.LANCZOS)
    im = im.point(lambda v: min(255, round((v / 255) ** 0.8 * 255 * 1.06)))
    f = os.path.join(ziel, ch + '.webp'); im.save(f, 'WEBP', quality=82, method=6); print(ch, os.path.getsize(f) // 1024, 'KB')
