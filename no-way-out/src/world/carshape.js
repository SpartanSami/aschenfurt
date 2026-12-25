// Autokarosserie aus Querschnitten: glatte Bleche, Scheiben, Radkästen, Räder, Leuchten, Innenraum. Front zeigt nach +z.
import * as THREE from 'three';
import { make, smooth } from './shapes.js';
import { colorMat, emissiveMat, signMat, paintMat } from '../render/materials.js';

// Typ: Länge, Breite, Bodenhöhe, Stationen [Lage 0 (Heck) … 1 (Front), Schulterhöhe, Dachhöhe (0 = keins), halbe Breite unten, halbe Breite am Dach]
const T = {
  sedan: { L: 4.45, W: 1.8, S: [[0, 0.62, 0, 0.7], [0.012, 0.86, 0, 0.8], [0.05, 0.94, 0, 0.86], [0.17, 0.96, 0, 0.89], [0.3, 0.95, 1.4, 0.9, 0.6], [0.36, 0.94, 1.445, 0.9, 0.64], [0.47, 0.93, 1.46, 0.9, 0.65], [0.5, 0.93, 1.46, 0.9, 0.65], [0.58, 0.92, 1.42, 0.9, 0.63], [0.735, 0.9, 0, 0.89], [0.86, 0.85, 0, 0.87], [0.95, 0.77, 0, 0.83], [0.985, 0.7, 0, 0.77], [1, 0.52, 0, 0.68]], ax: [0.2, 0.81] },
  wagon: { L: 4.6, W: 1.8, S: [[0, 0.62, 0, 0.74], [0.012, 0.88, 0, 0.82], [0.03, 0.96, 0, 0.86], [0.1, 0.97, 1.4, 0.89, 0.6], [0.16, 0.96, 1.46, 0.9, 0.64], [0.31, 0.95, 1.48, 0.9, 0.65], [0.335, 0.95, 1.48, 0.9, 0.65], [0.475, 0.94, 1.47, 0.9, 0.65], [0.505, 0.94, 1.47, 0.9, 0.65], [0.585, 0.93, 1.42, 0.9, 0.62], [0.74, 0.9, 0, 0.89], [0.86, 0.85, 0, 0.87], [0.95, 0.77, 0, 0.83], [0.985, 0.7, 0, 0.77], [1, 0.52, 0, 0.68]], ax: [0.19, 0.81] },
  hatch: { L: 4.05, W: 1.76, S: [[0, 0.62, 0, 0.74], [0.012, 0.9, 0, 0.82], [0.035, 0.98, 0, 0.85], [0.13, 0.98, 1.42, 0.88, 0.6], [0.2, 0.97, 1.475, 0.88, 0.63], [0.36, 0.95, 1.49, 0.88, 0.65], [0.39, 0.95, 1.49, 0.88, 0.65], [0.55, 0.93, 1.45, 0.88, 0.62], [0.72, 0.91, 0, 0.87], [0.85, 0.86, 0, 0.86], [0.95, 0.77, 0, 0.82], [0.985, 0.7, 0, 0.76], [1, 0.52, 0, 0.67]], ax: [0.17, 0.81] },
  suv: { L: 4.6, W: 1.88, S: [[0, 0.72, 0, 0.8], [0.012, 1.02, 0, 0.88], [0.03, 1.1, 0, 0.91], [0.1, 1.1, 1.66, 0.94, 0.68], [0.17, 1.09, 1.72, 0.94, 0.7], [0.36, 1.07, 1.74, 0.94, 0.72], [0.39, 1.07, 1.74, 0.94, 0.72], [0.55, 1.05, 1.69, 0.94, 0.69], [0.7, 1.03, 0, 0.93], [0.86, 0.98, 0, 0.92], [0.95, 0.88, 0, 0.88], [0.985, 0.78, 0, 0.82], [1, 0.58, 0, 0.74]], ax: [0.18, 0.8] },
  van: { L: 5.0, W: 1.95, S: [[0, 0.8, 0, 0.88], [0.008, 1.2, 0, 0.94], [0.015, 1.22, 2.0, 0.96, 0.8], [0.03, 1.22, 2.08, 0.97, 0.84], [0.4, 1.22, 2.12, 0.98, 0.86], [0.62, 1.2, 2.12, 0.98, 0.86], [0.65, 1.2, 2.11, 0.98, 0.86], [0.76, 1.16, 2.03, 0.97, 0.82], [0.9, 1.1, 0, 0.95], [0.965, 0.94, 0, 0.9], [0.99, 0.8, 0, 0.84], [1, 0.58, 0, 0.76]], ax: [0.17, 0.81] },
};
const cache = new Map();
function shell(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const t = T[kind], S = t.S, rows = S.map(([k, ys, yr, w, wr]) => {
    const z = (k - 0.5) * t.L, end = k < 0.02 || k > 0.98, yb = end ? 0.36 : k < 0.06 || k > 0.94 ? 0.27 : 0.21, m = (yb + ys) / 2, P = [[0, yb], [w - 0.12, yb], [w - 0.015, yb + 0.07], [w, yb + 0.2], [w + 0.008, m + 0.06], [w - 0.012, ys - 0.07], [w - 0.07, ys - 0.004]];
    if (yr) P.push([w - 0.1, ys + 0.012], [wr + 0.05, yr - 0.085], [wr - 0.02, yr - 0.018], [wr * 0.55, yr + 0.008], [0, yr + 0.015]);
    else P.push([w - 0.13, ys + 0.008], [w * 0.72, ys + 0.022], [w * 0.5, ys + 0.03], [w * 0.25, ys + 0.034], [0, ys + 0.035]);
    return P.map(([x, y]) => [x, y, z]);
  });
  const paint = [[], [], []], glass = [[], [], []], n = rows[0].length;
  const quad = (o, a, b, c, d) => { const i = o[0].length / 3; for (const p of [a, b, c, d]) { o[0].push(...p); o[1].push(p[2], p[1]); } o[2].push(i, i + 1, i + 2, i, i + 2, i + 3); };
  for (let i = 0; i < rows.length - 1; i++) {
    const A = S[i], B = S[i + 1], cab = A[2] && B[2], screen = !!A[2] !== !!B[2], pillar = cab && B[0] - A[0] < 0.035;
    for (let j = 0; j < n - 1; j++) for (const s of [1, -1]) {
      const p = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]].map((q) => [q[0] * s, q[1], q[2]]), isG = (cab && j === 7 && !pillar && !(kind === 'van' && i > 2 && i < 5 && A[0] < 0.6)) || (screen && j >= 8);
      const o = isG ? glass : paint; if (s > 0) quad(o, p[0], p[1], p[2], p[3]); else quad(o, p[3], p[2], p[1], p[0]);
    }
  }
  for (const [e, s] of [[0, -1], [rows.length - 1, 1]]) for (let j = 0; j < n - 1; j++) for (const q of [1, -1]) {   // Stirnflächen
    const a = rows[e][j], b = rows[e][j + 1], z = a[2], p = [[0, a[1], z], [a[0] * q, a[1], z], [b[0] * q, b[1], z], [0, b[1], z]]; if (s * q > 0) quad(paint, ...p); else quad(paint, p[3], p[2], p[1], p[0]);
  }
  const g = [smooth(make(paint[0], null, paint[1], paint[2])), smooth(make(glass[0], null, glass[1], glass[2]))]; cache.set(kind, g); return g;
}
// Breite der Karosserie an einer Stelle (für Türfugen, Griffe, Räder)
const wAt = (S, k, c = 3) => { for (let i = 0; i < S.length - 1; i++) if (k >= S[i][0] && k <= S[i + 1][0]) { const f = (k - S[i][0]) / (S[i + 1][0] - S[i][0]); return S[i][c] + (S[i + 1][c] - S[i][c]) * f; } return S[0][c]; };

export function drawCar(c, o, r, kind, color) {
  const t = T[kind], S = t.S, L = t.L, [pg, gg] = shell(kind), dark = paintMat('matt'), burnt = !!o.burnt, z = (k) => (k - 0.5) * L;
  const paint = burnt ? colorMat(0x2a1d16, 0.95, 0.1) : colorMat(color, 0.24, 0.45), glass = colorMat(0x0a1013, 0.04, 0.2, { transparent: true, opacity: 0.62 });
  c.geo(pg.clone(), paint); if (!burnt) c.geo(gg.clone(), glass);
  // Innenraum
  const seat = 0x1d1e21, van = kind === 'van', sy = kind === 'suv' ? 0.12 : van ? 0.3 : 0, fz = z(van ? 0.68 : 0.5);
  for (const s of [-1, 1]) { c.soft(0.5, 0.14, 0.5, dark, s * 0.37, 0.48 + sy, fz, { hex: seat, r: 0.05 }); c.soft(0.48, 0.62, 0.13, dark, s * 0.37, 0.82 + sy, fz - 0.27, { hex: seat, r: 0.05, rx: -0.18 }); c.soft(0.26, 0.17, 0.09, dark, s * 0.37, 1.2 + sy, fz - 0.34, { hex: seat, r: 0.04 }); }
  if (!van) { c.soft(1.2, 0.16, 0.5, dark, 0, 0.48 + sy, z(0.31), { hex: seat, r: 0.05 }); c.soft(1.2, 0.55, 0.14, dark, 0, 0.8 + sy, z(0.25), { hex: seat, r: 0.05, rx: -0.25 }); }
  c.box(1.4, 0.22, 0.32, dark, 0, 0.86 + sy, fz + 0.72, { hex: 0x141517 }); c.geo(new THREE.TorusGeometry(0.18, 0.014, 6, 20), dark, -0.37, 0.92 + sy, fz + 0.5, { rx: -0.45, hex: 0x0c0c0d });
  // Räder: Radkasten, Reifen, Felge mit Speichen
  for (const k of t.ax) for (const s of [-1, 1]) {
    const x = s * wAt(S, k), zz = z(k), R = kind === 'suv' || van ? 0.35 : 0.32, flat = burnt || (r() < 0.12);
    c.cyl(R + 0.05, R + 0.05, 0.3, dark, x - s * 0.141, R + 0.02, zz, { rz: Math.PI / 2, seg: 24, hex: 0x050505 });
    c.geo(new THREE.TorusGeometry(R + 0.055, 0.02, 6, 22, Math.PI * 1.12), paint, x - s * 0.002, R + 0.02, zz, { ry: Math.PI / 2, rx: 0, rz: 0, s: [1, 1, 1.6] });
    const y = R - (flat ? 0.035 : 0), X = x - s * 0.052;
    c.lathe([[R * 0.62, -0.1], [R * 0.93, -0.1], [R, -0.07], [R, 0.06], [R * 0.95, 0.085], [R * 0.66, 0.088], [R * 0.62, 0.07]], 'tire', X, y, zz, { rz: -s * Math.PI / 2, seg: 24 });
    if (burnt) { c.cyl(R * 0.62, R * 0.62, 0.13, 'metal_rust', X, y, zz, { rz: Math.PI / 2, seg: 16 }); continue; }
    const al = paintMat('metal'), hx = 0xb4b8bb; c.cyl(R * 0.62, R * 0.62, 0.115, dark, X, y, zz, { rz: Math.PI / 2, seg: 18, hex: 0x101112 }); c.geo(new THREE.TorusGeometry(R * 0.6, 0.012, 6, 22), al, X + s * 0.07, y, zz, { ry: Math.PI / 2, hex: hx });
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + zz; c.box(0.02, R * 0.56, 0.06, al, X + s * 0.066, y + Math.cos(a) * R * 0.33, zz + Math.sin(a) * R * 0.33, { rx: a, hex: hx }); } c.cyl(0.05, 0.05, 0.03, al, X + s * 0.066, y, zz, { rz: Math.PI / 2, seg: 12, hex: hx });
  }
  // Leuchten, Grill, Stoßfänger, Kennzeichen
  const on = o.lightsOn, W = wAt(S, 0.985), hl = on ? emissiveMat(0xfff4d8, 3) : paintMat('gloss'), yF = wAt(S, 0.985, 1) - 0.06, yR = wAt(S, 0.03, 1) - 0.13, e = L / 2, tail = emissiveMat(0xff1a10, burnt ? 0 : o.alarmLights ? 1.5 : 0.22, 0x400000);
  for (const s of [-1, 1]) {
    c.box(0.36, 0.13, 0.12, dark, s * (W - 0.2), yF, e - 0.075, { hex: 0x0b0c0d, ry: s * 0.32, rx: -0.12 }); if (!burnt) c.box(0.31, 0.09, 0.12, hl, s * (W - 0.2), yF, e - 0.063, { hex: 0xc9d2d6, ry: s * 0.32, rx: -0.12 });
    c.box(0.12, van ? 0.42 : 0.15, 0.1, tail, s * (wAt(S, 0.012) - 0.06), yR, -e + 0.05, { ry: s * -0.25 }); if (kind === 'sedan') c.box(0.2, 0.1, 0.05, tail, s * (wAt(S, 0.012) - 0.24), yR + 0.01, -e + 0.03);
    // Türfugen, Griffe, Spiegel, Schwellerleiste
    for (const k of van ? [0.63, 0.85] : [0.37, 0.485, 0.7]) if (k > (kind === 'sedan' ? 0.33 : 0.25)) c.box(0.012, wAt(S, k, 1) - 0.36, 0.008, dark, s * (wAt(S, k) + 0.001), (wAt(S, k, 1) + 0.24) / 2, z(k), { hex: 0x060606 });
    for (const k of van ? [0.66] : [0.4, 0.52]) c.box(0.03, 0.025, 0.15, dark, s * (wAt(S, k) + 0.012), wAt(S, k, 1) - 0.13, z(k) + 0.04, { hex: burnt ? 0x1a1512 : 0x17181a });
    const mk = van ? 0.86 : kind === 'sedan' ? 0.68 : 0.665; if (!burnt || s > 0) c.soft(0.2, 0.13, 0.1, burnt ? dark : paint, s * (wAt(S, mk) + 0.07), wAt(S, mk, 1) + 0.08, z(mk) - 0.05, burnt ? { hex: 0x120e0c, n: 0 } : { n: 0 }); c.box(0.03, 0.08, (t.ax[1] - t.ax[0]) * L - 0.8, dark, s * (wAt(S, 0.5) - 0.005), 0.27, z((t.ax[0] + t.ax[1]) / 2), { hex: 0x0c0c0d });
  }
  c.box(W * 1.05, 0.11, 0.05, dark, 0, yF - 0.02, e - 0.012, { hex: 0x0a0a0b }); for (let i = 0; i < 3; i++) c.box(W * 1.0, 0.012, 0.02, paintMat('metal'), 0, yF - 0.055 + i * 0.035, e + 0.014, { hex: 0x8d9194 }); c.box(W * 1.3, 0.1, 0.05, dark, 0, 0.4, e - 0.02, { hex: 0x0e0e0f });
  c.box(wAt(S, 0.012) * 1.6, 0.13, 0.06, dark, 0, 0.42, -e + 0.02, { hex: 0x0e0e0f });
  const pl = signMat(o.plate || 'VH-' + Math.floor(1000 + ((o.x || 1) * 37 + (o.z || 1) * 91) % 8999), { bg: '#f0f0ea', fg: '#111', w: 256, h: 56, fontPx: 34 }); if (!burnt) { c.box(0.52, 0.112, 0.012, pl, 0, 0.56, -e - 0.012); c.box(0.52, 0.112, 0.012, pl, 0, 0.45, e + 0.012); c.box(0.03, 0.108, 0.004, paintMat('satin'), -0.24, 0.45, e + 0.019, { hex: 0x1a3c9a }); c.box(0.03, 0.108, 0.004, paintMat('satin'), 0.24, 0.56, -e - 0.019, { hex: 0x1a3c9a }); }
  // Scheibenwischer und Antenne
  if (!burnt) { const a = S.findIndex((q, i) => q[2] && !S[i + 1]?.[2]), A = S[a], B = S[a + 1], rx = -Math.atan2(z(B[0]) - z(A[0]), A[2] - B[1]); for (const x of [-0.45, 0.12]) c.box(0.5, 0.012, 0.014, dark, x + 0.1, B[1] + 0.09, z(B[0]) - 0.1, { hex: 0x050505, rx, rz: 0.12 }); c.cyl(0.004, 0.004, 0.32, dark, 0.3, (van ? 2.12 : kind === 'suv' ? 1.74 : 1.47) + 0.14, z(0.3), { hex: 0x050505, rx: -0.5, seg: 5 }); }
  return { L, roof: (van ? 2.13 : kind === 'suv' ? 1.75 : 1.475), side: (k) => wAt(S, k), z };
}
