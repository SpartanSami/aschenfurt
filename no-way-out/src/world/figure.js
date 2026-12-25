// Reglose Körper als feste Geometrie: Figur in Pose bringen, alle Teile einrechnen und wie Möbel zusammenfassen.
import * as THREE from 'three';
import { Humanoid } from '../ai/humanoid.js';

// Ergebnis: [{geo, mat}], Kopf zeigt nach -z, Hüfte bei z ≈ 0,15, tiefster Punkt auf dem Boden
export function figureParts({ outfit = 'gown', seed = 1, style = 0, pose = 'dead', skin, hairStyle, hair, shortSleeves } = {}) {
  const h = new Humanoid({ outfit, seed, skin, hairStyle, hair, shortSleeves });
  h.deathStyle = style; h.setPose(pose, true);
  for (let i = 0; i < 60; i++) h.update(0.05, {});
  h.root.updateMatrixWorld(true);
  const H = h.head.getWorldPosition(new THREE.Vector3()), P = h.hips.getWorldPosition(new THREE.Vector3()), m = new THREE.Matrix4(), out = [], box = new THREE.Box3();
  if (pose === 'dead' || pose === 'lying') m.makeRotationY(Math.atan2(H.x - P.x, H.z - P.z) * -1 + Math.PI).multiply(new THREE.Matrix4().makeTranslation(-P.x, 0, -P.z));
  h.root.traverse((q) => {
    if (!q.isMesh || !q.visible) return;
    const g = q.geometry.clone(); g.applyMatrix4(q.matrixWorld); g.applyMatrix4(m); if (q.matrixWorld.determinant() < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
    g.computeBoundingBox(); box.union(g.boundingBox); out.push({ geo: g, mat: q.material });
  });
  for (const p of out) p.geo.translate(0, -box.min.y - 0.02, pose === 'sitting' ? 0 : 0.15);
  return out;
}
