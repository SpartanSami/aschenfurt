// Echte Spiegelung auf glatten und nassen Böden: Die Szene wird ein zweites Mal, an der Bodenebene gespiegelt, in ein
// kleineres Bild gezeichnet. Boden- und Wasserflächen lesen daraus je nach Rauheit scharf oder verwaschen (materials.js).
import * as THREE from 'three';
import { GRID_UNIFORMS as U } from './materials.js';

const N = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), C = new THREE.Vector3(), V = new THREE.Vector3(), L = new THREE.Vector3(), T = new THREE.Vector3(), ROT = new THREE.Matrix4(), PL = new THREE.Plane(), CP = new THREE.Vector4(), Q = new THREE.Vector4(), OLD = new THREE.Matrix4();
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
U.uMirTex.value = black;

export class FloorMirror {
  constructor(r, scale) {
    this.r = r; this.scale = scale; this.cam = new THREE.PerspectiveCamera(); this.h = null; this.fade = 0;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  }
  setSize(w, h) { this.rt.setSize(Math.max(8, Math.round(w * this.scale)), Math.max(8, Math.round(h * this.scale))); this.lod = Math.log2(this.rt.height) - 2.2; }
  dispose() { this.rt.dispose(); this.off(); }
  off() { U.uMir.value.y = 0; U.uMirTex.value = black; }

  // Spiegelebene: Wasser in der Nähe, sonst der Boden unter der Kamera. Beim Wechsel (Treppe) kurz aus- und wieder einblenden.
  _plane(level, p, dt) {
    const g = level.grid; let h = null;
    for (const w of level.def.waters || []) if (p.x > w.x - 7 && p.x < w.x + w.w + 7 && p.z > w.y - 7 && p.z < w.y + w.h + 7 && w.level < p.y - 0.2 && p.y - w.level < 4) h = w.level;
    const i = Math.floor(p.x), j = Math.floor(p.z);
    if (h === null && g.inb(i, j)) { const k = g.idx(i, j); if ((g.f[k] & 2) && !g.slope?.[k] && !g.rise?.[k]) h = g.floorY[k]; }
    if (h === null) h = this.h;
    if (h === null) return false;
    if (this.h === null || Math.abs(h - this.h) > 0.01) { this.fade -= dt * 7; if (this.h === null || this.fade <= 0) { this.h = h; this.fade = 0; } } else this.fade = Math.min(1, this.fade + dt * 4);
    return p.y > this.h + 0.15;
  }

  render(scene, camera, level, dt, hide) {
    if (!level || !this._plane(level, C.setFromMatrixPosition(camera.matrixWorld), dt) || this.fade <= 0.01) { this.off(); return; }
    const r = this.r, cam = this.cam;
    P.set(0, this.h, 0); V.subVectors(P, C); V.reflect(N).negate(); V.add(P);
    ROT.extractRotation(camera.matrixWorld); L.set(0, 0, -1).applyMatrix4(ROT).add(C); T.subVectors(P, L).reflect(N).negate().add(P);
    cam.position.copy(V); cam.up.set(0, 1, 0).applyMatrix4(ROT).reflect(N); cam.lookAt(T);
    cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    U.uMirM.value.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // Nahebene auf den Boden legen, damit nichts von unterhalb ins Bild kommt
    PL.setFromNormalAndCoplanarPoint(N, P).applyMatrix4(cam.matrixWorldInverse); CP.set(PL.normal.x, PL.normal.y, PL.normal.z, PL.constant);
    const e = cam.projectionMatrix.elements;
    Q.set((Math.sign(CP.x) + e[8]) / e[0], (Math.sign(CP.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); CP.multiplyScalar(2 / CP.dot(Q));
    e[2] = CP.x; e[6] = CP.y; e[10] = CP.z + 1 - 0.003; e[14] = CP.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    const rt0 = r.getRenderTarget(), sm = r.shadowMap.autoUpdate, was = [];
    for (const o of hide) if (o && o.visible) { o.visible = false; was.push(o); }
    OLD.copy(U.uCamWorld.value); U.uCamWorld.value.copy(cam.matrixWorld); this.off();
    r.shadowMap.autoUpdate = false;   // Schatten des letzten Bildes genügen
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, cam);
    r.setRenderTarget(rt0); r.shadowMap.autoUpdate = sm;
    U.uCamWorld.value.copy(OLD); for (const o of was) o.visible = true;
    U.uMirTex.value = this.rt.texture; U.uMir.value.set(this.h, this.fade, this.lod, 1.25);
  }
}
