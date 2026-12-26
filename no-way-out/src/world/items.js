// Gegenstände: Darstellung und Stammdaten (storyorientiertes Inventar ohne Slotverwaltung).
import * as THREE from 'three';
import { getMat, colorMat, emissiveMat } from '../render/materials.js';
import { hasModel, modelGeo, modelMat } from '../render/models.js';

export const ITEM_INFO = {
  bandage: { name: 'Verband', kind: 'heal', heal: 25, useTime: 2.2, max: 4 },
  medkit: { name: 'Erste-Hilfe-Set', kind: 'heal', heal: 65, useTime: 3.6, max: 3 },
  pills: { name: 'Schmerzmittel', kind: 'heal', heal: 12, useTime: 1.4, max: 4, painkiller: 40 },
  keycard: { name: 'Zugangskarte', kind: 'key' },
  key: { name: 'Schlüssel', kind: 'key' },
  doc: { name: 'Dokument', kind: 'doc', verb: 'Lesen' },
  recorder: { name: 'Diktiergerät', kind: 'fragment', verb: 'Abspielen' },
  bottle: { name: 'Glasflasche', kind: 'throw', verb: 'Nehmen' },
  can: { name: 'Blechdose', kind: 'throw', verb: 'Nehmen' },
  serum: { name: 'Ampulle S-17', kind: 'story' },
  sample: { name: 'Kryo-Box „017“', kind: 'story' },
  phone: { name: 'Smartphone', kind: 'story', verb: 'Nehmen' },
  drive: { name: 'Festplatte', kind: 'story' },
  photo: { name: 'Foto', kind: 'doc', verb: 'Ansehen' },
  scalpel: { name: 'Skalpell', kind: 'blade', max: 3, verb: 'Nehmen' },
  glock: { name: 'Glock 17', kind: 'weapon', verb: 'Nehmen' },
  ammo: { name: 'Munition 9 mm', kind: 'ammo', verb: 'Nehmen' },
};

// Aufleuchten von Fundstücken: ein weicher, pulsierender Lichtpunkt über dem Gegenstand, der auch im Dunkeln
// sichtbar ist (wird nicht von Lampen beleuchtet). Munition gelb, Heilmittel grün, Schlüssel/wichtige Dinge blau,
// Aufnahmen rot; Dokumente und Wurfgegenstände nur schwach.
const GLINT = {
  ammo: [0xffd35a, 1], blade: [0xd9ecff, 1], weapon: [0xffd35a, 1], heal: [0x8dffb4, 1], key: [0x8fd0ff, 1], story: [0x8fd0ff, 1],
  fragment: [0xff8f7f, 1], doc: [0xfff1cf, 0.45], throw: [0xd6ffe2, 0.35],
};
let glintTex = null;
function glintTexture() {
  if (glintTex) return glintTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  // läuft nach außen weich aus: ein linearer Verlauf sieht im Dunkeln wie eine Kugel mit Rand aus
  for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgba(255,255,255,${Math.pow(1 - i / 16, 2.8).toFixed(4)})`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  // feines Kreuz wie ein Lichtreflex
  x.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[60, 3], [3, 60]]) { const l = x.createLinearGradient(32 - w / 2, 32 - h / 2, 32 + w / 2, 32 + h / 2); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = l; x.fillRect(32 - w / 2, 32 - h / 2, w, h); }
  glintTex = new THREE.CanvasTexture(c);
  return glintTex;
}
export function makeGlint(kind) {
  const [color, strength] = GLINT[kind] || GLINT.story;
  const mat = new THREE.SpriteMaterial({ map: glintTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 });
  const s = new THREE.Sprite(mat);
  s.userData = { strength, phase: Math.random() * 6.28 };
  s.scale.setScalar(0.2);
  s.renderOrder = 6;
  return s;
}
// Pulsieren: ruhiges An- und Abschwellen, dazu alle paar Sekunden ein kurzes helles Aufblitzen
export function pulseGlint(s, time) {
  const u = s.userData, t = time * 2.2 + u.phase;
  const wave = 0.5 + 0.5 * Math.sin(t);
  const flash = Math.pow(Math.max(0, Math.sin(t * 0.85 + u.phase)), 10);   // etwa alle 3 Sekunden ein Blinken
  const k = u.strength;
  s.material.opacity = Math.min(1, (0.45 + 0.35 * wave + 0.6 * flash) * (0.35 + 0.65 * k));
  s.scale.setScalar((0.2 + 0.08 * wave + 0.26 * flash) * (0.55 + 0.45 * k));
}

export function makeItemMesh(type) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, typeof mat === 'string' ? getMat(mat) : mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  switch (type) {
    case 'bandage':
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 14), colorMat(0xf2f0ea, 0.9), 0, 0.04, 0, 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.1, 0.04, 0.07), colorMat(0x5aa0d0, 0.6), 0.1, 0.02, 0.02);
      break;
    case 'medkit':
      add(new THREE.BoxGeometry(0.34, 0.12, 0.24), colorMat(0xc8201c, 0.5), 0, 0.06, 0);
      add(new THREE.BoxGeometry(0.12, 0.004, 0.035), colorMat(0xffffff, 0.5), 0, 0.122, 0);
      add(new THREE.BoxGeometry(0.035, 0.004, 0.12), colorMat(0xffffff, 0.5), 0, 0.122, 0);
      add(new THREE.BoxGeometry(0.12, 0.03, 0.02), colorMat(0x222222, 0.5), 0, 0.13, -0.08);
      break;
    case 'pills':
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 12), colorMat(0xd08a2a, 0.3, 0, { transparent: true, opacity: 0.85 }), 0, 0.04, 0);
      add(new THREE.CylinderGeometry(0.027, 0.027, 0.02, 12), colorMat(0xffffff, 0.5), 0, 0.09, 0);
      break;
    case 'keycard':
      add(new THREE.BoxGeometry(0.085, 0.003, 0.054), colorMat(0xe8eef2, 0.4), 0, 0.002, 0);
      add(new THREE.BoxGeometry(0.03, 0.004, 0.02), colorMat(0xc8a030, 0.3, 0.8), -0.02, 0.003, 0);
      add(new THREE.BoxGeometry(0.085, 0.004, 0.012), colorMat(0x1e5aa0, 0.4), 0, 0.003, 0.02);
      break;
    case 'key':
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 12), getMat('steel'), 0, 0.002, 0);
      add(new THREE.BoxGeometry(0.05, 0.004, 0.008), getMat('steel'), 0.035, 0.002, 0);
      break;
    case 'doc': case 'photo':
      add(new THREE.BoxGeometry(0.21, 0.003, 0.297), getMat('paper'), 0, 0.002, 0);
      if (type === 'doc') add(new THREE.BoxGeometry(0.23, 0.01, 0.32), colorMat(0x6a4a2a, 0.7), 0, -0.004, 0);
      break;
    case 'recorder':
      add(new THREE.BoxGeometry(0.05, 0.02, 0.11), colorMat(0x1a1c1e, 0.4, 0.3), 0, 0.01, 0);
      add(new THREE.BoxGeometry(0.008, 0.004, 0.008), emissiveMat(0xff2020, 3), 0.012, 0.022, -0.035);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 10), colorMat(0x555555, 0.3, 0.6), 0, 0.022, 0.02);
      break;
    case 'bottle':
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 22), colorMat(0x2f5a2a, 0.05, 0.1, { transparent: true, opacity: 0.85 }), 0, 0.1, 0);
      add(new THREE.LatheGeometry([[0.035, 0], [0.034, 0.012], [0.028, 0.028], [0.016, 0.046], [0.0125, 0.06], [0.0125, 0.082], [0.0145, 0.083], [0.0145, 0.09], [0.011, 0.091]].map(([a, b]) => new THREE.Vector2(a, b - 0.04)), 22), colorMat(0x2f5a2a, 0.05, 0.1, { transparent: true, opacity: 0.85 }), 0, 0.24, 0);
      break;
    case 'can':
      add(new THREE.LatheGeometry([[0, 0], [0.026, 0], [0.033, 0.008], [0.033, 0.106], [0.027, 0.118], [0.026, 0.121], [0.0245, 0.117], [0, 0.117]].map(([a, b]) => new THREE.Vector2(a, b - 0.06)), 22), colorMat(0xb02a2a, 0.3, 0.7), 0, 0.06, 0);
      break;
    case 'serum':
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 10), colorMat(0x8fd8ff, 0.05, 0, { transparent: true, opacity: 0.8, emissive: 0x2a6a8a, emissiveIntensity: 0.6 }), 0, 0.035, 0);
      add(new THREE.CylinderGeometry(0.013, 0.013, 0.015, 10), colorMat(0xd03030, 0.4), 0, 0.075, 0);
      add(new THREE.BoxGeometry(0.12, 0.05, 0.08), getMat('steel'), 0.09, 0.025, 0);
      break;
    case 'sample':
      add(new THREE.BoxGeometry(0.22, 0.14, 0.16), getMat('steel'), 0, 0.07, 0);
      add(new THREE.BoxGeometry(0.06, 0.02, 0.01), emissiveMat(0x38c8ff, 2), 0, 0.1, 0.081);
      break;
    case 'phone':
      add(new THREE.BoxGeometry(0.075, 0.008, 0.155), colorMat(0x15171a, 0.3, 0.5), 0, 0.004, 0);
      add(new THREE.BoxGeometry(0.068, 0.002, 0.145), emissiveMat(0x7fb0ff, 0.9, 0x050505), 0, 0.0085, 0);
      break;
    case 'drive':
      add(new THREE.BoxGeometry(0.08, 0.015, 0.12), colorMat(0x30343a, 0.4, 0.5), 0, 0.008, 0);
      break;
    case 'switch':
      add(new THREE.BoxGeometry(0.3, 0.45, 0.12), getMat('metal_dark'), 0, 0, 0);
      add(new THREE.BoxGeometry(0.06, 0.18, 0.06), colorMat(0xb02020, 0.5), 0, 0, 0.08);
      break;
    case 'panel':
      add(new THREE.BoxGeometry(0.25, 0.35, 0.06), getMat('metal_dark'), 0, 0, 0);
      add(new THREE.BoxGeometry(0.15, 0.08, 0.01), emissiveMat(0xff4040, 2), 0, 0.08, 0.035);
      break;
    case 'glock': {
      // liegend: Schlitten, Griffstück, Abzugsbügel, Magazinboden
      const poly = colorMat(0x1b1d1f, 0.55, 0.15), steel = colorMat(0x2a2c2f, 0.35, 0.7);
      add(new THREE.BoxGeometry(0.03, 0.03, 0.186), steel, 0, 0.032, 0);
      add(new THREE.BoxGeometry(0.028, 0.02, 0.17), poly, 0, 0.012, 0.006);
      add(new THREE.BoxGeometry(0.03, 0.022, 0.11), poly, 0, 0.011, 0.11, 0.25, 0, 0);
      add(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8), colorMat(0x050505, 0.4), 0, 0.034, -0.094, Math.PI / 2, 0, 0);
      break;
    }
    case 'scalpel':
      add(new THREE.BoxGeometry(0.012, 0.006, 0.1), colorMat(0x9aa4aa, 0.35, 0.8), 0, 0.006, 0.03);
      add(new THREE.BoxGeometry(0.014, 0.008, 0.045), colorMat(0x2f6f8f, 0.6), 0, 0.006, 0.055);
      { const b = new THREE.ConeGeometry(0.009, 0.05, 4); b.scale(0.35, 1, 1); add(b, colorMat(0xdfe6ea, 0.15, 0.95), 0, 0.006, -0.043, -Math.PI / 2, 0, 0); }
      add(new THREE.BoxGeometry(0.16, 0.002, 0.12), colorMat(0x5f8f84, 0.95), 0, 0.001, 0.01);
      break;
    case 'ammo':
      // Munitionskiste, davor die Patronenschachtel 9 × 19 mm
      if (hasModel('ammobox')) { const m = new THREE.Mesh(modelGeo('ammobox'), modelMat('ammobox', {})); m.position.set(-0.02, 0, -0.12); m.rotation.y = 1.35; m.castShadow = true; g.add(m); }
      add(new THREE.BoxGeometry(0.12, 0.04, 0.08), colorMat(0x2a4a7a, 0.7), 0, 0.02, 0);
      add(new THREE.BoxGeometry(0.122, 0.006, 0.082), colorMat(0xd8c060, 0.6), 0, 0.03, 0);
      for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 8), colorMat(0xc8a040, 0.3, 0.8), -0.03 + i * 0.03, 0.05, 0.05);
      break;
    default:
      add(new THREE.BoxGeometry(0.1, 0.1, 0.1), colorMat(0xff00ff, 0.5));
  }
  g.userData.itemType = type;
  return g;
}
