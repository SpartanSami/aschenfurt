// First-Person-Viewmodel: Samis Hände (Modelle in fphands.js), das Smartphone mit echtem Bildschirm als Textur
// (dient aufrecht gehalten als Taschenlampe), die Glock mit beweglichem Schlitten, Magazinwechsel und Patronenhülsen
// sowie kurze Interaktionsanimationen (Greifen, Klettern, Verbinden, Werfen, Stechen, Abwehren).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp, clamp } from '../core/rng.js';
import { makeItemMesh } from '../world/items.js';
import { buildArm, buildGlock, skinMaterial, sleeveMaterial } from './fphands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// Handmodell (Finger −Z, Handfläche −Y, Daumen −X bzw. +X links) über seine Achsen in Stellung bringen
function orient(o, x, y, z, px, py, pz) { o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x).normalize(), V(...y).normalize(), V(...z).normalize())); o.position.set(px, py, pz); return o; }

// Kleine Umgebung für Spiegelungen auf Metall, Glas und Haut (dunkler Raum mit Deckenlicht und Seitenlicht)
function studioEnv(renderer) {
  const s = new THREE.Scene(), c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, '#5a6470'); g.addColorStop(0.45, '#20262c'); g.addColorStop(0.55, '#15181b'); g.addColorStop(1, '#070809'); x.fillStyle = g; x.fillRect(0, 0, 64, 32);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; s.background = t;
  const lamp = (w, h, px, py, pz, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i * 0.97, i * 0.9), side: THREE.DoubleSide })); m.position.set(px, py, pz); m.lookAt(0, 0, 0); s.add(m); };
  lamp(3, 1.2, 0.5, 4, -1, 7); lamp(0.8, 3, -4, 1, 1.5, 2.6); lamp(0.8, 3, 4, 0.5, 2, 1.6);
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.03); p.dispose(); t.dispose(); return rt.texture;
}

export class Hands {
  constructor(game, phoneCanvas) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
    try { this.scene.environment = studioEnv(game.renderer.r); } catch (e) { console.warn('Umgebungslicht der Hände nicht verfügbar', e.message); }
    this.amb = new THREE.HemisphereLight(0xdfe8f2, 0x3b342c, 0.3); this.scene.add(this.amb);
    this.key = new THREE.DirectionalLight(0xfff6ea, 0.6); this.key.position.set(0.5, 1, 0.35); this.scene.add(this.key);
    this.flash = new THREE.PointLight(0xfff4e8, 0, 1.4, 2); this.scene.add(this.flash);        // Streulicht der Lampe
    this.muzzle = new THREE.PointLight(0xffb45a, 0, 1.6, 2); this.scene.add(this.muzzle);

    const step = { low: 0.005, medium: 0.0043 }[game.settings?.quality] || 0.0037;
    const mats = this.mats = { skin: skinMaterial(), sleeve: sleeveMaterial(0x8fb0c4) };
    // Linke Hand mit Telefon: Handfläche zum Betrachter, Finger schräg nach rechts oben um die Kante, Unterarm von unten
    this.left = new THREE.Group(); this.scene.add(this.left);
    this.lPhone = new THREE.Group(); this.left.add(this.lPhone);
    this.lPhone.add(orient(buildArm('phone', -1, mats, step), [-0.66, 0.75, 0], [0, 0, -1], [-0.75, -0.66, 0], 0, 0, 0));
    this.phone = this._buildPhone(phoneCanvas); this.phone.position.set(0.029, 0.072, 0.0285); this.lPhone.add(this.phone);
    // Linke Hand frei bzw. stützend an der Waffe
    this.lOpen = buildArm('open', -1, mats, step); this.left.add(this.lOpen);
    this.lSupport = new THREE.Group(); this.lSupport.add(orient(buildArm('support', -1, mats, step), [0, 0.985, -0.17], [-1, 0, 0], [0, 0.17, 0.985], -0.041, -0.012, 0.056)); this.scene.add(this.lSupport);

    // Rechte Hand: offen, Faust (um einen Griff) und Pistolengriff
    this.right = new THREE.Group(); this.scene.add(this.right);
    this.rOpen = buildArm('open', 1, mats, step); this.right.add(this.rOpen);
    this.rCup = buildArm('cup', 1, mats, step); this.right.add(this.rCup);
    this.rFist = new THREE.Group(); this.rFist.add(buildArm('fist', 1, mats, step)); this.right.add(this.rFist);
    this.rGun = new THREE.Group(); this.right.add(this.rGun);
    this.rGun.add(orient(buildArm('gun', 1, mats, step), [0, -0.955, 0.295], [1, 0, 0], [0, 0.295, 0.955], 0.031, 0.006, 0.078));
    this.gun = buildGlock(); this.rGun.add(this.gun);
    this.carryMesh = null;
    this.healMesh = null;
    // Verband: Rolle in der rechten Hand, Lagen legen sich nacheinander um die linke Hand
    const gauze = new THREE.MeshStandardMaterial({ color: 0xd9d4c6, roughness: 0.95, side: THREE.DoubleSide }), wg = new THREE.CylinderGeometry(1, 1.02, 0.021, 22, 1, true); wg.rotateX(Math.PI / 2);
    this.wraps = [-0.028, -0.014, 0, 0.015, 0.03].map((z, i) => { const m = new THREE.Mesh(wg, gauze); m.scale.set(0.0475 - i * 0.0034, 0.0265 - i * 0.0006, 1); m.position.set(0, -0.0035, z); m.rotation.set(0.12 * (i % 2 ? 1 : -1), 0.1 * (i % 2 ? -1 : 1), 0); m.visible = false; this.lOpen.add(m); return m; });
    this.roll = new THREE.Group(); const rm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 20), gauze); rm.rotation.z = Math.PI / 2; this.roll.add(rm); const core = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.0508, 12), new THREE.MeshStandardMaterial({ color: 0x6d675a, roughness: 1 })); core.rotation.z = Math.PI / 2; this.roll.add(core); this.roll.position.set(-0.004, -0.05, -0.052);
    this.shotT = 0; this.slideT = 0;
    // Ausgeworfene Hülsen
    const brass = new THREE.MeshStandardMaterial({ color: 0xc79a4a, roughness: 0.28, metalness: 0.95 }), cg = new THREE.CylinderGeometry(0.0046, 0.0048, 0.019, 10);
    this.casings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(cg, brass); m.visible = false; m.userData = { v: V(0, 0, 0), t: 0, w: V(0, 0, 0) }; this.scene.add(m); return m; });
    this._ci = 0;

    this.leftPose = V(-0.22, -0.42, -0.3);
    this.rightPose = V(0.25, -0.5, -0.32);
    this.anim = null; this.animT = 0;
    this.flashlightOn = false;
    this.time = 0; this.supportT = 0; this.lagX = 0; this.lagY = 0; this.lastYaw = 0; this.lastPitch = 0;
    this.visibleLeft = 0; this.visibleRight = 0;
    this.left.visible = this.right.visible = this.lSupport.visible = false;
  }

  _buildPhone(canvas) {
    const g = new THREE.Group();
    const frame = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.3, metalness: 0.9 }), black = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.12, metalness: 0.1 });
    g.add(new THREE.Mesh(new RoundedBoxGeometry(0.0745, 0.1525, 0.0088, 4, 0.0042), frame));
    const glass = new THREE.Mesh(new RoundedBoxGeometry(0.0715, 0.1495, 0.0012, 3, 0.0006), black); glass.position.z = 0.0041; g.add(glass);
    this.screenTex = new THREE.CanvasTexture(canvas); this.screenTex.colorSpace = THREE.SRGBColorSpace; this.screenTex.anisotropy = 8;
    // Bildschirm mit runden Ecken
    const w = 0.0344, h = 0.0725, r = 0.006, s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const sg = new THREE.ShapeGeometry(s, 5), sp = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < sp.count; i++) uv.setXY(i, sp.getX(i) / (2 * w) + 0.5, sp.getY(i) / (2 * h) + 0.5);
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false });
    this.screenMesh = new THREE.Mesh(sg, this.screenMat); this.screenMesh.position.z = 0.0049; g.add(this.screenMesh);
    for (const [y, l] of [[0.03, 0.016], [0.008, 0.026]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.0014, l, 0.003, 2, 0.0006), frame); b.position.set(0.0374, y, 0); g.add(b); }
    // Kamerainsel und Blitz-LED auf der Rückseite
    const isl = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.03, 0.003, 3, 0.0014), black); isl.position.set(0.018, 0.056, -0.0052); g.add(isl);
    this.led = new THREE.Mesh(new THREE.CircleGeometry(0.0034, 14), new THREE.MeshBasicMaterial({ color: 0x222222, toneMapped: false })); this.led.rotation.y = Math.PI; this.led.position.set(0.012, 0.062, -0.0069); g.add(this.led);
    // Lichthof der eingeschalteten LED: sichtbar als Schein an der Oberkante
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0xfff1dd, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.halo.scale.setScalar(0.15); this.halo.position.set(0.012, 0.07, -0.03); g.add(this.halo);
    return g;
  }

  setSleeve(hex) { this.mats.sleeve.color.setHex(hex); }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  reach() { this.anim = 'reach'; this.animT = 0; }
  vault() { this.anim = 'vault'; this.animT = 0; }
  _hold(mesh) { if (this.healMesh) this.right.remove(this.healMesh); this.healMesh = mesh; if (mesh) this.right.add(mesh); }
  heal(type) {
    this.anim = 'heal'; this.animT = 0; this._healPills = type === 'pills';
    if (this._healPills) { const m = makeItemMesh('pills'); m.scale.setScalar(0.8); m.position.set(-0.004, -0.075, -0.052); this._hold(m); } else this._hold(this.roll);
  }
  cancel() { this.anim = null; this._hold(null); for (const w of this.wraps) w.visible = false; }
  // Skalpell: ausholen und zustechen (Klinge zeigt nach vorn, Griff in der Faust)
  stab() {
    this.cancel(); this.anim = 'stab'; this.animT = 0;
    const m = makeItemMesh('scalpel'); m.children[m.children.length - 1].visible = false;   // ohne Tuch
    m.scale.setScalar(1.5); m.position.set(-0.012, -0.026, -0.085); m.rotation.set(0.12, 0, 0); this._hold(m);
  }
  throw() { this.anim = 'throw'; this.animT = 0; }
  push() { this.anim = 'push'; this.animT = 0; }
  shoot() {
    this.shotT = 0.055; this.slideT = 0.11;
    const c = this.casings[this._ci++ % this.casings.length], d = c.userData;
    this.gun.updateWorldMatrix(true, false); c.position.set(0.012, 0.072, -0.05).applyMatrix4(this.gun.matrixWorld);
    d.v.set(0.75 + Math.random() * 0.35, 0.95 + Math.random() * 0.3, 0.25 + Math.random() * 0.25); d.w.set(9 + Math.random() * 14, Math.random() * 16, 12); d.t = 0.7; c.visible = true;
  }
  setFlashlight(on) { this.flashlightOn = on; this.led.material.color.setHex(on ? 0xffffff : 0x222222); }
  setCarry(type) {
    if (this.carryMesh) { this.right.remove(this.carryMesh); this.carryMesh = null; }
    if (type) { 
      // aufrecht in der Hand: Längsachse von der Kleinfinger- zur Daumenseite
      this.carryMesh = makeItemMesh(type); const box = new THREE.Box3().setFromObject(this.carryMesh), h = Math.max(0.02, box.max.y); this.carryMesh.rotation.z = Math.PI / 2; this.carryMesh.position.set(Math.min(h * 0.4, 0.075), -0.05, -0.052); this.right.add(this.carryMesh);
    }
  }

  update(dt) {
    const game = this.game, p = game.player, w = game.weapon;
    this.time += dt;
    const phoneOpen = game.phone.isOpen();
    const call = game.phone.inCall;
    const hidden = p.mode === 'hidden' || p.mode === 'hideMove';
    // Träge Nachführung beim Umsehen (klein gehalten, damit nichts schwankt)
    let dy = p.yaw - this.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = p.pitch - this.lastPitch; this.lastYaw = p.yaw; this.lastPitch = p.pitch;
    this.lagX = damp(clamp(this.lagX + dy * 0.05, -0.016, 0.016), 0, 9, dt); this.lagY = damp(clamp(this.lagY - dp * 0.05, -0.012, 0.012), 0, 9, dt);
    // Telefonhaltung
    let lt, lr;
    // Geöffnet kommt das Telefon ganz ins Bild und so nah, dass alles lesbar ist
    if (phoneOpen) { lt = V(-0.088, -0.0745, -0.207); lr = [-0.03, 0.1, 0.012]; }
    else if (call) { lt = V(-0.225, -0.245, -0.38); lr = [-0.12, 0.42, 0.1]; }
    else if (this.flashlightOn) { lt = V(-0.212, -0.248, -0.44); lr = [-0.4, 0.3, 0.12]; }
    else { lt = V(-0.27, -0.5, -0.36); lr = [-0.9, 0.2, 0.1]; }
    const showLeft = phoneOpen || call || this.flashlightOn;
    this.visibleLeft = damp(this.visibleLeft, showLeft ? 1 : 0, 9, dt);
    const lowered = 1 - this.visibleLeft;
    const bobAmp = clamp(p.bobAmt, 0, 2) * 0.006;
    const bx = Math.sin(p.bobT) * bobAmp + this.lagX, by = Math.abs(Math.sin(p.bobT)) * bobAmp * 1.4 - this.lagY;
    const breathe = Math.sin(this.time * 1.2) * 0.003 * (1 + p.injury * 3);
    this.leftPose.lerp(lt, 1 - Math.exp(-10 * dt));
    this.left.position.set(this.leftPose.x + bx, this.leftPose.y - by - lowered * 0.25 + breathe, this.leftPose.z);
    this.left.rotation.set(damp(this.left.rotation.x, lr[0], 10, dt), damp(this.left.rotation.y, lr[1], 10, dt), damp(this.left.rotation.z, lr[2], 10, dt));
    this.left.visible = this.visibleLeft > 0.02 && !(hidden && !showLeft);
    this.lPhone.visible = true; this.lOpen.visible = false;
    this.screenTex.needsUpdate = game.phone.dirtyTex || false;
    game.phone.dirtyTex = false;
    // Als Taschenlampe ist der Bildschirm abgedunkelt, damit er nicht blendet
    const dim = phoneOpen ? 1.5 : call ? 1.1 : 0.34; this._dim = damp(this._dim ?? 1, dim, 8, dt); this.screenMat.color.setScalar(this._dim);
    this.halo.material.opacity = damp(this.halo.material.opacity, this.flashlightOn && !phoneOpen ? 0.5 : 0, 12, dt);
    const freeLeft = (x, y, z, rx, ry = 0, rz = 0) => { this.left.position.set(x, y, z); this.left.rotation.set(rx, ry, rz); this.left.visible = true; this.lPhone.visible = false; this.lOpen.visible = true; };

    // Rechte Hand: Animationen (rt Position, rr Drehung, grip = Handform)
    let rt = V(0.24, -0.62, -0.36), rr = [-0.6, 0, 0], show = false, grip = 'open';
    if (this.carryMesh) { rt.set(0.19, -0.165, -0.4); rr = [0.12, 0.22, -1.36]; show = true; grip = 'cup'; }
    if (this.anim) {
      this.animT += dt;
      const a = this.anim, t = this.animT;
      if (a === 'reach') { const k = Math.sin(clamp(t / 0.42, 0, 1) * Math.PI); rt.set(0.15, -0.25 + k * 0.05, -0.34 - k * 0.2); rr = [0.12, 0.12, -0.5]; show = true; if (t > 0.42) this.anim = null; }
      else if (a === 'vault') { const k = Math.sin(clamp(t / 0.6, 0, 1) * Math.PI); rt.set(0.17, -0.26 - k * 0.1, -0.42); rr = [0.15 + 0.4 * k, 0.15, 0]; show = true; freeLeft(-0.17, -0.26 - k * 0.1, -0.42, 0.15 + 0.4 * k, -0.15); if (t > 0.6) this.anim = null; }
      else if (a === 'heal') {
        const T = p.heal?.dur || 2.2, u = clamp(t / T, 0, 1); grip = 'cup'; show = true;
        if (this._healPills) { const k = ease(t / 0.55) * (1 - ease((u - 0.72) / 0.2)); rt.set(0.15 - 0.09 * k, -0.24 + 0.13 * k, -0.4 + 0.12 * k); rr = [0.2 + 0.7 * k, 0.3, -1.1 + 0.4 * k]; }
        else {
          // rechte Hand führt die Rolle um die linke Hand; mit jeder Umrundung liegt eine Lage mehr
          const q = u * Math.PI * 2 * 5; rt.set(0.075 - u * 0.05, -0.135 + Math.sin(q) * 0.05, -0.365 + Math.cos(q) * 0.055); rr = [0.25, 0.95, -0.35 + Math.sin(q) * 0.25];
          freeLeft(-0.075, -0.13 + Math.sin(q) * 0.004, -0.37, 0.16, -1.02, 0.5 + Math.sin(q * 0.5) * 0.05);
          this.wraps.forEach((m, i) => { m.visible = u * 5.2 > i + 0.7; });
        }
        if (!p.heal) this.cancel();
      }
      else if (a === 'stab') {
        const w0 = ease(t / 0.38), k = ease((t - 0.38) / 0.13), back = ease((t - 0.62) / 0.35); grip = 'fist';
        rt.set(0.2 - 0.12 * k, -0.17 + 0.06 * w0 - 0.05 * k - 0.35 * back, -0.32 - 0.2 * k + 0.09 * w0 * (1 - k)); rr = [0.4 * w0 * (1 - k) - 0.12 * k, 0.2 + 0.22 * k, -0.55]; show = true;
        freeLeft(-0.13 + 0.03 * w0, -0.2 - 0.3 * (1 - w0) - 0.35 * back, -0.36 - 0.06 * w0, 0.35, -0.35, 0.45);
        if (t > 0.98) this.cancel();
      }
      else if (a === 'throw') { const k = ease(t / 0.35); rt.set(0.22 - k * 0.1, -0.14 - k * 0.3, -0.33 - k * 0.22); rr = [0.7 - k * 1.2, 0.1, -0.4]; show = true; if (t > 0.35) this.anim = null; }
      else if (a === 'push') { const k = Math.sin(clamp(t / 0.35, 0, 1) * Math.PI); rt.set(0.13, -0.2, -0.32 - k * 0.24); rr = [1.05, 0.12, 0]; show = true; freeLeft(-0.13, -0.2, -0.32 - k * 0.24, 1.05, -0.12); if (t > 0.35) this.anim = null; }
    } else if (this.healMesh) this._hold(null);

    // Glock: bereit, zielen, nachladen, Rückstoß
    const gunOn = !!(w && w.drawn && !this.carryMesh && !this.anim && p.mode === 'normal');
    let sup = false, rel = 0;
    if (gunOn) {
      const a = ease(w.aimT); grip = 'gun';
      // Hüfte: leicht seitlich, damit das Profil der Waffe sichtbar ist – Zielen: Kimme und Korn knapp unter der Bildmitte
      rt.set(0.155 * (1 - a), -0.155 + a * 0.066, -0.4 + a * 0.02); rr = [0.05 * (1 - a), 0.17 * (1 - a), 0.05 * (1 - a)];
      if (w.reloading) {
        // Magazin fällt heraus, linke Hand schiebt ein neues ein, Schlitten schnellt vor
        rel = clamp(1 - w.reloadT / 1.5, 0, 1); const tilt = ease(rel / 0.18) * (1 - ease((rel - 0.82) / 0.18));
        rt.set(0.12 - 0.045 * tilt, -0.15 + 0.085 * tilt + (rel > 0.6 && rel < 0.68 ? 0.009 : 0), -0.38); rr = [0.3 * tilt, 0.17 + 0.28 * tilt, 0.05 - 0.34 * tilt];
      }
      rt.z += w.kick * 0.045; rt.y += w.kick * 0.008; rr[0] += w.kick * 0.24;
      sup = !this.flashlightOn && !phoneOpen && !call;
      show = true;
    }
    this._pickHand(grip);
    this.gun.visible = gunOn;
    const mag = this.gun.userData.mag, slide = this.gun.userData.slide;
    if (rel > 0 && rel < 1) { const out = ease((rel - 0.12) / 0.16), inn = ease((rel - 0.42) / 0.2); mag.position.set(0, -0.22 * (rel < 0.4 ? out : 1 - inn), 0.05 * (rel < 0.4 ? out : 1 - inn)); mag.visible = !(rel > 0.29 && rel < 0.42); } else { mag.position.set(0, 0, 0); mag.visible = true; }
    this.slideT = Math.max(0, this.slideT - dt);
    const locked = gunOn && ((w.mag === 0 && !w.reloading) || (w.reloading && this._wasEmpty && rel < 0.78)); if (gunOn && !w.reloading) this._wasEmpty = w.mag === 0;
    const sl = locked ? 0.034 : this.slideT > 0 ? 0.036 * Math.sin(clamp(this.slideT / 0.11, 0, 1) * Math.PI) : 0; slide.position.z = locked ? damp(slide.position.z, sl, 60, dt) : sl;
    this.shotT = Math.max(0, this.shotT - dt);
    const fl = this.gun.userData.flash; fl.visible = this.shotT > 0; this.muzzle.intensity = this.shotT > 0 ? 1.6 : 0;
    if (this.shotT > 0) { fl.rotation.z = Math.random() * 3; fl.scale.setScalar(0.75 + Math.random() * 0.5); this.muzzle.position.copy(this.right.position).add(V(0, 0.08, -0.22)); }
    if (p.mode === 'grabbed') { const k = 0.5 + 0.5 * Math.sin(this.time * 18); rt.set(0.13, -0.17, -0.31 - k * 0.06); rr = [1.0, 0.25, 0.1]; show = true; freeLeft(-0.13, -0.17, -0.31 - (1 - k) * 0.06, 1.0, -0.25, -0.1); }
    this.visibleRight = damp(this.visibleRight, show ? 1 : 0, 12, dt);
    this.rightPose.lerp(rt, 1 - Math.exp(-14 * dt));
    this.right.position.set(this.rightPose.x + bx * (1 - (w?.aimT || 0) * 0.7), this.rightPose.y - by * (1 - (w?.aimT || 0) * 0.7) - (1 - this.visibleRight) * 0.3 + breathe * 0.6, this.rightPose.z);
    this.right.rotation.set(damp(this.right.rotation.x, rr[0], 16, dt), damp(this.right.rotation.y, rr[1], 16, dt), damp(this.right.rotation.z, rr[2], 16, dt));
    this.right.visible = this.visibleRight > 0.02;
    // Zweite Hand stützt die Waffe, solange sie nicht die Lampe hält; beim Nachladen führt sie das Magazin
    this.supportT = damp(this.supportT, sup ? 1 : 0, 11, dt);
    this.lSupport.visible = this.supportT > 0.03 && gunOn;
    if (this.lSupport.visible) {
      const away = rel > 0 && rel < 1 ? ease(rel / 0.12) * (1 - ease((rel - 0.66) / 0.16)) : 0, low = 1 - this.supportT, m = rel > 0 && rel < 0.4 ? ease((rel - 0.12) / 0.16) : 1 - ease((rel - 0.42) / 0.2);
      this.lSupport.position.copy(this.right.position); this.lSupport.quaternion.copy(this.right.quaternion);
      this.lSupport.translateX(-0.1 * low - 0.012 * away); this.lSupport.translateY(-0.24 * low - away * (0.055 + 0.2 * m)); this.lSupport.translateZ(0.05 * low + away * 0.045 * m);
    }
    // Hülsen
    for (const c of this.casings) if (c.visible) { const d = c.userData; d.t -= dt; d.v.y -= 6.5 * dt; c.position.addScaledVector(d.v, dt); c.rotation.x += d.w.x * dt; c.rotation.y += d.w.y * dt; c.rotation.z += d.w.z * dt; if (d.t <= 0) c.visible = false; }

    // Hände und Waffe stehen im Licht des Raums: Farbe, Stärke und Richtung der nächsten Lampen
    const L = this._L || (this._L = { t: 0, s: { level: 0.4, r: 1, g: 1, b: 1, x: 0, y: 1, z: 0 }, lvl: 0.4, col: new THREE.Color(1, 1, 1), tc: new THREE.Color(), dir: V(0, 1, 0), td: V(0, 1, 0) });
    if ((L.t -= dt) <= 0 && game.level) { L.t = 0.12; game.level.lights.sampleAt(p.pos.x, p.pos.y + 1.4, p.pos.z, L.s); }
    const k = 1 - Math.exp(-9 * dt), cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), q = L.s;
    L.lvl += (q.level - L.lvl) * k; L.col.lerp(L.tc.setRGB(q.r, q.g, q.b), k); L.dir.lerp(L.td.set(q.x * cy - q.z * sy, Math.max(0.25, q.y), q.x * sy + q.z * cy), k);
    const lvl = L.lvl;
    this.key.color.copy(L.col).lerp(L.tc.setRGB(1, 0.97, 0.92), 0.12); this.key.position.copy(L.dir).add(L.td.set(0, 0.25, 0.3)); this.key.intensity = 0.1 + lvl * 1.7;
    this.amb.color.copy(L.col).lerp(L.tc.setRGB(0.82, 0.9, 1), 0.45); this.amb.intensity = 0.16 + lvl * 0.7;
    this.scene.environmentIntensity = 0.16 + lvl * 0.5;
    this.flash.intensity = damp(this.flash.intensity, this.flashlightOn ? 0.075 : 0, 14, dt);
    this.flash.position.set(this.left.position.x + 0.12, this.left.position.y + 0.17, this.left.position.z - 0.16);
  }
  _pickHand(grip) { this.rOpen.visible = grip === 'open'; this.rFist.visible = grip === 'fist'; this.rCup.visible = grip === 'cup'; this.rGun.visible = grip === 'gun'; }
}

let HT = null;
function haloTex() {
  if (HT) return HT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,250,240,.55)'); g.addColorStop(0.45, 'rgba(255,240,220,.12)'); g.addColorStop(1, 'rgba(255,235,210,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  HT = new THREE.CanvasTexture(c); return HT;
}
