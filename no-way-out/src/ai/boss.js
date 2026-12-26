// Der Koloss (Proband 004): großer, langsamer Bossgegner. Kugeln bringen ihn nur kurz aus dem Tritt,
// besiegen lässt er sich nur mit der Umgebung (drei Kryoventile in Sektion C).
//   • Schlag: weit ausgeholt, große Reichweite, wirft Sami zurück
//   • Ansturm: Brüllen als Vorwarnung (1,3 s), dann geradeaus – langsamer als Samis Sprint, fast ohne Lenkung.
//     Rennt er gegen eine Wand oder Säule, ist er kurz benommen.
//   • Nach jedem Kältetreffer: vereist, danach wütender und schneller.
import * as THREE from 'three';
import { Zombie, ZS } from './zombie.js';
import { ZOMBIE_TYPES } from '../data/zombietypes.js';
import { moveAgent } from '../world/physics.js';
import { angleDiff, clamp } from '../core/rng.js';

const V = new THREE.Vector3();

export class Koloss extends Zombie {
  constructor(game, def) {
    super(game, def);
    this.radius = 0.5;
    this.phase = 0;              // Zahl der Kältetreffer
    this.chargeCd = 7; this.charge = null; this.frozenT = 0; this.dazeT = 0; this.bullets = 0;
    this.maxHits = 3;
    this.wrath = 1;
  }
  get speedMul() { return 1 + this.phase * 0.14; }
  _voice(kind, vol = 1) { this.game.audio.zombie(kind, V.set(this.pos.x, this.pos.y + 2, this.pos.z), vol, 1); }

  // Kugeln: kaum Wirkung. Zehn Körpertreffer (Kopf zählt dreifach) lassen ihn kurz taumeln.
  takeHit(dmg, head) {
    if (!this.alive || this.dead) return false;
    const p = this.game.player.pos;
    this.lastKnown = { x: p.x, z: p.z }; this.lastSeenT = this.time; this.suspicion = 1;
    if (this.state === ZS.DORMANT) return false;
    this.bullets += head ? 3 : 1;
    this.model.hit(head, Math.random() < 0.5 ? 1 : -1); this.model.flinch = head ? 0.6 : 0.25;
    if (this.frozenT > 0) this.bullets += 2;
    if (this.bullets >= 10 && this.frozenT <= 0 && !this.charge) { this.bullets = 0; this.dazeT = 1.6; this._voice('koloss_hurt', 0.9); this.game.story.fire('koloss:daze'); }
    return false;
  }
  // Kältestoß: true, wenn er getroffen wurde
  freeze() {
    if (!this.alive || this.dead || this.frozenT > 0) return false;
    this.phase++; this.charge = null; this.dazeT = 0; this.bullets = 0;
    this.frozenT = this.phase >= this.maxHits ? 99 : 4.2;
    this._voice('koloss_hurt', 1);
    this._frost(this.phase / this.maxHits);
    this.chargeCd = 5;
    if (this.phase >= this.maxHits) this._collapseT = 2.4;
    this.game.story.fire('koloss:hit' + this.phase);
    return true;
  }
  // Reif auf der Haut: Materialien einmalig kopieren und Richtung Eisblau färben
  _frost(k) {
    if (!this._mats) {
      this._mats = []; const map = new Map();
      this.root.traverse((o) => { if (!o.isMesh) return; if (!map.has(o.material)) { const m = o.material.clone(); m.defines = { ...o.material.defines }; m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; m.userData.base = m.color.clone(); map.set(o.material, m); this._mats.push(m); } o.material = map.get(o.material); });
    }
    for (const m of this._mats) { m.color.copy(m.userData.base).lerp(new THREE.Color(0xbfe4ff), 0.25 + 0.55 * k); if (m.emissive) { m.emissive.setHex(0x1c3a4a); m.emissiveIntensity = 0.25 * k; } m.roughness = 1 - 0.55 * k; }
  }

  update(dt) {
    if (!this.alive) { if (this.dead) this._corpse(dt); return; }
    if (this.state === ZS.DORMANT || this.state === ZS.SCRIPT || this.state === ZS.GETUP) { super.update(dt); return; }
    this.time += dt; this.stateT += dt;
    const g = this.game, p = g.player, m = this.model;
    this.cooldown -= dt; this.chargeCd -= dt;
    const pd = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    // Er wittert Sami immer: kein Verlieren, kein Verstecken in der Arena
    this.lastKnown = { x: p.pos.x, z: p.pos.z }; this.lastSeenT = this.time; this.seen = true;
    if (this.frozenT > 0) {
      this.frozenT -= dt; this.speed = 0; m.mode = 'stagger'; this.attackT = 0;
      if (this._collapseT > 0) { this._collapseT -= dt; if (this._collapseT <= 0) { this.die(false); return; } }
      else if (this.frozenT <= 0) { this._roar(); }
      this._pose(dt * 0.18); return;          // im Frost bewegt er sich kaum
    }
    if (this.dazeT > 0) { this.dazeT -= dt; this.speed = 0; m.mode = 'stagger'; this._pose(dt); return; }
    if (this.roarT > 0) { this.roarT -= dt; this.speed = 0; m.mode = 'alert'; m._groanFlash = 0.6; this._face(p.pos.x, p.pos.z, dt, 2.2); if (this.roarT <= 0 && this.chargeNext) { this.chargeNext = false; this._startCharge(); } this._pose(dt); return; }
    if (this.charge) { this._doCharge(dt); this._pose(dt); return; }
    if (this.state === ZS.ATTACK) {
      this.speed = 0; m.mode = 'attack';
      const wind = this.type.windup / this.wrath;
      if (this.attackT < 1) {
        this._face(p.pos.x, p.pos.z, dt, 2.4);
        this.attackT = Math.min(1, this.stateT / wind);
        if (this.attackT >= 1) { this.attackT = 1.01; this._strike(); }
      } else if (this.stateT > wind + 0.8) { this.attackT = 0; this.cooldown = 0.7; this.state = ZS.CHASE; this.stateT = 0; }
      m.attackT = this.attackT; this._pose(dt); return;
    }
    if (this.state !== ZS.CHASE) { this.state = ZS.CHASE; this.stateT = 0; }
    m.mode = 'chase';
    if (pd < this.type.reach && this.cooldown <= 0 && p.mode !== 'dead' && Math.abs(p.pos.y - this.pos.y) < 1.1) { this.state = ZS.ATTACK; this.stateT = 0; this.attackT = 0; this._voice('attack', 1); this._pose(dt); return; }
    // Ansturm ankündigen: freie Sicht, mittlere Entfernung
    if (this.chargeCd <= 0 && pd > 4 && pd < 13 && this._walkLine(this.pos.x, this.pos.z, p.pos.x, p.pos.z)) { this._roar(true); this._pose(dt); return; }
    this._goTo(p.pos.x, p.pos.z, this.type.chase * this.speedMul * g.difficulty.zSpeed, dt, { repath: 0.4, repathDist: 0.7, allowBash: false });
    this._pose(dt);
  }
  _roar(charge = false) { this.roarT = charge ? 1.3 : 1.0; this.chargeNext = charge; this._voice('koloss', 1); this.game.player.trauma = Math.min(1, this.game.player.trauma + 0.35); if (charge) this.game.story.fire('koloss:roar'); }
  _startCharge() {
    const p = this.game.player.pos;
    this.charge = { t: 0, dur: 2.6, dir: Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)), hit: false };
    this.chargeCd = 9 - this.phase * 1.5;
  }
  _doCharge(dt) {
    const c = this.charge, g = this.game, p = g.player;
    c.t += dt;
    // nur ganz leichtes Nachlenken – seitlich ausweichen klappt
    const want = Math.atan2(-(p.pos.x - this.pos.x), -(p.pos.z - this.pos.z));
    c.dir += clamp(angleDiff(c.dir, want), -0.45 * dt, 0.45 * dt);
    this.yaw = c.dir;
    const sp = 4.4 * Math.min(1, 0.35 + c.t * 1.6) * (g.difficulty.zSpeed > 1 ? 1.06 : g.difficulty.zSpeed < 1 ? 0.9 : 1), ox = this.pos.x, oz = this.pos.z;
    moveAgent(g.level, this.pos, -Math.sin(c.dir) * sp * dt, -Math.cos(c.dir) * sp * dt, { radius: this.radius, height: 1.8, zombie: true });
    this.pos.y += (g.level.grid.heightAt(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 10);
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz) / dt;
    this.speed = sp; this.model.mode = 'chase';
    if (!c.hit && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 1.15 && !['dead', 'vault'].includes(p.mode)) { c.hit = true; p.damage(38, 'koloss'); g._knock(this, 1.6); this.charge = null; this.cooldown = 1.2; return; }
    if (c.t > 0.25 && moved < sp * 0.35) {
      // gegen Wand oder Säule gekracht
      this.charge = null; this.dazeT = 2.6; this.speed = 0;
      g.audio.play('door_slam', { pos: V.set(this.pos.x, 1.4, this.pos.z).clone(), vol: 1, rate: 0.7 });
      g.fx.puff(this.pos.x - Math.sin(c.dir) * 0.6, this.pos.y + 1.6, this.pos.z - Math.cos(c.dir) * 0.6, { n: 60, w: 0.8, d: 0.8, size: 0.3, life: 1.4, color: 0x9a948a });
      p.trauma = Math.min(1, p.trauma + 0.5);
      g.story.fire('koloss:wall');
      return;
    }
    if (c.t > c.dur) { this.charge = null; this.cooldown = 0.5; }
  }
  _strike() {
    const g = this.game, p = g.player, d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    g.audio.play('whoosh', { pos: V.set(this.pos.x, 1.6, this.pos.z).clone(), vol: 1, rate: 0.6 });
    const want = Math.atan2(-(p.pos.x - this.pos.x), -(p.pos.z - this.pos.z));
    if (d > this.type.reach + 0.45 || Math.abs(angleDiff(this.yaw, want)) > 1.1 || p.mode === 'dead' || g.time < (p.invulnUntil || 0)) return;
    p.damage(this.type.damage, 'koloss'); g._knock(this, 1.4); p.invulnUntil = g.time + 1;
  }
  _pose(dt) {
    const m = this.model;
    m.speed = this.speed * 0.72; m.lookYaw = 0; m.attackT = this.attackT;
    m.update(dt, { alertGroan: this.roarT > 0 });
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    if (this.speed > 0.2) { this.footT -= dt * this.speed; if (this.footT <= 0) { this.footT = this.charge ? 1.15 : 0.95; this.game.audio.play('k_step', { pos: V.set(this.pos.x, this.pos.y + 0.1, this.pos.z).clone(), vol: this.charge ? 1 : 0.75, ref: 3, rolloff: 0.9 }); const d = Math.hypot(this.pos.x - this.game.player.pos.x, this.pos.z - this.game.player.pos.z); if (d < 7) this.game.player.trauma = Math.min(0.45, Math.max(this.game.player.trauma, 0.3 - d * 0.035)); } }
    this.groanT -= dt; if (this.groanT <= 0) { this.groanT = 5 + this.rng.next() * 5; this._voice('koloss', 0.45); }
  }
  die(head) { super.die(head); this.game.story.fire('koloss:dead'); }
}

// Passende Klasse zum Typ
export function makeZombie(game, def) { return ZOMBIE_TYPES[def.type]?.boss ? new Koloss(game, def) : new Zombie(game, def); }
