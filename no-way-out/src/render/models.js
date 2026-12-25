// 3D-Modelle (Poly Haven, CC0): Geometrie aus assets/models.bin bzw. window.NWO_MDL entpacken, Bilder erst laden,
// wenn ein Kapitel das Modell wirklich benutzt. Fehlt etwas, zeichnet die Requisite sich wie bisher selbst.
import * as THREE from 'three';
import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';
import { MODELS } from '../data/models.js';
import { image, draw, packTiles } from './photo.js';
import { modelMaterial } from './materials.js';

let bin = null, started = null, LOD = 0, SIZE = 512;
const geos = new Map(), texs = new Map(), mats = new Map(), pending = new Set();
export function loadModels() {
  if (started) return started;
  started = (async () => {
    const e = window.NWO_MDL;
    if (e) { const s = atob(e); bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i); window.NWO_MDL = null; }
    else if (location.protocol !== 'file:') { const r = await fetch('assets/models.bin'); if (r.ok) bin = new Uint8Array(await r.arrayBuffer()); }
  })().catch((x) => console.warn('Modelle:', x && x.message));
  return started;
}
// lod 1 = weniger Dreiecke (Handy, Qualität „Niedrig“)
export function setModelQuality(lod, size) { if (lod !== LOD) { LOD = lod; geos.clear(); } SIZE = size; }
export const hasModel = (n) => !!(bin && MODELS[n]);
export const modelsReady = async () => { while (pending.size) await Promise.all([...pending]); };

function decode(m, lod) {
  const d = inflateSync(bin.subarray(m.o, m.o + m.l)), n = m.n; let o = 0;
  const plane = (c) => { const r = new Uint16Array(c); let p = 0; for (let i = 0; i < c; i++) { const v = d[o + i] | (d[o + c + i] << 8); p = (p + ((v >>> 1) ^ -(v & 1))) & 0xffff; r[i] = p; } o += c * 2; return r; };
  const q = [plane(n), plane(n), plane(n)], t = [plane(n), plane(n)], ox = d.subarray(o, o + n), oy = d.subarray(o + n, o + 2 * n); o += 2 * n;
  const hi = plane(m.i[0]), lo = plane(m.i[1]); const idx = lod && lo.length ? lo : hi;
  // nur die in dieser Stufe benutzten Ecken übernehmen
  const map = new Int32Array(n).fill(-1); let k = 0; const ix = new Uint16Array(idx.length);
  for (let i = 0; i < idx.length; i++) { if (map[idx[i]] < 0) map[idx[i]] = k++; ix[i] = map[idx[i]]; }
  const P = new Float32Array(k * 3), N = new Float32Array(k * 3), U = new Float32Array(k * 2);
  for (let i = 0; i < n; i++) {
    const j = map[i]; if (j < 0) continue;
    for (let c = 0; c < 3; c++) P[j * 3 + c] = m.p[c] + q[c][i] / 65535 * (m.p[c + 3] - m.p[c]);
    for (let c = 0; c < 2; c++) U[j * 2 + c] = m.u[c] + t[c][i] / 65535 * (m.u[c + 2] - m.u[c]);
    let x = ox[i] / 127.5 - 1, y = oy[i] / 127.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; }
    const l = Math.hypot(x, y, z) || 1; N[j * 3] = x / l; N[j * 3 + 1] = y / l; N[j * 3 + 2] = z / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  return g;
}
// Geometrie in Metern: Ursprung in der Mitte am Boden (nicht verändern – vorher clone())
// lo: grobe Stufe erzwingen (kleine Teile in Regalen)
export function modelGeo(name, lo = false) {
  if (!hasModel(name)) return null;
  const key = name + (lo || LOD ? '-' : ''); let g = geos.get(key); if (!g) { try { g = decode(MODELS[name], lo || LOD); } catch (e) { console.warn('Modell', name, e && e.message); return null; } geos.set(key, g); }
  return g;
}
export const modelSize = (name) => { const p = MODELS[name].p; return [p[3] - p[0], p[4] - p[1], p[5] - p[2]]; };
function modelTex(name) {
  const key = MODELS[name].t || name; let t = texs.get(key); if (t) return t;
  const c = new THREE.Texture(), n = new THREE.DataTexture(null, 1, 1, THREE.RGBAFormat); t = { c, n }; texs.set(key, t);
  for (const x of [c, n]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; }
  c.colorSpace = THREE.SRGBColorSpace;
  const job = (async () => {
    const [ic, im] = await Promise.all([image('m_' + key + '_c'), image('m_' + key + '_n')]); if (!ic || !im) return;
    const f = Math.min(1, SIZE / ic.height), d = draw(ic, Math.round(ic.width * f), Math.round(ic.height * f)), p = packTiles(im, MODELS[name].mt === 't' ? 4 : 3, Math.max(128, SIZE / 2) * Math.round(ic.width / ic.height));
    if (ic.close) ic.close(); if (im.close) im.close(); if (!d || !p) return;
    c.image = d[0]; c.needsUpdate = true; c.onUpdate = (x) => { const v = x.image; if (v && v.getContext) { x.image = { width: v.width, height: v.height }; v.width = v.height = 1; } };
    n.image = p.image; n.needsUpdate = true;
  })().catch((e) => console.warn('Modell-Bild', name, e && e.message)).finally(() => pending.delete(job));
  pending.add(job); return t;
}
export function modelMat(name, o = {}) {
  const key = (MODELS[name].t || name) + JSON.stringify(o); let m = mats.get(key);
  if (!m) { m = modelMaterial(modelTex(name), MODELS[MODELS[name].t || name], o); m.name = 'model:' + name; mats.set(key, m); }
  return m;
}
