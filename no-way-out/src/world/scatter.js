// Verstreute Kleinigkeiten an den Wänden (Müllsäcke, Kanister, Krücken, Leitern …) und huschende Ratten.
// Reine Ausstattung ohne Kollision: Wege, Deckung und Rätsel bleiben unverändert. Ohne geladene Modelle passiert nichts.
import * as THREE from 'three';
import { PROPS } from './props.js';
import { F } from './grid.js';
import { RNG, hashStr } from '../core/rng.js';
import { hasModel, modelGeo, modelMat } from '../render/models.js';

const PI = Math.PI;
// Eine Kleinigkeit; lokales +z zeigt vom Raum weg zur Raummitte, die Wand liegt bei z = −0.26
const KRAM = {
  muell: (c, r) => { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) c.model('trashbag', (i - (n - 1) / 2) * 0.42, 0, (i % 2) * 0.16, { s: 0.85 + r() * 0.3, ry: r() * 6 }); },
  kartons: (c, r) => { const w = 0.34 + r() * 0.16; c.model('cardbox', 0, 0, 0, { w, h: w * 0.72, d: w * 0.8, ry: (r() - 0.5) * 0.7 }); if (r() < 0.5) c.model('cardbox', (r() - 0.5) * 0.08, w * 0.72, 0, { w: w * 0.8, h: w * 0.5, d: w * 0.62, ry: (r() - 0.5) * 1.2 }); else c.model('cardbox', w * 1.15, 0, 0.1, { w: w * 0.9, h: w * 0.5, d: w * 0.7, ry: r() * 2 }); },
  kanister: (c, r) => { c.model('canister', 0, 0, 0, { s: 0.95, ry: r() * 6 }); if (r() < 0.6) c.model('jerrycan', 0.42, 0, 0.04, { s: 0.9, ry: 1 + r() }); },
  benzin: (c, r) => { c.model('jerrycan', 0, 0, 0, { s: 0.95, ry: (r() - 0.5) * 0.8 }); if (r() < 0.4) c.model('jerrycan', 0.4, 0.09, 0.1, { s: 0.95, rx: PI / 2, ry: r() * 3 }); },
  werkzeug: (c, r) => { c.model('toolbox', 0, 0, 0, { ry: (r() - 0.5) * 0.8 }); if (r() < 0.5) c.model('spray', 0.36, 0, 0.06, { ry: r() * 6 }); },
  zement: (c, r) => { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) c.model('cement', (r() - 0.5) * 0.06, i * 0.17, 0.12, { ry: PI / 2 + (r() - 0.5) * 0.25 }); },
  reifen: (c, r) => { if (r() < 0.5) { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) c.model('tyre', (r() - 0.5) * 0.05, 0.08 + i * 0.16, 0.1, { rx: PI / 2, ry: 0 }); } else c.model('tyre', 0, 0, -0.1, { rx: -0.2 }); },
  leiter: (c) => { c.model('ladder', 0, 0, 0.1, { s: 1.25, rx: -0.13 }); },
  kruecken: (c, r) => { c.model('crutches', 0, 0.01, -0.02, { s: 0.92, rx: -0.13, rz: (r() - 0.5) * 0.12 }); },
  schild: (c, r) => { c.model('wetfloor', 0, 0, 0.2, { s: 0.95, ry: r() * 6 }); },
  verband: (c, r) => { c.model('medbox', 0, 0, 0, { s: 0.7, ry: r() * 6 }); },
  klemmbrett: (c, r) => { c.model('clipboard', 0, 0.004, 0.05, { s: 1, ry: r() * 6 }); for (let i = 0; i < 3; i++) c.box(0.21, 0.002, 0.297, 'paper', (r() - 0.5) * 0.5, 0.006 + i * 0.002, r() * 0.3, { ry: r() * 6 }); },
  dosen: (c, r) => { c.model('cans', 0, 0, 0, { ry: r() * 6 }); if (r() < 0.6) c.model('canrust', 0.3, 0, 0.12, { ry: r() * 6 }); },
  putzen: (c, r) => { c.model('cleaner', 0, 0, 0, { ry: r() * 6 }); c.model('bleach', 0.16, 0, 0.05, { ry: r() * 6 }); if (r() < 0.5) c.model('gallon', -0.2, 0, 0.02, { ry: r() * 6 }); },
  buecher: (c, r) => { c.model('books', 0, 0, 0, { s: 0.9, ry: r() * 6 }); },
  ball: (c, r) => { c.model('ball', r() * 0.3, 0, 0.1, { s: 0.95, ry: r() * 6 }); },
  karre: (c) => { c.model('handtruck', 0, 0, 0.12, { s: 0.92, ry: 0 }); },
};
const NEED = { muell: 'trashbag', kartons: 'cardbox', kanister: 'canister', benzin: 'jerrycan', werkzeug: 'toolbox', zement: 'cement', reifen: 'tyre', leiter: 'ladder', kruecken: 'crutches', schild: 'wetfloor', verband: 'medbox', klemmbrett: 'clipboard', dosen: 'cans', putzen: 'cleaner', buecher: 'books', ball: 'ball', karre: 'handtruck' };
PROPS.kram = (c, o) => { let s = Math.floor(o.seed * 9301 + 49297) % 233280; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; KRAM[o.art](c, r); };

const SET = {
  hospital: ['muell', 'kartons', 'kruecken', 'schild', 'verband', 'klemmbrett', 'klemmbrett', 'putzen', 'kartons'],
  lab: ['kartons', 'kanister', 'klemmbrett', 'verband', 'klemmbrett', 'schild'],
  tunnel: ['kanister', 'werkzeug', 'dosen', 'zement', 'benzin', 'leiter', 'muell'],
  garage: ['reifen', 'benzin', 'dosen', 'muell', 'werkzeug', 'zement', 'karre', 'leiter'],
  subway: ['muell', 'kartons', 'dosen', 'schild', 'muell'],
  mall: ['kartons', 'muell', 'putzen', 'karre', 'schild', 'dosen'],
  street: ['muell', 'muell', 'reifen', 'dosen', 'zement', 'kartons'],
  home: ['kartons', 'muell', 'buecher', 'ball', 'dosen', 'kartons'],
};
const DENS = { hospital: 0.05, lab: 0.035, tunnel: 0.055, garage: 0.05, subway: 0.05, mall: 0.05, street: 0.03, home: 0.055 };

// Freie Zellen an Wänden: weder Türen noch Gegenstände, Schalter, Requisiten, Startpunkte in der Nähe
function wallCells(level, margin = 1.3) {
  const g = level.grid, def = level.def, busy = new Uint8Array(g.w * g.h), mark = (x, z, r) => { for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) if (g.inb(i, j)) busy[j * g.w + i] = 1; };
  for (const it of def.items) mark(it.x, it.z, margin); for (const a of def.interacts) if (a.x != null) mark(a.x, a.z, 1.0);
  for (const p of def.props) mark(p.x, p.z, 0.2); for (const d of def.doors) mark(d.x + 0.5, d.y + 0.5, 1.1);
  for (const k of Object.values(def.checkpoints)) mark(k.x, k.z, 0.8); for (const s of def.signs) mark(s.x, s.z, 0.1);
  const out = [], solid = (i, j) => !g.inb(i, j) || (g.f[g.idx(i, j)] & F.SOLID) !== 0;
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const k = g.idx(i, j), f = g.f[k]; if (busy[j * g.w + i] || !(f & F.FLOOR) || (f & (F.SOLID | F.DOOR | F.GLASS | F.VENT | F.PROP | F.TALL | F.VAULT | F.COVER)) || g.slope[k]) continue;
    const room = def.rooms[g.room[k]]; if (!room || room.lift || room.w * room.h < 9) continue;
    if ((def.waters || []).some((w) => i + 0.5 > w.x - 0.6 && i + 0.5 < w.x + w.w + 0.6 && j + 0.5 > w.y - 0.6 && j + 0.5 < w.y + w.h + 0.6)) continue;
    const sides = []; if (solid(i, j - 1)) sides.push(0); if (solid(i + 1, j)) sides.push(-PI / 2); if (solid(i, j + 1)) sides.push(PI); if (solid(i - 1, j)) sides.push(PI / 2);
    if (sides.length) out.push({ i, j, sides, room, y: g.floorY[k] });
  }
  return out;
}

export function scatterProps(level, batch, theme, dens = 1) {
  const set = (SET[theme] || []).filter((k) => hasModel(NEED[k])); if (!set.length || dens <= 0) return 0;
  const rng = new RNG(hashStr('kram:' + level.chapter.id)), used = []; let n = 0;
  for (const c of wallCells(level)) {
    if (!rng.chance((DENS[theme] || 0.04) * dens * (c.room.outdoor ? 0.6 : 1))) continue;
    if (used.some((u) => Math.abs(u.i - c.i) + Math.abs(u.j - c.j) < 4)) continue;
    const rot = rng.pick(c.sides), x = c.i + 0.5 - Math.sin(rot) * 0.24, z = c.j + 0.5 - Math.cos(rot) * 0.24;
    level._placeProp(batch, { type: 'kram', x, z, rot, o: { art: rng.pick(set), seed: 1 + rng.int(0, 9999) } }); used.push(c); n++;
  }
  return n;
}

// Ratten: sitzen an der Wand, fressen, und flitzen davon, sobald jemand zu nah kommt oder sie anleuchtet
const RAT = { ch1b: 3, ch2b: 6, ch2c: 3, ch3: 5, ch3b: 4, ch4: 6, ch4b: 3, ch5: 4 };
export function addRats(level) {
  const num = RAT[level.chapter.id] || 0; if (!num || !hasModel('rat')) return;
  const game = level.game, g = level.grid, rng = new RNG(hashStr('ratte:' + level.chapter.id)), cells = wallCells(level, 0.4).filter((c) => c.y < 4), geo = modelGeo('rat'), mat = modelMat('rat', {}), rats = [];
  const free = (i, j, y) => g.inb(i, j) && (g.f[g.idx(i, j)] & F.FLOOR) && !(g.f[g.idx(i, j)] & (F.SOLID | F.DOOR | F.GLASS | F.PROP | F.TALL)) && Math.abs(g.floorY[g.idx(i, j)] - y) < 0.05 && !g.slope[g.idx(i, j)];
  for (let k = 0; k < num * 3 && rats.length < num && cells.length; k++) {
    const c = rng.pick(cells); if (rats.some((r) => Math.hypot(r.x - c.i, r.z - c.j) < 12)) continue;
    const rot = c.sides[0], m = new THREE.Mesh(geo, mat); m.castShadow = true; m.userData.always = true; m.scale.setScalar(2.8);   // Modell: 15 cm samt Schwanz → gut 40 cm
    // Laufrichtungen entlang der Wand
    const dx = Math.round(Math.cos(rot)), dz = Math.round(-Math.sin(rot)), run = (s) => { let n = 0; while (n < 14 && free(c.i + dx * s * (n + 1), c.j + dz * s * (n + 1), c.y)) n++; return n; };
    const a = run(1), b = run(-1); if (Math.max(a, b) < 3) continue;
    const r = { m, x: c.i + 0.5 - Math.sin(rot) * 0.33, z: c.j + 0.5 - Math.cos(rot) * 0.33, y: c.y, dx, dz, a, b, s: 0, d: 0, t: rng.next() * 9, away: 0 };
    m.position.set(r.x, r.y, r.z); m.rotation.y = Math.atan2(dx, dz); level.root.add(m); rats.push(r);
  }
  level.rats = rats; if (!rats.length) return;
  level.updaters.push((dt) => {
    const p = game.player && game.player.pos; if (!p) return;
    for (const r of rats) {
      if (r.away > 0) { r.away -= dt; if (r.away <= 0 && Math.hypot(r.x - p.x, r.z - p.z) > 14) { r.s = 0; r.d = 0; r.m.visible = true; r.m.position.set(r.x, r.y, r.z); } else if (r.away <= 0) r.away = 4; continue; }
      r.t += dt; const m = r.m, D = Math.hypot(m.position.x - p.x, m.position.z - p.z);
      if (D > 26 || Math.abs(p.y - r.y) > 2.5) continue;
      if (!r.s) {
        m.rotation.z = Math.sin(r.t * 7) * 0.02 * (Math.sin(r.t * 0.7) > 0 ? 1 : 0); m.position.y = r.y + Math.max(0, Math.sin(r.t * 0.9) - 0.9) * 0.08;
        if (D < (game.player.crouched ? 2.6 : 4.2) || (game.player.flashlight && D < 7 && (-(Math.sin(game.player.yaw)) * (m.position.x - p.x) - Math.cos(game.player.yaw) * (m.position.z - p.z)) / D > 0.94)) {
          const to = (m.position.x - p.x) * r.dx + (m.position.z - p.z) * r.dz; r.s = to > 0 ? (r.a >= 2 ? 1 : -1) : (r.b >= 2 ? -1 : 1); r.n = r.s > 0 ? r.a : r.b; r.d = 0; game.audio.play('rat', { pos: m.position, vol: 0.32, jitter: 0.3, ref: 1.5 });
        }
        continue;
      }
      r.d += dt * 3.4; const w = Math.sin(r.t * 26);
      m.position.set(r.x + r.dx * r.s * r.d, r.y + Math.abs(w) * 0.012, r.z + r.dz * r.s * r.d); m.rotation.y = Math.atan2(r.dx * r.s, r.dz * r.s) + w * 0.09;
      if (r.d >= r.n - 0.3) { m.visible = false; r.away = 25; }
    }
  });
}
