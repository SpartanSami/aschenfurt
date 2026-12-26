// Modelle für die Ich-Perspektive: Samis Hände, Ärmel und die Glock – vollständig prozedural.
// Die Hände entstehen aus einem Abstandsfeld (weich verschmolzene Kapseln für Mittelhand, Finger und Daumen), das
// mit „Surface Nets“ in ein glattes Netz umgewandelt wird. So gehen Finger, Knöchel und Handballen organisch
// ineinander über. Vertexfarben: Hautton, gerötete Knöchel, hellere Nägel, Schmutz und Umgebungsverdeckung.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noise3 } from '../ai/anatomy.js';
import { getTex } from '../render/textures.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const d = a > b ? a - b : b - a, m = a < b ? a : b; if (d >= k) return m; const h = (k - d) / k; return m - h * h * k * 0.25; };
// Kapsel mit zwei Radien: c = [a, b, ra, rb]
function capsule(x, y, z, c) {
  const a = c[0], b = c[1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h;
  const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (c[2] + (c[3] - c[2]) * h);
}

// Netz aus einem Abstandsfeld (naive Surface Nets); Blöcke weit weg von der Oberfläche werden übersprungen
function polygonize(sdf, min, max, step) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1), N = n[0] * n[1] * n[2], S = new Float32Array(N).fill(1);
  const id = (i, j, k) => i + n[0] * (j + n[1] * k), B = 4, diag = step * B * 0.9;
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const c = sdf(min[0] + (i + 1.5) * step, min[1] + (j + 1.5) * step, min[2] + (k + 1.5) * step), far = Math.abs(c) > diag;
    for (let c2 = k; c2 < Math.min(k + B, n[2]); c2++) for (let b = j; b < Math.min(j + B, n[1]); b++) for (let a = i; a < Math.min(i + B, n[0]); a++) S[id(a, b, c2)] = far ? c : sdf(min[0] + a * step, min[1] + b * step, min[2] + c2 * step);
  }
  const vert = new Int32Array(N).fill(-1), pos = [], idx = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let sx = 0, sy = 0, sz = 0, m = 0;
    const v = [S[id(i, j, k)], S[id(i + 1, j, k)], S[id(i, j + 1, k)], S[id(i + 1, j + 1, k)], S[id(i, j, k + 1)], S[id(i + 1, j, k + 1)], S[id(i, j + 1, k + 1)], S[id(i + 1, j + 1, k + 1)]];
    for (const [a, b] of EDGES) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    if (m) { vert[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / m) * step, min[1] + (j + sy / m) * step, min[2] + (k + sz / m) * step); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const s = S[id(i, j, k)] < 0;
    if (s !== S[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !s);
    if (s !== S[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !s);
    if (s !== S[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !s);
  }
  return { pos, idx };
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

// ---------- Hand ----------
// Grundstellung rechte Hand: Finger nach −Z, Handfläche nach −Y, Daumen bei −X. mirror = −1 → linke Hand.
const FINGERS = [ // Grundgelenk, Gliedlängen, Radien
  { p: [-0.027, 0.003, -0.046], l: [0.042, 0.026, 0.021], r: [0.0098, 0.0086, 0.0074] },
  { p: [-0.0085, 0.006, -0.052], l: [0.046, 0.029, 0.021], r: [0.01, 0.0088, 0.0076] },
  { p: [0.0105, 0.004, -0.048], l: [0.042, 0.027, 0.021], r: [0.0095, 0.0083, 0.0072] },
  { p: [0.028, -0.001, -0.038], l: [0.033, 0.021, 0.018], r: [0.0084, 0.0073, 0.0064] },
];
export const POSES = {
  // Handy von hinten umfasst: Finger um die rechte Kante, Daumen an der linken
  phone: { curl: [[0.04, 0.1, 0.06], [0.08, 1.1, 0.8], [0.1, 1.15, 0.8], [0.16, 1.2, 0.8]], spread: [0.05, 0, -0.04, -0.1], thumb: [[-0.024, -0.006, 0.026], [-0.05, -0.012, 0.006], [-0.068, -0.024, -0.02], [-0.074, -0.036, -0.042]], arm: [0.55, 0.05, 1] },
  // Pistolengriff: Zeigefinger lang am Rahmen, drei Finger um den Griff, Daumen nach vorn
  gun: { curl: [[0.12, 0.28, 0.16], [0.42, 1.35, 0.95], [0.46, 1.38, 0.95], [0.5, 1.4, 0.95]], spread: [0.04, 0, -0.03, -0.06], thumb: [[-0.022, -0.008, 0.028], [-0.045, -0.02, 0.012], [-0.05, -0.044, -0.012], [-0.047, -0.052, -0.038]], arm: [0.46, 0.14, 1] },
  // Zweite Hand an der Waffe: vier Finger über die Finger der Schusshand gelegt, Daumen nach vorn
  support: { curl: [[0.3, 1.0, 0.62], [0.32, 1.05, 0.66], [0.34, 1.1, 0.7], [0.38, 1.12, 0.7]], spread: [0.03, 0, -0.03, -0.06], thumb: [[-0.024, -0.006, 0.026], [-0.05, -0.012, 0.0], [-0.06, -0.02, -0.03], [-0.062, -0.026, -0.056]], arm: [0.3, 0.3, 1] },
  // Entspannt offen (greifen, stützen, abwehren)
  open: { curl: [[0.12, 0.3, 0.2], [0.16, 0.34, 0.22], [0.22, 0.38, 0.24], [0.3, 0.42, 0.26]], spread: [0.13, 0.03, -0.06, -0.2], thumb: [[-0.024, -0.006, 0.026], [-0.05, -0.013, 0.004], [-0.068, -0.018, -0.022], [-0.074, -0.022, -0.046]], arm: [0.1, -0.02, 1] },
  // Um einen runden Gegenstand gelegt (Flasche, Dose, Verbandsrolle)
  cup: { curl: [[0.34, 0.8, 0.55], [0.38, 0.85, 0.55], [0.42, 0.85, 0.55], [0.46, 0.85, 0.55]], spread: [0.06, 0, -0.05, -0.12], thumb: [[-0.022, -0.01, 0.024], [-0.043, -0.03, 0.002], [-0.044, -0.058, -0.018], [-0.032, -0.08, -0.034]], arm: [0.12, 0.05, 1] },
  // Faust um einen Griff (Skalpell, Flasche, Verband)
  fist: { curl: [[0.75, 1.3, 0.8], [0.8, 1.35, 0.85], [0.85, 1.35, 0.85], [0.9, 1.35, 0.85]], spread: [0.03, 0, -0.03, -0.07], thumb: [[-0.022, -0.01, 0.024], [-0.043, -0.024, 0.0], [-0.04, -0.045, -0.024], [-0.022, -0.052, -0.036]], arm: [0.08, 0.05, 1] },
};
function chain(f, curl, spread) {
  const pts = [f.p.slice()], dors = []; let a = 0;
  for (let j = 0; j < 3; j++) {
    a += curl[j];
    const d = [Math.sin(spread) * -Math.cos(a), -Math.sin(a), -Math.cos(a) * Math.cos(spread)], q = pts[j];
    pts.push([q[0] + d[0] * f.l[j], q[1] + d[1] * f.l[j], q[2] + d[2] * f.l[j]]); dors.push([0, Math.cos(a), -Math.sin(a)]);
  }
  return { pts, dors };
}

const cache = new Map();
// Fertige Handgeometrie mit Vertexfarben (step = Rasterweite in Metern)
export function handGeometry(pose, mirror, step = 0.0032) {
  const key = pose + mirror + step; if (cache.has(key)) return cache.get(key);
  if (mirror < 0) {   // linke Hand = gespiegelte rechte
    const g = handGeometry(pose, 1, step).clone(), ix = g.index.array, a = g.userData.arm; g.scale(-1, 1, 1);
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    g.userData = { arm: [-a[0], a[1], a[2]], wrist: g.userData.wrist }; cache.set(key, g); return g;
  }
  const P = POSES[pose], fingers = FINGERS.map((f, i) => ({ f, ...chain(f, P.curl[i], P.spread[i]) }));
  const T = P.thumb, arm = new THREE.Vector3(...P.arm).normalize(), W = [0, -0.002, 0.048], E = [W[0] + arm.x * 0.12, W[1] + arm.y * 0.12, W[2] + arm.z * 0.12];
  const meta = FINGERS.map((f, i) => [[(i - 1.5) * 0.0115, 0.002, 0.036], f.p, 0.0145, f.r[0] * 1.16]);
  const extra = [[[-0.012, -0.009, 0.034], [-0.036, -0.013, 0.004], 0.0165, 0.013], [[0.016, -0.008, 0.034], [0.025, -0.006, -0.016], 0.0155, 0.0125], [[0, -0.007, 0.02], [0.002, -0.004, -0.022], 0.0145, 0.0135]];
  const fc = fingers.map(({ f, pts }) => [0, 1, 2].map((j) => [pts[j], pts[j + 1], f.r[j], j < 2 ? f.r[j + 1] : f.r[2] * 0.9]));
  const tc = [[T[0], T[1], 0.0155, 0.0125], [T[1], T[2], 0.0122, 0.0106], [T[2], T[3], 0.0106, 0.009]];
  const sdf = (x, y, z) => {
    let palm = 1; for (const c of meta) palm = smin(palm, capsule(x, y, z, c), 0.012);
    for (const c of extra) palm = smin(palm, capsule(x, y, z, c), 0.014);
    // Handgelenk und Unterarm sind breiter als hoch
    const wx = W[0] + (x - W[0]) * 0.8; palm = smin(palm, capsule(wx, y, z, [W, [W[0] + (E[0] - W[0]) * 0.8, E[1], E[2]], 0.0205, 0.0245]), 0.02);
    let d = palm;
    for (const f of fc) { let q = capsule(x, y, z, f[0]); q = smin(q, capsule(x, y, z, f[1]), 0.0035); q = smin(q, capsule(x, y, z, f[2]), 0.003); d = Math.min(d, smin(palm, q, 0.009)); }
    let t = capsule(x, y, z, tc[0]); t = smin(t, capsule(x, y, z, tc[1]), 0.006); t = smin(t, capsule(x, y, z, tc[2]), 0.004);
    return Math.min(d, smin(palm, t, 0.013));
  };
  const lo = [1, 1, 1], hi = [-1, -1, -1], inc = (p, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } };
  for (const f of fingers) for (const p of f.pts) inc(p, 0.014); for (const p of T) inc(p, 0.02); inc([-0.03, 0, 0.03], 0.024); inc([0.03, 0, 0.03], 0.024); inc(E, 0.034);
  const { pos, idx } = polygonize(sdf, lo.map((v) => v - step * 2), hi.map((v) => v + step * 2), step);
  const n = pos.length / 3, nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), e = step * 0.6;
  const knuckles = fingers.flatMap(({ pts }, i) => [[pts[0], 0.011], [pts[1], 0.0085], [pts[2], 0.007]]);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1, nx = gx / l, ny = gy / l, nz = gz / l;
    nor.set([nx, ny, nz], i * 3); uv.set([x * 14 + nz * 0.05, z * 14 + y * 9], i * 2);
    // Umgebungsverdeckung aus dem Abstandsfeld
    let ao = 0; for (const s of [0.004, 0.009, 0.016]) ao += clamp(sdf(x + nx * s, y + ny * s, z + nz * s) / s, 0, 1); ao = 0.42 + 0.58 * (ao / 3);
    let red = 0; if (ny > -0.2) for (const [p, r] of knuckles) red = Math.max(red, 1 - Math.hypot(x - p[0], y - p[1], z - p[2]) / (r * 2.1));
    const spot = noise3(x * 90 + 7, y * 90, z * 90) - 0.5, big = noise3(x * 24, y * 24 + 3, z * 24), dirt = ss(0.6, 0.86, big) * 0.42, palmSide = ss(0.2, -0.7, ny);
    const vein = ny > 0.4 && z > -0.03 && z < 0.09 ? ss(0.05, 0.0, Math.abs(noise3(x * 52 + 11, 2, z * 17) - 0.5)) * 0.07 : 0;
    const k = ao * (1 + spot * 0.12) * (1 - dirt);
    col.set([(0.74 + palmSide * 0.05 - vein) * k, (0.5 - red * 0.09 + palmSide * 0.03 - vein * 0.4) * k, (0.375 - red * 0.06 + palmSide * 0.03) * k], i * 3);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  // Fingernägel
  const nails = [];
  const nail = (tip, prev, dorsal, r) => {
    const d = new THREE.Vector3(tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]).normalize(), up = new THREE.Vector3(...dorsal).addScaledVector(d, -new THREE.Vector3(...dorsal).dot(d)).normalize(), sx = new THREE.Vector3().crossVectors(up, d);
    const s = new THREE.SphereGeometry(1, 12, 8); s.scale(r * 0.64, r * 0.16, r * 0.8);
    s.applyMatrix4(new THREE.Matrix4().makeBasis(sx, up, d).setPosition(tip[0] + up.x * r * 0.8 - d.x * r * 0.32, tip[1] + up.y * r * 0.8 - d.y * r * 0.32, tip[2] + up.z * r * 0.8 - d.z * r * 0.32));
    const c = new Float32Array(s.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) c.set([0.66, 0.43, 0.35], i); s.setAttribute('color', new THREE.BufferAttribute(c, 3)); nails.push(s);
  };
  fingers.forEach(({ f, pts, dors }) => nail(pts[3], pts[2], dors[2], f.r[2]));
  const tb = pose === 'gun' || pose === 'fist' ? [-0.6, -0.5, 0.2] : [-0.7, 0.55, 0.1]; nail(T[3], T[2], tb, 0.0096);
  g = mergeGeometries([g, ...nails], false);
  g.userData.arm = [arm.x, arm.y, arm.z]; g.userData.wrist = [W[0], W[1], W[2]];
  cache.set(key, g); return g;
}

// Ärmel: weicher Schlauch mit Stauchfalten am Bündchen und dickem Saum; beginnt am Handgelenk und führt aus dem Bild
function sleeveGeometry() {
  if (cache.has('sleeve')) return cache.get('sleeve');
  const L = 0.42, g = new THREE.CylinderGeometry(1, 1, 1, 30, 44, true), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = 0.5 - p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), ca = Math.cos(a), sa = Math.sin(a);
    let r = 0.0325 + 0.0165 * ss(0, 0.8, t);
    const fold = Math.sin(t * 62 + Math.sin(a * 2 + t * 5) * 1.5) * Math.exp(-t * 4.2) * 0.0036 + (noise3(ca * 2 + 5, t * 7, sa * 2) - 0.5) * 0.013 * ss(0.02, 0.2, t);
    r += fold; if (t < 0.035) r += 0.0028 * Math.sin(ss(0, 0.035, t) * Math.PI) + 0.0012;
    p.setXYZ(i, sa * r * 1.12, ca * r, t * L);
    const sh = clamp(0.8 + fold * 62, 0.42, 1.12) * (t < 0.036 ? 0.86 : 1) * (t < 0.045 && t > 0.034 ? 0.55 : 1) * (1 - 0.3 * ss(0.62, 0.8, noise3(ca * 3, t * 5 + 9, sa * 3)));
    col.set([sh, sh, sh], i * 3);
  }
  // Innenseite des Bündchens (dunkel), damit man nicht durch den Ärmel hindurchsieht
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  cache.set('sleeve', g); return g;
}

export function skinMaterial() {
  const t = getTex('skin', { color: '#ffffff', wounds: 0 }, 256);
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, normalMap: t.normalMap || null, normalScale: new THREE.Vector2(0.35, 0.35) });
}
export function sleeveMaterial(color) {
  const t = getTex('cloth', { color: '#e9e9e9', dirt: 7, blood: 1 }, 256);
  t.map.repeat && t.map.wrapS === THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ color, map: t.map, normalMap: t.normalMap, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
}

// Hand + Unterarm + Ärmel als Gruppe (mats: { skin, sleeve })
export function buildArm(pose, mirror, mats, step) {
  const g = new THREE.Group(), hand = handGeometry(pose, mirror, step), m = new THREE.Mesh(hand, mats.skin); g.add(m);
  const s = new THREE.Mesh(sleeveGeometry(), mats.sleeve), d = new THREE.Vector3(...hand.userData.arm);
  s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); s.position.set(...hand.userData.wrist).addScaledVector(d, 0.045); g.add(s);
  return g;
}

// ---------- Glock 17 ----------
// Seitenprofile (z nach vorn negativ, y nach oben) werden mit kleiner Fase auf Breite gebracht. Lauf zeigt nach −Z.
export function buildGlock() {
  const g = new THREE.Group();
  const poly = new THREE.MeshStandardMaterial({ color: 0x34363a, roughness: 0.62, metalness: 0.08 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x70757c, roughness: 0.34, metalness: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f4f0, roughness: 0.6, emissive: 0x9fb09a, emissiveIntensity: 0.25 });
  const slide = new THREE.Group(), mag = new THREE.Group(); g.add(slide, mag); let into = slide;
  const ext = (pts, w, mat, bevel = 0.0016) => {
    const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y))); s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
    e.translate(0, 0, -(w - bevel * 2) / 2); e.rotateY(Math.PI / 2); const m = new THREE.Mesh(e, mat); into.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, rx = 0, r = 0.0012) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat); m.position.set(x, y, z); m.rotation.x = rx; into.add(m); return m; };
  // Schlitten mit abgeschrägter Nase
  ext([[-0.158, 0.046], [-0.158, 0.066], [-0.15, 0.0745], [0.031, 0.0745], [0.0335, 0.07], [0.0335, 0.046]], 0.0255, steel);
  for (let i = 0; i < 7; i++) box(0.0264, 0.0215, 0.0016, dark, 0, 0.0605, 0.026 - i * 0.0043, 0, 0.0004);          // Greifrillen
  box(0.0135, 0.004, 0.033, dark, 0.0068, 0.0735, -0.052, 0, 0.0008);                                               // Auswurffenster
  box(0.003, 0.004, 0.012, steel, 0.0128, 0.066, -0.03, 0, 0.0006);                                                 // Auszieher
  // Visierung: U-Kimme mit weißem Rahmen, Korn mit weißem Punkt
  box(0.0068, 0.0072, 0.0072, steel, -0.0078, 0.0778, 0.0245, 0, 0.0006); box(0.0068, 0.0072, 0.0072, steel, 0.0078, 0.0778, 0.0245, 0, 0.0006); box(0.022, 0.003, 0.0072, steel, 0, 0.0756, 0.0245, 0, 0.0006);
  for (const x of [-0.0068, 0.0068]) box(0.0018, 0.0046, 0.0006, white, x, 0.0782, 0.0284, 0, 0.0002);
  box(0.0042, 0.007, 0.0065, steel, 0, 0.0778, -0.1465, 0, 0.0006);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 14), white); dot.position.set(0, 0.0785, -0.1431); slide.add(dot);
  // Griffstück: Rahmen, Schiene, Abzugsbügel, Griff, Magazinboden
  into = g;
  ext([[-0.148, 0.03], [-0.148, 0.0445], [0.03, 0.0445], [0.037, 0.039], [0.03, 0.03]], 0.0262, poly);
  for (let i = 0; i < 2; i++) box(0.0275, 0.003, 0.004, dark, 0, 0.0305, -0.128 + i * 0.013, 0, 0.0005);
  ext([[-0.02, 0.033], [0.03, 0.033], [0.0365, 0.024], [0.0385, 0.012], [0.042, -0.012], [0.051, -0.064], [0.0085, -0.064], [0.0015, -0.04], [-0.0035, -0.018], [-0.0068, 0.004], [-0.0095, 0.016], [-0.014, 0.024]], 0.0292, poly, 0.0052);
  for (let k = 0; k < 9; k++) for (const x of [-0.0147, 0.0147]) box(0.0008, 0.0024, 0.021, dark, x, 0.002 - k * 0.0066, 0.0165 + k * 0.0021, 0.02, 0.0003);   // Griffstruktur
  into = mag; box(0.0216, 0.088, 0.034, steel, 0, -0.024, 0.0235, -0.2, 0.002); box(0.0304, 0.0085, 0.052, dark, 0, -0.0695, 0.0305, 0.02, 0.002); into = g;
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0034, 8, 22, Math.PI * 1.12), poly); bow.rotation.set(0, Math.PI / 2, 0); bow.rotation.order = 'YXZ'; bow.rotation.z = Math.PI * 0.94; bow.position.set(0, 0.0275, -0.0345); g.add(bow);
  box(0.0052, 0.019, 0.0042, steel, 0, 0.0185, -0.0325, 0.28, 0.0012);
  box(0.0036, 0.006, 0.019, steel, -0.0142, 0.0405, -0.008, 0, 0.0008); box(0.003, 0.0055, 0.0075, steel, -0.0144, 0.0405, -0.036, 0, 0.0008);   // Schlittenfang, Zerlegehebel
  const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.006, 18), steel); brl.rotation.x = Math.PI / 2; brl.position.set(0, 0.0605, -0.1598); g.add(brl);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0046, 16), new THREE.MeshBasicMaterial({ color: 0x020202 })); hole.rotation.y = Math.PI; hole.position.set(0, 0.0605, -0.1631); g.add(hole);
  // Mündungsfeuer: gekreuzte, additive Sterne
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffc070, map: flashTex(), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const fl = new THREE.Group();
  for (const [w, h, ry] of [[0.19, 0.19, 0], [0.11, 0.24, Math.PI / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flashMat); if (ry) { p.rotation.set(Math.PI / 2, 0, Math.PI / 2); p.position.z = -0.07; } fl.add(p); }
  fl.position.set(0, 0.0605, -0.172); fl.visible = false; g.add(fl);
  g.userData.flash = fl; g.userData.slide = slide; g.userData.mag = mag;
  return g;
}
let FT = null;
function flashTex() {
  if (FT) return FT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64);
  const gr = x.createRadialGradient(0, 0, 2, 0, 0, 40); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.3, 'rgba(255,220,150,.75)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = gr; x.fillRect(-64, -64, 128, 128);
  for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * 0.7 + (i % 2) * 0.25); const l = 34 + (i * 37) % 27; const lg = x.createLinearGradient(0, 0, l, 0); lg.addColorStop(0, 'rgba(255,240,200,.95)'); lg.addColorStop(1, 'rgba(255,130,30,0)'); x.fillStyle = lg; x.beginPath(); x.moveTo(0, -5); x.lineTo(l, 0); x.lineTo(0, 5); x.fill(); x.restore(); }
  FT = new THREE.CanvasTexture(c); FT.colorSpace = THREE.SRGBColorSpace; return FT;
}
