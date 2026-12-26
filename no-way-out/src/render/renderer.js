// Renderer mit Post-Processing: Szene + First-Person-Viewmodel, Bloom, Tonemapping und
// ein abschließender Effekt-Pass (Körnung, Vignette, Verletzungseffekte, Überblendungen).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { QUALITY, IS_TOUCH } from '../core/config.js';
import { GRID_UNIFORMS } from './materials.js';
import { FloorMirror } from './mirror.js';

class DualRenderPass extends Pass {
  constructor() { super(); this.needsSwap = false; this.clear = true; this.scene = null; this.camera = null; this.vmScene = null; this.vmCamera = null; this.extra = null; }
  render(renderer, writeBuffer, readBuffer) {
    const oldAuto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.setClearColor(this.clearColor || 0x000000, 1);
    renderer.clear(true, true, true);
    if (this.scene && this.camera) { renderer.render(this.scene, this.camera); this.stats = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }
    if (this.vmScene && this.vmCamera) { renderer.clearDepth(); renderer.render(this.vmScene, this.vmCamera); }
    renderer.autoClear = oldAuto;
  }
}

// Umgebungsverdeckung (Qualität „Hoch“): dunkelt Ecken, Fugen und Kontaktstellen ab. Durchsichtige und leuchtende
// Dinge (Glas, Lichtkegel, Staub, Lichtpunkte) werden dabei ausgeblendet, sonst entstünden dunkle Ränder um sie.
class AOPass extends GTAOPass {
  // Dieser Durchgang zeichnet die Welt ein zweites Mal. Was weiter als 28 m weg ist (dort liegt Nebel) oder winzig ist
  // (Augen, Zähne), entfällt deshalb.
  _overrideVisibility() {
    const cache = this._visibilityCache, cam = this.camera.matrixWorld.elements, c = this._c || (this._c = new THREE.Vector3());
    this.scene.traverse((o) => {
      if (!o.visible) return;
      const m = o.material;
      if (o.isMesh && o.frustumCulled) {
        const h = o.isInstancedMesh ? o : o.geometry; if (!h.boundingSphere) h.computeBoundingSphere();   // Mehrfach-Objekte: Kugel um alle Stücke
        c.copy(h.boundingSphere.center).applyMatrix4(o.matrixWorld);
        if (o.userData.fein || Math.hypot(c.x - cam[12], c.y - cam[13], c.z - cam[14]) - h.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 28) { o.visible = false; cache.push(o); return; }
      }
      if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && m && !Array.isArray(m) && (m.transparent || m.blending === THREE.AdditiveBlending || m.isShaderMaterial))) { o.visible = false; cache.push(o); }
    });
  }
}
// Hände und Waffe nach der Umgebungsverdeckung zeichnen
class ViewmodelPass extends Pass {
  constructor() { super(); this.needsSwap = false; this.scene = null; this.camera = null; }
  render(renderer, writeBuffer, readBuffer) {
    if (!this.scene || !this.camera) return;
    const old = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(readBuffer); renderer.clearDepth(); renderer.render(this.scene, this.camera);
    renderer.autoClear = old;
  }
}

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.05 },
    uVignette: { value: 0.12 },
    uInjury: { value: 0 },
    uDamage: { value: 0 },
    uFade: { value: 0 },
    uFadeColor: { value: new THREE.Color(0, 0, 0) },
    uBright: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uPulse: { value: 0 },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uBlur: { value: 0 },
    uCam: { value: 0 },
    uGrade: { value: 1 },
    uSharp: { value: 0.35 },
    uFxaa: { value: 1 },
    uDrops: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVignette, uInjury, uDamage, uFade, uBright, uPulse, uBlur, uCam, uGrade, uSharp, uFxaa, uDrops;
    uniform vec3 uFadeColor, uTint; uniform vec2 uRes; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    // Kantenglättung (ohne MSAA) und leichtes Nachschärfen in einem Schritt
    vec3 scene(vec2 uv){
      vec2 px = 1.0 / uRes; vec3 m = texture2D(tDiffuse, uv).rgb;
      vec3 a = texture2D(tDiffuse, uv + vec2(-1.0, -1.0) * px).rgb, b = texture2D(tDiffuse, uv + vec2(1.0, -1.0) * px).rgb, c = texture2D(tDiffuse, uv + vec2(-1.0, 1.0) * px).rgb, d = texture2D(tDiffuse, uv + vec2(1.0, 1.0) * px).rgb;
      float la = lum(a), lb = lum(b), lc = lum(c), ld = lum(d), lm = lum(m), mn = min(lm, min(min(la, lb), min(lc, ld))), mx = max(lm, max(max(la, lb), max(lc, ld)));
      vec3 o = m;
      if (uFxaa > 0.5 && mx - mn > max(0.035, mx * 0.13)) {
        vec2 dir = vec2(-((la + lb) - (lc + ld)), (la + lc) - (lb + ld));
        float rd = max((la + lb + lc + ld) * 0.03125, 0.0078125), inv = 1.0 / (min(abs(dir.x), abs(dir.y)) + rd);
        dir = clamp(dir * inv, -8.0, 8.0) * px;
        vec3 A = 0.5 * (texture2D(tDiffuse, uv + dir * -0.1667).rgb + texture2D(tDiffuse, uv + dir * 0.1667).rgb);
        vec3 B = A * 0.5 + 0.25 * (texture2D(tDiffuse, uv + dir * -0.5).rgb + texture2D(tDiffuse, uv + dir * 0.5).rgb);
        float lB = lum(B); o = (lB < mn || lB > mx) ? A : B;
      } else {
        o = clamp(m + (m - (a + b + c + d) * 0.25) * uSharp, min(m, min(min(a, b), min(c, d))), max(m, max(max(a, b), max(c, d))));
      }
      return o;
    }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    // Regen auf der Linse: Tropfen erscheinen, brechen das Bild und verdunsten; einzelne laufen langsam herunter.
    // xy = Versatz des Bildes, z = Glanz am Rand. Die Bildmitte bleibt frei.
    vec3 drops(vec2 uv, float r){
      vec3 o = vec3(0.0); vec2 q = uv * vec2(uRes.x / uRes.y, 1.0);
      for (int k = 0; k < 3; k++) {
        float fk = float(k), s = k == 0 ? 6.0 : k == 1 ? 11.0 : 19.0; vec2 g = q * s;
        if (k == 0) g.y += uTime * 0.05;
        vec2 id = floor(g) + fk * 31.0; float h = hash(id), h2 = hash(id + 7.7), t = uTime * (0.05 + 0.05 * h2) + h * 9.0, life = fract(t);
        if (hash(id + floor(t) * 3.1) < (k == 0 ? 0.66 : 0.5)) continue;
        vec2 d = fract(g) - vec2(0.5 + (h - 0.5) * 0.44, 0.5 + (h2 - 0.5) * 0.44);
        d.y *= d.y > 0.0 ? 0.72 : 1.1; d.x *= 1.0 + 0.25 * sin(d.y * 9.0 + h * 20.0);
        float rad = (0.13 + 0.12 * h2) * smoothstep(0.0, 0.04, life) * (1.0 - smoothstep(0.55, 1.0, life)), e = length(d) / max(rad, 0.001);
        if (e >= 1.0) continue;
        float m = 1.0 - smoothstep(0.72, 1.0, e);
        o.xy -= d * m * (0.9 / s) * (0.6 + e * 1.4); o.z += m * (smoothstep(0.35, 0.95, e) * (d.y > 0.0 ? 0.1 : -0.12) / max(e, 0.4));
      }
      return o * uDrops * smoothstep(0.1, 0.34, r);
    }
    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r = length(c);
      vec3 dr = vec3(0.0);
      if (uDrops > 0.01) { dr = drops(uv, r); uv += dr.xy; }
      // Überwachungskamera: Linsenverzerrung
      if (uCam > 0.5) { uv = 0.5 + c * (1.0 + 0.12 * r * r); }
      // leichte Farbsäume zum Bildrand hin (Objektiv), stärker bei Verletzung und Treffern
      float ca = (0.0022 + uInjury * 0.004 + uDamage * 0.012) * r;
      vec3 col = scene(uv);
      col = max(col * (1.0 + dr.z * 2.2) + dr.z * 0.05, 0.0);
      if (ca > 0.0009) { col.r += texture2D(tDiffuse, uv + c * ca).r - texture2D(tDiffuse, uv).r; col.b += texture2D(tDiffuse, uv - c * ca).b - texture2D(tDiffuse, uv).b; }
      // Unschärfe bei schwerer Verletzung (zu den Rändern hin)
      float bl = uBlur * smoothstep(0.15, 0.6, r);
      if (bl > 0.01) {
        vec3 acc = col; float px = bl * 3.0 / uRes.y;
        acc += texture2D(tDiffuse, uv + vec2(px, 0.0)).rgb; acc += texture2D(tDiffuse, uv - vec2(px, 0.0)).rgb;
        acc += texture2D(tDiffuse, uv + vec2(0.0, px)).rgb; acc += texture2D(tDiffuse, uv - vec2(0.0, px)).rgb;
        col = mix(col, acc / 5.0, clamp(bl, 0.0, 1.0));
      }
      col *= uTint;
      // Farbgebung: kühle, grünstichige Schatten, warme Lichter, sanfte S-Kurve
      float lum0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Schatten sanft aufhellen: Dunkles bleibt lesbar, tiefes Schwarz und Lichter bleiben unverändert
      col *= 1.0 + uGrade * 0.95 * exp(-lum0 * 5.5) * smoothstep(0.0, 0.03, lum0);
      vec3 tone = mix(vec3(0.93, 1.0, 1.07), vec3(1.05, 1.0, 0.92), smoothstep(0.03, 0.45, lum0));
      col *= mix(vec3(1.0), tone, uGrade);
      vec3 sc = clamp(col, 0.0, 1.0);
      col = mix(col, sc * sc * (3.0 - 2.0 * sc), 0.22 * uGrade);
      // Entsättigung bei Verletzung
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(l), uInjury * 0.45);
      // Helligkeit (Gamma)
      col = pow(max(col, 0.0), vec3(1.0 / uBright));
      // Vignette + rote Ränder
      float vig = smoothstep(0.85, 0.2, r * (1.0 + uVignette + uInjury * 0.35 + uPulse * 0.15));
      col *= mix(1.0, vig, 0.75);
      float edge = smoothstep(0.3, 0.75, r);
      col = mix(col, vec3(0.35, 0.0, 0.0), edge * (uDamage * 0.75 + uInjury * 0.22 * (0.6 + 0.4 * uPulse)));
      // Filmkörnung
      float n = hash(uv * uRes + fract(uTime * 7.13) * 100.0) - 0.5;
      col += n * uGrain * (0.22 + 0.78 * smoothstep(0.0, 0.25, l));
      if (uCam > 0.5) {
        col = vec3(dot(col, vec3(0.3, 0.6, 0.1))) * vec3(0.75, 1.0, 0.8);
        col *= 0.85 + 0.15 * sin(uv.y * uRes.y * 1.2 + uTime * 20.0);
        col += (hash(vec2(floor(uv.y * 80.0), uTime)) - 0.5) * 0.06;
      }
      col = mix(col, uFadeColor, uFade);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Renderer {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r = r;
    this.quality = QUALITY[settings.quality] || QUALITY.medium;
    this.dyn = 1; this._fpsN = 0; this._t0 = 0; this._tLast = 0; this._goodT = 0;
    this._buildComposer();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  _buildComposer() {
    const q = this.quality;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa || 0 });
    this.composer = new EffectComposer(this.r, rt);
    this.scenePass = new DualRenderPass();
    this.composer.addPass(this.scenePass);
    this.ao = null; this.vmPass = null;
    if (this.mirror) this.mirror.dispose(); this.mirror = q.mirror && this.settings.mirror !== false ? new FloorMirror(this.r, q.mirror) : null; this.mirrorHide = [];
    if (q.ao && this.settings.ao !== false) {
      this.ao = new AOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), 4, 4);
      this.ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.5, rings: 2, samples: 12 });
      this.ao.blendIntensity = 0.95;
      this.composer.addPass(this.ao);
      this.vmPass = new ViewmodelPass(); this.composer.addPass(this.vmPass);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.35, 1.15);
    // Ein einziger ungültiger Bildpunkt (NaN/unendlich) würde sonst beim Weichzeichnen das ganze Bild schwarz färben
    const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); float nv = texel.r + texel.g + texel.b; if ( isnan( nv ) || isinf( nv ) || ! ( nv < 1.0e5 ) ) texel = vec4( 0.0 ); texel = min( texel, vec4( 30.0 ) );'); hp.needsUpdate = true;
    // Das Original schneidet die Glockenkurve bei einer Standardabweichung ab: Helle Punkte bekämen einen eckigen Hof. Hier läuft sie bis fast null aus.
    this.bloom.separableBlurMaterials.forEach((m, i) => { const s = [1.6, 2.7, 3.8, 4.9, 6][i], n = Math.ceil(s * 2.6) + 1, w = []; for (let k = 0; k < n; k++) w.push(Math.exp(-0.5 * k * k / (s * s)) / (s * 2.5066)); m.defines.KERNEL_RADIUS = n; m.uniforms.gaussianCoefficients.value = w; m.needsUpdate = true; });
    this.bloom.enabled = q.bloom && this.settings.bloom;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.final = new ShaderPass(FinalShader);
    this.composer.addPass(this.final);
  }

  setQuality(name) {
    this.quality = QUALITY[name] || QUALITY.medium;
    this.composer.dispose();
    this._buildComposer();
    GRID_UNIFORMS.uGridOn.value = this.quality.gridShadow ? 1 : 0;
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2) * this.quality.pixelRatio * (this.settings.renderScale || 1) * (this.settings.autoRes === false ? 1 : this.dyn);
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.final.uniforms.uRes.value.set(w * pr, h * pr);
    if (this.mirror) this.mirror.setSize(w * pr, h * pr);
    if (this.onResize) this.onResize(w, h);
  }

  // Shader schon im Ladebildschirm übersetzen. Sonst stockt das Spiel jedes Mal, wenn ein Material zum ersten Mal
  // ins Bild kommt. Die Ausgabe muss dieselbe sein wie im Spiel, sonst entstehen andere Varianten.
  compile(...pairs) {
    const r = this.r, old = r.getRenderTarget(), list = r.info.programs, n = list.length;
    r.setRenderTarget(this.composer.renderTarget1);
    try { for (const [scene, camera] of pairs) r.compile(scene, camera); } finally { r.setRenderTarget(old); }
    return list.slice(n);
  }
  // Wartet, bis die Grafikkarte mit den übergebenen Programmen fertig ist (höchstens maxMs)
  async compiled(programs, maxMs, onStep) {
    const gl = this.r.getContext(), par = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now(), n = programs.length || 1;
    let todo = programs;
    while (todo.length && performance.now() - t0 < maxMs) {
      if (par) todo = todo.filter((p) => !p.isReady());
      else { const t1 = performance.now(); while (todo.length && performance.now() - t1 < 30) { gl.getProgramParameter(todo[0].program, gl.LINK_STATUS); todo = todo.slice(1); } }
      onStep && onStep(1 - todo.length / n);
      if (todo.length) await new Promise((ok) => setTimeout(ok, 16));
    }
    return todo.length;
  }
  // Texturen vorab auf die Grafikkarte laden (in kleinen Häppchen, damit der Ladebildschirm weiterläuft)
  async upload(scene, maxMs, onStep) {
    const set = new Set(), t0 = performance.now();
    scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) if (m[k] && m[k].image) set.add(m[k]); });
    let i = 0, t1 = performance.now();
    for (const t of set) {
      if (performance.now() - t0 > maxMs) break;
      try { this.r.initTexture(t); } catch (e) { /* dann eben beim ersten Gebrauch */ }
      i++; if (performance.now() - t1 > 25) { onStep && onStep(i / set.size); await new Promise((ok) => setTimeout(ok, 0)); t1 = performance.now(); }
    }
    return set.size;
  }

  render(scene, camera, vmScene, vmCamera, dt) {
    const s = this.scenePass;
    s.scene = scene; s.camera = camera;
    if (this.ao) { this.ao.scene = scene; this.ao.camera = camera; this.ao.updateGtaoMaterial({}); s.vmScene = null; this.vmPass.scene = vmScene; this.vmPass.camera = vmCamera; }
    else { s.vmScene = vmScene; s.vmCamera = vmCamera; }
    GRID_UNIFORMS.uCamWorld.value.copy(camera.matrixWorld);
    const u = this.final.uniforms;
    u.uTime.value += dt; GRID_UNIFORMS.uTime.value += dt;
    if (this.mirror) { camera.updateMatrixWorld(); this.mirror.render(scene, camera, this.level, dt, this.mirrorHide); }
    u.uGrain.value = this.settings.grain ? 0.032 : 0.0;
    u.uBright.value = this.settings.brightness || 1;
    u.uFxaa.value = this.quality.msaa ? 0 : 1; u.uSharp.value = 0.3 + (1 - Math.min(1, this.dyn)) * 0.6;
    this.bloom.enabled = this.quality.bloom && this.settings.bloom;
    this.composer.render(dt);
  }

  // Dynamische Auflösung: Fällt die Bildrate dauerhaft unter ~45 fps, wird intern kleiner gerechnet
  // (bis 60 %); läuft es wieder lange flüssig, geht es schrittweise zurück auf 100 %.
  adapt() {
    if (this.settings.autoRes === false) { if (this.dyn !== 1) { this.dyn = 1; this.resize(); } return; }
    // gemessen wird echte Zeit (nicht die gedeckelte Spielzeit); nach Pausen beginnt die Messung neu
    const now = performance.now();
    if (!this._t0 || now - this._tLast > 500) { this._t0 = now; this._fpsN = 0; }
    this._tLast = now; this._fpsN++;
    const span = now - this._t0;
    if (span < 2000) return;
    const fps = this._fpsN * 1000 / span;
    this._t0 = now; this._fpsN = 0;
    let d = this.dyn;
    if (fps < 45 && d > 0.6) { d = Math.max(0.6, d - (fps < 30 ? 0.15 : 0.08)); this._goodT = 0; }
    else if (fps > 57) { this._goodT += 2; if (this._goodT >= 6 && d < 1) { d = Math.min(1, d + 0.05); this._goodT = 0; } }
    else this._goodT = 0;
    if (Math.abs(d - this.dyn) > 0.001) { this.dyn = d; this.resize(); }
  }

  get fx() { return this.final.uniforms; }
}
