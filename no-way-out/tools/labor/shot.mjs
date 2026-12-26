// node shot.mjs <prefix> '<json {kapitel:[ansichten]}>'  – ein Browser, Bilder nur auf Abruf gerechnet
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('/opt/node22/lib/node_modules/playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.env.ROOT || '/home/user/aschenfurt/no-way-out', [prefix, json] = process.argv.slice(2), plan = JSON.parse(json), T0 = Date.now(), t = () => ((Date.now() - T0) / 1000).toFixed(1) + ' s';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const W = +(process.env.W || 800), H = +(process.env.H || 450), Q = process.env.Q || 'medium', pg = await b.newPage({ viewport: { width: W, height: H } }), logs = [];
await pg.addInitScript((q) => { try { localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: q, v2: true })); } catch (e) {} const raf = window.requestAnimationFrame.bind(window); let q0 = []; window.__free = true; window.requestAnimationFrame = (f) => { if (window.__free) return raf(f); q0.push(f); return 0; }; window.__step = (n = 1) => { for (let i = 0; i < n; i++) { const l = q0; q0 = []; for (const f of l) f(performance.now()); } return q0.length; }; window.__resume = () => { window.__free = true; const l = q0; q0 = []; for (const f of l) raf(f); }; }, Q);
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); }); pg.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message + '\n' + e.stack));
await pg.goto(`http://localhost:${srv.address().port}/index.html${process.env.DEBUG ? '?debug' : ''}`); await pg.waitForFunction(() => window.NWO); if (process.env.HUD !== '1') await pg.addStyleTag({ content: '#ui{visibility:hidden!important}' });
for (const [ch, views] of Object.entries(plan)) {
  const t1 = Date.now(); await pg.evaluate((c) => { window.__resume(); window.NWO.startChapter(c); }, ch); await pg.waitForFunction(() => window.NWO.mode === 'play' && window.NWO.level, null, { timeout: 90000 }); const tl = Date.now() - t1; await pg.evaluate(() => { window.__free = false; }); await pg.waitForTimeout(150);
  let i = 0; const ts = [];
  for (const v of views) {
    const t2 = Date.now();
    const r = await pg.evaluate((v) => { const g = window.NWO; g.fx.fade = 0; g.fx.fadeTo(0, 0.01); if (v.x !== undefined) g.player.spawn(v.x, v.z, v.yaw || 0); if (v.pitch !== undefined) g.player.pitch = v.pitch; if (v.flash !== undefined) { g.player.flashlight = !!v.flash; g.hands.setFlashlight(!!v.flash); } let r = null; if (v.js) r = eval(v.js); window.__step(v.n || 4); const im = v.dom || v.shot === false ? null : g.canvas.toDataURL('image/png'); return [r ?? null, im]; }, { ...v, dom: v.dom || process.env.HUD === '1' });
    if (r[0] !== null) console.log('  JS', ch, i, JSON.stringify(r[0]).slice(0, 1500)); const fn = `${process.env.OUT || root + '/tools/out'}/${prefix}_${ch}_${i}.png`; if (r[1]) fs.writeFileSync(fn, Buffer.from(r[1].slice(22), 'base64')); else if (v.shot !== false) await pg.screenshot({ path: fn, timeout: 180000 }); ts.push(Date.now() - t2); i++;
  }
  const info = await pg.evaluate(() => { const r = window.NWO.renderer.r.info; return `${r.render.calls} Aufrufe, ${Math.round(r.render.triangles / 1000)}k Dreiecke, ${r.programs.length} Programme, ${r.memory.geometries} Geo, ${r.memory.textures} Tex`; }); console.log(`${ch}: geladen ${(tl / 1000).toFixed(1)} s, Bilder ${ts.map((x) => (x / 1000).toFixed(1)).join('/')} s · ${info} · ${t()}`);
}
const u = [...new Set(logs.filter((l) => !/GPU stall|useProgram/.test(l)).map((l) => l.slice(0, 600)))]; if (u.length) console.log(u.slice(0, 5).join('\n')); await b.close(); srv.close();
