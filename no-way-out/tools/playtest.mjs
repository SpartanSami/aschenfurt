// Automatischer Durchspieltest: steuert Sami per Autopilot durch ein Kapitel (echte Bewegung, Kollision,
// Türen, Skripte, Checkpoints) und meldet Fehler, Feststecken und fehlende Story-Fortschritte.
// node tools/playtest.mjs <chapter|all> [--god] [--shots] [--ab=<Schritt>] [--bis=<Schritt>]  (--ab: ab dem letzten Speicherpunkt vor dem Schritt; NOSNAP=1: Speicherpunkte nicht mitschreiben; --js="…": statt der Route einen eigenen Schritt ausführen)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { ROUTES } from './routes.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const which = args[0] || 'ch1';
const shots = args.includes('--shots');
const srv = http.createServer((req, res) => { const p = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.mp3') ? 'audio/mpeg' : 'text/html' }); fs.createReadStream(p).pipe(res); }).listen(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
await page.addInitScript(() => localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: 'low', difficulty: 'normal' })));
await page.addInitScript(() => window.addEventListener('unhandledrejection', (e) => e.reason?.name !== 'Cancelled' && console.error('UNHANDLED ' + (e.reason && e.reason.stack || e.reason))));
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); if (m.text().startsWith('[AUTO]')) console.log(m.text()); });
await page.goto(`http://localhost:${srv.address().port}/index.html?debug`);
await page.waitForTimeout(400);

// Autopilot im Browser
await page.evaluate(() => {
  const A = window.AUTO = {};
  const g = () => window.NWO;
  A.log = (...a) => console.log('[AUTO] ' + a.join(' '));
  A.walkable = (x, y) => {
    const G = g().level.grid; const v = G.get(x, y);
    if (!(v & 2) || (v & 1) || (v & 32)) return false;
    if ((v & 8) && !(v & 256)) return false;
    if (v & 1024) { const d = g().level.doors.find((dd) => dd.x === x && dd.y === y); if (!d || d.locked) return false; }
    // dünne Requisiten ohne Rastermarkierung ebenfalls meiden
    for (const c of g().level.collidersNear(x + 0.5, y + 0.5, 1)) {
      if (c.door || c.y1 < 0.3) continue;
      const dx = x + 0.5 - c.cx, dz = y + 0.5 - c.cz;
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      if (Math.abs(lx) <= c.hx + 0.3 && Math.abs(lz) <= c.hz + 0.3 && !c.vault) return false;
    }
    return true;
  };
  A.path = (x, z) => {
    const G = g().level.grid; const save = G.aiWalkable;
    G.aiWalkable = (cx, cy) => A.walkable(cx, cy);
    const save2 = G.aiStepCost, near = A.fight ? g().zombies.filter((z) => z.alive && !z.dead).map((z) => [z.pos.x, z.pos.z, z.def.type === 'koloss' ? 2.6 : 1.5]) : null;   // Bögen um Gegner laufen
    G.aiStepCost = function (ax, ay, bx, by) { if (!A.walkable(bx, by)) return Infinity; const dx = bx - ax, dy = by - ay; const ha = this.edgeHeight(ax, ay, dx, dy), hb = this.edgeHeight(bx, by, -dx, -dy); if (hb - ha > 1.3) return Infinity; let c = 1; if (this.f[this.idx(bx, by)] & 256) c += 6; if (hb - ha > 0.45) c += 8; if (near) for (const n of near) { const e = Math.hypot(bx + 0.5 - n[0], by + 0.5 - n[1]); if (e < n[2]) c += 14 * (1 - e / n[2]) + 3; } return c; };
    const p = G.findPath(g().player.pos.x, g().player.pos.z, x, z, 20000);
    G.aiWalkable = save; G.aiStepCost = save2;
    return p;
  };
  // Läuft zu (x,z). Gibt true/false zurück.
  A.goto = async (x, z, o = {}) => {
    const game = g(), p = game.player, G = game.level.grid;
    if (p.mode === 'dead' || game.mode === 'dead') throw new Error('TOT');
    let path = A.path(x, z);
    if (A.fight && path && !o.sprint && !o.loot) { await A.loot(path); path = A.path(x, z); }
    if (!path) { A.log('KEIN PFAD nach', x, z, 'von', p.pos.x.toFixed(1), p.pos.z.toFixed(1)); return false; }
    let i = 1, t = 0, lastProg = 0, best = 1e9;
    const sprint = !!o.sprint;
    const ok = await game.simulateAsync(o.timeout || 120, 1 / 30, (gm) => {
      A.tick();
      if (gm.mode !== 'play') return;
      if (p.mode !== 'normal') { gm.keyUp('KeyW'); return; }
      if (A.fight && A.defend(gm, sprint ? 2.2 : 9, sprint && path[Math.min(i + 2, path.length - 1)])) { gm.keyUp('KeyW'); gm.keyUp('ShiftLeft'); lastProg = t; return; }   // auf der Flucht wird gerannt, nur wer im Weg steht, wird beschossen
      t += 1 / 30;
      const wp = i < path.length ? { x: path[i].x + 0.5, z: path[i].y + 0.5 } : { x, z };
      if (i >= path.length - 1) { wp.x = x; wp.z = z; }
      const d = Math.hypot(wp.x - p.pos.x, wp.z - p.pos.z);
      if (d < 0.35 && i < path.length - 1) { i++; }
      const fd = Math.hypot(x - p.pos.x, z - p.pos.z);
      if (fd < 0.45) { gm.keyUp('KeyW'); gm.keyUp('ShiftLeft'); return 'stop'; }
      if (fd < best - 0.2) { best = fd; lastProg = t; }
      if (t - lastProg > 6) {
        const nah = (l, r) => l.filter((q) => q.pos && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < r).map((q) => `${q.id || q.def?.type || '?'}(${q.state || q.mode || ''} ${(q.pos.x - p.pos.x).toFixed(2)}/${(q.pos.z - p.pos.z).toFixed(2)})`).join(' ');
        A.log('  im Weg: Gegner', nah(gm.zombies.filter((q) => q.alive && !q.dead), 1.6) || '-', '| Personen', nah([...(gm.npcs || []), gm.companion].filter(Boolean), 1.6) || '-', '| Körper', [...gm.level.collidersNear(p.pos.x, p.pos.z, 0.7)].filter((c) => c.enabled !== false).filter((c) => { const dx = p.pos.x - c.cx, dz = p.pos.z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos; return Math.abs(lx) < c.hx + 0.6 && Math.abs(lz) < c.hz + 0.6; }).map((c) => `${c.door ? 'Tür' : c.type || c.name || 'Ding'}@${c.cx.toFixed(2)},${c.cz.toFixed(2)} ${c.hx.toFixed(2)}x${c.hz.toFixed(2)} y${c.y0?.toFixed(2)}-${c.y1?.toFixed(2)}`).join(' ') || '-');
        A.log('FESTGESTECKT bei', p.pos.x.toFixed(2), p.pos.z.toFixed(2), 'Ziel', x, z, '| Modus', p.mode, 'Handy', gm.phone.open, 'Anruf', !!gm.phone.inCall, 'Dok', gm.docs.isOpen(), 'Heilen', !!p.heal, 'Zelle vorn', G.get(Math.floor(wp.x), Math.floor(wp.z)), 'Wegpunkt', wp.x.toFixed(1), wp.z.toFixed(1), 'Türen', gm.level.doors.filter((d) => Math.hypot(d.center.x - p.pos.x, d.center.z - p.pos.z) < 2.5).map((d) => d.id + ':' + (d.locked ? 'zu+verriegelt' : d.isShut() ? 'zu' : 'offen')).join(',')); A.stuck = true; gm.keyUp('KeyW'); return 'stop'; }
      // lokales Ausweichen bei Hängern
      gm.input.keys.delete('KeyA'); gm.input.keys.delete('KeyD');
      if (t - lastProg > 1.2) { const side = Math.floor((t - lastProg) / 0.8) % 2 ? 'KeyA' : 'KeyD'; gm.input.keys.add(side); }
      p.yaw = Math.atan2(-(wp.x - p.pos.x), -(wp.z - p.pos.z)); p.pitch = 0;
      // Türen öffnen
      for (const door of gm.level.doors) {
        if (o.noDoors) break;                       // z. B. direkt nach dem bewussten Schließen einer Tür
        if (!door.isShut() || door.locked) continue;
        if (Math.hypot(door.center.x - p.pos.x, door.center.z - p.pos.z) < 1.4) door.open(p.pos);
      }
      // Klettern
      const ci = Math.floor(p.pos.x - Math.sin(p.yaw) * 0.8), cj = Math.floor(p.pos.z - Math.cos(p.yaw) * 0.8);
      if (G.has(ci, cj, 256) || G.heightAt(p.pos.x - Math.sin(p.yaw) * 0.7, p.pos.z - Math.cos(p.yaw) * 0.7) - p.pos.y > 0.45) { if (Math.random() < 0.2) gm.tap('Space'); }
      gm.input.keys.add('KeyW');
      if (sprint) gm.input.keys.add('ShiftLeft');
    });
    game.keyUp('KeyW'); game.keyUp('ShiftLeft'); game.keyUp('KeyA'); game.keyUp('KeyD');
    const fd = Math.hypot(x - p.pos.x, z - p.pos.z);
    if (fd > 0.8) { A.log('Ziel nicht erreicht', x, z, 'Abstand', fd.toFixed(2)); return false; }
    return true;
  };
  // Leuchtende Fundstücke am Wegrand nimmt ein Mensch mit, solange ihn niemand bedrängt
  A.skip = new Set();
  A.loot = async (path) => {
    const G = g().level.grid, near = (i) => { for (let k = 0; k < path.length; k++) { const a = path[k].x + 0.5, b = path[k].y + 0.5; if (Math.hypot(i.pos.x - a, i.pos.z - b) < 2.6 && G.los(a, b, i.pos.x, i.pos.z)) return k; } return -1; };
    const list = g().level.items.filter((i) => i.alive && !A.skip.has(i.pid) && ['ammo', 'bandage', 'medkit', 'pills'].includes(i.type)).map((i) => [near(i), i]).filter((e) => e[0] >= 0).sort((a, b) => a[0] - b[0]);
    for (const [, it] of list) {
      const gm = g(), p = gm.player;
      if (gm.mode !== 'play' || p.mode !== 'normal' || gm.zombies.some((z) => z.alive && ['chase', 'attack', 'alert', 'search'].includes(z.state) && Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 12)) return;
      if (it.pos.y < p.pos.y - 3 || it.pos.y > p.pos.y + 3) continue;
      A.skip.add(it.pid); let best = null;   // nächste begehbare Zelle am Fundstück
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const cx = Math.floor(it.pos.x) + a, cz = Math.floor(it.pos.z) + b; if (!A.walkable(cx, cz)) continue; const q = A.path(cx + 0.5, cz + 0.5); const e = Math.hypot(cx + 0.5 - it.pos.x, cz + 0.5 - it.pos.z); if (q && (!best || e < best[3])) best = [cx + 0.5, cz + 0.5, q.length, e]; }
      if (!best || best[2] > path.length + 8 || !(await A.goto(best[0], best[1], { loot: true, timeout: 40 }))) { A.log('Fund ausgelassen', it.id, best ? 'Weg ' + best[2] + ' von ' + path.length : 'kein Weg'); continue; }
      if (!it.alive) { A.looted = (A.looted || 0) + 1; continue; }   // beim Darüberlaufen eingesteckt
      A.aim(it.pos); const t = p._findTarget(); if (t && t.kind === 'item') { p._doInteract(t); A.looted = (A.looted || 0) + 1; } else A.log('Fund nicht erreichbar', it.id, 'im Blick', t ? t.id || t.kind : 'nichts');
      await gm.simulateAsync(0.3, 1 / 30, () => A.tick());
    }
  };
  A.tick = () => { const gm = g(); if (gm.phone.incoming && Math.random() < 0.3) gm.tap('KeyE'); if (gm.docs.isOpen()) gm.docs.close(); if (gm.qte && Math.random() < 0.5) gm.tap(Math.random() < 0.5 ? 'KeyA' : 'KeyD'); if (gm.camView) gm.tap('KeyE'); if (gm.modal === 'choice' && gm.hud.choiceState) { const st = gm.hud.choiceState; gm.hud.choiceState = null; st.done(A.choicePick ? A.choicePick(st.options) : st.options[0].id); } };
  // Verteidigung wie ein geübter Mensch: Verfolger auf kurze Distanz anvisieren (mit Reaktionszeit und Zielfehler), schießen, sich verbinden
  A.shots = 0; A.minHp = 100; A._blind = new Map();
  A.glass = (ax, az, bx, bz) => { const G = g().level.grid, n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4); for (let i = 1; i < n; i++) if (G.has(Math.floor(ax + (bx - ax) * i / n), Math.floor(az + (bz - az) * i / n), 32)) return true; return false; };   // Panzerglas dazwischen: nicht schießen
  A.defend = (gm, range = 9, next = null) => {
    const p = gm.player, w = gm.weapon; A.minHp = Math.min(A.minHp, p.hp);
    let best = null, bd = range;
    for (const z of gm.zombies) { if (!z.alive || z.dead || z.def.protect || z.def.type === 'koloss' || (A._blind.get(z) || 0) > gm.time || !['chase', 'attack', 'alert', 'search'].includes(z.state)) continue; const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z); let rg = range; if (next) { const a = Math.atan2(z.pos.x - p.pos.x, z.pos.z - p.pos.z) - Math.atan2(next.x + 0.5 - p.pos.x, next.y + 0.5 - p.pos.z); if (Math.cos(a) > 0.8) rg = 7; } if (d < rg && (!best || d < bd) && gm.level.grid.los(p.pos.x, p.pos.z, z.pos.x, z.pos.z) && !A.glass(p.pos.x, p.pos.z, z.pos.x, z.pos.z)) { bd = d; best = z; } }
    if (best && bd > 4.5 && p.hp < 45 && !p.heal && ['medkit', 'bandage'].some((k) => gm.inventory.count(k) > 0)) { gm.input.keys.delete('KeyS'); gm.tap('KeyH'); return true; }
    if (best && w.has && (w.mag > 0 || w.reserve > 0) && !p.heal) {
      A._react = (A._react || 0) + 1 / 30;
      if (bd < 3.2 || (w.reloadT > 0 && bd < 5)) gm.input.keys.add('KeyS'); else gm.input.keys.delete('KeyS');   // rückwärts Abstand halten, vor allem beim Nachladen
      const kopf = bd < 7 && best.model.head ? best.model.head.children[0].getWorldPosition(best.pos.clone()) : null, tx = kopf ? kopf.x : best.pos.x, ty = kopf ? kopf.y : best.pos.y + (best.type.crawl ? 0.3 : 1.15), tz = kopf ? kopf.z : best.pos.z, e = 0.028 * Math.sin(gm.time * 2.3);   // nah auf den Kopf, weit auf die Brust, mit Zittern
      p.yaw = Math.atan2(-(tx - p.pos.x), -(tz - p.pos.z)) + e; p.pitch = Math.atan2(ty - (p.pos.y + p.eyeHeight), Math.hypot(tx - p.pos.x, tz - p.pos.z)) + e * 0.6;
      gm.input.keys.add('AimHold'); w.aimT = Math.min(1, A._react * 3);
      if (A._react > 0.45 && w.cool <= 0 && !w.reloading && (A._gap = (A._gap || 0) + 1 / 30) > 0.35) { const m = w.mag; p.updateCamera(0); gm.camera.updateMatrixWorld(true);
        // Steht etwas dazwischen (Geländer, Kiste, Pfeiler), wartet ein Mensch mit dem Schuss
        const o = gm.camera.position.clone(), dir = gm.camera.getWorldDirection(o.clone()); if (w._rayHit(o, dir, 30).t < Math.hypot(tx - o.x, ty - o.y, tz - o.z) - 0.45) { A._blind.set(best, gm.time + 1); A.blocked = (A.blocked || 0) + 1; return false; }
        w.fire(gm.input); if (w.mag < m) A.shots++; A._gap = 0; }
      return true;
    }
    A._react = 0; gm.input.keys.delete('KeyS'); gm.input.keys.delete('AimHold');
    if (!best && p.hp < 55 && !p.heal && gm.inventory && ['medkit', 'bandage'].some((k) => gm.inventory.count(k) > 0)) { gm.tap('KeyH'); return true; }
    return !!p.heal;
  };
  // Ausweichen: Wer bedrängt ist und nicht mehr schießen kann, rennt in eine freie Richtung, statt stehen zu bleiben
  A.evade = (gm) => {
    const p = gm.player, G = gm.level.grid, foes = gm.zombies.filter((z) => z.alive && !z.dead && ['chase', 'attack', 'alert', 'search'].includes(z.state)).map((z) => [z.pos.x, z.pos.z]);
    const dist = (x, z) => foes.reduce((m, f) => Math.min(m, Math.hypot(f[0] - x, f[1] - z)), 99), now = dist(p.pos.x, p.pos.z);
    const dry = !gm.weapon.has || (gm.weapon.mag === 0 && gm.weapon.reserve === 0), n = foes.filter((f) => Math.hypot(f[0] - p.pos.x, f[1] - p.pos.z) < 5).length;
    if (A._ev && (now > 8 || gm.time > A._ev.until)) { A._ev = null; gm.keyUp('KeyW'); gm.keyUp('ShiftLeft'); }
    if (!A._ev && now < 4.5 && (dry || n >= 3 || p.hp < 35)) {
      let b = null;
      for (let k = 0; k < 24; k++) {
        const a = Math.random() * 6.283, r = 6 + Math.random() * 9, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; if (!A.walkable(Math.floor(x), Math.floor(z))) continue;
        const path = A.path(x, z); if (!path || path.length > r * 2) continue;
        let c = Math.min(9, dist(x, z)); for (const q of path.slice(1, 8)) if (dist(q.x + 0.5, q.y + 0.5) < 1.6) c -= 3;
        if (!b || c > b.c) b = { c, path };
      }
      if (b && b.c > 2) { A._ev = { path: b.path, i: 1, until: gm.time + 5 }; A.evades = (A.evades || 0) + 1; }
    }
    if (!A._ev) return false;
    const e = A._ev, w = e.path[Math.min(e.i, e.path.length - 1)], dx = w.x + 0.5 - p.pos.x, dz = w.y + 0.5 - p.pos.z;
    if (Math.hypot(dx, dz) < 0.4 && ++e.i >= e.path.length) { A._ev = null; gm.keyUp('KeyW'); gm.keyUp('ShiftLeft'); return false; }
    gm.input.keys.delete('KeyS'); gm.input.keys.delete('AimHold'); p.yaw = Math.atan2(-dx, -dz); p.pitch = 0; gm.input.keys.add('KeyW'); gm.input.keys.add('ShiftLeft'); return true;
  };
  A.wait = (s) => g().simulateAsync(s, 1 / 30, (gm) => { A.tick(); if (A.fight && gm.mode === 'play' && gm.player.mode === 'normal') { if (!A.evade(gm)) A.defend(gm); } }).finally(() => { g().keyUp('KeyW'); g().keyUp('ShiftLeft'); });
  // Anvisieren wie ein Spieler: Blick auf den Punkt richten, dann muss die Zielsuche des Spiels genau dieses
  // Ziel liefern. So fallen Dinge auf, die ein Mensch gar nicht anwählen kann (zu weit, verdeckt, ausgenommen).
  A.aim = (pos) => {
    const gm = g(), p = gm.player;
    const dx = pos.x - p.pos.x, dz = pos.z - p.pos.z;
    p.yaw = Math.atan2(-dx, -dz);
    p.pitch = Math.max(-1.45, Math.min(1.45, Math.atan2(pos.y - (p.pos.y + p.eyeHeight), Math.hypot(dx, dz))));
    p.updateCamera(0); gm.camera.updateMatrixWorld(true);
  };
  A.interact = (id) => {
    const gm = g();
    const ia = gm.level.interacts.find((o) => o.id === id && (!o.enabled || o.enabled()));
    if (!ia) { A.log('Interaktion nicht verfügbar:', id); return false; }
    if (ia.item && !gm.inventory.canAdd(ia.item.type)) return true;   // Tasche voll: liegen lassen
    const d = Math.hypot(ia.pos.x - gm.player.pos.x, ia.pos.z - gm.player.pos.z);
    // Liegt ein anderer Gegenstand im Blick davor, nimmt ihn auch ein Mensch zuerst (bis zu drei Versuche)
    let t = null;
    for (let k = 0; k < 3; k++) {
      A.aim(ia.pos);
      t = gm.player._findTarget();
      if (t === ia) { gm.player._doInteract(ia); return true; }
      if (t && t.kind === 'item' && t !== ia) { gm.player._doInteract(t); if (gm.docs.isOpen()) gm.docs.close(); continue; }
      break;
    }
    A.log('FEHLER nicht anwählbar wie ein Spieler:', id, 'Abstand', d.toFixed(2), '– im Blick:', t ? (t.id || t.kind) : 'nichts'); A.unreachable = (A.unreachable || 0) + 1; return false;
  };
  A.useDoor = (id) => {
    const gm = g(); const d = gm.level.door(id);
    A.aim(d.center);
    const t = gm.player._findTarget();
    // Bei Doppeltüren zählt jeder Flügel (ein Mensch öffnet den, den er gerade ansieht)
    if (!t || t.kind !== 'door' || (t.door !== d && t.door !== d.partner)) { A.log('FEHLER Tür nicht anwählbar wie ein Spieler:', id, '– im Blick:', t ? (t.id || t.kind) : 'nichts', '| Spieler', gm.player.pos.x.toFixed(2), gm.player.pos.z.toFixed(2), gm.player.pos.y.toFixed(2), 'Tür', d.center.x.toFixed(2), d.center.z.toFixed(2), d.center.y.toFixed(2), 'offen', d.target, 'kaputt', !!d.broken, 'verriegelt', !!d.locked); A.unreachable = (A.unreachable || 0) + 1; return false; }
    gm.player._doInteract(t); return !d.locked;
  };
  A.state = () => { const gm = g(); return { ch: gm.chapter?.id, mode: gm.mode, pmode: gm.player.mode, hp: Math.round(gm.player.hp), x: +gm.player.pos.x.toFixed(1), z: +gm.player.pos.z.toFixed(1), obj: gm.phone.data.objective, flags: Object.keys(gm.state.flags).filter((k) => !k.startsWith('read:') && !k.startsWith('used:')).join(',') }; };
});

const SEQ = args.includes('--seq');
const TIMES = [], AB = +((args.find((a) => a.startsWith('--ab=')) || '').slice(5) || 0), BIS = +((args.find((a) => a.startsWith('--bis=')) || '').slice(6) || 999), EIGEN = (args.find((a) => a.startsWith('--js=')) || '').slice(5);
async function runChapter(ch, first = true) {
  const route = ROUTES[ch];
  if (!route) { console.log('Keine Route für', ch); return false; }
  console.log(`\n=== ${ch} ===`);
  const snapFile = path.join(root, 'tools/out', `snap_${ch}.json`), snaps = fs.existsSync(snapFile) ? JSON.parse(fs.readFileSync(snapFile, 'utf8')) : {}; let from = 0, lastSnap = '';
  if (AB && first) { from = Math.max(0, ...Object.keys(snaps).map(Number).filter((n) => n <= AB)); console.log('ab Schritt', from); }
  if (from) await page.evaluate((s) => { window.NWO.audio.init(); window.NWO.restore(s); }, snaps[from]);
  else if (!SEQ || first) await page.evaluate((c) => { window.NWO.startChapter(c); }, ch);
  await page.waitForFunction((c) => window.NWO.mode === 'play' && window.NWO.chapter && window.NWO.chapter.id === c, ch, { timeout: 90000 });
  if (SEQ && !first) { const st = await page.evaluate(() => ({ frags: window.NWO.state.fragments.size, serum: window.NWO.inventory.has('serum'), flags: Object.keys(window.NWO.state.flags).filter((k) => !k.startsWith('read:') && !k.startsWith('used:')).length, hp: window.NWO.player.hp, npcs: window.NWO.npcs.filter((n) => n.active).map((n) => n.id) })); console.log('Übernommener Zustand:', JSON.stringify(st)); }
  await page.evaluate((god) => { window.NWO.godMode = god; window.NWO.godInvisible = god; window.NWO.noAutoPause = true; }, args.includes('--god'));
  await page.evaluate((f) => { AUTO.fight = f; AUTO.shots = 0; AUTO.minHp = 100; }, args.includes('--fight'));
  const t0 = await page.evaluate(() => window.NWO.time || 0);
  let ok = true;
  for (const [k, step] of EIGEN ? [[from, { label: 'Eigener Schritt', js: EIGEN }]] : route.entries()) {
    if (k < from || k > BIS) continue;
    const res = await page.evaluate(`(async () => { try { return await (async () => { ${step.js.replace(/__CHOICE__/g, process.env.CHOICE || 'hope')} })(); } catch (e) { if (e.message === 'TOT') return 'gestorben: ' + (NWO.deathKind || ''); throw e; } })()`);
    const st = await page.evaluate(() => window.AUTO.state());
    console.log(`${String(k).padStart(2)} ${step.label.padEnd(36)} -> ${JSON.stringify(res)} | ${st.mode}/${st.pmode} hp${st.hp} @${st.x},${st.z} | ${st.obj}`);
    if (shots) await page.screenshot({ path: `tools/out/pt_${ch}_${k}.png` });
    const sn = await page.evaluate(() => JSON.stringify(window.NWO.lastSnapshot || null)); if (sn !== lastSnap && sn !== 'null' && JSON.parse(sn).chapter === ch) { lastSnap = sn; snaps[k + 1] = JSON.parse(sn); if (!process.env.NOSNAP && !EIGEN) fs.mkdirSync(path.dirname(snapFile), { recursive: true }), fs.writeFileSync(snapFile, JSON.stringify(snaps)); }
    if (res === false || st.pmode === 'dead') { ok = false; console.log('!! Schritt fehlgeschlagen'); break; }
  }
  // Am Ende der Route muss der nächste Abschnitt laden oder der Abspann laufen, sonst ist der Abschnitt nicht geschafft
  if (ok && !EIGEN && BIS >= route.length && await page.evaluate((c) => window.NWO.chapter.id === c && window.NWO.mode !== 'ending', ch)) { ok = false; console.log('!! Abschnitt nicht beendet'); }
  const t1 = await page.evaluate(() => window.NWO.time || 0);
  console.log(`Spielzeit Autopilot ${ch}: ${((t1 - t0) / 60).toFixed(1)} min`);
  console.log('Grafikspeicher: ' + await page.evaluate(() => { const i = window.NWO.renderer.r.info; return `${i.memory.geometries} Geometrien, ${i.memory.textures} Texturen, ${i.programs.length} Shader`; }));   // wächst das über die Kapitel, gibt ein Abschnitt etwas nicht frei
  if (args.includes('--fight')) console.log('Kampfbilanz: ' + await page.evaluate(() => `${AUTO.shots} Schüsse (${NWO.stats.hits} Treffer, ${NWO.stats.heads} Kopf, ${NWO.stats.kills} erledigt, ${AUTO.blocked || 0}× verdeckt), ${AUTO.looted || 0} Fundstücke, ${AUTO.evades || 0}× ausgewichen, geringstes Leben ${Math.round(AUTO.minHp)}, übrig ${NWO.weapon.mag}+${NWO.weapon.reserve} Schuss, ${['bandage', 'medkit', 'pills'].map((k) => k + ' ' + NWO.inventory.count(k)).join(', ')}`));
  TIMES.push([ch, (t1 - t0) / 60]);
  return ok;
}

const list = which === 'all' ? Object.keys(ROUTES) : which.split(',');
let allOk = true;
for (const [i, ch] of list.entries()) { const ok = await runChapter(ch, i === 0); allOk = allOk && ok; if (!ok && SEQ) break; }
if (TIMES.length > 1) console.log('Spielzeit Autopilot gesamt:', TIMES.reduce((a, t) => a + t[1], 0).toFixed(1), 'min');
const unreach = await page.evaluate(() => window.AUTO.unreachable || 0);
console.log('Nicht anwählbare Interaktionen:', unreach);
if (unreach) allOk = false;
console.log('\nFehler:', errs.length ? '\n' + errs.slice(0, 20).join('\n') : 'keine');
console.log(allOk && !errs.length ? 'ERGEBNIS: OK' : 'ERGEBNIS: PROBLEME');
await browser.close(); srv.close();
process.exit(allOk && !errs.length ? 0 : 1);
