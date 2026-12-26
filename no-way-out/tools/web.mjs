// Web-Fassung für einen Spiel-Link: node tools/web.mjs  (vorher node tools/build.mjs)
// Ergebnis in tools/out/web: index.html, spiel.js und daten/*.json. Die Daten laden mit sichtbarem Fortschritt, erst dann startet das Spiel.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'tools/out/web'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'daten'), { recursive: true });
const b64 = (p) => fs.readFileSync(path.join(root, p)).toString('base64'), ordner = (d, ext) => Object.fromEntries(fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(ext)).map((f) => [f.slice(0, -ext.length), b64(d + '/' + f)]));
const teile = [];
const schreibe = (name, variable, wert) => { const t = JSON.stringify(wert); fs.writeFileSync(path.join(out, 'daten', name + '.json'), t); teile.push([`daten/${name}.json`, variable, Buffer.byteLength(t)]); };
schreibe('stimmen', 'NWO_VOICE', ordner('assets/audio', '.mp3')); schreibe('klaenge', 'NWO_SFX', ordner('assets/sfx', '.mp3')); schreibe('oberflaechen', 'NWO_TEX', ordner('assets/tex', '.webp'));
schreibe('modelle', 'NWO_MDL', b64('assets/models.bin')); schreibe('bilder', 'NWO_PIC', ordner('assets/bilder', '.webp'));
const js = fs.readFileSync(path.join(root, 'dist/game.js'), 'utf8'); fs.writeFileSync(path.join(out, 'spiel.js'), js);
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#000000">
<title>NO WAY OUT</title>
<meta name="claude:search" content="Survival-Horror-Spiel aus der Ich-Perspektive im Browser: aus einem verseuchten Krankenhaus durch Labor, Pumpwerk, Parkhaus, Hochhaus und U-Bahn bis zur Brücke fliehen. Schleichen, rätseln, knapp bemessene Munition, langsame Zombies, zehn Abschnitte, drei Enden. Dunkle, realistische 3D-Grafik mit Taschenlampe und Regen. Spielbar mit Maus und Tastatur, Xbox-Controller oder Touch.">
<style>:root { color-scheme: dark; } html, body { background: #000; }
#vor { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: #000; color: #aeb6bd; font: 14px/1.5 system-ui, sans-serif; text-align: center; padding: 24px; }
#vor b { font-size: clamp(30px, 7vw, 64px); letter-spacing: .08em; color: #e9e5dc; } #vor i { display: block; width: min(420px, 70vw); height: 3px; background: #22282d; } #vor u { display: block; height: 100%; width: 0; background: #c8312a; }</style>
<style>${css}</style>
</head>
<body>
<div id="app">
  <canvas id="view" tabindex="0"></canvas>
  <div id="ui"></div>
</div>
<div id="vor"><b>NO WAY OUT</b><i><u></u></i><span>Lädt …</span></div>
<noscript>NO WAY OUT benötigt JavaScript und WebGL 2.</noscript>
<script>
{
  const teile = ${JSON.stringify(teile)}, summe = teile.reduce((s, t) => s + t[2], 0), vor = document.getElementById('vor'), balken = vor.querySelector('u'), text = vor.querySelector('span');
  let da = 0;
  const zeige = () => { const k = Math.min(1, da / summe); balken.style.width = Math.round(k * 100) + '%'; text.textContent = 'Lädt … ' + Math.round(da / 1e6) + ' von ' + Math.round(summe / 1e6) + ' MB'; };
  const hole = async ([datei, name]) => {
    const r = await fetch(datei); if (!r.ok) throw new Error(datei + ': ' + r.status);
    const stuecke = [], leser = r.body.getReader();
    for (;;) { const { done, value } = await leser.read(); if (done) break; stuecke.push(value); da += value.length; zeige(); }
    window[name] = JSON.parse(await new Blob(stuecke).text());
  };
  zeige();
  // Fehlt ein Teil, läuft das Spiel trotzdem: Oberflächen und Klänge werden dann gerechnet statt geladen
  Promise.all(teile.map((t) => hole(t).catch((e) => console.warn('Teil fehlt', e)))).then(() => {
    const s = document.createElement('script'); s.src = 'spiel.js'; s.onload = () => vor.remove(); s.onerror = () => { text.textContent = 'Das Spiel konnte nicht geladen werden. Bitte die Seite neu laden.'; }; document.body.appendChild(s);
  });
}
</script>
</body>
</html>
`);
for (const f of ['index.html', 'spiel.js', ...teile.map((t) => t[0])]) console.log(f.padEnd(26), (fs.statSync(path.join(out, f)).size / 1048576).toFixed(2), 'MB');
