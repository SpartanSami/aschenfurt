// Prüft, ob die Dreiecke eines Körperteils nach außen zeigen (Umlaufsinn passt zu den Normalen).  node tools/wind.mjs
import * as THREE from 'three';
import * as A from '../src/ai/anatomy.js';
const T = { jacke: A.jacketGeo(2, { gap: 0.2, v: 0.42 }), weste: A.jacketGeo(4, { gap: 0.13, v: 0.34, sleeveless: true, kx: 1.1, kz: 1.2 }), schoss: A.coatTailGeo(0.47, 7), revers: A.lapelGeo(), gurt: A.strapGeo(), tasche: A.bagGeo(), band: A.bandGeo(0.03, 0.045, 4), joch: A.yokeGeo(2), torso: A.torsoGeo('shirt', 2), mantel: A.torsoGeo('coat', 2), becken: A.pelvisGeo(2), rock: A.skirtGeo(0.52, 0.165, 0.235, 2), kopf: A.headGeo(2, 0, true), hand: A.handGeo(1, false), bart: A.beardGeo(4), schnauzer: A.moustacheGeo(), braue: A.browGeo(1, 2), lippe: A.lipGeo(true), haar: A.hairGeo('tail', 2), zopf: A.ponyGeo(2), oberarm: A.limbGeo('upperarm', 0.3, { cloth: 1, seed: 2 }), unterarm: A.limbGeo('forearm', 0.27, { cloth: 1, wide: 1.12, until: 0.86, bend: 0.1, seed: 3 }) };
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
for (const [k, g] of Object.entries(T)) {
  if (!g) continue; const p = g.attributes.position, q = g.attributes.normal, ix = g.index, N = ix ? ix.count : p.count; let gut = 0, schlecht = 0, aussen = 0, innen = 0;
  for (let i = 0; i < N; i += 3) {
    const [i0, i1, i2] = [0, 1, 2].map((d) => (ix ? ix.getX(i + d) : i + d)); a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1); c.fromBufferAttribute(p, i2);
    n.copy(b).sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-14) continue; m.fromBufferAttribute(q, i0); (n.dot(m) >= 0 ? gut++ : schlecht++); m.set(a.x, 0, a.z); (n.dot(m) >= 0 ? aussen++ : innen++);
  }
  console.log(k.padEnd(10), 'Umlauf passt', gut, 'falsch', schlecht, '| Dreiecke nach außen', aussen, 'innen', innen);
}
