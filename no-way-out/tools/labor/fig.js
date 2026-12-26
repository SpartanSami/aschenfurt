import * as THREE from 'three';
import { setSurfaceQuality, GRID_UNIFORMS } from '../../../../../home/user/aschenfurt/no-way-out/src/render/materials.js';
import { figureParts } from '../../../../../home/user/aschenfurt/no-way-out/src/world/figure.js';
import { Humanoid } from '../../../../../home/user/aschenfurt/no-way-out/src/ai/humanoid.js';
window.run = async (list, cols, px) => {
  setSurfaceQuality(1); const w = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255]), 1, 1); w.needsUpdate = true; GRID_UNIFORMS.uAmbTex.value = w; const rows = Math.ceil(list.length / cols);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(cols * px, rows * px); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true; document.body.appendChild(r.domElement); r.setScissorTest(true); r.autoClear = false; const info = [];
  list.forEach(([o, view = {}], i) => {
    const s = new THREE.Scene(), g = new THREE.Group(); let tris = 0;
    if (o.live) { const h = new Humanoid(o); h.deathStyle = o.style || 0; if (o.pose) h.setPose(o.pose, true); if (o.pb !== undefined) h.poseBlend = o.pb; if (o.lookP) h.lookPitch = o.lookP; h.mode = o.mode || 'idle'; h.speed = o.speed || 0; for (let k = 0; k < (o.n || 60); k++) h.update(0.05, o.st || {}); g.add(h.root); h.root.traverse((q) => { if (q.isMesh) { q.castShadow = true; tris += (q.geometry.index ? q.geometry.index.count : q.geometry.attributes.position.count) / 3; } }); }
    else for (const p of figureParts(o)) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = m.receiveShadow = true; g.add(m); tris += (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3; }
    s.add(g); info.push(JSON.stringify(o).slice(0, 60) + ' ' + Math.round(tris)); g.updateMatrixWorld(true);
    const x = (i % cols) * px, y = (rows - 1 - Math.floor(i / cols)) * px; r.setViewport(x, y, px, px); r.setScissor(x, y, px, px); r.setClearColor(0x2b2e33); r.clear(); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: 0x6a6c70, roughness: 0.9 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(f);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 40), a = view.a ?? 0.6, k = view.k ?? 1; if (view.t) c.set(...view.t); cam.position.set(c.x + Math.sin(a) * R * 3.4 * k, c.y + R * (view.h ?? 1.6) * k, c.z + Math.cos(a) * R * 3.4 * k); cam.lookAt(c); cam.updateMatrixWorld(); GRID_UNIFORMS.uCamWorld.value.copy(cam.matrixWorld);
    const l = new THREE.DirectionalLight(0xfff0dd, 2.4); l.position.set(1.5, 3, 2); s.add(l); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.001; l.shadow.normalBias = 0.01; const q = l.shadow.camera; q.left = q.bottom = -1.8; q.right = q.top = 1.8; const l2 = new THREE.DirectionalLight(0x99bbff, 0.8); l2.position.set(-3, 1, -1); s.add(l2); r.render(s, cam);
  });
  return info;
};
