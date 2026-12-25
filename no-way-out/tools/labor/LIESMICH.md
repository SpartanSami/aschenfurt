# Hilfsskripte für Bildprüfung und Testläufe

Werkzeuge aus der Entwicklung, nicht Teil des Spiels. Sie erwarten einen Arbeitsordner; in den Skripten steht er als `S=…`. In einer neuen Umgebung dorthin kopieren und den Pfad anpassen.

- `shot.mjs`, `k.sh`, `plan.py`: Bilder aus dem Spiel an festen Stellen (`plan.py` schreibt den Plan, `k.sh <name>` startet).
- `sheet.py`, `crop.py`: Bilder zu einem Bogen zusammensetzen oder gleiche Ausschnitte nebeneinanderlegen.
- `fig.mjs`, `fig.js`, `f6.json`, `f8.json`: Figuren einzeln ansehen (Zombies, Gesichter).
- `pgal.*`: Möbelgalerie. `nan.js`: findet ungültige Bildpunkte. `vd.sh`, `vdiff.js`: Vergleich mit und ohne Sichtberechnung.
- `lauf.sh`, `enden.sh`: Testspieler durch mehrere Kapitel bzw. alle vier Enden. `perf.js`, `calls.js`, `zeit.mjs`: Last und Ladezeit.
