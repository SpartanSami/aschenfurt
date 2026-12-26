// Neue Zeichnung der Requisiten: 3D-Modelle (Poly Haven, CC0) und feinere eigene Formen.
// Kollision, Verstecke, Lichter, Klänge und Auslöser liefert weiterhin die ursprüngliche Fassung aus props*.js –
// dadurch bleiben Wege, Deckung und Rätsel exakt gleich. Fehlt ein Modell, erscheint die alte Zeichnung.
import * as THREE from 'three';
import { PROPS, rngFrom } from './props.js';
import './props2.js'; import './props3.js'; import './props4.js'; import './props5.js';
import { colorMat, emissiveMat, screenMat, signMat, paintMat } from '../render/materials.js';
import { hasModel } from '../render/models.js';
import { curtainGeo, shroudGeo, sheetGeo } from './shapes.js';
import { figureParts } from './figure.js';
import { drawCar } from './carshape.js';

const PI = Math.PI, H = PI / 2, matt = () => paintMat('matt'), satin = () => paintMat('satin'), gloss = () => paintMat('gloss'), met = () => paintMat('metal');
const ALU = 0xb4b8ba, STEEL = 0x8f9598, DARK = 0x232527, BLACK = 0x101112, WHITE = 0xd6d4cc;
const re = (type, need, draw, keep = null) => {
  const old = PROPS[type]; if (!old) throw new Error('Requisit fehlt: ' + type);
  PROPS[type] = (c, o = {}) => {
    if (c.mute || !need.every(hasModel)) { old(c, o); return; }
    const n = c.parts.length, d = c.dyn.length; c.mute++; try { old(c, o); } finally { c.mute--; }
    if (!keep) { for (const p of c.parts.splice(n)) p.geo.dispose(); c.dyn.length = d; }
    draw(c, o, rngFrom(o));
  };
};
// Rot-weiße Warnschraffur
let stripes = null;
const stripeMat = () => {
  if (stripes) return stripes; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#c9c7bf'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#b01c16'; for (let i = -1; i < 9; i++) { x.beginPath(); x.moveTo(i * 64, 64); x.lineTo(i * 64 + 64, 0); x.lineTo(i * 64 + 96, 0); x.lineTo(i * 64 + 32, 64); x.fill(); }
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(40,34,28,${0.04 + (i % 7) * 0.015})`; x.fillRect((i * 97) % 512, (i * 41) % 64, 2 + (i % 9), 1 + (i % 4)); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; stripes = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }); stripes.name = 'sign:schraffur'; return stripes;
};
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

// ---------- wiederkehrende Kleinteile ----------
const castor = (c, x, z, R = 0.05) => { c.cyl(R, R, 0.028, matt(), x, R, z, { rz: H, seg: 12, hex: 0x151515 }); c.cyl(R * 0.55, R * 0.55, 0.034, matt(), x, R, z, { rz: H, seg: 8, hex: 0x777a7c }); for (const s of [-1, 1]) c.box(0.006, R * 1.5, R * 0.8, met(), x + s * 0.022, R * 1.6, z, { hex: STEEL }); };
const star = (c, R, n = 5) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + 0.3, x = Math.cos(a) * R, z = Math.sin(a) * R; c.tube([[0, 0.12, 0], [x * 0.5, 0.1, z * 0.5], [x, 0.075, z]], 0.012, met(), { hex: ALU, bend: 0.05 }); castor(c, x, z, 0.03); } };
const local = (x, z, ry) => { const a = Math.cos(ry), b = Math.sin(ry); return (lx, lz) => [x + lx * a + lz * b, z - lx * b + lz * a]; };
// Bildschirm mit Standfuß; y = Höhe der Tischplatte
const monitor = (c, x, y, z, mat, { w = 0.52, h = 0.31, ry = 0 } = {}) => {
  const L = local(x, z, ry), cy = y + 0.13 + h / 2, B = (bw, bh, bd, m, lx, yy, lz, hex) => { const p = L(lx, lz); c.box(bw, bh, bd, m, p[0], yy, p[1], { ry, hex }); };
  B(w, h, 0.03, satin(), 0, cy, 0, DARK); B(w * 0.66, h * 0.66, 0.035, satin(), 0, cy, -0.03, 0x1b1c1e); B(w - 0.03, h - 0.035, 0.004, mat, 0, cy + 0.006, 0.0155); B(0.06, 0.2, 0.025, satin(), 0, y + 0.1, -0.05, 0x1b1c1e); B(0.25, 0.014, 0.17, satin(), 0, y + 0.007, -0.03, 0x1b1c1e);
};
const keyboard = (c, x, y, z, ry = 0) => { const L = local(x, z, ry); c.box(0.44, 0.018, 0.15, satin(), x, y + 0.009, z, { ry, hex: 0x202224 }); for (let i = 0; i < 4; i++) { const p = L(-0.01, -0.045 + i * 0.03); c.box(0.4, 0.008, 0.023, matt(), p[0], y + 0.021, p[1], { ry, hex: 0x35383b }); } const p = L(0.31, 0.01); c.soft(0.06, 0.032, 0.1, satin(), p[0], y + 0.016, p[1], { ry, hex: 0x202224, n: 0 }); };
const papers = (c, x, y, z, r, n = 3) => { for (let i = 0; i < n; i++) c.box(0.21, 0.0015 + r() * 0.004, 0.297, 'paper', x + (r() - 0.5) * 0.12, y + 0.003 + i * 0.004, z + (r() - 0.5) * 0.08, { ry: (r() - 0.5) * 1.1 }); };
const phone = (c, x, y, z, ry = 0) => { const L = local(x, z, ry); c.box(0.2, 0.045, 0.2, satin(), x, y + 0.028, z, { ry, rx: 0.12, hex: 0x2a2c2f }); let p = L(-0.062, 0); c.soft(0.05, 0.035, 0.21, satin(), p[0], y + 0.07, p[1], { ry, hex: 0x1b1c1e, n: 0 }); p = L(0.04, -0.05); c.box(0.085, 0.004, 0.045, satin(), p[0], y + 0.058, p[1], { ry, rx: 0.12, hex: 0x5a7262 }); };
const VIAL = [[0.001, 0], [0.03, 0], [0.033, 0.006], [0.033, 0.085], [0.026, 0.1], [0.013, 0.108], [0.013, 0.122]], CAP = [[0.016, 0.118], [0.016, 0.142], [0.001, 0.143]], FLASK = [[0.001, 0], [0.05, 0], [0.054, 0.008], [0.018, 0.105], [0.016, 0.15], [0.02, 0.153]], BEAKER = [[0.001, 0.003], [0.034, 0.003], [0.036, 0.01], [0.036, 0.1], [0.039, 0.103]];
const vial = (c, x, y, z, r) => { const s = 0.75 + r() * 0.7; c.lathe(VIAL, r() < 0.5 ? gloss() : satin(), x, y, z, { s, seg: 9, hex: pick(r, [0x4a2408, 0x4a2408, 0xd8d6cd, 0xd8d6cd, 0x27506e, 0x7a7f80]) }); c.lathe(CAP, satin(), x, y, z, { s, seg: 9, hex: pick(r, [0xe0ded6, 0x1c1d1f, 0x8c2a22]) }); if (r() < 0.7) c.cyl(0.0338 * s, 0.0338 * s, 0.045 * s, matt(), x, y + 0.045 * s, z, { seg: 9, open: true, hex: 0xcfcbbd }); };
const mbox = (c, x, y, z, r) => { const w = 0.07 + r() * 0.09, h = 0.05 + r() * 0.11, d = 0.05 + r() * 0.06, col = pick(r, [0x3f6f9a, 0x9a3a32, 0x4a7f58, 0x8a7f3a, 0x6a6f78]), ry = (r() - 0.5) * 0.5; c.box(w, h, d, matt(), x, y + h / 2, z, { ry, hex: 0xd2cfc4 }); c.box(w * 1.004, h * 0.28, d * 1.01, matt(), x, y + h * 0.66, z, { ry, hex: col }); return w; };
const roll = (c, x, y, z, r) => { const R = 0.035 + r() * 0.03; c.cyl(R, R, 0.09, matt(), x, y + 0.045, z, { seg: 14, hex: 0xcfccc0 }); c.cyl(R * 0.35, R * 0.35, 0.092, matt(), x, y + 0.045, z, { seg: 8, hex: 0x6b6252 }); };
const binder = (c, x, y, z, r) => { const h = 0.29 + r() * 0.03, w = 0.045 + r() * 0.03, tilt = r() < 0.2 ? (r() - 0.5) * 0.35 : 0; c.box(w, h, 0.23, matt(), x, y + h / 2, z, { hex: pick(r, [0x1f2226, 0x2b4a78, 0x7a2622, 0x365a3c, 0x8b8d8e, 0x1f2226]), rz: tilt }); c.box(w * 0.7, 0.09, 0.004, matt(), x, y + h * 0.62, z + 0.115, { hex: 0xd9d5c8, rz: tilt }); return w; };

// Regalböden füllen: Ausstattung je Schauplatz
const KIT = {
  hospital: ['mbox', 'mbox', 'vials', 'roll', 'cardbox', 'medbox', 'binders', 'mbox', 'linen'],
  lab: ['binders', 'vials', 'cardbox', 'flask', 'canister', 'mbox', 'binders'],
  garage: ['jerrycan', 'canister', 'toolbox', 'cans', 'cardbox', 'spray', 'gallon'],
  tunnel: ['toolbox', 'canister', 'cans', 'cardbox', 'jerrycan', 'spray'],
  subway: ['cardbox', 'toolbox', 'canister', 'binders', 'cardbox'],
  mall: ['cardbox', 'cardbox', 'cleaner', 'cans', 'binders'],
  street: ['cardbox', 'canister', 'cans'],
  home: ['books', 'cardbox', 'cans', 'boombox', 'suitcase', 'toolbox'],
};
const shelfFill = (c, r, x0, x1, y, z, d, h, theme, dens = 0.8) => {
  let x = x0 + 0.02; const kit = KIT[theme] || KIT.hospital;
  while (x < x1 - 0.1) {
    if (r() > dens) { x += 0.12 + r() * 0.2; continue; }
    const k = pick(r, kit), room = x1 - x, ry = (r() - 0.5) * 0.25; let w = 0.2;
    const M = (n, o, bw) => { w = bw; if (bw < room + 0.02) c.model(n, x + bw / 2, y, z + (r() - 0.5) * 0.04, { ry, lo: true, ...o }); };
    if (k === 'mbox') { w = 0; for (let i = 0; i < 3 && w < room - 0.12; i++) w += mbox(c, x + w + 0.06, y, z + (r() - 0.5) * d * 0.4, r) + 0.015; }
    else if (k === 'vials') { w = Math.min(room, 0.28); for (let i = 0; i < 5; i++) vial(c, x + 0.04 + r() * (w - 0.07), y, z + (r() - 0.5) * d * 0.6, r); }
    else if (k === 'flask') { w = Math.min(room, 0.3); for (let i = 0; i < 3; i++) c.lathe(i % 2 ? FLASK : BEAKER, paintMat('glass'), x + 0.06 + i * 0.09, y, z + (r() - 0.5) * d * 0.3, { seg: 12, hex: 0xa9c2c4 }); }
    else if (k === 'roll') { w = 0.2; for (let i = 0; i < 2; i++) roll(c, x + 0.05 + i * 0.1, y, z + (r() - 0.5) * 0.1, r); }
    else if (k === 'binders') { w = 0; const n = 2 + Math.floor(r() * 4); for (let i = 0; i < n && w < room - 0.06; i++) w += binder(c, x + w + 0.03, y, z + 0.02, r) + 0.004; }
    else if (k === 'linen') { w = Math.min(room, 0.42); const n = 1 + Math.floor(r() * 3); if (w > 0.3) for (let i = 0; i < n; i++) c.soft(w - 0.04, 0.07, d * 0.75, 'sheet', x + w / 2, y + 0.035 + i * 0.066, z, { r: 0.03, n: 0.006, seed: i + x }); }
    else if (k === 'cardbox') M('cardbox', { w: 0.36, h: Math.min(h - 0.04, 0.3), d: d * 0.85, ry: ry * 0.5 }, 0.38);
    else if (k === 'books') M('books', { s: 1 }, 0.17); else if (k === 'medbox') M('medbox', { s: 0.75 }, 0.42);
    else M(k, { s: Math.min(1, (h - 0.03) / { jerrycan: 0.5, canister: 0.32, toolbox: 0.3, cans: 0.08, spray: 0.23, gallon: 0.27, cleaner: 0.32, boombox: 0.47, suitcase: 0.56 }[k]) }, { jerrycan: 0.38, canister: 0.3, toolbox: 0.44, cans: 0.18, spray: 0.1, gallon: 0.2, cleaner: 0.18, boombox: 0.6, suitcase: 0.7 }[k]);
    x += w + 0.02 + r() * 0.06;
  }
};

// ================= Klinik =================
const mattress = (c, w, l, y, z, o, r) => {
  c.soft(w, 0.13, l, o.blood ? 'mattress_blood' : 'mattress', 0, y + 0.065, z, { r: 0.05, n: 0.012, f: 5, seed: r() * 9 });
};
re('bed', ['bedframe'], (c, o, r) => {
  c.model('bedframe', 0, 0, 0, { w: 0.95, h: 1.1, d: 2.08 }); mattress(c, 0.84, 1.9, 0.42, 0.01, o, r);
  if (o.body) { c.geo(shroudGeo(0.8, 1.84, 0.13, r() * 9), o.blood ? 'sheet_blood' : 'sheet', 0, 0.55, 0.02); return; }
  c.soft(0.56, 0.13, 0.36, 'sheet', (r() - 0.5) * 0.12, 0.6, -0.72, { r: 0.06, n: 0.02, puff: 0.02, seed: r() * 9, ry: (r() - 0.5) * 0.4 });
  if (!o.noSheet) {   // zurückgeschlagene Decke
    const s = r() * 9, tw = (r() - 0.5) * 0.3, k = 0.85 + r() * 0.35; c.geo(sheetGeo(16, 20, (u, v) => { const x = (u - 0.5) * 1.16, a = Math.abs(x), over = Math.max(0, a - 0.43), z = -0.32 * k + v * 1.2 * k; return [Math.sign(x) * Math.min(a, 0.43 + 0.02 * Math.sin(z * 14 + s)) + tw * (1 - v) * 0.3, 0.567 + Math.max(0, 0.05 * Math.sin(x * 5 + s + z * 3) * Math.sin(z * 6 + s) + 0.035 * Math.exp(-v * 9)) - over * (1.0 + 0.2 * Math.sin(z * 9 + s)), z]; }, { su: 1.16, sv: 1.2, two: false }), o.blood ? 'sheet_blood' : 'sheet');
  }
});
re('bed_flipped', ['bedframe'], (c, o, r) => { c.model('bedframe', 0, 0.47, -0.52, { w: 0.92, h: 1.0, d: 2.0, ry: H, rx: H }); c.soft(1.85, 0.13, 0.8, 'mattress', 0.05, 0.36, 0.3, { rx: 1.15, r: 0.05, n: 0.02, puff: -0.05, seed: r() * 9 }); });
re('gurney', [], (c, o, r) => {
  const t = met(), T = (p, R = 0.013, e = {}) => c.tube(p, R, t, { hex: ALU, ...e }), w = 0.29, l = 0.93;
  T([[-w, 0.8, -l], [w, 0.8, -l], [w, 0.8, l], [-w, 0.8, l]], 0.017, { closed: true, bend: 0.09 }); c.box(0.54, 0.022, 1.78, t, 0, 0.81, 0, { hex: STEEL });
  T([[-0.23, 0.17, -0.7], [0.23, 0.17, -0.7], [0.23, 0.17, 0.7], [-0.23, 0.17, 0.7]], 0.015, { closed: true, bend: 0.05 });
  for (const x of [-0.24, 0.24]) { T([[x, 0.79, -0.62], [x, 0.18, 0.42]]); T([[x * 0.92, 0.79, 0.62], [x * 0.92, 0.18, -0.42]]); T([[x, 0.17, -0.7], [x, 0.11, -0.7]]); T([[x, 0.17, 0.7], [x, 0.11, 0.7]]); castor(c, x, -0.7, 0.062); castor(c, x, 0.7, 0.062); }
  T([[-0.24, 0.48, 0.02], [0.24, 0.48, 0.02]], 0.009); T([[-w, 0.8, l - 0.05], [-w, 0.92, l + 0.05], [w, 0.92, l + 0.05], [w, 0.8, l - 0.05]], 0.012, { bend: 0.06 });
  for (const s of [-1, 1]) { const up = r() < 0.6, y = up ? 1.03 : 0.72; T([[s * 0.315, 0.8, -0.45], [s * 0.325, y, -0.4], [s * 0.325, y, 0.4], [s * 0.315, 0.8, 0.45]], 0.009, { bend: 0.05 }); for (const z of [-0.2, 0, 0.2]) T([[s * 0.318, 0.8, z], [s * 0.325, y, z]], 0.006, { seg: 5 }); }
  c.soft(0.56, 0.09, 1.82, o.blood ? 'mattress_blood' : 'mattress', 0, 0.867, 0, { r: 0.035, n: 0.007, seed: r() * 9 });
  if (o.body) c.geo(shroudGeo(0.58, 1.84, 0.17, r() * 9), o.blood ? 'sheet_blood' : 'sheet', 0, 0.91, 0);
  else { c.soft(0.42, 0.1, 0.28, 'sheet', 0, 0.94, -0.72, { r: 0.045, n: 0.012, puff: 0.015, ry: (r() - 0.5) * 0.3, seed: r() * 9 }); if (r() < 0.55) for (const z of [-0.25, 0.4]) c.box(0.6, 0.004, 0.05, matt(), 0, 0.917, z, { hex: 0x34373a, ry: (r() - 0.5) * 0.2 }); }
});
re('ivstand', [], (c, o) => {
  star(c, 0.27); const T = (p, R, e = {}) => c.tube(p, R, met(), { hex: ALU, ...e }); T([[0, 0.1, 0], [0, 1.2, 0]], 0.013); T([[0, 1.15, 0], [0, 1.93, 0]], 0.009); c.cyl(0.02, 0.02, 0.06, satin(), 0, 1.18, 0, { hex: DARK });
  for (const s of [-1, 1]) T([[0, 1.92, 0], [s * 0.06, 1.95, 0], [s * 0.15, 1.93, 0], [s * 0.16, 1.97, 0]], 0.005, { bend: 0.03, seg: 5 });
  if (o.empty) return; c.soft(0.12, 0.2, 0.035, paintMat('glass'), 0.15, 1.79, 0, { r: 0.016, n: 0.004, hex: 0xd6e2da, sx: 4 }); c.box(0.07, 0.09, 0.002, matt(), 0.15, 1.79, 0.019, { hex: 0xd8d8d0 }); c.cyl(0.011, 0.011, 0.05, paintMat('glass'), 0.15, 1.645, 0, { hex: 0xd8e4de, seg: 8 });
  c.tube([[0.15, 1.62, 0], [0.16, 1.3, 0.02], [0.05, 0.95, 0.06], [0.1, 0.62, 0.05], [0.04, 0.5, 0.05]], 0.003, satin(), { hex: 0xb9c4bf, bend: 0.14, seg: 4 }); c.box(0.09, 0.16, 0.07, satin(), 0, 1.33, 0.045, { hex: 0xc6c7c2 }); c.box(0.06, 0.035, 0.002, satin(), 0, 1.375, 0.081, { hex: 0x26402f });
});
re('wheelchair', ['wheelchair'], (c, o, r) => { c.model('wheelchair', 0, 0, 0, { s: 0.86, ry: (r() - 0.5) * 0.5 }); });
re('counter', [], (c, o, r) => {
  const w = o.w || 3, d = o.d || 0.8, h = o.h || 1.08, n = Math.max(1, Math.round(w / 0.85)), m = o.mat || 'wood_light';
  c.box(w - 0.08, 0.1, d - 0.22, matt(), 0, 0.05, 0.03, { hex: 0x17181a }); c.box(w, h - 0.15, d - 0.12, m, 0, 0.1 + (h - 0.15) / 2, 0.05); for (let i = 0; i < n; i++) c.box(w / n - 0.012, h - 0.22, 0.018, m, -w / 2 + (i + 0.5) * w / n, 0.13 + (h - 0.22) / 2, d / 2 - 0.004);
  c.box(w + 0.06, 0.045, d * 0.62, 'plastic_white', 0, h - 0.022, d * 0.2); c.box(w + 0.02, 0.016, 0.02, met(), 0, h - 0.05, d / 2 + 0.03, { hex: ALU }); c.box(w, 0.035, d * 0.6, 'plastic_grey', 0, 0.76, -d * 0.25); for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) c.box(0.04, 0.76, d * 0.55, m, x, 0.38, -d * 0.27);
  const mon = o.monitors || 0; for (let i = 0; i < mon; i++) { const x = -w / 2 + (i + 0.5) * (w / mon); monitor(c, x, 0.78 + (h - 0.8) * 0.75, -0.17, o.alarm ? screenMat('alarm', { text: 'ALARM', sub: 'QUARANTÄNE · STATION 3' }) : screenMat('ui'), { ry: PI, h: 0.32 }); keyboard(c, x, 0.778, -d * 0.36, PI + (r() - 0.5) * 0.2); }
  if (o.papers) { papers(c, -w / 2 + 0.5, h, d * 0.18, r, 4); papers(c, w / 2 - 0.6, 0.778, -d * 0.3, r, 3); c.model('clipboard', w * 0.12, h, d * 0.2, { ry: 0.6 }); phone(c, w / 2 - 0.35, h, d * 0.12, 0.3); if (w > 2) binder(c, -w / 2 + 0.16, 0.778, -d * 0.3, r); }
});
re('desk', ['desk'], (c, o, r) => {
  const w = o.w || 1.4, d = o.d || 0.7, lab = c.theme === 'lab'; c.model('desk', 0, 0, 0, { w: w + 0.06, h: 0.765, d: d + 0.1, mat: lab ? { tint: 0xb9c2cc } : {} });
  if (o.monitor !== false) { monitor(c, 0.02, 0.765, -d / 2 + 0.2, o.screen ? screenMat(o.screen, o.screenOpts || {}) : 'screen_off', { ry: (r() - 0.5) * 0.12 }); keyboard(c, 0, 0.765, 0.1, (r() - 0.5) * 0.15); }
  if (o.papers) { papers(c, w / 2 - 0.3, 0.765, 0.08, r, 4); c.model('clipboard', -w / 2 + 0.24, 0.765, 0.12, { ry: 0.4 + r() }); } if (r() < 0.6) phone(c, -w / 2 + 0.24, 0.765, -d / 2 + 0.2, 0.2); if (r() < 0.5) c.lathe([[0.001, 0], [0.036, 0], [0.04, 0.09], [0.036, 0.09], [0.033, 0.012], [0.001, 0.012]], gloss(), w / 2 - 0.2, 0.765, -d / 2 + 0.18, { hex: pick(r, [0xb9b4a6, 0x28456a, 0x6a2a24]), seg: 14 });
  if (o.chair !== false) PROPS.chair(c, { x: 0.1, z: d / 2 + 0.3, rot: PI * (o.chairTurn || 0) });
});
re('chair', ['schoolchair', 'monobloc'], (c, o, r) => { const x = o.x && o.z !== undefined && Math.abs(o.x) < 2 ? o.x : 0, z = x || (o.z && Math.abs(o.z) < 1.2) ? o.z || 0 : 0; c.model(c.theme === 'mall' || c.theme === 'street' ? 'monobloc' : 'schoolchair', x, 0, z, { s: 0.88, ry: PI + (r() - 0.5) * 0.7 }); });
re('cabinet', [], (c, o, r) => {
  const w = o.w || 1.0, d = o.d || 0.45, h = o.h || 2.0;
  if (/garage|tunnel|subway|street/.test(c.theme) && hasModel('utilbox2')) { c.model(w > 0.8 ? 'utilbox2' : 'utilbox1', 0, 0, 0, { w, h: Math.min(h, 1.7), d }); return; }
  const m = o.mat || 'plastic_white', dH = h - 0.16, S = (bw, bh, bd, x, y, z) => c.box(bw, bh, bd, m, x, y, z); S(w, h, 0.02, 0, h / 2, -d / 2 + 0.01); for (const s of [-1, 1]) S(0.025, h, d, s * (w / 2 - 0.0125), h / 2, 0); S(w, 0.03, d, 0, h - 0.015, 0); S(w, 0.1, d - 0.03, 0, 0.05, -0.015); S(0.025, h - 0.1, d - 0.05, 0, h / 2, -0.02);
  for (let i = 0; i < 5; i++) { const y = 0.1 + i * (dH / 5); c.box(w - 0.05, 0.016, d - 0.05, m, 0, y + 0.008, -0.01); for (const s of [-1, 1]) shelfFill(c, r, s < 0 ? -w / 2 + 0.03 : 0.02, s < 0 ? -0.02 : w / 2 - 0.03, y + 0.016, -0.03, d - 0.12, dH / 5 - 0.02, c.theme, 0.72); }
  for (const s of [-1, 1]) {   // Glastüren mit Rahmen, eine manchmal offen
    const open = r() < 0.22 ? 1.1 + r() * 0.8 : 0, hx = s * (w / 2 - 0.012), L = local(hx, d / 2 + 0.004, -s * open), W = w / 2 - 0.014, P = (bw, bh, mt, lx, y, e = {}) => { const p = L(-s * lx, 0.01 + (e.dz || 0)); c.box(bw, bh, e.d || 0.02, mt, p[0], y, p[1], { ry: -s * open, ...e }); };
    P(0.05, dH, m, 0.025, 0.12 + dH / 2); P(0.05, dH, m, W - 0.025, 0.12 + dH / 2); P(W, 0.05, m, W / 2, 0.145); P(W, 0.05, m, W / 2, 0.095 + dH); P(W - 0.09, dH - 0.09, 'glass_frost', W / 2, 0.12 + dH / 2, { d: 0.006 }); P(0.012, 0.13, met(), W - 0.03, h * 0.52, { dz: 0.022, hex: ALU });
  }
});
re('shelf', [], (c, o, r) => {
  const w = o.w || 1.2, d = o.d || 0.5, h = o.h || 2.0, m = met(), th = c.theme;
  for (const x of [-w / 2 + 0.018, w / 2 - 0.018]) for (const z of [-d / 2 + 0.018, d / 2 - 0.018]) { c.box(0.036, h, 0.004, m, x, h / 2, z + (z > 0 ? 0.016 : -0.016), { hex: STEEL }); c.box(0.004, h, 0.036, m, x + (x > 0 ? 0.016 : -0.016), h / 2, z, { hex: STEEL }); }
  for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) { c.box(0.004, 0.02, d * 1.25, m, x, h * 0.3, 0, { rx: 0.62, hex: STEEL }); c.box(0.004, 0.02, d * 1.25, m, x, h * 0.72, 0, { rx: -0.62, hex: STEEL }); }
  for (let i = 0; i < 5; i++) { const y = 0.1 + i * (h - 0.15) / 4; c.box(w - 0.01, 0.028, d - 0.01, 'metal', 0, y, 0); if (i < 4) shelfFill(c, r, -w / 2 + 0.05, w / 2 - 0.05, y + 0.015, 0, d - 0.08, (h - 0.15) / 4 - 0.04, th, 0.82); else if (r() < 0.6) c.model('cardbox', (r() - 0.5) * w * 0.4, y + 0.014, 0, { s: 0.9, ry: r() }); }
});
re('curtain', [], (c, o, r) => { const w = o.w || 2.2; c.tube([[-w / 2, 2.75, 0], [w / 2, 2.75, 0]], 0.012, met(), { hex: ALU }); for (const x of [-w / 2 + 0.05, 0, w / 2 - 0.05]) c.tube([[x, 2.75, 0], [x, 3.0, 0]], 0.006, met(), { hex: ALU, seg: 5 }); c.geo(curtainGeo(w, 2.06, r() * 9), 'curtain', 0, 2.735, 0); });
re('monitor_stand', [], (c, o) => {
  star(c, 0.25); c.tube([[0, 0.1, 0], [0, 1.28, 0]], 0.016, met(), { hex: ALU }); c.box(0.3, 0.02, 0.24, satin(), 0, 0.92, 0.02, { hex: 0xb9bab4 }); c.box(0.38, 0.3, 0.1, satin(), 0, 1.43, 0, { hex: 0xb7b9b4 }); c.box(0.3, 0.2, 0.08, satin(), 0, 1.43, -0.07, { hex: 0x9b9d99 });
  c.box(0.29, 0.2, 0.004, screenMat('ecg', { text: o.flat ? '---' : 'HF 0', color: o.flat ? '#ff5555' : '#2cff7a' }), -0.015, 1.45, 0.052); for (let i = 0; i < 5; i++) c.cyl(0.011, 0.011, 0.01, satin(), 0.163, 1.36 + i * 0.045, 0.053, { rx: H, seg: 8, hex: i === 2 ? 0x8c2a22 : 0x4c5054 });
  c.tube([[-0.17, 1.33, 0.05], [-0.2, 1.0, 0.09], [-0.1, 0.7, 0.05], [-0.13, 0.94, 0.08]], 0.004, satin(), { hex: 0x3a4a56, bend: 0.12, seg: 4 }); c.tube([[0.05, 1.3, -0.05], [0.09, 0.8, -0.04], [0.02, 0.35, -0.06]], 0.005, satin(), { hex: 0x1a1b1d, bend: 0.15, seg: 4 });
});
re('optable', [], (c, o, r) => {
  c.box(0.56, 0.09, 1.05, 'steel', 0, 0.06, 0.1); c.box(0.4, 0.08, 0.6, 'steel', 0, 0.14, 0); c.box(0.26, 0.5, 0.34, 'steel', 0, 0.42, 0); c.box(0.21, 0.2, 0.28, met(), 0, 0.74, 0, { hex: ALU }); c.box(0.5, 0.045, 1.72, 'steel', 0, 0.86, 0.04);
  for (const [z, l, w] of [[-0.87, 0.26, 0.3], [-0.42, 0.6, 0.52], [0.12, 0.44, 0.52]]) c.soft(w, 0.07, l - 0.02, satin(), 0, 0.918, z, { hex: 0x15181a, r: 0.025, n: 0.003 }); for (const s of [-1, 1]) { c.soft(0.245, 0.07, 0.62, satin(), s * 0.135, 0.918, 0.67, { hex: 0x15181a, r: 0.025, n: 0.003, ry: s * 0.02 }); c.tube([[s * 0.29, 0.86, -0.6], [s * 0.29, 0.86, 0.75]], 0.011, met(), { hex: ALU }); c.box(0.62, 0.003, 0.05, matt(), 0, 0.958, s * 0.35, { hex: 0x3b3f42 }); }
  c.soft(0.16, 0.05, 0.56, satin(), 0.5, 0.9, -0.52, { hex: 0x15181a, ry: 1.25, r: 0.02, n: 0.002 }); c.tube([[0.28, 0.86, -0.5], [0.5, 0.87, -0.52]], 0.012, met(), { hex: ALU });
});
re('cart', [], (c, o, r) => {
  if (/garage|tunnel|subway|street/.test(c.theme) && hasModel('toolcart')) { c.model('toolcart', 0, 0, 0, { w: 0.9, h: 0.88, d: 0.52 }); c.model('toolbox', 0.05, 0.86, 0, { s: 0.9, ry: 0.4 }); return; }
  const T = (p, R = 0.011, e = {}) => c.tube(p, R, met(), { hex: ALU, ...e }); for (const s of [-1, 1]) T([[s * 0.29, 0.07, -0.2], [s * 0.29, 0.97, -0.2], [s * 0.29, 0.97, 0.2], [s * 0.29, 0.07, 0.2]], 0.011, { bend: 0.07 }); for (const x of [-0.29, 0.29]) for (const z of [-0.2, 0.2]) castor(c, x, z, 0.04);
  for (const y of [0.16, 0.5, 0.86]) { c.box(0.58, 0.012, 0.42, 'steel', 0, y, 0); T([[-0.285, y + 0.045, -0.205], [0.285, y + 0.045, -0.205], [0.285, y + 0.045, 0.205], [-0.285, y + 0.045, 0.205]], 0.005, { closed: true, bend: 0.03, seg: 5 }); }
  // o.frei: oben bleibt Platz für Fundstücke
  if (!o.frei) { for (let i = 0; i < 4; i++) vial(c, -0.22 + r() * 0.2, 0.866, -0.14 + r() * 0.2, r); c.soft(0.2, 0.03, 0.14, met(), 0.13, 0.885, 0.05, { hex: 0xa7abad, n: 0, r: 0.014, puff: -0.012 }); mbox(c, 0.2, 0.866, -0.12, r); roll(c, 0.02, 0.866, -0.13, r); } if (r() < 0.6) c.model('medbox', 0, 0.506, 0, { s: 0.8, ry: r() }); else { mbox(c, -0.15, 0.506, 0, r); mbox(c, 0.02, 0.506, 0.04, r); roll(c, 0.17, 0.506, 0, r); } c.soft(0.42, 0.09, 0.3, 'sheet', 0, 0.21, 0, { r: 0.04, n: 0.012, seed: r() * 9 });
});
re('sink', [], (c) => {
  c.box(0.6, 0.05, 0.48, gloss(), 0, 0.9, 0, { hex: WHITE }); c.soft(0.56, 0.18, 0.42, gloss(), 0, 0.81, 0, { hex: WHITE, r: 0.08, n: 0 }); c.soft(0.42, 0.012, 0.27, gloss(), 0, 0.923, 0.04, { hex: 0x8d918f, r: 0.005, n: 0 }); c.cyl(0.018, 0.018, 0.005, met(), 0, 0.93, 0.04, { hex: 0x4a4d4f, seg: 12 });
  c.tube([[0, 0.92, -0.17], [0, 1.14, -0.17], [0, 1.16, 0.0], [0, 1.1, 0.0]], 0.011, met(), { hex: ALU, bend: 0.07 }); c.box(0.02, 0.015, 0.11, met(), 0.05, 0.96, -0.14, { hex: ALU, ry: 0.4 }); c.tube([[0, 0.72, 0], [0, 0.5, 0], [0, 0.46, -0.1], [0, 0.5, -0.22]], 0.02, met(), { hex: ALU, bend: 0.06 });
  c.box(0.54, 0.68, 0.015, satin(), 0, 1.52, -0.215, { hex: 0x54585a }); c.box(0.5, 0.64, 0.004, colorMat(0x9aa5a8, 0.03, 1), 0, 1.52, -0.206); c.box(0.11, 0.2, 0.09, satin(), 0.4, 1.35, -0.18, { hex: WHITE }); c.box(0.26, 0.34, 0.12, satin(), -0.48, 1.45, -0.165, { hex: WHITE }); c.box(0.2, 0.05, 0.002, 'paper', -0.48, 1.27, -0.12);
});
re('vending', [], (c, o, r) => {
  const body = o.color ? colorMat(o.color, 0.4, 0.2) : 'plastic_red', lit = !o.off; for (const s of [-1, 1]) c.box(0.05, 1.85, 0.74, body, s * 0.425, 0.925, 0); c.box(0.9, 1.85, 0.04, body, 0, 0.925, -0.355); c.box(0.9, 0.22, 0.74, body, 0, 1.74, 0); c.box(0.9, 0.42, 0.74, body, 0, 0.27, 0); c.box(0.84, 0.06, 0.66, matt(), 0, 0.03, 0, { hex: BLACK }); c.box(0.2, 1.2, 0.7, body, 0.32, 1.06, 0.01);
  c.box(0.6, 1.14, 0.01, lit ? emissiveMat(0xdfe8ff, 0.5, 0x334455) : satin(), -0.1, 1.06, -0.32, lit ? {} : { hex: 0x2a2d30 }); const col = [0xb03226, 0x2a5fa8, 0xd8a820, 0x2f8a48, 0xd8d6cc, 0x6a2f86, 0xd06a1c];
  for (let i = 0; i < 5; i++) { const y = 0.52 + i * 0.225; c.box(0.62, 0.012, 0.5, met(), -0.1, y, -0.05, { hex: STEEL }); c.box(0.62, 0.03, 0.006, satin(), -0.1, y, 0.2, { hex: 0xb9bbb8 }); for (let k = 0; k < 6; k++) { if (r() < 0.22) continue; const x = -0.35 + k * 0.1, hx = col[(i * 3 + k) % 7]; if (i < 2) { c.cyl(0.032, 0.032, 0.12, gloss(), x, y + 0.066, 0.13, { hex: hx, seg: 10 }); c.cyl(0.026, 0.032, 0.012, met(), x, y + 0.132, 0.13, { hex: ALU, seg: 10 }); } else c.soft(0.08, 0.13, 0.04, satin(), x, y + 0.07, 0.13, { hex: hx, r: 0.018, n: 0.006, sx: 3, sz: 3, seed: k }); } }
  c.box(0.62, 1.16, 0.008, 'glass', -0.1, 1.06, 0.355); for (const [w, h, x, y] of [[0.68, 0.035, -0.1, 1.65], [0.68, 0.035, -0.1, 0.475], [0.035, 1.18, -0.425, 1.06], [0.035, 1.18, 0.225, 1.06]]) c.box(w, h, 0.03, satin(), x, y, 0.36, { hex: DARK });
  c.box(0.5, 0.14, 0.02, matt(), -0.1, 0.3, 0.365, { hex: 0x0a0a0b }); c.box(0.52, 0.16, 0.012, satin(), -0.1, 0.3, 0.372, { hex: 0x2b2d30 }); c.box(0.12, 0.05, 0.006, lit ? emissiveMat(0x7fd0ff, 1.4, 0x102030) : 'screen_off', 0.32, 1.38, 0.364); for (let i = 0; i < 12; i++) c.box(0.026, 0.022, 0.01, satin(), 0.284 + (i % 3) * 0.036, 1.31 - Math.floor(i / 3) * 0.032, 0.366, { hex: 0xa9abab }); c.box(0.05, 0.012, 0.01, satin(), 0.32, 1.13, 0.366, { hex: 0x050505 }); c.box(0.09, 0.09, 0.01, met(), 0.32, 1.02, 0.364, { hex: ALU });
});
re('chairs_row', ['schoolchair'], (c, o, r) => {
  const n = o.n || 4; c.tube([[-n * 0.28 + 0.04, 0.37, -0.02], [n * 0.28 - 0.04, 0.37, -0.02]], 0.02, met(), { hex: 0x3a3d40, seg: 6 });
  for (let i = 0; i < n; i++) c.model('schoolchair', -(n - 1) * 0.28 + i * 0.56, 0, 0.02, { s: 0.86, ry: (r() - 0.5) * 0.08, mat: i % 5 === 3 ? { tint: 0xc9b09a } : {} });
});
re('plant', ['plant2', 'plant3', 'fern'], (c, o, r) => {
  const p = 0x2b2c2e; c.lathe([[0.001, 0], [0.155, 0], [0.165, 0.02], [0.21, 0.36], [0.225, 0.38], [0.215, 0.4], [0.195, 0.39], [0.19, 0.34]], satin(), 0, 0, 0, { hex: pick(r, [p, 0x6a4a38, 0xa9a59a]), seg: 20 }); c.cyl(0.192, 0.192, 0.02, 'soil', 0, 0.345, 0, { seg: 16 });
  const k = pick(r, ['plant2', 'plant3', 'fern']); c.model(k, 0, 0.34, 0, { s: k === 'fern' ? 0.95 : 1.45, ry: r() * 6 }); if (k !== 'fern') c.model(k, 0.03, 0.33, -0.02, { s: 1.0, ry: r() * 6 });
});
re('boxes', ['cardbox', 'crate1'], (c, o, r) => {
  const n = o.n || 4, k = Math.max(1, Math.ceil(n * 0.6)), top = [], ind = /garage|tunnel|subway/.test(c.theme);
  for (let i = 0; i < n; i++) {
    const base = i < k, w = 0.4 + r() * 0.14, h = 0.3 + r() * 0.1, d = 0.36 + r() * 0.12, x = base ? -0.3 + (k > 1 ? i / (k - 1) : 0.5) * 0.6 : top[(i - k) % k].x + (r() - 0.5) * 0.14, z = base ? (r() - 0.5) * 0.3 : top[(i - k) % k].z + (r() - 0.5) * 0.1, y = base ? 0 : top[(i - k) % k].h; if (base) top.push({ x, z, h });
    if (ind && r() < 0.35) c.model('crate1', x, y, z, { w: w + 0.1, h, d, ry: (r() - 0.5) * 0.5 }); else c.model('cardbox', x, y, z, { w, h, d, ry: (r() - 0.5) * 0.6 });
  }
});
re('debris', [], (c, o, r) => {
  const w = o.w || 1.6, st = 'concrete', home = /home|mall|street/.test(c.theme);
  for (let i = 0; i < 9; i++) { const a = (r() - 0.5) * w * 0.8, b = (r() - 0.5) * 0.5, s = 0.13 + r() * 0.13; c.rock(s * (1.25 - Math.abs(a) / w), i % 3 ? st : 'concrete_dark', a, 0.1 + (1 - Math.abs(a) / (w * 0.5)) * 0.28 * r(), b, { seed: 1 + r() * 16, ry: r() * 6 }); }
  for (let i = 0; i < 16; i++) c.rock(0.025 + r() * 0.05, st, (r() - 0.5) * w * 1.15, 0.03, (r() - 0.5) * 1.1, { seed: 1 + r() * 16, ry: r() * 6 });
  for (let i = 0; i < 3; i++) { const sw = 0.45 + r() * 0.4, x = (i - 1) * w * 0.28, rz = (r() - 0.5) * 0.7, rx = 0.25 + r() * 0.5; c.box(sw, 0.09, 0.5, st, x, 0.34 + r() * 0.16, (r() - 0.5) * 0.2, { rx, rz, ry: r() * 1.5 }); }
  for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * w * 0.8, h = 0.45 + r() * 0.4; c.tube([[x, 0.2, 0], [x + (r() - 0.5) * 0.2, h, (r() - 0.5) * 0.3], [x + (r() - 0.5) * 0.7, h + 0.05 + r() * 0.12, (r() - 0.5) * 0.6]], 0.006, 'metal_rust', { bend: 0.12, seg: 5 }); }
  if (home) for (let i = 0; i < 9; i++) c.box(0.24, 0.07, 0.115, 'brick', (r() - 0.5) * w, 0.05 + r() * 0.28, (r() - 0.5) * 0.9, { rx: r(), ry: r() * 6, rz: r() * 0.8 }); else for (let i = 0; i < 4; i++) c.box(0.4 + r() * 0.2, 0.016, 0.35 + r() * 0.2, 'h_ceil', (r() - 0.5) * w, 0.16 + r() * 0.42, (r() - 0.5) * 0.8, { rx: r() * 0.7, ry: r() * 6, rz: (r() - 0.5) * 0.7 });
  if (o.pipe) c.tube([[-w * 0.6, 0.55, 0.12], [w * 0.05, 0.7, 0.1], [w * 0.6, 0.86, 0.16]], 0.075, 'metal_rust', { bend: 0.3, seg: 12 });
});
// Tote: echte Figuren in Fallhaltung statt Quader
const CLOTH = { scrubs: 'scrubs', labcoat: 'labcoat', soldier: 'soldier', gown: 'gown', suit: 'suit', security: 'security', sheet: 'patient', fabric_dark: 'civilian2' };
re('body', [], (c, o, r) => {
  const seed = 1 + Math.floor(r() * 90), style = o.sheet ? 0 : seed % 4, out = CLOTH[o.cloth] || (typeof o.cloth === 'string' && /civ/.test(o.cloth) ? o.cloth : 'civilian');
  if (o.sheet) { c.geo(shroudGeo(0.66, 1.9, 0.02, r() * 9), o.blood ? 'sheet_blood' : 'sheet', 0, 0.02, 0.2, { s: [1.15, 1, 1] }); return; }
  for (const p of figureParts({ outfit: out, seed, style, skin: o.skin || (r() < 0.5 ? 'human' : 'zombie3'), hairStyle: r() < 0.35 ? 'long' : 'short', hair: pick(r, [0x1a1410, 0x3a2a1c, 0x57524a, 0x2a1a12]) })) c.geo(p.geo, p.mat);
});
re('barrels', ['barrel1', 'barrel2', 'barrel3'], (c, o, r) => { const n = o.n || 3, set = c.theme === 'lab' ? ['barrel2', 'barrel2', 'barrel1'] : ['barrel3', 'barrel1', 'barrel3', 'barrel2']; for (let i = 0; i < n; i++) c.model(set[(i + Math.floor(r() * 2)) % set.length], (i % 2) * 0.62 - 0.3 + (r() - 0.5) * 0.04, 0, Math.floor(i / 2) * 0.62 - 0.3, { s: 1, ry: r() * 6 }); });
re('wallclock', ['clock'], (c) => { c.model('clock', 0, 2.08, 0.022, { s: 1.08 }); });
re('fire_ext', ['extinguisher'], (c) => { c.model('extinguisher', 0, 0.52, 0.125, { s: 0.95 }); c.box(0.13, 0.34, 0.02, satin(), 0, 0.84, 0.01, { hex: 0x9a1f18 }); c.box(0.2, 0.2, 0.004, signMat('🧯', { bg: '#b01810', fg: '#ffffff', w: 128, h: 128, fontPx: 86 }), 0, 1.6, 0.006); });
re('trash', [], (c, o, r) => {
  if (/garage|tunnel|street/.test(c.theme) && hasModel('trashcan')) { c.model('trashcan', 0, 0, 0, { s: 0.75, ry: r() * 6 }); return; }
  c.lathe([[0.001, 0], [0.16, 0], [0.165, 0.02], [0.2, 0.58], [0.208, 0.6], [0.2, 0.61], [0.19, 0.59], [0.16, 0.05], [0.001, 0.05]], satin(), 0, 0, 0, { hex: 0x5b5f62, seg: 20 }); c.soft(0.3, 0.22, 0.3, gloss(), 0, 0.5, 0, { hex: 0x15161a, n: 0.03, f: 9, r: 0.12, seed: r() * 9 }); for (let i = 0; i < 4; i++) c.rock(0.035 + r() * 0.02, 'paper', (r() - 0.5) * 0.18, 0.62, (r() - 0.5) * 0.18, { seed: r() * 16, flat: 0.9 }); if (r() < 0.6) c.rock(0.04, 'paper', 0.3, 0.035, 0.12, { seed: r() * 16 });
});
re('toilet', [], (c) => { const m = gloss(), h = { hex: 0xd2d1c9 }; c.lathe([[0.001, 0], [0.13, 0], [0.12, 0.1], [0.115, 0.2], [0.17, 0.33], [0.19, 0.39], [0.165, 0.39], [0.13, 0.3], [0.05, 0.22], [0.001, 0.21]], m, 0, 0, 0.08, { ...h, s: [1, 1, 1.28], seg: 20 }); c.geo(new THREE.TorusGeometry(0.165, 0.022, 8, 24), satin(), 0, 0.402, 0.08, { rx: H, s: [1, 1.28, 0.6], hex: 0xbdbbb2 }); c.box(0.38, 0.34, 0.16, m, 0, 0.6, -0.22, h); c.box(0.4, 0.03, 0.18, m, 0, 0.785, -0.22, h); c.cyl(0.018, 0.018, 0.012, met(), 0, 0.805, -0.22, { hex: ALU, seg: 12 }); c.box(0.25, 0.32, 0.14, m, 0, 0.26, -0.18, h); });

// ================= Labor =================
re('labbench', [], (c, o, r) => {
  const w = o.w || 2.4, d = o.d || 0.8, n = Math.max(2, Math.round(w / 0.6)), fr = 0xb3bac0;
  c.box(w - 0.06, 0.1, d - 0.12, matt(), 0, 0.05, 0, { hex: BLACK }); c.box(w, 0.75, d - 0.05, satin(), 0, 0.475, 0, { hex: 0x9aa2a8 }); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n, W = w / n - 0.012, z = s * (d / 2 - 0.022); c.box(W, 0.13, 0.02, satin(), x, 0.775, z, { hex: fr }); c.box(W, 0.58, 0.02, satin(), x, 0.405, z, { hex: fr }); c.box(0.13, 0.012, 0.02, met(), x, 0.775, z + s * 0.018, { hex: STEEL }); c.box(0.012, 0.13, 0.02, met(), x + W * 0.36, 0.6, z + s * 0.018, { hex: STEEL }); }
  c.box(w + 0.04, 0.035, d + 0.04, satin(), 0, 0.872, 0, { hex: 0x1d2023 });
  const slot = Math.max(3, Math.floor(w / 0.42)); for (let i = 0; i < slot; i++) {
    const x = -w / 2 + (i + 0.5) * w / slot, z = (r() - 0.5) * d * 0.35, k = r(), y = 0.89;
    if (k < 0.2) c.model('microscope', x, y, z, { s: 0.9, ry: r() * 6 }); else if (k < 0.34) monitor(c, x, y, z - 0.08, r() < 0.4 ? screenMat('ui') : 'screen_off', { w: 0.44, h: 0.27, ry: (r() - 0.5) * 0.8 });
    else if (k < 0.58) { for (let q = 0; q < 4; q++) { const gx = x + (r() - 0.5) * 0.26, gz = z + (r() - 0.5) * 0.24, s = 0.8 + r() * 0.8; c.lathe(q % 2 ? FLASK : BEAKER, paintMat('glass'), gx, y, gz, { seg: 12, s, hex: 0xb4cccd }); if (r() < 0.6) c.cyl(0.03 * s, 0.031 * s, 0.03 * s, paintMat('glass'), gx, y + 0.02 * s, gz, { seg: 10, hex: pick(r, [0x8a5a10, 0x7a1512, 0x1e6a5a]) }); } }
    else if (k < 0.72) { c.box(0.24, 0.012, 0.08, satin(), x, y + 0.03, z, { hex: 0x3f6c8f }); c.box(0.24, 0.012, 0.08, satin(), x, y + 0.075, z, { hex: 0x3f6c8f }); for (const s of [-1, 1]) c.box(0.012, 0.09, 0.08, satin(), x + s * 0.114, y + 0.045, z, { hex: 0x3f6c8f }); for (let q = 0; q < 8; q++) if (r() < 0.8) { const tx = x - 0.092 + q * 0.026; c.cyl(0.008, 0.007, 0.12, paintMat('glass'), tx, y + 0.066, z, { seg: 7, hex: pick(r, [0xb4cccd, 0x9a1f1a, 0xc7a13a]) }); c.cyl(0.0095, 0.0095, 0.016, satin(), tx, y + 0.13, z, { seg: 7, hex: pick(r, [0x8c2a22, 0x2a5fa8, 0xd0cec5]) }); } }
    else if (k < 0.86) { papers(c, x, y, z, r, 3); c.model('clipboard', x + 0.05, y + 0.012, z, { ry: r() * 6, s: 0.9 }); } else { c.box(0.32, 0.24, 0.32, satin(), x, y + 0.12, z, { hex: 0xc3c6c4 }); c.cyl(0.11, 0.12, 0.05, satin(), x, y + 0.26, z, { hex: 0x50565a, seg: 20 }); c.box(0.13, 0.05, 0.004, emissiveMat(0x54ffa0, 0.7, 0x04140a), x - 0.05, y + 0.14, z + 0.162); }
  }
  if (o.shelf) { for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) c.box(0.03, 0.75, 0.03, met(), x, 1.26, -d / 2 + 0.05, { hex: STEEL }); for (const y of [1.28, 1.6]) { c.box(w, 0.02, 0.26, 'steel', 0, y, -d / 2 + 0.15); shelfFill(c, r, -w / 2 + 0.06, w / 2 - 0.06, y + 0.01, -d / 2 + 0.15, 0.2, 0.28, 'lab', 0.75); } }
});
re('freezer', [], (c, o) => {
  c.box(0.8, 1.89, 0.72, 'steel', 0, 1.0, -0.04); c.box(0.72, 0.06, 0.66, matt(), 0, 0.03, -0.02, { hex: BLACK }); c.box(0.78, 1.44, 0.06, 'steel', 0, 0.99, 0.365); c.box(0.78, 0.17, 0.06, satin(), 0, 1.82, 0.365, { hex: 0x2a2e33 }); c.box(0.3, 0.09, 0.006, emissiveMat(o.alarm ? 0xff3030 : 0x38c8ff, 1.5), -0.16, 1.82, 0.397); for (let i = 0; i < 3; i++) c.cyl(0.013, 0.013, 0.01, satin(), 0.12 + i * 0.06, 1.82, 0.4, { rx: H, seg: 10, hex: i ? 0x6d7276 : 0x9a2a22 });
  c.tube([[0.31, 0.78, 0.39], [0.31, 0.8, 0.45], [0.31, 1.34, 0.45], [0.31, 1.36, 0.39]], 0.013, met(), { hex: ALU, bend: 0.04 }); for (let i = 0; i < 6; i++) c.box(0.6, 0.008, 0.01, matt(), 0, 0.12 + i * 0.022, 0.325, { hex: 0x0c0d0e }); c.box(0.2, 0.12, 0.003, signMat('−80 °C\nBIOPROBEN', { bg: '#e8e4d2', fg: '#8a1a12', w: 256, h: 150, fontPx: 44 }), -0.2, 1.45, 0.397); c.box(0.14, 0.2, 0.002, 'paper', -0.22, 1.15, 0.397, { rz: 0.05 });
});
re('console', [], (c, o, r) => {
  const w = o.w || 2.4, n = Math.max(1, Math.round(w / 0.8)), cols = [0x8c2a22, 0xc79a1e, 0x3b7a4a, 0x9aa0a4, 0x9aa0a4, 0x31557e]; c.box(w - 0.06, 0.1, 0.56, matt(), 0, 0.05, -0.02, { hex: BLACK }); c.box(w, 0.66, 0.62, 'metal_dark', 0, 0.43, -0.03); c.box(w, 0.045, 0.52, satin(), 0, 0.82, 0.12, { rx: 0.2, hex: 0x33383d }); c.box(w, 0.42, 0.16, 'metal_dark', 0, 0.98, -0.28);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), W = w / n; c.box(W - 0.02, 0.56, 0.018, satin(), x, 0.42, 0.285, { hex: 0x4b5258 }); c.box(0.1, 0.012, 0.02, met(), x, 0.62, 0.3, { hex: STEEL }); monitor(c, x, 1.02, -0.2, screenMat(o.screen || 'ui', o.screenOpts || {}), { w: 0.6, h: 0.36, ry: (0.5 - (i + 0.5) / n) * 0.25 });
    for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) { const bx = x - W * 0.36 + a * 0.045, bz = 0.05 + b * 0.05; c.box(0.032, 0.012, 0.034, r() < 0.14 ? emissiveMat(pick(r, [0xff5030, 0x50ff80, 0xffb030]), 1.2) : satin(), bx, 0.852 - (bz - 0.12) * 0.2, bz, { rx: 0.2, hex: pick(r, cols) }); } for (let a = 0; a < 3; a++) { c.cyl(0.018, 0.02, 0.02, satin(), x + W * 0.12 + a * 0.06, 0.855, 0.09, { hex: 0x15171a, seg: 14, rx: 0.2 }); c.box(0.018, 0.05, 0.012, satin(), x + W * 0.12 + a * 0.06, 0.85, 0.2, { hex: a === 1 ? 0x8c2a22 : 0x111316, rx: r() - 0.3 }); }
  }
});
re('cellbed', [], (c, o, r) => {
  const T = (p, R = 0.02, e = {}) => c.tube(p, R, met(), { hex: STEEL, ...e }); for (const z of [-0.92, 0.92]) T([[-0.38, 0, z], [-0.38, 0.7, z], [0.38, 0.7, z], [0.38, 0, z]], 0.02, { bend: 0.09 }); for (const x of [-0.38, 0.38]) T([[x, 0.42, -0.92], [x, 0.42, 0.92]]); for (let i = 0; i < 8; i++) c.box(0.76, 0.008, 0.05, met(), 0, 0.42, -0.8 + i * 0.23, { hex: STEEL });
  c.soft(0.74, 0.11, 1.82, 'mattress', 0, 0.485, 0, { r: 0.045, n: 0.014, seed: r() * 9 }); c.soft(0.42, 0.1, 0.3, 'sheet', 0.03, 0.58, -0.7, { r: 0.045, n: 0.018, seed: r() * 9, ry: 0.2 }); c.soft(0.7, 0.05, 0.55, 'fabric_dark', 0, 0.56, 0.55, { r: 0.022, n: 0.02, f: 9, seed: r() * 9, ry: 0.12 });
});
re('hazmat', [], (c, o, r) => {   // Schutzanzug am Haken
  const m = satin(), y = { hex: 0xb9921f, n: 0.022, f: 8, seed: r() * 9 }, t = (p, R) => c.tube(p, R, m, { hex: 0xb9921f, bend: 0.14, seg: 10 }); c.tube([[0, 2.12, 0], [0, 2.12, 0.16], [0, 2.18, 0.2]], 0.008, met(), { hex: ALU, bend: 0.03 }); c.tube([[-0.21, 1.76, 0.16], [0, 1.9, 0.16], [0.21, 1.76, 0.16]], 0.008, met(), { hex: ALU, bend: 0.05 });
  c.soft(0.46, 0.8, 0.19, m, 0, 1.38, 0.16, { ...y, r: 0.09 }); c.soft(0.27, 0.32, 0.24, m, 0, 1.92, 0.19, { ...y, r: 0.11, rx: 0.35 }); c.soft(0.2, 0.13, 0.02, gloss(), 0, 1.9, 0.315, { hex: 0x14181a, n: 0, r: 0.01, rx: 0.35 });
  for (const s of [-1, 1]) { t([[s * 0.2, 1.7, 0.16], [s * 0.28, 1.35, 0.17], [s * 0.27, 0.98, 0.2]], 0.062); c.soft(0.09, 0.15, 0.06, matt(), s * 0.27, 0.9, 0.2, { hex: 0x1c1d1f, n: 0.008 }); t([[s * 0.11, 1.05, 0.16], [s * 0.12, 0.6, 0.18], [s * 0.115, 0.2, 0.17]], 0.082); c.soft(0.12, 0.1, 0.26, matt(), s * 0.115, 0.12, 0.2, { hex: 0x1c1d1f, n: 0.004 }); } c.box(0.022, 0.66, 0.012, matt(), 0.02, 1.36, 0.262, { hex: 0x3a3524 }); c.box(0.16, 0.05, 0.004, signMat('NEXARA', { bg: '#1c2024', fg: '#d8dde0', w: 256, h: 80, fontPx: 48 }), -0.11, 1.58, 0.266);
});
re('crate', ['milcrate', 'crate2'], (c, o, r) => {
  const s = o.s || 1; if (o.mat && /wood/.test(o.mat)) { c.model('crate2', 0, 0, 0, { w: 0.78 * s, h: 0.8 * s, d: 1.18 * s, ry: H }); return; }
  c.model('milcrate', 0, 0, 0, { w: 1.2 * s, h: 0.41 * s, d: 0.78 * s }); c.model('milcrate', (r() - 0.5) * 0.06, 0.4 * s, 0, { w: 1.14 * s, h: 0.41 * s, d: 0.74 * s, ry: (r() < 0.5 ? PI : 0) + (r() - 0.5) * 0.09 });
});

// ================= Straße, Parkhaus, U-Bahn =================
const CAR_COLORS = [0x2a3a52, 0x6b1a1a, 0x8a8f94, 0x1c1c1e, 0xc8c8c2, 0x30452e, 0x7a6a50, 0x3c5a7a, 0x9a9da0];
re('car', [], (c, o, r) => {
  const h = Math.floor(Math.abs((o.x || 0) * 7 + (o.z || 0) * 13)), kind = o.body || (o.van || o.ambulance ? 'van' : o.police ? 'wagon' : ['sedan', 'hatch', 'suv', 'wagon', 'hatch', 'sedan'][h % 6]), col = o.color ?? (o.police ? 0xaeb4b9 : o.ambulance ? 0xd6d2c6 : CAR_COLORS[h % CAR_COLORS.length]), I = drawCar(c, o, r, kind, col);
  const bar = (x, z, w) => { c.box(w, 0.1, 0.24, emissiveMat(0x2050ff, 3), x, I.roof + 0.07, z); };
  if (o.police) { bar(-0.3, -0.15, 0.42); bar(0.3, -0.15, 0.42); c.box(0.18, 0.09, 0.2, satin(), 0, I.roof + 0.06, -0.15, { hex: 0x202326 }); const s = signMat('POLIZEI', { bg: '#1d4fa0', fg: '#ffffff', w: 512, h: 96, fontPx: 78 }); for (const q of [-1, 1]) c.box(1.7, 0.2, 0.008, s, q * (I.side(0.5) + 0.006), 0.66, 0.1, { ry: q * H }); }
  if (o.ambulance) { c.box(0.5, 0.1, 0.24, emissiveMat(0x3060ff, 3), 0, I.roof + 0.07, 0.75); const s = signMat('RETTUNGSDIENST', { bg: '#d84a10', fg: '#ffffff', w: 1024, h: 96, fontPx: 74 }); for (const q of [-1, 1]) c.box(3.2, 0.24, 0.008, s, q * (I.side(0.4) + 0.006), 0.82, -0.5, { ry: q * H }); }
});
re('concrete_barrier', ['barrier1', 'barrier2'], (c, o, r) => { const w = o.w || 2; for (let i = 0, n = Math.max(1, Math.round(w / 1.6)); i < n; i++) c.model(r() < 0.6 ? 'barrier1' : 'barrier2', -w / 2 + (i + 0.5) * w / n, 0, 0, { w: w / n - 0.02, h: 0.84, d: 0.58, ry: r() < 0.5 ? PI : 0 }); });
re('cone', [], (c, o, r) => { const m = satin(); c.box(0.36, 0.03, 0.36, matt(), 0, 0.015, 0, { hex: 0x1d1d1e }); c.lathe([[0.15, 0.03], [0.135, 0.05], [0.106, 0.18]], m, 0, 0, 0, { hex: 0xc8420c, seg: 18 }); c.lathe([[0.106, 0.18], [0.079, 0.3]], m, 0, 0, 0, { hex: 0xd6d4cc, seg: 18 }); c.lathe([[0.079, 0.3], [0.063, 0.37]], m, 0, 0, 0, { hex: 0xc8420c, seg: 18 }); c.lathe([[0.063, 0.37], [0.047, 0.44]], m, 0, 0, 0, { hex: 0xd6d4cc, seg: 18 }); c.lathe([[0.047, 0.44], [0.026, 0.53], [0.001, 0.535]], m, 0, 0, 0, { hex: 0xc8420c, seg: 18 }); void r; });
re('cart_shop', [], (c, o, r) => {
  const T = (p, R = 0.004, e = {}) => c.tube(p, R, met(), { hex: ALU, seg: 4, ...e }), y0 = 0.5, y1 = 0.92, B = [0.2, 0.36], U = [0.27, 0.45], ring = (y, w, d) => T([[-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]], 0.006, { closed: true, bend: 0.05, seg: 5 }); ring(y0, ...B); ring((y0 + y1) / 2, 0.235, 0.405); ring(y1, ...U);
  for (let i = 0; i <= 8; i++) { const f = i / 8 * 2 - 1; for (const s of [-1, 1]) { T([[s * B[0], y0, f * B[1]], [s * U[0], y1, f * U[1]]]); if (i % 2 === 0) T([[f * B[0], y0, s * B[1]], [f * U[0], y1, s * U[1]]]); } T([[-B[0], y0, f * B[1]], [B[0], y0, f * B[1]]]); }
  for (const s of [-1, 1]) T([[s * 0.24, 1.0, -0.52], [s * 0.24, 0.9, -0.44], [s * 0.2, 0.3, -0.38], [s * 0.21, 0.16, -0.36], [s * 0.18, 0.16, 0.42]], 0.011, { bend: 0.09, seg: 6 }); c.tube([[-0.26, 1.0, -0.52], [0.26, 1.0, -0.52]], 0.015, satin(), { hex: 0x9a2018 }); for (const x of [-0.2, 0.2]) for (const z of [-0.35, 0.4]) castor(c, x, z, 0.055); if (r() < 0.6) { c.model('gallon', 0.05, 0.51, 0.1, { ry: 1, s: 0.95 }); c.model('cardbox', -0.04, 0.51, -0.18, { s: 0.62, ry: 0.3 }); }
});
re('bench', [], (c, o) => {
  const w = o.w || 2.0; for (let i = 0; i < 4; i++) c.box(w, 0.035, 0.1, 'wood', 0, 0.45, -0.15 + i * 0.115); for (let i = 0; i < 3; i++) c.box(w, 0.1, 0.03, 'wood', 0, 0.6 + i * 0.125, -0.215 - i * 0.02, { rx: -0.14 });
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) { c.tube([[x, 0.02, 0.2], [x, 0.42, 0.2], [x, 0.42, -0.2], [x, 0.93, -0.29]], 0.022, met(), { hex: 0x34383b, bend: 0.06 }); c.tube([[x, 0.42, -0.16], [x, 0.02, -0.22]], 0.022, met(), { hex: 0x34383b }); for (const z of [0.2, -0.22]) c.cyl(0.045, 0.05, 0.015, met(), x, 0.008, z, { hex: 0x34383b, seg: 12 }); }
});
re('ticket_machine', [], (c, o) => {
  const m = colorMat(o.color || 0x1e4a7a, 0.4, 0.3), S = (w, h, d, x, y, z, hex, mt = satin()) => c.box(w, h, d, mt, x, y, z, { hex }); S(0.54, 0.08, 0.4, 0, 0.04, 0, BLACK); c.box(0.6, 1.5, 0.42, m, 0, 0.83, -0.01); c.box(0.56, 1.44, 0.03, m, 0, 0.83, 0.205); c.box(0.6, 0.14, 0.12, signMat('FAHRKARTEN', { bg: '#e8c020', fg: '#10141a', w: 512, h: 120, fontPx: 70, glow: !o.off }), 0, 1.66, 0.17);
  S(0.42, 0.31, 0.02, 0, 1.28, 0.222, 0x15171a); c.box(0.36, 0.25, 0.006, o.off ? 'screen_off' : screenMat('ui'), 0, 1.28, 0.234); for (let i = 0; i < 12; i++) S(0.03, 0.026, 0.012, -0.17 + (i % 3) * 0.04, 1.05 - Math.floor(i / 3) * 0.035, 0.224, 0xb3b5b4); S(0.13, 0.08, 0.02, 0.13, 1.02, 0.222, 0x2a2d30); S(0.08, 0.006, 0.01, 0.13, 1.03, 0.234, 0x000000); S(0.05, 0.05, 0.012, 0.02, 1.02, 0.224, ALU, met()); S(0.26, 0.15, 0.02, 0, 0.62, 0.222, 0x0a0b0c); S(0.3, 0.19, 0.012, 0, 0.62, 0.22, 0x8a8f92, met());
});
re('streetlamp', [], (c, o) => {
  const m = met(), hx = { hex: 0x3b4144 }; c.cyl(0.11, 0.12, 0.7, m, 0, 0.35, 0, { ...hx, seg: 14 }); c.cyl(0.13, 0.15, 0.05, m, 0, 0.025, 0, { ...hx, seg: 14 }); c.box(0.09, 0.34, 0.02, m, 0, 0.42, 0.112, { hex: 0x2b3032 }); c.tube([[0, 0.6, 0], [0, 5.2, 0], [0, 5.62, 0.35], [0, 5.62, 1.0]], 0.055, m, { ...hx, bend: 0.5, seg: 10 });
  c.soft(0.3, 0.13, 0.68, satin(), 0, 5.6, 1.18, { hex: 0x4a5053, n: 0, r: 0.055 }); c.box(0.22, 0.02, 0.46, o.off ? satin() : emissiveMat(0xffc888, 3.5), 0, 5.535, 1.2, { hex: 0x8a8a80 });
});
const bark = () => colorMat(0x3d352d, 0.95);
const bareTree = (c, x0, y0, z0, dx, dy, dz, len, R, dep, r) => { const p1 = [x0 + dx * len * 0.5 + (r() - 0.5) * len * 0.12, y0 + dy * len * 0.5, z0 + dz * len * 0.5 + (r() - 0.5) * len * 0.12], p2 = [x0 + dx * len, y0 + dy * len, z0 + dz * len]; c.tube([[x0, y0, z0], p1, p2], R, bark(), { bend: len * 0.3, seg: dep > 2 ? 9 : dep > 1 ? 6 : 4 }); if (!dep) return; const n = dep > 2 ? 4 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 1.4, k = 0.5 + r() * 0.35, q = [dx * 0.75 + Math.cos(a) * k, dy * 0.8 + 0.18 * r(), dz * 0.75 + Math.sin(a) * k], l = Math.hypot(...q), t = 0.6 + 0.4 * (i + 1) / n; bareTree(c, x0 + dx * len * t, y0 + dy * len * t, z0 + dz * len * t, q[0] / l, q[1] / l, q[2] / l, len * (0.58 + r() * 0.15), R * 0.55, dep - 1, r); } };
re('tree', [], (c, o, r) => {   // kahler Novemberbaum
  const s = o.s || 1; c.lathe([[0.27, 0], [0.19, 0.12], [0.155, 0.4]], bark(), 0, 0, 0, { seg: 11 }); bareTree(c, 0, 0.3, 0, 0.03, 0.99, 0.02, 2.1 * s, 0.15 * s, 3, r); for (const [w, d, x, z] of [[1.3, 0.09, 0, 0.62], [1.3, 0.09, 0, -0.62], [0.09, 1.3, 0.62, 0], [0.09, 1.3, -0.62, 0]]) c.box(w, 0.09, d, 'concrete', x, 0.03, z); c.cyl(0.6, 0.6, 0.02, 'soil', 0, 0.02, 0, { seg: 4, ry: PI / 4 });
});
re('dumpster', [], (c, o, r) => {
  const m = colorMat(o.color || 0x2a4a3a, 0.6, 0.3); c.box(1.74, 0.95, 0.94, m, 0, 0.62, 0); c.box(1.84, 0.07, 1.08, m, 0, 1.1, 0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) c.box(0.05, 0.86, 0.035, m, -0.75 + i * 0.3, 0.62, s * 0.48); for (const s of [-1, 1]) { c.tube([[s * 0.87, 0.95, -0.3], [s * 0.96, 0.95, -0.3], [s * 0.96, 0.95, 0.3], [s * 0.87, 0.95, 0.3]], 0.018, met(), { hex: STEEL, bend: 0.05 }); for (const z of [-0.36, 0.36]) castor(c, s * 0.7, z, 0.085); c.soft(0.9, 0.07, 1.12, satin(), s * 0.455, 1.17 + (o.open && s > 0 ? 0.42 : 0), o.open && s > 0 ? -0.42 : 0, { hex: 0x1d2022, n: 0.004, r: 0.03, rx: o.open && s > 0 ? -1.05 : s * 0.015 }); }
  if (o.open) for (let i = 0; i < 3; i++) c.model('trashbag', 0.2 + i * 0.24, 0.72, 0.05 - i * 0.08, { s: 0.9, ry: i * 2 }); c.model('trashbag', 1.12, 0, 0.18, { s: 1, ry: r() * 6 }); if (r() < 0.7) c.model('trashbag', 1.08, 0, -0.28, { s: 0.8, ry: r() * 6 });
});
re('sandbags', [], (c, o, r) => { const w = o.w || 2.4, n = Math.round(w / 0.55); for (let row = 0; row < 3; row++) for (let i = 0; i < n - (row === 2 && r() < 0.5 ? 1 : 0); i++) c.soft(0.6, 0.21, 0.38, 'sandbag', -w / 2 + 0.28 + i * 0.55 + (row % 2) * 0.14, 0.1 + row * 0.185, (r() - 0.5) * 0.05, { r: 0.095, n: 0.02, f: 5, puff: 0.012, seed: r() * 40, ry: (r() - 0.5) * 0.22, sx: 6, sz: 5 }); });
re('barricade', [], (c, o) => {
  const w = o.w || 2.2, b = stripeMat(); for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) { for (const s of [-1, 1]) c.tube([[x, 0.98, 0], [x, 0.03, s * 0.28]], 0.019, met(), { hex: ALU }); c.tube([[x, 0.4, -0.18], [x, 0.4, 0.18]], 0.012, met(), { hex: ALU }); c.soft(0.62, 0.11, 0.3, 'sandbag', x, 0.06, 0.2, { r: 0.05, n: 0.015, seed: x }); }
  for (const y of [0.83, 0.52]) { c.box(w, 0.2, 0.022, satin(), 0, y, 0.045, { hex: 0xb0b0aa }); c.box(w - 0.02, 0.18, 0.006, b, 0, y, 0.058); } for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) { c.cyl(0.055, 0.055, 0.06, satin(), x, 1.02, 0.03, { hex: 0x2a2c2e, seg: 14 }); c.lathe([[0.05, 0], [0.055, 0.05], [0.03, 0.09], [0.001, 0.1]], emissiveMat(0xffa000, 0.5, 0x5a3000), x, 1.05, 0.03, { seg: 14 }); }
});
re('fence', [], (c, o) => {
  const w = o.w || 3.5, T = (p, R, e = {}) => c.tube(p, R, met(), { hex: 0x7f868a, ...e }); T([[-w / 2, 0.1, 0], [-w / 2, 2.0, 0], [w / 2, 2.0, 0], [w / 2, 0.1, 0]], 0.02, { bend: 0.06 }); T([[-w / 2, 0.16, 0], [w / 2, 0.16, 0]], 0.014); T([[-w / 2, 1.2, 0], [w / 2, 1.2, 0]], 0.014); T([[0, 0.16, 0], [0, 2, 0]], 0.012);
  const n = Math.round(w / 0.085); for (let i = 1; i < n; i++) T([[-w / 2 + i * w / n, 0.16, 0.004], [-w / 2 + i * w / n, 2.0, 0.004]], 0.0022, { seg: 3 }); for (let i = 1; i < 11; i++) T([[-w / 2, 0.16 + i * 0.167, 0], [w / 2, 0.16 + i * 0.167, 0]], 0.0022, { seg: 3 }); for (const x of [-w / 2, w / 2]) c.box(0.22, 0.13, 0.66, 'concrete', x, 0.065, 0);
});
re('generator', ['generator', 'jerrycan'], (c) => { c.model('generator', 0, 0, 0, { w: 1.56, h: 1.08, d: 0.95 }); c.model('jerrycan', 0.98, 0, 0.1, { ry: 0.5 }); c.tube([[-0.5, 0.3, 0.45], [-0.7, 0.05, 0.7], [-1.2, 0.015, 0.8], [-1.6, 0.015, 0.4]], 0.014, satin(), { hex: 0x101010, bend: 0.25 }); });
re('bin', ['trashcan'], (c, o, r) => {
  if (c.theme === 'street' || c.theme === 'subway') { c.tube([[0, 0, -0.2], [0, 1.2, -0.2]], 0.03, met(), { hex: 0x3b4144 }); c.lathe([[0.001, 0.25], [0.17, 0.25], [0.2, 0.28], [0.22, 0.85], [0.215, 0.87], [0.2, 0.86], [0.19, 0.4]], satin(), 0, 0, 0, { hex: 0xb8560e, seg: 20 }); c.lathe([[0.23, 0.98], [0.2, 1.03], [0.001, 1.06]], satin(), 0, 0, 0, { hex: 0xb8560e, seg: 20 }); for (const a of [0.8, 2.3, 4.7]) c.box(0.02, 0.16, 0.02, satin(), Math.cos(a) * 0.2, 0.92, Math.sin(a) * 0.2, { hex: 0x8a3f0a }); for (let i = 0; i < 4; i++) c.rock(0.05, 'paper', (r() - 0.5) * 0.22, 0.84, (r() - 0.5) * 0.22, { seed: r() * 16 }); return; }
  c.model('trashcan', 0, 0, 0, { s: 0.96, ry: r() * 6 });
});
re('floodlight', [], (c) => { const T = (p, R, e = {}) => c.tube(p, R, met(), { hex: 0x4b5154, ...e }); T([[0, 0.2, 0], [0, 3.2, 0]], 0.035); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; T([[0, 1.0, 0], [Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55]], 0.018); } T([[-0.42, 3.2, 0], [0.42, 3.2, 0]], 0.024); for (const x of [-0.27, 0.27]) { c.box(0.42, 0.32, 0.12, satin(), x, 3.28, 0.06, { rx: 0.4, hex: 0x25292c }); c.box(0.36, 0.26, 0.012, emissiveMat(0xf0f4ff, 4), x, 3.255, 0.125, { rx: 0.4 }); for (let i = 0; i < 5; i++) c.box(0.4, 0.014, 0.05, satin(), x, 3.2 + i * 0.05, -0.035 + i * 0.02, { rx: 0.4, hex: 0x25292c }); } c.tube([[0, 3.1, -0.04], [0.06, 1.8, -0.06], [0.02, 0.4, -0.05], [0.3, 0.015, -0.3]], 0.008, satin(), { hex: 0x101010, bend: 0.3, seg: 5 }); });
re('tent', [], (c) => {
  const m = colorMat(0x4a5036, 0.95, 0, { side: 2 }); for (const x of [-1.95, 1.95]) for (const z of [-1.95, 0, 1.95]) c.tube([[x, 0, z], [x, 2.3, z]], 0.024, met(), { hex: 0x3c4030 }); for (const z of [-1.95, 0, 1.95]) c.tube([[-1.95, 2.3, z], [0, 2.95, z], [1.95, 2.3, z]], 0.02, met(), { hex: 0x3c4030, bend: 0.08 });
  c.geo(sheetGeo(18, 14, (u, v) => { const x = (u - 0.5) * 4.2, z = (v - 0.5) * 4.2; return [x, 2.99 - Math.abs(x) * 0.333 - 0.05 * Math.abs(Math.sin(z * 1.61)) * (1 - Math.abs(Math.cos(x * 1.6)) * 0.4), z]; }, { su: 4.2, sv: 4.2, two: false }), m); c.geo(curtainGeo(4.0, 2.28, 2, 7), 'military', 0, 2.32, -1.98); for (const s of [-1, 1]) c.geo(curtainGeo(2.2, 2.2, 5 + s, 5), 'military', s * 1.98, 2.32, -0.85, { ry: H });
});
re('market_shelf', ['cans', 'cleaner', 'bleach', 'gallon', 'cardbox'], (c, o, r) => {
  const w = o.w || 3.0, d = 0.9, h = o.h || 1.8, em = o.empty ?? 0.35; c.box(w, h, 0.05, 'metal', 0, h / 2, 0); c.box(w, 0.1, d, satin(), 0, 0.05, 0, { hex: 0x54595d }); for (const x of [-w / 2, w / 2]) c.box(0.04, h + 0.06, 0.07, met(), x, h / 2 + 0.03, 0, { hex: STEEL });
  const cols = [0xa8352a, 0x2a5a9c, 0xc8a224, 0x2f8048, 0xcac8be, 0x6a3a86, 0xc4661f, 0x7a4a2a], names = ['cans', 'cleaner', 'bleach', 'gallon', 'cardbox', 'canister'], W = { cans: 0.17, cleaner: 0.16, bleach: 0.1, gallon: 0.19, cardbox: 0.34, canister: 0.29 }, ht = { cans: 0.08, cleaner: 0.32, bleach: 0.29, gallon: 0.27, cardbox: 0.34, canister: 0.32 };
  for (let i = 0; i < 4; i++) {
    const y = 0.115 + i * (h - 0.25) / 3.6, top = (h - 0.25) / 3.6 - 0.05; c.box(w - 0.02, 0.02, d - (i ? 0.1 : 0.02), 'metal', 0, y, 0);
    for (const s of [-1, 1]) {
      c.box(w - 0.02, 0.035, 0.006, satin(), 0, y, s * (d / 2 - (i ? 0.047 : 0.007)), { hex: 0xb7b9b5 }); let x = -w / 2 + 0.06;
      while (x < w / 2 - 0.2) { const run = 2 + Math.floor(r() * 4), k = r() < 0.45 ? names[Math.floor(r() * 6)] : null, hx = cols[Math.floor(r() * 8)], bw = k ? W[k] : 0.09 + r() * 0.12, bh = 0.12 + r() * (top - 0.14), rd = r() < 0.4; for (let q = 0; q < run && x < w / 2 - bw; q++) { const px = x + bw / 2, z = s * (0.26 + r() * 0.04); x += bw + 0.012; if (r() < em) { if (r() < 0.12) c.box(bw * 0.8, 0.08, 0.1, matt(), px, y + 0.05, s * 0.2, { hex: hx, rx: 1.5, ry: r() }); continue; } if (k) c.model(k, px, y + 0.01, z, { s: Math.min(1, (top) / ht[k]) * 0.98, ry: s > 0 ? 0 : PI, lo: true }); else if (rd) { const R = Math.min(bw / 2, 0.05); c.cyl(R, R, bh, satin(), px, y + 0.01 + bh / 2, z, { hex: hx, seg: 12 }); c.cyl(R * 1.01, R * 1.01, bh * 0.35, matt(), px, y + 0.01 + bh / 2, z, { hex: 0xc9c5b6, seg: 12, open: true }); } else { c.box(bw, bh, 0.16, matt(), px, y + 0.01 + bh / 2, z, { hex: hx, ry: (r() - 0.5) * 0.1 }); c.box(bw * 0.7, bh * 0.4, 0.164, matt(), px, y + 0.01 + bh * 0.58, z, { hex: 0xcfcbbc }); } } x += 0.03; }
    }
  }
  if (o.text) c.box(w, 0.2, 0.02, signMat(o.text, { bg: '#f0f0f0', fg: '#c02020', w: 512, h: 40, fontPx: 28 }), 0, h + 0.14, 0);
});
re('rack', [], (c, o, r) => {
  const w = o.w || 1.6, T = (p, R = 0.014) => c.tube(p, R, met(), { hex: ALU, bend: 0.06 }); T([[-w / 2, 0.06, 0], [-w / 2, 1.5, 0], [w / 2, 1.5, 0], [w / 2, 0.06, 0]]); for (const x of [-w / 2, w / 2]) { T([[x, 0.07, -0.26], [x, 0.07, 0.26]]); castor(c, x, -0.25, 0.03); castor(c, x, 0.25, 0.03); }
  const cols = [0x2a3a5a, 0x5a2a2a, 0x1a1a1a, 0x8a8070, 0x3a5a3a, 0x8a8a92, 0x6a4a2a], n = Math.floor(w / 0.1); for (let i = 0; i < n; i++) { if (r() < 0.2) continue; const x = -w / 2 + 0.08 + i * (w - 0.16) / Math.max(1, n - 1), L = 0.7 + r() * 0.35, ry = (r() - 0.5) * 0.3; c.soft(0.055, L, 0.4, matt(), x, 1.42 - L / 2, 0, { hex: pick(r, cols), r: 0.025, n: 0.02, f: 9, seed: i, ry, sy: 6, sz: 5 }); T([[x, 1.5, 0], [x, 1.43, 0]], 0.003); }
});

// ================= Wohnung und Dach =================
re('sofa', ['sofa'], (c, o, r) => { const w = o.w || 2.0; c.model('sofa', 0, 0, 0, { w, h: 0.8, d: 0.92 }); c.soft(0.42, 0.4, 0.15, matt(), -w / 2 + 0.5, 0.66, 0.0, { hex: o.pillow ?? 0x7d6230, r: 0.07, n: 0.015, puff: 0.03, rx: -0.4, rz: 0.2, seed: r() * 9 }); });
re('armchair', ['armchair'], (c) => { c.model('armchair', 0, 0, 0, { w: 0.86, h: 1.0, d: 0.84 }); });
re('coffeetable', ['coffeetable'], (c, o, r) => {
  c.model('coffeetable', 0, 0, 0, { w: 0.6, h: 0.42, d: 1.12, ry: H }); papers(c, -0.25, 0.42, 0, r, 3); c.lathe([[0.001, 0], [0.036, 0], [0.04, 0.09], [0.036, 0.09], [0.033, 0.012], [0.001, 0.012]], gloss(), 0.3, 0.42, 0.1, { hex: 0xb9b4a6, seg: 14 }); if (o.bottle !== false) c.lathe([[0.001, 0], [0.036, 0], [0.037, 0.17], [0.014, 0.22], [0.013, 0.3], [0.001, 0.301]], gloss(), 0.4, 0.42, -0.1, { hex: 0x241206, seg: 14 });
});
re('bookshelf', ['bookshelf', 'books'], (c, o, r) => { const w = o.w || 1.0, h = o.h || 2.0; c.model('bookshelf', 0, 0, 0, { w, h, d: 0.34 }); for (let i = 0; i < 5; i++) { const y = h * (0.055 + i * 0.187); let x = -w / 2 + 0.12; while (x < w / 2 - 0.15) { const k = r(); if (k < 0.6) { c.model('books', x + 0.05, y, 0, { lo: true, s: 1.05, ry: (r() - 0.5) * 0.1, mat: { tint: pick(r, [0xffffff, 0xb0c4d8, 0xd0b8a0]) } }); x += 0.18; } else if (k < 0.72) { c.model(pick(r, ['frame2', 'alarmclock', 'duck']), x + 0.08, y, 0.04, { s: 0.9, lo: true }); x += 0.24; } else x += 0.12; } } });
re('nightstand', ['nightstand', 'alarmclock'], (c, o) => {
  c.model('nightstand', 0, 0, 0, { w: 0.46, h: 0.5, d: 0.38 }); c.model('alarmclock', 0.13, 0.5, 0.06, { s: 0.9, ry: -0.2 }); const m = c.lights[c.lights.length - 1]?.mats?.[0] || new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 0.9, side: THREE.DoubleSide });
  c.lathe([[0.001, 0], [0.06, 0], [0.055, 0.015], [0.014, 0.03], [0.02, 0.1], [0.01, 0.18]], satin(), -0.06, 0.5, -0.04, { hex: 0x2a2624, seg: 16 }); c.cyl(0.08, 0.13, 0.17, m, -0.06, 0.74, -0.04, { seg: 20, open: true });
});
re('diningtable', ['table', 'kettle'], (c, o, r) => { c.model('table', 0, 0, 0, { w: 1.5, h: 0.78, d: 0.9 }); for (const [x, z] of [[-0.35, 0.16], [0.35, -0.12]]) c.lathe([[0.001, 0.004], [0.07, 0.004], [0.12, 0.02], [0.118, 0.024], [0.068, 0.009], [0.001, 0.009]], gloss(), x, 0.775, z, { hex: 0xc9c5b8, seg: 22 }); c.model('kettle', 0.02, 0.775, 0.02, { s: 0.7, ry: r() * 6 }); });
re('woodchair', ['woodchair'], (c, o) => { if (o.fallen) c.model('woodchair', 0, 0.25, 0.45, { s: 0.74, rx: -H }); else c.model('woodchair', 0, 0, 0, { s: 0.76 }); });
re('suitcase', ['suitcase'], (c, o, r) => { if (o.open) { c.soft(0.7, 0.13, 0.46, satin(), 0, 0.07, 0, { hex: 0x3b3a22, r: 0.03, n: 0.002 }); c.soft(0.7, 0.46, 0.1, satin(), 0, 0.3, -0.28, { hex: 0x3b3a22, r: 0.03, n: 0.002, rx: -0.3 }); for (let i = 0; i < 5; i++) c.soft(0.24, 0.08, 0.2, matt(), -0.22 + i * 0.12, 0.16 + (i % 2) * 0.03, (r() - 0.5) * 0.2, { hex: [0xb7b2a6, 0x3c5468, 0x7d4c2a, 0x55604a, 0x6c2f2c][i], r: 0.035, n: 0.02, seed: i, ry: r() }); } else c.model('suitcase', 0, o.flat ? 0.12 : 0, 0, o.flat ? { rx: H, ry: 0 } : { ry: (r() - 0.5) * 0.3 }); });
re('trashbag', ['trashbag'], (c, o, r) => { for (let i = 0; i < (o.n || 2); i++) c.model('trashbag', i * 0.4 - 0.1, 0, (i % 2) * 0.2, { s: 0.9 + r() * 0.25, ry: r() * 6 }); });
re('ventunit', ['aircon', 'airduct'], (c, o, r) => {
  const w = o.w || 1.8, d = o.d || 1.2, h = o.h || 1.3; for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) c.box(0.12, 0.12, d, 'metal_dark', x, 0.06, 0); c.box(w, h * 0.62, d, 'metal', 0, h * 0.31 + 0.12, 0); for (let i = 0; i < 9; i++) c.box(w * 0.8, 0.02, 0.05, met(), 0, 0.26 + i * h * 0.055, d / 2 + 0.01, { rx: 0.6, hex: STEEL }); c.lathe([[0.34, 0], [0.34, 0.22], [0.42, 0.28], [0.42, 0.33], [0.001, 0.42]], met(), -w * 0.22, h * 0.62 + 0.12, 0, { hex: 0x858b8e, seg: 22 }); c.model('airduct', w * 0.27, h * 0.62 + 0.12, 0, { s: 0.75, ry: r() < 0.5 ? H : 0 });
});
re('toys', ['duck', 'ball'], (c, o, r) => { const cols = [0x9a2c22, 0x2a5a9c, 0xc8a224, 0x2f8048]; for (let i = 0; i < 10; i++) { const a = i * 2.4 + (o.seed || 0), R = 0.12 + (i % 4) * 0.13; c.box(0.065, 0.065, 0.065, satin(), Math.cos(a) * R, i === 8 ? 0.098 : 0.033, Math.sin(a) * R, { ry: a, hex: cols[i % 4] }); } c.model('duck', 0.36, 0, 0.3, { s: 0.45, ry: 2.4 }); c.model('ball', -0.5, 0, 0.25, { s: 0.95, ry: r() }); });
