// Formen für Requisiten: Quader mit gebrochenen Kanten, Rohre, weiche Polster, Stoffbahnen, Brocken, Drehkörper.
import * as THREE from 'three';
import { noise3 } from '../ai/anatomy.js';

// ---------- Quader mit gebrochenen Kanten ----------
// 24 Ecken wie ein normaler Würfel; Kanten und Ecken sind schmale Zusatzflächen, über die das Licht weich verläuft.
const SG = [-1, 1], FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
const BOX = (() => {
  const v = [], at = {}, idx = [];   // v: [Achse, Vorzeichen, sx, sy, sz, u, v]
  FACES.forEach(([ax, s]) => {
    for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) {
      const c = [0, 0, 0]; c[ax] = s;
      if (ax === 0) { c[2] = (ix ? 1 : -1) * -s; c[1] = iy ? -1 : 1; } else if (ax === 1) { c[0] = ix ? 1 : -1; c[2] = (iy ? 1 : -1) * s; } else { c[0] = (ix ? 1 : -1) * s; c[1] = iy ? -1 : 1; }
      at[ax + c.join()] = v.length; v.push([ax, s, ...c, ix, 1 - iy]);
    }
  });
  const tri = (a, b, c) => {
    const P = [a, b, c].map((i) => { const q = v[i], p = [q[2], q[3], q[4]].map((x, k) => (k === q[0] ? x : x * 0.9)); return p; });
    const u = P[1].map((x, k) => x - P[0][k]), w = P[2].map((x, k) => x - P[0][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const d = n[0] * (P[0][0] + P[1][0] + P[2][0]) + n[1] * (P[0][1] + P[1][1] + P[2][1]) + n[2] * (P[0][2] + P[1][2] + P[2][2]);
    idx.push(...(d > 0 ? [a, b, c] : [a, c, b]));
  };
  for (let f = 0; f < 6; f++) { const b = f * 4; tri(b, b + 2, b + 1); tri(b + 2, b + 3, b + 1); }
  const plain = idx.slice();
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) for (const sa of SG) for (const sb of SG) {
    const p = [0, 0, 0]; p[a] = sa; p[b] = sb; const q = (ax, sc) => { p[c] = sc; return at[ax + p.join()]; };
    const i = q(a, -1), j = q(a, 1), k = q(b, 1), l = q(b, -1); tri(i, j, k); tri(i, k, l);
  }
  for (const x of SG) for (const y of SG) for (const z of SG) { const k = [x, y, z].join(); tri(at[0 + k], at[1 + k], at[2 + k]); }
  return { v, idx, plain };
})();
export function bevelBox(w, h, d, uvs = 1, b = null) {
  const m = Math.min(w, h, d), S = [w / 2, h / 2, d / 2]; b = Math.min(b ?? 0.012, m * 0.22); const flat = m < 0.012; if (flat) b = 0;
  const P = new Float32Array(72), N = new Float32Array(72), U = new Float32Array(48), span = [[d, h], [w, d], [w, h]];
  BOX.v.forEach((q, i) => {
    for (let k = 0; k < 3; k++) P[i * 3 + k] = q[2 + k] * (S[k] - (k === q[0] ? 0 : b));
    N[i * 3 + q[0]] = q[1]; const s = span[q[0]];
    U[i * 2] = (q[5] ? s[0] - b : b) / uvs; U[i * 2 + 1] = (q[6] ? s[1] - b : b) / uvs;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(flat ? BOX.plain : BOX.idx);
  return g;
}

// ---------- Rohr entlang eines Linienzugs (Ecken gerundet) ----------
export function tubeGeo(pts, r, { seg = 7, bend = 0, closed = false } = {}) {
  let P = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (bend > 0) {
    const O = [], n = P.length;
    P.forEach((p, i) => {
      if (!closed && (i === 0 || i === n - 1)) { O.push(p); return; }
      const a = P[(i - 1 + n) % n].clone().sub(p), b = P[(i + 1) % n].clone().sub(p), la = Math.min(bend, a.length() * 0.48), lb = Math.min(bend, b.length() * 0.48);
      const A = p.clone().addScaledVector(a.normalize(), la), B = p.clone().addScaledVector(b.normalize(), lb), k = a.dot(b) < -0.98 ? 1 : 4;
      for (let t = 0; t <= k; t++) { const f = t / k; O.push(A.clone().multiplyScalar((1 - f) ** 2).addScaledVector(p, 2 * f * (1 - f)).addScaledVector(B, f * f)); }
    });
    P = O;
  }
  if (closed) P.push(P[0].clone());
  const n = P.length, pos = [], nrm = [], uv = [], idx = []; let N = null, len = 0; const T = [];
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; T.push((closed && (i === 0 || i === n - 1) ? P[1].clone().sub(P[n - 2]) : b.clone().sub(a)).normalize()); }
  for (let i = 0; i < n; i++) {
    const t = T[i];
    if (!N) { N = Math.abs(t.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); }
    N = N.clone().addScaledVector(t, -N.dot(t)).normalize(); const B = t.clone().cross(N); if (i) len += P[i].distanceTo(P[i - 1]);
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, x = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      pos.push(P[i].x + x.x * r, P[i].y + x.y * r, P[i].z + x.z * r); nrm.push(x.x, x.y, x.z); uv.push(k / seg * r * 6.28, len);
    }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  if (!closed) for (const [e, s] of [[0, -1], [n - 1, 1]]) {   // Endkappen
    const c = pos.length / 3; pos.push(P[e].x, P[e].y, P[e].z); nrm.push(T[e].x * s, T[e].y * s, T[e].z * s); uv.push(0, 0);
    for (let k = 0; k <= seg; k++) { const q = (e * (seg + 1) + k) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); nrm.push(T[e].x * s, T[e].y * s, T[e].z * s); uv.push(0, 0); if (k) idx.push(...(s > 0 ? [c, c + k, c + k + 1] : [c, c + k + 1, c + k])); }
  }
  return make(pos, nrm, uv, idx);
}
export function make(pos, nrm, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (!nrm) g.computeVertexNormals(); return g;
}

// Normalen gleicher Punkte mitteln (keine Nähte zwischen Würfelseiten)
export function smooth(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`; let e = m.get(k); if (!e) m.set(k, e = [0, 0, 0, []]); e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i); e[3].push(i); }
  for (const [x, y, z, l] of m.values()) { const q = Math.hypot(x, y, z) || 1; for (const i of l) n.setXYZ(i, x / q, y / q, z / q); }
  return g;
}
// Weiches Polster: gerundeter Quader mit Falten, unten flach aufliegend
export function softBox(w, h, d, { r = null, n = 0.008, f = 6, seed = 1, sx = null, sy = 3, sz = null, puff = 0 } = {}) {
  sx = sx || Math.max(3, Math.min(10, Math.round(w / 0.1))); sz = sz || Math.max(3, Math.min(16, Math.round(d / 0.12)));
  const g = new THREE.BoxGeometry(w, h, d, sx, sy, sz), p = g.attributes.position, uv = g.attributes.uv; r = Math.min(r ?? h * 0.42, Math.min(w, h, d) * 0.499);
  const I = [w / 2 - r, h / 2 - r, d / 2 - r], C = (v, m) => Math.max(-m, Math.min(m, v)); let o = 0;
  for (const [a, b, q] of [[d, h, (sz + 1) * (sy + 1)], [d, h, (sz + 1) * (sy + 1)], [w, d, (sx + 1) * (sz + 1)], [w, d, (sx + 1) * (sz + 1)], [w, h, (sx + 1) * (sy + 1)], [w, h, (sx + 1) * (sy + 1)]]) { for (let i = 0; i < q; i++) uv.setXY(o + i, uv.getX(o + i) * a, uv.getY(o + i) * b); o += q; }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), qx = C(x, I[0]), qy = C(y, I[1]), qz = C(z, I[2]); let a = x - qx, b = y - qy, c = z - qz; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    const k = noise3(x * f + seed * 7.1, y * f, z * f + seed * 3.3) * n + (b > 0.3 ? puff * Math.cos(x / w * Math.PI) * Math.cos(z / d * Math.PI) : 0);
    p.setXYZ(i, qx + a * (r + k), Math.max(-h / 2, qy + b * (r + k)), qz + c * (r + k));
  }
  return smooth(g);
}
// Fläche aus einer Funktion (u, v) -> [x, y, z]; zweiseitig als zwei Lagen
export function sheetGeo(nu, nv, fn, { su = 1, sv = 1, two = true } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu * su, j / nv * sv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = make(pos, null, uv, idx); if (!two) return g;
  const n = pos.length / 3, N = Array.from(g.attributes.normal.array);
  return make([...pos, ...pos], [...N, ...N.map((v) => -v)], [...uv, ...uv], [...idx, ...idx.flatMap((_, k) => (k % 3 ? [] : [idx[k] + n, idx[k + 2] + n, idx[k + 1] + n]))]);
}
// Gerader Stoffvorhang: Oberkante bei y = 0, hängt nach unten
export const curtainGeo = (w, h, seed = 0, folds = null) => {
  const k = (folds || w * 7) * Math.PI;
  return sheetGeo(Math.min(60, Math.ceil(w * 26)), 6, (u, v) => [(u - 0.5) * w + Math.sin(v * 3 + u * 9 + seed) * 0.012 * v, -v * h, (Math.sin(u * k + seed + Math.sin(u * 5 + seed) * 1.2) * 0.045 + noise3(u * 4 + seed, v * 2, seed) * 0.05) * (0.55 + 0.6 * v)], { su: w, sv: h });
};
// Leichentuch: Höhenfeld aus Kopf, Rumpf, Armen, Beinen und Füßen, darüber gespannter Stoff, Seiten hängen herab
export function shroudGeo(w = 0.62, len = 1.86, drop = 0.16, seed = 1) {
  const nx = 16, nz = 36, W = w / 2, H = new Float32Array((nx + 1) * (nz + 1)), at = (i, j) => j * (nx + 1) + i;
  const B = [[0, -0.76, 0.095, 0.13, 0.2], [0, -0.36, 0.2, 0.34, 0.2], [0, -0.02, 0.17, 0.2, 0.18], [-0.21, -0.2, 0.05, 0.36, 0.11], [0.21, -0.2, 0.05, 0.36, 0.11], [-0.085, 0.36, 0.08, 0.5, 0.15], [0.085, 0.36, 0.08, 0.5, 0.15], [-0.08, 0.8, 0.06, 0.07, 0.21], [0.09, 0.8, 0.06, 0.07, 0.21]];
  const X = (i) => (i / nx - 0.5) * 2 * (W + drop), Z = (j) => (j / nz - 0.5) * len;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) for (const [bx, bz, rx, rz, h] of B) { const q = 1 - ((X(i) - bx) / rx) ** 2 - ((Z(j) - bz) / rz) ** 2; if (q > 0) H[at(i, j)] = Math.max(H[at(i, j)], h * Math.sqrt(q)); }
  for (let t = 0; t < 14; t++) for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) H[at(i, j)] = Math.max(H[at(i, j)], (H[at(i - 1, j)] + H[at(i + 1, j)] + H[at(i, j - 1)] + H[at(i, j + 1)]) / 4 * 0.985);
  return sheetGeo(nx, nz, (u, v) => {
    const i = Math.round(u * nx), j = Math.round(v * nz), x = X(i), z = Z(j), o = Math.max(0, Math.abs(x) - W), f = noise3(x * 9 + seed, z * 7, seed) * 0.014;
    return [Math.sign(x) * (Math.min(Math.abs(x), W) + (o > 0 ? 0.012 + 0.018 * Math.sin(z * 19 + seed) * o / drop : 0)), 0.012 + H[at(i, j)] + f - o * (0.9 + 0.12 * Math.sin(z * 7 + seed)), z];
  }, { su: 2 * (W + drop), sv: len, two: false });
}
// Brocken (Beton, Putz): unregelmäßiges Vieleck mit harten Kanten
export function rockGeo(s, seed = 1, flatY = 0.7) {
  const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise3(x / s * 1.7 + seed * 5.3, y / s * 1.7 + seed, z / s * 1.7) * 0.75; p.setXYZ(i, x * k * (1 + 0.3 * Math.sin(seed)), y * k * flatY, z * k); }
  g.computeVertexNormals(); const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); uv.setXY(i, a > b && a > c ? p.getZ(i) : p.getX(i), b > a && b > c ? p.getZ(i) : p.getY(i)); }
  g.setIndex([...Array(p.count).keys()]); return g;
}
// Drehkörper aus [Radius, Höhe]-Punkten
export function latheGeo(pts, seg = 12) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg), uv = g.attributes.uv; const R = Math.max(...pts.map((p) => p[0])), H = pts[pts.length - 1][1] - pts[0][1];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * R * 6.28, uv.getY(i) * H); return g;
}
