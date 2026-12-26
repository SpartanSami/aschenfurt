// Bewegliche Plattformen (Aufzugskabine, Fassadengondel). Die Bodenhöhe der Rasterzellen ändert sich wirklich:
// Alles, was darauf steht – Spieler, Begleiter, Infizierte, Lampen, Schalter, Geländer – fährt mit.
import * as THREE from 'three';

export class Lift {
  constructor(level, d) {
    this.level = level; this.id = d.id; this.def = d; this.y = d.y; this.v = 0; this.target = d.y; this.speed = 1.5; this.accel = 1.1;
    this.cells = []; const g = level.grid;
    for (let j = d.z; j < d.z + d.h; j++) for (let i = d.x; i < d.x + d.w; i++) this.cells.push(g.idx(i, j));
    this.group = new THREE.Group(); this.group.position.set(d.x + d.w / 2, d.y, d.z + d.h / 2); this.group.userData.always = true; level.root.add(this.group);
    this.colliders = []; this.fixtures = []; this.interacts = [];
    this.free = false;      // freier Fall (Seil rutscht)
    this.onMove = null;
  }
  // Kollisionskörper, der mitfährt (lokale Koordinaten zur Mitte, Höhen relativ zum Boden)
  addCollider(x0, z0, x1, z1, y0, y1, o = {}) {
    const p = this.group.position, c = { cx: p.x + (x0 + x1) / 2, cz: p.z + (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, ang: 0, cos: 1, sin: 0, y0: this.y + y0, y1: this.y + y1, enabled: true, ...o };
    this.level.addCollider(c); this.colliders.push(c); return c;
  }
  addLight(def) { const p = this.group.position, f = this.level._addLight({ ...def, x: p.x + (def.x || 0), z: p.z + (def.z || 0), y: this.y + def.y, kind: def.kind || 'none', mesh: 'none' }); const l = this.level.lights.fixtures; this.fixtures.push(f || l[l.length - 1]); return this.fixtures[this.fixtures.length - 1]; }
  addInteract(def) { const p = this.group.position, o = this.level._addInteract({ ...def, x: p.x + def.x, z: p.z + def.z, y: this.y + def.y }); this.interacts.push(o); return o; }
  contains(p, m = 0) { const d = this.def; return p.x > d.x - m && p.x < d.x + d.w + m && p.z > d.z - m && p.z < d.z + d.h + m; }
  get moving() { return Math.abs(this.target - this.y) > 0.002; }
  // Fährt zur Höhe y; das Versprechen erfüllt sich bei Ankunft
  go(y, o = {}) { this.target = y; this.speed = o.speed ?? 1.5; this.accel = o.accel ?? 1.1; this.free = !!o.free; return new Promise((res) => { this._done = res; if (!this.moving) this._arrive(); }); }
  stop() { this.target = this.y; this.v = 0; this._arrive(); }
  place(y, game) { this._shift(y - this.y, game); this.target = this.y; this.v = 0; }
  _arrive() { this.v = 0; this.free = false; const r = this._done; this._done = null; if (r) r(); }
  update(dt, game) {
    if (!this.moving) return;
    const d = this.target - this.y, dist = Math.abs(d), dir = Math.sign(d);
    if (this.free) this.v += 9 * dt;
    else { const vm = Math.min(this.speed, Math.sqrt(2 * this.accel * dist) + 0.02); this.v = this.v < vm ? Math.min(vm, this.v + this.accel * dt) : vm; }
    const step = Math.min(dist, this.v * dt); this._shift(dir * step, game);
    if (Math.abs(this.target - this.y) <= 0.002) { this._shift(this.target - this.y, game); this._arrive(); }
  }
  _shift(dy, game) {
    if (!dy) return;
    const g = this.level.grid, old = this.y, riders = game ? [game.player, ...game.npcs, ...game.zombies] : [];
    for (const r of riders) if (r && r.pos && this.contains(r.pos) && r.pos.y > old - 0.7 && r.pos.y < old + 1.4) r.pos.y += dy;
    for (const k of this.cells) { g.floorY[k] += dy; g.ceilY[k] += dy; }
    this.y += dy; this.group.position.y = this.y;
    for (const c of this.colliders) { c.y0 += dy; c.y1 += dy; }
    for (const f of this.fixtures) f.y += dy;
    for (const i of this.interacts) i.pos.y += dy;
    if (this.onMove) this.onMove(this.y, this);
  }
}
