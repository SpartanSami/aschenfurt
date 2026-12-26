# sheet.py <ausgabe> <spalten> <bild…> – Bilder zu einem Bogen zusammenfügen
import sys
from PIL import Image
out, n = sys.argv[1], int(sys.argv[2]); im = [Image.open(p).convert('RGB') for p in sys.argv[3:]]
w, h = im[0].size; r = -(-len(im) // n); s = Image.new('RGB', (w * n, h * r))
for i, a in enumerate(im): s.paste(a.resize((w, h)), ((i % n) * w, (i // n) * h))
s.save(out, quality=90)
