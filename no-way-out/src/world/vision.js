// Sichtbarkeit: Was hinter Wänden und geschlossenen Türen liegt oder ganz im Nebel verschwindet, wird nicht gezeichnet.
// Vom Auge aus laufen Strahlen über das Raster; ein Objekt bleibt an, wenn sein Grundriss eine gesehene Zelle berührt.
import * as THREE from 'three';
import { F } from './grid.js';

const RAYS = 420, box = new THREE.Box3(), DIR = Array.from({ length: RAYS }, (_, i) => [Math.cos(i / RAYS * 6.283185 + 0.0021), Math.sin(i / RAYS * 6.283185 + 0.0021)]);
// „visible“ gehört der Spiellogik; die Sichtprüfung legt sich darüber, ohne deren Wert zu verändern
function hook(o) {
  let own = o.visible, seen = true;
  Object.defineProperty(o, 'visible', { configurable: true, enumerable: true, get: () => own && seen, set: (v) => { own = v; } });
  return (s) => { seen = s; };
}

export class Vision {
  constructor(level) {
    this.level = level; const g = this.g = level.grid, W = g.w, H = g.h, rooms = level.def.rooms;
    this.sum = new Uint32Array((W + 1) * (H + 1)); this.mark = new Uint8Array(W * H); this.shut = new Uint8Array(W * H); this.low = new Uint8Array(W * H); this.out = new Uint8Array(W * H);
    this.entries = []; this.children = -1; this.key = ''; this.t = 0; this.on = true; this.shown = 0;
    // Über niedrige Außenmauern kann man hinwegsehen
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = g.idx(i, j), r = rooms[g.room[k]]; if (!r || !r.outdoor || !(g.f[k] & F.FLOOR)) continue; this.out[k] = 1;
      if ((r.wallH ?? 3) < 5) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (g.inb(i + a, j + b)) this.low[g.idx(i + a, j + b)] = 1;
    }
  }
  // Neue Kinder der Levelgruppe aufnehmen (Blutflecken, abgelegte Gegenstände …), entfernte vergessen
  _sync() {
    const root = this.level.root; this.children = root.children.length; this.entries = this.entries.filter((e) => e.o.parent === root);
    for (const o of root.children) {
      if (o.userData.pvs || o.frustumCulled === false || o.name === 'clutter' || o.name === 'heli' || o.userData.always) continue;
      o.updateWorldMatrix(false, true); box.setFromObject(o); if (box.isEmpty()) continue; o.userData.pvs = true;
      const m = o.isMesh ? 0.05 : 0.6;   // bewegliche Teile (Türblätter, Schubladen) brauchen Spielraum
      this.entries.push({ o, set: hook(o), x0: box.min.x - m, z0: box.min.z - m, x1: box.max.x + m, z1: box.max.z + m });
    }
  }
  // Gibt es im Rechteck (Meter) eine gesehene Zelle? Eine Zelle Rand ist immer dabei.
  seen(x0, z0, x1, z1) {
    const W = this.g.w, H = this.g.h, a = Math.max(0, Math.floor(x0) - 1), b = Math.max(0, Math.floor(z0) - 1), c = Math.min(W, Math.floor(x1) + 2), d = Math.min(H, Math.floor(z1) + 2), S = this.sum, w = W + 1;
    if (c <= a || d <= b) return true;
    return S[d * w + c] - S[b * w + c] - S[d * w + a] + S[b * w + a] > 0;
  }
  near(x, z, r = 1) { return !this.on || this.seen(x - r, z - r, x + r, z + r); }
  _cast(x, y, z, range) {
    const g = this.g, W = g.w, H = g.h, M = this.mark, f = g.f; M.fill(0); this.shut.fill(0);
    for (const d of this.level.doors) if (d.amount < 0.004 && !d.broken) this.shut[g.idx(d.x, d.y)] = 1;
    const i0 = Math.floor(x), j0 = Math.floor(z); if (i0 < 0 || j0 < 0 || i0 >= W || j0 >= H) { M.fill(1); return; }
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (g.inb(i0 + a, j0 + b)) M[g.idx(i0 + a, j0 + b)] = 1;
    const o0 = this.out[g.idx(i0, j0)];
    for (const [dx, dz] of DIR) {
      let i = i0, j = j0, out = o0; const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tx = Math.abs(1 / dx), tz = Math.abs(1 / dz); let mx = (dx > 0 ? i + 1 - x : x - i) * tx, mz = (dz > 0 ? j + 1 - z : z - j) * tz, t = 0;
      while (t < range) {
        if (mx < mz) { t = mx; mx += tx; i += si; } else { t = mz; mz += tz; j += sj; }
        if (i < 0 || j < 0 || i >= W || j >= H) break;
        const k = j * W + i; M[k] = 1; if (this.out[k]) out = 1;
        if (this.shut[k] || ((f[k] & F.SOLID) && !(out && this.low[k]))) break;
      }
    }
  }
  update(dt, cam, density, actors) {
    if (!this.on) return;
    if (this.level.root.children.length !== this.children) { this._sync(); this.key = ''; }
    this.t -= dt; const range = Math.min(95, 2.3 / Math.max(0.01, density)); let ds = 0; for (const d of this.level.doors) if (d.amount >= 0.004 || d.broken) ds = (ds * 31 + d.x * 7 + d.y + 1) | 0;
    const key = Math.floor(cam.x * 3) + '|' + Math.floor(cam.z * 3) + '|' + ds + '|' + Math.floor(range / 4);
    if (key !== this.key || this.t <= 0) {
      this.key = key; this.t = 0.4; this._cast(cam.x, cam.y, cam.z, range);
      const W = this.g.w, H = this.g.h, S = this.sum, M = this.mark, w = W + 1; for (let j = 0; j < H; j++) { let r = 0; for (let i = 0; i < W; i++) { r += M[j * W + i]; S[(j + 1) * w + i + 1] = S[j * w + i + 1] + r; } }
      let n = 0; for (const e of this.entries) { const v = this.seen(e.x0, e.z0, e.x1, e.z1); e.set(v); if (v) n++; } this.shown = n;
    }
    for (const z of actors) { const r = z.root || z.model?.root; if (!r) continue; if (!z._pvs) z._pvs = hook(r); z._pvs(this.near(z.pos.x, z.pos.z, z.type === 'koloss' || z.type?.id === 'koloss' ? 2.5 : 1.2)); }
  }
  // alles wieder einschalten (Vergleich, Fehlersuche)
  disable() { this.on = false; for (const e of this.entries) e.set(true); }
}
