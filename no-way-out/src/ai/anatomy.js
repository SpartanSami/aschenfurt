// Organisch modellierte Körperteile für Zombies und Figuren, vollständig prozedural (keine Modelldateien).
// Köpfe entstehen aus einer Kugel, deren Punkte mit weichen „Pinselstrichen“ geformt werden (Augenhöhlen, Nase,
// Wangenknochen, Kiefer …), Gliedmaßen aus Muskelprofilen, Kleidung mit Falten und ausgefranstem Saum.
// Vertexfarben dunkeln Vertiefungen ab (Augenhöhlen, Falten, Achseln). Alle Geometrien werden einmal erzeugt
// und von allen Figuren geteilt. Blickrichtung der Modelle ist −Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gs = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
function hash(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi); let r = 0;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) r += hash(xi + i, yi + j, zi + k) * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w);
  return r;
}
const fbm = (x, y, z) => noise3(x, y, z) * 0.6 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.1;

// Geometrie Punkt für Punkt verformen; fn(p, i) ändert p und liefert Helligkeit (0..1) für die Vertexfarbe
function sculpt(g, fn, tint = [1, 1, 1]) {
  const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    const c = fn(p, i) ?? 1, rgb = Array.isArray(c) ? c : [c * tint[0], c * tint[1], c * tint[2]];
    pos.setXYZ(i, p.x, p.y, p.z); col.set(rgb, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Nahtnormalen glätten (Kugel/Zylinder haben an der Naht doppelte Punkte)
function weldNormals(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, map = new Map();
  for (let i = 0; i < pos.count; i++) { const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`; const e = map.get(k) || [0, 0, 0, []]; e[0] += nor.getX(i); e[1] += nor.getY(i); e[2] += nor.getZ(i); e[3].push(i); map.set(k, e); }
  for (const e of map.values()) { const l = Math.hypot(e[0], e[1], e[2]) || 1; for (const i of e[3]) nor.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); }
  return g;
}
const keep = (g, f) => { const idx = g.index.array, pos = g.attributes.position, out = []; const a = new THREE.Vector3(); for (let i = 0; i < idx.length; i += 3) { a.set(0, 0, 0); for (let k = 0; k < 3; k++) a.add(new THREE.Vector3().fromBufferAttribute(pos, idx[i + k])); a.divideScalar(3); if (f(a)) out.push(idx[i], idx[i + 1], idx[i + 2]); } g.setIndex(out); return g; };
const move = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s)); return g; };
const merge = (l) => mergeGeometries(l.map((g) => { if (!g.attributes.color) sculpt(g, () => 1); return g.index ? g : g; }), false);

const RX = 0.077, RY = 0.108, RZ = 0.096;
// Form des Kopfes: d = Einheitsrichtung; liefert Punkt und Abdunklung. seed variiert Gesichter, gaunt = ausgezehrt
function headPoint(p, seed, gaunt, jawCut) {
  const d = p.clone().normalize(), u = d.x, v = d.y, w = -d.z, a = Math.abs(u), front = ss(0.05, 0.5, w);
  const vr = (k) => hash(seed, k, 3) - 0.5, fem = seed >= 100 ? 1 : 0;   // Startwerte ab 100 = weichere Gesichtsform
  let x = u * RX * (1 + vr(1) * 0.08), y = v * RY * (1 + vr(2) * 0.06), z = -w * RZ, shade = 1;
  x *= 1 - (0.12 + 0.13 * fem) * ss(-0.2, -0.95, v) - 0.05 * gs(a, v, 0.95, 0.2, 0.3, 0.3); if (fem) { x *= 0.965; y *= 0.975; }
  y -= 0.014 * ss(-0.45, -1, v) * front;
  const S = (amt, ...q) => { const g = gs(...q) * front; z -= amt * g; return g; };
  S((0.009 + 0.004 * gaunt) * (1 - 0.7 * fem), a, v, 0.32, 0.27, 0.26, 0.09);                       // Augenbrauenwulst
  const so = S(-(0.016 + 0.01 * gaunt), a, v, 0.36, 0.11, 0.17, 0.12);           // Augenhöhlen
  S(0.012 - 0.003 * fem, u, v, 0, 0.06, 0.085 - 0.012 * fem, 0.17);                                          // Nasenrücken
  S((0.021 + vr(4) * 0.012 - 0.01 * fem) * (1 - 0.35 * gaunt), u, v, 0, -0.14, 0.105 - 0.018 * fem, 0.095 - 0.01 * fem); // Nasenspitze
  S(0.006 - 0.0025 * fem, a, v, 0.11, -0.19, 0.07, 0.06);
  S(0.006 + 0.003 * gaunt, a, v, 0.5, -0.03, 0.18, 0.1);                         // Wangenknochen
  const ho = S(-0.013 * gaunt, a, v, 0.52, -0.36, 0.2, 0.2);                     // eingefallene Wangen
  S(0.006, u, v, 0, -0.35, 0.24, 0.05); S(0.01 + vr(5) * 0.006, u, v, 0, -0.74, 0.32, 0.15); x *= 1 + 0.06 * (1 - fem) * gs(a, v, 0.45, -0.6, 0.2, 0.2);
  z -= (fbm(x * 45 + seed, y * 45, z * 45) - 0.5) * 0.004 * (0.4 + gaunt);          // unebene Haut
  if (jawCut) { const lv = jawCut === 2, m = ss(lv ? -0.4 : -0.37, lv ? -0.47 : -0.45, v + 0.26 * u * u) * front * (lv ? ss(0.66, 0.42, a) : ss(0.85, 0.6, a)); z += 0.034 * m; y += 0.016 * m; shade *= 1 - 0.75 * (lv ? ss(0.5, 1, m) : m); }
  shade *= 1 - (0.5 + 0.28 * gaunt) * so - 0.3 * ho * gaunt - 0.18 * ss(-0.55, -1, v);
  shade *= 0.86 + 0.28 * fbm(x * 30, y * 30 + seed, z * 30);
  p.set(x, y, z); return shade;
}
const headNormals = (g, dirs, seed, gaunt, skip) => {
  const n = g.attributes.normal, t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = 0.03;
  dirs.forEach((d, i) => {
    if (skip && skip(d)) return;
    t1.set(-d.z, 0, d.x); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(d, t1);
    headPoint(a.copy(d), seed, gaunt, false); headPoint(b.copy(d).addScaledVector(t1, e), seed, gaunt, false); headPoint(c.copy(d).addScaledVector(t2, e), seed, gaunt, false);
    b.sub(a); c.sub(a).cross(b).negate(); if (c.dot(d) < 0) c.negate(); c.normalize(); n.setXYZ(i, c.x, c.y, c.z);
  });
  return g;
};
// Bartwuchs: dunkler, weicher Schatten an Kiefer, Kinn und Oberlippe (0 … 1)
const stubble = (d) => { const a = Math.abs(d.x), f = -d.z, mund = ss(0.95, 0.6, Math.hypot(d.x / 0.3, (d.y + 0.41) / 0.075)); return ss(-0.12, -0.3, d.y - 0.1 * a + 0.12 * gs(a, 0, 0.45, 0, 0.18, 1)) * ss(-0.25, 0.1, f) * (1 - mund); };
export const headGeo = (seed, gaunt, wake = false, beard = false) => once(`head${seed}|${gaunt}|${wake}|${beard}`, () => {
  const dirs = [], g = weldNormals(sculpt(new THREE.SphereGeometry(1, wake ? 64 : 36, wake ? 48 : 28), (p) => { const d = p.clone().normalize(), k = headPoint(p, seed, gaunt, wake ? 2 : 1); dirs.push(d); return beard ? k * (1 - 0.66 * stubble(d) * (0.8 + 0.4 * noise3(d.x * 40, d.y * 40, d.z * 40))) : k; }));
  if (wake) headNormals(g, dirs, seed, gaunt, (d) => d.z < 0 && Math.abs(d.x) < 0.6 && d.y + 0.26 * d.x * d.x < -0.4);
  const parts = [g];
  for (const s of [-1, 1]) {
    // Augenlid: Kugelkappe, bei Zombies schwer herabhängend
    const lid = new THREE.SphereGeometry(0.0149, 14, 7, 0, Math.PI * 2, 0, Math.PI * (0.45 + 0.04 * gaunt)); move(lid, s * 0.0335, 0.011, -0.0725, gaunt ? -0.72 : wake ? 0.06 : -0.42, 0, s * (wake ? 0.1 : -0.12)); sculpt(lid, () => (wake ? 0.8 : 0.72)); parts.push(lid);
    if (wake) { const low = new THREE.SphereGeometry(0.0147, 14, 6, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4); move(low, s * 0.0335, 0.0105, -0.0723, 0.06, 0, 0); sculpt(low, () => 0.82); parts.push(low); }
    // Ohr
    const ear = new THREE.SphereGeometry(1, 10, 8); move(ear, 0, 0, 0, 0, 0, 0, new THREE.Vector3(0.0085, 0.03, 0.018)); move(ear, s * 0.0785, 0.0, 0.006, 0.12, s * -0.35, s * 0.12); sculpt(ear, (p) => { const inner = gs(p.y, p.z, 0.0, 0.004, 0.013, 0.008); return 0.92 - 0.45 * inner; }); parts.push(ear);
  }
  return merge(parts);
});
export const jawGeo = (seed, gaunt, wake = false, beard = false) => once(`jaw${seed}|${gaunt}|${wake}|${beard}`, () => {
  const dirs = [], g = new THREE.SphereGeometry(1, wake ? 64 : 36, wake ? 48 : 28); keep(g, (c) => { const d = c.clone().normalize(); return d.y + 0.26 * d.x * d.x < (wake ? -0.345 : -0.37) && -d.z > (wake ? -0.02 : 0.1) && Math.abs(d.x) < (wake ? 0.97 : 0.86); });
  sculpt(g, (p) => { const d = p.clone().normalize(), k = headPoint(p, seed, gaunt, false); dirs.push(d); if (wake) { const e = ss(0.1, 0.0, Math.min(-0.345 - d.y - 0.26 * d.x * d.x, (0.97 - Math.abs(d.x)) * 0.8, (-d.z + 0.02) * 0.6)); p.multiplyScalar(1.004 - 0.012 * e); } return beard ? k * (1 - 0.66 * stubble(d) * (0.8 + 0.4 * noise3(d.x * 40, d.y * 40, d.z * 40))) : k; }); weldNormals(g); if (wake) headNormals(g, dirs, seed, gaunt); return move(g, 0, 0.05, 0.02);
});
export const mouthGeo = () => once('mouth', () => { const g = new THREE.SphereGeometry(1, 12, 8); move(g, 0, -0.046, -0.052, 0, 0, 0, new THREE.Vector3(0.034, 0.03, 0.026)); return sculpt(g, () => 1); });
export const teethGeo = (upper) => once('teeth' + upper, () => {
  const l = [];
  for (let i = -4; i <= 4; i++) { const a = i * 0.24, hgt = 0.011 * (0.75 + 0.4 * hash(i, 1, upper ? 2 : 5)); if (hash(i, 7, upper ? 1 : 3) < 0.14) continue; const t = new THREE.BoxGeometry(0.0072, hgt, 0.005); move(t, Math.sin(a) * 0.029, 0, -Math.cos(a) * 0.028, 0, -a, (hash(i, 2, 2) - 0.5) * 0.25); l.push(sculpt(t, () => 0.75 + 0.35 * hash(i, 4, 1))); }
  return merge(l);
});
export const eyeGeo = () => once('eye', () => { const l = []; for (const s of [-1, 1]) l.push(move(new THREE.SphereGeometry(0.0134, 14, 10), s * 0.0335, 0.011, -0.0725)); return mergeGeometries(l); });
export const irisGeo = (r = 0.0058, dz = 0) => once('iris' + r, () => { const l = []; for (const s of [-1, 1]) l.push(move(sculpt(new THREE.CircleGeometry(r, 18), (p) => { const q = Math.hypot(p.x, p.y); p.z = -q * q / 0.0268; return 1; }), s * 0.0335, 0.0105, -0.0862 - dz, 0, Math.PI, 0)); return mergeGeometries(l); });
export const neckGeo = () => once('neck', () => sculpt(new THREE.CylinderGeometry(0.047, 0.07, 0.12, 14, 4), (p) => { p.z *= 0.92; p.y += 0.02; return 0.82 + 0.15 * fbm(p.x * 40, p.y * 60, p.z * 40); }));

// Haare: Kappe mit Strähnenrelief, „long“ zusätzlich herabhängende Strähnen
export const hairGeo = (style, seed) => once(`hair${style}${seed}`, () => {
  const g = new THREE.SphereGeometry(1, 48, 36); const line = 0.34 + (hash(seed, 9, 9) - 0.5) * 0.16 + (style === 'tail' || style === 'open' ? 0.24 : style === 'neat' ? 0.17 : 0), bald = style === 'thin';
  const low = style === 'long' ? -0.45 : style === 'tail' || style === 'open' ? -0.24 : -0.18;
  // m > 0 = Haar, m < 0 = Haut; der Haaransatz läuft vorn hoch, an den Schläfen herab und am Hals wieder herunter
  const mask = (d) => { const f = ss(-0.02, 0.32, -d.z), side = Math.abs(d.x), front = line + 0.1 * side + (style === 'tail' || style === 'neat' || style === 'open' ? 0.05 * Math.cos(side * 9) - 0.3 * ss(0.62, 0.9, side) : 0) - (style === 'tail' || style === 'open' ? 0 : 0.34 * gs(side, d.y, 0.93, 0.1, 0.09, 0.4)); return d.y - (low + (front - low) * f) + 0.05 * (noise3(d.x * 16 + seed, d.y * 6, d.z * 16) - 0.5); };
  keep(g, (c) => { const d = c.clone().normalize(); return mask(d) > -0.16 && !(bald && d.y > 0.72); });
  sculpt(g, (p) => { const d = p.clone().normalize(), m = ss(-0.08, 0.1, mask(d)); headPoint(p, seed, 0, false); const st = noise3(Math.atan2(d.x, d.z) * 14 + seed, d.y * 3, 1); const r = 0.95 + m * (0.085 + 0.055 * st + (bald ? -0.02 : 0)); p.multiplyScalar(r); p.y += 0.004 * m; return 0.6 + 0.6 * st; });
  const parts = [weldNormals(g)];
  // Vorhang von Schläfe zu Schläfe bis knapp auf die Schultern, zwei Lagen gegen Durchblicke
  if (style === 'open') for (const [lage, dk] of [[0, 0], [1, -0.05]]) parts.push(sheetGeo(72, 18, (p, u, v) => {
    const t = 1 - v, a0 = 0.36 + 0.38 * ss(0.02, 0.42, t) - 0.16 * ss(0.55, 1, t) + lage * 0.12, a = a0 + (Math.PI * 2 - 2 * a0) * u, rand = Math.min(u, 1 - u);
    const st = noise3(a * 15 + lage * 7, t * 2.2, seed), welle = 0.02 * Math.sin(t * 7 + a * 3 + seed), len = 0.242 + 0.028 * noise3(a * 11, seed, 2) - 0.03 * ss(0.12, 0, rand);
    const k = 1.015 + dk + 0.13 * ss(0, 0.16, t) + 0.05 * (st - 0.5) + welle * t - 0.05 * ss(0.4, 0.7, t) + 0.17 * ss(0.72, 1, t) * (0.6 + 0.4 * Math.abs(Math.sin(a)));
    const y = 0.08 - t * len, lat = y > 0 ? Math.sqrt(1 - (y / RY) ** 2) : 1;   // oben unter der Haarkappe beginnen, der Kopfform folgen
    p.set(Math.sin(a) * RX * k * lat * (1 + 0.05 * t), y, -Math.cos(a) * RZ * k * lat + 0.006); return (0.5 + 0.7 * st) * (lage ? 0.7 : 1);
  }, [5, 1]));
  if (style === 'long') for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 1.35 + Math.PI * 0.325, len = 0.17 + 0.1 * hash(i, seed, 4), r = 0.086;
    const s = new THREE.PlaneGeometry(0.028, len, 1, 6);
    sculpt(s, (p) => { const t = 0.5 - p.y / len; const wob = noise3(i * 3.1, t * 3, seed) - 0.5; const bx = Math.sin(a) * r * (1 - 0.12 * t) + wob * 0.03 * t, bz = -Math.cos(a) * r * 1.05 + (0.012 + wob * 0.02) * t; const tx = Math.cos(a), tz = Math.sin(a); const px = p.x * (1 - 0.7 * t); p.set(bx + tx * px, 0.05 - t * len, bz + tz * px); return 0.55 + 0.45 * hash(i, 3, 3); });
    parts.push(s);
  }
  return merge(parts);
});

// Oberkörper: Superellipse mit Taille, Brust, Schultern; Stofffalten, ausgefranster Saum
const TH = 0.6, TY0 = -0.09;
function torsoPt(p, t, a, bulk, seed, hem = 0.05) {
  let hw = t < 0.18 ? 0.158 : t < 0.32 ? 0.158 - 0.01 * ss(0.18, 0.32, t) : 0.148 + 0.034 * ss(0.32, 0.78, t);
  let hd = 0.103 + 0.017 * gs(t, 0, 0.66, 0, 0.18, 1) - 0.01 * ss(0.78, 1, t);
  if (t > 0.8) { const k = (t - 0.8) / 0.2; hw = 0.182 - (0.182 - 0.066) * Math.pow(k, 2.6); hd = 0.108 - (0.108 - 0.058) * k * k; }
  hw *= bulk; hd *= bulk * 1.05;
  const c = Math.cos(a), s = Math.sin(a), e = 2.5, r = Math.pow(Math.pow(Math.abs(s), e) + Math.pow(Math.abs(c), e), -1 / e);
  let x = s * r * hw, z = -c * r * hd, y = TY0 + t * TH;
  if (t > 0.8) y -= 0.016 * Math.abs(s) * (t - 0.8) * 4;                           // abfallende Schultern
  const pec = gs(Math.abs(s), t, 0.45, 0.66, 0.3, 0.1) * Math.max(0, c); z -= 0.008 * pec;
  const fold = fbm(x * 22 + seed * 7, y * 11 + s * 3, z * 22) - 0.5, drape = Math.sin(y * 70 + a * 2 + seed) * gs(t, 0, 0.22, 0, 0.14, 1);
  const dsp = fold * 0.018 + drape * 0.004; x += s * dsp; z -= c * dsp;
  if (t < 0.02) y += (hash(Math.round(a * 9), seed, 5) - 0.6) * hem;               // Saum
  p.set(x, y, z);
  return clamp(0.86 + fold * 0.9 + drape * 0.12 - 0.25 * ss(0.1, 0, t) - 0.3 * gs(Math.abs(s), t, 1, 0.74, 0.2, 0.08), 0.35, 1.1);
}
export const torsoGeo = (kind, seed) => once(`torso${kind}${seed}`, () => {
  const g = new THREE.CylinderGeometry(1, 1, TH, 28, 18, true); g.translate(0, TH / 2, 0);
  return weldNormals(sculpt(g, (p) => torsoPt(p, clamp(p.y / TH, 0, 1), Math.atan2(p.x, -p.z), kind === 'bulk' ? 1.25 : 1, seed)));
});
// Fläche aus Zeilen und Spalten: fn(p, u, v) mit u = 0..1 (Breite), v = 0..1 (Höhe); saubere, gerade Kanten
const sheetGeo = (nu, nv, fn, rep = [1, 1]) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep[0], uv.getY(i) * rep[1]); return sculpt(g, (p) => fn(p, p.x + 0.5, p.y + 0.5)); };
// Kittel, Kleid, Mantel: weiter Rock mit senkrechten Falten und zerfetztem Rand
export const skirtGeo = (len, r0, r1, seed) => once(`skirt${len}|${r0}|${r1}|${seed}`, () => {
  const g = new THREE.CylinderGeometry(1, 1, len, 32, 8, true); g.translate(0, -len / 2, 0);
  return weldNormals(sculpt(g, (p) => {
    const t = clamp(-p.y / len, 0, 1), a = Math.atan2(p.x, -p.z), f = Math.cos(a * 9 + Math.sin(a * 2 + seed) * 2) * 0.5 + 0.5;
    const r = (r0 + (r1 - r0) * t) * (1 + (f - 0.5) * 0.12 * t); let y = -t * len;
    if (t > 0.98) y += (hash(Math.round(a * 11), seed, 2) - 0.35) * 0.09;
    p.set(Math.sin(a) * r, y, -Math.cos(a) * r * 0.72); return 0.65 + 0.4 * f * (0.5 + 0.5 * t) - 0.15 * (1 - t);
  }));
});
// Gliedmaßen aus Muskelprofil [t, Radius]; cuff = Bündchen/Hosensaum, folds = Stofffalten, sq = Abflachung
const PROF = {
  upperarm: [[-0.075, 0.004], [-0.066, 0.02], [-0.045, 0.035], [0.0, 0.05], [0.1, 0.055], [0.2, 0.052], [0.45, 0.046], [0.78, 0.043], [1, 0.041], [1.06, 0.03]],
  forearm: [[-0.06, 0.03], [0.02, 0.041], [0.24, 0.045], [0.62, 0.036], [0.95, 0.026], [1.04, 0.022]],
  thigh: [[-0.1, 0.06], [0.03, 0.088], [0.3, 0.089], [0.7, 0.069], [0.98, 0.058], [1.05, 0.05]],
  calf: [[-0.06, 0.045], [0.04, 0.057], [0.28, 0.061], [0.65, 0.046], [0.96, 0.036], [1.03, 0.03]],
};
export const limbGeo = (part, len, o = {}) => once(`limb${part}${len}${JSON.stringify(o)}`, () => {
  const pr = PROF[part], segs = part === 'upperarm' ? 22 : 16, g = new THREE.CylinderGeometry(1, 1, 1, 14, segs, false);
  const rad = (t) => { for (let i = 1; i < pr.length; i++) if (t <= pr[i][0]) { const [a, ra] = pr[i - 1], [b, rb] = pr[i]; return ra + (rb - ra) * ss(a, b, t); } return pr[pr.length - 1][1]; };
  const t0 = pr[0][0], t1 = o.until ?? pr[pr.length - 1][0], sd = o.seed || 0;
  return weldNormals(sculpt(g, (p) => {
    let q = 0.5 - p.y; if (part === 'upperarm') q = q < 0.35 ? q * q * 1.2 + q * 0.18 : 0.21 + (q - 0.35) / 0.65 * 0.79; const t = t0 + q * (t1 - t0), a = Math.atan2(p.x, -p.z), cap = Math.hypot(p.x, p.z) < 0.5 ? 0 : 1; let r = rad(t) * (o.wide || 1);
    let sh = 1;
    if (o.cloth) { const f = fbm(Math.cos(a) * 3 + sd, t * 9, Math.sin(a) * 3) - 0.5, wr = Math.sin(t * 38 + a) * gs(t, 0, o.bend ?? 0.95, 0, 0.12, 1); r = r * 1.08 + f * 0.014 + wr * 0.004; sh = 0.85 + f * 0.9 + wr * 0.1; if (t > t1 - 0.05) { r *= 1.06; sh *= 0.75; } }
    else { sh = 0.88 + 0.25 * (fbm(a * 2 + sd, t * 7, 1) - 0.5) - 0.12 * ss(0.85, 1, t); r *= 1 + 0.05 * Math.sin(a * 2 + 0.6) * (1 - t); }
    p.set(Math.sin(a) * r * cap, -t * len, -Math.cos(a) * r * cap * 0.94); return clamp(sh, 0.35, 1.1);
  }));
});
// Hand mit fünf Fingern; claw = gekrümmte Zombiefinger, Fingerspitzen dunkel (Blut, Schmutz)
export const handGeo = (side, claw) => once(`hand${side}${claw}`, () => {
  const l = [], tip = claw ? [0.32, 0.16, 0.14] : [0.95, 0.9, 0.88];
  const palm = new THREE.SphereGeometry(1, 12, 10); move(palm, 0, -0.045, 0, 0, 0, 0, new THREE.Vector3(0.016, 0.05, 0.037)); l.push(sculpt(palm, () => 0.92));
  const finger = (x, z, len, spread, curl, r) => {
    let y = -0.083, px = x, pz = z, ang = curl * 0.35;
    for (let j = 0; j < 3; j++) {
      const L = len * [0.44, 0.32, 0.24][j], rr = r * (1 - j * 0.14), s = new THREE.CapsuleGeometry(rr, L, 3, 7);
      const cx = px + Math.sin(ang) * -side * L / 2, cy = y - Math.cos(ang) * L / 2, cz = pz + spread * (j + 0.5) * 0.35 * L;
      move(s, cx, cy, cz, 0, 0, -side * ang); l.push(sculpt(s, () => (j === 2 ? tip : [0.95 - j * 0.12, 0.93 - j * 0.14, 0.92 - j * 0.14])));
      px += Math.sin(ang) * -side * L; y -= Math.cos(ang) * L; pz += spread * 0.35 * L; ang += curl * 0.45;
    }
  };
  const c = claw ? 0.95 : 0.35;
  finger(0, -0.026, 0.066, -0.3, c * 0.9, 0.0085); finger(0, -0.009, 0.074, -0.08, c, 0.0088); finger(0, 0.009, 0.07, 0.12, c * 1.05, 0.0084); finger(0, 0.026, 0.056, 0.34, c * 1.1, 0.0074);
  // Daumen
  const th = new THREE.CapsuleGeometry(0.0098, 0.045, 3, 7); move(th, -side * 0.012, -0.05, -0.042, 0.75, 0, side * 0.35); l.push(sculpt(th, (p) => (p.y < -0.06 ? tip : 0.9)));
  return merge(l);
});
export const shoeGeo = () => once('shoe', () => sculpt(new THREE.BoxGeometry(0.092, 0.085, 0.26, 6, 4, 10), (p) => {
  const t = (p.z + 0.13) / 0.26;                                                    // 0 = Spitze (−Z), 1 = Ferse
  const top = p.y > 0 ? 1 : 0; const w = 1 - 0.34 * Math.pow(1 - t, 3) - 0.1 * gs(t, 0, 0.62, 0, 0.12, 1); p.x *= w;
  if (top) p.y *= 0.42 + 0.7 * ss(0.12, 0.75, t); const cr = Math.abs(p.x) / 0.046; if (top) p.y -= 0.012 * cr * cr;
  p.z += (t < 0.08 ? 0.02 * (Math.abs(p.x) / 0.04) ** 2 : 0); return p.y < -0.025 ? 0.45 : 0.95;
}));
export const pelvisGeo = (seed) => once('pelvis' + seed, () => weldNormals(sculpt(new THREE.SphereGeometry(1, 20, 14), (p) => { const f = fbm(p.x * 4 + seed, p.y * 4, p.z * 4) - 0.5; p.set(p.x * 0.165, p.y * 0.12 - 0.02, p.z * 0.112); p.multiplyScalar(1 + f * 0.1); return 0.75 + f * 0.6; })));
// Wucherungen für den Koloss (Rücken, Schulter)
export const growthGeo = (seed) => once('growth' + seed, () => {
  const l = []; for (let i = 0; i < 16; i++) { const r = 0.025 + 0.055 * hash(i, seed, 1), b = new THREE.SphereGeometry(r, 9, 7); const a = (hash(i, seed, 2) - 0.5) * 2.4, y = 0.12 + 0.42 * hash(i, seed, 3); move(b, Math.sin(a) * 0.17, y, 0.1 + 0.03 * Math.cos(a), 0, 0, 0, new THREE.Vector3(1, 0.8 + 0.5 * hash(i, 5, 5), 0.75)); l.push(sculpt(b, (p) => { const n = fbm(p.x * 40, p.y * 40, p.z * 40); p.multiplyScalar(1 + (n - 0.5) * 0.05); return [0.95, 0.55 + 0.3 * n, 0.5 + 0.3 * n]; })); }
  return merge(l);
});

// ---------- Lebende Begleiter: Gesicht, offene Jacken, Ausrüstung ----------
const ring = (p) => Math.abs(Math.atan2(p.x, -p.z));   // Winkel zur Vorderseite (0 = vorn)
// Punkt auf der Gesichtsfläche unter (x, y), damit Brauen u. Ä. sauber aufliegen
const onFace = (x, y, seed, gaunt = 0) => { const u = x / RX, v = y / RY, p = new THREE.Vector3(u, v, -Math.sqrt(Math.max(0.05, 1 - u * u - v * v))); headPoint(p, seed, gaunt, false); return p.z; };
export const browGeo = (w = 1, seed = 0) => once('brow' + w + seed, () => { const l = []; for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.034 * w, 0.0052, 0.003, 12, 2, 1); sculpt(g, (p) => { const t = p.x * s / (0.017 * w), th = p.z < 0 ? 0.0022 : -0.002; p.y = p.y * (1 - 0.45 * Math.abs(t) ** 3) * (1 - 0.25 * Math.max(0, t)) + 0.0325 + 0.0035 * (1 - t * t) - 0.003 * Math.max(0, t) - 0.0006 * Math.sin(p.x * 2600); p.x += s * 0.0345; p.z = onFace(p.x, p.y, seed) - th; return 0.7 + 0.5 * hash(Math.round(p.x * 900), 1, 2); }); l.push(g); } return merge(l); });
export const lipGeo = (upper, fem = false) => once('lip' + upper + fem, () => { const g = new THREE.SphereGeometry(1, 16, 8); sculpt(g, (p) => { const x = p.x; p.set(x * (fem ? 0.0205 : 0.0245), p.y * (upper ? 0.0044 : 0.0058) * (fem ? 1.15 : 1) * (1 - 0.55 * x * x) - (upper ? 0.0012 * Math.exp(-(x * x) / 0.03) : 0), p.z * 0.006 + 0.006 * x * x); return 0.95; }); return move(g, 0, upper ? -0.0362 : 0.0045, upper ? -0.0915 : -0.0712); });
// Vollbart sitzt am Unterkiefer und bewegt sich beim Sprechen mit; der Schnurrbart am Kopf
export const beardGeo = (seed) => once('beard' + seed, () => {
  const g = new THREE.SphereGeometry(1, 52, 44), mask = (d) => { const a = Math.abs(d.x), f = -d.z; return Math.min(-0.43 + 0.24 * a - 0.1 * gs(a, 0, 0.42, 0, 0.16, 1) - d.y, (f - 0.02) * 1.4, 0.12 + Math.hypot(d.x / 0.38, (d.y + 0.42) / 0.16) * 0.14 - 0.25) + 0.03 * (noise3(d.x * 30, d.y * 22, d.z * 30) - 0.5); };
  keep(g, (c) => mask(c.clone().normalize()) > -0.09);
  sculpt(g, (p) => { const d = p.clone().normalize(), m = ss(-0.05, 0.07, mask(d)); headPoint(p, seed, 0, false); const st = noise3(d.x * 34, d.y * 12, d.z * 34); p.multiplyScalar(0.972 + m * (0.036 + 0.03 * st)); return 0.6 + 0.75 * st; });
  weldNormals(g); return move(g, 0, 0.05, 0.02);
});
export const moustacheGeo = () => once('moustache', () => { const l = []; for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 12, 8); sculpt(g, (p) => { const t = clamp(p.x * s * 0.5 + 0.5, 0, 1); p.set(p.x * 0.0155, p.y * (0.0062 - 0.003 * t) - 0.006 * t * t, p.z * 0.007 + 0.006 * t * t); return 0.55 + 0.6 * hash(Math.round(p.x * 700), Math.round(p.y * 500), 3); }); l.push(move(g, s * 0.0135, -0.0262, -0.0945)); } return merge(l); });
// Zurückgebundenes Haar mit Pferdeschwanz
export const ponyGeo = (seed) => once('pony' + seed, () => {
  const l = [], knot = new THREE.SphereGeometry(1, 14, 10); move(knot, 0, 0.012, 0.098, 0, 0, 0, new THREE.Vector3(0.026, 0.024, 0.02)); l.push(sculpt(knot, (p) => 0.6 + 0.4 * noise3(p.x * 90, p.y * 90, 1)));
  const n = 13; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, len = 0.2 + 0.05 * hash(i, seed, 1), g = new THREE.CylinderGeometry(0.0085, 0.0028, len, 5, 8); sculpt(g, (p) => { const t = 0.5 - p.y / len, b = 0.012 + 0.016 * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - 0.3 * t); p.x += Math.cos(a) * b + (noise3(i, t * 3, seed) - 0.5) * 0.02 * t; const zz = p.z + 0.112 + Math.sin(a) * b * 0.7 + 0.035 * Math.sin(Math.min(1, t * 1.3) * Math.PI) - 0.03 * t; p.y = 0.014 - t * len; p.z = zz; return 0.55 + 0.6 * hash(i, 2, seed); }); l.push(g); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const L = 0.05 + 0.018 * i, g = new THREE.CylinderGeometry(0.0022, 0.0008, L, 4, 6); sculpt(g, (p) => { const t = 0.5 - p.y / L; p.x += s * (0.0735 + 0.005 * Math.sin(t * Math.PI) - 0.004 * t); p.y = 0.03 - t * L; p.z += -0.036 + i * 0.008 - 0.012 * t; return 0.75; }); l.push(g); }   // feine Strähnen an den Schläfen
  return merge(l);
});
// Hülle nach außen wenden: Zeigen die Dreiecke zur Körpermitte, wirft der Stoff sonst Schatten auf sich selbst
const outward = (g) => {
  const p = g.attributes.position, ix = g.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let sum = 0;
  for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a); b.cross(c); sum += b.x * a.x + b.z * a.z; }
  if (sum < 0) { for (let i = 0; i < ix.count; i += 3) { const k = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, k); } if (g.attributes.normal) g.computeVertexNormals(); }
  return g;
};
// Offene Jacke: Außenhülle um den Oberkörper, vorn mit V-Ausschnitt; len = Schoßlänge (0 = Weste)
export const jacketGeo = (seed, o = {}) => once('jacket' + seed + JSON.stringify(o), () => {
  const kx = o.kx ?? 1.075, kz = o.kz ?? 1.17, top = o.top ?? 0.985, tau = Math.PI * 2;
  const gapAt = (t) => (o.gap ?? 0.2) + (o.v ?? 0.5) * ss(0.42, 0.95, t);
  const shape = (p, u, v) => { const t = v * top, gp = gapAt(t), a = gp + (tau - 2 * gp) * u; const c = torsoPt(p, t, a, 1, seed, 0.006); p.x *= kx; p.z *= kz; const e = Math.min(u, 1 - u); if (e < 0.02) p.z -= 0.004; return c * (e < 0.012 ? 0.82 : 1); };
  if (!o.sleeveless) return weldNormals(outward(sheetGeo(44, 20, shape, [3, 2])));
  // Weste: zwei Vorderteile, Rückenteil und Schulterträger mit Armausschnitt
  const l = [], hole = (t) => 0.62 * Math.sqrt(Math.max(0, 1 - ((t - 0.755) / 0.185) ** 2));       // halbe Öffnung (Winkel) am Arm
  for (const side of [-1, 1]) l.push(outward(sheetGeo(14, 22, (p, u, v) => { const t = v * top, g0 = gapAt(t), g1 = Math.PI / 2 - (t > 0.57 && t < 0.94 ? hole(t) : 0), a = (g0 + (Math.max(g1, g0 + 0.05) - g0) * u) * side; const c = torsoPt(p, t, a, 1, seed, 0.006); p.x *= kx; p.z *= kz; return c * (u < 0.02 ? 0.8 : 1); }, [1, 2])));
  l.push(outward(sheetGeo(24, 22, (p, u, v) => { const t = v * top, h = t > 0.57 && t < 0.94 ? hole(t) : 0, a0 = Math.PI / 2 + h, a = a0 + (Math.PI * 2 - 2 * a0) * u; const c = torsoPt(p, t, a, 1, seed, 0.006); p.x *= kx; p.z *= kz; return c; }, [2, 2])));
  return weldNormals(merge(l));
});
export const coatTailGeo = (len, seed, gap = 0.24) => once('tail' + len + seed + gap, () => weldNormals(outward(sheetGeo(52, 12, (p, u, v) => {
  const t = 1 - v, gp = gap + 0.16 * t, slit = 0.05 * ss(0.35, 1, t) * Math.exp(-(((u - 0.5) / 0.03) ** 2)), a = gp + (Math.PI * 2 - 2 * gp) * u + (u > 0.5 ? slit : -slit) * 2;
  const f = Math.cos(a * 9 + Math.sin(a * 2 + seed) * 2) * 0.5 + 0.5, r = (0.186 + 0.05 * t) * (1 + (f - 0.5) * 0.1 * t);
  p.set(Math.sin(a) * r, -t * len + 0.012 * (noise3(a * 3, seed, 1) - 0.5) * t, -Math.cos(a) * r * 0.72); const e = Math.min(u, 1 - u);
  return (0.7 + 0.36 * f * (0.5 + 0.5 * t) - 0.1 * (1 - t)) * (e < 0.012 || t > 0.97 ? 0.8 : 1);
}, [3, 1.5]))));
export const lapelGeo = () => once('lapel', () => { const l = []; for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.052, 0.27, 0.006, 3, 8, 1); sculpt(g, (p) => { const t = p.y / 0.27 + 0.5; p.x *= 0.35 + 0.95 * ss(0, 0.72, t) - 0.3 * ss(0.72, 0.8, t) + 0.25 * ss(0.8, 0.86, t); p.x += s * (0.03 + 0.058 * t); p.z += -0.139 + 0.012 * t + 0.045 * ss(0.62, 1, t) + Math.abs(p.x) * 0.16; p.y += 0.325; return 0.82 + 0.18 * t; }); l.push(g); }
  const c = new THREE.TorusGeometry(0.076, 0.013, 6, 18, Math.PI * 1.25); sculpt(c, (p) => { p.y *= 1; return 0.85; }); move(c, 0, 0.478, 0.012, Math.PI / 2 - 0.25, 0, -Math.PI * 0.125, new THREE.Vector3(1, 0.82, 1.7)); l.push(c); return merge(l); });
// Umhängetasche mit Gurt quer über die Brust (an der Wirbelsäule befestigt)
export const strapGeo = () => once('strap', () => { const cv = new THREE.CatmullRomCurve3([[-0.2, -0.05, -0.03], [-0.13, 0.12, -0.135], [0.0, 0.29, -0.152], [0.1, 0.43, -0.105], [0.125, 0.478, 0.0], [0.08, 0.4, 0.128], [-0.04, 0.22, 0.142], [-0.16, 0.05, 0.105], [-0.2, -0.05, 0.03]].map((a) => new THREE.Vector3(...a))); const n = 48, fr = cv.computeFrenetFrames(n), P = [], I = []; for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n), t = fr.tangents[i], out = new THREE.Vector3(p.x, 0, p.z).normalize(), w = new THREE.Vector3().crossVectors(t, out).normalize().multiplyScalar(0.017); for (const k of [-1, 1]) P.push(p.x + w.x * k, p.y + w.y * k, p.z + w.z * k); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return sculpt(g, () => 0.9); });
export const bagGeo = () => once('bag', () => { const g = new THREE.BoxGeometry(0.09, 0.19, 0.27, 6, 8, 10); sculpt(g, (p) => { const u = p.x / 0.045, v = p.y / 0.095, w = p.z / 0.135, r = 1 - 0.1 * (Math.abs(v * w) ** 3) - 0.12 * (Math.abs(u * w) ** 3) - 0.12 * (Math.abs(u * v) ** 3); p.multiplyScalar(r); p.x *= 1 + 0.25 * (1 - v * v) * (1 - w * w); return 0.75 + 0.25 * noise3(p.x * 40, p.y * 40, p.z * 40); }); return weldNormals(g); });
// Reflexstreifen einer Warnweste: Bänder in Körperform, vorn offen
export const bandGeo = (y, h, seed = 0, gap = 0.15, kx = 1.118, kz = 1.222) => once('band' + [y, h, seed, gap], () => weldNormals(outward(sheetGeo(48, 2, (p, u, v) => { const yy = y + (v - 0.5) * h; torsoPt(p, clamp((yy - TY0) / TH, 0.03, 1), gap + (Math.PI * 2 - 2 * gap) * u, 1, seed, 0); p.x *= kx; p.z *= kz; return 1; }))));
// Schulterpartie: weicher Übergang vom Hals zu den Oberarmen
export const yokeGeo = (seed, o = {}) => once('yoke' + seed + JSON.stringify(o), () => weldNormals(sculpt(new THREE.SphereGeometry(1, 28, 14), (p) => { const a = Math.abs(p.x), f = fbm(p.x * 5 + seed, p.y * 5, p.z * 5) - 0.5; p.set(p.x * (o.w ?? 0.205), 0.424 + p.y * 0.064 * (1 - 0.2 * a) - 0.01 * a * a, p.z * (0.088 - 0.01 * a)); p.x += p.x * f * 0.03; return clamp(0.86 + f * 0.8, 0.4, 1.1); })));
