// Prüft die Xbox-Controller-Steuerung mit einem nachgebildeten Controller: Menüs, Laufen, Umsehen, Zielen, Schießen,
// Handy, Karte, Dokumente, Dialoge, Tastenfeld, Festhalten, Überwachungskamera, Pause, Abstecken.
// node tools/padtest.mjs menu|spiel [bild-ordner]   (zwei Teile, damit sie gleichzeitig laufen können)
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), part = process.argv[2] || 'menu', out = process.argv[3] || null, T0 = Date.now();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await pg.addInitScript(() => {
  try { if (!localStorage.getItem('nwo.settings.v1')) localStorage.setItem('nwo.settings.v1', JSON.stringify({ quality: 'low' })); } catch (e) { /* */ }
  const raf = window.requestAnimationFrame.bind(window); let q0 = []; window.__free = true;
  window.requestAnimationFrame = (f) => { if (window.__free) return raf(f); q0.push(f); return 0; };
  window.__resume = () => { window.__free = true; const l = q0; q0 = []; for (const f of l) raf(f); };
  window.__draw = () => { const l = q0; q0 = []; for (const f of l) f(performance.now()); };
  const rum = window.__rumble = [];
  const pad = window.__pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { effects: ['dual-rumble', 'trigger-rumble'], playEffect: (t, o) => { rum.push([t, o]); return Promise.resolve('complete'); } } };
  window.__on = false; navigator.getGamepads = () => window.__on ? [pad, null, null, null] : [null, null, null, null];
  const N = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
  window.__btn = (n, on) => { const k = pad.buttons[N[n]]; k.pressed = on; k.value = on ? 1 : 0; pad.timestamp++; };
  window.__ax = (lx, ly, rx, ry) => { pad.axes = [lx, ly, rx, ry]; pad.timestamp++; };
  const sim = (s) => window.NWO.simulateAsync(s, 1 / 30);
  window.__sim = sim;
  // Feld im Menü ansteuern: nach unten wandern, in jeder Zeile auch links und rechts nachsehen
  window.__find = async (test, max = 30) => { const f = () => window.NWO.menu._padFocus; for (let n = 0; n < max; n++) { if (f() && test(f())) return true; const range = f() && (f().type === 'range' || f().type === 'checkbox' || f().tagName === 'SELECT'); if (!range) for (const d of ['LEFT', 'RIGHT']) { const o = f(); await window.__tap(d); if (test(f())) return true; if (f() !== o) await window.__tap(d === 'LEFT' ? 'RIGHT' : 'LEFT'); } await window.__tap('DOWN'); } return false; };
  window.__tap = async (n, hold = 0.07, after = 0.12) => { window.__btn(n, true); await sim(hold); window.__btn(n, false); await sim(after); };
});
await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.NWO); await pg.evaluate(() => { window.__free = false; });
let bad = 0; const ok = (name, v, info = '') => { if (!v) bad++; console.log(`${v ? '  ok ' : 'FEHLER'} ${name}${info !== '' ? ' · ' + info : ''}`); };
const ev = (f, a) => pg.evaluate(f, a);
const shot = async (n) => { if (!out) return; fs.mkdirSync(out, { recursive: true }); await ev(() => { window.__draw(); }); await pg.screenshot({ path: path.join(out, `pad_${n}.png`), timeout: 60000 }); };

let r;
// ---- Menü
if (part === 'menu') {
r = await ev(async () => { const g = NWO; window.__on = true; await __tap('DOWN'); const f1 = g.menu._padFocus?.textContent; await __tap('DOWN'); const f2 = g.menu._padFocus?.textContent; await __tap('UP'); return { dev: g.input.device, cls: document.body.className, f1, f2, f3: g.menu._padFocus?.textContent }; });
ok('Hauptmenü: Steuerkreuz wählt', r.dev === 'pad' && r.f1 && r.f2 !== r.f1 && r.f3 === r.f1, JSON.stringify(r));
await shot('menue');
r = await ev(async () => { const g = NWO, foc = () => g.menu._padFocus; await __find((e) => e.dataset.a === 'settings'); await __tap('A'); const p1 = !!document.querySelector('.settings'); await __tap('RB'); const t = document.querySelector('.tabs .sel')?.dataset.tab, st = document.querySelector('.padstate')?.textContent; await __find((e) => e.dataset.k === 'padSens'); const v0 = g.settings.padSens; await __tap('RIGHT'); const v1 = g.settings.padSens; await __tap('LEFT'); const v2 = g.settings.padSens; await __find((e) => e.dataset.k === 'vibration'); await __tap('A'); const c0 = g.settings.vibration; await __tap('A'); return { p1, t, st, v0, v1, v2, c0, c1: g.settings.vibration }; });
ok('Einstellungen: Reiter LB/RB, Regler, Häkchen', r.p1 && r.t === 'pad' && /Xbox/.test(r.st) && r.v1 > r.v0 && Math.abs(r.v2 - r.v0) < 1e-6 && r.c0 === false && r.c1 === true, JSON.stringify(r));
await shot('einstellungen');
r = await ev(async () => { const g = NWO, foc = () => g.menu._padFocus; await __find((e) => e.dataset.pad === 'reload'); const at = foc().dataset.pad; await __tap('A'); await __tap('Y'); const m = { ...g.settings.pad }; await __find((e) => e.dataset.a === 'resetpad'); await __tap('A'); const m2 = { ...g.settings.pad }; await __tap('B'); return { at, reload: m.reload, phone: m.phone, r2: m2.reload, back: !!document.querySelector('.main-menu') }; });
ok('Knopf neu belegen (Tausch), Standard, B = zurück', r.at === 'reload' && r.reload === 3 && r.phone === 2 && r.r2 === 2 && r.back, JSON.stringify(r));
r = await ev(async () => { const g = NWO, foc = () => g.menu._padFocus; await __find((e) => e.dataset.a === 'new'); await __tap('A'); const d = !!document.querySelector('.diff'); await __find((e) => e.dataset.a === 'go'); const a = foc().dataset.a; await __tap('A'); return { d, a, mode: g.mode }; });
ok('Neues Spiel → Schwierigkeit → Start', r.d && r.a === 'go' && r.mode !== 'menu', JSON.stringify(r));
} else {
await ev(() => { window.__on = true; window.__resume(); NWO.startChapter('ch1'); });
await pg.waitForFunction(() => NWO.mode === 'play' && NWO.level, null, { timeout: 90000 }); console.log('geladen nach', ((Date.now() - T0) / 1000).toFixed(0), 's');
await ev(() => { window.__free = false; });

// ---- Spiel: eigener, ruhiger Aufbau in Kapitel 1
await ev(async () => { const g = NWO; g.noAutoPause = true; await __sim(9); g.state.hasPhone = true; g.godInvisible = true; for (const z of g.zombies) z.alive = false; g.story.unlook?.(); g.player.forcedLook = null; g.player.mode = 'normal'; g.weapon.give(12, 20); g.modal = null; g.player.spawn(20, 15.5, -1.57); await __sim(0.3); });
r = await ev(async () => { const p = NWO.player, x0 = p.pos.x; __ax(0, -0.45, 0, 0); await __sim(1); const slow = p.speedNow; __ax(0, -1, 0, 0); await __sim(1); const walk = p.speedNow; await __tap('LS'); __ax(0, -1, 0, 0); await __sim(0.6); const run = p.speedNow; __ax(0, 0, 0, 0); await __sim(0.4); __ax(0, -1, 0, 0); await __sim(0.6); const again = p.speedNow; __ax(0, 0, 0, 0); await __sim(0.3); return { dx: p.pos.x - x0, slow, walk, run, again }; });
ok('Laufen stufenlos, L-Stick-Klick rennt, Loslassen beendet', r.dx > 1.5 && r.slow < r.walk * 0.75 && r.run > r.walk * 1.3 && Math.abs(r.again - r.walk) < 0.4, JSON.stringify(r));
r = await ev(async () => { const p = NWO.player; const y0 = p.yaw, q0 = p.pitch; __ax(0, 0, 0.35, 0); await __sim(1); const fine = y0 - p.yaw; const y1 = p.yaw; __ax(0, 0, 1, 0); await __sim(1); const full = y1 - p.yaw; __ax(0, 0, 0, -0.6); await __sim(0.4); const up = p.pitch - q0; __ax(0, 0, 0, 0); await __sim(0.2); const y2 = p.yaw; await __sim(0.5); const drift = Math.abs(p.yaw - y2); __ax(0.12, 0.1, 0.09, 0.05); await __sim(0.5); const dead = Math.abs(p.yaw - y2) + p.speedNow; __ax(0, 0, 0, 0); p.pitch = 0; const y3 = p.yaw; await __tap('RS', 0.07, 0.5); return { fine, full, up, drift, dead, turn: Math.abs(p.yaw - y3) }; });
ok('Umsehen: feine Mitte, voller Ausschlag, Totzone, 180°-Wende', r.fine > 0.1 && r.fine < 0.75 && r.full > 2.5 && r.full < 4.6 && r.up > 0.1 && r.drift < 0.02 && r.dead < 0.02 && Math.abs(r.turn - Math.PI) < 0.1, JSON.stringify(r));
r = await ev(async () => { const g = NWO, p = g.player; const c0 = p.crouched; await __tap('B'); const c1 = p.crouched; await __tap('B'); const f0 = p.flashlight; await __tap('LB'); const f1 = p.flashlight; await __tap('UP'); return { c0, c1, c2: p.crouched, f0, f1, f2: p.flashlight }; });
ok('Ducken (B), Lampe (LB und Kreuz ▲)', !r.c0 && r.c1 && !r.c2 && r.f1 !== r.f0 && r.f2 === r.f0, JSON.stringify(r));
r = await ev(async () => { const g = NWO, w = g.weapon; __rumble.length = 0; __btn('LT', true); await __sim(0.6); const aim = w.aimT, m0 = w.mag; await __tap('RT', 0.05, 0.35); await __tap('RT', 0.05, 0.35); const m1 = w.mag; __btn('LT', false); await __sim(0.3); const rum = __rumble.map((x) => x[0]); await __tap('X'); const rel = w.reloading; await __sim(2); return { aim, shots: m0 - m1, rum: [...new Set(rum)], rel, mag: w.mag }; });
ok('Zielen LT, Schießen RT mit Vibration, Nachladen X', r.aim > 0.9 && r.shots === 2 && r.rum.includes('trigger-rumble') && r.rel && r.mag > 12, JSON.stringify(r));
r = await ev(async () => { const g = NWO, p = g.player; g.inventory.add('bandage'); p.hp = 40; await __tap('RB'); const h = !!p.heal; await __sim(4.5); return { h, hp: p.hp }; });
ok('Heilen RB', r.h && r.hp > 45, JSON.stringify(r));
r = await ev(async () => { const g = NWO, p = g.player; p.carry = 'bottle'; g.hands.setCarry?.('bottle'); await __sim(0.1); const hint = g.hud.prompt.innerHTML; const m = g.weapon.mag; await __tap('RT'); return { carry: p.carry, hint: /Werfen/.test(hint) && /RT/.test(hint), shots: m - g.weapon.mag }; });
ok('Flasche werfen mit RT (ohne Schuss)', !r.carry && r.hint && r.shots === 0, JSON.stringify(r));
r = await ev(async () => { const g = NWO, ph = g.phone, p = g.player; await __tap('Y'); const o = ph.open, s0 = ph.sel; await __tap('DOWN'); const s1 = ph.sel; const x0 = p.pos.x, z0 = p.pos.z; __ax(0, -1, 0, 0); await __sim(0.8); const s2 = ph.sel; __ax(0, 0, 0, 0); await __sim(0.1); await __tap('A'); const app = ph.app; await __tap('B'); const app2 = ph.app; await __tap('B'); const closed = !ph.open, cr = p.crouched; await __tap('VIEW'); const map = ph.open && ph.app === 'map'; await __tap('VIEW'); return { o, s0, s1, s2, app, app2, closed, cr, map, closed2: !ph.open }; });
ok('Smartphone (Y, Kreuz, A, B) und Karte (Ansicht)', r.o && r.s1 !== r.s0 && r.s2 === r.s1 && r.app !== 'home' && r.app2 === 'home' && r.closed && !r.cr && r.map && r.closed2, JSON.stringify(r));
await ev(async () => { await __tap('Y'); }); await shot('handy'); await ev(async () => { await __tap('Y'); });
r = await ev(async () => { const g = NWO; g.docs.open('patient017' in {} ? 'patient017' : Object.keys(g.story.docs || {})[0] || 'notiz_station'); return g.docs.isOpen(); });
if (!r) r = await ev(async () => { const g = NWO; const it = g.level.items.find((i) => i.info.kind === 'doc'); if (it) g.docs.open(it.docId || it.def?.doc || it.doc || it.id); return g.docs.isOpen(); });
if (r) { await shot('dokument'); r = await ev(async () => { const g = NWO; await __tap('B'); return { closed: !g.docs.isOpen(), cr: g.player.crouched }; }); ok('Dokument mit B schließen', r.closed && !r.cr, JSON.stringify(r)); } else ok('Dokument öffnen', false);
await ev(() => { window.__ch = null; NWO.hud.choice('Test', [{ id: 'a', text: 'Erste Antwort' }, { id: 'b', text: 'Zweite Antwort' }]).then((v) => { window.__ch = v; }); }); await shot('dialog');
r = await ev(async () => { await __tap('DOWN'); await __tap('A'); return { v: window.__ch, modal: NWO.modal }; });
ok('Entscheidung wählen', r.v === 'b' && !r.modal, JSON.stringify(r));
await ev(async () => { window.__kp = null; NWO.keypad.open({ title: 'Test', code: '25' }).then((v) => { window.__kp = v; }); await __sim(0.1); }); await shot('tastenfeld');
r = await ev(async () => { const k = NWO.keypad; await __tap('UP'); const s = k.sel; await __tap('A'); await __tap('DOWN'); await __tap('A'); await new Promise((q) => setTimeout(q, 700)); return { s, v: window.__kp, open: k.isOpen() }; });
ok('Tastenfeld: 2 – 5 eingeben', r.v === true && !r.open, JSON.stringify(r));
r = await ev(async () => { const g = NWO; let d = 0; const p = g.viewCameras([{ x: 12, y: 2.6, z: 15, tx: 20, tz: 15, label: 'K1' }, { x: 30, y: 2.6, z: 15, tx: 20, tz: 15, label: 'K2' }]).then(() => { d = 1; }); await __sim(0.2); const i0 = g.camView.i; await __tap('RIGHT'); const i1 = g.camView.i; await __tap('A'); await p; return { i0, i1, d, mode: g.player.mode }; });
ok('Überwachungskamera wechseln und beenden', r.i0 === 0 && r.i1 === 1 && r.d === 1 && r.mode === 'normal', JSON.stringify(r));
r = await ev(async () => { const g = NWO, z = g.zombies[0]; if (!z) return { skip: true }; z.alive = true; z.pos.set(g.player.pos.x + 0.8, g.player.pos.y, g.player.pos.z); g.godInvisible = false; g._startQTE ? g._startQTE(z) : g.startGrab ? g.startGrab(z) : null; const has = !!g.qte; for (let i = 0; i < 60 && g.qte; i++) { __ax(i % 2 ? 1 : -1, 0, 0, 0); await __sim(0.07); } __ax(0, 0, 0, 0); await __sim(0.2); const free = !g.qte; for (const q of g.zombies) q.alive = false; g.godInvisible = true; return { has, free, hp: g.player.hp, mode: g.player.mode }; });
ok('Losreißen mit dem linken Stick', r.has && r.free && r.mode !== 'dead', JSON.stringify(r));
r = await ev(async () => { const g = NWO; g.player.mode = 'normal'; g.player.hp = 100; await __tap('MENU'); const p = g.mode; const f = g.menu._padFocus?.dataset.a; await __tap('B'); const p2 = g.mode; const cr = g.player.crouched; await __tap('MENU'); await __tap('MENU'); return { p, f, p2, cr, p3: g.mode }; });
ok('Pause (Menü-Knopf), Fortsetzen mit B und Menü-Knopf', r.p === 'paused' && r.p2 === 'play' && !r.cr && r.p3 === 'play', JSON.stringify(r));
r = await ev(async () => { const g = NWO, foc = () => g.menu._padFocus; await __tap('MENU'); await __find((e) => e.dataset.a === 'help'); await __tap('A'); return !!document.querySelector('.help') && /Controller/.test(document.querySelector('.help').textContent); }); ok('Hilfeseite zeigt Controller-Knöpfe', r); await shot('hilfe');
r = await ev(async () => { const g = NWO; await __tap('B'); await __tap('B'); g.noAutoPause = false; const m0 = g.mode; window.__on = false; const e = new Event('gamepaddisconnected'); Object.defineProperty(e, 'gamepad', { value: __pad }); window.dispatchEvent(e); return { m0, m1: g.mode, dev: g.input.device }; });
ok('Controller abstecken pausiert das Spiel', r.m0 === 'play' && r.m1 === 'paused' && r.dev === 'kbm', JSON.stringify(r));
// ---- Tastatur in den Menüs
await pg.waitForTimeout(400); await pg.keyboard.press('Escape'); await pg.waitForTimeout(600); r = await ev(() => { NWO.simulate(0.2); return NWO.mode; }); ok('Esc setzt fort (und pausiert nicht gleich wieder)', r === 'play', r);
r = await ev(() => { navigator.getGamepads = () => { throw new DOMException('gesperrt', 'SecurityError'); }; NWO.input.padBlocked = false; NWO.simulate(0.2); return { b: NWO.input.padBlocked, m: NWO.mode }; }); ok('Gesperrte Controller-Abfrage stoppt das Spiel nicht', r.b && r.m === 'play', JSON.stringify(r));
}
console.log(errs.length ? 'Fehlermeldungen: ' + [...new Set(errs)].slice(0, 5).join(' | ') : 'keine Fehlermeldungen', `· ${bad} Fehler · ${((Date.now() - T0) / 1000).toFixed(0)} s`);
await b.close(); srv.close(); process.exit(bad || errs.length ? 1 : 0);
