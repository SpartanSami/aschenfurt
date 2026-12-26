// Titelbild und Menüs am PC prüfen: node tools/labor/titel.mjs [ordner] [breite] [höhe] [qualität] [--datei]
// Titelbild erscheint → Einstellungen, Kapitelauswahl mit Standbildern → Abschnitt starten → zurück → Titelbild ist wieder da;
// zuletzt: auf einem zu langsamen Rechner schaltet es sich selbst ab. --datei prüft die ausgelieferte NoWayOut.html.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const datei = process.argv.includes('--datei'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), [out = 'tools/out/titel', w = '1280', h = '720', q = 'medium'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg' }; fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((a, r) => { const p = path.join(root, decodeURIComponent(a.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }); await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), pg = await b.newPage({ viewport: { width: +w, height: +h } }), errs = []; let bad = 0;
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
const ok = (n, c, x = '') => { if (!c) bad++; console.log(`  ${c ? 'ok ' : 'FEHLER'}  ${n}${x ? ' · ' + x : ''}`); }, T0 = Date.now(), pic = (n) => pg.screenshot({ path: path.join(out, n + '.png'), timeout: 60000 });
await pg.addInitScript((s) => { localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: s, v2: true })); }, q);
await pg.goto(datei ? 'file://' + path.join(root, 'NoWayOut.html') : `http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.NWO);
const live = () => pg.waitForFunction(() => document.body.classList.contains('title-live'), null, { timeout: 40000 }).then(() => true, () => false);
await pg.evaluate(() => { const t = window.NWO.title; window.__s = 0; Object.defineProperty(t, 'slow', { configurable: true, get: () => window.__s, set() {} }); });   // Zeitmessung hier aussetzen: gerechnet wird ohne Grafikkarte
ok('Titelbild erscheint', await live(), ((Date.now() - T0) / 1000).toFixed(1) + ' s'); await pg.waitForTimeout(3500); await pic('titel');
await pg.evaluate(() => { for (const c of ['ch1b', 'ch2', 'ch2b', 'ch2c', 'ch3', 'ch3b', 'ch4', 'ch4b']) window.NWO.save.unlock(c); });
await pg.click('[data-a=settings]'); await pg.waitForTimeout(700); await pic('einstellungen'); await pg.evaluate(() => window.NWO.menu.showMain());
await pg.click('[data-a=chapters]'); await pg.waitForTimeout(1200); const cards = await pg.evaluate(async () => { const c = [...document.querySelectorAll('.chap')], u = c.map((e) => /url\(["']?([^"')]+)/.exec(e.querySelector('.pic').style.backgroundImage)?.[1]); const n = await Promise.all(u.map((x) => x ? new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = x; }) : -1)); return { n, locked: c.filter((e) => e.disabled).length }; });
ok('Kapitelauswahl: neun Standbilder geladen, der letzte Abschnitt gesperrt', cards.n.filter((x) => x > 600).length === 9 && cards.locked === 1, JSON.stringify(cards)); await pic('kapitel');
await pg.click('[data-c=ch1b]'); await pg.waitForFunction(() => document.querySelector('.loading.show'), null, { timeout: 10000 }); await pg.waitForTimeout(900); await pic('laden');
ok('Ladebild zeigt das Standbild des Abschnitts', await pg.evaluate(() => /url/.test(document.querySelector('.ld-pic').style.backgroundImage) && !document.body.classList.contains('title-live')));
ok('Abschnitt startet', await pg.waitForFunction(() => window.NWO.mode === 'play', null, { timeout: 90000 }).then(() => true, () => false)); await pg.waitForTimeout(1500);
await pg.evaluate(() => window.NWO.toMainMenu()); ok('Titelbild ist nach dem Spiel wieder da', await live()); await pg.waitForTimeout(2500); await pic('zurueck');
await pg.evaluate(() => { window.__s = 0.2; }); ok('schaltet sich auf zu langsamen Rechnern selbst ab', await pg.waitForFunction(() => window.NWO.title.off && !document.body.classList.contains('title-live'), null, { timeout: 40000 }).then(() => true, () => false));
const real = errs.filter((e) => !/GPU stall|swiftshader/i.test(e)); console.log(real.slice(0, 5).join('\n') || 'keine Fehlermeldungen', `· ${bad} Fehler · ${((Date.now() - T0) / 1000).toFixed(0)} s`); await b.close(); srv.close(); process.exit(bad || real.length ? 1 : 0);
