// Render-Last je Abschnitt: Zeichenaufrufe und Dreiecke eines ganzen Bildes (alle Durchgänge) an typischen Stellen.
// node tools/labor/last.mjs [qualität] [kapitel,kapitel]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), q = process.argv[2] || 'medium';
const P = { ch1: [[12, 15.5, -1.57], [30, 15.5, 1.57]], ch1b: [null], ch2: [[27, 31.5, -1.57], [60, 27, 0]], ch2b: [[8, 26.5, -1.57], [43.6, 20.5, -1.57]], ch2c: [[43, 24, -1.2]], ch3: [[5, 31.5, -1.57]], ch3b: [[10.2, 29.4, 0]], ch4: [[26, 22.5, -1.57]], ch4b: [[20, 20, -1.57]], ch5: [[15.5, 91, 0], [31, 43, 0]] };
const list = (process.argv[3] || Object.keys(P).join(',')).split(','), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const srv = http.createServer((a, r) => { const p = path.join(root, decodeURIComponent(a.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }); await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 192, height: 108 } });
await pg.addInitScript((s) => { localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: s, v2: true })); window.requestAnimationFrame = () => 0; }, q);   // nur auf Abruf zeichnen
await pg.goto(`http://localhost:${srv.address().port}/index.html?debug`); await pg.waitForFunction(() => window.NWO, null, { polling: 100 });
for (const ch of list) {
  const r = await pg.evaluate(async ([c, pos]) => {
    const g = window.NWO, R = g.renderer.r; g.noAutoPause = true; g.godMode = true; await g.newGame('normal'); await g.loadChapter(c, 'start', null); g.story.fire = () => {}; const out = [];
    for (const p of pos) { if (p) g.player.spawn(p[0], p[1], p[2]); g.fx.fade = 0; g.simulate(0.4); g.render(0); R.info.autoReset = false; R.info.reset(); g.render(0); out.push([R.info.render.calls, Math.round(R.info.render.triangles / 1000)]); R.info.autoReset = true; }
    return [out, R.info.memory.geometries, R.info.memory.textures];
  }, [ch, P[ch]]);
  console.log(ch.padEnd(5), r[0].map((x) => `${x[0]} Aufrufe, ${x[1]}k Dreiecke`).join(' | '), `· ${r[1]} Geometrien, ${r[2]} Texturen`);
}
await b.close(); srv.close();
