# NO WAY OUT

**First-Person-Survival-Horror.** Jede Kugel zählt. Du kannst nur überleben.

Sami erwacht ohne Erinnerung in einem Krankenhaus. In seiner Akte steht kein Name, nur **„Proband 017“**. Ein Unbekannter ruft ihn an und kennt den Weg nach draußen. Darunter liegt ein Forschungsinstitut, dessen Experiment **PROJECT EVE** die Stadt in eine Quarantänezone verwandelt hat. Bis 06:00 Uhr bleibt Zeit, um 06:00 Uhr wird der Sektor „sterilisiert“.

---

## ▶️ Spielen

| Variante | So geht's |
|---|---|
| **Windows-Programm** | `NO-WAY-OUT-Setup.exe` starten und dem Installer folgen (Windows 10 oder 11, 64 Bit, ohne Administratorrechte). Startet im Vollbild, F11 oder Alt+Eingabe wechselt zum Fenster. Spielstände liegen in `%APPDATA%\NO WAY OUT`. Gebaut wird der Installer mit `node tools/windows.mjs`; `node tools/teile.mjs` zerlegt ihn für Ablagen mit Größengrenze. |
| **Einzeldatei** | `NoWayOut.html` per Doppelklick öffnen. Alles ist enthalten, inklusive Sprachaufnahmen, und läuft offline. |
| **Projektordner** | `index.html` öffnen (lädt `dist/game.js`). Über einen lokalen Webserver (`npx http-server .`) werden die Sprachaufnahmen aus `assets/audio/` geladen. |
| **Online** | `node tools/web.mjs` legt in `tools/out/web` eine Fassung für Webseiten ab. Sie zeigt beim Laden einen Fortschrittsbalken. Oder den ganzen Ordner über GitHub Pages veröffentlichen und `…/no-way-out/` aufrufen. |

**Smartphone, iPad und Tablets:** Das Spiel erkennt Touch-Geräte und blendet eine eigene Steuerung ein:
- **Linke Bildschirmhälfte:** Stick zum Bewegen. Ganz nach außen geschoben wird gerannt. Darüber liegt **Zielen** (tippen = an/aus, halten = solange gehalten).
- **Rechte Hälfte:** Wischen zum Umsehen, Doppeltipp für die schnelle 180°-Wende.
- **Rechts unten genau vier Knöpfe:** Benutzen, Lampe, Handy und Ducken.
- **Alles Weitere erscheint nur bei Bedarf:**
  - Beim Zielen wird der große Knopf zu **Schießen**, vor einem Hindernis zu **Klettern**.
  - Mit einer Flasche in der Hand wird „Zielen“ zu **Werfen**.
  - Im Versteck wird „Ducken“ zu **Atem** (Atem anhalten).
  - **Laden** erscheint links, wenn das Magazin nicht voll ist.
  - **✚ Heilen** erscheint oben neben der Lebensanzeige, wenn es etwas zu heilen gibt.
- **Das Spiel-Handy** öffnet sich als große, direkt antippbare Ansicht mit normal großer Schrift (Nachrichten, Notizen, Karte, Zustand). Anruf und neue Nachricht lassen sich oben direkt antippen.
- **Anzeigen** (Leben, Ausdauer, Munition, Ziel) liegen am oberen Rand, damit unten nichts verdeckt wird.
- **Nur Querformat:** Auf dem Handy läuft das Spiel quer. Im Hochformat erscheint ein Hinweis, und das Spiel pausiert, bis das Gerät gedreht wird.

Tablets nutzen automatisch kleinere Texturen und eine begrenzte Auflösung, damit Safari nicht an seine Speichergrenze stößt. Der Ton läuft auch, wenn das iPad auf „stumm“ steht.

**Falls die Maus nicht eingefangen wird** (manche eingebetteten Fenster erlauben das nicht): mit gedrückter Maustaste ziehen, um sich umzusehen.

**Voraussetzungen:** ein aktueller Desktop-Browser (Chrome, Edge oder Firefox) mit WebGL 2, dazu Maus und Tastatur oder ein Controller (Xbox Series X|S, Xbox One; andere mit Standard-Layout). Kopfhörer werden dringend empfohlen. Eine Grafikkarte der letzten Jahre reicht für „Hoch“; für ältere Rechner gibt es „Mittel“ und „Niedrig“, für starke „Ultra“.

Der Fortschritt wird automatisch an Checkpoints im Browser gespeichert (localStorage).

## 🎮 Steuerung (frei belegbar unter Einstellungen → Steuerung)

| Aktion | Taste |
|---|---|
| Bewegen | W A S D |
| Rennen (begrenzte Ausdauer) | Shift |
| Schleichen / Ducken | C (umschaltbar oder halten) |
| Interagieren · Tür · Verstecken | E |
| Klettern · im Versteck: Atem anhalten | Leertaste |
| Smartphone | Q oder Tab |
| Taschenlampe | F |
| Heilen | H |
| Werfen (Ablenkung) | G |
| Zielen · Schießen · Nachladen | rechte Maustaste · linke Maustaste · R |
| Schnelle Wende (180°) | V |
| Karte | Q → App „Karte“ (A/D zoomen) |
| Losreißen, wenn gepackt | A und D abwechselnd |
| Pause | Esc oder P |
| Entscheidungen | Maus, Zahlentasten 1–3 oder W/S + E |

### Xbox-Controller (Series X|S)

Per USB-Kabel oder Bluetooth verbinden und **einmal eine beliebige Taste drücken**. Das Spiel schaltet dann sofort um und zeigt überall die Xbox-Tasten an. Jede Belegung lässt sich unter Einstellungen → Controller ändern.

| Knopf | Aktion |
|---|---|
| Linker Stick · rechter Stick | Bewegen · Umsehen |
| **A** | Benutzen, Tür, Klettern |
| **B** | Ducken, im Versteck: Atem anhalten |
| **X** | Nachladen |
| **Y** | Smartphone |
| **LB** · **RB** | Taschenlampe · Heilen (auch Steuerkreuz oben · unten) |
| **LT** · **RT** | Zielen · Schießen, Flasche werfen, Skalpell |
| **L-Stick drücken** · **R-Stick drücken** | Rennen an/aus · schnelle Wende |
| **Ansicht** · **Menü** | Karte · Pause |

Menüs, Smartphone, Codeschlösser und Dialoge lassen sich vollständig mit dem Controller bedienen: Steuerkreuz oder Stick wählt, A bestätigt, B geht zurück, LB/RB wechseln die Reiter. Der Controller vibriert bei Schüssen, Treffern und Herzschlag (abschaltbar). Eine leichte Zielhilfe dreht den Blick beim Anlegen weich zum nächsten Zombie in Blickrichtung und bremst den Stick über dem Ziel (abschaltbar, wirkt nie mit der Maus).

Läuft das Spiel in einem eingebetteten Fenster, kann der Browser Controller sperren. Unter Einstellungen → Controller steht dann „Gesperrt“. In diesem Fall `NoWayOut.html` direkt in Chrome oder Edge öffnen.

## 🧟 Was das Spiel ausmacht

- **Eine Glock, wenig Munition.** Sami war Polizist. Seine Glock 17 liegt beim Erwachen neben dem Telefon, mit einem halb vollen Magazin. Unterwegs findet er Patronen: in jedem Abschnitt drei bis sieben Schachteln (Mittel: zusammen rund 490 Schuss im ganzen Spiel). Ein Kopftreffer tötet sofort, am Körper braucht es vier Treffer (Mittel). Jeder Schuss ist laut und lockt alles in der Nähe an. Schleichen, Verstecken, Ablenken mit Würfen und Türen bleiben deshalb wichtig.
- **Zombie-KI mit sieben Kernzuständen** (Ruhe, Patrouille, Untersuchen, Alarm, Verfolgung, Suche, Rückkehr) sowie Angriff, Packen, Taumeln, Tür einschlagen, Versteck prüfen, Schlafen und Aufstehen. Die Wahrnehmung hängt von Sichtfeld, Entfernung, Licht, Bewegung, Haltung und der Taschenlampe ab. Geräusche breiten sich entlang der Gänge aus, Wände und Türen dämpfen sie.
- **Verstecke ohne Garantie:** Spinde, unter Betten, hinter Fahrzeugen und Containern. Wer beim Verstecken gesehen wird oder zu laut atmet, wird herausgezogen.
- **Dezente Daueranzeige:** zwei schmale Balken für Gesundheit und Ausdauer, die Zahl der Heilmittel, der Munitionszähler und das aktuelle Ziel. Alles ist blass und wird nur bei Änderungen kurz hell.
- **Fundstücke leuchten auf:** Munition gelb, Heilmittel grün, Schlüssel und wichtige Dinge blau, Aufnahmen rot. Der Lichtpunkt pulsiert und blinkt etwa alle drei Sekunden, auch im Dunkeln.
- **Verletzungssystem** mit den Zuständen Gesund, Verletzt und Schwer verletzt. Es bremst, kürzt die Ausdauer und trübt die Sicht. Heilmittel sind knapp, Wunden heilen nicht von selbst.
- **Smartphone in der Hand** mit Taschenlampe, Nachrichten, Sprachmemos, Notizen (Ziel, Dokumente, Erkenntnisse), Fotos, Anrufliste, Zustand und **Karte**. Der Akku ist unbegrenzt.
- **Karten-App:** Sie zeichnet automatisch auf, was Sami wirklich gesehen hat: den Raum, in dem er steht, und alles in Sichtlinie, auch durch offene Türen. Sie zeigt Wände, Türen (grün offen, gelb zu, rot verschlossen), Glas, Wasser, gesehene Gegenstände, Raumnamen und Samis Blickrichtung. Der aufgedeckte Bereich wird mit dem Checkpoint gespeichert.
- **Die unbekannte Kontaktperson** meldet sich über Textnachrichten, Anrufe, Sprachnachrichten, Lautsprecherdurchsagen, Überwachungskameras und Monitore des ARGUS-Systems sowie über alte Aufnahmen.
- **Klassische, langsame Zombies:** Sie schlurfen langsamer, als Sami geht, wie in frühen Survival-Horror-Spielen. Gefährlich werden sie in Gruppen, in engen Gängen, wenn sie dich packen, und wenn du geduckt schleichst, denn dann bist du langsamer als sie.
- **Zombies sind keine Statisten:** Sie stolpern bei Verfolgungen über Hindernisse und stürzen, schlagen Türen ein, prüfen Verstecke und rufen sich gegenseitig herbei.
- **Kriecher:** Beinlose Zombies ziehen sich mit den Armen über den Boden. Sie sind sehr langsam, liegen aber flach im Dunkeln, sind leicht zu übersehen und greifen nach den Knöcheln (Kellerflur, Werkstatt im Pumpwerk, U-Bahnsteig).
- **Treffer und Tod sichtbar:** Getroffene Zombies zucken zur Seite des Einschlags, ein Kopftreffer reißt den Kopf zurück. Beim Sterben knicken die Knie ein, dann kippt der Körper um, und zwar weg vom Schützen, aber nie in eine Wand. Darunter breitet sich eine Blutlache aus. Fehlschüsse hinterlassen Einschusslöcher, Treffer Blutspritzer an der Wand dahinter.
- **Auswertung am Ende:** Spielzeit, Tode, erledigte Zombies, Schüsse, Treffer und Trefferquote, Kopftreffer, benutzte Heilmittel, Dokumente und Aufnahmen, dazu ein Rang von S bis D.
- **Fünf Kapitel in zehn Abschnitten:** Krankenhaus (Station 3, Notaufnahme und Pathologie) → Forschungseinrichtung (Institut, Pumpwerk, Sektion C) → Parkhaus und **Hochhaus Nordring** → U-Bahn (Tunnel, Linden-Passage) → Stadt. Jeder Abschnitt hat eigene Ideen: ein Wartezimmer hinter Glas, eine Dekon-Schleuse, ein geflutetes Becken, in dem jeder Schritt laut ist, Autoalarme, einen Zug voller „Fahrgäste“, Schaufensterpuppen, zwischen denen nicht nur Puppen stehen, einen Aufzug, der im falschen Stockwerk hält, ein Dach mit Rettungshubschrauber, eine klemmende Fassadengondel und Regen, der Schritte verschluckt.
- **Bosskampf in Sektion C:** Kugeln spürt der Koloss kaum. Er muss unter die Kryoventile gelockt werden.
- **Lautlos erledigen:** Wer sich mit einem Skalpell von hinten anschleicht, kann einen Zombie ohne Lärm ausschalten. Skalpelle sind selten und brechen ab.
- **Rätsel, Codeschlösser und fünf versteckte Tresore** mit Munition und Verbandszeug. Die Codes stehen nie direkt da, sondern ergeben sich aus Fundstücken.
- **Erfolge** mit Fortschrittsanzeige im Hauptmenü.
- **Figuren:** Mine und İlyas müssen gefunden werden. Beide haben Geheimnisse.
- **Entscheidungen und drei Enden:** **Hoffnung**, **Tragödie** und **Geheimnis**. Die Hinweise dazu sind über das ganze Spiel verteilt.
- **Drei Schwierigkeitsgrade:** Leicht, Mittel (Standard) und Schwer. Sie ändern Heilmittel, Reaktionsfenster, Gegnertempo, Wahrnehmung und Schaden. Die Geschichte bleibt gleich. Der Grad lässt sich jederzeit im Haupt- und Pausemenü ändern.
- **Häufige automatische Checkpoints**, Kapitelauswahl und Fortsetzen.
- **Einstellungen:** Maus und Controller (Empfindlichkeit, Totzone, Vibration, Zielhilfe, Belegung), Sichtfeld, Kopfbewegung und Bildwackeln, Grafikqualität (Niedrig bis Ultra), Renderauflösung, Helligkeit, Leuchten, Filmkörnung, Lautstärken, Untertitel samt Größe.

## 🔧 Technik in Kürze

- **Engine:** three.js (WebGL 2) mit eigener Spiel-Architektur in modularem JavaScript. Mit esbuild wird daraus eine Datei gebündelt. Unreal Engine 5 ließ sich in der Cloud-Entwicklungsumgebung nicht betreiben. Die Browser-Lösung ist außerdem ohne Installation sofort spielbar.
- **Oberflächen und Modelle:** Foto-Texturen und 3D-Modelle von Poly Haven und ambientCG (freie Lizenz CC0), dazu Schilder, Bildschirme und Dokumente, die das Spiel selbst zeichnet. Zombies, Mine, İlyas und Samis Hände sind eigene, im Code geformte Figuren mit Kleidung, Gesicht und Haaren. Alle Quellen stehen in [`CREDITS.md`](CREDITS.md).
- **Himmel und Stadt:** Im Hochhaus und im Finale steht eine ganze brennende Stadt am Horizont, mit Wolken, Rauchsäulen, Wetterleuchten, Suchscheinwerfern und dem Fluss unter der Alten Brücke. Sie entsteht komplett auf der Grafikkarte und passt beim Gehen richtig in der Perspektive.
- **Bild:** Umgebungsverdeckung, Spiegelungen auf nassen und glatten Böden, Leuchten, weiche Schatten, Nebel, Staub, Regen auf der Linse und Farblook je Kapitel.
- **Licht:** Ein Pool echter Punktlichter wird den relevantesten Leuchten zugewiesen. Ein Shader-Patch prüft jede Lampe über das Weltraster gegen Wände, sodass kein Licht durch Mauern dringt. Dazu kommt weiches Umgebungslicht pro Raum, und die Taschenlampe wirft Schatten.
- **Sichtbarer Lichtkegel:** Im Strahl der Taschenlampe leuchtet Schwebstaub auf, dazu ein schwacher Lichtschaft. Beides endet an der ersten Wand in Strahlrichtung. Die Berechnung läuft vollständig auf der Grafikkarte.
- **Bildlook:** kühle, leicht grünliche Schatten, warme Lichter, sanfte Kontrastkurve, leichte Farbsäume zum Bildrand, Filmkörnung und Vignette.
- **Raumdetails:** In allen Abschnitten verteilt das Spiel automatisch Schmutz- und Ölflecken, Papier, Zeitungen, Pappe, Flugblätter, Putzbrocken, Pfützen, Laub, Wasserlaufspuren an Wänden und heruntergeklappte Deckenplatten. Die Verteilung passt zum Ort (Krankenhaus, Pumpwerk, Garage, U-Bahn, Stadt), ist bei jedem Start gleich und lässt Gegenstände und Schalter frei. Jede Sorte ist ein einziges Instanz-Objekt, das kostet kaum Leistung.
- **Leistung:** Die Auflösung passt sich automatisch an, wenn die Bildrate dauerhaft unter etwa 45 fps fällt (bis 60 %), und steigt wieder, wenn es flüssig läuft. Zombies weiter als 24 m werden nur in jedem dritten Bild animiert.
- **Ton:** 180 Sprachaufnahmen (Geräte, Durchsagen, Mine, İlyas, Kowalski, Funk) sowie 148 Geräusche und Musikstücke, erzeugt mit ElevenLabs und nachbearbeitet mit ffmpeg. Mine und İlyas sprechen räumlich von dort, wo sie stehen, und bewegen dabei den Mund. Sami spricht nur in Untertiteln, fünf Zeilen von Mine und İlyas sind ebenfalls noch ohne Stimme.

Mehr dazu in [`docs/ARCHITEKTUR.md`](docs/ARCHITEKTUR.md), Testergebnisse in [`docs/QA.md`](docs/QA.md). Die Story-Bibel mit allen Auflösungen steht in [`docs/STORY.md`](docs/STORY.md) und enthält **Spoiler**.

## 🛠️ Entwicklung

```bash
cd no-way-out
npm install                 # three + esbuild
npm run build               # dist/game.js + NoWayOut.html (minifiziert)
node tools/build.mjs --dev  # Entwicklungs-Build mit Sourcemap
node tools/playtest.mjs ch1 --god              # automatischer Durchspieltest eines Kapitels
node tools/playtest.mjs all --god --seq        # gesamte Kampagne am Stück
CHOICE=hope node tools/playtest.mjs ch5 --god  # Finale mit bestimmter Entscheidung (hope|ilyas|sami|call)
node tools/safes.mjs        # prüft Hinweise, Codes und Inhalt der fünf Tresore
node tools/padtest.mjs spiel # Controller-Test mit simuliertem Xbox-Controller
node tools/touchtest.mjs     # Handy-Test mit simulierten Berührungen (915×412)
node tools/labor/titel.mjs   # Titelbild, Kapitelauswahl und Ladebild prüfen (--datei: ausgelieferte Einzeldatei)
node tools/labor/kette.mjs   # Speicherbedarf über alle zehn Abschnitte
node tools/playtest.mjs ch2 --fight            # wie oben, aber verwundbar: der Autopilot kämpft, heilt und weicht aus
node tools/map.mjs ch3      # Draufsicht eines Levels als PNG (tools/out)
```

Debug-Modus: `index.html?debug` öffnet das Spiel mit F3 (Statistik), F4 (unverwundbar), F7 (unsichtbar) und F8 (nächstes Kapitel).

## ⚠️ Ehrliche Einordnung

- Die Grafik ist für ein Browser-Spiel aufwendig, aber **kein Triple-A-Niveau**: Dafür arbeiten Studios jahrelang mit Schauspielern, Motion-Capture und eigener Technik. Figuren und Animationen entstehen hier im Code.
- Die Spielzeit liegt je nach Spielweise bei etwa **2 bis 2,5 Stunden**. Gemessen ist nur die Untergrenze: Der Autopilot, der unsichtbar die kürzesten Wege rennt, braucht rund 44 Minuten reine Spielzeit.
- Die Stimmen stammen von englischsprachigen ElevenLabs-Stimmen, die Deutsch sprechen. Ein leichter Akzent ist möglich.
- **Lizenz der Töne:** Sie wurden mit einem kostenlosen ElevenLabs-Konto erzeugt und dürfen nur nichtkommerziell genutzt werden. Für einen Verkauf wären ein bezahltes Konto oder andere Töne nötig.
- Begleiter werden von Zombies bewusst ignoriert, damit keine frustrierenden Eskortpassagen entstehen. Gefahr für sie entsteht nur durch die Inszenierung.
- Touch-Steuerung, iPad-Anpassungen und Controller wurden mit simulierten Geräten im Chromium-Browser getestet, nicht mit echter Hardware. Am besten spielt es sich am PC.

Alle Personen, Firmen und Orte sind frei erfunden.
