// Sichtbarer Lichtkegel der Taschenlampe:
//  • Schwebstaub, der nur dort aufleuchtet, wo der Strahl ihn trifft (Rechnung komplett auf der Grafikkarte),
//  • ein schwacher Dunst im Strahl, der an der ersten Wand endet.
// Die Strahllänge wird pro Bild per Gitter-Strahltest bestimmt, damit Staub und Schaft nicht durch Wände leuchten.
import * as THREE from 'three';
import { F } from '../world/grid.js';
import { GRID_UNIFORMS } from './materials.js';
import { IS_TOUCH } from '../core/config.js';

const BOX = 8;           // Kantenlänge des Staubwürfels um die Kamera (m)
const MAXLEN = 14;       // maximale Strahllänge (m)

export class FlashBeam {
  constructor(game, count) {
    this.game = game;
    this.len = MAXLEN;
    const pos = new Float32Array(count * 3), rnd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.random() * BOX; pos[i * 3 + 1] = Math.random() * BOX; pos[i * 3 + 2] = Math.random() * BOX;
      rnd[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
    this.uniforms = {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uFlashPos: { value: new THREE.Vector3() },
      uFlashDir: { value: new THREE.Vector3(0, 0, -1) }, uOn: { value: 0 }, uLen: { value: MAXLEN },
      uScale: { value: 500 }, uColor: { value: new THREE.Color(1.0, 0.93, 0.8) },
    };
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aRnd;
        uniform float uTime, uOn, uLen, uScale; uniform vec3 uCam, uFlashPos, uFlashDir;
        varying float vB;
        void main(){
          float t = uTime;
          // langsames Schweben und Sinken
          vec3 p = position + vec3(sin(t * 0.13 + aRnd * 40.0) * 0.35, -t * (0.012 + aRnd * 0.02), cos(t * 0.11 + aRnd * 31.0) * 0.35);
          // Würfel wandert mit der Kamera mit (wiederholt sich lückenlos)
          p = mod(p - uCam + ${BOX.toFixed(1)} * 0.5, ${BOX.toFixed(1)}) - ${BOX.toFixed(1)} * 0.5 + uCam;
          vec3 v = p - uFlashPos; float d = length(v);
          float c = dot(v / max(d, 0.001), uFlashDir);
          float cone = smoothstep(0.87, 0.975, c);
          float along = dot(v, uFlashDir);
          float lenF = 1.0 - smoothstep(uLen - 0.5, uLen + 0.1, along);
          float nearF = smoothstep(0.3, 1.0, d);
          float tw = 0.55 + 0.45 * sin(t * (0.8 + aRnd * 2.2) + aRnd * 23.0);
          vB = uOn * cone * lenF * nearF * tw / (1.0 + d * d * 0.07);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float s = (0.0045 + aRnd * aRnd * 0.0085) * uScale / max(0.15, -mv.z);
          // zu kleine Punkte nicht flackern lassen: Größe begrenzen, Helligkeit anpassen
          vB *= clamp(s / 2.0, 0.0, 1.0);
          gl_PointSize = clamp(s, 2.0, 9.0);
          if (vB < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; varying float vB;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float a = 1.0 - smoothstep(0.12, 0.5, length(q));
          gl_FragColor = vec4(uColor * vB * a * 3.2, 1.0);
        }`,
    }));
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 5;

    // Lichtschaft: Dunst im Strahl. Gezeichnet wird die Rückseite eines geschlossenen Kegels (Spitze im Ursprung, öffnet sich
    // entlang +Z); für jeden Bildpunkt wird das gestreute Licht entlang des Blickstrahls aufsummiert, bis zur ersten Wand,
    // zum Boden oder zur Decke. So gibt es keine sichtbare Hülle und keine hellen Kanten.
    const cg = new THREE.ConeGeometry(1, 1, 28, 1, false);
    cg.rotateX(-Math.PI / 2); cg.translate(0, 0, 0.5);
    this.shaftU = { uOn: { value: 0 }, uColor: this.uniforms.uColor, uPos: this.uniforms.uFlashPos, uDir: this.uniforms.uFlashDir, uLen: this.uniforms.uLen,
      uFC: { value: new THREE.Vector2(-99, 99) }, uGridTex: GRID_UNIFORMS.uGridTex, uGridSize: GRID_UNIFORMS.uGridSize };
    this.shaft = new THREE.Mesh(cg, new THREE.ShaderMaterial({
      uniforms: this.shaftU, defines: { STEPS: IS_TOUCH ? 6 : 10 },
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`
        uniform float uOn, uLen; uniform vec3 uColor, uPos, uDir; uniform vec2 uFC, uGridSize; uniform sampler2D uGridTex; varying vec3 vW;
        void main(){
          vec3 o = cameraPosition, r = vW - o; float T = length(r); r /= T;
          T = min(T, r.y > 0.0 ? (uFC.y - o.y) / max(r.y, 1e-4) : (uFC.x - o.y) / min(r.y, -1e-4));
          // Versatz je Bildpunkt gegen Streifen, Schritte vorn dichter als hinten
          float s = 0.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          for (int i = 0; i < STEPS; i++) {
            float u = (float(i) + j) / float(STEPS); vec3 p = o + r * (T * u * u);
            if (texture2D(uGridTex, (floor(p.xz) + 0.5) / uGridSize).r > 0.5) break;
            vec3 v = p - uPos; float d = length(v), al = dot(v, uDir);
            s += u * smoothstep(0.935, 0.99, al / max(d, 1e-3)) * smoothstep(0.2, 0.9, d) * (1.0 - smoothstep(uLen - 0.8, uLen, al)) / (0.5 + d * d);
          }
          gl_FragColor = vec4(uColor * (uOn * s * max(T, 0.0) * 2.0 / float(STEPS) * 0.012), 1.0);
        }`,
    }));
    this.shaft.frustumCulled = false;
    this.shaft.renderOrder = 4;
    this.tanA = Math.tan(0.36);
  }

  attach(scene) { scene.add(this.dust); scene.add(this.shaft); }

  // Entfernung bis zum ersten Hindernis, das Licht aufhält (Wand, geschlossene Tür, Boden, Decke)
  _length(o, d) {
    const lv = this.game.level; if (!lv) return MAXLEN;
    const grid = lv.grid;
    for (let t = 0.2; t < MAXLEN; t += 0.12) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const cx = Math.floor(x), cz = Math.floor(z);
      if (!grid.inb(cx, cz)) return t;
      if (grid.get(cx, cz) & (F.SOLID | F.DOORSHUT)) return t;
      const k = grid.idx(cx, cz);
      if (y < grid.floorY[k] || y > grid.ceilY[k]) return t;
    }
    return MAXLEN;
  }

  update(dt, cam, flash, dir, on, viewH) {
    const u = this.uniforms;
    u.uTime.value += dt;
    u.uCam.value.copy(cam.position);
    u.uFlashPos.value.copy(flash.position);
    u.uFlashDir.value.copy(dir);
    const target = on ? 1 : 0;
    u.uOn.value += (target - u.uOn.value) * Math.min(1, dt * 12);
    const visible = u.uOn.value > 0.01;
    this.dust.visible = visible; this.shaft.visible = visible;
    if (!visible) return;
    // Strahllänge weich nachführen (kein Springen an Türkanten)
    const L = this._length(flash.position, dir);
    this.len += (L - this.len) * Math.min(1, dt * 18);
    u.uLen.value = this.len;
    u.uScale.value = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    const s = this.shaft, len = Math.max(0.5, this.len);
    s.position.copy(flash.position);
    s.lookAt(flash.position.x + dir.x, flash.position.y + dir.y, flash.position.z + dir.z);
    s.scale.set(len * this.tanA, len * this.tanA, len);
    this.shaftU.uOn.value = u.uOn.value;
    // Boden- und Deckenhöhe dort, wo der Strahl gerade am hellsten ist (gut ein Meter vor der Lampe)
    const lv = this.game.level; if (lv) { const G = lv.grid, t = Math.min(1.4, len * 0.6), cx = Math.floor(flash.position.x + dir.x * t), cz = Math.floor(flash.position.z + dir.z * t); if (G.inb(cx, cz)) { const k = G.idx(cx, cz), fc = this.shaftU.uFC.value, q = Math.min(1, dt * 8); if (fc.x < -50) fc.set(G.floorY[k], G.ceilY[k]); else { fc.x += (G.floorY[k] - fc.x) * q; fc.y += (G.ceilY[k] - fc.y) * q; } } }
  }
}
