// Speicher über mehrere Abschnitte hinweg, wie im echten Spiel (ohne Debug, mit Shader-Vorarbeit beim Laden):
// node tools/labor/kette.mjs [qualität] [kapitel,…] [--datei] [--handy]   → je Abschnitt Ladezeit, JS-Speicher, Texturen, Arbeitsspeicher der Prozesse
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
const datei = process.argv.includes('--datei'), handy = process.argv.includes('--handy') ? { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36', hasTouch: true, isMobile: true } : {}, root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), [q = 'high', liste = 'ch1,ch1b,ch2,ch2b,ch2c,ch3,ch3b,ch4,ch4b,ch5'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const srv = http.createServer((a, r) => { const p = path.join(root, decodeURIComponent(a.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }); await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 480, height: 270 }, ...handy }), errs = []; pg.on('pageerror', (e) => errs.push(e.message));
await pg.addInitScript((s) => localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: s, v2: true })), q);
// Belegter Grafikspeicher: alle Textur-Anforderungen mitzählen (Breite × Höhe × Bytes, mit Verkleinerungsstufen)
await pg.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, bound = new Map(), mem = window.__tex = new Map(); let unit = 0;
  const B = { 0x8058: 4, 0x8C43: 4, 0x8229: 1, 0x822B: 2, 0x881A: 8, 0x8C3A: 4, 0x81A6: 4, 0x88F0: 4, 0x8CAC: 4, 0x822D: 2, 0x822F: 4, 0x1908: 4, 0x1903: 1 };
  const wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { f(a); return o.apply(this, a); }; };
  wrap('activeTexture', (a) => { unit = a[0]; }); wrap('bindTexture', (a) => bound.set(unit + ':' + a[0], a[1])); wrap('deleteTexture', (a) => mem.delete(a[0]));
  wrap('texStorage2D', (a) => { const t = bound.get(unit + ':' + a[0]); if (t) mem.set(t, [a[3], a[4], a[3] * a[4] * (B[a[2]] || 4) * (a[1] > 1 ? 1.333 : 1) * (a[0] === 0x8513 ? 6 : 1)]); });
  wrap('texImage2D', (a) => { if (a[1] !== 0 || a.length < 9) return; const t = bound.get(unit + ':' + a[0]); if (t) mem.set(t, [a[3], a[4], a[3] * a[4] * (B[a[2]] || 4)]); });
});
const rss = () => { const all = execSync('ps -eo pid,ppid,rss,args').toString().split('\n').map((l) => l.trim().split(/\s+/)), kids = new Set([String(process.pid)]); for (let i = 0; i < 6; i++) for (const p of all) if (kids.has(p[1])) kids.add(p[0]); const s = { Seite: 0, Grafik: 0 }; for (const p of all) if (kids.has(p[0])) { const a = p.join(' '); if (/type=renderer/.test(a)) s.Seite += +p[2]; else if (/type=gpu/.test(a)) s.Grafik += +p[2]; } return Object.entries(s).map(([k, v]) => `${k} ${Math.round(v / 1024)} MB`).join(', '); };
await pg.goto(datei ? 'file://' + path.join(root, 'NoWayOut.html') : `http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.NWO); const cdp = await pg.context().newCDPSession(pg); console.log('Start ·', rss());
for (const ch of liste.split(',')) {
  const t = Date.now(); await pg.evaluate((c) => { const g = window.NWO; g.noAutoPause = true; g.godMode = true; g.startChapter(c); }, ch); await pg.waitForFunction(() => window.NWO.mode === 'play', null, { timeout: 120000 }); const tl = Date.now() - t; await pg.waitForTimeout(1500);
  await cdp.send('HeapProfiler.collectGarbage'); const m = await pg.evaluate(() => { const r = window.NWO.renderer.r.info; const by = {}; let sum = 0; for (const [w, h, b] of window.__tex.values()) { sum += b; const k = Math.max(w, h) >= 2048 ? '2048+' : Math.max(w, h) >= 1024 ? '1024' : Math.max(w, h) >= 512 ? '512' : 'kleiner'; (by[k] = by[k] || [0, 0])[0]++; by[k][1] += b / 1e6; } return [Math.round(performance.memory.usedJSHeapSize / 1e6), r.memory.geometries, r.memory.textures, r.programs.length, Math.round(sum / 1e6), Object.entries(by).map(([k, v]) => `${k}: ${v[0]}/${Math.round(v[1])}`).join(' ')]; });
  console.log(`${ch.padEnd(5)} ${(tl / 1000).toFixed(1).padStart(5)} s · JS ${m[0]} MB · ${m[1]} Geometrien, ${m[2]} Texturen = ${m[4]} MB (${m[5]}), ${m[3]} Shader · Arbeitsspeicher: ${rss()}`);
}
console.log(errs.join('\n') || 'keine Fehler'); await b.close(); srv.close();
