// Eingabesystem: Tastatur, Maus (Pointer Lock), Xbox-Controller, Touch. Aktionen sind frei belegbar.
// Das zuletzt benutzte Gerät bestimmt, welche Hinweise zu sehen sind (device: 'kbm' | 'pad' | 'touch').
import { DEFAULT_BINDINGS, DEFAULT_PAD } from './config.js';

// Knopfnamen der Touch-Steuerung (für Hinweise im HUD)
const TOUCH_LABEL = {
  interact: 'Benutzen', vault: 'Klettern', breath: 'Atem', crouch: 'Ducken', throw: 'Werfen', heal: '✚ Heilen',
  flashlight: 'Lampe', phone: 'Handy', pause: 'II', sprint: 'Stick ganz nach außen', fire: 'Schießen', aim: 'Zielen', reload: 'Laden', turn: 'Doppeltipp rechts',
  forward: '▲', back: '▼', left: '◀', right: '▶',
};

// ---------- Xbox-Controller ----------
// Knopfnummern nach dem „Standard Gamepad“ der Browser
const PAD_TEXT = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Ansicht', 'Menü', 'L-Stick', 'R-Stick', 'Kreuz ▲', 'Kreuz ▼', 'Kreuz ◀', 'Kreuz ▶'];
const svg = (body, vb = 24) => `<svg viewBox="0 0 ${vb} ${vb}">${body}</svg>`;
const cross = (a) => svg(`<path class="o" d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/><path class="f" d="M9.8 3.8h4.4v5L12 11 9.8 8.8z" transform="rotate(${a} 12 12)"/>`);
const PAD_ICON = {
  8: svg('<path class="o" d="M8 4h11v11H8z"/><path class="o" d="M15 15v4H5V8h3"/>'), 9: svg('<path class="o" d="M5 7h14M5 12h14M5 17h14"/>'),
  12: cross(0), 13: cross(180), 14: cross(270), 15: cross(90),
};
// Zeichen eines Controller-Knopfs als HTML (farbig wie auf dem Controller)
export function padGlyph(i) {
  if (i === 'ls' || i === 'rs') return `<i class="gp st">${i === 'ls' ? 'L' : 'R'}</i>`;
  if (i === undefined || i === null) return '<i class="gp">–</i>';
  if (i < 4) return `<i class="gp f${i}">${PAD_TEXT[i]}</i>`;
  if (i === 10 || i === 11) return `<i class="gp st pr">${i === 10 ? 'L' : 'R'}</i>`;
  return PAD_ICON[i] ? `<i class="gp ic">${PAD_ICON[i]}</i>` : `<i class="gp sh">${PAD_TEXT[i]}</i>`;
}
const DIR = { forward: 'up', back: 'down', left: 'left', right: 'right' };
const DPAD = { up: 12, down: 13, left: 14, right: 15 };
const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
// Steuerkreuz als zweite Belegung im Spiel
const ALIAS = { flashlight: 12, heal: 13 };

// Runde Totzone: Der Weg außerhalb wird auf 0…1 gestreckt, damit langsames Gehen und feines Zielen möglich bleiben
const stick = (x, y, inner, outer = 0.95) => {
  const m = Math.hypot(x, y); if (m <= inner) return { x: 0, y: 0, m: 0 };
  const k = Math.min(1, (m - inner) / (outer - inner)); return { x: x / m * k, y: y / m * k, m: k };
};
// Gehaltene Richtung erst nach kurzer Pause wiederholen (Menüs)
class Repeat {
  step(d, dt) { if (d !== this.d) { this.d = d; this.t = 0.38; return d; } if (!d) return null; this.t -= dt; if (this.t > 0) return null; this.t = 0.11; return d; }
}

export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    this.keys = new Set();
    this.pressedThisFrame = new Set();
    this.releasedThisFrame = new Set();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.locked = false;
    this.enabled = true;
    this.captureCallback = null;  // für Tastenbelegung
    this.capturePad = null;       // für Knopfbelegung am Controller
    this.touch = { active: false, moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, buttons: new Set(), pressed: new Set(), pending: new Set() };
    this.lastLockChange = 0;
    this.onLockChange = null;
    this.onLockFail = null;
    this.lockFailed = false;  // Pointer Lock verweigert (z. B. eingebettetes Fenster)
    this.dragLook = false;    // Umsehen per Ziehen ist aktiv, solange gespielt wird
    this.touchMode = false;   // Touch-Steuerung aktiv (Tablet)
    this.dragging = false;
    // Controller
    this.device = 'kbm'; this.onDevice = null; this.onPad = null; this.onPadButton = null;
    this.pad = null; this.padButtons = []; this.prevPadButtons = []; this.padBlocked = false;
    this.ls = { x: 0, y: 0, m: 0 }; this.rs = { x: 0, y: 0, m: 0 };
    this.look = { x: 0, y: 0, boost: 0 };
    this.nav = null; this.navD = null; this._rep = new Repeat(); this._repD = new Repeat();
    this.padUI = 'all';       // 'all' = Menü/Dialog (Stick und Kreuz wählen), 'dpad' = Handy (Kreuz wählt, Stick läuft), null = Spiel
    this.padSprint = false;
    this._mm = 0;

    window.addEventListener('keydown', (e) => this._key(e, true));
    window.addEventListener('keyup', (e) => this._key(e, false));
    window.addEventListener('blur', () => { this.keys.clear(); });
    document.addEventListener('mousemove', (e) => {
      const mx = e.movementX || 0, my = e.movementY || 0;
      // Erst eine deutliche Mausbewegung schaltet vom Controller zurück (ein Stoß an den Tisch nicht)
      if (this.device === 'pad') { this._mm += Math.abs(mx) + Math.abs(my); if (this._mm > 60) this._setDevice('kbm'); }
      // Ersatz, falls der Browser den Mauszeiger nicht einfangen lässt: Umsehen mit gedrückter Maustaste
      if (this.locked || (this.dragLook && this.dragging)) {
        // Einzelne Riesensprünge (Browserfehler kurz nach dem Einfangen) würden die Sicht herumreißen
        if (Math.abs(mx) > 400 || Math.abs(my) > 400 || performance.now() - this.lastLockChange < 40) return;
        this.mouseDX += mx; this.mouseDY += my;
      }
    });
    document.addEventListener('pointerlockerror', () => this._lockFail());
    document.addEventListener('mousedown', (e) => {
      this._setDevice('kbm');
      const code = 'Mouse' + e.button;
      if (this.captureCallback) { e.preventDefault(); const cb = this.captureCallback; this.captureCallback = null; cb(code); return; }
      if (this.locked) { this.keys.add(code); this.pressedThisFrame.add(code); }
      else if (this.dragLook && e.target === this.canvas) { this.dragging = true; this.requestLock(); }
    });
    document.addEventListener('mouseup', (e) => {
      this.dragging = false;
      const code = 'Mouse' + e.button;
      this.keys.delete(code); this.releasedThisFrame.add(code);
    });
    document.addEventListener('wheel', (e) => { if (this.locked || this.dragLook) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('contextmenu', (e) => { if (this.locked || this.dragLook) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.lastLockChange = performance.now();
      if (!this.locked) this.keys.clear();
      if (this.onLockChange) this.onLockChange(this.locked);
    });
    window.addEventListener('gamepadconnected', (e) => { if (this.onPad && this._usable(e.gamepad)) this.onPad(true, Input.padName(e.gamepad.id)); });
    window.addEventListener('gamepaddisconnected', (e) => { if (this._usable(e.gamepad)) { const was = this.device === 'pad'; if (this.onPad) this.onPad(false, '', was); if (was) this._setDevice('kbm'); } });
  }

  _setDevice(d) {
    if (d === 'kbm' && this.touchMode) d = 'touch';
    this._mm = 0;
    if (d === this.device) return;
    this.device = d;
    if (this.onDevice) this.onDevice(d);
  }

  _key(e, down) {
    if (down && !this.touchMode) this._setDevice('kbm');
    if (this.captureCallback && down) {
      e.preventDefault(); e.stopImmediatePropagation();
      const cb = this.captureCallback; this.captureCallback = null; cb(e.code); return;
    }
    if (this.capturePad && down && e.code === 'Escape') { e.stopImmediatePropagation(); const cb = this.capturePad; this.capturePad = null; cb(null); return; }
    // Tab/Leertaste/Pfeile sollen die Seite nicht scrollen oder den Fokus verschieben
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && (this.locked || this.gameFocus)) e.preventDefault();
    if (e.repeat) return;
    if (down) { this.keys.add(e.code); this.pressedThisFrame.add(e.code); }
    else { this.keys.delete(e.code); this.releasedThisFrame.add(e.code); }
  }

  bindings() { return this.settings.bindings || DEFAULT_BINDINGS; }
  padMap() { return this.settings.pad || DEFAULT_PAD; }

  down(action) {
    const b = this.bindings()[action] || [];
    for (const k of b) if (this.keys.has(k) && !(this.padUI === 'dpad' && k.startsWith('Arrow'))) return true;
    if (this.touch.buttons.has(action)) return true;
    return this._padDown(action);
  }
  pressed(action) {
    const b = this.bindings()[action] || [];
    for (const k of b) if (this.pressedThisFrame.has(k)) return true;
    if (this.touch.pressed.has(action)) return true;
    return this._padPressed(action);
  }
  released(action) {
    const b = this.bindings()[action] || [];
    for (const k of b) if (this.releasedThisFrame.has(k)) return true;
    return false;
  }
  rawPressed(code) { return this.pressedThisFrame.has(code); }
  // Auswahl im Handy: Pfeiltasten, Mausrad oder Steuerkreuz – W/A/S/D und der linke Stick laufen dabei weiter
  navPressed(dir) {
    if (this.pressedThisFrame.has(ARROW[dir]) || this.navD === dir) return true;
    return (dir === 'up' && this.wheel < 0) || (dir === 'down' && this.wheel > 0);
  }
  // Aktion für diesen Frame verbrauchen (verhindert Doppelbelegung, z. B. Anruf annehmen vs. Tür öffnen)
  consume(action) {
    const b = this.bindings()[action] || [];
    for (const k of b) this.pressedThisFrame.delete(k);
    this.touch.pressed.delete(action);
    for (const i of [this.padMap()[action], ALIAS[action]]) if (i !== undefined) this.prevPadButtons[i] = true;
  }

  // Bewegungsvektor (x = rechts, y = vorwärts)
  moveAxis() {
    let x = 0, y = 0;
    if (this.down('forward')) y += 1;
    if (this.down('back')) y -= 1;
    if (this.down('left')) x -= 1;
    if (this.down('right')) x += 1;
    x += this.touch.moveX; y += this.touch.moveY;
    if (this.pad && this.padUI !== 'all') { x += this.ls.x; y -= this.ls.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  // dx/dy: Maus und Touch in Bildpunkten · px/py: rechter Stick in rad für dieses Bild
  lookDelta() {
    const L = this.look;
    return { dx: this.mouseDX + this.touch.lookDX, dy: this.mouseDY + this.touch.lookDY, px: L.px || 0, py: L.py || 0 };
  }

  // ---------- Controller ----------
  _usable(p) { return !!p && (p.mapping === 'standard' || /xbox|xinput|045e/i.test(p.id || '')) && p.buttons.length >= 10; }
  static padName(id) { return /xbox|xinput|045e/i.test(id || '') ? 'Xbox-Controller' : /054c|dualsense|dualshock|wireless controller/i.test(id || '') ? 'PlayStation-Controller' : 'Controller'; }

  _pollPad(dt) {
    this.prevPadButtons = this.padButtons;
    this.padButtons = []; this.nav = null; this.navD = null;
    let best = null;
    if (navigator.getGamepads && !this.padBlocked) {
      // In manchen eingebetteten Fenstern ist die Abfrage gesperrt und wirft einen Fehler
      try { for (const p of navigator.getGamepads()) if (p && p.connected && this._usable(p) && (!best || p.timestamp > best.timestamp)) best = p; } catch (e) { this.padBlocked = true; }
    }
    this.pad = best;
    const L = this.look;
    if (!best) { this.ls.x = this.ls.y = this.ls.m = this.rs.x = this.rs.y = this.rs.m = 0; L.x = L.y = L.px = L.py = 0; this.padSprint = false; return; }
    const was = this.prevPadButtons;
    this.padButtons = best.buttons.map((b, i) => (i === 6 || i === 7) ? (b.value ?? (b.pressed ? 1 : 0)) > (was[i] ? 0.22 : 0.38) : !!b.pressed);
    const ax = best.axes, sw = this.settings.padSwap ? 2 : 0;
    this.ls = stick(ax[sw] || 0, ax[sw + 1] || 0, 0.17); this.rs = stick(ax[2 - sw] || 0, ax[3 - sw] || 0, 0.11);
    let any = -1; this.padButtons.forEach((b, i) => { if (b && !was[i] && any < 0) any = i; });
    if (any >= 0 || this.ls.m > 0.45 || this.rs.m > 0.45) this._setDevice('pad');
    if (any >= 0) {
      if (this.capturePad) { const cb = this.capturePad; this.capturePad = null; for (let i = 0; i < this.padButtons.length; i++) if (this.padButtons[i]) was[i] = true; cb(any); }
      if (this.onPadButton) this.onPadButton(any);
    }
    // Menürichtung: Steuerkreuz vor Stick
    const B = this.padButtons, l = this.ls;
    const dp = B[12] ? 'up' : B[13] ? 'down' : B[14] ? 'left' : B[15] ? 'right' : null;
    const sd = l.m < 0.5 ? null : Math.abs(l.x) > Math.abs(l.y) ? (l.x > 0 ? 'right' : 'left') : (l.y > 0 ? 'down' : 'up');
    this._dir = dp || sd;
    this.nav = this._rep.step(this._dir, dt); this.navD = this._repD.step(dp, dt);
    // Rennen: L-Stick drücken schaltet ein, Loslassen des Sticks wieder aus
    const si = this.padMap().sprint;
    if (B[si] && !was[si]) this.padSprint = !this.padSprint;
    if (l.m < 0.35 || l.y > -0.15) this.padSprint = false;
    // Umsehen: feine Mitte (Kurve), voller Ausschlag dreht nach kurzer Zeit schneller; leicht geglättet
    const r = this.rs, cur = r.m > 0 ? Math.pow(r.m, 1.75) / r.m : 0;
    L.boost = r.m > 0.93 ? Math.min(1, L.boost + dt * 2.6) : Math.max(0, L.boost - dt * 6);
    const k = Math.min(1, dt * 24);
    L.x += (r.x * cur - L.x) * k; L.y += (r.y * cur - L.y) * k;
    if (r.m === 0 && Math.abs(L.x) + Math.abs(L.y) < 0.002) L.x = L.y = 0;
    const sp = this.settings.padSens ?? 1;
    L.px = L.x * (2.7 + 1.5 * L.boost) * sp * dt; L.py = L.y * 1.75 * sp * dt;
  }

  padPressed(action) { return this._padPressed(action); }
  padDown(action) { return this._padDown(action); }
  _padDown(action) {
    if (!this.pad) return false;
    const d = DIR[action];
    if (d) return this.padUI === 'all' && this._dir === d;
    if (action === 'sprint') return this.padSprint;
    const i = this.padMap()[action], a = ALIAS[action];
    return (i !== undefined && !!this.padButtons[i]) || (a !== undefined && !this.padUI && !!this.padButtons[a]);
  }
  _padPressed(action) {
    if (!this.pad) return false;
    const d = DIR[action];
    if (d) return this.padUI === 'all' && (this.nav === d || (d === 'left' && this.padHit(4)) || (d === 'right' && this.padHit(5)));
    const i = this.padMap()[action], a = ALIAS[action];
    return (i !== undefined && this.padHit(i)) || (a !== undefined && !this.padUI && this.padHit(a));
  }
  // Knopf nach Nummer: in diesem Bild neu gedrückt?
  padHit(i) { return !!this.padButtons[i] && !this.prevPadButtons[i]; }

  // Vibration: strong = großer Motor, weak = kleiner Motor (0…1), rt = Auslöser (Xbox „Impulse Trigger“)
  rumble(strong, weak, ms, rt = 0) {
    if (this.device !== 'pad' || !this.pad || this.settings.vibration === false) return;
    const a = this.pad.vibrationActuator; if (!a || !a.playEffect) return;
    const c = (v) => Math.max(0, Math.min(1, v));
    try {
      const trig = rt > 0 && a.effects && a.effects.includes && a.effects.includes('trigger-rumble');
      const p = a.playEffect(trig ? 'trigger-rumble' : 'dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: c(strong), weakMagnitude: c(weak), ...(trig ? { leftTrigger: 0, rightTrigger: c(rt) } : {}) });
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* nicht unterstützt */ }
  }

  // Touch-Tipps aus den Ereignissen zwischen zwei Bildern gelten genau für das nächste vollständige Bild
  beginFrame(dt = 1 / 60) { this._pollPad(dt); for (const a of this.touch.pending) this.touch.pressed.add(a); this.touch.pending.clear(); }
  endFrame() {
    this.pressedThisFrame.clear();
    this.releasedThisFrame.clear();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.touch.lookDX = 0; this.touch.lookDY = 0;
    this.touch.pressed.clear();
  }

  _lockFail() { this.lockFailed = true; if (this.onLockFail) this.onLockFail(); }
  requestLock() {
    // Mit dem Controller wird der Mauszeiger nicht gebraucht (und ohne Mausklick erlaubt der Browser es auch nicht)
    if (this.locked || this.touchMode || this.device === 'pad') return;
    // Browser verlangen nach dem Verlassen eine kurze Pause vor dem erneuten Sperren
    const fail = () => this._lockFail();
    if (!this.canvas.requestPointerLock) { fail(); return; }
    const plain = () => { try { const r = this.canvas.requestPointerLock(); if (r && r.catch) r.catch(fail); } catch (e) { fail(); } };
    // Rohe Mausdaten ohne Zeigerbeschleunigung: genaueres Zielen. Nicht jeder Browser kann das.
    if (this.settings.rawMouse === false || this._noRaw) { plain(); return; }
    try {
      const r = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (r && r.catch) r.catch((e) => { if (e && e.name === 'NotSupportedError') { this._noRaw = true; plain(); } else fail(); });
    } catch (e) { this._noRaw = true; plain(); }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  captureNextKey(cb) { this.captureCallback = cb; }
  captureNextPad(cb) { this.capturePad = cb; }

  static keyLabel(code) {
    if (!code) return '—';
    const map = {
      Space: 'Leertaste', ShiftLeft: 'Shift', ShiftRight: 'Shift R', ControlLeft: 'Strg', ControlRight: 'Strg R',
      Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
      Mouse0: 'Linke Maustaste', Mouse1: 'Mittlere Maustaste', Mouse2: 'Rechte Maustaste', Mouse3: 'Maustaste 4', Mouse4: 'Maustaste 5', Backspace: 'Rücktaste',
      AltLeft: 'Alt',
    };
    if (map[code]) return map[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    return code;
  }

  // ---------- Beschriftungen ----------
  _padIndex(a) { return a === 'breath' ? this.padMap().crouch : a === 'vault' ? this.padMap().interact : a === 'throw' ? this.padMap().fire : this.padMap()[a]; }
  _kbLabel(a) { const b = this.bindings()[a === 'breath' ? 'vault' : a]; return Input.keyLabel(b && b[0]); }
  // reiner Text für das gerade benutzte Gerät (z. B. Handybildschirm)
  label(a) {
    if (this.device === 'pad') return a in DIR ? 'L-Stick' : PAD_TEXT[this._padIndex(a)] || '–';
    return this.touchMode ? TOUCH_LABEL[a] || a : this._kbLabel(a);
  }
  // Tastenzeichen als HTML: enthält beide Fassungen, das Stylesheet zeigt die passende
  key(a) {
    const kb = this.touchMode ? TOUCH_LABEL[a] || a : this._kbLabel(a);
    return `<span class="kk"><kbd class="k-kbm">${kb}</kbd><span class="k-pad">${padGlyph(a in DIR ? 'ls' : this._padIndex(a))}</span></span>`;
  }
  // Laufen: W A S D oder linker Stick
  moveKeys() { return `<span class="kk"><kbd class="k-kbm">${['forward', 'left', 'back', 'right'].map((a) => this._kbLabel(a)).join(' ')}</kbd><span class="k-pad">${padGlyph('ls')}</span></span>`; }
  // Zwei Textfassungen: kbm für Tastatur/Maus/Touch, pad für den Controller
  either(kbm, pad) { return `<span class="k-kbm">${kbm}</span><span class="k-pad">${pad}</span>`; }
}
