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
  const vr = (k) => hash(seed, k, 3) - 0.5;
  let x = u * RX * (1 + vr(1) * 0.08), y = v * RY * (1 + vr(2) * 0.06), z = -w * RZ, shade = 1;
  x *= 1 - 0.12 * ss(-0.2, -0.95, v) - 0.05 * gs(a, v, 0.95, 0.2, 0.3, 0.3);
  y -= 0.014 * ss(-0.45, -1, v) * front;
  const S = (amt, ...q) => { const g = gs(...q) * front; z -= amt * g; return g; };
  S(0.009 + 0.004 * gaunt, a, v, 0.32, 0.27, 0.26, 0.09);                       // Augenbrauenwulst
  const so = S(-(0.016 + 0.01 * gaunt), a, v, 0.36, 0.11, 0.17, 0.12);           // Augenhöhlen
  S(0.012, u, v, 0, 0.06, 0.085, 0.17);                                          // Nasenrücken
  S((0.021 + vr(4) * 0.012) * (1 - 0.35 * gaunt), u, v, 0, -0.14, 0.105, 0.095); // Nasenspitze
  S(0.006, a, v, 0.11, -0.19, 0.07, 0.06);
  S(0.006 + 0.003 * gaunt, a, v, 0.5, -0.03, 0.18, 0.1);                         // Wangenknochen
  const ho = S(-0.013 * gaunt, a, v, 0.52, -0.36, 0.2, 0.2);                     // eingefallene Wangen
  S(0.006, u, v, 0, -0.35, 0.24, 0.05); S(0.01 + vr(5) * 0.006, u, v, 0, -0.74, 0.32, 0.15); x *= 1 + 0.06 * gs(a, v, 0.45, -0.6, 0.2, 0.2);
  z -= (fbm(x * 45 + seed, y * 45, z * 45) - 0.5) * 0.004 * (0.4 + gaunt);          // unebene Haut
  if (jawCut) { const m = ss(-0.37, -0.45, v + 0.26 * u * u) * front * ss(0.85, 0.6, a); z += 0.034 * m; y += 0.016 * m; shade *= 1 - 0.75 * m; }
  shade *= 1 - (0.5 + 0.28 * gaunt) * so - 0.3 * ho * gaunt - 0.18 * ss(-0.55, -1, v);
  shade *= 0.86 + 0.28 * fbm(x * 30, y * 30 + seed, z * 30);
  p.set(x, y, z); return shade;
}
export const headGeo = (seed, gaunt) => once(`head${seed}|${gaunt}`, () => {
  const g = weldNormals(sculpt(new THREE.SphereGeometry(1, 36, 28), (p) => headPoint(p, seed, gaunt, true)));
  const parts = [g];
  for (const s of [-1, 1]) {
    // Augenlid: Kugelkappe, bei Zombies schwer herabhängend
    const lid = new THREE.SphereGeometry(0.0149, 14, 7, 0, Math.PI * 2, 0, Math.PI * (0.45 + 0.04 * gaunt)); move(lid, s * 0.0335, 0.011, -0.0725, -0.42 - 0.3 * gaunt, 0, s * -0.12); sculpt(lid, () => 0.72); parts.push(lid);
    // Ohr
    const ear = new THREE.SphereGeometry(1, 10, 8); move(ear, 0, 0, 0, 0, 0, 0, new THREE.Vector3(0.0085, 0.03, 0.018)); move(ear, s * 0.0785, 0.0, 0.006, 0.12, s * -0.35, s * 0.12); sculpt(ear, (p) => { const inner = gs(p.y, p.z, 0.0, 0.004, 0.013, 0.008); return 0.92 - 0.45 * inner; }); parts.push(ear);
  }
  return merge(parts);
});
export const jawGeo = (seed, gaunt) => once(`jaw${seed}|${gaunt}`, () => {
  const g = new THREE.SphereGeometry(1, 36, 28); keep(g, (c) => { const d = c.clone().normalize(); return d.y + 0.26 * d.x * d.x < -0.37 && -d.z > 0.1 && Math.abs(d.x) < 0.86; });
  sculpt(g, (p) => headPoint(p, seed, gaunt, false)); weldNormals(g); return move(g, 0, 0.05, 0.02);
});
export const mouthGeo = () => once('mouth', () => { const g = new THREE.SphereGeometry(1, 12, 8); move(g, 0, -0.046, -0.052, 0, 0, 0, new THREE.Vector3(0.034, 0.03, 0.026)); return sculpt(g, () => 1); });
export const teethGeo = (upper) => once('teeth' + upper, () => {
  const l = [];
  for (let i = -4; i <= 4; i++) { const a = i * 0.24, hgt = 0.011 * (0.75 + 0.4 * hash(i, 1, upper ? 2 : 5)); if (hash(i, 7, upper ? 1 : 3) < 0.14) continue; const t = new THREE.BoxGeometry(0.0072, hgt, 0.005); move(t, Math.sin(a) * 0.029, 0, -Math.cos(a) * 0.028, 0, -a, (hash(i, 2, 2) - 0.5) * 0.25); l.push(sculpt(t, () => 0.75 + 0.35 * hash(i, 4, 1))); }
  return merge(l);
});
export const eyeGeo = () => once('eye', () => { const l = []; for (const s of [-1, 1]) l.push(move(new THREE.SphereGeometry(0.0134, 14, 10), s * 0.0335, 0.011, -0.0725)); return mergeGeometries(l); });
export const irisGeo = () => once('iris', () => { const l = []; for (const s of [-1, 1]) l.push(move(new THREE.CircleGeometry(0.0058, 12), s * 0.0335, 0.0105, -0.0862, 0, Math.PI, 0)); return mergeGeometries(l); });
export const neckGeo = () => once('neck', () => sculpt(new THREE.CylinderGeometry(0.047, 0.07, 0.12, 14, 4), (p) => { p.z *= 0.92; p.y += 0.02; return 0.82 + 0.15 * fbm(p.x * 40, p.y * 60, p.z * 40); }));

// Haare: Kappe mit Strähnenrelief, „long“ zusätzlich herabhängende Strähnen
export const hairGeo = (style, seed) => once(`hair${style}${seed}`, () => {
  const g = new THREE.SphereGeometry(1, 36, 24); const line = 0.34 + (hash(seed, 9, 9) - 0.5) * 0.16, bald = style === 'thin';
  keep(g, (c) => { const d = c.clone().normalize(); return (-d.z > 0.1 ? d.y > line + 0.1 * Math.abs(d.x) : d.y > (style === 'long' ? -0.45 : -0.18)) && !(bald && d.y > 0.72); });
  sculpt(g, (p) => { const d = p.clone().normalize(); headPoint(p, 1, 0, false); const st = noise3(Math.atan2(d.x, d.z) * 14 + seed, d.y * 3, 1); const r = 1.03 + 0.06 * st + (bald ? -0.02 : 0); p.multiplyScalar(r); p.y += 0.004; return 0.6 + 0.6 * st; });
  const parts = [weldNormals(g)];
  if (style === 'long') for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 1.35 + Math.PI * 0.325, len = 0.17 + 0.1 * hash(i, seed, 4), r = 0.086;
    const s = new THREE.PlaneGeometry(0.028, len, 1, 6);
    sculpt(s, (p) => { const t = 0.5 - p.y / len; const wob = noise3(i * 3.1, t * 3, seed) - 0.5; const bx = Math.sin(a) * r * (1 - 0.12 * t) + wob * 0.03 * t, bz = -Math.cos(a) * r * 1.05 + (0.012 + wob * 0.02) * t; const tx = Math.cos(a), tz = Math.sin(a); const px = p.x * (1 - 0.7 * t); p.set(bx + tx * px, 0.05 - t * len, bz + tz * px); return 0.55 + 0.45 * hash(i, 3, 3); });
    parts.push(s);
  }
  return merge(parts);
});

// Oberkörper: Superellipse mit Taille, Brust, Schultern; Stofffalten, ausgefranster Saum
export const torsoGeo = (kind, seed) => once(`torso${kind}${seed}`, () => {
  const H = 0.6, y0 = -0.09, g = new THREE.CylinderGeometry(1, 1, H, 28, 18, true); g.translate(0, H / 2, 0);
  const bulk = kind === 'bulk' ? 1.25 : 1;
  return weldNormals(sculpt(g, (p) => {
    const t = clamp(p.y / H, 0, 1), a = Math.atan2(p.x, -p.z);                    // a = 0 vorn
    let hw = t < 0.18 ? 0.158 : t < 0.32 ? 0.158 - 0.01 * ss(0.18, 0.32, t) : 0.148 + 0.034 * ss(0.32, 0.78, t);
    let hd = 0.103 + 0.017 * gs(t, 0, 0.66, 0, 0.18, 1) - 0.01 * ss(0.78, 1, t);
    if (t > 0.84) { const k = (t - 0.84) / 0.16; hw = 0.182 - (0.182 - 0.07) * k * k; hd = 0.108 - (0.108 - 0.058) * k * k; }
    hw *= bulk; hd *= bulk * 1.05;
    const c = Math.cos(a), s = Math.sin(a), e = 2.5, r = Math.pow(Math.pow(Math.abs(s), e) + Math.pow(Math.abs(c), e), -1 / e);
    let x = s * r * hw, z = -c * r * hd, y = y0 + t * H;
    if (t > 0.8) y += 0.02 * Math.abs(s) * -(t - 0.8) * 4;                         // abfallende Schultern
    const pec = gs(Math.abs(s), t, 0.45, 0.66, 0.3, 0.1) * Math.max(0, c); z -= 0.008 * pec;
    const fold = fbm(x * 22 + seed * 7, y * 11 + s * 3, z * 22) - 0.5, drape = Math.sin(y * 70 + a * 2 + seed) * gs(t, 0, 0.22, 0, 0.14, 1);
    const dsp = fold * 0.018 + drape * 0.004; x += s * dsp; z -= c * dsp;
    if (t < 0.02) y += (hash(Math.round(a * 9), seed, 5) - 0.6) * 0.05;             // Saum
    p.set(x, y, z);
    return clamp(0.86 + fold * 0.9 + drape * 0.12 - 0.25 * ss(0.1, 0, t) - 0.3 * gs(Math.abs(s), t, 1, 0.78, 0.2, 0.08), 0.35, 1.1);
  }));
});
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
  upperarm: [[-0.13, 0.034], [-0.04, 0.05], [0.08, 0.054], [0.2, 0.052], [0.45, 0.046], [0.78, 0.043], [1, 0.041], [1.06, 0.03]],
  forearm: [[-0.06, 0.03], [0.02, 0.041], [0.24, 0.045], [0.62, 0.036], [0.95, 0.026], [1.04, 0.022]],
  thigh: [[-0.1, 0.06], [0.03, 0.088], [0.3, 0.089], [0.7, 0.069], [0.98, 0.058], [1.05, 0.05]],
  calf: [[-0.06, 0.045], [0.04, 0.057], [0.28, 0.061], [0.65, 0.046], [0.96, 0.036], [1.03, 0.03]],
};
export const limbGeo = (part, len, o = {}) => once(`limb${part}${len}${JSON.stringify(o)}`, () => {
  const pr = PROF[part], segs = 16, g = new THREE.CylinderGeometry(1, 1, 1, 14, segs, false);
  const rad = (t) => { for (let i = 1; i < pr.length; i++) if (t <= pr[i][0]) { const [a, ra] = pr[i - 1], [b, rb] = pr[i]; return ra + (rb - ra) * ss(a, b, t); } return pr[pr.length - 1][1]; };
  const t0 = pr[0][0], t1 = o.until ?? pr[pr.length - 1][0], sd = o.seed || 0;
  return weldNormals(sculpt(g, (p) => {
    const t = t0 + (0.5 - p.y) * (t1 - t0), a = Math.atan2(p.x, -p.z), cap = Math.hypot(p.x, p.z) < 0.5 ? 0 : 1; let r = rad(t) * (o.wide || 1);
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
