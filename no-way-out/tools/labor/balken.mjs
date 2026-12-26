// Sucht überlaufende Menüseiten (sichtbare Scrollbalken unter Windows): node tools/labor/balken.mjs [breitexhöhe …]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage(); let bad = 0;
await pg.setViewportSize({ width: 1280, height: 720 }); await pg.goto(`http://localhost:${srv.address().port}/index.html?debug`); await pg.waitForFunction(() => window.NWO);
const seiten = { Hauptmenü: 'm.showMain()', 'Neues Spiel': 'm.showDifficulty()', Schwierigkeit: 'm.showDifficultySetting(()=>{})', Kapitel: 'm.showChapters()', Enden: 'm.showEndings()', Erfolge: 'm.showAchievements()', Mitwirkende: 'm.showCredits()', Verlassen: 'm.showQuit()', ...Object.fromEntries(['ctrl', 'pad', 'gfx', 'audio', 'acc'].map((t) => ['Einstellungen ' + t, `m._tabId='${t}';m.showSettings(()=>{})`])), Pause: 'm.showPause()', Tod: "m.showDeath('')" };
for (const g of process.argv.slice(2).length ? process.argv.slice(2) : ['1920x1080', '1536x864', '1366x768', '1280x720', '800x450']) {
  const [width, height] = g.split('x').map(Number); await pg.setViewportSize({ width, height }); await pg.waitForTimeout(150); const f = [];
  for (const [n, js] of Object.entries(seiten)) {
    const r = await pg.evaluate((js) => { const m = window.NWO.menu; try { eval(js); } catch (e) { return ['FEHLT ' + e.message]; } const o = []; for (const e of [document.documentElement, document.body, ...document.querySelectorAll('#app, #ui, #ui *')]) { const c = getComputedStyle(e); if (c.display === 'none' || !e.clientWidth) continue; const quer = e.scrollWidth - e.clientWidth, hoch = e.scrollHeight - e.clientHeight, rolltX = /auto|scroll/.test(c.overflowX) || e === document.documentElement, rolltY = /auto|scroll/.test(c.overflowY) || e === document.documentElement; if (quer > 0 && rolltX) o.push(`quer ${quer}px ${e.tagName}.${e.className}`); if (hoch > 0 && rolltY) o.push(`hoch ${hoch}px ${e.tagName}.${e.className}`); } return o; }, js);
    const q = r.filter((x) => !/^hoch/.test(x) || (/DIV\.menu/.test(x) && parseInt(x.slice(5), 10) < 12)); if (q.length) bad++; if (r.length) f.push(`${n}: ${r.join(' | ')}`);
  }
  console.log(`${g}: ${f.length ? '\n   ' + f.join('\n   ') : 'keine Balken'}`);
}
await b.close(); srv.close(); console.log(bad ? `${bad} Seiten mit unnötigen Balken` : 'ERGEBNIS OK'); process.exit(bad ? 1 : 0);
