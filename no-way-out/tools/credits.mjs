// Schreibt CREDITS.md aus den Asset-Listen (tools/photo_list.json, tools/model_list.json): node tools/credits.mjs
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname, rd = (f) => JSON.parse(fs.readFileSync(root + f, 'utf8'));
const photo = rd('tools/photo_list.json'), model = rd('tools/model_list.json'), date = '24./25.12.2026';
const src = (s) => { const [k, id] = String(s).split(':'); return k === 'acg' ? ['ambientCG', `https://ambientcg.com/a/${id}`, id] : ['Poly Haven', `https://polyhaven.com/a/${id || k}`, id || k]; };
const rows = [];
for (const [n, v] of Object.entries(photo)) if (n !== '_') { const s = src(v.src || v); rows.push([`assets/tex/${n}_c.webp, ${n}_n.webp`, `${s[0]}: [${s[2]}](${s[1]})`]); }
const env = { klinik: 'hospital_room', keller: 'debris_basement_corridor', garage: 'parking_garage', nacht: 'cobblestone_street_night' };   // wie ENV in photo.py
for (const [n, id] of Object.entries(env)) rows.push([`assets/tex/env_${n}.webp`, `Poly Haven: [${id}](https://polyhaven.com/a/${id})`]);
const acg = (l) => 'ambientCG: ' + l.map((i) => `[${i}](https://ambientcg.com/a/${i})`).join(', ');
rows.push(['assets/tex/mask_world.webp', acg(['Leaking001', 'Leaking005', 'Leaking009'])], ['assets/tex/mask_prop.webp', acg(['SurfaceImperfections016', 'SurfaceImperfections001', 'Scratches003', 'Scratches005', 'Fingerprints002'])]);
const mod = Object.entries(model).filter(([n]) => n !== '_').map(([n, v]) => [`${n} (assets/models.bin, assets/tex/m_${n}_*.webp)`, `Poly Haven: [${v[0]}](https://polyhaven.com/a/${v[0]})`]);
const sfx = fs.readdirSync(root + 'assets/sfx').length, voice = fs.readdirSync(root + 'assets/audio', { recursive: true }).filter((f) => String(f).endsWith('.mp3')).length;
const table = (r) => '| Datei | Quelle | Lizenz | Datum |\n|---|---|---|---|\n' + r.map(([a, b]) => `| ${a} | ${b} | CC0 | ${date} |`).join('\n');
fs.writeFileSync(root + 'CREDITS.md', `# Quellen und Lizenzen

Automatisch erzeugt mit \`node tools/credits.mjs\`. Alles, was hier nicht steht (Figuren, Leveldesign, Schilder, Effekte, Story), ist für dieses Spiel selbst erstellt.

## Kurzfassung

| Was | Quelle | Lizenz | Pflichten |
|---|---|---|---|
| Foto-Oberflächen, Umgebungsbilder, 3D-Modelle | [Poly Haven](https://polyhaven.com/license) | CC0 | keine; Nennung freiwillig. Nicht als eigenes Werk ausgeben. |
| Einzelne Oberflächen und Schmutzmasken | [ambientCG](https://ambientcg.com/) | CC0 | keine |
| ${sfx} Geräusche und Musikstücke, ${voice} Sprachaufnahmen | [ElevenLabs](https://elevenlabs.io) (Gratis-Konto) | Nutzungsbedingungen des Gratis-Kontos | **nur nichtkommerziell**, bei Veröffentlichung „elevenlabs.io“ im Titel nennen ([Hilfeseite](https://help.elevenlabs.io/hc/en-us/articles/13313564601361)) |
| 3D-Engine | [three.js](https://threejs.org) | MIT | Lizenzhinweis bleibt im Code |
| Windows-Programm: Hülle mit eingebautem Browser | [Electron 45.8.2](https://github.com/electron/electron/releases/tag/v45.8.2), darin Chromium, Node.js und FFmpeg (26.12.2026) | MIT, Chromium-Teile unter eigenen freien Lizenzen | Lizenztexte liegen dem Programm bei (Ordner \`LIZENZEN\`) |
| Windows-Installer | [NSIS 3.09](https://nsis.sourceforge.io) | zlib | keine |
| Programmsymbol und Bild im Installer (\`windows/\`) | eigene Bilder aus dem Spiel, 26.12.2026 | – | keine |

Für einen Verkauf des Spiels bräuchte es ein bezahltes ElevenLabs-Konto oder andere Töne; Texturen und Modelle dürfen auch verkauft werden.

## Oberflächen, Umgebungsbilder, Masken (${rows.length})

${table(rows)}

## 3D-Modelle (${mod.length})

${table(mod)}
`);
console.log(rows.length, 'Oberflächen,', mod.length, 'Modelle,', sfx, 'Klänge,', voice, 'Stimmen');
