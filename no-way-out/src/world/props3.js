// Requisiten für Sektion C (Haltungstrakt, Kryolabor) und das Hochhaus Nordring.
import * as THREE from 'three';
import { PROPS } from './props.js';
import { colorMat, emissiveMat, signMat, screenMat } from '../render/materials.js';

// Flach auf dem Boden liegende Geometrie (Ring, Scheibe)
const flat = (c, geo, mat, x, y, z) => { geo.rotateX(-Math.PI / 2); geo.translate(x, y, z); c.parts.push({ geo, mat }); };

// ================= Sektion C =================
// Statusleuchte über einer Kammertür (rot = belegt, grün = frei)
PROPS.statuslamp = (c, o) => {
  const col = o.on === 'green' ? 0x18ff50 : 0xff1408;
  c.box(0.42, 0.18, 0.07, 'metal_dark', 0, 0, 0.035);
  c.box(0.34, 0.11, 0.02, emissiveMat(col, 1.25, 0x050505), 0, 0, 0.075);
  c.lights.push({ x: 0, z: 0.4, y: -0.15, color: col, intensity: 1.3, range: 2.8, noMesh: true, mode: 'steady' });
};
// Wasserstandslinie an der Wand: unterhalb dunkler, oben ein schmaler Rand aus Schlamm
PROPS.waterline = (c, o) => {
  const w = o.w || 4, h = o.h || 1.9, off = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  c.plane(w, h, colorMat(0x141a15, 0.5, 0, { ...off, opacity: 0.42 }), 0, h / 2, 0.014);
  c.plane(w, 0.05, colorMat(0x5a4a2c, 0.9, 0, { ...off, opacity: 0.7 }), 0, h, 0.016);
  c.plane(w, 0.02, colorMat(0x5a4a2c, 0.9, 0, { ...off, opacity: 0.45 }), 0, h - 0.16, 0.016);
};
// Kryostation an der Wand: zwei Stickstoffflaschen, Schaltkasten mit rotem Hebel, isolierte Leitung zu einer
// Düse über dem Raum, darunter die Bodenmarkierung des Sprühbereichs
PROPS.cryostation = (c, o) => {
  const blue = colorMat(0x2c6f9e, 0.4, 0.35), frost = colorMat(0xe2edf3, 0.95), R = o.reach || 3.2, H = o.h || 3.4;
  for (const x of [-0.85, 0.85]) {
    c.cyl(0.22, 0.22, 1.5, blue, x, 0.78, 0.28, { seg: 16 });
    c.sphere(0.22, blue, x, 1.53, 0.28, { sy: 0.55, seg: 16 });
    c.cyl(0.04, 0.04, 0.2, 'chrome', x, 1.72, 0.28);
    c.cyl(0.228, 0.228, 0.3, frost, x, 0.95, 0.28, { seg: 16 });
    c.box(0.56, 0.05, 0.05, 'metal_dark', x, 1.25, 0.05);
    c.cyl(0.03, 0.03, 0.85, frost, x / 2, 1.82, 0.22, { rz: Math.PI / 2 });
  }
  c.box(0.7, 0.95, 0.16, 'metal', 0, 1.2, 0.08);
  c.box(0.6, 0.2, 0.02, signMat('KRYO ' + (o.n || 1), { bg: '#0d5f8f', fg: '#ffffff', w: 256, h: 88, fontPx: 58 }), 0, 1.55, 0.17);
  c.cyl(0.08, 0.08, 0.04, 'chrome', 0.18, 1.26, 0.18, { rx: Math.PI / 2, seg: 16 }); c.cyl(0.066, 0.066, 0.046, 'plastic_white', 0.18, 1.26, 0.18, { rx: Math.PI / 2, seg: 16 });
  c.box(0.05, 0.006, 0.01, 'paint_red', 0.18, 1.28, 0.206, { rz: 0.8 });
  c.box(0.1, 0.32, 0.05, 'metal_dark', -0.14, 1.18, 0.175); c.box(0.045, 0.34, 0.045, 'paint_red', -0.14, 1.27, 0.26, { rx: -0.45 }); c.sphere(0.05, 'paint_red', -0.14, 1.43, 0.335);
  c.cyl(0.085, 0.085, H - 1.65, frost, 0, (H + 1.65) / 2, 0.14, { seg: 12 });
  c.cyl(0.085, 0.085, R, frost, 0, H, R / 2 + 0.1, { rx: Math.PI / 2, seg: 12 });
  for (let i = 0; i < 4; i++) c.cyl(0.1, 0.1, 0.05, 'metal_dark', 0, H, 0.4 + i * (R - 0.4) / 3.4, { rx: Math.PI / 2, seg: 12 });
  c.cyl(0.08, 0.34, 0.4, 'steel', 0, H - 0.24, R, { seg: 22, open: true });
  c.cyl(0.3, 0.3, 0.02, emissiveMat(0x7fd8ff, 1.6), 0, H - 0.34, R, { seg: 22 });
  const paint = { transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  // Leuchtender Bodenring: gehört zur Lampe des Sprühbereichs (blau = Druck vorhanden, rot = leer)
  const ring = new THREE.MeshStandardMaterial({ color: 0x06121a, emissive: 0x3fb8ff, emissiveIntensity: 1.6, roughness: 0.6, side: THREE.DoubleSide });
  const grp = c.group(), rg = new THREE.RingGeometry(2.36, 2.5, 72); rg.rotateX(-Math.PI / 2); rg.translate(0, 0.014, R);
  grp.add(new THREE.Mesh(rg, ring));
  c.lights.push({ x: 0, z: R, y: 2.6, color: 0x5fc8ff, intensity: 15, range: 7.5, noMesh: true, mode: 'pulse', emissive: 1.7, mats: [ring] });
  flat(c, new THREE.RingGeometry(0.34, 0.42, 30), colorMat(0x4ab4e8, 0.7, 0, paint), 0, 0.012, R);
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(0.1, 0.5); g.translate(0, 2.05, 0); g.rotateZ(i * Math.PI / 2 + Math.PI / 4); flat(c, g, colorMat(0x4ab4e8, 0.7, 0, paint), 0, 0.012, R); }
  c.col(-1.1, 0, 1.1, 0.42, 0, 1.75, { tall: true });
};
// Kryokammer: leuchtender Sockel, Kopfring, vereiste Leitungen an der Rückwand (der Insasse steht in der Mitte)
PROPS.cryochamber = (c) => {
  const frost = colorMat(0xd7e6ee, 0.9), cold = emissiveMat(0x8fdcff, 2.2);
  c.cyl(1.15, 1.22, 0.1, 'steel', 0, 0.05, 0, { seg: 30 }); c.cyl(1.04, 1.04, 0.02, cold, 0, 0.105, 0, { seg: 30 }); c.cyl(0.96, 0.96, 0.02, 'metal_dark', 0, 0.112, 0, { seg: 30 });
  c.cyl(1.22, 1.1, 0.3, 'steel', 0, 3.38, 0, { seg: 30 }); c.cyl(0.92, 0.92, 0.02, cold, 0, 3.22, 0, { seg: 30 });
  // Leuchtwand: Der Insasse zeichnet sich davor als Umriss ab
  c.box(2.7, 3.1, 0.04, emissiveMat(0x3aa0d8, 0.85, 0x0a1a22), 0, 1.7, -1.45);
  for (let i = -3; i <= 3; i += 2) c.cyl(0.055, 0.055, 3.5, frost, i * 0.42, 1.75, -1.36);
  for (const y of [0.7, 1.9, 2.8]) c.cyl(0.045, 0.045, 2.6, frost, 0, y, -1.28, { rz: Math.PI / 2 });
  for (const x of [-1.3, 1.3]) { c.box(0.3, 1.5, 0.5, 'metal', x, 0.75, -1.1); c.box(0.2, 0.14, 0.02, screenMat('ui', {}), x, 1.25, -0.84); }
  flat(c, new THREE.CircleGeometry(1.48, 36), colorMat(0xeaf4f8, 1, 0, { transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.02, 0);
  c.lights.push({ x: 0, z: -0.9, y: 2.5, color: 0x8fdcff, intensity: 22, range: 11, noMesh: true, mode: 'steady' });
};
// Geländer (Pfosten, zwei Holme): blockiert nur den Spieler, nicht die Sicht
PROPS.railing = (c, o) => {
  const L = o.len || 4, m = o.mat || 'metal';
  for (const y of [0.55, 1.02]) c.cyl(0.028, 0.028, L, m, 0, y, 0, { rx: Math.PI / 2, seg: 8 });
  const n = Math.max(1, Math.round(L / 1.3));
  for (let i = 0; i <= n; i++) c.cyl(0.03, 0.03, 1.02, m, 0, 0.51, -L / 2 + i * L / n, { seg: 8 });
  c.box(0.02, 0.12, L, m, 0, 0.06, 0);
  if (o.solid !== false) c.col(-0.05, -L / 2, 0.05, L / 2, 0, 1.05, { noFlag: true });
};
// Fixierliege: Stahlrahmen mit gerissenen Gurten
PROPS.restraint_bed = (c, o) => {
  c.box(1.0, 0.1, 2.1, 'steel', 0, 0.62, 0); c.box(0.92, 0.1, 2.0, 'fabric_dark', 0, 0.71, 0);
  for (const [x, z] of [[-0.42, -0.95], [0.42, -0.95], [-0.42, 0.95], [0.42, 0.95]]) c.box(0.08, 0.6, 0.08, 'metal_dark', x, 0.3, z);
  const strap = colorMat(0x3a2f22, 0.85);
  for (const [z, x, len, ry] of [[-0.45, -0.62, 0.5, 0.3], [-0.4, 0.6, 0.42, -0.4], [0.4, -0.58, 0.36, 0.2], [0.55, 0.62, 0.55, -0.2]]) { c.box(len, 0.012, 0.09, strap, x, 0.72, z, { ry, rz: x < 0 ? 0.5 : -0.5 }); c.box(0.06, 0.03, 0.1, 'chrome', x * 0.72, 0.78, z); }
  if (o.blood) c.box(0.5, 0.004, 0.8, colorMat(0x3a0c0a, 0.5), 0.05, 0.765, -0.2);
  c.col(-0.5, -1.05, 0.5, 1.05, 0, 0.78, { cover: false });
};
