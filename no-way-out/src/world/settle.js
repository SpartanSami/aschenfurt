// Legt Fundstücke beim Laden auf die Fläche, die wirklich darunter liegt (Tisch, Regalbrett, Boden).
// Die Kapitel geben nur ungefähr an, wo etwas liegen soll. Ändern sich Möbel, rutscht der Gegenstand auf den nächsten
// freien Platz in passender Höhe, den man im Stehen auch sieht. Papier ohne Unterlage in Augenhöhe kommt an die Wand, alles andere notfalls auf den Boden.
import * as THREE from 'three';
import { F } from './grid.js';
const R = 0.8, C = 0.035, N = Math.ceil((R + 0.25) / C) * 2;   // Suchradius, Rasterweite, Rasterbreite (Suchradius + halber Gegenstand)

export function settleItems(level) {
  const items = level.items.filter((i) => i.alive && !i.fix); if (!items.length) return;
  const g = level.grid, v = new THREE.Vector3(), m = new THREE.Matrix4(), box = new THREE.Box3(), own = new Set(items.map((i) => i.mesh)), T = [];
  level.root.updateMatrixWorld(true);
  for (const it of items) {
    box.makeEmpty(); it.mesh.traverse((o) => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let k = 0; k < p.count; k++) box.expandByPoint(v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld)); } });
    const s = it.mesh.position; T.push({ it, lo: box.min.y, h: box.max.y - box.min.y, ox: (box.min.x + box.max.x) / 2 - s.x, oz: (box.min.z + box.max.z) / 2 - s.z, w: (box.max.x - box.min.x) / 2, d: (box.max.z - box.min.z) / 2, x0: s.x - N / 2 * C, z0: s.z - N / 2 * C, H: new Map(), tri: [] });
  }
  // Alle Flächen in der Nähe in ein feines Höhenraster je Gegenstand eintragen
  const near = (t, x0, x1, y0, y1, z0, z1) => x1 > t.x0 && x0 < t.x0 + N * C && z1 > t.z0 && z0 < t.z0 + N * C && y1 > t.lo - 1.6 && y0 < t.lo + 1.7;
  const add = (o, mat, pane) => {   // pane: Glasscheibe – trägt nichts, versperrt aber den Griff
    const geo = o.geometry, p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count; if (!geo.boundingBox) geo.computeBoundingBox();
    box.copy(geo.boundingBox).applyMatrix4(mat); const L = T.filter((t) => near(t, box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z)); if (!L.length) return;
    const W = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) v.fromBufferAttribute(p, k).applyMatrix4(mat).toArray(W, k * 3);
    for (let k = 0; k < n; k += 3) {
      const a = (ix ? ix.getX(k) : k) * 3, b = (ix ? ix.getX(k + 1) : k + 1) * 3, c = (ix ? ix.getX(k + 2) : k + 2) * 3, ax = W[a], ay = W[a + 1], az = W[a + 2], bx = W[b], by = W[b + 1], bz = W[b + 2], cx = W[c], cy = W[c + 1], cz = W[c + 2];
      const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
      for (const t of L) {
        if (!near(t, x0, x1, y0, y1, z0, z1)) continue; t.tri.push(ax, ay, az, bx, by, bz, cx, cy, cz); if (pane || Math.abs(D) < 1e-9) continue;
        for (let j = Math.max(0, Math.ceil((z0 - t.z0) / C - 0.5)); j < N && t.z0 + (j + 0.5) * C <= z1; j++) for (let i = Math.max(0, Math.ceil((x0 - t.x0) / C - 0.5)); i < N && t.x0 + (i + 0.5) * C <= x1; i++) {
          const x = t.x0 + (i + 0.5) * C, z = t.z0 + (j + 0.5) * C, l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
          const q = j * N + i, h = t.H.get(q), y = l1 * ay + l2 * by + (1 - l1 - l2) * cy; if (h) h.push(y); else t.H.set(q, [y]);
        }
      }
    }
  };
  // Freie Sicht im Raster, auch keine Scheibe dazwischen
  const clear = (ax, az, bx, bz) => { if (!g.los(ax, az, bx, bz)) return false; const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 6); for (let i = 0; i <= n; i++) if (g.f[g.idx(Math.floor(ax + (bx - ax) * i / (n || 1)), Math.floor(az + (bz - az) * i / (n || 1)))] & F.GLASS) return false; return true; };
  const walk = (o) => {
    if (own.has(o)) return; const q = o.material;
    const pane = q && q.transparent && q.isMeshStandardMaterial && !q.map && !q.polygonOffset;
    if (o.isMesh && q && (pane || !q.transparent) && !q.isShaderMaterial && !(Array.isArray(q) && q.some((e) => e.transparent))) { if (o.isInstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); add(o, m.clone().premultiply(o.matrixWorld), pane); } else add(o, o.matrixWorld, pane); }
    for (const c of o.children) walk(c);
  };
  walk(level.root);
  const done = [];
  for (const t of T) {
    const p = t.it.mesh.position, top = (x, z, y) => { const h = t.H.get(Math.floor((z - t.z0) / C) * N + Math.floor((x - t.x0) / C)); let b = -1e9; if (h) for (const e of h) if (e <= y && e > b) b = e; return b; };
    // Freier Platz an (x, z)? Mitte und Ecken müssen auf gleicher Höhe aufliegen, darüber darf nichts im Weg sein
    const fit = (x, z, y0, y1) => {
      const X = x + t.ox, Z = z + t.oz, s = top(X, Z, y1); if (s < y0) return null;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const u = top(X + a * t.w * 0.8, Z + b * t.d * 0.8, s + t.h + 0.03); if (Math.abs(u - s) > 0.02) return null; }
      if (top(X, Z, s + t.h + 0.03) > s + 0.02) return null;
      for (const o of done) if (Math.abs(o.y - s) < 0.3 && Math.hypot(o.x - X, o.z - Z) < (Math.max(o.w, o.d) + Math.max(t.w, t.d)) * 0.9) return null;
      return s;
    };
    // Von wie vielen Seiten sieht ein stehender Mensch den Gegenstand? (Strahl zum Auge trifft kein Dreieck)
    const seen = (X, s, Z) => {
      const y = s + Math.max(0.05, t.h * 0.7), Q = t.tri, L = [];
      for (let k = 0; k < 16; k++) {
        const ex = X + Math.cos(k * 0.3927) * 1.1, ez = Z + Math.sin(k * 0.3927) * 1.1, c = g.idx(Math.floor(ex), Math.floor(ez)); if (!(g.f[c] & F.FLOOR) || (g.f[c] & (F.SOLID | F.PROP | F.TALL)) || !clear(X, Z, ex, ez)) continue;
        const dx = ex - X, dy = g.heightAt(ex, ez) + 1.6 - y, dz = ez - Z; let free = true;
        for (let q = 0; free && q < Q.length; q += 9) {
          const ax = Q[q], ay = Q[q + 1], az = Q[q + 2], ux = Q[q + 3] - ax, uy = Q[q + 4] - ay, uz = Q[q + 5] - az, wx = Q[q + 6] - ax, wy = Q[q + 7] - ay, wz = Q[q + 8] - az, px = dy * wz - dz * wy, py = dz * wx - dx * wz, pz = dx * wy - dy * wx, D = ux * px + uy * py + uz * pz; if (Math.abs(D) < 1e-10) continue;
          const sx = X - ax, sy = y - ay, sz = Z - az, a = (sx * px + sy * py + sz * pz) / D; if (a < 0 || a > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (dx * qx + dy * qy + dz * qz) / D; if (b < 0 || a + b > 1) continue; const e = (wx * qx + wy * qy + wz * qz) / D; if (e > 0.02 && e < 1) free = false;
        }
        if (free) L.push(k * 0.3927);
      }
      return L;
    };
    let best = null; const look = (y0, y1, extra, ok) => {
      const L = []; for (let r = 0; r <= R; r += 0.05) { const n = r ? Math.max(8, Math.round(r * 60)) : 1; for (let k = 0; k < n; k++) { const x = p.x + Math.cos(k / n * 6.2832) * r, z = p.z + Math.sin(k / n * 6.2832) * r; if (ok && !ok(x, z)) continue; const s = fit(x, z, y0, y1); if (s !== null) L.push({ x, z, s, c: r + Math.abs(s - t.lo) * 0.7 + extra }); } }
      L.sort((a, b) => a.c - b.c);
      for (const q of L) { if (best && best.c <= q.c) return; q.v = seen(q.x + t.ox, q.s, q.z + t.oz); const n = q.v.length; q.c += n >= 3 ? 0 : n ? 0.12 : 3; if (!best || q.c < best.c) best = q; }
    };
    look(t.lo - 0.5, t.lo + 0.16, 0, (x, z) => clear(p.x, p.z, x, z));
    const paper = t.it.type === 'doc' || t.it.type === 'photo';
    if (!best && paper && (t.it.h || 0) > 1.1) {   // Aushang: an die nächste Wand
      const i = Math.floor(p.x), j = Math.floor(p.z); let w = null;
      for (const [dx, dz, e] of [[1, 0, i + 1 - p.x], [-1, 0, p.x - i], [0, 1, j + 1 - p.z], [0, -1, p.z - j]]) { const k = g.idx(i + dx, j + dz); if ((!(g.f[k] & F.FLOOR) || (g.f[k] & F.SOLID)) && (!w || e < w[2])) w = [dx, dz, e]; }
      if (w) { p.x += w[0] * (w[2] - 0.03); p.z += w[1] * (w[2] - 0.03); t.it.mesh.rotation.set(Math.PI / 2, Math.atan2(-w[0], -w[1]), 0, 'YXZ'); t.it.pos.copy(p); t.it.wand = true; continue; }
    }
    if (!best || !best.v.length) look(-1e8, t.lo + 0.16, 1, (x, z) => { const k = g.idx(Math.floor(x), Math.floor(z)); return (g.f[k] & F.FLOOR) && !(g.f[k] & (F.SOLID | F.PROP)) && Math.abs(g.heightAt(x, z) - g.heightAt(p.x, p.z)) < 0.1 && clear(p.x, p.z, x, z); });
    if (!best) { if (level.game.debug) console.log('Ohne Auflage:', t.it.id); continue; }
    t.it.boden = (t.it.h ?? 0.78) > 0.3 && best.s < g.heightAt(best.x, best.z) + 0.05;
    p.y += best.s + 0.002 - t.lo; p.x = best.x; p.z = best.z; t.it.pos.copy(p); t.it.sicht = best.v; done.push({ x: p.x + t.ox, z: p.z + t.oz, y: best.s, w: t.w, d: t.d });
  }
}
