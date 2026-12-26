import * as THREE from 'three';
import { loadModels, modelsReady, setModelQuality } from '../../../../../home/user/aschenfurt/no-way-out/src/render/models.js';
import { loadPhotos, setPhotoQuality, setEnvironment } from '../../../../../home/user/aschenfurt/no-way-out/src/render/photo.js';
import { GRID_UNIFORMS, preparePhotoScales, setSurfaceQuality, colorMat } from '../../../../../home/user/aschenfurt/no-way-out/src/render/materials.js';
import { PROPS, PropCtx } from '../../../../../home/user/aschenfurt/no-way-out/src/world/props.js';
import '../../../../../home/user/aschenfurt/no-way-out/src/world/propmodels.js';
import { Batcher } from '../../../../../home/user/aschenfurt/no-way-out/src/world/batcher.js';
window.run = async (list, cols, px, lod, theme) => {
  setModelQuality(lod, 512); setPhotoQuality(512, 256, 4); setSurfaceQuality(1); await Promise.all([loadModels(), loadPhotos()]); preparePhotoScales(); const rows = Math.ceil(list.length / cols);
  const w = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255]), 1, 1); w.needsUpdate = true; GRID_UNIFORMS.uAmbTex.value = w;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(cols * px, rows * px); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; document.body.appendChild(r.domElement); r.setScissorTest(true); r.autoClear = false;
  const info = [], scenes = [];
  for (const [type, o = {}, view = {}] of list) {
    const c = new PropCtx(o); c.theme = o.theme || theme || 'hospital'; const t0 = performance.now(); let err = null; try { PROPS[type](c, { x: 3.7, z: 5.2, ...o }); } catch (e) { err = e.stack.slice(0, 260); }
    const s = new THREE.Scene(), g = new THREE.Group(), B = new Batcher(); for (const p of c.parts) B.geo(p.mat, p.geo, 1, 1); let tris = 0; const ms = B.build(g); for (const m of ms) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; for (const d of c.dyn) g.add(d); s.add(g);
    info.push(`${type}: ${Math.round(tris)} Dreiecke, ${ms.length} Aufrufe, ${(performance.now() - t0).toFixed(0)} ms${err ? ' FEHLER ' + err : ''}`); scenes.push([s, g, view]);
  }
  await modelsReady(); setEnvironment('klinik');
  for (let i = 0; i < scenes.length; i++) {
    const [s, g, view] = scenes[i], x = (i % cols) * px, y = (rows - 1 - Math.floor(i / cols)) * px; r.setViewport(x, y, px, px); r.setScissor(x, y, px, px); r.setClearColor(i % 2 ? 0x24262a : 0x2b2e33); r.clear();
    g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); if (b.isEmpty()) continue; const c = b.getCenter(new THREE.Vector3()), R = Math.max(0.2, b.getSize(new THREE.Vector3()).length() / 2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(R * 6, R * 6), new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.9 })); f.rotation.x = -Math.PI / 2; f.position.y = Math.min(0, b.min.y) - 0.002; f.receiveShadow = true; s.add(f);
    const cam = new THREE.PerspectiveCamera(30, 1, R * 0.1, R * 20), a = view.a ?? 0.6, k = view.k ?? 1; cam.position.set(c.x + Math.sin(a) * R * 4 * k, c.y + R * (view.h ?? 1.4) * k, c.z + Math.cos(a) * R * 4 * k); if (view.t) c.set(...view.t); cam.lookAt(c); cam.updateMatrixWorld(); GRID_UNIFORMS.uCamWorld.value.copy(cam.matrixWorld);
    const l = new THREE.DirectionalLight(0xfff0dd, 2.4); l.position.set(c.x + R * 1.3, c.y + R * 2.4, c.z + R * 1.7); l.target.position.copy(c); s.add(l, l.target); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const q = l.shadow.camera; q.left = q.bottom = -R * 1.3; q.right = q.top = R * 1.3; q.near = 0.01; q.far = R * 8; l.shadow.bias = -0.0008; l.shadow.normalBias = 0.01; q.updateProjectionMatrix();
    const l2 = new THREE.DirectionalLight(0x99bbff, 0.7); l2.position.set(-3, 1, -1); s.add(l2); r.render(s, cam);
  }
  return info;
};
