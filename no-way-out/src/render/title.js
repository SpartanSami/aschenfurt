// Titelbild am PC: Sami steht im Regen auf einem Dach, vor ihm der Fluss und die brennende Stadt. Eine kleine eigene Szene aus
// dem Himmel des Spiels (skyline.js), ein paar Umrissen und einer Figur. Sie erscheint erst, wenn ihre Shader übersetzt sind;
// bis dahin – und auf Touch-Geräten oder sehr langsamen Rechnern dauerhaft – bleibt der schlichte dunkle Hintergrund.
import * as THREE from 'three';
import { cityDome, setCity, CITY } from '../world/skyline.js';
import { Humanoid } from '../ai/humanoid.js';

const Y = 27;   // Höhe des Dachs über der Straße

function rainLines() {
  const n = 900, pos = new Float32Array(n * 6), base = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 24, z = -13 + Math.random() * 15.5, y = Math.random() * 12, v = 10 + Math.random() * 4, l = 0.22 + Math.random() * 0.25;
    pos.set([x, 0, z, x + 0.03, l, z], i * 6); base.set([y, v, y, v], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('fall', new THREE.BufferAttribute(base, 2));
  const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uFlash: CITY.uFlash }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 fall; uniform float uT; varying float vA; void main(){ vec3 p = position; p.y += ${(Y - 5).toFixed(1)} + mod(fall.x - uT * fall.y, 12.0); vec4 v = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.6, 2.2, -v.z) * smoothstep(17.0, 6.0, -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'uniform float uFlash; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.55, 0.62, 0.75) * (0.5 + uFlash * 2.0), 0.17 * vA); }' });
  const r = new THREE.LineSegments(g, m); r.frustumCulled = false; r.renderOrder = 70; return r;
}

export class TitleScene {
  constructor(game) { this.game = game; this.t = 20; this.on = false; this.ready = false; this.off = false; this.next = 4; this.flash = 0; this.slow = 0; }

  _build() {
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.FogExp2(0x15161c, 0.012);
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);
    this.dome = cityDome(this.game.settings.quality); s.add(this.dome);
    const dark = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.62, metalness: 0.05 }), steel = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.35, metalness: 0.6 });
    const add = (geo, x, y, z, m = dark, ry = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, Y + y, z); q.rotation.y = ry; s.add(q); return q; }, box = (w, h, d, ...r) => add(new THREE.BoxGeometry(w, h, d), ...r), rod = (r0, h, ...r) => add(new THREE.CylinderGeometry(r0, r0, h, 10), ...r);
    const roof = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.5, metalness: 0 });
    box(70, 0.3, 11, 0, -0.15, 3.1, roof);                                             // Dach
    box(70, 0.16, 0.26, 0, 0.08, -2.25);                                          // Dachkante mit Geländer, darunter der Fluss
    for (let x = -12.6; x < 14; x += 1.8) rod(0.022, 1.0, x, 0.6, -2.25, steel); for (const y of [0.6, 1.1]) add(new THREE.CylinderGeometry(0.017, 0.017, 70, 6).rotateZ(Math.PI / 2), 0, y, -2.25, steel);
    box(1.9, 1.15, 1.3, 5.1, 0.575, -0.7, dark, 0.16); box(1.98, 0.07, 1.38, 5.1, 1.18, -0.7, steel, 0.16);   // Lüftungskasten
    rod(0.24, 0.5, 4.75, 1.42, -0.72, steel); add(new THREE.ConeGeometry(0.36, 0.2, 14), 4.75, 1.78, -0.72, steel);
    rod(0.035, 6.4, 7.3, 3.2, -1.5, steel); for (const [y, w] of [[5.9, 1.5], [5.45, 1.15], [5.0, 0.8]]) add(new THREE.CylinderGeometry(0.014, 0.014, w, 6).rotateZ(Math.PI / 2), 7.3, y, -1.5, steel, 0.5);   // Antenne
    // Sami, vom Feuer der Stadt umrissen
    const f = this.sami = new Humanoid({ outfit: 'sami', skin: 'human2', hair: 0x14100d, hairStyle: 'short', seed: 2, limp: 0 });
    f.root.position.set(1.85, Y, -1.35); f.root.rotation.y = -0.3; s.add(f.root);
    const cloth = f.shL.children[0].material, cap = new THREE.SphereGeometry(0.088, 18, 12); cap.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap.attributes.position.count * 3).fill(1), 3));
    for (const k of [-1, 1]) { const q = new THREE.Mesh(cap, cloth); q.scale.set(1.5, 0.78, 0.95); q.position.set(k * 0.122, 0.436, 0); q.rotation.z = -k * 0.42; f.spine.add(q); }   // runde Schultern
    const gun = new THREE.Group(), part = (w, h, d, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel); q.position.set(x, y, z); gun.add(q); }; part(0.026, 0.034, 0.18, 0, 0.05, -0.06); part(0.026, 0.11, 0.045, 0, 0, 0.015); gun.position.set(-0.012, -0.335, -0.045); gun.rotation.x = -1.35; gun.scale.setScalar(1.15); f.elR.add(gun);
    s.add(this.hemi = new THREE.HemisphereLight(0x36445c, 0x0c0a08, 0.7));
    const L = (hex, i, x, y, z) => { const l = new THREE.DirectionalLight(hex, i); l.position.set(x, y, z); s.add(l); return l; };
    this.glow = L(0xff7a2e, 1.7, 6, 5.5, -10); L(0xff8a40, 0.9, -9, 3.4, -8); L(0x6f86b8, 0.35, -3, 6, 6);
    this.rain = rainLines(); s.add(this.rain);
  }

  // Baut die Szene und lässt die Grafikkarte die Shader nebenbei übersetzen, damit das Menü sofort bedienbar bleibt
  async prepare() {
    try {
      this._build(); this._pose(0); const R = this.game.renderer;
      this.ready = await R.compiled(R.compile([this.scene, this.camera]), 20000) === 0;
    } catch (e) { console.warn('Titelbild entfällt', e); this.off = true; }
  }

  _enter() {
    this.on = true; this.slow = 0; this.n = 0;
    setCity({ street: 0, dim: 1.15, river: [-158, -34], hole: [-60, -34, 60, 40], cx: 0, cz: 0, fires: [[2.70, 205, 1], [3.62, 250, 0.8], [3.12, 330, 0.7]], beam: [2.92, 300] });
    const u = this.game.renderer.fx; u.uFade.value = 0; u.uInjury.value = 0; u.uDamage.value = 0; u.uCam.value = 0; u.uBlur.value = 0; u.uTint.value.set(1, 1, 1);
    document.body.classList.add('title-live');
  }
  _leave() { this.on = false; this.game.renderer.fx.uDrops.value = 0; this.game.audio.stopLoop('titel_regen', 0.8); document.body.classList.remove('title-live'); }

  _pose(dt) {
    const c = this.camera, t = this.t, calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
    // sehr langsame, kleine Kamerafahrt
    c.position.set(Math.sin(t * 0.05) * 0.25 * calm, Y + 1.95 + Math.sin(t * 0.037) * 0.05 * calm, 5.4); c.rotation.set(0.002, -0.055 + Math.sin(t * 0.043) * 0.018 * calm, 0, 'YXZ');
    const a = window.innerWidth / window.innerHeight; if (Math.abs(c.aspect - a) > 1e-3) { c.aspect = a; c.updateProjectionMatrix(); }
    c.updateMatrixWorld(); const f = this.sami; f.lookYaw = Math.sin(t * 0.11) * 0.25; f.update(dt, {});
    // Haltung: Gewicht auf einem Bein, Waffe gesenkt
    f.shL.rotation.set(0.04, 0, -0.09); f.shR.rotation.set(0.07, 0, 0.12); f.elL.rotation.set(0.16, 0, 0); f.elR.rotation.set(0.24, 0, 0); f.hipL.rotation.set(0, 0, -0.05); f.hipR.rotation.set(0.1, 0, 0.055); f.knL.rotation.set(-0.02, 0, 0); f.knR.rotation.set(-0.16, 0, 0); f.spine.rotation.z = 0.02;
  }

  // Jedes Bild aus der Hauptschleife: schaltet sich mit dem Hauptmenü ein und aus. Liefert true, solange das Titelbild zu sehen ist.
  tick(dt, menu) {
    const want = menu && this.ready && !this.off; if (want !== this.on) { if (want) this._enter(); else this._leave(); }
    if (!this.on) return false;
    // Schafft der Rechner das nicht flüssig, bleibt es beim schlichten Hintergrund
    if (++this.n > 5) { this.slow = this.slow * 0.9 + dt * 0.1; if (this.n > 25 && this.slow > 0.075) { this.off = true; this._leave(); return false; } }
    this.t += dt; const g = this.game, au = g.audio; this._pose(dt);
    CITY.uTime.value = this.t; CITY.uPix.value = 2 * Math.tan(this.camera.fov * Math.PI / 360) / (g.renderer.r.domElement.height || 720); this.rain.material.uniforms.uT.value = this.t;
    if ((this.next -= dt) <= 0) { this.next = 14 + Math.random() * 16; this.flash = 0.45 + Math.random() * 0.4; if (au.ready) setTimeout(() => this.on && au.play('thunder', { vol: 0.35, bus: 'amb' }), 900 + Math.random() * 1500); }
    this.flash = Math.max(0, this.flash - dt * 1.3); CITY.uFlash.value = this.flash * (g.settings.calmLights ? 0.3 : 1); this.hemi.intensity = 0.7 + CITY.uFlash.value * 2.2;
    this.glow.intensity = 1.6 + 0.35 * Math.sin(this.t * 7) * Math.sin(this.t * 11.3);
    g.renderer.fx.uDrops.value = g.renderer.quality.drops ? 0.42 : 0;
    if (au.ready && !this._rainT) this._rainT = 1; if (this._rainT && !au.loops.has('titel_regen')) au.loop('titel_regen', 'rain_loop', { vol: 0.22, bus: 'amb' });
    return true;
  }
}
