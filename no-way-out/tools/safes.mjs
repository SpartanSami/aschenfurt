// Prüft die freiwilligen Tresore: Hinweisdokumente und Tresor wie ein Spieler anwählbar, falscher Code bleibt zu, richtiger Code öffnet,
// Inhalt landet im Inventar, alle fünf zusammen schalten den Erfolg frei.  node tools/safes.mjs [ch1 ch1b …] [--bilder]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), only = process.argv.slice(2).filter((a) => !a.startsWith('--')), bilder = process.argv.includes('--bilder');
const PLAN = [
  { ch: 'ch1', safe: 'safe_ch1', code: '1709', docs: ['doc_wach', 'doc_karte'] },
  { ch: 'ch1b', safe: 'safe_ch1b', code: '0326', docs: ['doc_patho', 'doc_fach9'] },
  { ch: 'ch2', safe: 'safe_ch2', code: '1974', docs: ['doc_zettel2', 'doc_fest'] },
  { ch: 'ch3b', safe: 'safe_ch3b', code: '2408', docs: ['d3b_tresor'] },
  { ch: 'ch4b', safe: 'safe_ch4b', code: '1280', docs: ['doc_cafe'] },
].filter((p) => !only.length || only.includes(p.ch));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const pg = await b.newPage({ viewport: { width: bilder ? 640 : 320, height: bilder ? 360 : 180 } }); const errs = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await pg.addInitScript(() => localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: 'low' })));
await pg.goto(`http://localhost:${srv.address().port}/index.html?debug`); await pg.waitForFunction(() => window.NWO);
let ok = true; const say = (l, v) => { if (!v) ok = false; console.log((v ? 'OK   ' : 'FEHLT ') + l); };
for (const p of PLAN) {
  await pg.evaluate((c) => { const g = window.NWO; g.godMode = g.godInvisible = g.noAutoPause = true; g.startChapter(c); }, p.ch);
  await pg.waitForFunction((c) => window.NWO.mode === 'play' && window.NWO.chapter.id === c && window.NWO.level, p.ch, { timeout: 90000 });
  const res = await pg.evaluate(async (p) => {
    const g = window.NWO, fire = g.story.fire, out = {}; g.story.queue && (g.story.queue.length = 0); for (const z of [...g.zombies]) z.pos.set(1.5, z.pos.y, 1.5);
    for (const l of Object.keys(g.level.lights.power || {})) g.level.lights.setPower(l, true);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // Standpunkte rund um das Ziel ausprobieren: begehbar, nah genug, freier Blick
    const look = (ia) => {
      for (const d of [0.75, 1.0, 1.2]) for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2, x = ia.pos.x + Math.sin(a) * d, z = ia.pos.z + Math.cos(a) * d, G = g.level.grid, v = G.get(Math.floor(x), Math.floor(z)); if (!(v & 2) || (v & 1) || (v & 8 && !(v & 256))) continue;
        let frei = true; for (const c of g.level.collidersNear(x, z, 1)) { if (c.door || c.y1 < G.heightAt(x, z) + 0.3) continue; const dx = x - c.cx, dz = z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos; if (Math.abs(lx) <= c.hx + 0.26 && Math.abs(lz) <= c.hz + 0.26) frei = false; } if (!frei) continue;
        g.player.spawn(x, z, 0); const pl = g.player, dx = ia.pos.x - pl.pos.x, dz = ia.pos.z - pl.pos.z; pl.yaw = Math.atan2(-dx, -dz); pl.pitch = Math.max(-1.45, Math.min(1.45, Math.atan2(ia.pos.y - (pl.pos.y + pl.eyeHeight), Math.hypot(dx, dz)))); pl.updateCamera(0); g.camera.updateMatrixWorld(true);
        const t = g.player._findTarget(); if (t === ia) return [+x.toFixed(2), +z.toFixed(2)];
      }
      return null;
    };
    const ias = () => g.level.interacts;
    for (const id of p.docs) { const ia = ias().find((o) => o.id === id); out[id] = ia ? look(ia) : 'fehlt'; if (Array.isArray(out[id])) { g.player._doInteract(ia); await wait(250); out[id + '_offen'] = g.docs.isOpen(); g.docs.close(); await wait(150); } }
    const s = ias().find((o) => o.id === p.safe); out.safe = s ? look(s) : 'fehlt'; if (!Array.isArray(out.safe)) return out;
    const inv = () => JSON.stringify([g.inventory.serialize(), g.weapon.mag + g.weapon.reserve]), vorher = inv();
    const tippen = async (code) => { g.player._doInteract(s); for (let i = 0; i < 20 && g.modal !== 'keypad'; i++) await wait(100); const auf = g.modal === 'keypad'; if (auf) { g.keypad.type(code); await wait(1200); } return auf; };
    out.feld = await tippen('9999'); out.falsch_zu = !g.state.flags['safe:' + p.safe]; if (g.modal === 'keypad') { g.keypad.close ? g.keypad.close() : 0; await wait(500); }
    for (let i = 0; i < 20 && g.modal; i++) await wait(150);
    out.feld2 = await tippen(p.code); for (let i = 0; i < 60 && !(g.state.flags['safe:' + p.safe] && inv() !== vorher); i++) await wait(150);
    out.offen = !!g.state.flags['safe:' + p.safe]; out.inhalt = inv() !== vorher; void fire; return out;
  }, p);
  if (bilder) await pg.screenshot({ path: `${root}/tools/out/safe_${p.ch}.png` });
  console.log(`== ${p.ch}`, JSON.stringify(res)); for (const d of p.docs) say(`${p.ch}: ${d} lesbar`, res[d + '_offen']); say(`${p.ch}: falscher Code bleibt zu`, res.feld && res.falsch_zu); say(`${p.ch}: richtiger Code öffnet`, res.offen); say(`${p.ch}: Inhalt im Inventar`, res.inhalt);
}
if (PLAN.length === 5) say('Erfolg „Panzerknacker“', await pg.evaluate(() => window.NWO.ach.has ? window.NWO.ach.has('codes') : JSON.stringify(localStorage).includes('codes')));
if (errs.length) console.log('Konsolenfehler:', [...new Set(errs)].slice(0, 5).join('\n')); console.log(ok && !errs.length ? 'ERGEBNIS: OK' : 'ERGEBNIS: PROBLEME'); await b.close(); srv.close(); process.exit(ok ? 0 : 1);
