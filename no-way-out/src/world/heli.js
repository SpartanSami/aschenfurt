// Transporthubschrauber: modellierter Rumpf, drehende Rotoren mit Bewegungsunschärfe, Suchscheinwerfer, Blinklichter.
// Fliegt auf einer Kurve aus Wegpunkten, neigt sich in Kurven und kann abstürzen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getMat, colorMat, emissiveMat, signMat } from '../render/materials.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export class Heli {
  constructor(level, o = {}) {
    this.level = level; this.game = level.game; const g = this.g = new THREE.Group(), body = this.body = new THREE.Group(); g.add(body); g.name = 'heli';
    const olive = colorMat(0x39402f, 0.62, 0.25), dark = getMat('metal_dark'), glass = colorMat(0x0a1014, 0.06, 0.6), add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
    // Rumpf aus Querschnitten (Nase bei +z)
    const secs = [[4.3, 0.12, 0.14, -0.35], [4.0, 0.62, 0.55, -0.25], [3.3, 0.95, 0.92, -0.05], [2.4, 1.1, 1.14, 0.08], [0.4, 1.12, 1.16, 0.1], [-1.8, 1.1, 1.12, 0.12], [-2.8, 0.8, 0.8, 0.32], [-4.2, 0.4, 0.42, 0.55], [-7.2, 0.2, 0.24, 0.72]], n = 20, pos = [], idx = [];
    secs.forEach(([z, w, h, y]) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.72; pos.push(Math.sign(c) * Math.abs(c) ** e * w, y + Math.sign(s) * Math.abs(s) ** e * h, z); } });
    for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals(); const om = olive.clone(); om.side = THREE.DoubleSide; add(hull, om);
    add(new RoundedBoxGeometry(1.72, 0.8, 0.95, 3, 0.2), glass, 0, 0.36, 3.15, 0.5); for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.08, 0.62, 0.8, 2, 0.04), glass, s * 1.02, 0.42, 2.5); add(new THREE.CylinderGeometry(0.34, 0.4, 2.6, 16), olive, s * 0.55, 1.28, -0.7, Math.PI / 2); add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 14), dark, s * 0.55, 1.28, -2.1, Math.PI / 2); add(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 14), getMat('rubber'), s * 1.15, -1.22, 1.6, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), dark, s * 1.0, -0.85, 1.6, 0, 0, s * 0.4); }
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 14), getMat('rubber'), 0, -0.6, -5.2, 0, 0, Math.PI / 2);
    // Offene Seitentür mit warmem Innenlicht
    for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(1.7, 1.35), emissiveMat(0xffb060, 0.55, 0x181008), s * 1.125, 0.05, 0.35, 0, s * Math.PI / 2); add(new THREE.BoxGeometry(0.05, 1.5, 1.7), olive, s * 1.17, 0.05, -1.35); add(new THREE.BoxGeometry(0.02, 0.34, 1.5), signMat('SANITÄT', { bg: '#39402f', fg: '#c9c9b8', w: 512, h: 116 }), s * 1.2, 0.35, -1.35); }
    add(new THREE.BoxGeometry(0.08, 1.7, 0.85), olive, 0, 1.35, -7.15, -0.35); add(new THREE.BoxGeometry(2.6, 0.06, 0.6), olive, 0, 0.8, -6.7);
    // Rotoren: Blätter plus unscharfe Scheibe
    const disc = (r) => new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float t; void main(){ float r = length(v) * 2.0, a = atan(v.y, v.x); float k = 0.5 + 0.5 * cos(a * 4.0 + t); gl_FragColor = vec4(vec3(0.03), (0.10 + 0.22 * pow(k, 6.0)) * smoothstep(1.0, 0.96, r) * smoothstep(0.03, 0.10, r)); }' }));
    add(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 12), dark, 0, 1.75, 0); const rot = this.rotor = new THREE.Group(); rot.position.set(0, 2.05, 0); body.add(rot); for (let i = 0; i < 4; i++) { const b = add(new THREE.BoxGeometry(0.3, 0.03, 6.4), dark, 0, 0, 0, 0, 0, 0, rot); b.geometry.translate(0, 0, 3.4); b.rotation.y = i * Math.PI / 2; } add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14), dark, 0, 0, 0, 0, 0, 0, rot);
    const d1 = this.disc = disc(6.7); d1.rotation.x = -Math.PI / 2; d1.position.y = 2.06; body.add(d1); const d2 = this.disc2 = disc(1.15); d2.rotation.y = Math.PI / 2; d2.position.set(0.16, 1.75, -7.25); body.add(d2);
    this.nav = [[1.15, 0.1, 1.2, 0x20ff50], [-1.15, 0.1, 1.2, 0xff2018], [0, 2.2, -7.3, 0xffffff]].map(([x, y, z, c]) => add(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), x, y, z));
    // Scheinwerferkegel
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 2.6, 1, 28, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying float y; varying vec3 n, e; void main(){ y = -position.y; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float y; varying vec3 n, e; uniform float k; void main(){ float a = pow(abs(dot(normalize(n), normalize(e))), 1.6); gl_FragColor = vec4(vec3(0.75, 0.85, 1.0) * a * pow(1.0 - y, 1.3) * 0.34 * k, 1.0); }' })); this.beam.frustumCulled = false; level.root.add(this.beam);
    this.spot = level._addLight({ x: 0, z: 0, y: 0, kind: 'none', mesh: 'none', color: 0xdce8ff, intensity: 34, range: 13, mode: 'steady', shaft: false, id: 'heli_spot' }); this.spot.on = false; this.spot.live = true;
    this.fire = level._addLight({ x: 0, z: 0, y: 0, kind: 'none', mesh: 'none', color: 0xff7a28, intensity: 0, range: 16, mode: 'fire', shaft: false, id: 'heli_fire' }); this.fire.on = false; this.fire.live = true;
    this.aim = null; this.path = null; this.bank = 0; this.tilt = 0; this.yaw = 0; this.spin = 0; this.vel = new THREE.Vector3(); this.on = true; g.visible = false; this.beam.visible = false; level.root.add(g);
    level.updaters.push((dt, t) => this.update(dt, t));
  }
  show(p, yaw = 0, aim = null) { this.g.visible = true; this.g.position.set(...p); this.yaw = yaw; this.aim = aim ? V(aim) : null; this.beam.visible = !!aim; this.spot.on = !!aim; this.vel.set(0, 0, 0); this.path = null; this.hover = V(p); }
  hide() { this.g.visible = false; this.beam.visible = false; this.spot.on = false; this.fire.on = false; this.path = null; this.hover = null; this.on = false; }
  // Kurvenflug in s Sekunden; yaw frei (folgt der Bewegung) oder fest
  fly(pts, s, o = {}) { this.hover = null; const c = new THREE.CatmullRomCurve3([this.g.position.clone(), ...pts.map(V)], false, 'centripetal'); return new Promise((res) => { this.path = { c, s, t: 0, res, ease: o.ease || 'both', face: o.face !== false }; }); }
  update(dt, time) {
    const g = this.g; if (!g.visible) return; const p0 = g.position.clone();
    if (this.path) { const a = this.path; a.t = Math.min(a.s, a.t + dt); let k = a.t / a.s; k = a.ease === 'in' ? k * k : a.ease === 'out' ? 1 - (1 - k) ** 2 : a.ease === 'both' ? k * k * (3 - 2 * k) : k; g.position.copy(a.c.getPoint(k)); if (a.t >= a.s) { this.path = null; this.hover = g.position.clone(); a.res(); } }
    else if (this.hover) g.position.set(this.hover.x + Math.sin(time * 0.7) * 0.25, this.hover.y + Math.sin(time * 1.1) * 0.18, this.hover.z + Math.cos(time * 0.6) * 0.25);
    if (dt > 0) this.vel.lerp(g.position.clone().sub(p0).divideScalar(dt), Math.min(1, dt * 3));
    const sp = Math.hypot(this.vel.x, this.vel.z); let dy = 0; if (this.path && this.path.face && sp > 1.5 && !this.spin) { const ty = Math.atan2(this.vel.x, this.vel.z); dy = Math.atan2(Math.sin(ty - this.yaw), Math.cos(ty - this.yaw)); this.yaw += dy * Math.min(1, dt * 1.6); }
    if (this.spin) this.yaw += this.spin * dt;
    this.bank += ((this.spin ? 0.45 : Math.max(-0.45, Math.min(0.45, -dy * 0.6))) - this.bank) * Math.min(1, dt * 2); this.tilt += ((this.spin ? 0.3 : Math.min(0.3, sp * 0.017)) - this.tilt) * Math.min(1, dt * 1.5);
    g.rotation.y = this.yaw; this.body.rotation.set(this.tilt + Math.sin(time * 1.7) * 0.015, 0, this.bank + Math.sin(time * 1.3) * 0.02);
    this.rotor.rotation.y += dt * 29; this.disc.material.uniforms.t.value += dt * 21; this.disc2.material.uniforms.t.value += dt * 33; this.nav[2].visible = (time * 1.6) % 1 < 0.12; for (const i of [0, 1]) this.nav[i].visible = (time * 0.9) % 1 < 0.7;
    if (this.aim && this.beam.visible) { const o = g.localToWorld(new THREE.Vector3(0, -1.0, 2.6)), d = this.aim.clone().sub(o), L = Math.min(60, d.length()); this.beam.position.copy(o); this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); this.beam.scale.set(L / 22, L, L / 22); this.spot.x = this.aim.x; this.spot.z = this.aim.z; this.spot.y = this.aim.y + 3.2; }
    if (this.fire.on) { this.fire.x = g.position.x; this.fire.y = g.position.y; this.fire.z = g.position.z; }
  }
}

// Ausgebranntes Wrack am Boden (statisch): Heck, Rumpfschale, Rotorblatt, Glut
export function heliWreck(level, x, y, z, yaw) {
  const g = new THREE.Group(), burnt = colorMat(0x14120f, 0.85, 0.3), add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.set(rx, ry, rz); g.add(o); };
  add(new THREE.SphereGeometry(1.35, 18, 12, 0, 6.3, 0, 1.9), burnt, 0, 0.5, 1.2, 0.5, 0, 0.5); add(new THREE.CylinderGeometry(1.1, 0.75, 3.2, 14, 3, true), burnt, 0.2, 0.7, -0.9, Math.PI / 2, 0, 0.5); add(new THREE.CylinderGeometry(0.4, 0.16, 4.6, 12), burnt, 1.6, 1.0, -4.0, Math.PI / 2 - 0.16, 0, -0.42); add(new THREE.BoxGeometry(0.08, 1.7, 0.85), burnt, 2.5, 1.7, -6.0, -0.35, 0, 0.3); add(new THREE.BoxGeometry(0.3, 0.05, 6.0), burnt, -2.0, 0.55, 0.6, 0.16, 0.8, 0); add(new THREE.BoxGeometry(0.3, 0.05, 3.4), burnt, 2.4, 0.12, 2.4, 0, -0.9, 0.05); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 2 + (i % 5) * 0.8; add(new THREE.BoxGeometry(0.3 + (i % 3) * 0.2, 0.05, 0.25), burnt, Math.cos(a) * r, 0.05, Math.sin(a) * r, (i % 4) * 0.2, a, 0.1); }
  g.position.set(x, y, z); g.rotation.y = yaw; g.userData.always = true; level.root.add(g); return g;
}
