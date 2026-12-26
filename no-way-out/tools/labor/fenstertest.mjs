// Prüft die Windows-Fassung von außen (über den Fernsteuer-Anschluss von Chromium), damit derselbe Test für die Linux-Testfassung und für das installierte Programm unter Wine gilt.
//   node tools/labor/fenstertest.mjs fenster|spiel [--wine="C:\\…\\NO WAY OUT.exe"] [--daten=<Datenordner>] [--bilder=<Ordner>]     (braucht einen Bildschirm, z. B. Xvfb, und xdotool; vorher node tools/windows.mjs --linux)
// fenster: Start im Vollbild, Ton ohne Klick, F11, Sperren, zweiter Start, „Spiel beenden“, gemerktes Fenster.   spiel: neues Spiel, Tasten, Speichern, Neustart mit Spielstand.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const opt = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').slice(n.length + 3), teil = process.argv[2] || 'fenster', wine = opt('wine'), basis = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out/windows'), bilder = opt('bilder') || path.join(basis, 'bilder'); fs.mkdirSync(bilder, { recursive: true });
const heim = wine ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'nwo-')), daten = opt('daten') || path.join(heim, 'NO WAY OUT'), port = 9300 + (process.pid % 600), T0 = Date.now(), errs = [], warte = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(`  ${c ? 'ok ' : 'FEHLER'}  ${n}${x !== '' ? ' · ' + x : ''}   (${((Date.now() - T0) / 1000).toFixed(0)} s)`); };
const flags = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env = { ...process.env, ...(heim ? { XDG_CONFIG_HOME: heim } : {}) };
const cmd = wine ? ['wine', [wine, ...flags]] : [path.join(basis, 'linux/electron'), flags], bis = async (f, ms = 20000) => { const t = Date.now(); for (;;) { try { const r = await f(); if (r) return r; } catch (e) { /* gleich noch einmal */ } if (Date.now() - t > ms) return false; await warte(300); } };
let kind, b, p;
async function start() {
  kind = spawn(cmd[0], [...cmd[1], `--remote-debugging-port=${port}`], { env, stdio: 'ignore' }); kind.ende = new Promise((r) => kind.once('exit', (c) => r(c)));
  b = await bis(() => chromium.connectOverCDP(`http://127.0.0.1:${port}`), 90000); if (!b) throw new Error('Programm antwortet nicht');
  p = await bis(() => b.contexts()[0]?.pages().find((s) => s.url().startsWith('nwo://')), 30000); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|useProgram/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.waitForFunction(() => window.NWO && document.querySelector('.main-menu'), null, { timeout: 90000 });
}
const voll = () => p.evaluate(() => window.NWO_APP.istVollbild()), taste = (...t) => spawnSync('xdotool', ['key', '--delay', '60', ...t], { env });
const bild = (n) => p.screenshot({ path: path.join(bilder, n + '.png'), timeout: 20000 }).catch(() => console.log(`  --   kein Bild „${n}“, die Aufnahme dauerte zu lange`));
const vorn = () => { const id = spawnSync('xdotool', ['search', '--onlyvisible', '--name', '^NO WAY OUT$'], { env, encoding: 'utf8' }).stdout.trim().split('\n').pop(); if (id) spawnSync('xdotool', ['windowfocus', id], { env }); return id; };
const beenden = async () => { if (await p.evaluate(() => window.NWO.mode === 'play')) { await p.evaluate(() => window.NWO.pause()); await p.click('.pause [data-a=menu]', { timeout: 60000 }); await p.waitForSelector('.main-menu', { timeout: 60000 }); } await p.evaluate(() => window.NWO.menu.showMain()); await p.click('.main-menu [data-a=quit]', { timeout: 60000 }); const t = await p.textContent('.panel'); p.click('[data-a=close]', { timeout: 60000 }).catch(() => {}); const c = await Promise.race([kind.ende, warte(25000).then(() => 'läuft noch')]); return [t, c]; };
await start(); ok('Hauptmenü erscheint', true, await p.title());
if (teil === 'fenster') {
  ok('startet im Vollbild', await bis(voll, 6000), await p.evaluate(() => innerWidth + '×' + innerHeight)); ok('Fenster ist sichtbar', !!vorn());
  ok('nur die vier Brücken, sonst kein Zugriff auf das System', await p.evaluate(() => Object.keys(window.NWO_APP).length === 4 && typeof require === 'undefined' && typeof process === 'undefined'));
  ok('Ton läuft ohne Klick', await bis(() => p.evaluate(() => window.NWO.audio.ctx?.state === 'running'), 25000)); ok('Titelbild lebt', await bis(() => p.evaluate(() => document.body.classList.contains('title-live')), 60000)); await warte(1200); await bild('menue'); await p.evaluate(() => { const g = window.NWO; g.settings.quality = 'low'; g.applySettings(); });
  const vorher = errs.length;
  ok('Internet und fremde Dateien gesperrt', await p.evaluate(async () => { for (const u of ['https://example.com/', 'file:///etc/passwd', 'nwo://spiel/../main.cjs', 'nwo://spiel/%2e%2e%2fmain.cjs', 'nwo://spiel/..%5cmain.cjs', 'nwo://anderswo/index.html']) { try { if ((await fetch(u)).ok) return false; } catch (e) { /* gesperrt */ } } return true; }));
  await warte(300); errs.push(...errs.splice(vorher).filter((m) => !/Content Security Policy|status of 40[34]/.test(m)));      // diese Meldungen sind die gewollten Sperren
  taste('F11'); ok('F11 schaltet auf Fenster', await bis(async () => !(await voll()), 5000)); vorn(); taste('alt+Return'); ok('Alt+Eingabe schaltet auf Vollbild', await bis(voll, 5000));
  await p.evaluate(() => { const m = window.NWO.menu; m._tabId = 'gfx'; m.showSettings(() => m.showMain()); }); ok('Einstellungen kennen das Vollbild', /Beenden/.test(await p.textContent('[data-a=fs]'))); await bild('einstellungen');
  await p.click('[data-a=fs]'); ok('Knopf schaltet auf Fenster', await bis(async () => !(await voll()) && /Aktivieren/.test(await p.textContent('[data-a=fs]')), 6000));
  const zweiter = spawnSync(cmd[0], cmd[1], { env, timeout: 40000, stdio: 'ignore' }); ok('zweiter Start öffnet kein zweites Spiel', zweiter.status === 0 && b.contexts()[0].pages().length === 1, 'Ende-Code ' + zweiter.status);
  const [t, c] = await beenden(); ok('„Spiel beenden“ schließt das Programm', /Spiel beenden/.test(t) && c === 0, 'Ende-Code ' + c);
  await start(); await warte(1500); ok('merkt sich das Fenster', !(await voll())); ok('Datenordner', fs.existsSync(path.join(daten, 'fenster.json')), fs.readdirSync(daten).length + ' Einträge'); await beenden();
} else {
  await p.evaluate(() => { const g = window.NWO; g.settings.quality = 'low'; g.applySettings(); g.newGame('normal'); }); ok('neues Spiel startet', await bis(() => p.evaluate(() => window.NWO.mode === 'play' && !!window.NWO.level), 120000));
  vorn(); await p.evaluate(() => { window.__marke = 1; }); taste('ctrl+w'); taste('F5'); taste('ctrl+r'); await warte(1200); ok('Strg+W, F5 und Strg+R schließen oder laden nichts neu', await p.evaluate(() => window.__marke === 1 && !!window.NWO.level));
  await bis(() => p.evaluate(() => window.NWO.save.hasSave()), 20000); await warte(500); await bild('spiel'); const [, c] = await beenden(); ok('Beenden aus dem Spiel', c === 0, 'Ende-Code ' + c);
  await start(); ok('Spielstand nach Neustart da', await p.evaluate(() => window.NWO.save.hasSave() && !document.querySelector('[data-a=cont]').disabled)); await p.click('[data-a=cont]'); ok('Fortsetzen lädt den Abschnitt', await bis(() => p.evaluate(() => window.NWO.mode === 'play' && !!window.NWO.level), 120000)); await beenden();
}
if (heim) fs.rmSync(heim, { recursive: true, force: true });
console.log([...new Set(errs)].slice(0, 6).join('\n') || 'keine Fehlermeldungen', `· ${bad} Fehler · ${((Date.now() - T0) / 1000).toFixed(0)} s`); process.exit(bad || errs.length ? 1 : 0);
