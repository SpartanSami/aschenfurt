// Tastenfeld für Codeschlösser und Tresore. Die Welt pausiert, solange es offen ist.
// Bedienung: antippen/klicken, Zifferntasten + Enter + Rücktaste oder Gamepad (Steuerkreuz + A, B = zurück).
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
const LABEL = { del: '⌫', ok: 'OK' };

export class Keypad {
  constructor(game, root) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'keypad-view';
    root.appendChild(this.el);
    this.cur = null;
    this.el.addEventListener('pointerdown', (e) => {
      if (!this.cur) return;
      const b = e.target.closest('[data-k]');
      if (b) { e.preventDefault(); this.press(b.dataset.k); return; }
      if (e.target.closest('.kp-x') || e.target === this.el) { e.preventDefault(); this.close(false); }
    });
  }
  // o: { title, code, note (Hinweis, sobald Sami ihn kennt) } → Promise<true bei richtigem Code>
  open(o) {
    this.game.phone.close();
    this.cur = { ...o, code: String(o.code), text: '', lockT: 0 };
    this.sel = 4;
    this.el.innerHTML = `<div class="keypad"><button class="kp-x" aria-label="Schließen">✕</button><h3>${o.title || 'Codeschloss'}</h3>
      <div class="kp-disp"><span class="kp-led"></span><b></b></div>
      <div class="kp-keys">${KEYS.map((k) => `<button data-k="${k}" class="${k === 'ok' ? 'ok' : k === 'del' ? 'del' : ''}">${LABEL[k] || k}</button>`).join('')}</div>
      <p class="kp-note">${o.note || 'Den Code muss jemand irgendwo aufgeschrieben haben.'}</p></div>`;
    this.disp = this.el.querySelector('.kp-disp b'); this.box = this.el.querySelector('.keypad');
    this._draw();
    this.el.classList.add('show');
    this.game.input.exitLock();
    this.game.setModal('keypad');
    return new Promise((res) => { this.cur.res = res; });
  }
  isOpen() { return !!this.cur; }
  _draw() {
    const c = this.cur, n = c.code.length;
    this.disp.textContent = Array.from({ length: n }, (_, i) => c.text[i] || '–').join(' ');
  }
  press(k) {
    const c = this.cur; if (!c || c.done || c.lockT > 0) return;
    const g = this.game;
    this.box.classList.remove('bad');
    if (k === 'del') { c.text = c.text.slice(0, -1); g.audio.play('key_beep', { vol: 0.35, rate: 0.8 }); }
    else if (k === 'ok') { this._check(); return; }
    else if (c.text.length < c.code.length) { c.text += k; g.audio.play('key_beep', { vol: 0.4, rate: 0.95 + Number(k) * 0.02 }); }
    this._draw();
    if (c.text.length === c.code.length) this._check();
  }
  // Ganze Zahl eingeben (Autopilot)
  type(s) { for (const k of String(s)) this.press(k); }
  _check() {
    const c = this.cur, g = this.game;
    if (c.text === c.code) {
      c.done = true; this.box.classList.add('good'); g.audio.play('key_ok', { vol: 0.7 });
      setTimeout(() => this.close(true), 450);
    } else {
      this.box.classList.remove('bad'); void this.box.offsetWidth; this.box.classList.add('bad');
      g.audio.play('key_bad', { vol: 0.6 });
      c.lockT = 0.55; c.text = ''; c.fails = (c.fails || 0) + 1;
      // Nach drei Fehlversuchen hilft ein deutlicher Hinweis weiter – niemand soll an einem Schloss hängen bleiben
      if (c.fails >= 3 && c.hint) { const n = this.el.querySelector('.kp-note'); n.textContent = c.hint; n.classList.add('strong'); }
      setTimeout(() => { if (this.cur === c) this._draw(); }, 350);
    }
  }
  close(ok) {
    const c = this.cur; if (!c) return;
    this.cur = null;
    this.el.classList.remove('show');
    this.game.setModal(null);
    this.game.input.consume('interact');
    this.game.input.requestLock();
    c.res(!!ok);
  }
  update(dt, inp) {
    const c = this.cur; if (!c) return;
    c.lockT = Math.max(0, c.lockT - dt);
    for (let i = 0; i <= 9; i++) if (inp.rawPressed('Digit' + i) || inp.rawPressed('Numpad' + i)) this.press(String(i));
    if (inp.rawPressed('Backspace')) this.press('del');
    if (inp.rawPressed('Enter') || inp.rawPressed('NumpadEnter')) this.press('ok');
    if (inp.rawPressed('Escape') || inp.padPressed('vault') || inp.pressed('phone')) { inp.consume('phone'); this.close(false); return; }
    // Gamepad: Auswahl wandern lassen
    if (inp.pad) {
      let s = this.sel;
      if (inp.padPressed('left')) s = s % 3 ? s - 1 : s + 2; if (inp.padPressed('right')) s = s % 3 === 2 ? s - 2 : s + 1;
      if (inp.padPressed('forward')) s = (s + 9) % 12; if (inp.padPressed('back')) s = (s + 3) % 12;
      if (s !== this.sel || !this._padShown) { this._padShown = true; this.sel = s; this.el.querySelectorAll('[data-k]').forEach((b, i) => b.classList.toggle('padsel', i === s)); }
      if (inp.padPressed('interact')) this.press(KEYS[this.sel]);
    }
  }
}
