// Vorschau der Ich-Perspektive-Modelle ohne Spielstart: node tools/handview.mjs <bild.png> [breite] [höhe]
// Zeigt die Hand-Stellungen und die Waffe einzeln aus mehreren Richtungen und misst die Erzeugungsdauer.
// Mit viertem Wert „posen“: alle Haltungen der echten Hands-Klasse so, wie sie im Spiel im Bild liegen.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import esbuild from 'esbuild'; import path from 'node:path'; import fs from 'node:fs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [out = 'tools/out/hands.png', W = '1200', H = '900', mode = 'modelle'] = process.argv.slice(2);
const models = `
import * as THREE from 'three';
import { buildArm, buildGlock, skinMaterial, sleeveMaterial, handGeometry } from './src/player/fphands.js';
const t0 = performance.now(); const info = {};
for (const [p, m] of [['phone', -1], ['gun', 1], ['open', 1], ['open', -1], ['fist', 1]]) { const t = performance.now(); const g = handGeometry(p, m); info[p + m] = [Math.round(performance.now() - t), g.attributes.position.count, g.index.count / 3]; }
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(${W}, ${H}); document.body.appendChild(r.domElement); document.body.style.margin = 0;
r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0x23272c); r.setScissorTest(true); r.autoClear = false;
const mats = { skin: skinMaterial(), sleeve: sleeveMaterial(0x3a4652) };
const cells = [['phone', -1], ['gun', 1], ['open', 1], ['fist', 1]], views = [[0.25, 0.9, 0.3], [-0.9, 0.25, 0.3], [0.1, -0.9, 0.35]], cw = ${W} / 4, chh = ${H} / 4;
cells.forEach(([p, m], i) => views.forEach((v, j) => draw(buildArm(p, m, mats), v, i, j, [0, 0, 0.0], 0.42)));
const gl = buildGlock(); [[-0.9, 0.35, 0.5], [0.95, 0.2, -0.2], [0, 0.35, 1], [-0.6, 0.3, -0.9]].forEach((v, i) => draw(gl, v, i, 3, [0, 0.01, -0.05], 0.36));
function draw(obj, v, i, j, c, dist) {
  const s = new THREE.Scene(); s.add(obj); s.add(new THREE.HemisphereLight(0xcfe0ff, 0x40382e, 1.2)); const k = new THREE.DirectionalLight(0xfff0dc, 2.6); k.position.set(v[0] + 0.6, v[1] + 0.8, v[2] + 0.4); s.add(k);
  const cam = new THREE.PerspectiveCamera(34, cw / chh, 0.01, 5), d = new THREE.Vector3(...v).normalize().multiplyScalar(dist); cam.position.set(...c).add(d); cam.up.set(0, Math.abs(v[1]) > 0.8 ? 0 : 1, Math.abs(v[1]) > 0.8 ? -1 : 0); cam.lookAt(...c);
  r.setViewport(i * cw, ${H} - (j + 1) * chh, cw, chh); r.setScissor(i * cw, ${H} - (j + 1) * chh, cw, chh); r.clear(); r.render(s, cam);
}
window.INFO = info;`;
const poses = `
import * as THREE from 'three'; import { Hands } from './src/player/hands.js';
const C = 4, R = 3, cw = ${W} / C, chh = ${H} / R, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(${W}, ${H}); document.body.appendChild(r.domElement); document.body.style.margin = 0;
r.toneMapping = THREE.ACESFilmicToneMapping; r.setScissorTest(true); r.setClearColor(0x15181b);
const cv = document.createElement('canvas'); cv.width = 360; cv.height = 740; const x = cv.getContext('2d'); x.fillStyle = '#0d141c'; x.fillRect(0, 0, 360, 740); x.fillStyle = '#e8ecf0'; x.font = '200 76px sans-serif'; x.textAlign = 'center'; x.fillText('05:00', 180, 190);
const L = { level: 0.5, r: 1, g: 0.95, b: 0.85, x: 0.35, y: 0.9, z: 0.25 }; let ph = false;
const game = { renderer: { r }, settings: { quality: '${process.env.Q || 'high'}' }, phone: { canvas: cv, isOpen: () => ph, inCall: false, dirtyTex: true }, player: { mode: 'normal', yaw: 0, pitch: 0, bobAmt: 0, bobT: 0, injury: 0, heal: null, pos: { x: 0, y: 0, z: 0 } }, weapon: { drawn: false, aimT: 0, reloading: false, reloadT: 0, kick: 0, mag: 9 }, level: { lights: { sampleAt: (a, b, c, o) => Object.assign(o, L) } } };
const t0 = performance.now(), h = new Hands(game, cv), ms = Math.round(performance.now() - t0); h.resize(cw, chh); h.setSleeve(0x55636e);
const w = game.weapon, p = game.player; let n = 0;
const shot = (fn, anim) => { fn(); for (let i = 0; i < 90; i++) { if (anim !== undefined) h.animT = anim - 0.033; h.update(0.033); } if (h._after) { h._after(); h._after = null; } const i = n % C, j = Math.floor(n / C); r.setViewport(i * cw, ${H} - (j + 1) * chh, cw, chh); r.setScissor(i * cw, ${H} - (j + 1) * chh, cw, chh); r.clear(); r.render(h.scene, h.camera); n++; };
shot(() => h.setFlashlight(true));
shot(() => { ph = true; }); 
shot(() => { ph = false; w.drawn = true; });
shot(() => { h.setFlashlight(false); });
shot(() => { w.aimT = 1; });
shot(() => { h._after = () => { w.kick = 1; h.shoot(); h.update(0.016); h.update(0.016); }; });
shot(() => { w.aimT = 0; w.kick = 0; w.reloading = true; w.reloadT = 1.5 * 0.7; });
shot(() => { w.reloadT = 1.5 * 0.46; });
shot(() => { w.reloading = false; w.drawn = false; h.stab(); }, 0.36);
shot(() => { h.animT = 0.5; }, 0.55);
shot(() => { h.cancel(); h.setCarry('bottle'); });
shot(() => { h.setCarry(null); p.heal = { dur: 2.2 }; h.heal('bandage'); }, 1.5);
window.INFO = { ms };`;
const code = mode === 'posen' ? poses : models;
const b = await esbuild.build({ stdin: { contents: code, resolveDir: root, loader: 'js' }, bundle: true, write: false, format: 'iife', nodePaths: [path.join(root, 'node_modules')] });
const html = path.join(root, 'tools/out/handview.html'); fs.writeFileSync(html, '<!DOCTYPE html><meta charset="utf-8"><body><script>' + b.outputFiles[0].text.replace(/<\/script/g, '<\\/script') + '</script>');
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await br.newPage({ viewport: { width: +W, height: +H } });
pg.on('pageerror', (e) => console.log('FEHLER', e.message)); pg.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
await pg.goto('file://' + html); await pg.waitForTimeout(800); console.log(JSON.stringify(await pg.evaluate(() => window.INFO)));
await pg.screenshot({ path: out }); await br.close();
