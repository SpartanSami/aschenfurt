// Lichtsystem: Leuchten ("Fixtures") mit Flackern/Stromkreisen + fester Pool echter Punktlichter,
// die jeweils den relevantesten Leuchten nahe der Kamera zugewiesen werden (konstante Shader-Kosten).
import * as THREE from 'three';
import { RNG } from '../core/rng.js';

const rng = new RNG(4242);

export class LightSystem {
  constructor(scene, grid, poolSize = 8, key = false) {
    this.scene = scene;
    this.grid = grid;
    this.fixtures = [];
    this.groups = new Map(); // Stromkreis -> an/aus
    this.time = 0;
    this.selTimer = 0;
    this.pool = [];
    this.root = new THREE.Group();
    this.root.name = 'lightPool';
    scene.add(this.root);
    for (let i = 0; i < poolSize; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 8, 2);
      l.castShadow = false;
      this.root.add(l);
      this.pool.push({ light: l, fixture: null, fade: 0 });
    }
    this.listenerPos = new THREE.Vector3();
    // Die maßgebliche Deckenlampe wirft echte Schatten (Möbel, Zombies): ein Strahler übernimmt den Großteil ihres Lichts,
    // das Punktlicht aus dem Vorrat behält den Rest als weiche Aufhellung.
    // Je nach Qualität übernehmen das ein bis drei Lampen gleichzeitig.
    this.keys = [];
    for (let i = 0; i < (key | 0); i++) {
      const l = new THREE.SpotLight(0xffffff, 0, 9, 1.16, 0.85, 2), px = key > 1 ? 1024 : 512; l.castShadow = true;
      l.shadow.mapSize.set(px, px); l.shadow.camera.near = 0.25; l.shadow.camera.far = 9; l.shadow.bias = -0.0012; l.shadow.normalBias = 0.045; l.shadow.autoUpdate = false;
      this.root.add(l); this.root.add(l.target); this.keys.push({ light: l, f: null, k: 0, n: i });
    }
  }

  add(f) {
    const fx = {
      x: f.x, y: f.y ?? 2.9, z: f.z,
      color: new THREE.Color(f.color ?? 0xf2f4ff),
      intensity: f.intensity ?? 10,
      range: f.range ?? 7,
      mode: f.mode || 'steady',
      group: f.group || 'main',
      on: f.on !== false,
      mats: f.mats || [],
      emissiveBase: f.emissiveBase ?? 2.2,
      cur: 1, state: 1, timer: rng.range(0, 3), phase: rng.range(0, 6.28),
      motionRadius: f.motionRadius ?? 5, motionTimer: 0,
      id: f.id || null,
      cone: f.cone || null, shaft: f.shaft || null,
      buzz: f.buzz ?? (f.mode === 'flicker' || f.mode === 'broken'),
      speed: f.speed ?? 1,
    };
    if (!this.groups.has(fx.group)) this.groups.set(fx.group, true);
    this.fixtures.push(fx);
    return fx;
  }

  setPower(group, on) { this.groups.set(group, on); }
  powered(fx) { return this.groups.get(fx.group) !== false; }
  setMode(filter, mode) { for (const f of this.fixtures) if (filter(f)) f.mode = mode; }
  byId(id) { return this.fixtures.find((f) => f.id === id); }

  _flicker(f, dt, px, pz) {
    f.timer -= dt * f.speed;
    // Einstellung „Flackerlicht abmildern“: Blinken wird zu ruhigem An- und Abschwellen
    if (this.calm && (f.mode === 'strobe' || f.mode === 'broken' || f.mode === 'flicker' || f.mode === 'rotate')) return f.mode === 'broken' ? 0.3 + 0.25 * Math.sin(this.time * 0.9 + f.phase) : 0.7 + 0.3 * Math.sin(this.time * 1.1 + f.phase);
    switch (f.mode) {
      case 'steady': return 1;
      case 'off': return 0;
      case 'flicker': {
        if (f.timer <= 0) {
          if (f.state === 1 && rng.chance(0.35)) { f.state = 0; f.timer = rng.range(0.03, 0.12); }
          else { f.state = 1; f.timer = rng.chance(0.25) ? rng.range(0.04, 0.2) : rng.range(0.8, 4); }
        }
        return f.state ? 1 : 0.08;
      }
      case 'broken': {
        if (f.timer <= 0) {
          if (f.state === 0) { f.state = 1; f.timer = rng.range(0.03, 0.25); }
          else { f.state = 0; f.timer = rng.chance(0.3) ? rng.range(0.04, 0.15) : rng.range(0.6, 3.5); }
        }
        return f.state ? 0.9 : 0.02;
      }
      case 'pulse': return 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 2.2 + f.phase));
      case 'strobe': return (Math.floor(this.time * 2.4 + f.phase) % 2) ? 1 : 0.05;
      case 'rotate': return Math.max(0, Math.sin(this.time * 7 + f.phase)) ** 2;
      case 'fire': return 0.65 + 0.2 * Math.sin(this.time * 13 + f.phase) + 0.15 * Math.sin(this.time * 31 + f.phase * 2) + rng.range(-0.08, 0.08);
      case 'motion': {
        const d = Math.hypot(px - f.x, pz - f.z);
        if (d < f.motionRadius) f.motionTimer = 14;
        f.motionTimer -= dt;
        const target = f.motionTimer > 0 ? 1 : 0;
        // kurzes Zünden beim Einschalten
        if (target && f.state === 0) { f.state = 1; f.ignite = 0.35; }
        if (!target) f.state = 0;
        if (f.ignite > 0) { f.ignite -= dt; return rng.chance(0.5) ? 1 : 0.1; }
        return target;
      }
      default: return 1;
    }
  }

  update(dt, camPos) {
    this.time += dt;
    const px = camPos.x, pz = camPos.z;
    for (const f of this.fixtures) {
      const dx = f.x - px, dz = f.z - pz;
      const near = dx * dx + dz * dz < 55 * 55;
      let v = 0;
      if (f.on && this.powered(f)) v = near ? this._flicker(f, dt, px, pz) : (f.mode === 'off' ? 0 : 1);
      f.cur = v;
      if (near || f.lastEm !== v) {
        const e = f.emissiveBase * (v < 0.05 ? 0.0 : v);
        for (const m of f.mats) { if (m.emissiveIntensity !== e) m.emissiveIntensity = e; }
        if (f.cone) f.cone.material.opacity = f.cone.userData.baseOpacity * v;
        f.lastEm = v;
      }
    }
    this.selTimer -= dt;
    if (this.selTimer <= 0) { this.selTimer = 0.12; this._select(px, pz, camPos.y ?? null); }
    if (this.keys.length) this._updateKeys(dt, px, pz, camPos.y ?? 1.6);
    for (const s of this.pool) {
      if (!s.fixture) { s.light.intensity = 0; continue; }
      s.fade = Math.min(1, s.fade + dt * 5);
      const f = s.fixture;
      const K = this.keys.find((k) => k.f === f);
      s.light.intensity = f.intensity * f.cur * s.fade * (K ? 1 - 0.68 * K.k : 1);
      if (s.light.position.y !== f.y - 0.12 || f.live) s.light.position.set(f.x, f.y - 0.12, f.z);   // bewegte Lampen (Aufzug, Hubschrauber)
    }
  }

  _updateKeys(dt, px, pz, py) {
    const g = this.grid, cand = [];
    for (const f of this.fixtures) {
      if (!f.on || f.mode === 'off' || !this.powered(f) || f.live) continue;
      const d2 = (f.x - px) ** 2 + (f.z - pz) ** 2; if (d2 > (this.keys.length > 1 ? 150 : 90) || Math.abs(f.y - py) > 4.5 || f.y < py + 0.35) continue;
      let sc = f.intensity * (f.mode === 'broken' || f.mode === 'motion' ? 0.25 + 0.5 * f.cur : 1) / (1 + d2 * 0.22);
      if (this.keys.some((K) => K.f === f)) sc *= 1.5;   // nicht ständig hin- und herwechseln
      if (sc > 0.02 && (g.losLight(f.x, f.z, px, pz) || (this.keys.length > 1 && this.vision && this.vision.near(f.x, f.z, 1)))) cand.push([sc, f]);
    }
    const want = cand.sort((a, b) => b[0] - a[0]).slice(0, this.keys.length).map((c) => c[1]), free = want.filter((f) => !this.keys.some((K) => K.f === f));
    for (const K of this.keys) {
      const l = K.light;
      if (K.f && want.includes(K.f)) K.k = Math.min(1, K.k + dt * 3.5);
      else {
        K.k = Math.max(0, K.k - dt * 3.5);
        if (K.k === 0) {
          const f = K.f = free.shift() || null;
          if (f) { l.position.set(f.x, f.y - 0.14, f.z); l.target.position.set(f.x, f.y - 5, f.z); l.color.copy(f.color); l.distance = l.shadow.camera.far = Math.max(6, f.range * 1.15); l.shadow.camera.updateProjectionMatrix(); l.shadow.needsUpdate = true; }
        }
      }
      l.intensity = K.f ? K.f.intensity * K.f.cur * K.k * 0.95 : 0;
      // Schatten reihum erneuern: jede Lampe jedes zweite bis dritte Bild
      if (++K.n % Math.max(2, this.keys.length) === 0 && l.intensity > 0.01) l.shadow.needsUpdate = true;
    }
  }

  _select(px, pz, py = null) {
    const g = this.grid;
    const cands = [];
    for (const f of this.fixtures) {
      if (!f.on || !this.powered(f) || f.mode === 'off') continue;
      const d = Math.hypot(f.x - px, f.z - pz);
      if (d > f.range + 16) continue;
      const dy = py == null ? 0 : Math.max(0, Math.abs(f.y - py) - 2);   // Lampen anderer Etagen zählen kaum
      if (dy > f.range + 6) continue;
      let score = (f.intensity * (0.3 + 0.7 * Math.max(f.cur, f.mode === 'broken' || f.mode === 'motion' ? 0.3 : 0))) / (1 + (d * d + dy * dy * 3) / (f.range * f.range));
      if (!g.losLight(f.x, f.z, px, pz)) score *= this.vision && !this.vision.near(f.x, f.z, 2) ? 0.05 : 0.3;   // Lampen in nicht einsehbaren Räumen zuletzt
      cands.push({ f, score });
    }
    cands.sort((a, b) => b.score - a.score);
    const chosen = new Set(cands.slice(0, this.pool.length).map((c) => c.f));
    // bestehende Zuweisungen behalten
    const free = [];
    for (const s of this.pool) {
      if (s.fixture && chosen.has(s.fixture)) chosen.delete(s.fixture);
      else { s.fixture = null; free.push(s); }
    }
    for (const f of chosen) {
      const s = free.pop();
      if (!s) break;
      s.fixture = f; s.fade = 0;
      s.light.position.set(f.x, f.y - 0.12, f.z);
      s.light.color.copy(f.color);
      s.light.distance = f.range;
    }
  }

  // Helligkeit an einer Position (0 = dunkel, ~1 = hell beleuchtet) – für die Sichtbarkeit des Spielers
  lightLevelAt(x, z) {
    const g = this.grid;
    let sum = 0;
    for (const f of this.fixtures) {
      if (f.cur <= 0.02 || !f.on || !this.powered(f)) continue;
      const dx = f.x - x, dz = f.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 > f.range * f.range) continue;
      if (!g.losLight(f.x, f.z, x, z)) continue;
      const h = f.y - 1.0;
      const att = 1 - Math.sqrt(d2) / f.range;
      sum += (f.intensity / 10) * f.cur * att * att / (1 + (d2 + h * h) * 0.15);
    }
    return Math.min(1.5, sum);
  }

  // Farbe, Stärke und Hauptrichtung des Lichts an einer Position – damit Hände und Waffe im selben Licht stehen wie der Raum
  sampleAt(x, y, z, out) {
    const g = this.grid; let r = 0, gr = 0, b = 0, lx = 0, ly = 0, lz = 0, sum = 0;
    for (const f of this.fixtures) {
      if (f.cur <= 0.02 || !f.on || !this.powered(f)) continue;
      const dx = f.x - x, dz = f.z - z, d2 = dx * dx + dz * dz;
      if (d2 > f.range * f.range || !g.losLight(f.x, f.z, x, z)) continue;
      const dy = f.y - y, h = f.y - 1, att = 1 - Math.sqrt(d2) / f.range, w = (f.intensity / 10) * f.cur * att * att / (1 + (d2 + h * h) * 0.15), l = Math.sqrt(d2 + dy * dy) || 1;
      r += f.color.r * w; gr += f.color.g * w; b += f.color.b * w; lx += dx / l * w; ly += dy / l * w; lz += dz / l * w; sum += w;
    }
    const m = Math.max(r, gr, b, 1e-4), n = Math.hypot(lx, ly, lz);
    out.level = Math.min(1.5, sum); out.r = r / m; out.g = gr / m; out.b = b / m;
    if (n > 1e-3) { out.x = lx / n; out.y = ly / n; out.z = lz / n; } else { out.x = 0; out.y = 1; out.z = 0; }
    return out;
  }

  // Für das Sounddesign: flackernde Leuchten in der Nähe (Brummen)
  nearbyBuzz(x, z, r = 6) {
    let best = null, bd = r;
    for (const f of this.fixtures) {
      if (!f.buzz || !f.on || !this.powered(f)) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bd) { bd = d; best = f; }
    }
    return best ? { f: best, d: bd } : null;
  }

  dispose() {
    this.scene.remove(this.root);
    for (const s of this.pool) s.light.dispose();
    for (const K of this.keys) K.light.dispose();
  }
}
