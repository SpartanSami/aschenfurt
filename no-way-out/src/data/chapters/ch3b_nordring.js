// KAPITEL 3, TEIL 2 – HOCHHAUS NORDRING
// Der Verbindungsgang zur U3 läuft unter einem Wohnhochhaus durch, das Rolltor ist zu. Den Schlüssel hat der
// Hausmeister im 11. Stock – und vom Dach soll um 05:20 der letzte Rettungsflug gehen.
// Keller → Aufzug → 4. Stock (Wohnungen, Etagenverteiler) → Aufzug → 11. Stock (Kowalski, Code-Rätsel) → Dach
// (Hubschrauber) → Fassadengondel → Hof (Schleichen am Wrack vorbei) → Keller → Tor zur U3.
// Jede Rasterzelle hat genau einen Boden: Die Stockwerke liegen darum nebeneinander und nur der Schacht verbindet sie.
import { Heli, heliWreck } from '../../world/heli.js';
import { cityBlocks, grabArms } from '../../world/props4.js';
import { placeSafe, safeEntry, loot } from './_safe.js';

const PI = Math.PI, E = -PI / 2, W = PI / 2;                      // Blickrichtung Ost/West
const Y4 = 15, Y11 = 36, YD = 39;                                  // Fußbodenhöhen (EG = 3)
const CODE = '4729', TRESOR = '2408';
const MIETER = [['11', 'Kowalski · Seidel'], ['10', 'Winter · Arslan'], ['9', 'Lehmann · Costa'], ['8', 'Kaminski · Roth'], ['7', 'Özdemir · Lang'], ['6', 'Fischer · Omar'], ['5', 'Santos · Krüger'], ['4', 'Brandt · Hoang'], ['3', 'Yıldız · Becker'], ['2', 'Weiss · Petrov'], ['1', 'Schulte · Novak']];
const DRAUSSEN = { outdoor: true, ambient: 0.2, tint: 0x7a8ac0, wet: true };
// Infizierte im Hof: stehen um das brennende Wrack
const HOF = [
  { id: 'h1', x: 68.5, z: 36.6, type: 'shambler', outfit: 'soldier', yaw: -2.2 }, { id: 'h2', x: 67.6, z: 41.4, type: 'shambler', outfit: 'civilian', yaw: -1.4 },
  { id: 'h3', x: 72.5, z: 45.0, type: 'shambler', outfit: 'civilian2', yaw: 0.1 }, { id: 'h4', x: 60.0, z: 44.6, type: 'wanderer', outfit: 'suit', patrol: [[60, 44.6], [53.5, 48.5], [56, 37.5]] },
  { id: 'h5', x: 63.6, z: 33.2, type: 'shambler', outfit: 'civilian', yaw: -1.9 }, { id: 'h6', x: 49.6, z: 55.4, type: 'sleeper', pose: 'kneel', outfit: 'civilian2', yaw: 0.8, wake: 2.2 },
];
const FLAGS = ['c3b_ziel', 'strom3b', 'liftY', 'im_4', 'og4_an', 'im_11', 'schluessel', 'dach_offen', 'heli_da', 'heli_down', 'gondelY', 'im_hof', 'im_keller', 'kowalski_pills', 'tor_auf', 'safe:safe_ch3b', 'glass:g_fenster', 'mieter', 'fahrt'];

export default {
  id: 'ch3b', startFlag: 'c3b_started', name: 'Das Parkhaus', part: true, partName: 'Hochhaus Nordring',
  tagline: 'Nordring 12 · elf Stockwerke',
  w: 98, h: 62,
  opts: { floor: 'terrazzo', wall: 'stair_wall', ceil: 'concrete', height: 2.8 },
  env: { fog: 0x07090d, fogDensity: 0.045, hemi: 0.05, hemiSky: 0x6a7aa8, hemiGround: 0x15130f, exposure: 1.1, tint: 0xf0f0ea, reverb: [1.7, 2.2], reverbMix: 0.34, wet: true, sleeve: 0x8fb0c4 },

  build(L) {
    // ================= KELLER (y = 0) =================
    const UG = { floor: 'concrete_floor', wall: 'concrete_wall', ceil: 'concrete' };
    L.room('Zugang U3 Nordring', 4, 44, 18, 5, { floor: 's_floor', wall: 's_wall_tile2', ceil: 'concrete', height: 3, wet: true });
    L.door2(22, 46, { id: 'd_gate', kind: 'shutter', axis: 'z', locked: true, lockedText: 'Rolltor zur U3 – abgeschlossen' });
    L.room('Treppe zur U3', 23, 44, 6, 5, { floor: 's_floor', wall: 's_wall_tile2', ceil: 'concrete', height: 3 });
    L.ramp(25, 44, 4, 5, '-x', -2.4, 2.4, { stairs: true, mat: 'concrete' });
    L.solid(23, 44, 1, 2); L.solid(23, 48);
    L.room('Kellergang', 6, 40, 3, 3, { ...UG, height: 2.6, wet: true });
    L.door(7, 43, { id: 'd_keller', kind: 'metal', locked: true, lockedText: 'Kellertür – abgeschlossen' });
    L.room('Kellertreppe', 6, 34, 3, 6, { floor: 'concrete', wall: 'stair_wall', height: 2.7 });
    L.ramp(6, 34, 3, 6, '-z', 0, 3, { stairs: true, mat: 'concrete', ceil: 2.7 });
    L.room('Hausanschlussraum', 2, 40, 3, 3, { ...UG, height: 2.6 });
    L.door(5, 41, { id: 'd_ha', kind: 'metal' });
    L.room('Kellerverschläge', 10, 36, 8, 7, { ...UG, height: 2.5 });
    L.door(9, 41, { id: 'd_lager', kind: 'metal' });
    L.room('Waschküche', 18, 50, 17, 4, { floor: 'h_tile_floor', wall: 'h_tile_wall', ceil: 'concrete', height: 2.7, wet: true });
    L.door(20, 49, { id: 'd_wk' });
    L.door(35, 51, { id: 'd_aussen', kind: 'metal', locked: true, lockedText: 'Hoftür – verriegelt' });
    L.room('Kelleraufgang', 36, 50, 6, 3, { ...DRAUSSEN, floor: 'concrete', wall: 'concrete_wall', wallH: 3.4 });
    L.ramp(36, 50, 6, 3, '+x', 0, 3, { stairs: true, mat: 'concrete', ceil: 5 });
    // ================= ERDGESCHOSS (y = 3) =================
    L.room('Eingangshalle', 5, 24, 12, 10, { floorY: 3, height: 3.1 });
    L.room('Vorplatz', 1, 25, 3, 8, { ...DRAUSSEN, floor: 'pavement', wall: 'facade1', wallH: 8, floorY: 3 });
    L.glass(4, 27, 1, 4, { id: 'g_eingang' });
    // ================= AUFZUG =================
    L.lift('haus', 18, 22, 3, 3, { y: 3, y0: 0, y1: 40, cab: 2.5, kind: 'cab', wall: 'concrete_dark', group: 'haus', floor0: 3, floorH: 3, name: 'Aufzug' });
    const LT = { kind: 'elevator', locked: true, height: 2.2, axis: 'z', lockedText: 'Aufzug – keine Reaktion' };
    L.door(17, 24, { ...LT, id: 'd_l0' });
    // ================= 4. STOCK (y = 15) =================
    const O4 = { floorY: Y4 }, home = (wall, o = {}) => ({ floor: 'parquet', wall, ceil: 'home_ceil', height: 2.7, ...o });
    L.room('4. Stock', 22, 22, 18, 3, { ...O4, height: 2.7 });
    L.solid(31, 22); L.solid(31, 24);
    L.door(31, 23, { id: 'd_brand', kind: 'metal', locked: true, strength: 5, lockedText: 'Brandschutztür – öffnet nur von der anderen Seite' });
    L.door(21, 23, { ...LT, id: 'd_l4' });
    L.room('Wohnung Brandt', 24, 12, 3, 9, home('home_wall', O4));
    L.door(25, 21, { id: 'd_w41' });
    L.room('Bad', 19, 17, 4, 4, { ...O4, floor: 'h_tile_floor', wall: 'h_tile_wall', ceil: 'home_ceil', height: 2.7 });
    L.door(23, 18, { id: 'd_bad4' });
    L.room('Kinderzimmer', 18, 9, 5, 7, home('home_wall3', O4));
    L.door(23, 13, { id: 'd_kind' });
    L.room('Wohnküche', 28, 9, 7, 12, home('home_wall', O4));
    L.door(27, 18, { id: 'd_wohn', open: true });
    L.room('Loch', 35, 12, 1, 1, { ...O4, floor: 'concrete', wall: 'brick', ceil: 'concrete', height: 2.0 });
    L.room('Wohnung Fischer', 36, 9, 5, 6, home('home_wall2', O4));
    L.door(38, 15, { id: 'd_43i', open: true });
    L.room('Diele', 37, 16, 3, 5, home('home_wall2', O4));
    L.door(38, 21, { id: 'd_w43' });
    L.door(25, 25, { id: 'd_w42' });
    L.room('Wohnung Hoang', 22, 26, 11, 7, home('home_wall2', O4));
    L.door(25, 33, { id: 'd_schlaf' });
    L.room('Schlafzimmer', 22, 34, 8, 6, home('home_wall3', O4));
    L.room('Treppenabsatz', 36, 26, 3, 3, { ...O4, height: 2.7 });
    L.door(37, 25, { id: 'd_t4', kind: 'metal', locked: true, lockedText: 'Treppenhaus – dahinter kratzt es' });
    // ================= 11. STOCK (y = 36) =================
    const O11 = { floorY: Y11 };
    L.room('11. Stock', 13, 18, 4, 5, { ...O11, height: 2.7 });
    L.door(17, 22, { ...LT, id: 'd_l11' });
    L.room('Flur West', 14, 3, 3, 15, { ...O11, height: 2.7 });
    L.room('Wohnung Seidel', 4, 16, 8, 7, home('home_wall', O11));
    L.door(12, 20, { id: 'd_seidel', open: true });
    L.room('Flur Nord', 17, 3, 16, 3, { ...O11, height: 2.7 });
    L.room('Dachtreppe', 33, 3, 6, 3, { ...O11, floor: 'concrete', height: 2.8 });
    L.ramp(33, 3, 6, 3, '+x', Y11, 3, { stairs: true, mat: 'concrete', ceil: 2.8 });
    L.room('Vorraum Dach', 39, 3, 2, 3, { floorY: YD, floor: 'concrete', height: 2.8 });
    L.door(41, 4, { id: 'd_dach', kind: 'metal', locked: true, strength: 7, lockedText: 'Dachtür – Codeschloss rechts daneben' });
    // ================= DACH (y = 39) =================
    L.room('Dach', 42, 2, 31, 24, { ...DRAUSSEN, floor: 'roofing', wall: 'concrete_wall', edge: 'facade1', floorY: YD, wallH: 2.8 });
    L.solid(55, 21, 5, 5);
    L.room('Büro 7. Stock', 56, 22, 3, 3, { floorY: 18, height: 2.8, floor: 'h_floor2', wall: 'home_wall', ceil: 'h_ceil' });
    L.room('Einstieg Gondel', 53, 26, 3, 2, { ...DRAUSSEN, floor: 'metal', edge: 'facade1', wall: 'facade1', floorY: YD, wallH: 0 });
    L.lift('gondel', 56, 26, 3, 2, { y: YD, y0: 3, y1: YD, kind: 'gondola', wall: 'facade1', outdoor: true, ambient: 0.2, tint: 0x7a8ac0, ropeTop: 44.4, name: 'Fassadengondel' });
    // ================= HOF (y = 3) =================
    const HF = { ...DRAUSSEN, floor: 'pavement', wall: 'facade2', edge: 'facade1', floorY: 3, wallH: 24 };
    L.room('Innenhof', 42, 28, 54, 31, HF); L.room('Innenhof', 42, 26, 12, 2, HF); L.room('Innenhof', 59, 26, 37, 2, HF); L.room('Innenhof', 73, 2, 23, 24, HF);
    L.glass(56, 25, 3, 1, { id: 'g_fenster' });
    L.skyline({ street: 3, hole: [-20, -20, 118, 82], dim: 1.15, hemi: 0.42, fires: [[1.1, 130, 1.1], [2.9, 190, 0.9], [4.6, 110, 1]] });

    // ================= LICHT =================
    L.light(8, 46.5, { kind: 'tube', mul: 0.75, group: 'gang' }); L.light(14, 46.5, { kind: 'tube', mul: 0.6, mode: 'flicker', speed: 0.6, group: 'gang' }); L.light(20.2, 45.6, { kind: 'tube', mul: 0.55, mode: 'flicker', speed: 1.1, group: 'gang' }); L.light(21.6, 48.3, { kind: 'emergency', mul: 0.6, group: 'gang' }); L.light(24.4, 46.5, { kind: 'tube', mul: 0.6, group: 'gang' });
    L.light(7.5, 41.4, { kind: 'bulb', mul: 0.55, group: 'gang' }); L.light(3.5, 41.5, { kind: 'emergency', mul: 0.8, group: 'gang' });
    L.light(7.5, 36.6, { kind: 'bulb', mul: 0.6, y: 4.0, group: 'haus' });
    L.light(13.6, 39.5, { kind: 'bulb', mul: 0.5, mode: 'flicker', speed: 0.4, group: 'haus' });
    L.lightsAlong(22, 52, 32, 52, 5, (i) => ({ kind: 'tube', mul: 0.55, mode: i === 1 ? 'broken' : 'steady', group: 'haus' }));
    for (const [x, z, m] of [[8.5, 27], [13.5, 27], [8.5, 31.5], [13.5, 31.5]]) L.light(x, z, { kind: 'bulb', mul: 0.75, mode: x > 13 && z > 30 ? 'flicker' : 'steady', group: 'haus', ...(m || {}) });
    L.light(2.4, 29, { kind: 'none', mesh: 'none', color: 0x8fa4d8, intensity: 5, range: 8, y: 6.2, shaft: false });
    L.light(23.6, 23.5, { kind: 'bulb', mul: 0.6, mode: 'flicker', speed: 0.5, group: 'haus' });
    for (const x of [28, 34, 38]) L.light(x, 23.5, { kind: 'bulb', mul: 0.7, group: 'og4' });
    L.light(31.5, 17.6, { kind: 'bulb', mul: 0.55, mode: 'flicker', speed: 0.3, group: 'og4' }); L.light(27, 29.5, { kind: 'bulb', mul: 0.5, group: 'og4' });
    L.light(37.5, 27.5, { kind: 'emergency', mul: 0.9 });
    for (const [x, z, m] of [[14.6, 20.5, 'steady'], [15.5, 15, 'broken'], [15.5, 8.5, 'flicker'], [21, 4.5, 'steady'], [28, 4.5, 'flicker']]) L.light(x, z, { kind: 'bulb', mul: 0.65, mode: m, group: 'haus' });
    L.light(40, 4.4, { kind: 'emergency' });
    L.light(57.5, 23.2, { kind: 'panel', mul: 0.55, mode: 'flicker', speed: 0.8 });
    L.light(52.5, 5.5, { kind: 'none', mesh: 'none', color: 0xffc27a, intensity: 9, range: 9, y: YD + 2.4, shaft: false, group: 'dachlampe' });
    L.light(72, 40, { kind: 'none', mesh: 'none', color: 0xff7a28, intensity: 34, range: 17, mode: 'fire', y: 6.0, shaft: false, group: 'wrack', id: 'l_wrack' });
    L.light(44.2, 50.0, { kind: 'none', mesh: 'none', color: 0xffc890, intensity: 7, range: 8, y: 5.8, shaft: false });
    L.light(58, 29.5, { kind: 'none', mesh: 'none', color: 0x9fb4e8, intensity: 5, range: 9, y: 7.0, shaft: false });

    // ================= KELLER: Einrichtung =================
    L.sign('U3 NORDRING  →', 13, 44.03, { w: 2.6, h: 0.42, y: 2.35, face: 'n', bg: '#0f3f8c', fg: '#ffffff' });
    L.sign('TOR GESCHLOSSEN · SCHLÜSSEL: HAUSMEISTER KOWALSKI, 11. STOCK', 21.97, 44.95, { w: 1.7, h: 0.5, y: 1.65, face: 'e', bg: '#f0d23a', fg: '#111111' });
    L.prop('poster', 18.6, 44.01, { w: 1.0, h: 1.35, text: 'EVAKUIERUNG\nVOM DACH\n\nNORDRING 12\n\nLETZTER FLUG\n05:20 UHR', bg: '#c22a1c', fg: '#ffffff' });
    L.prop('poster', 10.2, 44.01, { w: 0.6, h: 0.85, text: 'BITTE\nRUHE\nBEWAHREN', bg: '#e8eef0' });
    L.prop('bench', 15.6, 48.5, { rot: PI }); L.prop('bin', 12.2, 48.55, {}); L.prop('suitcase', 16.9, 47.9, { open: true, rot: 0.6 }); L.prop('stroller', 9.4, 47.9, { rot: 2.3 });
    L.prop('barricade', 4.5, 46.5, { rot: W, w: 3.4 }); L.prop('ticket_machine', 11.0, 44.45, { rot: 0 });
    L.decal('blood_trail', 11.8, 46.4, { size: 2.6, rot: W }); L.prop('debris', 5.4, 44.8, { w: 1.2, pipe: true });
    L.prop('fusebox', 2.0, 41.5, { rot: W, lightId: 'l_ha' }); L.prop('pipe', 3.5, 40.14, { len: 3, y: 2.3, r: 0.07, rot: W, mat: 'metal_rust' }); L.prop('boxes', 4.2, 42.4, { n: 2 });
    L.sign('HAUSANSCHLUSS', 6.03, 40.6, { w: 0.9, h: 0.2, y: 1.8, face: 'w', bg: '#ffd400', fg: '#111111' });
    for (const [x, z, n] of [[11.6, 38.6, 1], [14.4, 38.6, 2], [11.6, 41.0, 5]]) L.prop('lattice', x, z, { w: 2.4, no: n });
    L.prop('bicycle', 11.2, 37.2, { rot: 0.3 }); L.prop('boxes', 14.6, 37.0, { n: 4 }); L.prop('shelf', 17.6, 38.5, { rot: E, w: 1.8 }); L.prop('barrels', 16.6, 42.2, { n: 2 }); L.prop('suitcase', 12.4, 42.2, { rot: 0.4 });
    L.prop('sink', 19.6, 53.6, { rot: PI }); for (const x of [23, 24, 25, 26]) L.prop('cabinet', x, 53.7, { w: 0.8, rot: PI });
    L.prop('laundry', 28.5, 51.2, { rot: 0.2 }); L.prop('laundry', 31.2, 52.6, { rot: 1.4 }); L.prop('chairs_row', 23.0, 50.4, { n: 3 }); L.prop('trash', 33.6, 53.4, {});
    L.sign('HOF  →', 33.0, 50.03, { w: 1.0, h: 0.26, y: 2.1, face: 'n', bg: '#0d8a44', fg: '#ffffff' });

    // ================= ERDGESCHOSS =================
    L.prop('mailboxes', 10.4, 24.0, { cols: 6, names: ['Schulte', 'Novak', 'Weiss', 'Petrov', 'Yıldız', 'Becker', 'Brandt', 'Hoang', 'Santos', 'Krüger', 'Fischer', 'Omar', 'Özdemir', 'Lang', 'Kaminski', 'Roth', 'Lehmann', 'Costa', 'Winter', 'Arslan', 'Kowalski', 'Seidel'] });
    L.prop('tenantboard', 17.0, 27.4, { rot: E, title: 'NORDRING 12', rows: MIETER });
    L.prop('barricade', 14.9, 32.4, { rot: PI, w: 2.6 });
    L.prop('flatdoor', 14.9, 34.0, { rot: PI, mat: 'door_metal', boards: true, mat2: false });
    L.sign('SIE SIND IM TREPPENHAUS · NEHMT DEN AUFZUG', 14.9, 33.97, { w: 2.4, h: 0.36, y: 5.45, face: 's', bg: '#c9bfa4', fg: '#7a1712' });
    L.sign('TREPPE', 14.9, 33.96, { w: 0.8, h: 0.2, y: 5.85, face: 's', bg: '#0d8a44', fg: '#ffffff' });
    for (const [x, z] of [[8.5, 27.6], [13.2, 27.6], [8.5, 31.0], [13.2, 31.0]]) L.prop('pillar', x, z, { s: 0.44, h: 3.1, band: 0x5a4632 });
    // Möbel gegen die Glasfront geschoben, davor der Aufnahmetisch der Evakuierung
    L.prop('bookshelf', 5.3, 27.4, { rot: W, h: 1.7 }); L.prop('diningtable', 6.0, 28.9, { rot: W }); L.prop('armchair', 5.8, 30.6, { rot: 2.0 });
    L.prop('desk', 12.6, 26.0, { rot: 0.1, papers: true, monitor: false, chair: false }); L.prop('chairs_row', 9.6, 33.6, { n: 4, rot: PI }); L.prop('barricade', 14.6, 29.2, { rot: 0.4, w: 2.2 }); L.prop('trashbag', 12.0, 33.3, { n: 3 }); L.prop('crate', 16.2, 33.0, { rot: 0.2, s: 0.8 });
    L.prop('poster', 12.8, 24.01, { w: 1.1, h: 1.3, text: 'AUFNAHMEPUNKT\nNORDRING 12\n\nNUR EIN GEPÄCKSTÜCK\nKEINE HAUSTIERE\nBISSKONTROLLE\nIST PFLICHT', bg: '#1f3a5a', fg: '#ffffff' });
    L.prop('poster', 14.4, 24.01, { w: 0.6, h: 0.85, text: 'VERMISST\n\nLINA B.\n8 JAHRE\n\nGEFUNDEN!', bg: '#e8e4d8', fg: '#7a1712' }); L.decal('blood_drops', 12.4, 27.0, { size: 1.2 });
    L.prop('plant', 6.0, 24.8, {}); L.prop('stroller', 15.8, 30.0, { rot: 0.7 }); L.prop('bicycle', 16.45, 25.4, { rot: E }); L.prop('suitcase', 12.6, 28.6, { open: true, rot: 2.2 }); L.prop('suitcase', 11.6, 29.6, { rot: 0.5, color: 0x24405a });
    L.prop('sofa', 5.6, 32.0, { rot: W, w: 1.7, color: 0x4a4038 }); L.prop('radiator', 7.0, 24.05, { w: 1.1 });
    L.decal('blood_hand', 5.02, 28.4, { wall: 'w', y: 4.3, size: 0.4 }); L.decal('blood_smear', 9.6, 30.4, { size: 1.5 });
    L.prop('shaftdoors', 18.0, 23.5, { rot: W, y: 0, floors: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ n, y: 3 + n * 3, lit: n !== 2 && n !== 5 && n !== 8, gap: n === 8, color: n === 9 ? 0xff6a24 : undefined, mode: n === 9 ? 'fire' : n % 3 === 0 ? 'flicker' : 'steady' })) });

    // ================= 4. STOCK =================
    L.sign('4. STOCK', 22.03, 22.7, { w: 0.8, h: 0.26, y: Y4 + 1.75, face: 'w', bg: '#d8d2c0', fg: '#1d1c1a' });
    L.sign('WHG 41 · BRANDT', 25.5, 22.03, { w: 0.9, h: 0.16, y: Y4 + 2.32, face: 'n', bg: '#c9b06a', fg: '#241c0c' }); L.sign('WHG 42 · HOANG', 25.5, 24.97, { w: 0.9, h: 0.16, y: Y4 + 2.32, face: 's', bg: '#c9b06a', fg: '#241c0c' }); L.sign('WHG 43', 38.5, 22.03, { w: 0.6, h: 0.16, y: Y4 + 2.32, face: 'n', bg: '#c9b06a', fg: '#241c0c' });
    L.sign('BRANDSCHUTZTÜR · FREIHALTEN', 30.97, 22.5, { w: 0.9, h: 0.2, y: Y4 + 2.4, face: 'e', bg: '#c22a1c', fg: '#ffffff' });
    L.prop('fusebox', 39.97, 23.5, { rot: E, lightId: 'l_og4' }); L.sign('ETAGENVERTEILER 4. OG', 39.96, 22.5, { w: 0.9, h: 0.18, y: Y4 + 1.9, face: 'e', bg: '#ffd400', fg: '#111111' });
    L.prop('trashbag', 29.2, 22.4, {}); L.prop('boxes', 33.2, 24.4, { n: 2 }); L.prop('body', 34.8, 23.2, { cloth: 'civilian', rot: 0.8, blood: true }); L.decal('blood_pool', 34.9, 23.3, { size: 1.5 }); L.decal('blood_trail', 28.0, 23.4, { size: 2.8, rot: W });
    // Brandt: Diele, Bad, Kinderzimmer, Wohnküche
    L.prop('picture', 24.0, 14.6, { rot: W, y: Y4 + 1.5, kind: 1 }); L.prop('picture', 27.0, 15.2, { rot: E, y: Y4 + 1.5, kind: 2 }); L.prop('stroller', 26.2, 12.8, { rot: 2.6 }); L.prop('suitcase', 24.7, 16.4, { open: true, rot: 1.2 }); L.prop('rug', 25.5, 18.4, { w: 1.1, d: 2.6 });
    L.prop('toilet', 19.5, 17.5, { rot: 0 }); L.prop('sink', 21.6, 17.4, { rot: 0 }); L.prop('radiator', 21.4, 20.95, { rot: PI, w: 0.7 }); L.decal('blood_smear', 21.0, 19.2, { size: 1.4 });
    L.prop('homebed', 19.1, 10.6, { rot: 0, w: 1.0, color: 0x6a86a8 }); L.prop('nightstand', 20.2, 9.4, {}); L.prop('toys', 21.0, 12.6, { seed: 3 }); L.prop('teddy', 19.4, 12.0, { rot: 0.5 }); L.prop('wardrobe', 18.4, 14.4, { rot: W, hide: true }); L.prop('window', 21.2, 9.0, { w: 1.3, curtain: 0x8a6a7c }); L.prop('rug', 20.8, 12.6, { w: 1.7, d: 1.7, color: 0x35506a, color2: 0xb08a4a }); L.prop('picture', 23.0, 10.8, { rot: E, y: Y4 + 1.45, kind: 3 });
    L.prop('window', 29.8, 9.0, { w: 1.5 }); L.prop('window', 32.9, 9.0, { w: 1.5 }); L.prop('sofa', 29.6, 13.6, { rot: PI, color: 0x5d4a3c }); L.prop('coffeetable', 29.7, 11.9, {}); L.prop('tvstand', 29.7, 9.6, {}); L.prop('rug', 29.8, 12.0, { w: 2.6, d: 1.8 }); L.prop('bookshelf', 28.25, 10.9, { rot: W }); L.prop('floorlamp', 28.5, 13.4, {});
    L.prop('kitchen', 34.65, 17.8, { rot: E, len: 3.2 }); L.prop('diningtable', 31.0, 18.0, {}); L.prop('woodchair', 30.2, 17.4, { rot: 0.6 }); L.prop('woodchair', 31.7, 18.9, { rot: 2.9 }); L.prop('woodchair', 32.6, 16.6, { rot: 1.1, fallen: true });
    L.prop('debris', 34.35, 11.0, { w: 1.2 }); L.prop('debris', 36.65, 11.0, { w: 1.3 }); L.prop('radiator', 31.4, 9.05, { w: 0.9 });
    // Fischer (43): Schlafzimmer und Diele
    L.prop('homebed', 39.4, 10.8, { rot: 0, w: 1.6, color: 0x5a4a5a }); L.prop('nightstand', 38.2, 9.4, {}); L.prop('wardrobe', 36.4, 14.2, { rot: W }); L.prop('window', 37.2, 9.0, { w: 1.2 }); L.prop('picture', 37.0, 18.4, { rot: W, y: Y4 + 1.5, kind: 2 }); L.prop('bicycle', 39.5, 18.0, { rot: 0 }); L.decal('blood_splat', 38.6, 13.2, { size: 1.4 });
    // Hoang (42): Wohnzimmer, Schlafzimmer mit Tresor
    L.prop('sofa', 30.6, 31.8, { rot: PI, color: 0x3f4d5a }); L.prop('coffeetable', 30.6, 30.2, {}); L.prop('tvstand', 30.6, 26.5, {}); L.prop('bookshelf', 32.75, 28.4, { rot: E }); L.prop('diningtable', 24.4, 30.4, {}); L.prop('woodchair', 23.6, 30.9, { rot: 2.2 }); L.prop('woodchair', 25.3, 29.8, { rot: -0.9 }); L.prop('window', 22.0, 29.2, { rot: W, w: 1.5 }); L.prop('plant', 22.6, 26.6, {}); L.prop('picture', 27.6, 33.0, { rot: PI, y: Y4 + 1.5, kind: 1 }); L.prop('rug', 30.4, 30.0, { w: 2.4, d: 1.7, color: 0x2a4a44 });
    L.prop('homebed', 24.2, 38.6, { rot: PI, w: 1.6, color: 0x7a3a34 }); L.prop('nightstand', 25.6, 39.6, { rot: PI }); L.prop('wardrobe', 29.6, 36.6, { rot: E, hide: true }); L.prop('window', 27.4, 40.0, { rot: PI, w: 1.4 }); L.prop('picture', 22.0, 36.4, { rot: W, y: Y4 + 1.5, kind: 3 });
    L.sign('Linh & Minh · 24. August 2014', 22.03, 36.4, { w: 0.5, h: 0.1, y: Y4 + 1.13, face: 'w', bg: '#c9b06a', fg: '#241c0c' });
    placeSafe(L, 'safe_ch3b', 28.6, 34.3, 0);

    // ================= 11. STOCK =================
    L.sign('11. STOCK', 16.97, 21.2, { w: 0.8, h: 0.26, y: Y11 + 1.75, face: 'e', bg: '#d8d2c0', fg: '#1d1c1a' });
    L.prop('tenantboard', 17.0, 19.4, { rot: E, title: 'NORDRING 12', rows: MIETER });
    L.prop('flatdoor', 14.0, 13.5, { rot: W, no: '112', name: 'KOWALSKI', slit: true }); L.sign('HAUSMEISTER', 14.03, 14.6, { w: 0.7, h: 0.16, y: Y11 + 1.62, face: 'w', bg: '#c9b06a', fg: '#241c0c' });
    L.prop('fusebox', 14.0, 11.6, { rot: W, on: true }); L.sign('ZÄHLER', 14.03, 11.0, { w: 0.5, h: 0.14, y: Y11 + 1.95, face: 'w', bg: '#ffd400', fg: '#111111' });
    L.prop('plant', 16.5, 17.0, {}); L.prop('trashbag', 16.4, 10.0, {}); L.prop('flatdoor', 14.0, 7.2, { rot: W, no: '113', boards: true }); L.prop('radiator', 16.95, 12.6, { rot: E, w: 1.0 });
    for (const x of [19.5, 24.5, 30]) L.prop('window', x, 3.0, { w: 1.7, h: 1.3, curtain: false }); L.prop('body', 26.6, 5.3, { cloth: 'civilian', rot: 1.4, blood: true }); L.decal('blood_pool', 26.4, 5.1, { size: 1.6 }); L.prop('suitcase', 23.0, 5.4, { open: true, rot: 0.3 }); L.prop('radiator', 27.2, 3.05, { w: 1.0 });
    L.sign('DACH · NUR EVAKUIERUNG  →', 25.0, 5.97, { w: 2.2, h: 0.34, y: Y11 + 2.2, face: 's', bg: '#c22a1c', fg: '#ffffff' });
    L.prop('sofa', 5.0, 20.0, { rot: W, color: 0x6a5a3a }); L.prop('coffeetable', 6.6, 20.0, { rot: W }); L.prop('bookshelf', 9.6, 16.25, {}); L.prop('window', 4.0, 17.8, { rot: W, w: 1.5 }); L.prop('window', 7.0, 16.0, { w: 1.5 }); L.prop('armchair', 6.4, 22.1, { rot: PI }); L.prop('tvstand', 9.2, 22.6, { rot: PI }); L.prop('floorlamp', 4.5, 22.4, {}); L.prop('rug', 6.8, 20.0, { w: 2.4, d: 2.0, color: 0x5a2622 });

    // ================= DACH =================
    L.sign('KEIN ZUTRITT · CODE ERFORDERLICH', 40.97, 5.5, { w: 0.9, h: 0.18, y: YD + 1.75, face: 'e', bg: '#c22a1c', fg: '#ffffff' });
    L.prop('parapet', 47.5, 25.87, { rot: W, len: 11 }); L.prop('parapet', 66.5, 25.87, { rot: W, len: 13 }); L.prop('parapet', 72.87, 14, { len: 24 }); L.prop('parapet', 53.13, 27, { len: 2, h: 1.05, mat: 'metal' }); L.prop('parapet', 54.5, 27.87, { rot: W, len: 3, h: 1.05, mat: 'metal' });
    L.prop('ventunit', 47.6, 12.4, { rot: 0.0 }); L.prop('ventunit', 47.6, 15.6, {}); L.prop('ventunit', 66.4, 19.6, { rot: W, w: 2.2 }); L.prop('ventunit', 69.6, 6.0, {}); L.prop('antenna', 70.2, 22.6, { h: 7 }); L.prop('antenna', 44.0, 21.8, { h: 5 }); for (const [x, z] of [[44.4, 9.2], [45.6, 9.6], [68.0, 23.4]]) L.prop('satdish', x, z, { rot: 0.4 });
    L.prop('sheet_sign', 59.5, 12.0, { w: 7.5, d: 3.4, text: 'HILFE' });
    L.prop('desk', 47.6, 4.6, { rot: 0, monitor: false, papers: true, chair: false }); L.prop('barricade', 50.6, 6.4, { w: 2.4 }); L.prop('floodlight', 52.6, 4.6, { rot: 0.5 }); L.prop('crate', 45.2, 3.4, { rot: 0.2 }); L.prop('crate', 46.2, 3.2, { rot: -0.1, s: 0.8 });
    for (const [x, z, r] of [[54.2, 8.0, 0.4], [55.0, 8.7, 1.4], [62.8, 16.2, 2.0], [51.0, 15.4, 0.2]]) L.prop('suitcase', x, z, { rot: r, open: z > 15, color: x > 60 ? 0x24405a : undefined }); L.prop('teddy', 53.6, 8.8, { rot: 1 });
    L.prop('flare', 56.4, 9.4, { rot: 0.3, group: 'fackeln', power: 6 }); L.prop('flare', 63.2, 9.0, { rot: 1.4, group: 'fackeln', power: 6 }); L.prop('flare', 60.0, 15.6, { rot: 2.2, group: 'fackel', lightId: 'l_fackel', power: 12 });
    L.prop('body', 64.6, 13.6, { cloth: 'soldier', rot: 2.4, blood: true }); L.decal('blood_pool', 64.5, 13.5, { size: 1.6 });
    L.prop('davit', 56.4, 25.0, { y: 41.8 }); L.prop('davit', 58.6, 25.0, { y: 41.8 });
    L.sign('FASSADENGONDEL', 54.97, 23.6, { w: 1.6, h: 0.3, y: YD + 1.9, face: 'e', bg: '#ffd400', fg: '#111111' }); L.sign('→', 54.96, 24.7, { w: 0.4, h: 0.3, y: YD + 1.9, face: 'e', bg: '#ffd400', fg: '#111111' });

    // ================= HOF =================
    for (const [x, z, r, k] of [[79.5, 34, 0.2, 'suv'], [84.6, 40, 0.1, 'limo'], [80.4, 47.5, 1.4, 'kombi']]) L.prop('car', x, z, { rot: r, kind: k, lights: false });
    L.prop('dumpster', 43.2, 31.2, { rot: W }); L.prop('dumpster', 43.2, 34.0, { rot: W }); L.prop('dumpster', 46.6, 40.2, { rot: 0.1 }); L.prop('trashbag', 44.6, 32.4, {}); L.prop('trashbag', 45.0, 41.2, {});
    for (const [x, z] of [[52, 33.5], [50.5, 43.5], [63.5, 52.5], [78, 12], [86, 20], [88, 52]]) L.prop('tree', x, z, {});
    L.prop('bench', 54.6, 31.2, { rot: 0.1 }); L.prop('bench', 48.2, 46.6, { rot: W }); L.prop('concrete_barrier', 57.6, 34.6, { rot: 0.4 }); L.prop('concrete_barrier', 47.0, 36.6, { rot: 1.2 }); L.prop('concrete_barrier', 52.6, 39.8, { rot: 1.9 });
    L.prop('streetlamp', 45.0, 53.6, { rot: W }); L.prop('bicycle', 42.6, 45.4, { rot: 0 }); L.prop('debris', 66.0, 38.8, { w: 2.2, pipe: true }); L.prop('debris', 76.0, 43.6, { w: 2.4, pipe: true }); L.prop('sandbags', 60.0, 29.0, { rot: 0.2 });
    L.sign('WASCHKÜCHE · KELLER  ↓', 42.03, 54.4, { w: 1.7, h: 0.34, y: 4.9, face: 'w', bg: '#0d8a44', fg: '#ffffff', glow: true }); L.decal('blood_trail', 47.0, 49.6, { size: 3 });

    // ================= GEGENSTÄNDE =================
    L.item('ammo', 16.9, 48.4, { id: 'a3b_1', h: 0.03, rounds: 10 }); L.item('bandage', 17.4, 38.0, { id: 'b3b_1', h: 0.95 }); L.item('ammo', 14.8, 37.4, { id: 'a3b_2', h: 0.03, rounds: 10 }); L.item('scalpel', 24.0, 53.4, { id: 's3b_1', h: 0.03 });
    L.item('bandage', 6.2, 30.4, { id: 'b3b_2', h: 0.03 });
    L.item('doc', 34.45, 16.6, { id: 'd3b_brandt', doc: 'c3b_brandt', h: 0.95 }); L.item('bandage', 21.7, 17.9, { id: 'b3b_3', h: 0.03 }); L.item('ammo', 31.2, 18.0, { id: 'a3b_3', h: 0.78, rounds: 10 }); L.item('pills', 20.3, 9.5, { id: 'p3b_1', h: 0.52 });
    L.item('ammo', 38.3, 9.6, { id: 'a3b_4', h: 0.52, rounds: 10 }); L.item('medkit', 24.5, 30.3, { id: 'm3b_1', h: 0.78 }); L.item('doc', 30.4, 30.2, { id: 'd3b_tresor', doc: 'c3b_tresor', h: 0.46 }); L.item('bottle', 23.4, 32.4, { id: 'f3b_1', h: 0.03 });
    L.item('ammo', 9.4, 17.0, { id: 'a3b_5', h: 0.03, rounds: 12 }); L.item('bandage', 6.6, 20.0, { id: 'b3b_4', h: 0.46 }); L.item('scalpel', 10.8, 22.0, { id: 's3b_2', h: 0.03 });
    L.item('doc', 47.2, 4.6, { id: 'd3b_liste', doc: 'c3b_liste', h: 0.8 }); L.item('ammo', 65.4, 14.2, { id: 'a3b_6', h: 0.03, rounds: 14 }); L.item('medkit', 48.6, 4.6, { id: 'm3b_2', h: 0.8 }); L.item('bandage', 52.4, 24.2, { id: 'b3b_5', h: 0.03 });
    L.item('ammo', 44.2, 36.0, { id: 'a3b_7', h: 0.03, rounds: 10 }); L.item('bottle', 45.6, 29.6, { id: 'f3b_2', h: 0.03 }); L.item('bottle', 44.0, 43.4, { id: 'f3b_3', h: 0.03 });

    // ================= INTERAKTIONEN =================
    L.interact('ha', 2.25, 41.5, { prompt: 'Hauptschalter umlegen', y: 1.35, radius: 1.5, repeat: true, enabled: (g) => !!g.state.flags.c3b_ziel && !g.state.flags.strom3b });
    L.interact('tor', 21.95, 48.45, { prompt: 'Schlüsselschalter', y: 1.3, radius: 1.3, mesh: 'switch', rot: E, repeat: true, enabled: (g) => !g.state.flags.tor_auf });
    L.interact('mieter', 16.8, 27.4, { prompt: 'Mietertafel lesen', y: 4.5, radius: 1.5, repeat: true }); L.interact('mieter2', 16.8, 19.4, { prompt: 'Mietertafel lesen', y: Y11 + 1.5, radius: 1.4, repeat: true });
    L.interact('sicherung', 39.75, 23.5, { prompt: 'Sicherungen einschalten', y: Y4 + 1.35, radius: 1.4, repeat: true, enabled: (g) => !g.state.flags.og4_an });
    L.interact('kowalski', 14.2, 13.5, { prompt: 'Anklopfen', y: Y11 + 1.3, radius: 1.5, repeat: true, enabled: (g) => !g.state.flags.schluessel && !g.story.running.has('c3b_kowalski') });
    L.interact('zaehler', 14.2, 11.6, { prompt: 'Zählerkasten öffnen', y: Y11 + 1.35, radius: 1.3, enabled: (g) => !!g.state.flags.kowalski_pills });
    L.interact('pad_dach', 40.93, 5.0, { prompt: 'Codeschloss', y: YD + 1.35, radius: 1.3, mesh: 'panel', rot: E, repeat: true, enabled: (g) => !g.state.flags.dach_offen });
    L.interact('fackel', 60.0, 15.6, { prompt: 'Signalfackel zünden', y: YD + 0.2, radius: 1.7, enabled: (g) => !g.state.flags.heli_da });
    L.interact('klopfen', 36.2, 51.5, { prompt: 'An die Kellertür klopfen', y: 1.2, radius: 1.5, repeat: true, enabled: (g) => !!g.state.flags.im_hof && !g.state.flags.im_keller });

    // ================= GEGNER =================
    [26.0, 27.5, 28.7, 30.1, 31.6].forEach((z, i) => L.zombie(2.7 - (i % 2) * 0.7, z, { id: 'e' + (i + 1), type: 'shambler', state: 'dormant', wake: 99, yaw: E + (i - 2) * 0.12, outfit: ['civilian', 'suit', 'civilian2', 'gown', 'security'][i], spawnIf: (f) => !f.im_4 }));
    L.zombie(16.0, 40.2, { id: 'zk_1', type: 'crawler', state: 'dormant', wake: 2.2, yaw: 1.2, outfit: 'civilian' });
    L.zombie(20.4, 19.6, { id: 'z4_1', type: 'crawler', state: 'dormant', wake: 1.7, yaw: PI * 1.2, outfit: 'civilian2' });
    L.zombie(33.0, 14.4, { id: 'z4_2', type: 'wanderer', outfit: 'civilian', patrol: [[33, 14.4], [31.8, 10.6], [33.4, 19.4]] });
    L.zombie(38.4, 12.6, { id: 'z4_3', type: 'sleeper', pose: 'kneel', outfit: 'suit', yaw: 0.6, wake: 2.4 });
    L.zombie(28.0, 28.8, { id: 'z4_4', type: 'shambler', outfit: 'civilian2', yaw: 2.4 });
    [[36.7, 27.2], [37.9, 27.4], [37.4, 28.4]].forEach(([x, z], i) => L.zombie(x, z, { id: 't' + (i + 1), type: 'shambler', state: 'dormant', wake: 99, yaw: 0, outfit: ['civilian', 'security', 'civilian2'][i], spawnIf: (f) => !f.im_11 }));
    L.zombie(8.4, 18.4, { id: 'z11_1', type: 'sleeper', pose: 'kneel', outfit: 'civilian', yaw: 2.0, wake: 2.4 });
    L.zombie(29.5, 4.5, { id: 'z11_2', type: 'wanderer', outfit: 'suit', patrol: [[30.5, 4.5], [18.5, 4.5]] });
    [[56.7, 22.9], [58.2, 22.8], [57.4, 23.9], [58.4, 24.2], [56.6, 24.2]].forEach(([x, z], i) => L.zombie(x, z, { id: 'w' + (i + 1), type: 'shambler', state: 'dormant', wake: 99, yaw: PI, outfit: ['suit', 'civilian', 'civilian2', 'suit', 'security'][i], spawnIf: (f) => !f.im_hof }));
    for (const d of HOF) L.zombie(d.x, d.z, { ...d, spawnIf: (f) => !!f.im_hof && !f.im_keller });

    // ================= AUSLÖSER & CHECKPOINTS =================
    L.trigger('tor', 16, 44, 6, 5); L.trigger('kellergang', 6, 40, 3, 3); L.trigger('halle', 5, 24, 12, 9, { yMin: 2.4 });
    L.trigger('flur4', 22, 22, 3, 3, { yMin: 12 }); L.trigger('kind', 18, 9, 5, 7, { yMin: 12 }); L.trigger('flurost', 32, 22, 8, 3, { yMin: 12 });
    L.trigger('flur11', 13, 18, 4, 5, { yMin: 30 }); L.trigger('dach', 42, 2, 8, 10, { yMin: 38 }); L.trigger('gondel', 56, 26, 3, 2, { yMin: 38 });
    L.trigger('hof', 42, 28, 54, 31, { yMin: 2 }); L.trigger('wk', 18, 50, 16, 4); L.trigger('exit', 27, 44, 2, 5);
    L.checkpoint('start', 5.9, 46.4, E); L.checkpoint('strom', 5.9, 41.6, E + 0.6); L.checkpoint('og4', 23.0, 23.5, E); L.checkpoint('og4b', 38.6, 23.5, W);
    L.checkpoint('og11', 14.6, 20.4, 0); L.checkpoint('dach', 57.0, 17.0, PI); L.checkpoint('hof', 57.4, 29.0, W); L.checkpoint('keller', 32.6, 51.8, W);
  },

  ambience(g) { const d = g.state.flags.dach_offen && !g.state.flags.im_keller; g.audio.loop('amb', d ? 'amb_roof' : 'amb_house', { vol: d ? 0.55 : 0.5, bus: 'amb', reverb: false }); },

  onLoad(c, info) {
    const g = c.g, f = g.state.flags, lv = g.level;
    if (!info.restored) { for (const k of FLAGS) delete f[k]; c.setClock('05:17'); }
    if (!c.npc('mine')) c.addNpc('mine', 6.6, 45.3, { mode: 'follow' });
    if (!c.npc('ilyas')) c.addNpc('ilyas', 6.9, 47.0, { mode: 'follow' });
    const l = c.lift('haus'), gd = c.lift('gondel');
    if (f.liftY) l.place(f.liftY, g);
    if (f.gondelY) gd.place(f.gondelY, g);
    l.addInteract({ id: 'lift_a', x: 0.75, z: 1.25, y: 1.25, radius: 1.35, prompt: 'Taste 11 drücken', repeat: true, enabled: (q) => !!q.state.flags.strom3b && !q.state.flags.im_4 && !q.state.flags.fahrt });
    l.addInteract({ id: 'lift_b', x: 0.75, z: 1.25, y: 1.25, radius: 1.35, prompt: 'Taste 11 drücken', repeat: true, enabled: (q) => !!q.state.flags.og4_an && !q.state.flags.im_11 && !q.state.flags.fahrt });
    gd.addInteract({ id: 'gondel_ab', x: 1.05, z: 0.1, y: 1.0, radius: 1.5, prompt: 'Gondel herunterlassen', repeat: true, enabled: (q) => !!q.state.flags.heli_down && !q.state.flags.gondelY && !q.state.flags.fahrt });
    delete f.fahrt;
    // Stromkreise, die erst im Lauf der Handlung angehen
    if (!f.strom3b) c.power('haus', false); if (!f.og4_an) c.power('og4', false);
    if (!f.heli_da) c.power('fackel', false); c.power('wrack', !!f.heli_down);
    gd.setGate('west', !f.gondelY); if (f.gondelY) gd.setGate('sued', true);
    // Nachbarhäuser rund um den Hof, darüber die Stadt
    cityBlocks(lv, [
      { x0: 18, z0: 26, x1: 41.99, z1: 44, y0: 26, y1: YD, mat: 'facade1' }, { x0: 10, z0: 44, x1: 41.99, z1: 59, y0: 26, y1: 27, mat: 'facade2' },
      { x0: 96.01, z0: -14, x1: 116, z1: 76, y0: 3, y1: 27, mat: 'facade2' }, { x0: 20, z0: 59.01, x1: 96, z1: 78, y0: 3, y1: 27, mat: 'facade2' }, { x0: 73, z0: -14, x1: 96, z1: 1.99, y0: 3, y1: 27, mat: 'facade2' },
    ]);
    const s = (g.nordring = { arme: grabArms(lv, 18.02, 3 + 8 * 3, 23.5, W), heli: null, last: 0, rauch: 0 });
    if (!f.heli_down) s.heli = new Heli(lv); else heliWreck(lv, 72, 3, 40, 0.7);
    lv.updaters.push((dt) => {
      const h = s.heli, p = g.player.pos;
      if (h && h.g.visible) {
        if (h.aim && !h.spin) { h.aim.x += (p.x - h.aim.x) * Math.min(1, dt * 1.6); h.aim.z += (p.z - h.aim.z) * Math.min(1, dt * 1.6); h.aim.y = p.y; }
        s.last -= dt; if (s.last <= 0) { s.last = 0.15; g.audio.loop('heli_l', 'heli', { pos: h.g.position.clone(), vol: 0.95, bus: 'sfx', ref: 13, rolloff: 0.8 }); }
      }
      if (g.state.flags.heli_down && p.y > 1 && p.x > 41) { s.rauch -= dt; if (s.rauch <= 0) { s.rauch = 0.4; g.fx.puff(72, 5.2, 40, { n: 12, w: 2.0, d: 2.0, size: 2.0, life: 3.2, color: 0x2c2622, rise: true }); g.fx.puff(72, 4.0, 40, { n: 10, w: 1.4, d: 1.4, size: 0.14, life: 1.5, color: 0xff8a30, rise: true }); } }
    });
    const oben = f.dach_offen && !f.im_keller;
    c.rain(!!oben); if (oben) g.scene.fog.density = f.im_hof ? 0.021 : 0.011;
    if (f.heli_down && !f.im_keller) g.audio.loop('brand', 'fire_loop', { pos: { x: 72, y: 4, z: 40 }, vol: 0.9, bus: 'sfx', ref: 5, rolloff: 1 });
    if (!f.im_4) for (const [i, z] of g.zombies.filter((q) => /^e\d$/.test(q.id)).entries()) z.command({ type: 'bash', door: { bash: () => { const p = g.player.pos; if (p.y < 6 && p.x < 18 && p.z < 35 && Math.random() < 0.55) c.sound('glass_wall', [4.2, 4.4, 26.5 + i], { vol: 0.5, rate: 0.85 + Math.random() * 0.25 }); } } });
  },

  script: [
    {
      id: 'c3b_start', when: 'start', if: (c) => !c.get('c3b_started'), do: async (c) => {
        c.objective('Folge dem Verbindungsgang zur U3.');
        await c.wait(1.6);
        await c.lines([
          { s: 'ilyas', t: 'Der Gang läuft unter dem Hochhaus am Nordring durch. Dahinter liegt die U3.', v: 'i3b_a' },
          { s: 'mine', t: 'Riecht ihr das? Über uns brennt etwas.', v: 'm3b_a' },
        ]);
        c.flag('c3b_started');
        c.checkpoint('start');
      },
    },
    {
      id: 'c3b_tor', when: 'enter:tor', if: (c) => !c.get('c3b_ziel'), do: async (c) => {
        const il = c.npc('ilyas');
        c.look(21.9, 1.6, 45.6, 2.2); await c.wait(1.0); c.unlook();
        await c.lines([
          { s: 'sami', t: 'Zu. „Schlüssel beim Hausmeister: Kowalski, elfter Stock.“', d: 3 },
          { s: 'mine', t: 'Und hier: Evakuierung vom Dach. Der letzte Flug geht um 05:20.', v: 'm3b_b' },
          { s: 'sami', t: 'Das ist in drei Minuten.', d: 1.8 },
          { s: 'ilyas', t: 'Elf Stockwerke. Ohne Strom fährt kein Aufzug. Der Hauptschalter muss hier unten sein.', v: 'i3b_b' },
          { s: 'mine', t: 'Ein Hubschrauber, Sami. Wir könnten in zehn Minuten hier raus sein.', v: 'm3b_c' },
        ]);
        c.flag('c3b_ziel');
        c.objective('Geh in den Keller (Metalltür im Gang) und schalte den Hauptstrom ein.');
        if (il) { if (Math.hypot(il.pos.x - 7.5, il.pos.z - 44.6) > 1.2) await Promise.race([il.goTo(7.9, 44.7), c.wait(9)]); c.sound('unlock', [7.5, 1.1, 43.5], { vol: 0.8 }); }
        c.unlock('d_keller'); c.open('d_keller');
        if (il) il.goTo(3.6, 42.2);
        c.say('ilyas', 'Kellertüren sind überall gleich.', { v: 'i3b_c' });
      },
    },
    { id: 'c3b_keller_zu', when: 'locked:d_keller', once: false, do: async (c) => { c.say('sami', 'Abgeschlossen. Erst mal zum Tor.', { d: 2 }); } },
    {
      id: 'c3b_schalter', when: 'interact:ha', do: async (c) => {
        const g = c.g, il = c.npc('ilyas');
        g.hands.reach(); c.sound('power_on', [2.2, 1.4, 41.5], { vol: 0.9 });
        await c.wait(0.4); c.power('haus', true); await c.wait(0.9);
        c.power('haus', false); c.sound('power_down', [2.2, 1.4, 41.5], { vol: 0.8 }); c.sound('glitch', [2.2, 1.4, 41.5], { vol: 0.5 }); g.fx.puff(2.4, 1.5, 41.5, { n: 30, w: 0.2, d: 0.2, size: 0.05, life: 0.5, color: 0xffd070 });
        await c.wait(0.8);
        if (il) { if (Math.hypot(il.pos.x - 2.9, il.pos.z - 41.4) > 0.8) { if (il.pos.x > 5) il.teleport(4.3, 41.6, W); await Promise.race([il.goTo(2.95, 42.1), c.wait(4)]); } il.stay(); il.yaw = W; }
        await c.lines([
          { s: 'ilyas', t: 'Er springt wieder raus, sobald man loslässt. Lass mich.', v: 'i3b_d' },
          { s: 'ilyas', t: 'Ich halte ihn fest. Solange ich drücke, habt ihr Strom. Fahrt ihr beide.', v: 'i3b_e' },
        ]);
        c.sound('power_on', [2.2, 1.4, 41.5], { vol: 1 }); c.power('haus', true); c.flag('strom3b');
        await c.lines([
          { s: 'mine', t: 'Wir holen dich. Versprochen.', v: 'm3b_d' },
          { s: 'ilyas', t: 'Und wenn oben Platz ist, sagt ihnen: Hier unten ist noch einer.', v: 'i3b_f' },
        ]);
        c.objective('Geh mit Mine die Kellertreppe hinauf und nimm den Aufzug in den 11. Stock.');
        c.checkpoint('strom');
      },
    },
    {
      id: 'c3b_halle', when: 'enter:halle', if: (c) => c.get('strom3b') && !c.get('im_4'), do: async (c) => {
        c.unlock('d_l0'); c.sound('elevator_ding', [17.5, 5, 24.5], { vol: 0.8 }); c.open('d_l0');
        await c.wait(0.5); c.sound('glass_wall', [4.2, 4.4, 28.5], { vol: 1 }); c.sting(); c.shake(0.15);
        await c.lines([{ s: 'mine', t: 'Das Treppenhaus ist verrammelt. Der Aufzug … er geht. İlyas hat es geschafft.', v: 'm3b_e' }]);
        await c.wait(2); c.sound('glass_wall', [4.2, 4.4, 29.5], { vol: 1, rate: 0.8 }); c.sound('glass_break', [4.2, 4.6, 29.5], { vol: 0.25, rate: 1.4 });
        c.objective('Steig in den Aufzug und drücke die 11. Die Scheibe hält nicht ewig.');
      },
    },
    { id: 'c3b_mieter', when: ['interact:mieter', 'interact:mieter2'], once: false, do: async (c) => { c.doc('c3b_mieter'); if (!c.get('mieter')) { c.flag('mieter'); c.fact('Mietertafel Nordring 12: 1 Schulte, Novak · 2 Weiss, Petrov · 3 Yıldız, Becker · 4 Brandt, Hoang · 5 Santos, Krüger · 6 Fischer, Omar · 7 Özdemir, Lang · 8 Kaminski, Roth · 9 Lehmann, Costa · 10 Winter, Arslan · 11 Kowalski, Seidel'); } } },
    {
      id: 'c3b_fahrt1', when: 'interact:lift_a', once: false, do: async (c) => {
        const g = c.g, l = c.lift('haus');
        if (!(await einsteigen(c, l, 'd_l0'))) return;
        c.loop('lift_m', 'elevator_motor', [19.5, 5, 23.5], { vol: 0.6, bus: 'sfx', ref: 3 });
        const r = l.go(Y4, { speed: 2.0, accel: 0.9 });
        await c.lines([{ s: 'mine', t: 'Der letzte Flug. Ich hatte schon aufgehört, daran zu glauben.', v: 'm3b_f' }]);
        await r;
        c.stopLoop('lift_m', 0.15); c.shake(0.55); c.sound('metal_creak', [19.5, 18, 23.5], { vol: 1 }); c.lightMode('haus_lampe', 'flicker');
        c.flag('liftY', Y4); c.flag('im_4'); for (const z of [...g.zombies]) if (/^e\d$/.test(z.id)) c.despawn(z.id);
        await c.wait(0.9);
        c.say('sami', 'Vierter Stock. Warum halten wir?', { d: 2 }); await c.wait(1.4);
        c.unlock('d_l4'); c.open('d_l4'); delete g.state.flags.fahrt;
        const m = c.npc('mine'); if (m) { m.goTo(20.3, 24.3).then(() => { if (!c.get('og4_an')) m.stay(); }); }
        await c.lines([
          { s: 'mine', t: 'Kein Strom auf dieser Etage. Der Verteiler hängt da hinten – hinter der Brandschutztür.', v: 'm3b_g' },
          { s: 'mine', t: 'Ich halte den Aufzug hier. Ohne ihn sitzen wir fest. Beeil dich.', v: 'm3b_h' },
        ]);
        c.objective('Schalte im 4. Stock den Etagenverteiler hinter der Brandschutztür ein.');
      },
    },
    { id: 'c3b_flur4', when: 'enter:flur4', do: async (c) => { c.checkpoint('og4'); await c.wait(1.5); c.msg('unknown', 'UNBEKANNT', 'Brandschutztüren öffnen nur in Fluchtrichtung. Familie Brandt hat ein Loch in der Wand.'); } },
    { id: 'c3b_brand', when: 'locked:d_brand', once: false, do: async (c) => { c.say('sami', 'Geht nur von der anderen Seite auf. Vielleicht komme ich durch die Wohnungen herum.', { d: 3 }); c.objective('Finde durch die Wohnungen einen Weg hinter die Brandschutztür.'); } },
    { id: 'c3b_kind', when: 'enter:kind', do: async (c) => { await c.wait(1.4); c.say('sami', '… Hier hat ein Kind gewohnt.', { d: 2.4 }); } },
    { id: 'c3b_brief', when: 'closed:c3b_brandt', do: async (c) => { await c.wait(0.4); c.say('sami', 'Lina Brandt. Ich hoffe, du hast es geschafft.', { d: 2.8 }); } },
    { id: 'c3b_liste', when: 'closed:c3b_liste', do: async (c) => { await c.wait(0.4); c.say('sami', '„Brandt, Lina, acht Jahre. An Bord.“ Wenigstens sie.', { d: 3.2 }); c.fact('Passagierliste vom Dach: Lina Brandt (8) aus dem 4. Stock wurde ausgeflogen.'); } },
    { id: 'c3b_t4', when: 'locked:d_t4', once: false, do: async (c) => { c.sound('door_bash', [37.5, 16, 25.5], { vol: 0.8 }); c.say('sami', 'Nein. Die bleibt zu.', { d: 1.8 }); } },
    {
      id: 'c3b_sicherung', when: 'interact:sicherung', do: async (c) => {
        c.g.hands.reach(); c.sound('power_on', [39.8, 16.4, 23.5], { vol: 1 });
        await c.wait(0.4); c.power('og4', true); c.flag('og4_an'); c.lightMode('haus_lampe', 'steady');
        c.unlock('d_brand'); c.checkpoint('og4b');
        await c.wait(0.8); c.sound('elevator_ding', [21, 16.6, 23.5], { vol: 1, ref: 8 });
        await treppe(c);
      },
    },
    { id: 'c3b_re4b', when: 'restore:og4b', once: false, do: async (c) => { await c.wait(1.2); await treppe(c); } },
    {
      id: 'c3b_fahrt2', when: 'interact:lift_b', once: false, do: async (c) => {
        const g = c.g, l = c.lift('haus'), s = g.nordring;
        if (!(await einsteigen(c, l, 'd_l4'))) return;
        c.loop('lift_m', 'elevator_motor', [19.5, 17, 23.5], { vol: 0.6, bus: 'sfx', ref: 3 });
        l.go(26.7, { speed: 2.0, accel: 0.9 }); let done = false;
        const arme = async () => {   // Etage 8: Die Schachttür steht einen Spalt offen
          await c.until(() => l.y > 24.4, 12); s.arme.on = true; c.g.audio.zombie('attack', { x: 18.2, y: 28, z: 23.5 }, 1); c.sting(); c.say('mine', 'Weg von der Tür!', { v: 'm3b_i', d: 1.6 });
          let cool = 0.5;
          while (!done) { await c.wait(0.1); cool -= 0.1; const p = g.player.pos; if (cool <= 0 && p.x < 18.95 && Math.abs(p.y - 27) < 1.7) { cool = 1.1; g.player.damage(9, 'hit'); g.player.vel.x += 2.4; } if (Math.random() < 0.06) c.g.audio.zombie('search', { x: 18.1, y: 28, z: 23.5 }, 0.8); }
        };
        const a = arme();
        await c.until(() => !l.moving, 14);
        c.stopLoop('lift_m', 0.1); c.shake(0.4); c.sound('metal_creak', [19.5, 29, 23.5], { vol: 0.9 }); c.lightMode('haus_lampe', 'flicker');
        await c.wait(3.4); c.lightMode('haus_lampe', 'steady');
        c.loop('lift_m', 'elevator_motor', [19.5, 30, 23.5], { vol: 0.6, bus: 'sfx', ref: 3 }); const r = l.go(Y11, { speed: 1.8, accel: 0.9 });
        await c.until(() => l.y > 28.6, 6); done = true; s.arme.on = false; await a;
        c.sound('fire_loop', [17.6, 31.5, 23.5], { vol: 0.5 }); g.fx.puff(18.4, 31, 23.5, { n: 40, w: 0.6, d: 1.0, size: 0.9, life: 2.6, color: 0x4a4038, rise: true });
        await c.lines([{ s: 'mine', t: 'Der neunte brennt. Da oben ist hoffentlich noch jemand am Leben.', v: 'm3b_j' }]);
        await r; c.stopLoop('lift_m', 0.3); c.sound('elevator_ding', [19.5, 38, 23.5], { vol: 0.9 });
        c.flag('liftY', Y11); c.flag('im_11'); for (const z of [...g.zombies]) if (/^t\d$/.test(z.id)) c.despawn(z.id);
        await c.wait(0.5); c.unlock('d_l11'); c.open('d_l11'); delete g.state.flags.fahrt;
        const m = c.npc('mine'); if (m) m.follow();
        c.objective('Finde Hausmeister Kowalski (11. Stock).');
      },
    },
    {
      id: 'c3b_flur11', when: 'enter:flur11', do: async (c) => {
        c.checkpoint('og11'); await c.wait(1.2);
        await c.lines([{ s: 'mine', t: 'Da hinten. Unter einer Tür brennt Licht.', v: 'm3b_k' }]);
        await c.wait(1.5); c.msg('unknown', 'UNBEKANNT', 'Kowalski öffnet niemandem mehr. Frag ihn nach dem Torschlüssel. Er weiß, was zu tun ist.');
      },
    },
    {
      id: 'c3b_kowalski', when: 'interact:kowalski', once: false, if: (c) => !c.get('schluessel') && !c.g.story.running.has('c3b_kowalski'), do: async (c) => {
        const g = c.g;
        c.sound('knock', [14.1, 37.2, 13.5], { vol: 0.9 });
        await c.wait(1.3);
        const k = (t, v) => ({ s: 'kowalski', t, v, pos: [13.4, 37.4, 13.5] });   // er spricht durch die geschlossene Wohnungstür
        await c.lines([
          k('Weg von der Tür! Ich hab ein Gewehr!', 'k3b_a'),
          { s: 'sami', t: 'Wir sind keine von denen. Wir brauchen den Schlüssel für das Tor zur U3.', d: 3 },
          k('Den Torschlüssel … Dann bist du das. Der aus dem Brief.', 'k3b_b'),
          k('Montag lag ein Umschlag im Kasten. Geld und ein Zettel: Fragt jemand nach dem Torschlüssel, gib ihn her.', 'k3b_c'),
        ]);
        c.sound('paper', [14.2, 36.1, 13.5], { vol: 0.9 }); c.sound('pickup', [14.2, 36.1, 13.5], { vol: 0.8 }); c.give('key', 'key_u3', 'Torschlüssel U3'); c.flag('schluessel');
        c.look(14.3, 36.05, 13.5, 2.4); await c.wait(1.0); c.unlook();
        await c.lines([
          { s: 'mine', t: 'Machen Sie auf. Ich bin Ärztin.', v: 'm3b_l' },
          k('Lass gut sein, Mädchen. Die alte Krüger aus dem Fünften hat mich am Arm erwischt. Ich bleib hinter der Tür. Ist besser so.', 'k3b_d'),
          { s: 'sami', t: 'Der Hubschrauber. Ist er schon weg?', d: 2.2 },
          k('Einen hab ich noch nicht gehört. Die Dachtür hat einen Code.', 'k3b_e'),
          k('Vier Familien sind schon geflogen. Brandt. Özdemir. Weiss. Lehmann. Ihre Stockwerke, in dieser Reihenfolge.', 'k3b_f'),
        ]);
        c.fact('Code für die Dachtür: die Stockwerke von Brandt, Özdemir, Weiss und Lehmann, in dieser Reihenfolge. Die Mietertafel hängt neben dem Aufzug.');
        c.voiceMemo('c3b_zettel', 'Zettel aus dem Umschlag', [{ s: 'sami', t: '„Für den, der nach dem Schlüssel fragt. Nach vorne. Immer nur nach vorne.“', d: 4 }], { from: 'Notiz', silent: true });
        if (g.inventory.count('pills') > 0) {
          const ch = await c.choice('Kowalski hustet. „Habt ihr was gegen die Schmerzen?“', [{ id: 'ja', text: 'Schmerzmittel unter der Tür durchschieben' }, { id: 'nein', text: '„Tut mir leid. Wir brauchen sie selbst.“' }]);
          if (ch === 'ja') { g.inventory.take('pills'); c.sound('pills', [14.2, 36.1, 13.5], { vol: 0.8 }); c.flag('kowalski_pills'); await c.lines([k('Danke, Junge. Im Zählerkasten neben der Tür liegt noch was vom Schützenverein.', 'k3b_g')]); }
          else await c.lines([k('Schon gut. Hätt ich auch gesagt.', 'k3b_h')]);
        }
        c.doc('c3b_zettel');
        c.objective('Code für die Dachtür: Brandt, Özdemir, Weiss, Lehmann. Ihre Stockwerke stehen auf der Mietertafel am Aufzug.');
      },
    },
    { id: 'c3b_zettel', when: 'closed:c3b_zettel', do: async (c) => { await c.wait(0.3); await c.lines([{ s: 'mine', t: '„Nach vorne.“ Woher kenne ich das …', v: 'm3b_m' }]); } },
    { id: 'c3b_zaehler', when: 'interact:zaehler', do: async (c) => { c.sound('locker_open', [14.2, 37.3, 11.6], { vol: 0.7 }); await c.wait(0.4); loot(c, { ammo: 14 }); } },
    safeEntry('safe_ch3b', { title: 'Tresor · Hoang', code: TRESOR, ask: 'Vierstellig. In der Wohnung liegt vielleicht ein Hinweis.', known: 'read:c3b_tresor', note: 'Notiz: „Hochzeitstag – erst der Tag, dann der Monat“.', hint: 'Hochzeitsbild im Schlafzimmer: 24. August. Erst der Tag, dann der Monat: 2408.', loot: { ammo: 20, medkit: 1, scalpel: 1 } }),
    { id: 'c3b_tresor', when: 'closed:c3b_tresor', do: async (c) => { c.flag('read:c3b_tresor'); c.fact('Wohnung Hoang (4. Stock): Der Tresorcode ist der Hochzeitstag, erst der Tag, dann der Monat. Im Schlafzimmer hängt das Hochzeitsbild.'); } },
    {
      id: 'c3b_pad', when: 'interact:pad_dach', once: false, do: async (c) => {
        // Wer den Code schon kennt, darf Kowalski nicht überspringen: Ohne Torschlüssel wäre der Keller später eine Sackgasse
        if (!c.g.inventory.has('key_u3')) { c.say('sami', 'Erst zum Hausmeister. Ohne den Torschlüssel kommen wir unten nicht raus.', { d: 3.2 }); return; }
        const ok = await c.keypad({ title: 'Dachtür · Nordring 12', code: CODE, note: 'Stockwerke von: Brandt · Özdemir · Weiss · Lehmann', hint: 'Brandt wohnt im 4., Özdemir im 7., Weiss im 2., Lehmann im 9. Stock.' });
        if (!ok) return;
        c.flag('dach_offen'); c.sound('unlock', [41, 40.2, 4.5], { vol: 0.9 }); c.unlock('d_dach'); await c.wait(0.3); c.open('d_dach');
        c.g.audio.stopLoop('amb', 1.5); c.g.audio.loop('amb_d', 'amb_roof', { vol: 0.55, bus: 'amb', reverb: false }); c.rain(true); c.fog(0.011, 5);
        c.objective('Aufs Dach! Mach den Hubschrauber auf euch aufmerksam.');
      },
    },
    { id: 'c3b_pad_zu', when: 'locked:d_dach', once: false, do: async (c) => { c.say('sami', c.get('schluessel') ? 'Vier Stockwerke, vier Ziffern. Brandt, Özdemir, Weiss, Lehmann.' : 'Codeschloss. Das kann nur der Hausmeister wissen.', { d: 2.8 }); } },
    {
      id: 'c3b_dach', when: 'enter:dach', if: (c) => c.get('dach_offen'), do: async (c) => {
        c.achieve('nordring'); c.setClock('05:20'); const sk = c.g.level.skylines[0];
        await c.wait(1.0); if (sk) sk.lightning(0.9);
        await c.lines([{ s: 'mine', t: 'Der Himmel … Die ganze Stadt brennt.', v: 'm3b_n' }]);
        if (!c.get('heli_da')) c.objective('Zünde die Signalfackel in der Mitte des Dachs.');
      },
    },
    { id: 'c3b_fackel', when: 'interact:fackel', do: async (c) => { await rettung(c); } },
    { id: 'c3b_rekeller', when: 'restore:keller', once: false, do: async (c) => { for (const k of ['ilyas', 'mine']) if (c.npc(k)) c.npc(k).follow(); } },
    { id: 'c3b_redach', when: 'restore:dach', once: false, do: async (c) => { c.objective('Zur Fassadengondel an der Südseite des Dachs!'); await c.wait(1.5); await horde(c, 3); } },
    {
      id: 'c3b_gondel', when: 'interact:gondel_ab', once: false, do: async (c) => {
        const g = c.g, gd = c.lift('gondel'), m = c.npc('mine');
        if (c.get('fahrt')) return; c.flag('fahrt');
        if (m && !gd.contains(m.pos, -0.1)) { m.goTo(57.2, 26.8, { run: true }); await c.until(() => gd.contains(m.pos, -0.15), 5); if (!gd.contains(m.pos, -0.1)) m.teleport(57.2, 26.9, W); }
        if (!gd.contains(g.player.pos, 0.1)) { delete g.state.flags.fahrt; return; }
        if (m) m.stay();
        g.level.noClimb = true; gd.setGate('west', false); c.sound('door_metal', [56.2, 40, 27], { vol: 0.8 }); c.loop('gondel_m', 'elevator_motor', [57.5, 41, 27], { vol: 0.5, bus: 'sfx', ref: 4 });
        await c.wait(0.5); c.fog(0.021, 9);
        c.objective('Halt dich fest.');
        const r = gd.go(18, { speed: 2.6, accel: 0.8 });
        await c.until(() => gd.y < 33, 8); for (const z of [...g.zombies]) if (/^r\d$/.test(z.id)) c.despawn(z.id);
        await r; c.stopLoop('gondel_m', 0.1); c.shake(0.6); c.sound('cable', [57.5, 21, 27], { vol: 1 });
        await c.lines([{ s: 'mine', t: 'Sie klemmt! Ich nehme die Handkurbel. Halt sie mir vom Leib!', v: 'm3b_q' }]);
        c.objective('Halte die Infizierten auf, bis Mine die Gondel frei bekommt.');
        await kurbel(c, gd, m);
        c.sound('cable', [57.5, 21, 27], { vol: 1, rate: 0.8 }); c.shake(0.5); c.say('mine', 'Festhalten!', { v: 'm3b_r', d: 1.4 });
        await gd.go(13.2, { free: true }); c.shake(1); c.sound('metal_creak', [57.5, 16, 27], { vol: 1 }); g.input.rumble && g.input.rumble(1, 1, 400);
        await c.wait(1.0); c.loop('gondel_m', 'elevator_motor', [57.5, 12, 27], { vol: 0.45, bus: 'sfx', ref: 4 });
        for (const d of HOF) if (!g.state.removed.has(d.id) && !c.zombie(d.id)) c.spawn({ ...d });
        await gd.go(3, { speed: 2.6, accel: 0.8 }); c.stopLoop('gondel_m', 0.3); c.sound('door_metal', [57.5, 3.4, 28], { vol: 0.7 }); gd.setGate('sued', true);
        for (const z of [...g.zombies]) if (/^w\d$/.test(z.id) && !gd.contains(z.pos)) c.despawn(z.id);   // wer oben am Fenster blieb, spielt keine Rolle mehr
        g.level.noClimb = false; c.flag('gondelY', 3); c.flag('im_hof'); delete g.state.flags.fahrt; if (m) m.follow();
        c.objective('Schleich an der Westwand entlang zur Kellertreppe. Das Feuer hat sie angelockt.'); c.checkpoint('hof');
        await c.wait(0.8); await c.lines([{ s: 'mine', t: '(flüsternd) Das Feuer lockt sie an. Halt dich links, an der Hauswand.', v: 'm3b_s' }]);
      },
    },
    {
      id: 'c3b_klopfen', when: 'interact:klopfen', once: false, if: (c) => !c.get('im_keller'), do: async (c) => {
        const g = c.g, il = c.npc('ilyas'), m = c.npc('mine');
        c.flag('im_keller'); c.sound('knock', [35.6, 1.2, 51.5], { vol: 1 }); c.noise(36, 51.5, 5, 'step');
        if (il) { il.teleport(33.2, 51.4, E); il.stay(); }
        await c.wait(1.4); c.unlock('d_aussen'); c.sound('unlock', [35.6, 1.2, 51.5], { vol: 0.8 }); await c.wait(0.4); c.open('d_aussen');
        await c.lines([{ s: 'ilyas', t: 'Rein! Schnell!', v: 'i3b_g' }]);
        await c.until(() => g.player.pos.x < 34.2, 40);
        if (m && m.pos.x > 34.5) m.teleport(33.0, 52.6, W);
        c.close('d_aussen', { force: true }); c.lock('d_aussen'); c.rain(false); c.fog(0.045, 2.5); g.audio.stopLoop('amb_d', 1.5); g.audio.stopLoop('brand', 1); g.audio.loop('amb', 'amb_house', { vol: 0.5, bus: 'amb', reverb: false });
        for (const z of [...g.zombies]) if (/^h\d$/.test(z.id)) c.despawn(z.id);
        c.objective('Zurück in den Gang und mit dem Schlüssel durch das Rolltor zur U3.'); c.checkpoint('keller');
        await c.lines([
          { s: 'ilyas', t: 'Ich hab den Knall gehört. Ich dachte, das wart ihr.', v: 'i3b_h' },
          { s: 'sami', t: 'Es gibt keinen Flug mehr. Aber wir haben den Schlüssel.', d: 2.8 },
          { s: 'ilyas', t: 'Dann eben zu Fuß. Wie alle anderen.', v: 'i3b_i' },
        ]);
        if (il) il.follow();
      },
    },
    { id: 'c3b_tor_zu', when: ['locked:d_gate', 'interact:tor'], once: false, do: async (c) => {
      if (c.get('tor_auf')) return;
      if (!c.g.inventory.has('key_u3')) { c.say('sami', c.get('c3b_ziel') ? 'Ohne Schlüssel geht hier nichts. Kowalski, elfter Stock.' : 'Abgeschlossen.', { d: 2.4 }); return; }
      if (!c.get('im_keller')) return;
      c.flag('tor_auf'); c.sound('unlock', [21.9, 1.3, 48.4], { vol: 0.9 }); await c.wait(0.5);
      c.unlock('d_gate'); for (const k of ['d_gate_a', 'd_gate_b']) c.door(k).speed = 0.4; c.open('d_gate'); c.sound('door_metal', [22.5, 1.5, 46.5], { vol: 0.9 }); c.sound('elevator_motor', [22.5, 2.4, 46.5], { vol: 0.7, rate: 0.85 });
      c.objective('Weiter zur U3.');
    } },
    { id: 'c3b_exit', when: 'enter:exit', do: async (c) => { c.setClock('05:26'); await c.endChapter('ch4'); } },
  ],
};

// Tür zu, beide in der Kabine? Sonst wieder auf. Verhindert, dass der Aufzug ohne Sami oder Mine fährt.
async function einsteigen(c, l, door) {
  const g = c.g, m = c.npc('mine');
  if (c.get('fahrt')) return false;
  c.flag('fahrt');
  if (m && !l.contains(m.pos, -0.2)) { m.goTo(20.2, 24.2, { run: true }); await c.until(() => l.contains(m.pos, -0.25), 6); if (!l.contains(m.pos, -0.2)) m.teleport(20.2, 24.2); }
  if (m) m.stay();
  c.close(door, { force: true }); await c.wait(1.2);
  if (!l.contains(g.player.pos, -0.05) || c.door(door).amount > 0.3) { c.open(door); if (m) m.follow(); delete g.state.flags.fahrt; return false; }
  c.lock(door); return true;
}

// 4. Stock: Das Klingeln des Aufzugs ruft das Treppenhaus
async function treppe(c) {
  const g = c.g, d = c.door('d_t4'), m = c.npc('mine');
  c.sound('door_bash', [37.5, 16.2, 25.5], { vol: 1 }); c.shake(0.2); await c.wait(0.8); c.sound('door_bash', [37.5, 16.2, 25.5], { vol: 1 });
  c.say('mine', 'Sami! Der Aufzug geht wieder – und da kommt was die Treppe hoch!', { v: 'm3b_t' });
  c.objective('Zurück zum Aufzug! Durch die Brandschutztür.');
  await c.wait(1.6 * g.difficulty.chaseTime);
  c.open('d_brand'); d.setLocked(false); d.hp = 0.1; d.bashCooldown = 0; d.bash(1, { x: 37.5, z: 27.5 }); c.sound('door_break', [37.5, 16.2, 25.5], { vol: 1 }); c.sting();
  for (const id of ['t1', 't2', 't3']) { c.wake(id, 'chase'); await c.wait(0.9); }
  void m;
}

// Dach: Hubschrauber kommt, erkennt Proband 017, dreht ab und stürzt in den Hof
async function rettung(c) {
  const g = c.g, s = g.nordring, h = s.heli, m = c.npc('mine');
  c.flag('heli_da'); g.hands.reach(); c.power('fackel', true); c.sound('hiss', [60, 39.3, 15.6], { vol: 0.8, rate: 1.3 });
  g.fx.puff(60, 39.6, 15.6, { n: 60, w: 0.5, d: 0.5, size: 0.9, life: 3.5, color: 0xff5a40, rise: true });
  await c.wait(1.2);
  if (!h) return;
  h.show([148, 66, -46], 2.2, [62, YD, 14]); c.objective('Der Hubschrauber! Bleib im Licht.');
  const an = h.fly([[104, 60, -14], [78, 54, 2], [66, 50.5, 7]], 8.5, { ease: 'out' });
  await c.wait(3.2); c.look(74, 52, 2, 1.6); await an; c.unlook(); h.yaw = Math.atan2(g.player.pos.x - 66, g.player.pos.z - 7); if (m) m.stay();
  const z = (t, v, d) => ({ s: 'military', name: 'Falke Zwei', t, v, d });
  await c.lines([
    z('Nordring, hier Falke Zwei. Zwei Personen auf dem Dach. Scheinwerfer drauf.', 'heli_a'),
    { s: 'sami', t: 'HIER! Wir sind hier!', d: 1.6 },
    z('Abgleich läuft … Treffer. Männliche Person ist Proband Null-Eins-Sieben.', 'heli_b'),
    z('Befehl von oben: Siebzehn nicht aufnehmen. Den holt NEXARA am Kontrollpunkt Nord. Wir drehen ab.', 'heli_c'),
    { s: 'sami', t: 'HEY! Nehmt wenigstens sie mit!', d: 2 },
  ]);
  const weg = h.fly([[74, 53, 12], [80, 51, 22]], 4.2, { ease: 'in' });
  await c.wait(1.4);
  c.lines([z('Moment – was ist da hinten los? Er hat sie gebissen! ER HAT SIE GEBISSEN!', 'heli_d')]);
  await weg; h.spin = 5.5; h.aim = null; h.beam.visible = false; h.spot.on = false; h.fire.on = true; h.fire.intensity = 26; c.sound('explosion', [80, 51, 22], { vol: 0.5, rate: 1.5 });
  c.look(77, 34, 32, 2.4);
  await h.fly([[82, 44, 29], [78, 24, 37], [72, 4.5, 40]], 3.6, { ease: 'in', face: false });
  // Aufschlag im Hof
  h.hide(); g.audio.stopLoop('heli_l', 0.1); heliWreck(g.level, 72, 3, 40, 0.7); c.power('wrack', true); c.flag('heli_down'); s.heli = null;
  c.sound('explosion', [72, 6, 40], { vol: 1, ref: 22 }); c.shake(0.9); g.input.rumble && g.input.rumble(1, 1, 700); if (g.level.skylines[0]) g.level.skylines[0].lightning(1);
  g.fx.puff(72, 7, 40, { n: 160, w: 6, d: 6, size: 3.2, life: 3.6, color: 0xff7a28, rise: true }); g.fx.puff(72, 10, 40, { n: 120, w: 7, d: 7, size: 4.2, life: 5.5, color: 0x26201c, rise: true });
  g.audio.loop('brand', 'fire_loop', { pos: { x: 72, y: 4, z: 40 }, vol: 0.9, bus: 'sfx', ref: 5, rolloff: 1 });
  await c.wait(1.4); c.unlook(); if (m) m.follow();
  await c.lines([
    { s: 'sami', t: 'NEXARA wartet am Kontrollpunkt? Woher wissen die, dass wir dorthin wollen?', d: 3.4 },
    { s: 'mine', t: '… Ich weiß es nicht.', v: 'm3b_o' },
  ]);
  c.checkpoint('dach'); await horde(c, 0.6);
}

// Der Lärm hat das ganze Haus geweckt: Sie brechen durch die Dachtür
async function horde(c, delay) {
  const g = c.g, d = c.door('d_dach');
  await c.wait(delay);
  c.sound('scream_distant', [38, 41, 4], { vol: 1 }); d.close({ force: true }); await c.wait(0.8);
  c.say('mine', 'Sie kommen hoch! Da drüben, die Gondel!', { v: 'm3b_p' }); c.objective('Zur Fassadengondel an der Südseite des Dachs!'); g.level.lights.setMode((f) => f.id === 'l_fackel', 'fire');
  for (let i = 0; i < 4; i++) { c.sound('door_bash', [41.4, 40.4, 4.5], { vol: 1 }); await c.wait(1.15 * g.difficulty.chaseTime); }
  if (c.get('gondelY')) return;
  d.hp = 0.1; d.setLocked(false); d.bashCooldown = 0; d.bash(1, { x: 39.5, z: 4.5 }); c.sound('door_break', [41.4, 40.4, 4.5], { vol: 1 });
  const n = g.difficulty.id === 'hard' ? 6 : g.difficulty.id === 'easy' ? 3 : 4;
  for (let i = 0; i < n && !c.get('gondelY') && c.lift('gondel').y > 38; i++) { const q = c.spawn({ x: 39.6 + (i % 2) * 0.7, z: 3.8 + (i % 3) * 0.7, id: 'r' + (i + 1), type: i === 2 ? 'hunter' : 'shambler', outfit: ['civilian', 'suit', 'civilian2', 'security', 'gown', 'civilian'][i] }); q.forceChase(); await c.wait(1.4); }
}

// Gondel klemmt vor dem 7. Stock: Mine kurbelt, aus dem Fenster kommen sie einzeln. Wer kaum Munition hat, bekommt weniger Gegner.
async function kurbel(c, gd, m) {
  const g = c.g, ammo = g.weapon.mag + g.weapon.reserve, max = ammo < 6 || g.difficulty.id === 'easy' ? 2 : g.difficulty.id === 'hard' ? 5 : 3;
  if (m) { m.goTo(58.3, 27.4); }
  c.sound('glass_wall', [57.5, 19, 25.5], { vol: 1 }); await c.wait(1.1); c.sound('glass_wall', [56.8, 19, 25.5], { vol: 1, rate: 0.85 }); await c.wait(1.0);
  c.breakGlass('g_fenster'); c.sound('glass_break', [57.5, 19, 25.5], { vol: 1 }); c.sting(); gd.setGate('nord', true);
  const T = 26; let t = 0, n = 0, next = 0;
  c.boss('Handkurbel', 0, 1);
  while (t < T) {
    if (t >= next && n < max) { n++; next = t + (T - 4) / max; c.wake('w' + n, 'chase'); }
    await c.wait(0.25); t += 0.25; if (Math.floor(t * 4) % 6 === 0) c.sound('cable', [58.3, 19, 27.4], { vol: 0.35, rate: 1.6 });
    c.boss('Handkurbel', Math.min(1, t / T), 1);
  }
  c.boss(null);
  // Das Fenster steht offen: Wer ins Büro geraten ist, muss zurück, vorher fährt die Gondel nicht ab
  const p = g.player, drin = () => !g.qte && p.mode === 'normal' && gd.contains(p.pos, -0.05);
  for (let ruf = 0; !drin(); ruf -= 0.1) {
    if (ruf <= 0 && !gd.contains(p.pos, -0.05)) { c.objective('Zurück in die Gondel! Durch das Fenster.'); c.say('mine', 'Sie ist frei! Zurück in die Gondel!', { v: 'm3b_u', d: 2 }); ruf = 9; }
    await c.wait(0.1);
  }
  // Wer auf der Fensterkante steht, wird von Mine hereingezogen, dann schließt das Geländer
  for (let i = 0; i < 30 && p.pos.z < 26.42; i++) { g.shift(p, 0, 0.03); await c.wait(0.016); }
  gd.setGate('nord', false);
}
