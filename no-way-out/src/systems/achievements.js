// Erfolge: werden während des Spiels verdient und dauerhaft (unabhängig vom Spielstand) gespeichert.
// Jeder Erfolg hängt an einem echten Spielereignis – es gibt keine, die sich nicht erreichen lassen.
import { bus } from '../core/events.js';

export const ACHIEVEMENTS = [
  { id: 'station4', name: 'Aufgewacht', desc: 'Entkomme der Station 4.' },
  { id: 'klinik', name: 'Entlassen auf eigene Gefahr', desc: 'Verlasse das Klinikum durch die Pathologie.' },
  { id: 'koloss', name: 'Kaltgestellt', desc: 'Besiege den Koloss in Sektion C.' },
  { id: 'nordring', name: 'Letzter Flug', desc: 'Erreiche das Dach des Hochhauses am Nordring.' },
  { id: 'lautlos', name: 'Auf leisen Sohlen', desc: 'Schalte einen Infizierten lautlos mit dem Skalpell aus.' },
  { id: 'schatten', name: 'Schatten', desc: 'Schalte in einem Durchgang fünf Infizierte lautlos aus.' },
  { id: 'abwehr', name: 'Nicht heute', desc: 'Wehre einen Griff mit dem Skalpell ab.' },
  { id: 'haarscharf', name: 'Haarscharf', desc: 'Reiß dich los, obwohl du schwer verletzt bist.' },
  { id: 'kopfsache', name: 'Kopfsache', desc: 'Lande in einem Durchgang zehn Kopftreffer.' },
  { id: 'sparsam', name: 'Jede Kugel zählt', desc: 'Beende einen Abschnitt mit der Glock, ohne einen Schuss abzugeben.' },
  { id: 'unversehrt', name: 'Unversehrt', desc: 'Beende einen Abschnitt, ohne verletzt zu werden.' },
  { id: 'atem', name: 'Kein Laut', desc: 'Halte im Versteck den Atem an, während ein Infizierter direkt davorsteht.' },
  { id: 'flasche', name: 'Flaschenpost', desc: 'Locke einen Infizierten mit einem Wurf weg.' },
  { id: 'dampf', name: 'Zug um Zug', desc: 'Schließ eine Tür hinter dir, während du verfolgt wirst.' },
  { id: 'alarm', name: 'Falscher Alarm', desc: 'Löse einen Autoalarm aus.' },
  { id: 'code1', name: 'Zahlenspiel', desc: 'Knacke ein Codeschloss.' },
  { id: 'codes', name: 'Panzerknacker', desc: 'Öffne alle fünf versteckten Tresore.' },
  { id: 'akten', name: 'Aktenfresser', desc: 'Lies fünfzehn Dokumente.' },
  { id: 'stimmen', name: 'Fünf Stimmen', desc: 'Finde alle fünf Aufnahmen.' },
  { id: 'ende1', name: 'Kein Weg hinaus', desc: 'Erreiche eines der Enden.' },
  { id: 'ende3', name: 'Alle Wege', desc: 'Erreiche alle drei Enden.' },
  { id: 'untot', name: 'Nicht umzubringen', desc: 'Beende das Spiel ab Kapitel 1, ohne zu sterben.' },
  { id: 'schwer', name: 'Schwere Nacht', desc: 'Beende das Spiel auf SCHWER.' },
  { id: 'rangs', name: 'Überlebender ohne Fehl', desc: 'Erreiche Rang S.' },
];
export const SAFES = ['safe_ch1', 'safe_ch1b', 'safe_ch2', 'safe_ch4b', 'safe_ch3b'];

export class Achievements {
  constructor(game) {
    this.game = game;
    this.queue = [];
    this.chap = { shots: 0, hurt: false, armed: false };
    bus.on('damaged', () => { this.chap.hurt = true; });
  }
  get earned() { return this.game.save.meta().ach || {}; }
  has(id) { return !!this.earned[id]; }
  count() { const e = this.earned; return ACHIEVEMENTS.filter((a) => e[a.id]).length; }
  unlock(id) {
    if (this.has(id)) return false;
    const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a) return false;
    const m = this.game.save.meta(); m.ach = { ...(m.ach || {}), [id]: Date.now() }; this.game.save.setMeta(m);
    this.game.hud.achievement(a);
    return true;
  }
  // Beginn eines Abschnitts: Zähler für „ohne Schuss“ und „ohne Verletzung“ zurücksetzen.
  // Nach einem Tod läuft der Abschnitt weiter, die Zähler bleiben – sonst wäre „unversehrt“ geschenkt.
  startChapter(fresh) {
    if (fresh) this.chap = { shots: this.game.stats.shots, hurt: false, armed: this.game.weapon.has };
  }
  endChapter(id) {
    const g = this.game;
    if (g.weapon.has && this.chap.armed && g.stats.shots === this.chap.shots) this.unlock('sparsam');
    if (!this.chap.hurt) this.unlock('unversehrt');
    if (id === 'ch1') this.unlock('station4');
    if (id === 'ch1b') this.unlock('klinik');
  }
  kill(o) {
    const st = this.game.stats;
    if (o.stealth) { this.unlock('lautlos'); if ((st.stealth || 0) >= 5) this.unlock('schatten'); }
    if (st.heads >= 10) this.unlock('kopfsache');
  }
  safe(id) {
    this.unlock('code1');
    if (!SAFES.includes(id)) return;
    const m = this.game.save.meta(); const s = new Set(m.safes || []); s.add(id); m.safes = [...s]; this.game.save.setMeta(m);
    if (SAFES.every((x) => s.has(x))) this.unlock('codes');
  }
  finish(ending, rank) {
    const g = this.game, st = g.stats;
    this.unlock('ende1');
    if (g.save.meta().endings.length >= 3) this.unlock('ende3');
    if (st.from === 'ch1' && st.deaths === 0) this.unlock('untot');
    if (st.from === 'ch1' && g.difficulty.id === 'hard') this.unlock('schwer');
    if (rank.letter === 'S') this.unlock('rangs');
  }
}
