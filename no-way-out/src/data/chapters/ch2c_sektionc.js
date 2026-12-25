// KAPITEL 2, TEIL 3 – SEKTION C
// Der Notausgang ist zugeschweißt, das Wasser läuft ab: Der Weg ins Parkhaus führt durch den Haltungstrakt der Phase I.
// Sechs Kammern (Statusleuchten = Rätsel für das Codeschloss), leises Vorankommen mit dem Skalpell,
// danach das Kryolabor: Bosskampf gegen Proband 004. Kugeln helfen kaum – drei Kryoventile schon.
const PI = Math.PI;
const CODE = '1346';
// Sprühbereiche der drei Kryostationen: Hebel (Wand) und Mitte des Bodenrings
const KV = {
  kryo1: { n: 1, x: 53, z: 16.2, wall: [53, 13.45], rot: 0 },
  kryo2: { n: 2, x: 60.8, z: 19.5, wall: [63.55, 19.5], rot: -PI / 2 },
  kryo3: { n: 3, x: 53, z: 29.8, wall: [53, 32.55], rot: PI },
};
const NAME = 'Proband 004 · Der Koloss';

export default {
  id: 'ch2c', startFlag: 'c2c_started', name: 'Die Forschungseinrichtung', part: true, partName: 'Sektion C',
  tagline: 'Halden-Institut · Ebene U4 · Sektion C',
  w: 80, h: 38,
  opts: { floor: 'l_floor', wall: 'l_wall_dark', ceil: 'l_ceil', height: 3 },
  env: { fog: 0x04090b, fogDensity: 0.034, hemi: 0.05, exposure: 1.05, tint: 0xdcecee, reverb: [3.4, 2.0], reverbMix: 0.5, sleeve: 0x8fb0c4 },

  build(L) {
    // ---------- Schleuse und Wachraum ----------
    L.room('Schleuse C', 3, 17, 8, 5, { floor: 'concrete_floor', wall: 'concrete_wall', wet: true });
    L.room('Wachraum', 3, 11, 7, 5, { floor: 'h_floor2' });
    L.door(6, 16, { id: 'd_wache' });
    L.door(11, 19, { id: 'd_c', kind: 'metal' });
    // ---------- Haltungstrakt mit sechs Kammern ----------
    L.room('Haltungstrakt', 12, 17, 25, 4, { wet: true });
    const cells = [[13, 11, 1, true], [21, 11, 2, false], [29, 11, 3, true], [13, 22, 4, true], [21, 22, 5, false], [29, 22, 6, true]];
    for (const [x, y, n, red] of cells) {
      const north = y < 17, wy = north ? 16 : 21;
      L.room('Kammer ' + n, x, y, 6, 5, { wall: 'l_wall', floor: 'concrete_floor', wet: true });
      L.door(x + 1, wy, { id: 'k' + n, kind: 'lab', open: n === 1 || n === 3 || n === 6, locked: n === 4, strength: n === 4 ? 9999 : 3.2, lockedText: 'Kammer 4 – verriegelt. Besser so.' });
      L.glass(x + 2, wy, 4, 1, { id: 'gk' + n });
      const zf = north ? 17.03 : 20.97, face = north ? 'n' : 's';
      L.prop('statuslamp', x + 1.5, north ? 17.0 : 21.0, { on: red ? 'red' : 'green', rot: north ? 0 : PI, y: 2.42 });
      L.sign(`KAMMER ${n} · ${red ? 'BELEGT' : 'FREI'}`, x + 3.9, zf, { w: 1.9, h: 0.3, y: 2.55, face, bg: red ? '#7a1712' : '#125c34', fg: '#ffffff' });
    }
    L.door(37, 18, { id: 'd_kryo', kind: 'security', locked: true, lockedText: 'Kryolabor – Codeschloss rechts neben der Tür' });
    // ---------- Kryolabor: Galerie, Leitstand, Halle (1,2 m tiefer) ----------
    L.room('Galerie Kryolabor', 38, 13, 4, 12, { height: 4.8, floor: 'metal_dark' });
    L.room('Leitstand Kryo', 38, 7, 10, 5, { floor: 'h_floor2' });
    L.door(39, 12, { id: 'd_leit' });
    L.glass(42, 12, 5, 1, { id: 'g_leit' });
    L.room('Kryolabor', 42, 13, 22, 20, { floorY: -1.2, height: 6.4, floor: 'concrete_floor', wall: 'l_wall_dark', ceil: 'concrete', wet: true });
    L.ramp(42, 14, 3, 3, '-x', -1.2, 1.2, { stairs: true, mat: 'concrete' });
    L.ramp(42, 21, 3, 3, '-x', -1.2, 1.2, { stairs: true, mat: 'concrete' });
    for (const [x, y] of [[48, 17], [56, 17], [48, 27], [56, 27]]) L.solid(x, y, 2, 2);
    L.room('Kryokammer 4', 65, 24, 3, 3, { floorY: -1.2, height: 3.7, floor: 'metal_dark', wall: 'steel', ceil: 'steel' });
    L.glass(64, 24, 1, 3, { id: 'kryo4' });
    // ---------- Ausgang ----------
    L.door(64, 30, { id: 'd_west', kind: 'metal', locked: true, lockedText: 'Treppenhaus West – gesperrt: Alarm in Kryokammer 4' });
    L.room('Treppenhaus West', 65, 29, 10, 3, { floorY: -1.2, height: 6.0, floor: 'concrete', wall: 'concrete_wall', ceil: 'concrete' });
    L.ramp(67, 29, 5, 3, '+x', -1.2, 2.4, { stairs: true, mat: 'concrete' });
    L.heights(72, 29, 3, 3, 1.2, 4.8);

    // ================= Licht =================
    L.light(5.5, 19.5, { kind: 'tube', mul: 0.7, mode: 'flicker' });
    L.light(9.6, 18, { kind: 'emergency', mul: 0.7 });
    L.light(6.5, 13.5, { kind: 'panel', mul: 0.55, mode: 'flicker', speed: 0.6 });
    L.light(4.2, 11.6, { kind: 'screen', mul: 1.6 });
    L.lightsAlong(14.5, 19, 34.5, 19, 5, (i) => ({ kind: 'lab', mul: 0.6, mode: ['steady', 'broken', 'broken', 'flicker', 'steady'][i] || 'broken' }));
    for (const [x, y, n] of cells) L.light(x + 3.2, y + 2.4, { kind: 'lab', mul: n === 4 ? 0.5 : 0.3, mode: n % 2 ? 'flicker' : n === 6 ? 'broken' : 'steady', speed: 0.6 });
    L.light(39.9, 19, { kind: 'lab', mul: 0.55, group: 'halle' });
    L.light(43, 9.4, { kind: 'panel', mul: 0.55 }); L.light(44, 11.2, { kind: 'screen', mul: 1.8 });
    for (const [x, z] of [[46, 19], [53, 23], [61, 14.6], [61, 30], [46, 30]]) L.light(x, z, { kind: 'lab', intensity: x === 53 ? 42 : 32, range: 15, group: 'halle', mode: x === 53 ? 'flicker' : 'steady', speed: 0.5 });
    for (const [x, z] of [[43, 25.5], [52.8, 18], [62.8, 14], [62.8, 31.8]]) L.light(x, z, { kind: 'emergency', group: 'notlicht', y: 3.0 });
    L.light(66, 30.5, { kind: 'bulb', mul: 0.6 }); L.light(73.4, 30.5, { kind: 'tube', mul: 0.6, mode: 'flicker', rot: true });

    // ================= Schleuse =================
    L.sign('SEKTION C · HALTUNG PHASE I', 10.97, 19.5, { w: 2.0, h: 0.34, y: 2.62, face: 'e', bg: '#7a1712', fg: '#ffffff' });
    L.sign('NOTAUSGANG PARKHAUS', 3.03, 19.5, { w: 1.6, h: 0.28, y: 2.45, face: 'w', bg: '#0d8a44', fg: '#ffffff' });
    L.prop('barricade', 3.3, 19.5, { rot: PI / 2 });
    L.prop('hazmat', 9.6, 21.6, { rot: PI }); L.prop('hazmat', 8.8, 21.6, { rot: PI });
    L.prop('gurney', 7.4, 20.9, { rot: 1.25 });
    L.prop('debris', 4.6, 21.2, { w: 1.4, pipe: true });
    for (const [x, z, rot, w] of [[7, 17.0, 0, 7.6], [7, 22.0, PI, 7.6]]) L.prop('waterline', x, z, { rot, w });
    // Wachraum
    L.prop('console', 4.8, 11.5, { w: 2.6, screen: 'cam' });
    L.prop('chair', 4.8, 12.6, { rot: 0.3 });
    L.prop('desk', 8.4, 11.5, { monitor: false, papers: true, chair: false });
    L.prop('locker', 3.4, 14.6, { rot: PI / 2, hide: true }); L.prop('locker', 3.4, 14.0, { rot: PI / 2 });
    L.prop('whiteboard', 9.97, 13.6, { rot: -PI / 2, w: 1.5 });
    // Haltungstrakt
    for (const [x0, x1] of [[12, 14], [15, 15], [19, 22], [27, 30], [35, 37]]) if (x1 > x0) { const w = x1 - x0, x = (x0 + x1) / 2; L.prop('waterline', x, 17.0, { w }); L.prop('waterline', x, 21.0, { w, rot: PI }); }
    L.prop('gurney', 24.4, 20.2, { rot: 1.4 }); L.prop('wheelchair', 19.6, 17.8, { rot: 2.2 });
    L.prop('debris', 27.6, 17.7, { w: 1.3 }); L.prop('boxes', 12.6, 20.4, { n: 2 });
    L.prop('pipe', 24.5, 17.16, { len: 24, y: 2.86, r: 0.09, rot: PI / 2, mat: 'metal_rust' });
    L.prop('pipe', 24.5, 20.84, { len: 24, y: 2.84, r: 0.07, rot: PI / 2, mat: 'metal_dark' });
    // Kammern: Betten, Waschbecken, Spuren der Bewohner
    for (const [x, y, n] of cells) {
      const north = y < 17, back = north ? 11.0 : 27.0;
      if (n === 3) L.prop('restraint_bed', x + 3.4, 12.8, { rot: 0.35, blood: true }); else if (n !== 2) L.prop('cellbed', x + 4.9, y + 2.2, {});
      L.prop('toilet', x + 0.5, back + (north ? 0.45 : -0.45), { rot: north ? 0 : PI });
      L.prop('waterline', x + 3, back, { rot: north ? 0 : PI, w: 6 });
      L.prop('waterline', x, y + 2.5, { rot: PI / 2, w: 5 }); L.prop('waterline', x + 6, y + 2.5, { rot: -PI / 2, w: 5 });
    }
    L.prop('shelf', 23.2, 11.35, { w: 1.6 }); L.prop('cabinet', 25.2, 11.35, { w: 1.2 }); L.prop('cart', 26.4, 13.6, { rot: 0.4 }); L.prop('locker', 21.45, 14.2, { rot: PI / 2, hide: true });
    L.sign('TAG 1 2 3 4 5 6 7 8 9 10 11', 16.8, 11.03, { w: 1.7, h: 0.22, y: 1.6, face: 'n', bg: '#b9c0c4', fg: '#5a4a48' });
    L.sign('ICH HEISSE JONAS', 32.0, 11.03, { w: 1.6, h: 0.3, y: 1.55, face: 'n', bg: '#b9c0c4', fg: '#5a2420' });
    L.sign('NICHT ANS GLAS TRETEN', 16.6, 20.97, { w: 1.5, h: 0.2, y: 0.95, face: 's', bg: '#ffd400', fg: '#111111' });
    L.decal('blood_hand', 17.4, 20.5, { wall: 's', y: 1.3, size: 0.42 });
    L.decal('blood_trail', 32.4, 18.6, { size: 3, rot: PI / 2 }); L.decal('blood_pool', 33.4, 20.1, { size: 1.5 });
    L.prop('body', 33.9, 20.35, { cloth: 'soldier', rot: 1.7, blood: true });
    L.decal('blood_splat', 31.0, 12.2, { size: 1.6 }); L.decal('blood_smear', 30.2, 16.8, { size: 1.2 });
    L.prop('debris', 30.2, 15.0, { w: 1.2, pipe: true });
    // Galerie und Leitstand
    L.prop('railing', 41.92, 18.5, { len: 4.6, mat: 'paint_yellow', solid: false });
    L.prop('railing', 41.92, 24.5, { len: 1.0, mat: 'paint_yellow', solid: false });
    L.sign('KRYOLABOR · −196 °C · SCHUTZKLEIDUNG', 39.6, 24.97, { w: 2.4, h: 0.3, y: 2.3, face: 's', bg: '#0d5f8f', fg: '#ffffff' });
    L.prop('hazmat', 38.4, 23.6, { rot: PI / 2 }); L.prop('crate', 38.6, 14.0, { rot: 0.2, s: 0.8 });
    L.prop('console', 44.3, 11.45, { w: 4.0, rot: PI, screen: 'text', screenOpts: { text: 'KRYO 1–3: DRUCK OK\nKAMMER 4: −41 °C ↑\nALARM', color: '#7fd8ff' } });
    L.prop('serverrack', 47.4, 8.6, { rot: -PI / 2 }); L.prop('serverrack', 47.4, 9.5, { rot: -PI / 2 });
    L.prop('desk', 40.6, 7.5, { screen: 'text', screenOpts: { text: 'ANWEISUNG 11/7\nFLUTUNG U4', color: '#ffb060' }, papers: true }); L.prop('cabinet', 44.6, 7.3, { w: 1.4 });
    // Halle
    for (const [id, v] of Object.entries(KV)) L.prop('cryostation', v.wall[0] + (v.rot ? (v.n === 2 ? 0.45 : 0) : 0), v.wall[1] + (v.n === 1 ? -0.45 : v.n === 3 ? 0.45 : 0), { n: v.n, rot: v.rot, h: 3.6, lightId: 'l_' + id });
    L.prop('cryochamber', 66.5, 25.5, { rot: -PI / 2 });
    L.sign('KRYOKAMMER 4', 63.97, 25.5, { w: 1.6, h: 0.32, y: 2.75, face: 'e', bg: '#0d5f8f', fg: '#ffffff' });
    L.sign('TREPPENHAUS WEST · PARKHAUS', 63.97, 30.5, { w: 1.9, h: 0.3, y: 1.5, face: 'e', bg: '#0d8a44', fg: '#ffffff' });
    for (const [x, z] of [[43.0, 27.6], [43.0, 29.0], [58.6, 13.55], [59.9, 13.55]]) L.prop('tank', x, z, { glow: x < 50 });
    for (const [x, z, rot] of [[62.9, 22.4, 0.3], [46.4, 32.2, 1.2]]) L.prop('crate', x, z, { rot, s: 0.8 });
    L.prop('debris', 58.4, 31.8, { w: 1.6, pipe: true });
    for (const z of [15, 31]) L.prop('pipe', 53, z, { len: 20, y: 5.9, r: 0.2, rot: PI / 2, mat: 'metal_rust' });
    L.prop('pipe', 62.9, 23, { len: 19, y: 5.6, r: 0.14, mat: 'metal_dark' });
    for (const [x, z, rot, w] of [[47, 13.0, 0, 9], [59.5, 13.0, 0, 8], [47, 33.0, PI, 9], [59.5, 33.0, PI, 8]]) L.prop('waterline', x, z, { rot, w, h: 2.6 });
    // Treppenhaus
    L.sign('PARKHAUS EBENE −3 ↑', 70.0, 29.03, { w: 1.6, h: 0.3, y: 2.9, face: 'n', bg: '#e9ecef' });
    L.prop('railing', 69.5, 31.85, { len: 5, rot: PI / 2, y: 0.4, solid: false });

    // ================= Gegenstände =================
    L.item('doc', 8.6, 11.5, { id: 'doc_dienst', doc: 'c2c_dienst', h: 0.78 });
    L.item('scalpel', 8.0, 11.55, { id: 'sc2c_a', h: 0.78 });
    L.item('ammo', 9.6, 15.3, { id: 'ammo2c_a', h: 0.03, rounds: 10 });
    L.item('bandage', 17.9, 13.4, { id: 'b2c_k1', h: 0.62 });
    L.item('scalpel', 25.2, 13.0, { id: 'sc2c_b', h: 0.03 });
    L.item('ammo', 22.4, 12.2, { id: 'ammo2c_b', h: 0.03, rounds: 10 });
    L.item('pills', 26.4, 13.4, { id: 'p2c_k2', h: 0.92, notHard: true });
    L.item('doc', 33.6, 12.0, { id: 'doc_004', doc: 'c2c_004', h: 0.03 });
    L.item('medkit', 26.3, 25.8, { id: 'm2c_k5', h: 0.03 });
    L.item('ammo', 33.9, 24.6, { id: 'ammo2c_c', h: 0.62, rounds: 12 });
    L.item('bandage', 30.6, 26.6, { id: 'b2c_k6', h: 0.03, notHard: true });
    L.item('doc', 40.2, 7.6, { id: 'doc_flut', doc: 'c2c_flut', h: 0.78 });
    L.item('ammo', 41.4, 7.6, { id: 'ammo2c_d', h: 0.78, rounds: 12 });
    L.item('bandage', 38.6, 14.0, { id: 'b2c_gal', h: 0.66 });
    // Vorräte in der Halle (für den Kampf)
    L.item('bandage', 62.9, 22.4, { id: 'b2c_h1', h: 0.66 });
    L.item('ammo', 46.4, 32.2, { id: 'ammo2c_e', h: 0.66, rounds: 12 });
    L.item('medkit', 62.8, 13.6, { id: 'm2c_h', h: 0.03, extra: true });
    L.item('bandage', 43.3, 32.4, { id: 'b2c_h2', h: 0.03, notHard: true });
    L.item('scalpel', 65.6, 31.5, { id: 'sc2c_c', h: 0.03 });

    // ================= Interaktionen =================
    L.interact('cams2c', 4.8, 12.0, { prompt: 'Kameras ansehen', y: 1.1, radius: 1.3, repeat: true });
    L.interact('pad_kryo', 36.93, 19.7, { prompt: 'Codeschloss', y: 1.35, radius: 1.35, mesh: 'panel', rot: -PI / 2, repeat: true, enabled: (g) => !g.state.flags.kryo_open });
    for (const [id, v] of Object.entries(KV)) L.interact(id, v.wall[0], v.wall[1], { prompt: 'Kryoventil ' + v.n + ' öffnen', y: 0.15, radius: 1.6, repeat: true, enabled: (g) => !!g.bossFight && !g.state.flags['zu_' + id] });

    // ================= Gegner =================
    L.zombie(28, 18.6, { id: 'zc_1', type: 'phase1', patrol: [[34, 18.3], [15.5, 18.7]] });
    L.zombie(17.9, 13.1, { id: 'zc_2', type: 'phase1', pose: 'lying', state: 'dormant', yaw: 0, wake: 2.4 });
    L.zombie(15.8, 24.4, { id: 'zc_3', type: 'phase1', yaw: 0.2, protect: null });
    L.zombie(17.4, 23.6, { id: 'zc_4', type: 'phase1', yaw: -0.4 });
    L.zombie(24.2, 25.4, { id: 'zc_5', type: 'crawler', yaw: PI, outfit: 'patient', state: 'dormant', wake: 2.0 });
    L.zombie(33.3, 19.75, { id: 'zc_6', type: 'sleeper', pose: 'kneel', yaw: PI * 0.75, outfit: 'scrubs', hairStyle: 'long', wake: 2.6 });
    L.zombie(31.6, 25.3, { id: 'zc_7', type: 'phase1', pose: 'sitting', state: 'dormant', yaw: PI * 0.9, wake: 2.2 });
    L.zombie(66.5, 25.5, { id: 'koloss', type: 'koloss', yaw: PI / 2, state: 'dormant', wake: 99, spawnIf: (f) => !f.koloss_dead });

    // ================= Auslöser & Checkpoints =================
    L.trigger('trakt', 12, 17, 3, 4);
    L.trigger('k4front', 16, 17, 3, 4);
    L.trigger('galerie', 38, 13, 4, 12);
    L.trigger('halle', 45, 13, 19, 20);
    L.trigger('twest', 65, 29, 3, 3);
    L.trigger('exit', 73, 29, 2, 3, { yMin: 0.8 });
    L.checkpoint('start', 5.0, 19.6, -PI / 2);
    L.checkpoint('trakt', 8.6, 19.4, -PI / 2);
    L.checkpoint('galerie', 39.2, 18.6, -PI / 2);
    L.checkpoint('danach', 61.5, 29.0, -PI / 2);
  },

  ambience(g) { g.audio.loop('amb', 'amb_deep', { vol: 0.5, bus: 'amb', reverb: false }); },

  onLoad(c, info) {
    const g = c.g;
    if (!info.restored) c.setClock('05:00');
    if (!c.npc('mine')) c.addNpc('mine', 4.4, 18.4, { mode: 'follow' });
    g.audio.loop('c_drip', 'rain_loop', { pos: { x: 24, y: 1, z: 19 }, vol: 0.07, bus: 'sfx' });
    // Erst nach dem Kampf weiter: Die drei Ventile sind wieder unter Druck, solange der Koloss lebt
    for (const id of Object.keys(KV)) if (!c.get('koloss_dead')) delete g.state.flags['zu_' + id]; else lampe(g, id, false);
  },

  script: [
    {
      id: 'c2c_start', when: 'start', if: (c) => !c.get('c2c_started'), do: async (c) => {
        c.objective('Der Notausgang ist zugeschweißt. Durch Sektion C zum Treppenhaus West.');
        await c.wait(1.2);
        await c.lines([
          { s: 'mine', t: 'Zugeschweißt. Von außen. Da wollte jemand ganz sichergehen.', v: 'm2c_a' },
          { s: 'sami', t: 'Und das Wasser läuft ab. Was ist hinter dieser Tür?', d: 2.6 },
          { s: 'mine', t: 'Sektion C. Hier haben sie die aus Phase eins hingebracht. Alle, die nicht mehr sprechen konnten.', v: 'm2c_b' },
          { s: 'mine', t: 'Dahinter liegt ein Treppenhaus. Es geht bis ins Parkhaus.', v: 'm2c_c' },
        ]);
        c.flag('c2c_started');
        c.checkpoint('start');
        await c.wait(1.5);
        c.msg('unknown', 'UNBEKANNT', 'Im Wachraum liegt eine Klinge. Nimm sie mit. In Sektion C ist leise besser als laut.');
      },
    },
    { id: 'c2c_dienst', when: 'closed:c2c_dienst', do: async (c) => { c.flag('kryo_note'); await c.wait(0.3); c.say('sami', 'Der Code sind die belegten Kammern. Die mit den roten Lampen.', { d: 3 }); c.fact('Dienstbuch Sektion C: Der Code fürs Kryolabor besteht aus den Nummern der belegten Kammern, von klein nach groß. Über jeder Tür hängt eine Lampe: Rot heißt belegt.'); } },
    {
      id: 'c2c_cams', when: 'interact:cams2c', once: false, do: async (c) => {
        await c.g.viewCameras([
          { x: 12.6, y: 2.75, z: 17.5, tx: 30, ty: 0.6, tz: 19.4, label: 'C-01 · HALTUNGSTRAKT' },
          { x: 36.4, y: 2.75, z: 20.4, tx: 18, ty: 0.8, tz: 18.2, label: 'C-02 · HALTUNGSTRAKT OST' },
          { x: 44, y: 4.2, z: 31.6, tx: 64, ty: 0, tz: 24.5, label: 'C-04 · KRYOLABOR', note: 'KAMMER 4: TEMPERATUR STEIGT' },
        ]);
      },
    },
    { id: 'c2c_trakt', when: 'enter:trakt', do: async (c) => { c.checkpoint('trakt'); c.objective('Finde einen Weg ins Kryolabor (Ostende des Trakts).'); await c.wait(1.2); await c.lines([{ s: 'mine', t: '(flüsternd) Leise. Sie sind langsam, aber sie hören gut.', v: 'm2c_d' }]); } },
    {
      // Kammer 4: Zwei Probanden schlagen gegen das Glas, bis die Durchsage kommt – dann treten sie zurück, wie jeden Morgen
      id: 'c2c_kammer4', when: 'enter:k4front', do: async (c) => {
        const g = c.g, a = c.zombie('zc_3'), b = c.zombie('zc_4');
        if (!a || !b) return;
        c.zombie('zc_1')?.hold();   // während dieser Szene kommt niemand von hinten
        a.command({ type: 'bash', door: c.door('k4') });
        c.sound('glass_wall', [16.5, 1.4, 21.5], { vol: 0.9 }); c.sting(); c.shake(0.22);
        await c.wait(0.7); c.sound('glass_wall', [17.5, 1.3, 21.5], { vol: 0.7, rate: 0.9 });
        await c.wait(3.2);
        await c.pa([{ s: 'pa', t: 'Guten Morgen. Es ist fünf Uhr. Bitte treten Sie vom Glas zurück.', v: 'pa_c1' }]);
        await c.wait(0.4);
        for (const [z, x] of [[a, 14.6], [b, 16.4]]) if (z.alive && !z.dead) z.command({ type: 'goto', x, z: 25.9, speed: 0.55, then: () => z.command({ type: 'face', x, z: 30 }) });
        await c.wait(2.6);
        if (Math.hypot(g.player.pos.x - 17, g.player.pos.z - 19) < 14) await c.lines([
          { s: 'sami', t: 'Sie … sie hören auf die Durchsage.', d: 2.2 },
          { s: 'mine', t: 'Wie jeden Morgen. Neun Monate lang. Irgendwas in ihnen weiß es noch.', v: 'm2c_e' },
        ]);
        c.zombie('zc_1')?.release();
      },
    },
    { id: 'c2c_004', when: 'closed:c2c_004', do: async (c) => { await c.wait(0.4); c.fact('Proband 004, Jonas R., Gerüstbauer: Bei ihm hört das Wachstum nicht auf. Nur Kälte hält ihn auf – darum liegt er in Kryokammer 4.'); await c.lines([{ s: 'mine', t: 'Jonas. Er hat mir jeden Morgen einen schlechten Witz erzählt.', v: 'm2c_f' }]); } },
    {
      id: 'c2c_pad', when: 'interact:pad_kryo', once: false, do: async (c) => {
        const known = c.get('kryo_note');
        const ok = await c.keypad({ title: 'Kryolabor · Zugangscode', code: CODE, note: known ? 'Dienstbuch: die belegten Kammern, von klein nach groß. (Rote Lampen)' : 'Vierstellig. Im Wachraum führt jemand ein Dienstbuch.', hint: 'Rot leuchten die Kammern 1, 3, 4 und 6.' });
        if (!ok) return;
        c.flag('kryo_open');
        c.sound('unlock', [37, 1.2, 18.5], { vol: 0.8 });
        c.unlock('d_kryo'); await c.wait(0.4); c.open('d_kryo');
        c.objective('Durchquere das Kryolabor. Treppenhaus West liegt auf der anderen Seite.');
      },
    },
    { id: 'c2c_locked', when: 'locked:d_kryo', once: false, do: async (c) => { c.say('sami', c.get('kryo_note') ? 'Vier Ziffern. Die belegten Kammern.' : 'Ein Codeschloss. Vielleicht steht im Wachraum etwas dazu.', { d: 2.4 }); } },
    {
      id: 'c2c_galerie', when: 'enter:galerie', do: async (c) => {
        const m = c.npc('mine');
        c.checkpoint('galerie');
        if (m) { if (m.pos.x < 37) m.teleport(38.6, 18.4); m.goTo(43.6, 10.5); }
        await c.wait(0.6);
        await c.lines([
          { s: 'mine', t: 'Das Kryolabor. Der Strom ist seit drei Tagen weg … die Kammern tauen auf.', v: 'm2c_g' },
          { s: 'mine', t: 'Ich gehe an die Konsole und versuche, die Kühlung wieder hochzufahren. Such du die Treppe.', v: 'm2c_h' },
        ]);
      },
    },
    { id: 'c2c_flut', when: 'closed:c2c_flut', do: async (c) => { await c.wait(0.4); c.say('sami', '„Etwaige Zeugen werden nicht evakuiert.“ Er hat sie ertrinken lassen.', { d: 3.4 }); c.fact('Anweisung von Dr. Brenner: Ebene U4 fluten, Notausgang zuschweißen, Zeugen nicht evakuieren. Nur Proband 017 soll lebend zum Kontrollpunkt Nord.'); } },
    {
      // Auftritt des Kolosses. Bricht das Laden dazwischen ab, beginnt der Kampf vom Checkpoint „galerie“ neu.
      id: 'c2c_boss', when: 'enter:halle', if: (c) => !c.get('koloss_dead'), do: async (c) => {
        const g = c.g, b = c.zombie('koloss'), m = c.npc('mine');
        if (!b) return;
        if (m && (m.pos.x < 40 || m.pos.z > 12)) m.teleport(43.6, 10.5, PI);
        if (m) m.stay();
        c.close('d_kryo', { force: true }); c.lock('d_kryo');
        c.pa([{ s: 'pa', t: 'Warnung. Kryokammer vier. Kühlung ausgefallen. Weckphase eingeleitet.', v: 'pa_c2' }], { parallel: true });
        c.look(66.5, 0.9, 25.5, 2.2);
        await c.wait(1.8); c.sound('glass_wall', [64.5, 0.6, 25.5], { vol: 1, rate: 0.8 }); c.shake(0.3);
        await c.wait(1.0); c.sound('glass_wall', [64.5, 0.6, 25.5], { vol: 1, rate: 0.7 }); c.shake(0.4);
        await c.wait(0.7);
        c.breakGlass('kryo4'); c.sound('glass_break', [64.5, 0.6, 25.5], { vol: 1 });
        g.fx.puff(65, -0.6, 25.5, { n: 220, w: 3.2, d: 3.2, size: 0.7, life: 3.4, color: 0xcfe9ff, rise: true });
        g.bossFight = true;
        b.setState('chase'); b._roar();
        c.boss(NAME, 1, 3);
        c.objective('Locke den Koloss in einen blauen Ring und öffne das Kryoventil. (0/3)');
        await c.wait(1.1); c.unlook();
        await c.lines([{ s: 'mine', t: 'Das ist Vier! Kugeln spürt er kaum – er braucht Kälte!', v: 'm2c_i' }, { s: 'mine', t: 'Die Kryoventile! Lock ihn unter eine Düse, in den blauen Ring, und zieh den Hebel! Ich halte den Druck!', v: 'm2c_j' }]);
        g.hud.toast('Vor jedem Ansturm brüllt er: Weich zur Seite aus! Kracht er gegen eine Wand, ist er kurz benommen.', 7);
      },
    },
    {
      id: 'c2c_ventil', when: ['interact:kryo1', 'interact:kryo2', 'interact:kryo3'], once: false, do: async (c, obj) => {
        const g = c.g, id = obj.id, v = KV[id];
        if (g.state.flags['zu_' + id]) return;
        c.flag('zu_' + id);
        c.sound('door_metal', [v.wall[0], 0.2, v.wall[1]], { vol: 0.8, rate: 1.5 }); g.hands.reach();
        await c.wait(0.3);
        c.sound('steam_burst', [v.x, 1.6, v.z], { vol: 1 });
        const frost = () => { g.fx.puff(v.x, 1.4, v.z, { n: 170, w: 1.6, d: 1.6, size: 0.6, life: 1.8, color: 0xd8f0ff }); g.fx.puff(v.x, -0.9, v.z, { n: 140, w: 4.2, d: 4.2, size: 0.75, life: 2.6, color: 0xcfe9ff, rise: true }); };
        frost();
        let hit = false;
        for (let i = 0; i < 12 && !hit; i++) {
          for (const z of g.zombies) {
            if (!z.alive || z.dead || Math.hypot(z.pos.x - v.x, z.pos.z - v.z) > 2.75) continue;
            if (z.freeze) hit = z.freeze() || hit; else z.takeHit(9, false);
          }
          if (i === 5) frost();
          await c.wait(0.1);
        }
        lampe(g, id, false);
        if (hit) { c.sound('glass_wall', [v.x, 0.4, v.z], { vol: 0.9, rate: 1.3 }); return; }      // Leitung verbraucht
        if (g.bossFight) c.say('mine', 'Daneben! Ich baue den Druck wieder auf!', { d: 2.2, v: 'm2c_k' });
        await c.wait(14);
        if (!g.bossFight) return;
        delete g.state.flags['zu_' + id]; lampe(g, id, true);
        c.sound('hiss', [v.x, 1.6, v.z], { vol: 0.5 });
        g.hud.toast(`Kryoventil ${v.n} hat wieder Druck.`);
      },
    },
    {
      id: 'c2c_hit1', when: 'koloss:hit1', do: async (c) => {
        c.boss(NAME, 2 / 3, 3); c.objective('Locke den Koloss in einen blauen Ring und öffne das Kryoventil. (1/3)');
        await c.wait(1.4);
        await c.lines([{ s: 'mine', t: 'Es wirkt! Er taut gleich wieder auf – nimm das nächste Ventil!', v: 'm2c_l' }]);
      },
    },
    {
      id: 'c2c_hit2', when: 'koloss:hit2', do: async (c) => {
        c.boss(NAME, 1 / 3, 3); c.objective('Locke den Koloss in einen blauen Ring und öffne das Kryoventil. (2/3)');
        await c.wait(1.6);
        c.sound('power_down', null, { vol: 0.9 }); c.power('halle', false); c.lightMode('notlicht', 'strobe');
        await c.lines([{ s: 'mine', t: 'Die Sicherungen fliegen raus! Noch einmal, Sami – einmal noch!', v: 'm2c_m' }]);
      },
    },
    { id: 'c2c_wand', when: 'koloss:wall', do: async (c) => { await c.wait(0.3); c.say('mine', 'Er ist benommen! Jetzt!', { d: 1.8, v: 'm2c_n' }); } },
    { id: 'c2c_hit3', when: 'koloss:hit3', do: async (c) => { c.boss(NAME, 0, 3); c.objective(''); } },
    {
      id: 'c2c_tot', when: 'koloss:dead', do: async (c) => {
        const g = c.g, m = c.npc('mine');
        c.flag('koloss_dead'); g.bossFight = false;
        c.shake(0.6); c.sound('land', null, { vol: 0.8, rate: 0.5 });
        await c.wait(2.2); c.boss(null);
        c.power('halle', true); c.lightMode('notlicht', 'pulse');
        c.achieve('koloss');
        for (const id of Object.keys(KV)) { c.flag('zu_' + id); lampe(g, id, false); }
        c.unlock('d_west');
        if (m) { m.goTo(44.5, 20.5).then(() => m.follow()); }
        await c.wait(1.8);
        await c.lines([
          { s: 'mine', t: 'Es ist vorbei, Jonas. Es ist vorbei.', v: 'm2c_o' },
          { s: 'sami', t: 'Du hast ihn gekannt.', d: 1.8 },
          { s: 'mine', t: 'Zwei Kinder. Ein Kleingarten. Ich habe seiner Frau geschrieben, er sei friedlich eingeschlafen.', v: 'm2c_p' },
        ]);
        c.checkpoint('danach');
        c.objective('Das Treppenhaus West ist frei. Hoch ins Parkhaus.');
        await c.wait(1.0);
        c.fact('Proband 004 hieß Jonas. Seine Familie glaubt, er sei friedlich eingeschlafen. Mine hat den Brief geschrieben.');
      },
    },
    { id: 'c2c_wlocked', when: 'locked:d_west', once: false, do: async (c) => { c.say('sami', c.g.bossFight ? 'Zu! Solange er lebt, bleibt sie zu!' : 'Verriegelt.', { d: 1.8 }); } },
    {
      id: 'c2c_twest', when: 'enter:twest', do: async (c) => {
        const m = c.npc('mine'); if (m) { if (m.pos.x < 60) m.teleport(65.6, 30.4); m.follow(); }
        await c.wait(0.8);
        await c.lines([
          { s: 'sami', t: 'Brenner hat das alles geflutet, damit niemand hinsieht.', d: 2.8 },
          { s: 'mine', t: 'Und damit niemand rauskommt, der hingesehen hat.', v: 'm2c_q' },
        ]);
      },
    },
    {
      id: 'c2c_exit', when: 'enter:exit', do: async (c) => {
        c.msg('unknown', 'UNBEKANNT', 'Parkhaus Am Klinikum. Ebene minus drei. Achte auf die Autos.');
        await c.wait(1.5);
        c.setClock('05:09');
        await c.endChapter('ch3');
      },
    },
  ],
};

// Leuchte über einem Sprühbereich: blau = Druck vorhanden, rot und schwach = leer
function lampe(g, id, on) {
  const f = g.level && g.level.lights.byId('l_' + id); if (!f) return;
  f.color.setHex(on ? 0x5fc8ff : 0xff3a20); f.mode = on ? 'pulse' : 'steady'; f.intensity = on ? 15 : 2.2;
  for (const m of f.mats) m.emissive.setHex(on ? 0x3fb8ff : 0x7a1408);
  for (const s of g.level.lights.pool) if (s.fixture === f) s.light.color.copy(f.color);
}
