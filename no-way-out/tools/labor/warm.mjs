// node tools/labor/warm.mjs <kapitel> <qualität> <bild.png> – prüft das Vorab-Übersetzen: Wie viele Shader entstehen
// im Ladebildschirm, wie viele kommen danach beim Umsehen noch dazu? (Start ohne ?debug, wie beim Spieler)
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), [ch = 'ch1', q = 'medium', img] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const srv = http.createServer((a, r) => { const p = path.join(root, decodeURIComponent(a.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' || /übersprungen/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await pg.addInitScript((x) => { localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: x, v2: true })); const raf = window.requestAnimationFrame.bind(window); let held = []; window.__hold = false; window.requestAnimationFrame = (f) => window.__hold ? (held.push(f), 0) : raf(f); window.__go = () => { const l = held; held = []; l.forEach((f) => raf(f)); }; }, q);
await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.NWO);
const t0 = Date.now();
await pg.evaluate((c) => { const g = window.NWO; g.noAutoPause = true; g.renderer.noAdapt = true; window.__log = []; const ls = g.menu.loadStep.bind(g.menu), p0 = performance.now(); g.menu.loadStep = (t, k) => { ls(t, k); window.__log.push([Math.round(performance.now() - p0), t, Math.round(k * 100), g.renderer.r.info.programs.length]); }; g.startChapter(c); }, ch);
if (img) { await pg.waitForFunction(() => window.__log.some((l) => l[2] >= 46), null, { timeout: 200000, polling: 200 }); await pg.screenshot({ path: img, timeout: 90000 }); }
await pg.waitForFunction(() => window.NWO.mode === 'play', null, { timeout: 300000, polling: 200 });
console.log('Ladezeit', ((Date.now() - t0) / 1000).toFixed(1), 's'); const log = await pg.evaluate(() => window.__log); const seen = new Set(); for (const l of log) { const k = l[1]; if (!seen.has(k) || l === log.at(-1)) console.log(' ', l.join(' | ')); seen.add(k); }
const res = await pg.evaluate(async () => {
  window.__hold = true; const g = window.NWO, R = g.renderer.r, out = [], names = () => new Set(R.info.programs.map((p) => p.cacheKey)); g.story.fire = () => {}; await new Promise((ok) => setTimeout(ok, 50));
  let base = names(); out.push(['nach dem Laden', base.size]); const p = g.player, x = p.pos.x, z = p.pos.z;
  for (const [lab, f] of [['Blick 1', () => { p.yaw += 1.6; }], ['Blick 2', () => { p.yaw += 1.6; }], ['Lampe um', () => { p.flashlight = !p.flashlight; }], ['Blick 3', () => { p.yaw += 1.6; }]]) { f(); g.update(1 / 30); const t = performance.now(); g.render(1 / 30); const n = names(), neu = R.info.programs.filter((q) => !base.has(q.cacheKey)).map((q) => q.name); out.push([lab, 'neu ' + neu.length, neu.slice(0, 8).join(','), Math.round(performance.now() - t) + ' ms']); base = n; await new Promise((ok) => setTimeout(ok, 0)); }
  return out;
});
for (const r of res) console.log(r.join(' | ')); console.log('Fehler:', errs.length ? [...new Set(errs)].slice(0, 5).join('\n') : 'keine'); await b.close(); srv.close();
