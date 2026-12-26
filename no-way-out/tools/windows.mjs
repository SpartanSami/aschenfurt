// Windows-Installer bauen: node tools/windows.mjs   (vorher: node tools/build.mjs && node tools/web.mjs, einmalig: cd windows && npm install --ignore-scripts; apt install nsis)
// Ergebnis: tools/out/windows/NO-WAY-OUT-Setup.exe. Mit --ohne-setup entsteht nur der Programmordner (tools/out/windows/programm), mit --linux zusätzlich eine Linux-Fassung zum Testen.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), win = path.join(root, 'windows'), out = path.join(root, 'tools/out/windows'), web = path.join(root, 'tools/out/web');
const require = createRequire(path.join(win, 'x.js')), arg = (a) => process.argv.includes(a), T0 = Date.now(), sag = (t) => console.log(((Date.now() - T0) / 1000).toFixed(0).padStart(4) + ' s  ' + t);
const VERSION = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version, NAME = 'NO WAY OUT';
if (!fs.existsSync(path.join(web, 'index.html')) || !fs.readFileSync(path.join(web, 'spiel.js')).equals(fs.readFileSync(path.join(root, 'dist/game.js')))) throw new Error('Web-Fassung fehlt oder ist veraltet: erst node tools/build.mjs und node tools/web.mjs');

// Electron kommt von der offiziellen Veröffentlichung und wird gegen die Prüfsummen aus dem npm-Paket geprüft
const { downloadArtifact } = await import(pathToFileURL(require.resolve('@electron/get')).href);
async function huelle(platform, ziel) {
  const zip = await downloadArtifact({ version: require('electron/package.json').version, artifactName: 'electron', platform, arch: 'x64', checksums: require('electron/checksums.json'), cacheRoot: process.env.ELECTRON_CACHE || path.join(root, 'tools/out/electron') });
  fs.rmSync(ziel, { recursive: true, force: true }); fs.mkdirSync(ziel, { recursive: true }); execFileSync('unzip', ['-q', '-o', zip, '-d', ziel]);
  // Nicht gebraucht: Beispielprogramm, fremde Sprachen und der Übersetzer für WebGPU (das Spiel nutzt WebGL)
  for (const f of ['resources/default_app.asar', 'dxcompiler.dll', 'version']) fs.rmSync(path.join(ziel, f), { force: true });
  for (const f of fs.readdirSync(path.join(ziel, 'locales'))) if (!/^(de|en-US)\.pak$/.test(f)) fs.rmSync(path.join(ziel, 'locales', f));
  const liz = path.join(ziel, 'LIZENZEN'); fs.mkdirSync(liz); fs.renameSync(path.join(ziel, 'LICENSE'), path.join(liz, 'Electron.txt')); fs.renameSync(path.join(ziel, 'LICENSES.chromium.html'), path.join(liz, 'Chromium.html')); fs.copyFileSync(path.join(root, 'CREDITS.md'), path.join(liz, 'Spiel.txt'));
  const app = path.join(ziel, 'resources/app'); fs.cpSync(web, path.join(app, 'spiel'), { recursive: true }); for (const f of ['main.cjs', 'preload.cjs', 'symbol.png']) fs.copyFileSync(path.join(win, f), path.join(app, f));
  fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'no-way-out', productName: NAME, version: VERSION, main: 'main.cjs', private: true }, null, 2) + '\n');
}
const prog = path.join(out, 'programm'); await huelle('win32', prog); sag('Programmordner');

// Name, Symbol und Versionsangaben in die Programmdatei schreiben
{
  const R = await import(pathToFileURL(require.resolve('resedit')).href), exe = R.NtExecutable.from(fs.readFileSync(path.join(prog, 'electron.exe')), { ignoreCert: true }), res = R.NtExecutableResource.from(exe);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(win, 'symbol.ico'))), gruppe = R.Resource.IconGroupEntry.fromEntries(res.entries)[0]; R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gruppe.id, gruppe.lang, ico.icons.map((i) => i.data));
  const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0], [a, b, c] = VERSION.split('.').map(Number), lang = vi.getAllLanguagesForStringValues()[0]; vi.setFileVersion(a, b, c, 0, lang.lang); vi.setProductVersion(a, b, c, 0, lang.lang);
  vi.setStringValues(lang, { ProductName: NAME, FileDescription: NAME, InternalName: NAME, OriginalFilename: NAME + '.exe', CompanyName: NAME, LegalCopyright: 'Lizenzen: siehe Ordner LIZENZEN', FileVersion: VERSION, ProductVersion: VERSION }); vi.outputToResourceEntries(res.entries);
  res.outputResource(exe); fs.writeFileSync(path.join(prog, NAME + '.exe'), Buffer.from(exe.generate())); fs.rmSync(path.join(prog, 'electron.exe')); sag('Symbol und Versionsangaben');
}
if (arg('--linux')) { await huelle('linux', path.join(out, 'linux')); sag('Linux-Testfassung'); }

// Löschliste für die Deinstallation: nur eigene Dateien, danach die leeren Ordner von innen nach außen
const dateien = [], ordner = []; let summe = 0;
(function lauf(d) { for (const e of fs.readdirSync(path.join(prog, d), { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { ordner.push(p); lauf(p); } else { dateien.push(p); summe += fs.statSync(path.join(prog, p)).size; } } })('');
const nsi = (p) => p.replace(/\//g, '\\'); fs.writeFileSync(path.join(out, 'entfernen.nsh'), '\ufeff' + dateien.map((f) => `Delete "$INSTDIR\\${nsi(f)}"`).concat(ordner.reverse().map((f) => `RMDir "$INSTDIR\\${nsi(f)}"`)).join('\r\n') + '\r\n');
for (const f of ['symbol.ico', 'seite.bmp']) fs.copyFileSync(path.join(win, f), path.join(out, f));
sag(`${dateien.length} Dateien, ${(summe / 1048576).toFixed(0)} MB`);
if (!arg('--ohne-setup')) {
  const setup = path.join(out, 'NO-WAY-OUT-Setup.exe'); fs.rmSync(setup, { force: true });
  execFileSync('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DAUS=${setup}`, `-DQUELLE=${prog}`, `-DBAU=${out}`, `-DVERSION=${VERSION}`, `-DGROESSE=${Math.round(summe / 1024)}`, path.join(win, 'setup.nsi')], { stdio: 'inherit' });
  const b = fs.readFileSync(setup); sag(`${setup}  ${(b.length / 1048576).toFixed(1)} MB  sha256 ${crypto.createHash('sha256').update(b).digest('hex')}`);
}
