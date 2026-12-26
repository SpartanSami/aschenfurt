// Bauten rund um den Kontrollpunkt Nord: Sperrmauer mit Stacheldraht und die alte Stahlbrücke über den Fluss.
// Die Brücke setzt hinter dem begehbaren Stück fort – reine Kulisse, aber echte Geometrie mit richtiger Perspektive.
import * as THREE from 'three';
import { PROPS } from './props.js';
import { colorMat, emissiveMat, signMat } from '../render/materials.js';

const PI = Math.PI;

// Mauerkörper mit Krone (die Wände des Rasters sind nur von innen sichtbar)
PROPS.barrier_wall = (c, o) => {
  const w = o.w || 4, h = o.h || 3.4, d = o.d || 1; c.box(w, h, d - 0.02, 'concrete_wall', 0, h / 2, 0); c.box(w, 0.12, d + 0.14, 'concrete', 0, h + 0.05, 0);
};

// Stacheldrahtrolle auf der Mauerkrone, Länge w entlang x; y = Höhe der Krone
PROPS.razorwire = (c, o) => {
  const w = o.w || 4, R = o.r || 0.3, m = colorMat(0x8d9498, 0.35, 0.85), turns = Math.round(w / 0.34), N = 11, pts = [];
  for (let i = 0; i <= turns * N; i++) { const a = i / N * 2 * PI, k = 1 + 0.07 * Math.sin(i * 1.7); pts.push(new THREE.Vector3(-w / 2 + i / (turns * N) * w, R + Math.sin(a) * R * k, Math.cos(a) * R * k)); }
  const pos = [], idx = [], nor = [], uv = [], q = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3();
  pts.forEach((p, i) => {   // dreikantiger Draht: viele Windungen, wenige Dreiecke
    q.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); s.set(1, 0, 0).cross(q).normalize(); u.crossVectors(q, s);
    for (let k = 0; k < 3; k++) { const a = k * 2.0944, x = Math.cos(a), y = Math.sin(a), nx = s.x * x + u.x * y, ny = s.y * x + u.y * y, nz = s.z * x + u.z * y; pos.push(p.x + nx * 0.008, p.y + ny * 0.008, p.z + nz * 0.008); nor.push(nx, ny, nz); uv.push(k / 3, i * 0.2); }
    if (i) for (let k = 0; k < 3; k++) { const a = (i - 1) * 3 + k, b = (i - 1) * 3 + (k + 1) % 3; idx.push(a, a + 3, b, b, a + 3, b + 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); c.geo(g, m);
  // Klingen sitzen in kurzen Abständen auf dem Draht
  for (let i = 3; i < pts.length; i += 4) c.box(0.045, 0.002, 0.014, m, pts[i].x, pts[i].y, pts[i].z, { ry: i, rx: i * 0.7 });
  for (let x = -w / 2 + 0.4; x < w / 2; x += 2.4) { c.box(0.04, 0.72, 0.04, 'metal_dark', x, 0.34, -0.05, { rz: 0.03 }); c.box(0.03, 0.03, 0.6, 'metal_dark', x, 0.62, 0); }
};

// Fachwerkbrücke mit drei Bögen, len Meter in Richtung -z; Fahrbahn auf Höhe 0
PROPS.bridge_span = (c, o) => {
  const L = o.len || 88, W = o.w || 14, n = 3, S = L / n, st = colorMat(0x23282b, 0.75, 0.55), deck = colorMat(0x1c1e21, 0.55), beam = (a, b, r) => {
    const d = new THREE.Vector3().subVectors(b, a), l = d.length(), g = new THREE.BoxGeometry(r, l, r); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); c.geo(g, st, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }, P = (x, y, z) => new THREE.Vector3(x, y, z);
  c.box(W, 0.5, L, deck, 0, -0.27, -L / 2); for (const s of [-1, 1]) { c.box(1.5, 0.14, L, 'concrete', s * (W / 2 - 0.75), 0.05, -L / 2); c.box(0.3, 0.9, L, st, s * (W / 2 + 0.1), -0.35, -L / 2); }
  for (let i = 0; i < L / 6 - 1; i++) c.box(0.14, 0.01, 2.6, colorMat(0x6f726f, 0.8), 0, -0.012, -3 - i * 6);   // Mittelstreifen
  const K = 8, top = (t) => 2.2 + 10.5 * Math.sin(PI * t);
  // Brückentürme: Wahrzeichen am Ufer, schon vom Marktplatz aus über der Sperrmauer zu sehen
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 1.5); c.box(2.6, 22, 2.6, 'brick', x, 5, -1.6); for (const y of [3.4, 9.6, 14.6]) c.box(2.95, 0.4, 2.95, 'concrete', x, y, -1.6); for (const y of [6.4, 12]) for (const f of [-1, 1]) { c.box(0.5, 1.7, 0.06, 'glass_dark', x, y, -1.6 + f * 1.3); c.box(0.72, 0.14, 0.12, 'concrete', x, y + 0.95, -1.6 + f * 1.32); }
    c.geo(new THREE.ConeGeometry(2.15, 3.4, 4), 'roofing', x, 17.7, -1.6, { ry: PI / 4 }); c.cyl(0.03, 0.05, 1.6, st, x, 20, -1.6, { seg: 6 }); c.sphere(0.17, emissiveMat(0xff2a12, 4), x, 20.8, -1.6, { seg: 8, segH: 6 });
  }
  for (const y of [9.4, 11.2]) beam(P(-W / 2 - 0.3, y, -1.6), P(W / 2 + 0.3, y, -1.6), 0.26); for (let i = 0; i < 10; i++) { const a = -W / 2 + i * W / 10, b = a + W / 10; beam(P(a, i % 2 ? 9.4 : 11.2, -1.6), P(b, i % 2 ? 11.2 : 9.4, -1.6), 0.14); }
  c.box(7.6, 1.15, 0.1, signMat('ALTE BRÜCKE  1908', { bg: '#1d2326', fg: '#e8c890', w: 1024, h: 150, fontPx: 92, glow: true, intensity: 0.55 }), 0, 10.3, -1.4);
  for (let k = 0; k < n; k++) {
    const z0 = -k * S;
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + 0.1);
      for (let i = 0; i < K; i++) {
        const a = i / K, b = (i + 1) / K, za = z0 - a * S, zb = z0 - b * S; beam(P(x, top(a), za), P(x, top(b), zb), 0.34);
        if (i) beam(P(x, 0, za), P(x, top(a), za), 0.18); beam(i < K / 2 ? P(x, 0, zb) : P(x, 0, za), i < K / 2 ? P(x, top(a), za) : P(x, top(b), zb), 0.13);
      }
      beam(P(x, 1.05, z0), P(x, 1.05, z0 - S), 0.07); beam(P(x, 0.6, z0), P(x, 0.6, z0 - S), 0.05);   // Geländer
      c.box(0.75, 4.2, 0.9, 'brick', x, 1.6, z0); c.box(0.95, 0.24, 1.1, 'concrete', x, 3.8, z0);      // Pfeilerköpfe
      c.sphere(0.13, emissiveMat(0xff2a12, 3.2), x, top(0.5) + 0.35, z0 - S / 2, { seg: 8, segH: 6 });   // Schifffahrts- und Warnlichter
      // Laternen: die meisten sind tot
      for (const t of [0.25, 0.75]) { const z = z0 - t * S, on = ((k * 3 + (s > 0 ? 1 : 0) + t * 4) | 0) % 3 === 0; beam(P(x * 0.93, 0, z), P(x * 0.93, 4.4, z), 0.09); beam(P(x * 0.93, 4.4, z), P(x * 0.8, 4.55, z), 0.07); c.box(0.5, 0.09, 0.2, on ? emissiveMat(0xffc078, 4.5) : st, x * 0.78, 4.5, z); }
    }
    for (const i of [2, 3, 4, 5, 6]) beam(P(-W / 2, top(i / K), z0 - i / K * S), P(W / 2, top(i / K), z0 - i / K * S), 0.17);   // Querriegel über der Fahrbahn
    if (k) { c.box(W + 2.4, 9, 3.2, 'brick', 0, -5, z0); c.cyl(1.6, 1.8, 9, 'brick', W / 2 + 1.2, -5, z0, { seg: 12 }); c.cyl(1.6, 1.8, 9, 'brick', -W / 2 - 1.2, -5, z0, { seg: 12 }); }
  }
  // Liegen gebliebene Wagen auf der Brücke
  for (const [x, z, ry, hex] of [[-2.6, -14, 0.1, 0x2b3138], [2.4, -21, -0.3, 0x47201c], [-1.0, -33, 1.2, 0x3a3d3a], [3.0, -41, 0.05, 0x22262c], [-3.2, -52, 0.2, 0x50504a]]) {
    const m = colorMat(hex, 0.35, 0.5), at = (g, mt, lx, y, lz) => { g.rotateY(ry); c.geo(g, mt, x + lx * Math.cos(ry) + lz * Math.sin(ry), y, z - lx * Math.sin(ry) + lz * Math.cos(ry)); };
    at(new THREE.BoxGeometry(1.75, 0.55, 4.2), m, 0, 0.6, 0); at(new THREE.BoxGeometry(1.5, 0.5, 2.1), 'glass_dark', 0, 1.1, -0.15); at(new THREE.BoxGeometry(1.42, 0.06, 1.6), m, 0, 1.37, -0.15);
    for (const s of [-1, 1]) for (const f of [-1.3, 1.3]) { const w = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12); w.rotateZ(PI / 2); at(w, 'rubber', s * 0.8, 0.32, f); }
  }
};
