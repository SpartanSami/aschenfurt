// Aufgenommene Klänge (assets/sfx, erzeugt mit tools/gensfx.py) als Ersatz für die synthetischen Klänge.
// Jeder Klangname des Spiels kann auf eine oder mehrere Dateien zeigen; fehlt eine Datei oder ist sie noch nicht
// dekodiert, spielt das Spiel den synthetischen Klang weiter. Dekodiert wird mit niedriger Abtastrate, damit auch
// Handys genug Speicher haben (ein Puffer mit 24 kHz braucht halb so viel wie mit 48 kHz).
import { SFX_IDS } from '../data/story/sfxmanifest.js';

const n = (id, k) => Array.from({ length: k }, (_, i) => `${id}_${i + 1}`);
export const SAMPLES = {
  gunshot: n('gun', 3), dryfire: ['dryfire_1'], reload: ['reload_1'], casing: n('casing', 2), hit: n('flesh', 2), ricochet: n('ricochet', 2), stab: n('stab', 2),
  step_hard: n('st_tile', 6), step_concrete: n('st_concrete', 6), step_metal: n('st_metal', 6), step_gravel: n('st_gravel', 6), step_wet: n('st_water', 6), step_wood: n('st_wood', 6),
  door_open: n('door_open', 2), door_close: n('door_close', 2), door_metal: ['door_metal_1'], door_slam: ['door_slam_1'], door_bash: n('door_bash', 3), door_break: ['door_break_1'],
  locked: ['locked_1'], unlock: ['unlock_1'], locker_open: ['locker_1'], beep_card: ['key_ok_1'], key_beep: ['key_beep_1'], key_ok: ['key_ok_1'], key_bad: ['key_bad_1'],
  pickup: n('pickup', 2), paper: ['paper_1'], bandage: ['bandage_1'], pills: ['pills_1'], glass_break: n('glass_break', 2), glass_wall: ['glass_wall_1'],
  pain: n('pain', 3), gasp: ['gasp_1'], elevator_motor: ['elevator'], elevator_ding: ['ding_1'], alarm: ['alarm'], caralarm: ['caralarm'], buzz_loop: ['generator'], hiss: ['steam'], steam_burst: ['steam_burst_1'],
  thunder: n('thunder', 2), scream_distant: ['scream_far_1'], bang_distant: n('bang_far', 2), metal_creak: n('creak', 2), siren_far: ['siren'], sting: n('sting', 3), ui_save: ['ui_save_1'],
  heli: ['heli'], explosion: ['explosion_1'], cable: ['cable_1'], knock: ['knock_1'], safe_open: ['safe_open_1'], bodyfall: ['bodyfall_1'],
  z_feed: ['z_feed'], z_horde: ['z_horde'], k_step: n('k_step', 2), breath_run: ['breath_run'],
  hvac_loop: ['amb_hospital'], lab_loop: ['amb_lab'], garage_loop: ['amb_garage'], tunnel_loop: ['amb_subway'], amb_pump: ['amb_pump'], amb_mall: ['amb_mall'], amb_city: ['amb_city'], amb_house: ['amb_house'], amb_deep: ['amb_deep'], amb_roof: ['amb_roof'],
};
// Synthetische Reserve für reine Aufnahme-Namen
export const FALLBACK = { ricochet: 'click', stab: 'hit', step_wood: 'step_hard', door_metal: 'door_open', door_break: 'door_slam', key_beep: 'beep', key_ok: 'beep_card', key_bad: 'locked', glass_wall: 'glass_break', steam_burst: 'hiss', ui_save: 'notify', z_horde: null, z_feed: null, k_step: 'land', breath_run: null,
  amb_pump: 'garage_loop', amb_mall: 'hvac_loop', amb_city: 'rain_loop', amb_house: 'hvac_loop', amb_deep: 'garage_loop', amb_roof: 'rain_loop', heli: 'buzz_loop', explosion: 'thunder', cable: 'metal_creak', knock: 'door_bash', safe_open: 'unlock', bodyfall: 'land' };
export const ZVOICE = { idle: n('z_idle', 5), search: n('z_search', 3), alert: n('z_alert', 3), chase: n('z_chase', 4), attack: n('z_attack', 3), death: n('z_death', 3), koloss: n('k_roar', 2), koloss_hurt: n('k_hurt', 2), koloss_death: ['k_death_1'] };
// Schritte klingen aufgenommen deutlich lauter als synthetisch – hier angleichen
const GAIN = { step_hard: 0.55, step_concrete: 0.55, step_metal: 0.5, step_gravel: 0.5, step_wet: 0.6, step_wood: 0.6, casing: 0.6, gunshot: 0.95, pain: 0.8, door_open: 0.8, door_close: 0.8 };

export class SampleBank {
  constructor(audio) { this.a = audio; this.buf = new Map(); this.pending = new Map(); this.queue = []; this.busy = 0; this.base = 'assets/sfx/'; }
  has(file) { return SFX_IDS.has(file) || !!(window.NWO_SFX && window.NWO_SFX[file]); }
  // Datei holen und dekodieren (einmalig)
  load(file) {
    if (this.buf.has(file)) return Promise.resolve(this.buf.get(file));
    if (this.pending.has(file)) return this.pending.get(file);
    if (!this.has(file)) return Promise.resolve(null);
    const p = (async () => {
      try {
        let ab;
        const s = window.NWO_SFX && window.NWO_SFX[file];
        if (s) { const bin = atob(s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); ab = u8.buffer; }
        else { if (location.protocol === 'file:') return null; const r = await fetch(this.base + file + '.mp3'); if (!r.ok) return null; ab = await r.arrayBuffer(); }
        const stereo = /^(amb_|mus_)/.test(file);
        const rate = file.startsWith('gun') || file.startsWith('mus_') ? 44100 : 24000;
        const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        const oc = OC ? new OC(stereo ? 2 : 1, 1, rate) : this.a.ctx;
        const b = await new Promise((res, rej) => { const q = oc.decodeAudioData(ab, res, rej); if (q && q.then) q.then(res, rej); });
        this.buf.set(file, b); return b;
      } catch (e) { return null; } finally { this.pending.delete(file); }
    })();
    this.pending.set(file, p); return p;
  }
  // Im Hintergrund nacheinander dekodieren (kein Ruckeln durch viele Dateien auf einmal)
  preload(files) { for (const f of files) if (!this.buf.has(f) && this.has(f) && !this.queue.includes(f)) this.queue.push(f); this._pump(); }
  _pump() { while (this.busy < 2 && this.queue.length) { this.busy++; this.load(this.queue.shift()).then(() => { this.busy--; setTimeout(() => this._pump(), 15); }); } }
  // Nicht mehr benötigte große Klänge (Raumatmosphären, Musik) freigeben
  retain(keep) { for (const k of [...this.buf.keys()]) if (/^(amb_|mus_)/.test(k) && !keep.includes(k)) this.buf.delete(k); }
  // Zufällige fertige Variante oder null (dann lädt sie im Hintergrund)
  pick(list) {
    const ready = list.filter((f) => this.buf.has(f));
    if (ready.length < list.length) this.preload(list);
    return ready.length ? this.buf.get(ready[Math.floor(Math.random() * ready.length)]) : null;
  }
  forName(name) { const l = SAMPLES[name]; return l ? this.pick(l) : null; }
  gain(name) { return GAIN[name] || 1; }
}
export const CORE = [...Object.values(ZVOICE).slice(0, 6).flat(), ...n('gun', 3), 'reload_1', 'dryfire_1', ...n('casing', 2), ...n('flesh', 2), ...n('door_open', 2), ...n('door_close', 2), ...n('door_bash', 3), 'door_slam_1', 'locked_1', 'unlock_1', ...n('pickup', 2), 'paper_1', 'bandage_1', ...n('sting', 3), ...n('pain', 3), 'gasp_1', ...n('st_tile', 6), ...n('st_concrete', 6)];
// Raumatmosphäre und Musik, die ein Abschnitt braucht (wird beim Laden vorbereitet)
const MUS = ['mus_explore', 'mus_tension', 'mus_chase'];
export const CHAPTER_AUDIO = { ch3b: ['amb_house', 'amb_roof', 'heli', 'explosion_1', 'cable_1', 'elevator', ...n('st_wood', 6)], ch1: ['amb_hospital'], ch1b: ['amb_hospital', 'z_horde'], ch2: ['amb_lab'], ch2b: ['amb_pump', 'steam'], ch2c: ['amb_deep', 'mus_boss', 'k_roar_1', 'k_roar_2', 'k_step_1', 'k_step_2', 'k_hurt_1', 'k_hurt_2', 'k_death_1'], ch3: ['amb_garage'], ch4: ['amb_subway'], ch4b: ['amb_mall', 'z_horde'], ch5: ['amb_city'] };
export const chapterAudio = (id) => [...(CHAPTER_AUDIO[id] || []), ...MUS];
