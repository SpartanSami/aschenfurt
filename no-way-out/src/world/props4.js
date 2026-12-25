// Requisiten für das Hochhaus Nordring (Treppenhaus, Wohnungen, Dach) sowie die Aufbauten der beweglichen
// Plattformen (Aufzugskabine, Fassadengondel) und der Tresor.
import { limbGeo, handGeo } from '../ai/anatomy.js';
import { figureMat } from '../ai/humanoid.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PROPS, PropCtx } from './props.js';
import { getMat, colorMat, emissiveMat, signMat, screenMat, UV_SCALE, V_FULL } from '../render/materials.js';
import { cityPaneMat } from './skyline.js';

const PI = Math.PI;
// Weich gerundeter Quader (Polster, Geräte)
const soft = (c, w, h, d, r, mat, x, y, z, ry = 0, rz = 0) => { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)); if (ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz))); g.translate(x, y, z); c.parts.push({ geo: g, mat }); };
const cloth = (hex) => colorMat(hex, 0.95);

// ================= Wohnung =================
PROPS.sofa = (c, o) => {
  const m = cloth(o.color ?? 0x5d4a3c), w = o.w || 2.0;
  soft(c, w, 0.3, 0.86, 0.06, m, 0, 0.27, 0); soft(c, w, 0.62, 0.24, 0.09, m, 0, 0.6, -0.36);
  for (const s of [-1, 1]) soft(c, 0.2, 0.5, 0.88, 0.08, m, s * (w / 2 - 0.08), 0.41, 0);
  const n = Math.round((w - 0.4) / 0.78); for (let i = 0; i < n; i++) { const cw = (w - 0.36) / n; soft(c, cw - 0.02, 0.17, 0.62, 0.06, m, -w / 2 + 0.18 + cw * (i + 0.5), 0.5, 0.08, 0, (i % 2 ? 1 : -1) * 0.012); }
  soft(c, 0.44, 0.4, 0.15, 0.07, cloth(o.pillow ?? 0x9a7b3c), -w / 2 + 0.42, 0.72, -0.12, 0.3, 0.2);
  for (const x of [-1, 1]) for (const z of [-0.34, 0.34]) c.cyl(0.025, 0.02, 0.12, 'wood', x * (w / 2 - 0.12), 0.06, z);
  c.col(-w / 2, -0.46, w / 2, 0.44, 0, 0.75, { cover: true });
};
PROPS.armchair = (c, o) => {
  const m = cloth(o.color ?? 0x46503f); soft(c, 0.82, 0.3, 0.8, 0.07, m, 0, 0.27, 0); soft(c, 0.8, 0.7, 0.22, 0.09, m, 0, 0.66, -0.32); for (const s of [-1, 1]) soft(c, 0.17, 0.46, 0.8, 0.07, m, s * 0.36, 0.42, 0); soft(c, 0.54, 0.15, 0.56, 0.06, m, 0, 0.48, 0.08);
  c.col(-0.42, -0.42, 0.42, 0.4, 0, 0.75, { cover: true });
};
PROPS.coffeetable = (c, o) => {
  c.box(1.1, 0.04, 0.6, 'wood', 0, 0.42, 0); c.box(1.0, 0.02, 0.5, 'wood', 0, 0.16, 0); for (const x of [-0.5, 0.5]) for (const z of [-0.25, 0.25]) c.box(0.05, 0.42, 0.05, 'wood', x, 0.21, z);
  c.cyl(0.036, 0.03, 0.09, 'plastic_white', 0.3, 0.485, 0.12, { seg: 14 }); c.box(0.2, 0.012, 0.28, 'paper', -0.2, 0.447, 0, { ry: 0.3 }); c.cyl(0.07, 0.05, 0.025, 'glass_dark', 0.12, 0.452, -0.15, { seg: 16 });
  if (o.bottle !== false) { c.cyl(0.035, 0.035, 0.17, colorMat(0x3a2210, 0.1, 0.1), 0.38, 0.53, -0.14, { seg: 14 }); c.cyl(0.012, 0.03, 0.08, colorMat(0x3a2210, 0.1, 0.1), 0.38, 0.65, -0.14, { seg: 12 }); }
  c.col(-0.55, -0.3, 0.55, 0.3, 0, 0.45, { cover: false, vault: true });
};
// Teppich: flach, mit Bordüre
PROPS.rug = (c, o) => {
  const w = o.w || 2.2, d = o.d || 1.5, off = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  const layer = (sw, sd, hex, n) => { const g = new THREE.PlaneGeometry(sw, sd); g.rotateX(-PI / 2); g.translate(0, 0.004 + n * 0.0015, 0); c.parts.push({ geo: g, mat: colorMat(hex, 1, 0, off(n + 1)) }); };
  layer(w, d, o.color ?? 0x5a2622, 0); layer(w - 0.18, d - 0.18, o.color2 ?? 0x8a6a3e, 1); layer(w - 0.26, d - 0.26, o.color ?? 0x5a2622, 2); layer(w * 0.36, d * 0.36, o.color2 ?? 0x8a6a3e, 3); layer(w * 0.3, d * 0.3, o.color3 ?? 0x2f3a46, 4);
};
// Küchenzeile: Unterschränke, Spüle, Herd, Hängeschränke, Kühlschrank am rechten Ende
PROPS.kitchen = (c, o) => {
  const L = o.len || 3.0, front = colorMat(o.color ?? 0xb7ab8e, 0.45), top = colorMat(0x4c4a46, 0.35), n = Math.round((L - 0.65) / 0.6), W = n * 0.6, x0 = -L / 2;
  c.box(W, 0.84, 0.56, front, x0 + W / 2, 0.46, 0); c.box(W, 0.04, 0.62, top, x0 + W / 2, 0.9, 0.02); c.box(W, 0.08, 0.5, 'black', x0 + W / 2, 0.04, -0.01);
  for (let i = 0; i < n; i++) { const x = x0 + 0.3 + i * 0.6; c.box(0.57, 0.6, 0.012, front, x, 0.42, 0.285); c.box(0.57, 0.13, 0.012, front, x, 0.8, 0.285); c.box(0.16, 0.012, 0.02, 'chrome', x, 0.69, 0.3); c.box(0.16, 0.012, 0.02, 'chrome', x, 0.8, 0.3);
    if (i !== 1 || o.hood === false) c.box(0.58, 0.66, 0.32, front, x, 1.86, -0.12), c.box(0.14, 0.012, 0.02, 'chrome', x, 1.57, 0.05); }
  c.box(0.46, 0.02, 0.38, 'steel', x0 + 0.33, 0.915, 0.02); c.box(0.36, 0.012, 0.28, 'metal_dark', x0 + 0.33, 0.918, 0.03); c.cyl(0.012, 0.012, 0.24, 'chrome', x0 + 0.33, 1.03, -0.15); c.cyl(0.01, 0.01, 0.16, 'chrome', x0 + 0.33, 1.15, -0.07, { rx: PI / 2 });
  c.box(0.56, 0.008, 0.5, 'black', x0 + 0.9, 0.924, 0.02); for (const [a, b] of [[-0.13, -0.11], [0.13, -0.11], [-0.13, 0.13], [0.13, 0.13]]) c.cyl(0.075, 0.075, 0.004, colorMat(0x2c2c2e, 0.3), x0 + 0.9 + a, 0.93, 0.02 + b, { seg: 18 });
  if (o.pot !== false) { c.cyl(0.11, 0.1, 0.13, 'steel', x0 + 0.77, 0.995, -0.09, { seg: 18, open: false }); c.box(0.6, 0.07, 0.34, 'metal', x0 + 0.9, 1.56, -0.1); }
  c.box(0.62, 1.82, 0.62, 'plastic_white', x0 + W + 0.33, 0.93, 0.02); c.box(0.58, 1.2, 0.02, 'plastic_white', x0 + W + 0.33, 1.2, 0.34); c.box(0.58, 0.5, 0.02, 'plastic_white', x0 + W + 0.33, 0.32, 0.34); c.box(0.02, 0.4, 0.03, 'chrome', x0 + W + 0.1, 1.1, 0.36); c.box(0.02, 0.2, 0.03, 'chrome', x0 + W + 0.1, 0.42, 0.36);
  c.box(0.12, 0.16, 0.004, 'paper', x0 + W + 0.36, 1.45, 0.352, { rz: 0.05 }); c.box(0.03, 0.03, 0.01, 'plastic_red', x0 + W + 0.36, 1.53, 0.356);
  c.col(-L / 2, -0.3, L / 2, 0.34, 0, 0.92, { cover: true }); c.col(x0 + W, -0.3, L / 2, 0.36, 0, 1.85, { tall: true });
};
PROPS.bookshelf = (c, o) => {
  const w = o.w || 1.0, h = o.h || 2.0; let s = Math.abs(Math.sin((o.seed ?? 3) * 12.9) * 999); const rnd = () => { s = (s * 16807 + 11) % 2147483647; return (s % 1000) / 1000; };
  for (const x of [-w / 2, w / 2]) c.box(0.03, h, 0.3, 'wood', x, h / 2, 0); c.box(w, h, 0.02, 'wood', 0, h / 2, -0.14); const n = 5; for (let i = 0; i <= n; i++) c.box(w, 0.03, 0.3, 'wood', 0, 0.04 + i * (h - 0.06) / n, 0);
  const cols = [0x5c2b26, 0x2e4454, 0x6b5a35, 0x3c4f3a, 0x71685a, 0x2b2a2c, 0x7d4c2a];
  for (let i = 0; i < n; i++) { let x = -w / 2 + 0.05; const y = 0.06 + i * (h - 0.06) / n; while (x < w / 2 - 0.08) { if (rnd() < 0.14) { x += 0.08 + rnd() * 0.16; continue; } const bw = 0.022 + rnd() * 0.035, bh = 0.19 + rnd() * 0.12; c.box(bw, bh, 0.18, colorMat(cols[Math.floor(rnd() * 7)], 0.8), x + bw / 2, y + bh / 2, 0.03, { rz: rnd() < 0.12 ? 0.16 : 0 }); x += bw + 0.002; } }
  c.col(-w / 2, -0.16, w / 2, 0.16, 0, h, { tall: true });
};
// Kleiderschrank: Versteck
PROPS.wardrobe = (c, o) => {
  const W = 1.1, D = 0.62, H = 2.05, m = o.mat || 'wood';
  c.box(W, H, 0.03, m, 0, H / 2, -D / 2 + 0.015); for (const x of [-1, 1]) c.box(0.03, H, D, m, x * (W / 2 - 0.015), H / 2, 0); c.box(W, 0.04, D, m, 0, H - 0.02, 0); c.box(W, 0.08, D, m, 0, 0.04, 0);
  c.cyl(0.012, 0.012, W - 0.08, 'chrome', 0, 1.86, -0.02, { rz: PI / 2 }); for (let i = 0; i < 4; i++) soft(c, 0.05, 0.9, 0.36, 0.02, cloth([0x34424e, 0x5a3230, 0x4b4a3a, 0x2a2b2e][i]), -0.42 + i * 0.09, 1.36, -0.06);
  c.box(W / 2 - 0.02, H - 0.14, 0.022, m, W / 4, H / 2 + 0.02, D / 2 - 0.012);
  const door = c.group(); door.position.set(-W / 2 + 0.02, 0, D / 2 - 0.01); c.box(W / 2 - 0.02, H - 0.14, 0.022, getMat(m), W / 4 - 0.01, H / 2 + 0.02, 0, { dyn: door }); c.box(0.02, 0.14, 0.025, 'chrome', W / 2 - 0.08, 1.08, 0.02, { dyn: door }); door.userData.kind = 'lockerDoor';
  c.box(0.02, 0.14, 0.025, 'chrome', 0.06, 1.08, D / 2 + 0.008);
  c.col(-W / 2, -D / 2, W / 2, D / 2, 0, H, { tall: true });
  c.hides.push({ type: 'locker', ex: 0.05, ez: -0.02, ey: 1.52, exitX: 0, exitZ: 0.92, yaw: PI, door, prompt: 'Im Schrank verstecken' });
};
PROPS.homebed = (c, o) => {
  const w = o.w || 1.5, col = cloth(o.color ?? 0x5b6f86); c.box(w + 0.08, 0.26, 2.08, 'wood', 0, 0.2, 0); c.box(w + 0.08, 0.95, 0.06, 'wood', 0, 0.48, -1.05); soft(c, w, 0.2, 2.0, 0.07, 'sheet', 0, 0.42, 0);
  const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) soft(c, w / n - 0.14, 0.14, 0.42, 0.065, 'sheet', (i - (n - 1) / 2) * w / n, 0.56, -0.74, 0.05 - i * 0.1);
  soft(c, w + 0.02, 0.12, 1.3, 0.055, col, 0.02, 0.53, 0.32, o.messy === false ? 0 : 0.06); if (o.messy !== false) soft(c, w * 0.6, 0.17, 0.4, 0.08, col, -w * 0.12, 0.58, -0.24, 0.3);
  if (o.blood) { const g = new THREE.PlaneGeometry(0.7, 0.8); g.rotateX(-PI / 2); g.translate(0.1, 0.597, 0.2); c.parts.push({ geo: g, mat: colorMat(0x3a0806, 0.5, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) }); }
  c.col(-w / 2 - 0.04, -1.08, w / 2 + 0.04, 1.04, 0, 0.6, { cover: false, vault: true });
};
// Nachttisch mit Lampe (warmes Licht)
PROPS.nightstand = (c, o) => {
  c.box(0.44, 0.46, 0.36, 'wood', 0, 0.25, 0); c.box(0.4, 0.16, 0.012, 'wood', 0, 0.35, 0.184); c.sphere(0.016, 'chrome', 0, 0.35, 0.2); c.cyl(0.05, 0.06, 0.02, 'metal_dark', 0.02, 0.49, -0.04, { seg: 16 }); c.cyl(0.012, 0.012, 0.18, 'metal_dark', 0.02, 0.58, -0.04);
  const m = new THREE.MeshStandardMaterial({ color: 0x8a7a5c, emissive: 0xffb464, emissiveIntensity: 1.1, roughness: 0.9, side: THREE.DoubleSide }); if (o.off) m.emissiveIntensity = 0;
  c.cyl(0.08, 0.13, 0.17, m, 0.02, 0.74, -0.04, { seg: 20, open: true }); c.col(-0.22, -0.18, 0.22, 0.18, 0, 0.5, { cover: false });
  if (!o.off) c.lights.push({ x: 0.02, z: -0.04, y: 0.86, color: 0xffb464, intensity: o.power ?? 3.4, range: 5, noMesh: true, mode: o.mode || 'steady', emissive: 1.1, mats: [m] });
};
PROPS.floorlamp = (c, o) => {
  c.cyl(0.14, 0.15, 0.03, 'metal_dark', 0, 0.015, 0, { seg: 20 }); c.cyl(0.012, 0.012, 1.45, 'metal_dark', 0, 0.75, 0);
  const m = new THREE.MeshStandardMaterial({ color: 0x9a8a68, emissive: 0xffb464, emissiveIntensity: 1.2, roughness: 0.9, side: THREE.DoubleSide }); if (o.off) m.emissiveIntensity = 0; c.cyl(0.13, 0.21, 0.26, m, 0, 1.55, 0, { seg: 22, open: true });
  if (!o.off) c.lights.push({ x: 0, z: 0, y: 1.62, color: 0xffb464, intensity: o.power ?? 5, range: 6.5, noMesh: true, mode: o.mode || 'steady', emissive: 1.2, mats: [m] }); c.col(-0.12, -0.12, 0.12, 0.12, 0, 1.6, { noFlag: true });
};
// Fernseher auf Lowboard; das Bild flackert blau durch den Raum
PROPS.tvstand = (c, o) => {
  c.box(1.4, 0.4, 0.4, 'wood', 0, 0.22, 0); for (const x of [-0.34, 0.34]) c.box(0.64, 0.3, 0.012, 'wood', x, 0.22, 0.204); c.box(1.05, 0.62, 0.04, 'black', 0, 0.8, 0); c.box(0.3, 0.02, 0.2, 'black', 0, 0.43, 0); c.box(0.06, 0.1, 0.04, 'black', 0, 0.47, -0.01);
  c.box(1.0, 0.57, 0.006, o.off ? 'screen_off' : screenMat(o.kind || 'alarm', o.text ? { text: o.text } : {}), 0, 0.8, 0.023);
  if (!o.off) c.lights.push({ x: 0, z: 0.5, y: 0.9, color: 0x7fa6ff, intensity: 4.2, range: 5.5, noMesh: true, mode: 'flicker' }); c.col(-0.7, -0.2, 0.7, 0.2, 0, 0.95, { cover: true });
};
PROPS.diningtable = (c, o) => {
  c.box(1.3, 0.04, 0.8, 'wood_light', 0, 0.74, 0); for (const x of [-0.58, 0.58]) for (const z of [-0.34, 0.34]) c.box(0.06, 0.72, 0.06, 'wood_light', x, 0.36, z);
  for (const [x, z] of [[-0.35, 0.16], [0.35, -0.12]]) { c.cyl(0.12, 0.08, 0.02, 'plastic_white', x, 0.772, z, { seg: 20 }); c.box(0.015, 0.004, 0.18, 'chrome', x + 0.17, 0.765, z); } c.cyl(0.035, 0.03, 0.1, 'glass_frost', 0.05, 0.81, 0.18, { seg: 14 });
  c.col(-0.65, -0.4, 0.65, 0.4, 0, 0.76, { cover: true });
};
PROPS.woodchair = (c, o) => {
  const r = o.fallen ? { rx: PI / 2 } : {}; const add = (w, h, d, x, y, z) => { if (o.fallen) c.box(w, h, d, 'wood_light', x, 0.22 + z, 0.45 - y, { rx: PI / 2 }); else c.box(w, h, d, 'wood_light', x, y, z); }; void r;
  add(0.42, 0.03, 0.42, 0, 0.45, 0); for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) add(0.035, 0.45, 0.035, x, 0.225, z); for (const x of [-0.18, 0.18]) add(0.035, 0.5, 0.035, x, 0.7, -0.19); add(0.38, 0.1, 0.02, 0, 0.88, -0.19); add(0.38, 0.06, 0.02, 0, 0.68, -0.19);
  c.col(-0.22, -0.22, 0.22, 0.22, 0, 0.5, { cover: false, noFlag: true });
};
// Bilderrahmen: Landschaft, Familie oder Kinderzeichnung
PROPS.picture = (c, o) => {
  const w = o.w || 0.5, h = o.h || 0.38; c.box(w + 0.05, h + 0.05, 0.025, 'wood', 0, 0, 0.013);
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 144; const x = cv.getContext('2d'), k = o.kind || 'land';
  if (k === 'child') { x.fillStyle = '#efe9da'; x.fillRect(0, 0, 192, 144); x.lineWidth = 4; x.lineCap = 'round'; x.strokeStyle = '#e2b62c'; x.beginPath(); x.arc(160, 26, 14, 0, 7); x.stroke(); for (const [px, s, col] of [[52, 1, '#3b63a8'], [96, 0.72, '#b8443a'], [136, 0.95, '#4b8a46']]) { x.strokeStyle = col; x.beginPath(); x.arc(px, 100 - 46 * s, 11 * s, 0, 7); x.moveTo(px, 100 - 35 * s); x.lineTo(px, 100); x.moveTo(px - 16 * s, 100 - 22 * s); x.lineTo(px + 16 * s, 100 - 22 * s); x.moveTo(px, 100); x.lineTo(px - 11 * s, 100 + 26 * s); x.moveTo(px, 100); x.lineTo(px + 11 * s, 100 + 26 * s); x.stroke(); } x.strokeStyle = '#4b8a46'; x.beginPath(); x.moveTo(6, 130); x.lineTo(186, 130); x.stroke(); }
  else if (k === 'family') { const g = x.createLinearGradient(0, 0, 0, 144); g.addColorStop(0, '#a89c84'); g.addColorStop(1, '#5d5344'); x.fillStyle = g; x.fillRect(0, 0, 192, 144); for (const [px, py, s, col] of [[66, 66, 1, '#2f3b4c'], [118, 60, 1.06, '#6d3a34'], [92, 92, 0.72, '#8c7a3e']]) { x.fillStyle = col; x.beginPath(); x.ellipse(px, py + 62 * s, 27 * s, 42 * s, 0, 0, 7); x.fill(); x.fillStyle = '#c9a384'; x.beginPath(); x.ellipse(px, py, 13 * s, 16 * s, 0, 0, 7); x.fill(); x.fillStyle = '#2a1d14'; x.beginPath(); x.ellipse(px, py - 8 * s, 14 * s, 10 * s, 0, 3.1, 6.3); x.fill(); } }
  else { const g = x.createLinearGradient(0, 0, 0, 144); g.addColorStop(0, '#7f94a0'); g.addColorStop(0.55, '#c9b48e'); g.addColorStop(0.56, '#4d5a42'); g.addColorStop(1, '#2d3527'); x.fillStyle = g; x.fillRect(0, 0, 192, 144); x.fillStyle = '#5b6470'; x.beginPath(); x.moveTo(0, 82); x.lineTo(50, 40); x.lineTo(92, 78); x.lineTo(130, 48); x.lineTo(192, 82); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); m.name = 'sign:bild'; c.box(w, h, 0.004, m, 0, 0, 0.028);
};
PROPS.radiator = (c, o) => { const w = o.w || 1.0; for (let i = 0; i < Math.round(w / 0.08); i++) soft(c, 0.06, 0.56, 0.1, 0.02, 'plastic_white', -w / 2 + 0.04 + i * 0.08, 0.42, 0.08); c.cyl(0.02, 0.02, w, 'plastic_white', 0, 0.2, 0.08, { rz: PI / 2 }); c.cyl(0.03, 0.03, 0.07, 'plastic_white', w / 2 + 0.03, 0.62, 0.08, { rz: PI / 2 }); };
PROPS.teddy = (c) => { const m = colorMat(0x7a5634, 1); c.sphere(0.09, m, 0, 0.09, 0, { sy: 1.1, seg: 14 }); c.sphere(0.07, m, 0, 0.24, 0.01, { seg: 14 }); for (const s of [-1, 1]) { c.sphere(0.025, m, s * 0.05, 0.3, 0); c.sphere(0.035, m, s * 0.09, 0.14, 0.04, { sy: 1.6 }); c.sphere(0.04, m, s * 0.06, 0.03, 0.09, { sz: 1.6 }); c.sphere(0.008, 'black', s * 0.026, 0.25, 0.072); } c.sphere(0.028, colorMat(0xa9835a, 1), 0, 0.225, 0.07); };
PROPS.toys = (c, o) => { const cols = ['plastic_red', 'plastic_blue', 'plastic_yellow']; for (let i = 0; i < 9; i++) { const a = i * 2.4 + (o.seed || 0), r = 0.12 + (i % 4) * 0.13; c.box(0.07, 0.07, 0.07, cols[i % 3], Math.cos(a) * r, i === 8 ? 0.105 : 0.035, Math.sin(a) * r, { ry: a }); } };
PROPS.stroller = (c) => {
  const f = cloth(0x2c3440), m = 'metal_dark'; for (const x of [-0.24, 0.24]) { for (const z of [-0.3, 0.32]) c.cyl(0.11, 0.11, 0.04, 'rubber', x, 0.11, z, { rz: PI / 2, seg: 18 }); c.cyl(0.012, 0.012, 0.95, m, x, 0.5, 0.02, { rx: 0.7 }); c.cyl(0.012, 0.012, 0.8, m, x, 0.42, -0.02, { rx: -0.75 }); }
  soft(c, 0.42, 0.22, 0.68, 0.09, f, 0, 0.58, 0.02); const h = new THREE.SphereGeometry(0.24, 16, 10, 0, PI * 2, 0, PI / 2); h.rotateX(0.5); h.translate(0, 0.66, 0.16); c.parts.push({ geo: h, mat: f }); c.cyl(0.014, 0.014, 0.5, 'rubber', 0, 0.94, -0.36, { rz: PI / 2 }); c.col(-0.28, -0.42, 0.28, 0.44, 0, 0.85, { cover: true });
};
PROPS.bicycle = (c, o) => { const m = colorMat(o.color ?? 0x2d5a46, 0.4, 0.4); for (const z of [-0.52, 0.52]) { const t = new THREE.TorusGeometry(0.32, 0.018, 8, 30); t.rotateY(PI / 2); t.translate(0, 0.34, z); c.parts.push({ geo: t, mat: 'rubber' }); for (let i = 0; i < 6; i++) c.cyl(0.0025, 0.0025, 0.62, 'chrome', 0, 0.34, z, { rx: i * PI / 6, seg: 4 }); } const bar = (y0, z0, y1, z1, r = 0.016, mat = m) => c.cyl(r, r, Math.hypot(y1 - y0, z1 - z0), mat, 0, (y0 + y1) / 2, (z0 + z1) / 2, { rx: Math.atan2(z1 - z0, y1 - y0) }); bar(0.34, -0.52, 0.32, -0.08); bar(0.32, -0.08, 0.8, -0.2); bar(0.34, -0.52, 0.74, -0.19); bar(0.32, -0.08, 0.76, 0.34); bar(0.76, -0.19, 0.78, 0.33); bar(0.34, 0.52, 0.94, 0.32); soft(c, 0.12, 0.05, 0.24, 0.02, 'black', 0, 0.84, -0.22); c.cyl(0.012, 0.012, 0.5, 'black', 0, 0.97, 0.3, { rz: PI / 2 }); c.col(-0.12, -0.84, 0.12, 0.84, 0, 0.95, { cover: false }); };
PROPS.laundry = (c) => { for (const s of [-1, 1]) { c.cyl(0.01, 0.01, 1.1, 'chrome', s * 0.5, 0.5, 0, { rx: 0.6 }); c.cyl(0.01, 0.01, 1.1, 'chrome', s * 0.5, 0.5, 0, { rx: -0.6 }); } for (let i = 0; i < 6; i++) c.cyl(0.005, 0.005, 1.0, 'chrome', 0, 0.94, -0.28 + i * 0.11, { rz: PI / 2, seg: 5 }); [0xb7b2a6, 0x6c2f2c, 0x3c5468, 0xc9c1a8].forEach((h, i) => c.box(0.22, 0.52, 0.012, cloth(h), -0.36 + i * 0.24, 0.68, -0.28 + (i % 3) * 0.22)); c.col(-0.52, -0.34, 0.52, 0.34, 0, 0.95, { cover: true }); };

// ================= Treppenhaus =================
// Geschlossene Wohnungstür als Wandteil: Zarge, Blatt, Spion, Klingelschild, Fußmatte
PROPS.trashbag = (c) => { c.box(0.5, 0.5, 0.42, 'black', 0, 0.25, 0); };
PROPS.flatdoor = (c, o) => {
  c.box(1.06, 2.14, 0.05, 'wood', 0, 1.07, 0.0); c.box(0.9, 2.04, 0.05, o.mat || 'door_h', 0, 1.02, 0.025); c.cyl(0.012, 0.012, 0.02, 'chrome', 0, 1.5, 0.056, { rx: PI / 2 }); c.box(0.03, 0.2, 0.012, 'chrome', 0.37, 1.04, 0.056); c.cyl(0.01, 0.01, 0.12, 'chrome', 0.32, 1.06, 0.085, { rz: PI / 2 });
  if (o.no) c.box(0.12, 0.07, 0.006, signMat(String(o.no), { bg: '#d8d2c0', fg: '#1c1c1c', w: 128, h: 72, fontPx: 46 }), 0, 1.66, 0.054);
  if (o.name) c.box(0.2, 0.05, 0.006, signMat(o.name, { bg: '#c9b06a', fg: '#241c0c', w: 256, h: 64, fontPx: 34 }), 0.66, 1.3, 0.012);
  if (o.mat2 !== false) { const g = new THREE.PlaneGeometry(0.62, 0.38); g.rotateX(-PI / 2); g.translate(0, 0.006, 0.34); c.parts.push({ geo: g, mat: colorMat(o.matColor ?? 0x4a3a28, 1, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) }); }
  if (o.slit) { c.box(0.86, 0.02, 0.006, emissiveMat(0xffb464, 1.6), 0, 0.014, 0.053); c.lights.push({ x: 0, z: 0.3, y: 0.15, color: 0xffb464, intensity: 0.9, range: 1.8, noMesh: true, mode: 'steady' }); }
  if (o.boards) for (const [y, r] of [[0.7, 0.12], [1.25, -0.1], [1.7, 0.06]]) c.box(1.3, 0.16, 0.03, 'wood_light', 0, y, 0.07, { rz: r });
};
PROPS.mailboxes = (c, o) => {
  const names = o.names || [], cols = o.cols || 6, rows = Math.ceil(names.length / cols), w = 0.3, h = 0.22; c.box(cols * w + 0.06, rows * h + 0.06, 0.16, 'metal_dark', 0, 1.35, 0.08);
  names.forEach((n, i) => { const x = -cols * w / 2 + w / 2 + (i % cols) * w, y = 1.35 + rows * h / 2 - h / 2 - Math.floor(i / cols) * h; c.box(w - 0.02, h - 0.02, 0.012, 'metal', x, y, 0.166); c.box(w - 0.08, 0.02, 0.008, 'black', x, y + 0.06, 0.173); c.box(w - 0.1, 0.05, 0.006, signMat(n, { bg: '#efe9d6', fg: '#1a1a1a', w: 192, h: 48, fontPx: 30 }), x, y - 0.045, 0.174); if (i % 5 === 2) c.box(0.16, 0.012, 0.12, 'paper', x, y + 0.062, 0.2, { rx: 0.25, ry: 0.2 }); });
};
// Mietertafel „Stiller Portier“: Namen nach Etagen
PROPS.tenantboard = (c, o) => {
  const rows = o.rows || [], cv = document.createElement('canvas'); cv.width = 512; cv.height = 768; const x = cv.getContext('2d'); x.fillStyle = '#15212c'; x.fillRect(0, 0, 512, 768); x.fillStyle = '#e9e2c8'; x.textAlign = 'center'; x.font = 'bold 42px sans-serif'; x.fillText(o.title || 'NORDRING 12', 256, 62); x.fillRect(30, 84, 452, 3); x.textAlign = 'left';
  const rh = 650 / Math.max(1, rows.length); rows.forEach(([f, n], i) => { const y = 100 + rh * (i + 0.68); x.font = `bold ${Math.min(40, rh * 0.7)}px sans-serif`; x.fillStyle = '#e8c860'; x.fillText(f, 40, y); x.fillStyle = '#e9e2c8'; x.font = `${Math.min(36, rh * 0.62)}px sans-serif`; x.fillText(n, 120, y); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.32 }); m.name = 'sign:mieter';
  c.box(0.86, 1.26, 0.05, 'wood', 0, 1.5, 0.025); c.box(0.78, 1.17, 0.008, m, 0, 1.5, 0.054);
};
PROPS.fusebox = (c, o) => {
  c.box(0.6, 0.8, 0.14, 'metal', 0, 1.35, 0.07); c.box(0.5, 0.6, 0.01, 'metal_dark', 0, 1.35, 0.142); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { c.box(0.045, 0.1, 0.02, 'plastic_white', -0.2 + i * 0.066, 1.53 - r * 0.17, 0.155); c.box(0.018, 0.035, 0.02, (r * 7 + i) % 5 === 1 ? 'plastic_red' : 'black', -0.2 + i * 0.066, 1.53 - r * 0.17 + ((r * 7 + i) % 5 === 1 ? -0.018 : 0.014), 0.17); }
  const lamp = new THREE.MeshStandardMaterial({ color: 0x120404, emissive: o.on ? 0x30ff60 : 0xff2a18, emissiveIntensity: 2, roughness: 0.4 }); c.sphere(0.022, lamp, 0.24, 1.7, 0.15); c.cyl(0.03, 0.03, 1.0, 'metal_dark', -0.2, 2.2, 0.06); c.lights.push({ x: 0.2, z: 0.4, y: 1.6, color: o.on ? 0x30ff60 : 0xff2a18, intensity: 1.2, range: 2.4, noMesh: true, mode: 'pulse', emissive: 2, mats: [lamp], id: o.lightId });
};
// Holzverschläge im Keller
PROPS.lattice = (c, o) => { const w = o.w || 2, h = 2.1; for (let i = 0; i <= Math.round(w / 0.14); i++) c.box(0.06, h, 0.02, 'wood_light', -w / 2 + i * 0.14, h / 2 + 0.04, 0); for (const y of [0.3, 1.1, 1.95]) c.box(w, 0.07, 0.03, 'wood_light', 0, y, -0.025); if (o.no) c.box(0.2, 0.14, 0.01, signMat(String(o.no), { bg: '#d8d2c0', fg: '#1c1c1c', w: 128, h: 90, fontPx: 64 }), 0, 1.6, 0.02); c.col(-w / 2, -0.05, w / 2, 0.05, 0, h, { cover: true }); };

// ================= Dach =================
PROPS.ventunit = (c, o) => {
  const w = o.w || 1.8, d = o.d || 1.2, h = o.h || 1.3; c.box(w, h, d, 'metal', 0, h / 2 + 0.12, 0); c.box(w + 0.06, 0.05, d + 0.06, 'metal_dark', 0, h + 0.14, 0); for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) c.box(0.12, 0.12, d, 'metal_dark', x, 0.06, 0); for (let i = 0; i < 7; i++) c.box(w * 0.7, 0.03, 0.03, 'metal_dark', 0, 0.35 + i * 0.12, d / 2 + 0.01, { rx: 0.5 });
  c.cyl(0.34, 0.34, 0.1, 'metal_dark', 0, h + 0.2, 0, { seg: 22 }); for (let i = 0; i < 3; i++) c.box(0.6, 0.012, 0.03, 'steel', 0, h + 0.255, 0, { ry: i * PI / 3 }); c.col(-w / 2, -d / 2, w / 2, d / 2, 0, h + 0.1, { cover: true });
};
PROPS.antenna = (c, o) => { const h = o.h || 6; c.cyl(0.05, 0.08, h, 'metal', 0, h / 2, 0); for (let i = 0; i < 4; i++) { c.cyl(0.015, 0.015, 1.4 - i * 0.2, 'metal', 0, h - 0.4 - i * 0.5, 0, { rz: PI / 2 }); } for (const a of [0.5, 2.6, 4.7]) c.cyl(0.008, 0.008, h * 0.86, 'metal_dark', Math.cos(a) * h * 0.2, h * 0.36, Math.sin(a) * h * 0.2, { rx: Math.sin(a) * -0.5, rz: Math.cos(a) * 0.5, seg: 5 }); const m = new THREE.MeshStandardMaterial({ color: 0x200404, emissive: 0xff2010, emissiveIntensity: 3 }); c.sphere(0.08, m, 0, h + 0.06, 0); c.lights.push({ x: 0, z: 0, y: h, color: 0xff2010, intensity: 5, range: 9, noMesh: true, mode: 'pulse', emissive: 3, mats: [m] }); c.col(-0.12, -0.12, 0.12, 0.12, 0, h, { noFlag: true }); };
PROPS.satdish = (c, o) => { const g = new THREE.SphereGeometry(0.5, 22, 10, 0, PI * 2, 0, 0.75); g.rotateX(PI / 2 + 2.6); g.translate(0, 0.9, 0.1); c.parts.push({ geo: g, mat: colorMat(0xb9b9b4, 0.5, 0.2, { side: 2 }) }); c.cyl(0.03, 0.03, 0.9, 'metal_dark', 0, 0.45, 0); c.box(0.4, 0.05, 0.4, 'concrete', 0, 0.025, 0); void o; };
PROPS.parapet = (c, o) => { const L = o.len || 4; c.box(0.22, o.h || 0.95, L, o.mat || 'concrete_wall', 0, (o.h || 0.95) / 2, 0); c.box(0.3, 0.05, L, 'metal', 0, (o.h || 0.95) + 0.025, 0); c.col(-0.13, -L / 2, 0.13, L / 2, 0, 1.15, { noFlag: true }); };
PROPS.suitcase = (c, o) => { const m = colorMat(o.color ?? 0x6a2f28, 0.6); if (o.open) { soft(c, 0.7, 0.12, 0.45, 0.03, m, 0, 0.07, 0); soft(c, 0.7, 0.45, 0.1, 0.03, m, 0, 0.3, -0.3); for (let i = 0; i < 4; i++) soft(c, 0.22, 0.07, 0.18, 0.03, cloth([0xb7b2a6, 0x3c5468, 0x7d4c2a, 0x55604a][i]), -0.22 + i * 0.15, 0.15 + (i % 2) * 0.05, (i % 2) * 0.12 - 0.06, i); } else { soft(c, 0.5, 0.7, 0.24, 0.04, m, 0, 0.36, 0); c.box(0.16, 0.03, 0.03, 'black', 0, 0.74, 0); } };
// Laken mit gemalter Schrift, flach auf dem Dach
PROPS.sheet_sign = (c, o) => { const w = o.w || 3, d = o.d || 1.4, cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * d / w); const x = cv.getContext('2d'); x.fillStyle = '#b9b6aa'; x.fillRect(0, 0, 512, cv.height); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(60,54,44,${0.03 + (i % 5) * 0.012})`; x.beginPath(); x.ellipse((i * 137) % 512, (i * 71) % cv.height, 20 + i % 40, 12 + i % 22, i, 0, 7); x.fill(); } x.fillStyle = o.fg || '#8f1712'; x.font = `bold ${cv.height * 0.62}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.text || 'HILFE', 256, cv.height * 0.54, 470); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.PlaneGeometry(w, d, 12, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(Math.sin(p.getX(i) * 3.1 + p.getY(i) * 2)) * 0.05); g.computeVertexNormals(); g.rotateX(-PI / 2); g.translate(0, 0.012, 0); c.parts.push({ geo: g, mat: new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide, name: 'sign:laken' }) }); };
// Bengalisches Licht (rot) auf dem Boden
PROPS.flare = (c, o) => { const m = new THREE.MeshStandardMaterial({ color: 0x200404, emissive: 0xff3a20, emissiveIntensity: 6 }); c.cyl(0.018, 0.018, 0.24, 'plastic_red', 0, 0.02, 0, { rz: PI / 2 }); c.sphere(0.04, m, 0.14, 0.03, 0); c.lights.push({ x: 0.14, z: 0, y: 0.35, color: 0xff3a20, intensity: o.power ?? 9, range: 7.5, noMesh: true, mode: 'fire', emissive: 6, mats: [m] }); };
// Ausleger der Fassadengondel (steht am Dachrand, ragt nach +z hinaus)
PROPS.davit = (c) => { c.box(0.7, 0.35, 1.5, 'concrete', 0, 0.175, -0.9); c.cyl(0.07, 0.09, 2.6, 'paint_yellow', 0, 1.5, -0.4); c.cyl(0.06, 0.06, 2.5, 'paint_yellow', 0, 2.74, 0.5, { rx: PI / 2 }); c.cyl(0.03, 0.03, 1.7, 'metal_dark', 0, 2.1, 0.12, { rx: 0.82 }); c.cyl(0.12, 0.12, 0.08, 'metal_dark', 0, 2.7, 1.7, { rz: PI / 2, seg: 18 }); c.col(-0.3, -1.6, 0.3, -0.3, 0, 2.4, { noFlag: true }); };
// Schutt/Wrack eines Hubschraubers (nach dem Absturz sichtbar)

// Tresor: kleiner Stahlschrank mit Tastenfeld; Tür schwingt auf (Zustand über userData.open)
PROPS.safe = (c, o) => {
  const m = colorMat(o.color ?? 0x39433f, 0.5, 0.45); c.box(0.62, 0.06, 0.52, m, 0, 0.03, 0); c.box(0.62, 0.06, 0.52, m, 0, 0.67, 0); for (const x of [-0.28, 0.28]) c.box(0.06, 0.7, 0.52, m, x, 0.35, 0); c.box(0.62, 0.7, 0.05, m, 0, 0.35, -0.235); c.box(0.5, 0.02, 0.4, 'metal', 0, 0.36, 0);
  const d = c.group(); d.position.set(-0.25, 0.35, 0.235); d.userData.kind = 'safeDoor'; d.userData.id = o.id; c.box(0.5, 0.56, 0.05, m, 0.25, 0, 0, { dyn: d }); c.box(0.14, 0.18, 0.012, 'black', 0.32, 0.08, 0.03, { dyn: d }); c.box(0.11, 0.035, 0.004, emissiveMat(0x3cff8a, 0.9, 0x031008), 0.32, 0.145, 0.037, { dyn: d }); for (let i = 0; i < 9; i++) c.box(0.024, 0.024, 0.008, 'plastic_grey', 0.285 + (i % 3) * 0.035, 0.1 - Math.floor(i / 3) * 0.034, 0.038, { dyn: d }); c.cyl(0.035, 0.035, 0.03, 'chrome', 0.32, -0.12, 0.04, { rx: PI / 2, dyn: d, seg: 18 }); for (let i = 0; i < 3; i++) c.box(0.012, 0.13, 0.012, 'chrome', 0.32, -0.12, 0.06, { rz: i * PI / 3, dyn: d });
  c.col(-0.31, -0.26, 0.31, 0.27, 0, 0.7, { cover: true });
};

// ================= Bewegliche Plattformen =================
function addParts(c, group) { for (const p of c.parts) { const m = new THREE.Mesh(p.geo, c.m(p.mat)); m.castShadow = false; m.receiveShadow = true; group.add(m); } for (const d of c.dyn) group.add(d); }
export function buildLift(level, lift) {
  const d = lift.def, c = new PropCtx({}), w = d.w, h = d.h;
  if (d.kind === 'gondola') {
    // Fassadengondel: Alu-Boden, Geländer, Steuerkasten, zwei Seile nach oben
    c.box(w, 0.08, h, 'metal', 0, -0.04, 0); for (let i = 0; i < Math.round(w / 0.3); i++) c.box(0.02, 0.006, h - 0.1, 'metal_dark', -w / 2 + 0.15 + i * 0.3, 0.003, 0);
    const rail = (x0, z0, x1, z1, id) => { const L = Math.hypot(x1 - x0, z1 - z0), ax = Math.abs(x1 - x0) > 0.01, g = id ? c.group() : null, o = g ? { dyn: g } : {}, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (const y of [0.3, 0.65, 1.05]) c.cyl(0.022, 0.022, L, 'paint_yellow', cx, y, cz, { ...(ax ? { rz: PI / 2 } : { rx: PI / 2 }), ...o }); const n = Math.max(1, Math.round(L / 0.75)); for (let i = 0; i <= n; i++) c.cyl(0.022, 0.022, 1.05, 'paint_yellow', x0 + (x1 - x0) * i / n, 0.525, z0 + (z1 - z0) * i / n, o); c.box(ax ? L : 0.02, 0.14, ax ? 0.02 : L, 'metal', cx, 0.07, cz, o); if (g) { g.userData.kind = 'gate'; lift['mesh_' + id] = g; } };
    const e = 0.06, X = w / 2 - e, Z = h / 2 - e; rail(-X, Z, X, Z, 'sued'); rail(X, -Z, X, Z); rail(-X, -Z, -X, Z, 'west'); rail(-X, -Z, X, -Z, 'nord');
    c.box(0.34, 0.42, 0.16, 'metal_dark', X - 0.12, 0.95, 0.1, { ry: -PI / 2 }); c.box(0.02, 0.05, 0.05, emissiveMat(0x30ff60, 1.6), X - 0.21, 1.04, 0.02); c.box(0.02, 0.05, 0.05, emissiveMat(0xff2a18, 1.6), X - 0.21, 0.94, 0.02); c.box(0.02, 0.09, 0.14, signMat('AUF · AB', { bg: '#d8b02a', fg: '#111', w: 128, h: 80, fontPx: 26 }), X - 0.21, 0.98, 0.17);
    for (const x of [-X, X]) { c.cyl(0.05, 0.05, 1.5, 'metal_dark', x, 0.75, 0); c.box(0.16, 0.22, 0.2, 'metal_dark', x, 1.5, 0); }
    addParts(c, lift.group);
    lift.gates = {}; const col = (id, x0, z0, x1, z1) => { lift.gates[id] = lift.addCollider(x0, z0, x1, z1, -0.2, 1.5); }; col('sued', -X, Z - 0.05, X, Z + 0.05); col('ost', X - 0.05, -Z, X + 0.05, Z); col('west', -X - 0.05, -Z, -X + 0.05, Z); col('nord', -X, -Z - 0.05, X, -Z + 0.05);
    lift.setGate = (id, open) => { lift.gates[id].enabled = !open; const m = lift['mesh_' + id]; if (m) m.visible = !open; };
    // Seile: oben fest, unten an der Gondel
    const rope = getMat('metal_dark'), top = (d.ropeTop ?? d.y1 + 2.7); lift.ropes = [-X, X].map((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), rope); m.position.set(x, 0, 0); lift.group.add(m); return m; });
    lift.onMove = (y) => { const L = Math.max(0.1, top - y - 1.6); for (const m of lift.ropes) { m.scale.y = L; m.position.y = 1.6 + L / 2; } }; lift.onMove(d.y);
  } else {
    // Alte Kabine ohne Innentür: Holzfurnier an zwei Seiten, Handlauf, Spiegel, Leuchte, Bedientafel mit Etagenanzeige
    c.box(w - 0.04, 0.08, h - 0.04, 'metal_dark', 0, -0.04, 0); c.box(w - 0.1, 0.01, h - 0.1, colorMat(0x3a2f2a, 0.8), 0, 0.004, 0); c.box(w - 0.04, 0.05, h - 0.04, 'metal', 0, d.cab ?? 2.5, 0);
    const H = d.cab ?? 2.5; for (const z of [-1, 1]) { c.box(w - 0.06, H, 0.03, 'wood', 0, H / 2, z * (h / 2 - 0.03)); c.cyl(0.02, 0.02, w - 0.4, 'chrome', 0, 0.95, z * (h / 2 - 0.1), { rz: PI / 2 }); for (const x of [-1, 0, 1]) c.box(0.03, H, 0.02, 'metal', x * (w / 2 - 0.05), H / 2, z * (h / 2 - 0.05)); }
    c.box(1.1, 0.8, 0.01, colorMat(0x5a6468, 0.05, 0.95), 0.1, 1.55, -h / 2 + 0.052);
    for (const x of [-1, 1]) { c.box(0.05, 0.006, h - 0.1, 'paint_yellow', x * (w / 2 - 0.05), 0.012, 0); }
    c.box(1.2, 0.05, 0.4, 'plastic_white', 0, H - 0.05, 0); const lm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 2, roughness: 0.5 }); c.box(1.1, 0.02, 0.32, lm, 0, H - 0.08, 0);
    // Bedientafel an der Südwand
    c.box(0.34, 1.0, 0.03, 'steel', 0.75, 1.25, h / 2 - 0.06); for (let i = 0; i < 12; i++) c.cyl(0.024, 0.024, 0.02, i === 11 ? emissiveMat(0xffb040, 1.4) : 'plastic_white', 0.68 + (i % 2) * 0.13, 0.86 + Math.floor(i / 2) * 0.1, h / 2 - 0.08, { rx: PI / 2, seg: 14 });
    c.box(0.3, 0.1, 0.012, signMat('Tragkraft 630 kg · Bj. 1968', { bg: '#c9b06a', fg: '#221a0c', w: 256, h: 84, fontPx: 26 }), 0.2, 1.75, h / 2 - 0.052, { ry: PI });
    addParts(c, lift.group);
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const x2 = cv.getContext('2d'); lift.show = (t) => { if (lift._t === t) return; lift._t = t; x2.fillStyle = '#120400'; x2.fillRect(0, 0, 64, 64); x2.fillStyle = '#ff7a20'; x2.font = 'bold 46px monospace'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(t, 32, 36); tx.needsUpdate = true; };
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); disp.position.set(0.745, 1.63, h / 2 - 0.078); disp.rotation.y = PI; lift.group.add(disp);
    lift.lamp = lift.addLight({ y: H - 0.35, color: 0xfff0d0, intensity: 9, range: 5.5, mode: 'steady', id: d.id + '_lampe', mats: [lm], emissive: 2, group: d.group });
    const f0 = d.floor0 ?? 0, fh = d.floorH ?? 3; lift.onMove = (y) => { const n = Math.round((y - f0) / fh); lift.show(n <= 0 ? 'E' : String(n)); }; lift.onMove(d.y);
  }
}

// Schachttüren der Zwischenetagen: Rahmen, Blatt mit schmalem Drahtglasfenster (mal hell, mal dunkel), Etagenzahl
PROPS.shaftdoors = (c, o) => {
  for (const f of o.floors) {
    const y = f.y, lit = f.lit !== false; c.box(1.3, 2.3, 0.04, 'metal_dark', 0, y + 1.12, 0.02); if (!f.gap) c.box(1.0, 2.05, 0.03, 'door_metal', 0, y + 1.03, 0.045); else c.box(0.72, 2.05, 0.03, 'door_metal', 0.14, y + 1.03, 0.045);
    c.box(0.14, 0.75, 0.012, lit ? emissiveMat(f.color ?? 0xffc27a, 1.5) : 'black', f.gap ? 0.14 : 0, y + 1.45, 0.064); if (f.gap) c.box(0.3, 2.05, 0.012, lit ? emissiveMat(f.color ?? 0x8a5a30, 0.5) : 'black', -0.35, y + 1.03, 0.047);
    c.box(0.34, 0.34, 0.006, signMat(String(f.n), { bg: '#8a867a', fg: '#1d1c1a', w: 128, h: 128, fontPx: 96 }), 1.0, y + 1.5, 0.008); c.box(1.3, 0.12, 0.05, 'concrete', 0, y - 0.06, 0.03);
    if (lit) c.lights.push({ x: 0, z: 0.5, y: y + 1.45, color: f.color ?? 0xffc27a, intensity: 3, range: 3.4, noMesh: true, mode: f.mode || 'steady' });
  }
};

// ================= Fenster mit Blick auf die Stadt =================
// Rahmen, Scheibe (zeigt die echte Stadtansicht, siehe skyline.js), Fensterbank, optional Vorhänge
PROPS.window = (c, o) => {
  const w = o.w || 1.3, h = o.h || 1.25, y = o.y0 ?? 0.95, cy = y + h / 2, fr = 'plastic_white';
  c.plane(w, h, cityPaneMat(), 0, cy, 0.012);
  for (const s of [-1, 1]) c.box(0.07, h + 0.14, 0.07, fr, s * (w / 2 + 0.035), cy, 0.03); for (const s of [-1, 1]) c.box(w + 0.14, 0.07, 0.07, fr, 0, cy + s * (h / 2 + 0.035), 0.03); if (w > 0.9) c.box(0.05, h, 0.05, fr, 0, cy, 0.03);
  c.box(w + 0.24, 0.04, 0.24, 'plastic_white', 0, y - 0.09, 0.1); c.box(0.02, 0.12, 0.03, 'chrome', 0.03, cy, 0.07);
  if (o.curtain !== false) { c.cyl(0.014, 0.014, w + 0.7, 'wood', 0, y + h + 0.17, 0.13, { rz: PI / 2 }); const m = colorMat(o.curtain || 0x6b5a44, 0.95, 0, { side: 2 }); for (const s of [-1, 1]) { const cw = 0.42, g = new THREE.PlaneGeometry(cw, 2.0, 16, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / cw * PI * 7) * 0.035); g.computeVertexNormals(); g.translate(s * (w / 2 + 0.16), y + h + 0.17 - 1.0, 0.14); c.parts.push({ geo: g, mat: m }); } }
  // Bläulich-oranger Schein von draußen
  if (o.glow !== false) c.lights.push({ x: 0, z: 0.75, y: cy, color: o.glowColor ?? 0x7d8fb4, intensity: o.glow ?? 2.6, range: 5, noMesh: true, mode: 'steady' });
};

// ================= Kulisse und Figurenteile =================
// Nachbarhäuser rund um den Hof: Fassaden und flache Dächer als wenige große Flächen (immer sichtbar, ohne Kollision)
export function cityBlocks(level, list) {
  const bins = new Map(), quad = (mat, pts, n, uv) => { if (!bins.has(mat)) bins.set(mat, { p: [], n: [], u: [], c: [], i: [] }); const b = bins.get(mat), k = b.p.length / 3; pts.forEach((q, j) => { b.p.push(...q); b.n.push(...n); b.u.push(...uv[j]); b.c.push(1, 3, 3); }); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const o of list) {
    const f = o.mat || 'facade2', su = (UV_SCALE[f] || [2, 2])[0], sv = V_FULL[f] || (UV_SCALE[f] || [2, 2])[1], r = o.roof || 'roofing', [ru, rv] = UV_SCALE[r] || [2, 2], { x0, z0, x1, z1, y0, y1 } = o;
    const side = (ax, az, bx, bz, n) => { const L = Math.hypot(bx - ax, bz - az) / su, h0 = y0 / sv, h1 = y1 / sv, k = Math.abs(Math.round(ax * 3 + az * 7 + n[0] * 11 + n[2] * 5)) % 97; quad(f, [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], n, [[k, h0], [k + L, h0], [k + L, h1], [k, h1]]); };
    side(x0, z1, x1, z1, [0, 0, 1]); side(x1, z0, x0, z0, [0, 0, -1]); side(x1, z1, x1, z0, [1, 0, 0]); side(x0, z0, x0, z1, [-1, 0, 0]);
    quad(r, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0 / ru, -z1 / rv], [x1 / ru, -z1 / rv], [x1 / ru, -z0 / rv], [x0 / ru, -z0 / rv]]);
  }
  const grp = new THREE.Group(); grp.userData.always = true; grp.name = 'kulisse';
  for (const [mat, b] of bins) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); grp.add(new THREE.Mesh(g, getMat(mat))); }
  level.root.add(grp); return grp;
}

// Arme, die durch den Türspalt der 8. Etage greifen. o.on = true → sie kommen heraus
export function grabArms(level, x, y, z, rot, n = 5) {
  const root = new THREE.Group(), arms = [];
  // Gliedmaßen hängen in der Vorlage nach unten (−Y); hier zeigen sie nach vorn (+Z)
  for (let i = 0; i < n; i++) {
    const a = new THREE.Group(), f = new THREE.Group(), h = new THREE.Group(), side = i % 2 ? 1 : -1, skin = figureMat('skin', ['zombie', 'zombie2', 'zombie3'][i % 3]), cloth = figureMat('cloth', ['#2e3238', '#5a3a30', '#3d4a3a'][i % 3]);
    const part = (g, m, p) => { const q = new THREE.Mesh(g, m); q.rotation.x = -PI / 2; q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    a.position.set(-0.44 + (i * 0.13) % 0.26, 0.55 + i * 0.27, 0); part(limbGeo('upperarm', 0.36, { cloth: 1, seed: i }), cloth, a); f.position.z = 0.36; a.add(f);
    part(limbGeo('forearm', 0.3, { seed: i }), skin, f); if (i % 3) part(limbGeo('forearm', 0.3, { cloth: 1, wide: 1.14, until: 0.45, bend: 0.1, seed: i }), cloth, f);
    h.position.z = 0.295; f.add(h); part(handGeo(side, true), skin, h).rotation.set(-PI / 2, 0, i * 1.3, 'XYZ'); root.add(a); arms.push({ a, f, h, p: i * 1.7 });
  }
  root.position.set(x, y, z); root.rotation.y = rot; root.visible = false; root.userData.always = true; level.root.add(root);
  const o = { root, on: false, k: 0 };
  level.updaters.push((dt, t) => {
    o.k += ((o.on ? 1 : 0) - o.k) * Math.min(1, dt * 5); root.visible = o.k > 0.02; if (!root.visible) return;
    for (const q of arms) { const s = Math.sin(t * 5.2 + q.p), u = Math.sin(t * 3.1 + q.p * 2); q.a.position.z = -0.85 + o.k * (0.78 + 0.16 * s); q.a.rotation.set(0.12 * u, 0.3 * u, 0); q.f.rotation.set(-0.12 + 0.32 * s, 0.28 * u, 0); q.h.rotation.set(0.35 * s, 0, 0.7 * u); }
  });
  return o;
}
