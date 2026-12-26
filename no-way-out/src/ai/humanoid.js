// Prozedural aufgebauter, gelenkiger Menschenkörper mit prozeduralen Animationen
// (Schlurfen, Hinken, Rennen, Greifen, Schlagen, Aufstehen, Sitzen, Knien, Suchen, Zucken).
// Wird für Zombies und Begleiter (Mine, İlyas) verwendet.
import * as THREE from 'three';
import { patchGrid, clothDetail } from '../render/materials.js';
import { getTex } from '../render/textures.js';
import { damp, clamp } from '../core/rng.js';
import * as A from './anatomy.js';
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const matCache = new Map();
function mat(key, make, ...det) { if (!matCache.has(key)) matCache.set(key, patchGrid(make(), ...det)); return matCache.get(key); }
function texMat(kind, opts, extra = {}) {
  return mat(kind + JSON.stringify(opts), () => { const t = getTex(kind, opts, 256); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, vertexColors: true, ...extra }); }, ...(kind === 'cloth' ? clothDetail() : []));
}

export const OUTFITS = {
  gown: { top: ['cloth', { color: '#8fb0c4', pattern: true, dirt: 10, blood: 3 }], bottom: 'skin', skirt: true },
  // Proband 004: nackter Oberkörper, zerrissene Klinikhose
  koloss: { top: 'skin', bottom: ['cloth', { color: '#59666a', dirt: 16, blood: 6 }] },
  patient: { top: ['cloth', { color: '#6f7d80', pattern: true, dirt: 14, blood: 7 }], bottom: 'skin', skirt: true },
  gown_clean: { top: ['cloth', { color: '#9fc0d4', pattern: true, dirt: 2 }], bottom: 'skin', skirt: true },
  scrubs: { top: ['cloth', { color: '#3f7a72', dirt: 8, blood: 3 }], bottom: ['cloth', { color: '#3f7a72', dirt: 8, blood: 1 }] },
  labcoat: { top: ['cloth', { color: '#e6e8e6', dirt: 10, blood: 4 }], bottom: ['cloth', { color: '#3a3f4a', dirt: 4 }], coat: true },
  security: { top: ['cloth', { color: '#2a3442', dirt: 6, blood: 2 }], bottom: ['cloth', { color: '#222831', dirt: 4 }] },
  civilian: { top: ['cloth', { color: '#7a3a2a', dirt: 8, blood: 3 }], bottom: ['cloth', { color: '#2f4a6a', dirt: 6 }] },
  civilian2: { top: ['cloth', { color: '#5a5a32', dirt: 8, blood: 2 }], bottom: ['cloth', { color: '#3a3a3a', dirt: 6 }] },
  suit: { top: ['cloth', { color: '#24262c', dirt: 5, blood: 2 }], bottom: ['cloth', { color: '#24262c', dirt: 4 }] },
  hazmat: { top: ['cloth', { color: '#c8a020', dirt: 10, blood: 2 }], bottom: ['cloth', { color: '#c8a020', dirt: 10 }] },
  soldier: { top: ['cloth', { color: '#4a5236', dirt: 8, blood: 3 }], bottom: ['cloth', { color: '#4a5236', dirt: 8 }] },
  // Schaufensterpuppen (Kapitel 4, Passage)
  mannequin: { top: ['cloth', { color: '#3a3f5a', dirt: 1 }], bottom: ['cloth', { color: '#2a2a2e', dirt: 1 }], human: true },
  mannequin2: { top: ['cloth', { color: '#8a2a3a', dirt: 1 }], bottom: ['cloth', { color: '#c8c0b0', dirt: 1 }], human: true },
  mannequin3: { top: ['cloth', { color: '#d8d4c8', pattern: true, dirt: 1 }], bottom: ['cloth', { color: '#3a4a5a', dirt: 1 }], human: true, coat: true },
  // Sami auf dem Titelbild: Klinikkleidung, deren Ärmel auch im Spiel zu sehen sind
  sami: { top: ['cloth', { color: '#8fb0c4', pattern: true, dirt: 9 }], bottom: ['cloth', { color: '#6f8ea2', dirt: 12 }], human: true },
  // Begleiter
  mine: { top: ['cloth', { color: '#6e2a34', dirt: 2 }], bottom: ['cloth', { color: '#27303c', dirt: 2 }], over: ['cloth', { color: '#cfd4d2', dirt: 6, blood: 1 }], kit: 'arzt', human: true },
  ilyas: { top: ['cloth', { color: '#33414f', dirt: 5 }], bottom: ['cloth', { color: '#2a2a30', dirt: 4 }], over: ['cloth', { color: '#b8541c', dirt: 7 }], kit: 'warnweste', human: true },
};

const SKIN = {
  zombie: ['skin', { color: '#7d7b68', wounds: 6 }],
  zombie2: ['skin', { color: '#6c7262', wounds: 8 }],
  zombie3: ['skin', { color: '#857468', wounds: 5 }],
  koloss: ['skin', { color: '#8d8078', wounds: 16 }],
  human: ['skin', { color: '#c49a7c', wounds: 0, clean: true }],
  human2: ['skin', { color: '#b88a6a', wounds: 0, clean: true }],
  plastic: ['metal', { color: '#d9d5cd', rough: 0.35, scratches: 3 }],
};

// Material für einzelne Körperteile außerhalb einer Figur (z. B. Arme im Türspalt)
export const figureMat = (kind, v) => (kind === 'skin' ? texMat(SKIN[v][0], SKIN[v][1]) : texMat('cloth', { color: v, dirt: 8, blood: 3 }));

function limb(r, len, m) {
  const g = new THREE.CapsuleGeometry(r, len, 4, 8);
  g.translate(0, -len / 2 - r * 0.6, 0);
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ---------- Liegehaltungen ----------
// Gelenkwinkel aus Richtungen: dir = Richtung des Oberarms/Oberschenkels, flex = wohin Unterarm/Unterschenkel abknickt
// (Körperachsen: +x rechts, +y Kopf, −z vorn). Ergebnis in der Vorzeichen-Konvention der Zielwerte.
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), V = (a) => new THREE.Vector3(...a);
const LT = (dir, flex, leg = false) => {
  const Y = V(dir).normalize().negate(), Z = V(flex); if (!leg) Z.negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); const X = new THREE.Vector3().crossVectors(Y, Z);
  _e.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); return [-_e.x, _e.y, _e.z];
};
const flip = (P) => { const o = {}; for (const [k, v] of Object.entries(P)) o[k.replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L'))] = [v[0], -v[1], -v[2]]; return o; };
// auf der linken Seite, halb nach vorn gerollt (stabile Seitenlage); u = oben, f = vorn am Boden entlang
const u = [0.9, 0, 0.435], f = [0.435, 0, -0.9], mix = (a, b, c) => [a * f[0] + b * u[0], c, a * f[2] + b * u[2]];
const SIDE = { spine: [0.22, 0, 0.06], neck: [0.15, 0.25, 0.12], head: [0.1, 0.3, 0.12], shL: LT(mix(0.8, 0.02, 0.45), [0, 1, 0]), elL: [-0.75, 0, 0], shR: LT(mix(0.72, -0.55, -0.35), mix(0.3, -0.2, -0.6)), elR: [-0.8, 0, 0], hipL: LT(mix(0.12, 0, -0.98), mix(-1, 0, 0), true), knL: [0.35, 0, 0], hipR: LT(mix(0.74, -0.2, -0.6), mix(-0.5, -0.1, -1), true), knR: [1.15, 0, 0], ankL: [0.5, 0, 0], ankR: [0.35, 0, 0] };
const DEAD = [
  // 0: auf dem Rücken, ein Arm ausgestreckt, eine Hand auf dem Bauch, ein Knie nach außen gefallen
  { spine: [0.02, 0, 0.05], neck: [0.05, 0.3, 0.08], head: [0, 0.55, 0.1], shL: LT([-0.78, -0.62, 0.1], [-0.2, 1, 0.12]), elL: [-0.85, 0, 0], shR: LT([0.4, -0.9, 0.1], [-1, -0.05, -0.32]), elR: [-1.45, 0, 0], hipL: LT([-0.1, -1, 0], [0.35, 0, 0.6], true), knL: [0.06, 0, 0], hipR: LT([0.46, -0.88, -0.03], [-1, -0.35, 0.05], true), knR: [0.95, 0, 0], ankL: [0.4, 0, 0], ankR: [0.35, 0, 0] },
  // 1: auf dem Bauch, ein Arm neben dem Kopf, Gesicht zur Seite
  { spine: [-0.04, 0, -0.04], neck: [-0.12, 0.5, 0], head: [-0.05, 0.75, 0], shL: LT([-0.86, 0.45, -0.12], [0.35, 1, -0.05]), elL: [-1.2, 0, 0], shR: LT([0.38, -0.92, -0.04], [0.5, -1, -0.1]), elR: [-0.25, 0, 0], hipL: LT([-0.1, -1, 0], [0.12, 0, 1], true), knL: [0.05, 0, 0], hipR: LT([0.42, -0.9, -0.04], [-1, -0.3, 0], true), knR: [0.75, 0, 0], ankL: [1.25, 0, 0], ankR: [0.9, 0, 0] },
  SIDE, flip(SIDE),
];
// Schlafend auf dem Rücken / flach auf dem Bauch / auf allen vieren (Zwischenhaltung beim Aufstehen)
const LYING = { hips: [0, 0, 0], spine: [0.02, 0, 0.03], neck: [0.08, 0.1, 0.05], head: [0, 0.4, 0.1], shL: LT([-0.36, -0.93, 0.1], [0.25, -1, -0.1]), elL: [-0.22, 0, 0], shR: LT([0.34, -0.92, 0.12], [-1, -0.1, -0.35]), elR: [-1.35, 0, 0], hipL: [0, 0.35, -0.07], knL: [0.05, 0, 0], hipR: [0, -0.3, 0.12], knR: [0.12, 0, 0], ankL: [0.45, 0, 0], ankR: [0.4, 0, 0] };
const PRONE = { ...DEAD[1], hips: [0, 0, 0], shR: LT([0.82, 0.2, -0.2], [-0.2, 1, -0.05]), elR: [-1.5, 0, 0], neck: [-0.3, 0.1, 0], head: [-0.3, 0.2, 0] };
const FOURS = { hips: [0, 0, 0], spine: [0.42, 0, 0.05], neck: [-0.25, 0, 0], head: [-0.25, 0, 0.1], shL: [-0.95, 0, -0.12], elL: [-0.2, 0, 0], shR: [-1.15, 0, 0.14], elR: [-0.15, 0, 0], hipL: [-1.15, 0, -0.08], knL: [1.5, 0, 0], hipR: [-0.3, 0, 0.1], knR: [1.45, 0, 0], ankL: [0.1, 0, 0], ankR: [0.9, 0, 0] };
// Stufen [Anteil, Hüfthöhe, Hüfte vor/zurück, Neigung, Drehung um die Längsachse, Gelenke]
const RISE = { lying: [[0, 0.95, 0, 0, 0, null], [0.42, 0.47, 0.34, -0.85, 0, FOURS], [0.74, 0.15, 0.6, -Math.PI / 2, 0, PRONE], [1, 0.12, 0.68, -Math.PI / 2, Math.PI, LYING]], prone: [[0, 0.95, 0, 0, 0, null], [0.5, 0.47, 0.34, -0.85, 0, FOURS], [1, 0.12, 0.62, -Math.PI / 2, 0, PRONE]] };
const _R = new THREE.Euler(), _h = new THREE.Vector3();

export class Humanoid {
  constructor(o = {}) {
    const outfit = OUTFITS[o.outfit || 'gown'];
    const skinDef = SKIN[o.skin || (outfit.human ? 'human' : 'zombie')];
    const skin = texMat(skinDef[0], skinDef[1]);
    const top = Array.isArray(outfit.top) ? texMat(outfit.top[0], outfit.top[1]) : skin;
    const bottom = Array.isArray(outfit.bottom) ? texMat(outfit.bottom[0], outfit.bottom[1]) : skin;
    const dark = mat('eyes', () => new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 0.4 }));
    // Zombieaugen: milchig-trüb, nass glänzend und mit schwachem Schimmer – im Lichtkegel gut sichtbar
    const zEye = mat('eyes_z', () => new THREE.MeshStandardMaterial({ color: 0xa8a48c, roughness: 0.12, metalness: 0.0, emissive: 0x3a3418, emissiveIntensity: 0.55 }));
    const teethM = mat('teeth', () => new THREE.MeshStandardMaterial({ color: 0x9a9078, roughness: 0.35 }));
    const hairM = mat('hair' + (o.hair || 0x1a1410), () => new THREE.MeshStandardMaterial({ color: o.hair || 0x1a1410, roughness: 0.8 }));
    const s = o.scale || 1, zombie = !outfit.human, plastic = o.skin === 'plastic', gaunt = zombie ? 1 : 0, seed = (o.seed ?? Math.floor(Math.random() * 997)) % 5;
    const sole = mat('shoe', () => new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.55, vertexColors: true }));
    const mouthM = mat('mouth', () => new THREE.MeshStandardMaterial({ color: 0x1a0505, roughness: 0.3 }));
    const irisM = mat(zombie ? 'iris_z' : 'iris_h', () => new THREE.MeshStandardMaterial({ color: zombie ? 0x6d6f5e : 0x2a1a10, roughness: 0.2 }));
    const whiteM = zombie ? zEye : mat('eye_h', () => new THREE.MeshStandardMaterial({ color: 0xa9a298, roughness: 0.15 }));
    const hairD = mat('hairD' + (o.hair || 0x1a1410), () => new THREE.MeshStandardMaterial({ color: o.hair || 0x1a1410, roughness: 0.7, vertexColors: true, side: THREE.DoubleSide }));
    this.root = new THREE.Group(); this.fein = [];   // Kleinteile im Gesicht: aus der Ferne nicht zu sehen und dann ausgeblendet
    this.body = new THREE.Group(); this.root.add(this.body);
    this.body.scale.setScalar(s);
    const J = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const M = (parent, geo, m, shadow = true) => { const q = new THREE.Mesh(geo, m); q.castShadow = shadow; q.receiveShadow = true; if (!shadow) { q.userData.fein = true; this.fein.push(q); } parent.add(q); return q; };
    this.hips = J(this.body, 0, 0.95, 0);
    M(this.hips, A.pelvisGeo(seed), bottom);
    this.spine = J(this.hips, 0, 0.08, 0);
    const leib = M(this.spine, A.torsoGeo(o.bulk ? 'bulk' : outfit.coat ? 'coat' : 'shirt', seed), top); if (outfit.kit) leib.scale.set(0.97, 1, 0.92);   // Platz unter Kittel und Weste
    if (!o.bulk) M(this.spine, A.yokeGeo(seed, { w: outfit.kit === 'arzt' ? 0.215 : 0.207 }), outfit.kit === 'arzt' ? texMat(outfit.over[0], outfit.over[1], { side: THREE.DoubleSide }) : top);
    if (outfit.over) this._overclothes(M, outfit, seed, texMat(outfit.over[0], outfit.over[1], { side: THREE.DoubleSide }));
    if (outfit.skirt) { const sk = M(this.hips, A.skirtGeo(0.52, 0.165, 0.235, seed), top); sk.position.y = 0.1; sk.material.side = THREE.DoubleSide; }
    if (outfit.coat) { const ct = M(this.hips, A.skirtGeo(0.66, 0.178, 0.25, seed + 5), top); ct.position.y = 0.12; ct.material.side = THREE.DoubleSide; }
    if (o.growths) M(this.spine, A.growthGeo(seed), skin);
    this.neck = J(this.spine, 0, 0.49, -0.008);
    M(this.neck, A.neckGeo(), skin);
    this.head = J(this.neck, 0, 0.066, -0.014);
    // Kopf-Mittelpunkt liegt 0,1 m über dem Halsgelenk; der Unterkiefer ist ein eigenes, passgenaues Stück
    const hg = J(this.head, 0, 0.1, 0); this.head.scale.setScalar(1.13);
    M(hg, A.headGeo(seed, gaunt, !!o.awake, !!o.beard), skin);
    M(hg, A.eyeGeo(), plastic ? skin : whiteM, false); if (!plastic) M(hg, o.awake ? A.irisGeo(0.0074) : A.irisGeo(), o.awake ? mat('iris_w', () => new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.12 })) : irisM, false);
    if (o.awake) M(hg, A.irisGeo(0.0034, 0.0004), mat('pupille', () => new THREE.MeshStandardMaterial({ color: 0x050404, roughness: 0.1 })), false);
    this.jaw = J(this.head, 0, 0.05, -0.02);
    M(this.jaw, A.jawGeo(seed, gaunt, !!o.awake, !!o.beard), skin);
    if (!plastic) {
      M(hg, A.mouthGeo(), mouthM, false);
      const tu = M(hg, A.teethGeo(true), teethM, false); tu.position.set(0, -0.036, -0.047);
      const tl = M(this.jaw, A.teethGeo(false), teethM, false); tl.position.set(0, -0.0, -0.028);
    }
    const tail = o.hairStyle === 'tail', fem = tail || o.hairStyle === 'open';
    if (o.hairStyle !== 'none') M(hg, A.hairGeo(o.hairStyle === 'long' ? 'long' : fem ? o.hairStyle : o.hairStyle === 'neat' ? 'neat' : seed === 3 && zombie ? 'thin' : 'short', seed), hairD);
    if (tail) M(hg, A.ponyGeo(seed), hairD);
    if (!zombie && !plastic) {
      M(hg, A.browGeo(fem ? 0.9 : 1.06, seed), hairD, false);
      const lip = mat('lip' + (fem ? 1 : 0), () => new THREE.MeshStandardMaterial({ color: fem ? 0x8f5550 : 0x93604f, roughness: 0.5, vertexColors: true }));
      M(hg, A.lipGeo(true, fem), lip, false); M(this.jaw, A.lipGeo(false, fem), lip, false);
      if (o.beard) { const bart = mat('bart', () => new THREE.MeshStandardMaterial({ color: 0x39302a, roughness: 0.95, vertexColors: true, side: THREE.DoubleSide })); M(hg, A.moustacheGeo(), bart, false); M(this.jaw, A.beardGeo(seed), bart, false); }
    }
    // Arme
    const sleeve = outfit.kit === 'arzt' ? texMat(outfit.over[0], outfit.over[1], { side: THREE.DoubleSide }) : top;
    const armMat = o.shortSleeves ? skin : sleeve, armCloth = armMat !== skin;
    this.shL = J(this.spine, -0.176, 0.445, 0); this.shR = J(this.spine, 0.176, 0.445, 0);
    M(this.shL, A.limbGeo('upperarm', 0.3, armCloth ? { cloth: 1, seed } : {}), armMat);
    M(this.shR, A.limbGeo('upperarm', 0.3, armCloth && !o.tornSleeve ? { cloth: 1, seed: seed + 3 } : {}), o.tornSleeve ? skin : armMat);
    this.elL = J(this.shL, 0, -0.3, 0); this.elR = J(this.shR, 0, -0.3, 0);
    // lange Ärmel reichen bei Mantel, Uniform und Anzug bis zum Handgelenk
    const longS = outfit.coat || /security|soldier|suit|hazmat|mine|ilyas|sami/.test(o.outfit || '');
    for (const [el, side] of [[this.elL, -1], [this.elR, 1]]) {
      M(el, A.limbGeo('forearm', 0.27, {}), skin);
      if (longS && !(side === 1 && o.tornSleeve)) M(el, A.limbGeo('forearm', 0.27, { cloth: 1, wide: 1.12, until: 0.86, bend: 0.1, seed: side + 2 }), sleeve);
      const h = M(el, A.handGeo(side, zombie), skin); h.position.y = -0.265; el.userData.hand = h;
    }
    // Beine
    this.hipL = J(this.hips, -0.092, -0.05, 0); this.hipR = J(this.hips, 0.092, -0.05, 0);
    const legC = bottom !== skin;
    for (const [h, k] of [[this.hipL, 0], [this.hipR, 1]]) M(h, A.limbGeo('thigh', 0.44, legC ? { cloth: 1, seed: k + seed } : {}), bottom);
    this.knL = J(this.hipL, 0, -0.44, 0); this.knR = J(this.hipR, 0, -0.44, 0);
    for (const [k, n] of [[this.knL, 0], [this.knR, 1]]) {
      M(k, A.limbGeo('calf', 0.4, legC ? { cloth: 1, bend: 0.05, until: 0.98, seed: n + 7 } : {}), bottom);
      const an = J(k, 0, -0.385, 0), f = M(an, A.shoeGeo(), legC ? sole : skin); f.position.set(0, -0.04, -0.05); if (n) this.ankR = an; else this.ankL = an;
    }

    if (o.bulk) {
      // Massige Statur: breite Schultern, dicke Gliedmaßen, der rechte Arm grotesk vergrößert; dazu Halsfessel,
      // Handschellen und abgerissene Infusionsschläuche aus der Kryokammer
      const S = (g, x, y, z) => { for (const c of g.children) if (c.isMesh) c.scale.set(c.scale.x * x, c.scale.y * y, c.scale.z * z); };
      S(this.spine, 1.62, 1.05, 1.78); S(this.hips, 1.5, 1.2, 1.55); S(this.neck, 1.9, 0.9, 1.8);
      S(this.shL, 1.75, 1.02, 1.75); S(this.elL, 1.85, 1.04, 1.85); S(this.shR, 2.35, 1.06, 2.35); S(this.elR, 2.6, 1.1, 2.6);
      for (const h of [this.hipL, this.hipR]) S(h, 1.5, 1, 1.5); for (const k of [this.knL, this.knR]) S(k, 1.55, 1, 1.5);
      this.shL.position.set(-0.285, 0.45, 0); this.shR.position.set(0.3, 0.46, 0); this.hipL.position.x = -0.125; this.hipR.position.x = 0.125;
      this.neck.position.set(0, 0.5, -0.05);
      const steel = mat('koloss_steel', () => new THREE.MeshStandardMaterial({ color: 0x6d7275, roughness: 0.45, metalness: 0.8 }));
      const tube = mat('koloss_tube', () => new THREE.MeshStandardMaterial({ color: 0x9fc4cf, roughness: 0.25, transparent: true, opacity: 0.75 }));
      const col = M(this.neck, new THREE.TorusGeometry(0.125, 0.02, 8, 22), steel); col.rotation.x = Math.PI / 2 - 0.15; col.position.set(0, 0.0, 0.0);
      for (const [e, r] of [[this.elL, 0.07], [this.elR, 0.1]]) { const c = M(e, new THREE.CylinderGeometry(r, r, 0.07, 16, 1, true), steel); c.position.y = -0.235; c.material.side = THREE.DoubleSide; }
      for (const [x, l] of [[-0.09, 0.5], [0.02, 0.34], [0.12, 0.6]]) {
        const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.42, 0.18), new THREE.Vector3(x * 1.4, 0.34, 0.3), new THREE.Vector3(x * 1.6, 0.42 - l * 0.6, 0.31), new THREE.Vector3(x * 1.9, 0.42 - l, 0.25)]);
        M(this.spine, new THREE.TubeGeometry(cv, 12, 0.011, 6), tube);
      }
      this.bulk = true;
    }
    if (o.legless) { this.hipL.visible = false; this.hipR.visible = false; }
    this.human = !!outfit.human;
    this.flinch = 0; this.flinchHead = false; this.deathStyle = 0;
    this.phase = Math.random() * 10;
    this.limp = o.limp ?? (this.human ? 0 : Math.random() < 0.6 ? (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.5) : 0);
    this.tilt = this.human ? 0 : (Math.random() - 0.5) * 0.6;
    this.armStyle = this.human ? 0 : Math.floor(Math.random() * 3);
    this.twitchT = 1 + Math.random() * 4; this.twitch = 0;
    this.pose = o.pose || 'stand';    // stand | lying | sitting | kneel
    this.poseBlend = this.pose === 'stand' ? 0 : 1;
    this.mode = 'idle';
    this.speed = 0;
    this.attackT = 0; this.jawOpen = 0;
    this.lookYaw = 0; this.lookPitch = 0;
    this.time = Math.random() * 10;
    this.crouch = 0;
  }

  // Kleidung und Ausrüstung der Begleiter: offener Arztkittel mit Notfalltasche bzw. Warnweste mit Funkgerät
  _overclothes(M, outfit, seed, over) {
    const P = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = this.spine) => { const q = M(to, geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); return q; };
    const flat = (hex, r = 0.6, k = 0, e = 0) => mat('kit' + hex + r + e, () => new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: k, side: THREE.DoubleSide, ...(e ? { emissive: hex, emissiveIntensity: e } : {}) })), B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    if (outfit.kit === 'arzt') {
      M(this.spine, A.jacketGeo(seed, { gap: 0.2, v: 0.42 }), over); const t = M(this.hips, A.coatTailGeo(0.47, seed + 5), over); t.position.y = 0.11; M(this.spine, A.lapelGeo(), over);
      // Namensschild, Stifte in der Brusttasche
      P(B(0.052, 0.072, 0.003), flat(0xe9ebe6, 0.4), -0.086, 0.27, -0.146, 0.05, 0.28, 0.03); P(B(0.053, 0.018, 0.004), flat(0x1f5f9a, 0.4), -0.086, 0.297, -0.146, 0.05, 0.28, 0.03); P(B(0.02, 0.02, 0.004), flat(0x8a6a52, 0.6), -0.096, 0.27, -0.1475, 0.05, 0.28, 0.03);
      for (const [x, h] of [[0.088, 0x1c2c6a], [0.1, 0x9a1f18]]) P(new THREE.CylinderGeometry(0.0035, 0.0035, 0.05, 6), flat(h, 0.3), x, 0.31, -0.14, 0.06, 0, 0.05);
      // Notfalltasche
      M(this.spine, A.strapGeo(), flat(0x2b1512, 0.85)); const bag = P(A.bagGeo(), mat('bag', () => new THREE.MeshStandardMaterial({ color: 0x7c1f1a, roughness: 0.75, vertexColors: true })), -0.225, -0.12, 0.0, 0, 0, -0.06);
      for (const [w, h] of [[0.075, 0.024], [0.024, 0.075]]) { const c = new THREE.Mesh(B(0.002, h, w), flat(0xdedbd2, 0.6)); c.position.set(-0.0565, 0, 0); bag.add(c); }
    } else {
      M(this.spine, A.jacketGeo(seed, { gap: 0.13, v: 0.34, sleeveless: true, kx: 1.1, kz: 1.2 }), over);
      const refl = mat('reflex', () => new THREE.MeshStandardMaterial({ color: 0xc9cdc8, roughness: 0.32, metalness: 0.35, side: THREE.DoubleSide })); for (const y of [0.03, 0.17]) M(this.spine, A.bandGeo(y, 0.045, seed), refl);
      // Gürtel mit Funkgerät und Schlüsselbund, Kragen der Arbeitsjacke
      const col = new THREE.TorusGeometry(0.07, 0.014, 6, 18, Math.PI * 1.5); P(col, texMat(outfit.top[0], outfit.top[1]), 0, 0.485, 0.0, Math.PI / 2 - 0.2, 0, -Math.PI * 0.25).scale.set(1, 0.85, 1.9);
      P(B(0.036, 0.1, 0.05), flat(0x141517, 0.5), 0.185, 0.05, -0.02, 0, 0, 0.08, this.hips); P(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6), flat(0x141517, 0.5), 0.19, 0.14, -0.035, 0, 0, 0.05, this.hips); P(B(0.006, 0.02, 0.02), flat(0x3cff6a, 0.4, 0, 1.2), 0.204, 0.075, -0.02, 0, 0, 0.08, this.hips);
      const ring = P(new THREE.TorusGeometry(0.018, 0.002, 5, 14), flat(0xb9bcbb, 0.3, 0.8), -0.178, -0.02, -0.05, 0, Math.PI / 2, 0, this.hips); for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(B(0.004, 0.05, 0.011), flat(i % 2 ? 0xb89a4a : 0xaeb2b2, 0.3, 0.8)); k.position.set((i - 1.5) * 0.004, -0.038, (i - 1.5) * 0.008); k.rotation.x = (i - 1.5) * 0.25; ring.add(k); }
    }
  }

  // Zielwinkel der Gelenke je nach Modus berechnen und weich anfahren
  update(dt, st = {}) {
    this.time += dt;
    const sp = this.speed;
    const chase = this.mode === 'chase';
    const stride = this.pose === 'crawl' ? 0.42 : chase ? 0.72 : this.human ? (sp > 2.5 ? 1.25 : 0.85) : 0.62;
    this.phase += (sp / stride) * Math.PI * dt;
    const ph = this.phase;
    const walkAmt = clamp(sp / (this.human ? 1.2 : 0.6), 0, 1);
    const T = {};
    const set = (k, x = 0, y = 0, z = 0) => { T[k] = [x, y, z]; };
    // Grundhaltung
    const lean = this.human ? (sp > 2.5 ? 0.25 : 0.05) + this.crouch * 0.5 : (chase ? 0.3 : 0.18) + (this.bulk ? 0.14 : 0);
    const limpL = this.limp < 0 ? 1 - Math.abs(this.limp) : 1, limpR = this.limp > 0 ? 1 - Math.abs(this.limp) : 1;
    const legA = (chase ? 0.5 : this.human ? (sp > 2.5 ? 0.8 : 0.45) : 0.38) * walkAmt;
    set('hipL', Math.sin(ph) * legA * limpL - this.crouch * 0.9, 0, 0);
    set('hipR', -Math.sin(ph) * legA * limpR - this.crouch * 0.9, 0, 0);
    set('knL', Math.max(0, -Math.sin(ph + 1.2)) * legA * 1.4 * limpL + this.crouch * 1.4, 0, 0);
    set('knR', Math.max(0, Math.sin(ph + 1.2)) * legA * 1.4 * limpR + this.crouch * 1.4, 0, 0);
    for (const q of ['L', 'R']) set('ank' + q, clamp(-0.8 * (T['hip' + q][0] + T['kn' + q][0]), -0.55, 0.5), 0, 0);   // Fuß flach aufsetzen und abrollen
    set('spine', lean + Math.sin(ph * 2) * 0.03 * walkAmt, Math.sin(ph) * 0.1 * walkAmt, (this.human ? 0 : Math.sin(ph) * 0.07 * walkAmt) + this.limp * 0.06);
    set('hips', 0, 0, this.human ? 0 : Math.sin(ph) * 0.04 * walkAmt);
    // Arme
    if (this.human) {
      const aa = 0.35 * walkAmt * (sp > 2.5 ? 1.6 : 1);
      set('shL', -Math.sin(ph) * aa, 0, -0.08); set('shR', Math.sin(ph) * aa, 0, 0.08);
      set('elL', -0.25 - (sp > 2.5 ? 0.9 : 0), 0, 0); set('elR', -0.25 - (sp > 2.5 ? 0.9 : 0), 0, 0);
    } else if (this.bulk) {
      // schwere, pendelnde Arme statt ausgestreckter Hände
      const sw = Math.sin(ph) * 0.42 * Math.max(0.15, walkAmt);
      set('shL', -0.35 - sw, 0, -0.34); set('shR', -0.3 + sw, 0, 0.42); set('elL', -0.55, 0, 0); set('elR', -0.45, 0, 0);
    } else if (chase) {
      const fl = Math.sin(this.time * 3.5) * 0.12;
      set('shL', -1.35 + fl, 0.15, -0.15); set('shR', -1.25 - fl, -0.15, 0.15);
      set('elL', -0.35, 0, 0); set('elR', -0.25, 0, 0);
    } else {
      const sw = Math.sin(ph) * 0.18 * walkAmt;
      if (this.armStyle === 1) { set('shL', -0.9 + sw * 0.5, 0, -0.1); set('shR', sw, 0, 0.12); set('elL', -0.3, 0, 0); set('elR', -0.1, 0, 0); }
      else if (this.armStyle === 2) { set('shL', -sw + 0.1, 0, -0.18); set('shR', sw + 0.1, 0, 0.2); set('elL', -0.1, 0, 0); set('elR', -0.15, 0, 0); }
      else { set('shL', -sw, 0, -0.08); set('shR', sw - 0.5, 0, 0.1); set('elL', -0.15, 0, 0); set('elR', -0.6, 0, 0); }
    }
    // Kopf
    let hx = this.human ? -0.05 : 0.15, hy = this.lookYaw, hz = this.tilt;
    hx += this.lookPitch;
    if (!this.human) {
      this.twitchT -= dt;
      if (this.twitchT <= 0) { this.twitch = (Math.random() - 0.5) * 1.4; this.twitchT = 1.5 + Math.random() * 5; }
      this.twitch = damp(this.twitch, 0, 6, dt);
      hz += this.twitch * 0.6; hy += this.twitch * 0.4;
    }
    if (this.mode === 'search') { hy += Math.sin(this.time * 1.4) * 0.9; hx += Math.sin(this.time * 3.1) * 0.08 - 0.15; }
    if (this.mode === 'alert') { hx -= 0.1; }
    set('neck', hx * 0.4, hy * 0.4, hz * 0.4); set('head', hx * 0.6, hy * 0.6, hz * 0.6);
    // Spezielle Modi
    let jaw = (this.human ? 0.02 : 0.15) + Math.max(0, Math.sin(this.time * 2.3)) * 0.1;
    if (this.mode === 'attack') {
      const a = this.attackT; // 0..1 Ausholen, >1 Zuschlagen
      if (a < 1) { set('spine', -0.15 * a + 0.2, 0, 0); set('shL', -2.3 * a, 0.5 * a, -0.5 * a); set('shR', -2.3 * a, -0.5 * a, 0.5 * a); set('elL', -0.6, 0, 0); set('elR', -0.6, 0, 0); jaw = 0.4 * a; }
      else { set('spine', 0.55, 0, 0); set('shL', -1.5, -0.25, 0); set('shR', -1.5, 0.25, 0); set('elL', -0.1, 0, 0); set('elR', -0.1, 0, 0); jaw = 0.55; }
    } else if (this.mode === 'grab') {
      const k = Math.sin(this.time * 14) * 0.08;
      set('spine', 0.5 + k, 0, 0); set('shL', -1.45, -0.4, 0); set('shR', -1.45, 0.4, 0); set('elL', -0.55, 0, 0); set('elR', -0.55, 0, 0);
      set('neck', 0.3, 0, 0); set('head', 0.2 + k * 2, 0, 0); jaw = 0.4 + Math.abs(Math.sin(this.time * 9)) * 0.3;
    } else if (this.mode === 'bash') {
      const k = Math.sin(this.time * 7);
      set('spine', 0.35, 0, 0); set('shL', -1.6 - k * 0.5, 0, 0); set('shR', -1.6 + k * 0.5, 0, 0); set('elL', -0.4, 0, 0); set('elR', -0.4, 0, 0); jaw = 0.35;
    } else if (this.mode === 'stagger') {
      const k = Math.sin(this.time * 6);
      set('spine', -0.25, 0, k * 0.2); set('shL', -0.6, 0, -0.8); set('shR', -0.4, 0, 0.9); set('elL', -0.8, 0, 0); set('elR', -0.6, 0, 0);
    } else if (this.mode === 'climb') {
      set('spine', 0.6, 0, 0); set('shL', -1.7, 0, 0); set('shR', -1.7, 0, 0); set('hipL', -0.8, 0, 0); set('knL', 1.2, 0, 0);
    } else if (this.mode === 'talk') {
      set('shR', -0.3 + Math.sin(this.time * 2) * 0.2, 0, 0.1); set('elR', -0.9, 0, 0);
    } else if (this.mode === 'injured') {
      set('spine', 0.25, 0, 0.1); set('shL', -0.5, 0.4, -0.3); set('elL', -1.6, 0, 0);
    } else if (this.mode === 'hold') {
      set('shL', -1.2, 0, 0); set('shR', -1.2, 0, 0); set('elL', -0.7, 0, 0); set('elR', -0.7, 0, 0);
    }
    if (this.speech) jaw = Math.max(jaw, this.speech * 0.17);   // spricht auch im Gehen
    if (st.alertGroan) jaw = 0.5;
    // Kriechen und Sterben ersetzen die Gelenkziele vollständig
    if (this.pose === 'crawl') jaw = this._crawlTargets(T, jaw);
    else if (this.pose === 'dead') jaw = this._deadTargets(T);
    // Treffer: kurzes Zurückzucken, ein Kopftreffer reißt den Kopf nach hinten
    if (this.flinch > 0) {
      const f = this.flinch, sd = this.flinchSide || 1;
      this.flinch = Math.max(0, f - dt * 4);
      const add = (k, x, y = 0, z = 0) => { const a = T[k] || [0, 0, 0]; T[k] = [a[0] + x, a[1] + y, a[2] + z]; };
      add('spine', -0.45 * f, 0.1 * f * sd, 0.18 * f * sd);
      add('neck', -(this.flinchHead ? 0.8 : 0.2) * f); add('head', -(this.flinchHead ? 1.0 : 0.25) * f, 0.2 * f * sd, 0.35 * f * sd);
      add('shL', 0.6 * f, 0, -0.35 * f); add('shR', 0.6 * f, 0, 0.35 * f);
      jaw = Math.max(jaw, 0.35 * f);
    }
    this.jawOpen = damp(this.jawOpen, jaw, this.speech ? 24 : 12, dt);
    this.jaw.rotation.x = this.jawOpen;
    // Haltung (liegen / sitzen / knien) einblenden
    const pb = this.poseBlend;
    if (pb > 0.001 && this.pose !== 'crawl' && this.pose !== 'dead') {
      const R = RISE[this.pose], mixT = (P, w) => { for (const k of Object.keys(P)) { const a = T[k] || [0, 0, 0], b = P[k]; T[k] = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]; } };
      if (R) { let i = 0; while (i < R.length - 2 && pb > R[i + 1][0]) i++; const A0 = R[i], B0 = R[i + 1], w = sstep(A0[0], B0[0], pb); if (A0[5]) mixT(A0[5], 1); mixT(B0[5], w); this._rise = [A0, B0, w]; }
      else mixT(this._poseTargets(this.pose), pb);
    }
    const rate = this.mode === 'attack' || this.mode === 'grab' || this.flinch > 0 ? 22 : this.pose === 'dead' ? 14 : this.human ? 12 : 9;
    for (const k of Object.keys(T)) {
      const j = this[k];
      // Konvention der Zielwerte: positiv = nach vorne beugen / Knie anwinkeln; Geometrie erwartet umgekehrtes Vorzeichen
      j.rotation.x = damp(j.rotation.x, -T[k][0], rate, dt);
      j.rotation.y = damp(j.rotation.y, T[k][1], rate, dt);
      j.rotation.z = damp(j.rotation.z, T[k][2], rate, dt);
    }
    // Hüfthöhe
    const bob = Math.abs(Math.sin(ph)) * 0.03 * walkAmt;
    let hipY = 0.95 - bob - Math.abs(this.limp) * 0.02 * Math.max(0, Math.sin(ph)) - this.crouch * 0.32;
    let hipZ = 0, rootRX = 0, rootRY = 0, rootRZ = 0, bx = 0, by = 0, bz = 0;
    if (this.pose === 'crawl') {
      // flach auf dem Bauch, Oberkörper leicht aufgerichtet; Brust liegt über dem Standpunkt
      hipY = 0.95; rootRX = -Math.PI / 2 + (this.dead ? 0.06 : 0.3); bz = 0.9; by = this.dead ? 0.0 : 0.02 + Math.abs(Math.sin(ph)) * 0.025;
    } else if (this.pose === 'dead') {
      // erst sacken die Knie weg, dann kippt der Körper um (Drehpunkt an den Füßen)
      const a = sstep(0, 0.45, pb), b = sstep(0.3, 1, pb);
      hipY = 0.95 - 0.16 * a * (1 - b);
      const s = this.deathStyle;
      if (s === 0) rootRX = Math.PI / 2 * b; else if (s === 1) rootRX = -Math.PI / 2 * b;
      else { rootRZ = (s === 2 ? 1 : -1) * Math.PI / 2 * b; rootRX = -0.45 * sstep(0.7, 1, pb); }
      by = (s < 2 ? 0.115 : 0.175) * b;
    } else if (pb > 0.001) {
      if (RISE[this.pose] && this._rise) {
        // Lage der Hüfte vorgeben; der Drehpunkt (Körpergruppe) ergibt sich daraus
        const [a, b, w] = this._rise, l = (i) => a[i] + (b[i] - a[i]) * w; rootRX = l(3); rootRY = l(4);
        _h.set(0, hipY, 0).applyEuler(_R.set(rootRX, rootRY, 0)); const s = this.body.scale.x; by = l(1) - _h.y; bz = l(2) - _h.z; by *= s; bz *= s;
      } else { const py = this.pose === 'sitting' ? 0.18 : this.pose === 'kneel' ? 0.52 : 0.95; hipY = hipY + (py - hipY) * pb; }
    }
    this.hips.position.y = hipY;
    this.hips.position.z = hipZ;
    this.body.rotation.x = rootRX; this.body.rotation.y = rootRY;
    this.body.rotation.z = rootRZ;
    this.body.position.set(bx, by, bz);
  }

  // Kriechen (beinloser oder verkrüppelter Zombie): Arme ziehen den Körper abwechselnd nach vorn
  _crawlTargets(T, jaw) {
    for (const k of Object.keys(T)) delete T[k];
    const ph = this.phase, set = (k, x = 0, y = 0, z = 0) => { T[k] = [x, y, z]; };
    if (this.dead) {
      set('shL', -2.2, 0, -0.5); set('shR', -1.2, 0, 0.6); set('elL', -0.2, 0, 0); set('elR', -0.6, 0, 0);
      set('spine', 0, 0, 0.05); set('hips', 0, 0, 0); set('neck', 0.1, 0.4, 0.2); set('head', 0.1, 0.6, 0.3);
      set('hipL', 0, 0, -0.08); set('hipR', 0, 0, 0.1); set('knL', 0.1, 0, 0); set('knR', 0.2, 0, 0); set('ankL', 1.1); set('ankR', 1.0);
      return 0.35;
    }
    const moving = this.speed > 0.05;
    const sL = moving ? Math.sin(ph) : Math.sin(this.time * 0.8) * 0.15, sR = moving ? Math.sin(ph + Math.PI) : -sL;
    set('shL', -1.7 - 0.95 * sL, 0, -0.25); set('shR', -1.7 - 0.95 * sR, 0, 0.25);
    set('elL', -0.25 - 0.7 * Math.max(0, Math.cos(ph)), 0, 0); set('elR', -0.25 - 0.7 * Math.max(0, -Math.cos(ph)), 0, 0);
    set('spine', -0.15, 0.12 * sL, 0.1 * sL); set('hips', 0, 0, -0.06 * sL);
    set('neck', -0.45, 0.15 * Math.sin(this.time * 0.7), 0.1 + this.tilt * 0.3); set('head', -0.35 + this.twitch * 0.2, this.lookYaw * 0.5, this.tilt * 0.5);
    set('hipL', -0.1, 0, -0.08); set('hipR', -0.05, 0, 0.1); set('knL', 0.3, 0, 0); set('knR', 0.15, 0, 0); set('ankL', 1.1); set('ankR', 1.0);
    if (this.mode === 'attack' || this.mode === 'grab' || this.mode === 'bash') {
      // nach den Knöcheln greifen
      const k = Math.sin(this.time * 12) * 0.12;
      set('shL', -2.75 + k, 0.1, -0.15); set('shR', -2.75 - k, -0.1, 0.15); set('elL', -0.3, 0, 0); set('elR', -0.3, 0, 0);
      set('neck', -0.6, 0, 0); set('head', -0.4, 0, 0);
      return 0.5 + Math.abs(Math.sin(this.time * 9)) * 0.2;
    }
    return Math.max(jaw, 0.2);
  }

  // Sterben: Knie geben nach, Arme werden schlaff, Kopf fällt zur Seite
  _deadTargets(T) {
    for (const k of Object.keys(T)) delete T[k];
    const pb = this.poseBlend, a = sstep(0, 0.45, pb), b = sstep(0.3, 1, pb), s = this.deathStyle;
    const D = DEAD[s] || DEAD[0], set = (k, x) => { const q = D[k] || [0, 0, 0]; T[k] = [x * a * (1 - b) + q[0] * b, q[1] * b, q[2] * b]; };
    set('hips', 0); set('spine', 0.35); set('neck', 0.3); set('head', 0.4); set('shL', -0.4); set('shR', -0.3); set('elL', -0.5); set('elR', -0.4);
    set('hipL', -0.55); set('hipR', -0.5); set('knL', 1.05); set('knR', 1.0); set('ankL', -0.4); set('ankR', -0.4);
    return 0.25 + 0.2 * b;
  }

  // Treffer anzeigen (side: von welcher Seite der Treffer kam, ±1)
  hit(head, side = 1) { this.flinch = 1; this.flinchHead = !!head; this.flinchSide = side; }

  _poseTargets(p) {
    if (p === 'sitting') return { hips: [0, 0, 0], spine: [-0.25, 0, 0.1], neck: [0.5, 0, 0], head: [0.4, 0.3, 0.3], shL: [0.2, 0, -0.2], shR: [0.1, 0, 0.25], elL: [-0.5, 0, 0], elR: [-0.3, 0, 0], hipL: [-1.5, 0, -0.15], hipR: [-1.45, 0, 0.2], knL: [0.2, 0, 0], knR: [0.5, 0, 0], ankL: [0.35, 0, 0], ankR: [0.3, 0, 0] };
    if (p === 'kneel') { const k = Math.sin(this.time * 4) * 0.12; return { hips: [0, 0, 0], spine: [0.9 + k, 0, 0], neck: [0.4, 0, 0], head: [0.3 + k, 0, 0], shL: [-0.9, 0, -0.1], shR: [-0.8, 0, 0.1], elL: [-0.9, 0, 0], elR: [-1.0, 0, 0], hipL: [-0.2, 0, -0.1], hipR: [-0.2, 0, 0.1], knL: [1.9, 0, 0], knR: [1.9, 0, 0], ankL: [1.0, 0, 0], ankR: [1.0, 0, 0] }; }
    return {};
  }

  setPose(p, instant = false) { this.pose = p; if (instant) this.poseBlend = p === 'stand' ? 0 : 1; }
  // Aufstehen: poseBlend -> 0 über die Dauer
  standUp(dt, dur = 2.2) {
    if (this.pose === 'crawl') return true;   // Kriecher stehen nie auf
    this.poseBlend = Math.max(0, this.poseBlend - dt / dur); if (this.poseBlend === 0) this.pose = 'stand'; return this.poseBlend === 0;
  }

  headWorld(out = new THREE.Vector3()) { this.head.getWorldPosition(out); return out; }
}
