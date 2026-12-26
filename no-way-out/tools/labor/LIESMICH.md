# Hilfsskripte für Bildprüfung und Testläufe

Werkzeuge aus der Entwicklung, nicht Teil des Spiels. Sie erwarten einen Arbeitsordner; in den Skripten steht er als `S=…`. In einer neuen Umgebung dorthin kopieren und den Pfad anpassen.

- `shot.mjs`, `k.sh`, `plan.py`: Bilder aus dem Spiel an festen Stellen (`plan.py` schreibt den Plan, `k.sh <name>` startet).
- `sheet.py`, `crop.py`: Bilder zu einem Bogen zusammensetzen oder gleiche Ausschnitte nebeneinanderlegen.
- `fig.mjs`, `fig.js`, `f6.json`, `f8.json`: Figuren einzeln ansehen (Zombies, Gesichter).
- `pgal.*`: Möbelgalerie. `nan.js`: findet ungültige Bildpunkte. `vd.sh`, `vdiff.js`: Vergleich mit und ohne Sichtberechnung.
- `titel.mjs`: Titelbild, Kapitelauswahl und Ladebild prüfen und fotografieren (`--datei` = ausgelieferte Einzeldatei). `lade.mjs`: Ablauf des Ladebildschirms. `webtest.mjs`: Web-Fassung im abgeschotteten Rahmen prüfen. `kette.mjs`: Speicher über alle Abschnitte.
- `schwebt.mjs`: findet Fundstücke, die schweben, überstehen, in etwas stecken oder nicht zu sehen sind (`node tools/labor/schwebt.mjs [kapitel,…|alle] [qualität]`).
- `fenstertest.mjs`: Windows-Programm von außen bedienen, unter Linux oder mit `--wine=…` die echte Windows-Fassung (`fenster` = Vollbild, Tasten, Sperren, Beenden; `spiel` = neues Spiel, Speichern, Fortsetzen). `balken.mjs`: findet Menüseiten mit ungewollten Bildlaufleisten in mehreren Fenstergrößen.
- `last.mjs`: Zeichenaufrufe und Dreiecke je Abschnitt. `doppelt.mjs`: ein Bild in seine Durchgänge zerlegen. `speicher.mjs`: Speicherverlauf beim Spielen. `warm.mjs`: Shader-Vorarbeit messen.
- `lauf.sh`, `enden.sh`: Testspieler durch mehrere Kapitel bzw. alle vier Enden. `perf.js`, `calls.js`, `zeit.mjs`: Last und Ladezeit.
