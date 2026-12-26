// Foto-Texturen, Schmutzmasken und Umgebungsbilder (Poly Haven und ambientCG, CC0) laden und für die Grafikkarte aufbereiten.
// Sie liegen als WebP in der Einzeldatei (window.NWO_TEX) oder in assets/tex. Fehlt etwas, bleibt die gerechnete Textur.
import * as THREE from 'three';
import { PHOTO } from '../data/phototex.js';

const store = new Map();   // Name -> { c: Farbe, n: Relief + Rauheit }
const envs = new Map();
let SIZE_C = 1024, SIZE_N = 512, ANISO = 4, started = null;
const flat = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };
export const SURF = {                    // bis zum Laden (oder ohne Bilder): neutrale 1×1-Texturen
  uMaskW: { value: flat(0, 0, 0, 150) },              // r Laufspuren kräftig, g fein, b aufsteigender Schmutz, a Wolken
  uMaskP: { value: flat(0, 0, 90, 128) },              // r Staub, g Kratzer, b Fingerspuren, a Wolken
  uEnvTex: { value: flat(74, 74, 74, 255) },             // Umgebungsbild für Spiegelungen (Mittelwert 1)
  uEnvGain: { value: 1 },
  uGrime: { value: 1 },
};
export const photoInfo = (n) => PHOTO[n];
export const getPhoto = (n) => store.get(n) || null;
export function setPhotoQuality(c, n, aniso) { SIZE_C = c; SIZE_N = n; ANISO = aniso; }

export async function image(key) {
  const emb = window.NWO_TEX && window.NWO_TEX[key];
  let blob;
  if (emb) {
    const bin = atob(emb), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    blob = new Blob([u8], { type: 'image/webp' });
  } else {
    if (location.protocol === 'file:') return null;
    const r = await fetch('assets/tex/' + key + '.webp');
    if (!r.ok) return null;
    blob = await r.blob();
  }
  if (window.createImageBitmap) { try { return await createImageBitmap(blob); } catch (e) { /* weiter mit <img> */ } }
  return new Promise((ok) => { const im = new Image(), u = URL.createObjectURL(blob); im.onload = () => { ok(im); setTimeout(() => URL.revokeObjectURL(u), 500); }; im.onerror = () => ok(null); im.src = u; });
}
export function draw(im, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: false });
  if (!x) return null;
  x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
  return [c, x];
}
// Drei bzw. vier graue Kacheln untereinander -> Farbkanäle einer Textur (Zeile 0 = unten)
export function packTiles(im, tiles, max) {
  const w = Math.min(max, im.width), th = Math.round(im.height / tiles * w / im.width), d = draw(im, w, th * tiles);
  if (!d) return null;
  const src = d[1].getImageData(0, 0, w, th * tiles).data, out = new Uint8Array(w * th * 4);
  for (let y = 0; y < th; y++) for (let x = 0; x < w; x++) {
    const o = ((th - 1 - y) * w + x) * 4;
    for (let k = 0; k < 4; k++) out[o + k] = k < tiles ? src[((y + k * th) * w + x) * 4] : 255;
  }
  d[0].width = d[0].height = 1;
  return dataTex(out, w, th);
}
function dataTex(data, w, h) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = ANISO; t.needsUpdate = true;
  return t;
}
async function loadOne(name) {
  const [ic, im] = await Promise.all([image(name + '_c'), image(name + '_n')]);
  if (!ic || !im) return;
  const w = Math.min(SIZE_C, ic.width), d = draw(ic, w, Math.round(ic.height * w / ic.width));
  const n = packTiles(im, 3, SIZE_N);
  ic.close && ic.close(); im.close && im.close();
  if (!d || !n) return;
  const t = new THREE.CanvasTexture(d[0]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; t.colorSpace = THREE.SRGBColorSpace;
  t.onUpdate = (x) => { const c = x.image; if (c && c.getContext) { x.image = { width: c.width, height: c.height }; c.width = c.height = 1; } };   // Zeichenfläche nach dem Hochladen freigeben
  store.set(name, { c: t, n });
}
// Umgebungsbild 256×128: Verkleinerungsstufen selbst in linearem Licht rechnen (Rauheit = Stufe)
async function loadEnv(name) {
  const im = await image('env_' + name);
  if (!im) return;
  let w = 256, h = 128; const d = draw(im, w, h);
  if (!d) return;
  const src = d[1].getImageData(0, 0, w, h).data; let lin = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) lin[((h - 1 - y) * w + x) * 3 + k] = (src[(y * w + x) * 4 + k] / 255) ** 2 * 12;
  const mips = [];
  for (;;) {
    const o = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.min(255, Math.sqrt(lin[i * 3 + k] / 12) * 255 + 0.5); o[i * 4 + 3] = 255; }
    mips.push({ data: o, width: w, height: h });
    if (w === 1 && h === 1) break;
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), nl = new Float32Array(nw * nh * 3);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 3; k++) {
      const x0 = Math.min(w - 1, x * 2), x1 = Math.min(w - 1, x * 2 + 1), y0 = Math.min(h - 1, y * 2), y1 = Math.min(h - 1, y * 2 + 1);
      nl[(y * nw + x) * 3 + k] = (lin[(y0 * w + x0) * 3 + k] + lin[(y0 * w + x1) * 3 + k] + lin[(y1 * w + x0) * 3 + k] + lin[(y1 * w + x1) * 3 + k]) / 4;
    }
    lin = nl; w = nw; h = nh;
  }
  const t = new THREE.DataTexture(mips[0].data, 256, 128, THREE.RGBAFormat);
  t.mipmaps = mips; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  envs.set(name, t);
}
export const ENV_NAMES = ['klinik', 'keller', 'garage', 'nacht'];
export function setEnvironment(name) { const t = envs.get(name) || envs.get('keller'); if (t) SURF.uEnvTex.value = t; return !!t; }

// Alles einmal laden (beginnt schon im Menü); immer nur wenige Bilder gleichzeitig, damit das Menü flüssig bleibt
export function loadPhotos() {
  if (started) return started;
  const jobs = [
    async () => { const i = await image('mask_world'); if (i) SURF.uMaskW.value = packTiles(i, 4, 512); },
    async () => { const i = await image('mask_prop'); if (i) SURF.uMaskP.value = packTiles(i, 4, 512); },
    ...ENV_NAMES.map((n) => () => loadEnv(n)),
    ...Object.keys(PHOTO).map((n) => () => loadOne(n)),
  ];
  const worker = async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { console.warn('Foto-Textur:', e && e.message); } await new Promise((r) => setTimeout(r, 0)); } };
  started = Promise.all([worker(), worker(), worker()]).then(() => { for (const k of Object.keys(window.NWO_TEX || {})) if (!k.startsWith('m_')) delete window.NWO_TEX[k]; return store.size; });
  return started;
}
