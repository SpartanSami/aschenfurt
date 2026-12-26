// Menüs: Hauptmenü, Schwierigkeitsgrad, Kapitelauswahl, Einstellungen (inkl. Tastenbelegung),
// Pause, Tod, Enden/Abspann. Atmosphärisch, aber schnell bedienbar.
import { DIFFICULTY, ACTION_NAMES, DEFAULT_BINDINGS, DEFAULT_PAD, PAD_ACTIONS } from '../core/config.js';
import { Input, padGlyph } from '../core/input.js';
import { CHAPTERS, CHAPTER_ORDER, CHAPTER_SEQ } from '../data/chapters/index.js';
import { ENDINGS } from '../data/story/endings.js';
import { rankOf, fmtTime } from '../systems/stats.js';
import { ACHIEVEMENTS } from '../systems/achievements.js';
import { LOAD_TIPS } from './tips.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

const DEATH_LINES = [
  'Es gibt keinen Weg zurück. Nur nach vorne.',
  'Sie hören dich, bevor sie dich sehen.',
  'Nicht jedes Versteck ist sicher.',
  'Ausdauer ist Leben. Renne nicht ohne Ziel.',
  'Dunkelheit schützt – Licht verrät.',
  'Ein geschlossener Weg ist besser als keiner.',
];

// Standbild eines Abschnitts (Ladebild, Kapitelauswahl): eingebettet als window.NWO_PIC oder aus assets/bilder
const pics = new Map();
function stillUrl(id) {
  if (!pics.has(id)) {
    const emb = window.NWO_PIC;
    if (emb && !emb[id]) pics.set(id, null);
    else if (emb) { const b = atob(emb[id]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); pics.set(id, URL.createObjectURL(new Blob([u], { type: 'image/webp' }))); delete emb[id]; }
    else pics.set(id, `assets/bilder/${id}.webp`);
  }
  return pics.get(id);
}
const stillCss = (id) => { const u = stillUrl(id); return u ? `background-image:url('${u}')` : ''; };

export class Menu {
  constructor(game, root) {
    this.game = game;
    this.root = h('<div class="menu"></div>');
    root.appendChild(this.root);
    this.loadingEl = h('<div class="loading"><div class="ld-pic"></div><div class="ld"><div class="ld-ch"></div><div class="ld-name"></div><div class="ld-tag"></div><div class="ld-bar"><i></i></div><div class="ld-step">Lädt …</div><div class="ld-tip"></div></div></div>');
    root.appendChild(this.loadingEl);
    this.screen = null;
    window.addEventListener('keydown', (e) => this._keyMenu(e));
    // Mit der Maus: Tastatur-Auswahl ausblenden
    this.root.addEventListener('mousemove', () => { if (this._keyNav) { this._keyNav = false; this._padFocus?.classList.remove('padsel'); this._padFocus = null; } });
  }
  // Ladebildschirm: Kapitel, Fortschritt und ein Hinweis zum Überleben
  loading(b, ch = null) {
    const el = this.loadingEl, q = (c) => el.querySelector('.' + c);
    if (b) {
      const i = ch ? CHAPTER_ORDER.indexOf(ch.id.slice(0, 3)) : -1;
      q('ld-ch').textContent = i >= 0 ? `KAPITEL ${i + 1}` : ''; q('ld-name').textContent = ch ? ch.partName || ch.name : ''; q('ld-tag').textContent = ch ? ch.tagline || '' : '';
      const pic = q('ld-pic'); pic.style.cssText = ch ? stillCss(ch.id) : '';
      const tips = LOAD_TIPS(this.game), n = this._tip = ((this._tip ?? Math.floor(Math.random() * tips.length)) + 1) % tips.length;
      q('ld-tip').innerHTML = tips[n]; this.loadStep('Lädt …', 0.04);
    }
    el.classList.toggle('show', b);
  }
  loadStep(text, k) { this.loadingEl.querySelector('.ld-step').textContent = text; this.loadingEl.querySelector('.ld-bar i').style.width = Math.round(k * 100) + '%'; }

  // ---------- Bedienung ohne Maus (Controller, Pfeiltasten) ----------
  // Steuerkreuz/Stick/Pfeile wandern zum nächstgelegenen Feld, ◀ ▶ verstellen Regler, A/Enter bestätigt,
  // B/Esc geht zurück, LB/RB wechseln die Reiter, der rechte Stick rollt lange Seiten.
  _fields() { return [...this.root.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')].filter((e) => e.offsetParent !== null); }
  _keyOf(e) { return e.tagName + JSON.stringify(e.dataset); }
  _sel(e, quiet) {
    if (this._padFocus && this._padFocus !== e) this._padFocus.classList.remove('padsel');
    this._padFocus = e; if (!e) return;
    e.classList.add('padsel'); e.focus?.({ preventScroll: true }); e.scrollIntoView?.({ block: 'nearest' });
    this._mem = this._mem || {}; if (this.screen) this._mem[this.screen.className] = this._keyOf(e);
    if (!quiet) this.game.audio.play('ui', { vol: 0.3 });
  }
  // Nach einem Bildwechsel: zuletzt gewählte Stelle dieses Bildes, sonst der Hauptknopf
  _ensure() {
    if (this._padFocus && this._padFocus.isConnected && this.root.contains(this._padFocus)) return true;
    const f = this._fields(); if (!f.length) { this._padFocus = null; return false; }
    const m = this._mem && this.screen && this._mem[this.screen.className];
    this._sel((m && f.find((e) => this._keyOf(e) === m)) || f.find((e) => e.classList.contains('primary')) || f.find((e) => e.dataset.a === 'cont') || f.find((e) => e.classList.contains('sel')) || f[0], true);
    return true;
  }
  _go(dir) {
    if (!this._ensure()) return;
    const cur = this._padFocus, side = dir === 'left' || dir === 'right', sgn = dir === 'left' || dir === 'up' ? -1 : 1;
    if (side && this._adjust(cur, sgn)) return;
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bs = Infinity, wrap = null, ws = Infinity;
    for (const e of this._fields()) {
      if (e === cur) continue;
      const q = e.getBoundingClientRect(), ex = q.left + q.width / 2, ey = q.top + q.height / 2;
      const along = side ? (sgn > 0 ? q.left - r.right : r.left - q.right) : (sgn > 0 ? q.top - r.bottom : r.top - q.bottom);
      // Querabstand: 0, solange sich die Felder überlappen
      const off = side ? Math.max(0, Math.max(q.top, r.top) - Math.min(q.bottom, r.bottom)) : Math.max(0, Math.max(q.left, r.left) - Math.min(q.right, r.right));
      if (side && off > 4) continue;   // seitwärts nur innerhalb derselben Zeile
      if (along > -Math.min(side ? r.width : r.height, side ? q.width : q.height) * 0.5 && (side ? (ex - cx) : (ey - cy)) * sgn > 1) { const sc = Math.max(0, along) + off * (side ? 2.5 : 0.12) + Math.abs(side ? ey - cy : ex - cx) * 0.02; if (sc < bs) { bs = sc; best = e; } }
      if (!side) { const sc = (ey - cy) * sgn + off * 0.5; if (sc < ws) { ws = sc; wrap = e; } }
    }
    const t = side && best && bs > 400 ? null : best || wrap;
    if (t) this._sel(t);
  }
  // Regler, Auswahl und Häkchen mit ◀ ▶ verstellen
  _adjust(e, sgn) {
    if (e.tagName === 'SELECT') { const n = e.options.length; e.selectedIndex = (e.selectedIndex + sgn + n) % n; }
    else if (e.type === 'range') {
      const lo = +e.min, hi = +e.max, st = +e.step || 1, k = Math.max(1, Math.round((hi - lo) / st / 24));
      e.value = Math.max(lo, Math.min(hi, +e.value + sgn * st * k));
    } else if (e.type === 'checkbox') e.checked = sgn > 0;
    else return false;
    e.dispatchEvent(new Event('input', { bubbles: true })); this.game.audio.play('ui', { vol: 0.25 });
    return true;
  }
  _ok() { const e = this._padFocus; if (!e || !e.isConnected) return; if (e.tagName === 'SELECT') this._adjust(e, 1); else if (e.type !== 'range') e.click(); }
  _back() {
    const b = this.root.querySelector('[data-a=back]'); if (b) { b.click(); return true; }
    if (this.game.mode === 'paused') { this.game.resume(); return true; }
    return false;
  }
  _tab(d) { const t = [...this.root.querySelectorAll('[data-tab]')]; if (!t.length) return; const i = t.findIndex((e) => e.classList.contains('sel')); t[(i + d + t.length) % t.length].click(); }
  padNav(inp, dt = 1 / 60) {
    if (!this.screen || inp.capturePad || inp.captureCallback) return;
    if (inp.device !== 'pad') { if (this._padFocus && !this._keyNav) { this._padFocus.classList.remove('padsel'); this._padFocus = null; } return; }
    this._keyNav = false;
    // Der allererste Druck macht nur die Auswahl sichtbar
    const fresh = !this._padFocus;
    if (!this._ensure()) return;
    if (fresh) return;
    if (inp.nav) this._go(inp.nav);
    if (Math.abs(inp.rs.y) > 0.05) for (const e of [this.screen, ...this.screen.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop += inp.rs.y * 900 * dt; break; }
    if (inp.padHit(4)) this._tab(-1);
    if (inp.padHit(5)) this._tab(1);
    // Knöpfe erst verbrauchen, dann auslösen: Der Druck darf im Spiel nicht noch einmal zählen
    if (inp.padPressed('interact') || inp.padHit(0)) { inp.prevPadButtons[0] = true; inp.consume('interact'); this._ok(); return; }
    if (inp.padHit(1)) { inp.prevPadButtons[1] = true; this._back(); }
  }
  _keyMenu(e) {
    const g = this.game; if (!this.screen || g.mode === 'play' || g.mode === 'loading') return;
    if (e.code === 'Escape' && g.mode !== 'paused') { this._back(); return; }
    if (e.code === 'Escape' && this.root.querySelector('[data-a=back]')) { this._back(); return; }
    const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code]; if (!d) return;
    if (!((d === 'left' || d === 'right') && /INPUT|SELECT/.test(document.activeElement?.tagName || ''))) e.preventDefault();
    this._keyNav = true;
    if (!this._padFocus || !this._padFocus.isConnected) this._ensure();
    // In Reglern und Auswahlfeldern verstellt der Browser mit ← → schon selbst
    else if ((d === 'left' || d === 'right') && /INPUT|SELECT/.test(document.activeElement?.tagName || '')) return;
    else this._go(d);
  }
  // Controller an- oder abgesteckt: offene Controller-Seite neu zeichnen
  padChanged() { if (this.screen && this.screen.dataset.padpage) this._redraw(); }
  hideAll() { this.root.innerHTML = ''; this.root.className = 'menu'; this.screen = null; }
  _set(el, cls = '') { this.root.innerHTML = ''; this.root.className = 'menu show ' + cls; this.root.appendChild(el); this.screen = el; }

  showMain() {
    const g = this.game;
    const has = g.save.hasSave();
    const meta = g.save.meta();
    const el = h(`<div class="main-menu">
      <div class="title-wrap"><h1 class="glitch" data-t="NO WAY OUT">NO WAY OUT</h1><p class="tag">Jede Kugel zählt. Du kannst nur überleben.</p></div>
      <nav>
        <button data-a="new">Neues Spiel</button>
        <button data-a="cont" ${has ? '' : 'disabled'}>Fortsetzen</button>
        <button data-a="chapters">Kapitel laden</button>
        <button data-a="settings">Einstellungen</button>
        <button data-a="difficulty">Schwierigkeitsgrad <small>${(DIFFICULTY[g.settings.difficulty] || DIFFICULTY.normal).name}</small></button>
        <button data-a="endings">Enden <small>${meta.endings.length}/3</small></button>
        <button data-a="ach">Erfolge <small>${g.ach ? g.ach.count() : 0}/${ACHIEVEMENTS.length}</small></button>
        <button data-a="credits">Mitwirkende</button>
        <button data-a="quit">Spiel verlassen</button>
      </nav>
      <div class="hint">Kopfhörer empfohlen · ${g.input.touchMode ? 'Touch-Steuerung, Tastatur oder Controller' : 'Maus &amp; Tastatur oder Xbox-Controller'} · Speichert automatisch</div>
    </div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      g.audio.init(); g.audio.play('ui', { vol: 0.6 });
      if (a === 'new') this.showDifficulty();
      if (a === 'cont') g.continueGame();
      if (a === 'chapters') this.showChapters();
      if (a === 'settings') this.showSettings(() => this.showMain());
      if (a === 'difficulty') this.showDifficultySetting(() => this.showMain());
      if (a === 'endings') this.showEndings();
      if (a === 'ach') this.showAchievements();
      if (a === 'credits') this.showCredits();
      if (a === 'quit') this.showQuit();
    });
    this._set(el, 'main');
  }

  showDifficulty() {
    const g = this.game;
    const cur = g.settings.difficulty || 'normal';
    const el = h(`<div class="panel diff"><h2>Schwierigkeitsgrad</h2><p class="sub">Die Geschichte bleibt auf allen Stufen gleich – nur die Herausforderung ändert sich.</p>
      <div class="cards">${Object.values(DIFFICULTY).map((d) => `<button class="card ${d.id === cur ? 'sel' : ''}" data-d="${d.id}"><b>${d.name}</b>${d.id === 'normal' ? '<em>empfohlen</em>' : ''}<span>${d.desc}</span></button>`).join('')}</div>
      <div class="row"><button data-a="back">Zurück</button><button data-a="go" class="primary">Spiel starten</button></div></div>`);
    let sel = cur;
    el.addEventListener('click', (e) => {
      const c = e.target.closest('.card');
      if (c) { sel = c.dataset.d; el.querySelectorAll('.card').forEach((x) => x.classList.toggle('sel', x === c)); g.audio.play('ui', { vol: 0.5 }); return; }
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'back') this.showMain();
      if (a === 'go') { if (g.save.hasSave() && !this._confirmNew) { this._confirmNew = true; e.target.textContent = 'Spielstand überschreiben?'; return; } this._confirmNew = false; g.newGame(sel); }
    });
    this._set(el);
  }

  // Schwierigkeitsgrad ändern (Hauptmenü: für neue Spiele und den Spielstand; Pause: sofort)
  showDifficultySetting(back) {
    const g = this.game;
    const cur = g.mode === 'paused' ? g.difficulty.id : (g.settings.difficulty || 'normal');
    const el = h(`<div class="panel diff"><h2>Schwierigkeitsgrad</h2><p class="sub">${g.mode === 'paused' ? 'Gilt sofort für Gegner, Schaden und Reaktionsfenster. Die Menge der Heilmittel passt sich beim nächsten Laden eines Abschnitts an.' : 'Gilt für neue Spiele und für den gespeicherten Spielstand.'}</p>
      <div class="cards">${Object.values(DIFFICULTY).map((d) => `<button class="card ${d.id === cur ? 'sel' : ''}" data-d="${d.id}"><b>${d.name}</b>${d.id === 'normal' ? '<em>empfohlen</em>' : ''}<span>${d.desc}</span></button>`).join('')}</div>
      <div class="row"><button data-a="back">Zurück</button></div></div>`);
    el.addEventListener('click', (e) => {
      const c = e.target.closest('.card');
      if (c) {
        const id = c.dataset.d;
        g.settings.difficulty = id; g.applySettings();
        g.difficulty = DIFFICULTY[id];
        g.save.setDifficulty(id);
        if (g.lastSnapshot) g.lastSnapshot.difficulty = id;
        el.querySelectorAll('.card').forEach((x) => x.classList.toggle('sel', x === c));
        g.audio.play('ui', { vol: 0.5 });
        return;
      }
      if (e.target.closest('button')?.dataset.a === 'back') back();
    });
    this._set(el, g.mode === 'menu' ? 'main' : 'overlay');
  }

  // Fehler beim Laden eines Abschnitts
  showLoadError(msg) {
    const g = this.game;
    const el = h(`<div class="panel"><h2>Abschnitt konnte nicht geladen werden</h2>
      <p class="sub">Das Gerät hat beim Aufbau des Levels einen Fehler gemeldet. Oft hilft es, unter <b>Einstellungen</b> die Grafikqualität auf <b>Niedrig</b> zu stellen und den Abschnitt erneut zu starten. Dein Spielstand bleibt erhalten.</p>
      <p class="small">${String(msg).replace(/[<>&]/g, '')}</p>
      <div class="row"><button data-a="back" class="primary">Zum Hauptmenü</button></div></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('button')?.dataset.a === 'back') g.toMainMenu(); });
    this._set(el, 'main');
  }

  showChapters() {
    const g = this.game;
    const meta = g.save.meta();
    const el = h(`<div class="panel chapters"><h2>Kapitel laden</h2><div class="list">${CHAPTER_SEQ.map((id) => {
      const ch = CHAPTERS[id]; const ok = meta.unlocked.includes(id) || g.debug;
      const part = /\d([b-z])$/.exec(id);   // ch2b = Kapitel 2, Teil 2 · ch2c = Teil 3
      const num = String(CHAPTER_ORDER.indexOf(part ? id.slice(0, -1) : id) + 1) + (part ? '·' + (part[1].charCodeAt(0) - 96) : '');
      const name = ch.part ? `${ch.name} – ${ch.partName}` : ch.name;
      return `<button class="chap" data-c="${id}" ${ok ? '' : 'disabled'}><i class="pic" style="${ok ? stillCss(id) : ''}"><span>${num}</span></i><b>${ok ? name : '— gesperrt —'}</b><small>${ok ? ch.tagline || '' : 'Erreiche diesen Abschnitt im Spiel'}</small></button>`;
    }).join('')}</div><div class="row"><button data-a="back">Zurück</button></div></div>`);
    el.addEventListener('click', (e) => {
      const c = e.target.closest('.chap'); if (c && !c.disabled) { g.startChapter(c.dataset.c); return; }
      if (e.target.closest('button')?.dataset.a === 'back') this.showMain();
    });
    this._set(el);
  }

  showEndings() {
    const meta = this.game.save.meta();
    const el = h(`<div class="panel"><h2>Enden</h2><div class="list">${Object.values(ENDINGS).map((e) => {
      const seen = meta.endings.includes(e.id);
      return `<div class="end ${seen ? 'seen' : ''}"><b>${seen ? e.title : '???'}</b><small>${seen ? e.summary : e.hint}</small></div>`;
    }).join('')}</div><div class="row"><button data-a="back">Zurück</button></div></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('button')?.dataset.a === 'back') this.showMain(); });
    this._set(el);
  }

  showAchievements() {
    const e = this.game.ach.earned;
    const el = h(`<div class="panel ach"><h2>Erfolge <small>${this.game.ach.count()}/${ACHIEVEMENTS.length}</small></h2><div class="ach-grid">${ACHIEVEMENTS.map((a) => `<div class="a ${e[a.id] ? 'got' : ''}"><i>★</i><div><b>${a.name}</b><small>${a.desc}</small></div></div>`).join('')}</div><div class="row"><button data-a="back">Zurück</button></div></div>`);
    el.addEventListener('click', (ev) => { if (ev.target.closest('button')?.dataset.a === 'back') this.showMain(); });
    this._set(el);
  }

  showCredits() {
    const el = h(`<div class="panel credits"><h2>Mitwirkende</h2>
      <p><b>NO WAY OUT</b> – ein First-Person-Survival-Horror-Spiel.</p>
      <p>Konzept: Sami Kuru<br>Umsetzung, Programmierung, Leveldesign, Story, Grafik &amp; Ton: entwickelt mit Claude (Anthropic)</p>
      <p>Engine: three.js (MIT-Lizenz)<br>Oberflächen und viele Möbelmodelle: Poly Haven (polyhaven.com) und ambientCG (ambientcg.com), beide CC0. Figuren, Fahrzeuge, Schauplätze und Effekte wurden für dieses Spiel gebaut.</p>
      <p>Stimmen, Geräusche und Musik: erzeugt mit ElevenLabs (elevenlabs.io), nichtkommerzielle Nutzung.</p>
      <p class="small">Alle Personen, Firmen und Orte sind frei erfunden.</p>
      <div class="row"><button data-a="back">Zurück</button></div></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('button')?.dataset.a === 'back') (this.game.mode === 'menu' ? this.showMain() : null); });
    this._set(el);
  }

  showQuit() {
    const app = window.NWO_APP;   // nur in der Windows-Fassung (windows/preload.cjs): dort beendet der Knopf das Programm
    const el = h(`<div class="panel"><h2>Spiel verlassen</h2><p>Dein Fortschritt ist gespeichert.${app ? '' : ' Du kannst dieses Fenster bzw. diesen Tab jetzt schließen.'}</p><div class="row"><button data-a="back">Zurück</button><button data-a="close"${app ? ' class="primary"' : ''}>${app ? 'Spiel beenden' : 'Fenster schließen'}</button></div></div>`);
    el.addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (a === 'back') this.showMain(); if (a === 'close') { if (app) app.ende(); else window.close(); } });
    this._set(el);
  }

  // ---------------- Einstellungen ----------------
  showSettings(back) {
    const g = this.game, s = g.settings;
    const tab = this._tabId || 'ctrl';
    this._redraw = () => this.showSettings(back);
    const slider = (k, label, min, max, step, fmt = (v) => v) => `<label class="set"><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><em>${fmt(s[k])}</em></label>`;
    const check = (k, label) => `<label class="set chk"><span>${label}</span><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
    const select = (k, label, opts) => `<label class="set"><span>${label}</span><select data-k="${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const pct = (v) => Math.round(v * 100) + ' %';
    let body = '';
    if (tab === 'ctrl') {
      body = slider('sensitivity', 'Mausempfindlichkeit', 0.2, 3, 0.05, (v) => Number(v).toFixed(2)) + slider('aimSens', 'Tempo beim Zielen', 0.3, 1.2, 0.05, pct) + check('rawMouse', 'Rohe Mausdaten (ohne Zeigerbeschleunigung)') + check('invertY', 'Y-Achse invertieren') + check('crouchToggle', 'Ducken umschalten (statt halten)') +
        `<h4>Tastenbelegung <button class="mini" data-a="resetkeys">Standard</button></h4><div class="binds">${Object.keys(ACTION_NAMES).map((a) => `<div class="bind"><span>${ACTION_NAMES[a]}</span><button data-bind="${a}">${(s.bindings[a] || []).map((c) => Input.keyLabel(c)).join(' / ')}</button></div>`).join('')}</div>`;
    } else if (tab === 'pad') {
      const I = g.input, p = I.pad;
      const state = I.padBlocked ? '<b class="bad">Gesperrt:</b> Dieses eingebettete Fenster lässt keinen Controller zu. Öffne das Spiel in einem eigenen Tab oder als Datei.'
        : p ? `<b class="ok">Verbunden:</b> ${Input.padName(p.id)}` : 'Kein Controller erkannt. Verbinden (USB oder Bluetooth) und <b>einmal einen Knopf drücken</b>.';
      body = `<p class="small padstate">${state}</p>` + slider('padSens', 'Umsehen', 0.3, 2.5, 0.05, (v) => Number(v).toFixed(2)) + slider('aimSens', 'Tempo beim Zielen', 0.3, 1.2, 0.05, pct) + check('padAssist', 'Zielhilfe') + check('vibration', 'Vibration') + check('invertY', 'Y-Achse invertieren') + check('padSwap', 'Sticks tauschen') +
        `<h4>Knopfbelegung <button class="mini" data-a="resetpad">Standard</button></h4><p class="small">${padGlyph('ls')} Laufen (leicht drücken = schleichen) &nbsp; ${padGlyph('rs')} Umsehen &nbsp; ${padGlyph(12)} Lampe &nbsp; ${padGlyph(13)} Heilen</p>
        <div class="binds">${Object.keys(PAD_ACTIONS).map((a) => `<div class="bind"><span>${PAD_ACTIONS[a]}</span><button data-pad="${a}">${padGlyph(s.pad[a])}</button></div>`).join('')}</div>`;
    } else if (tab === 'gfx') {
      body = select('quality', 'Grafikqualität', [['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch'], ['ultra', 'Ultra (schnelle Grafikkarte)']]) + slider('renderScale', 'Auflösung (Renderskalierung)', 0.5, 1, 0.05, pct) + check('autoRes', 'Auflösung automatisch anpassen (flüssiger)') + slider('fov', 'Sichtfeld', 60, 95, 1, (v) => v + '°') +
        slider('brightness', 'Helligkeit', 0.7, 1.6, 0.02, pct) + check('bloom', 'Leuchteffekte (Bloom)') + check('grain', 'Filmkörnung') + `<label class="set"><span>Vollbild</span><button class="mini" data-a="fs">${(window.NWO_APP ? window.NWO_APP.istVollbild() : document.fullscreenElement) ? 'Beenden' : 'Aktivieren'}</button></label>`;
    } else if (tab === 'audio') {
      body = slider('masterVol', 'Gesamtlautstärke', 0, 1, 0.01, pct) + slider('musicVol', 'Musik', 0, 1, 0.01, pct) + slider('sfxVol', 'Soundeffekte', 0, 1, 0.01, pct) + slider('voiceVol', 'Stimmen', 0, 1, 0.01, pct);
    } else {
      body = '<p class="small">Gegen Schwindel: Kopfbewegung und Erschütterungen senken, dazu den festen Punkt in der Bildmitte einschalten.</p>' + slider('headBob', 'Kopfbewegung beim Gehen', 0, 1.5, 0.05, pct) + slider('shake', 'Erschütterungen (Treffer, Schüsse)', 0, 1.5, 0.05, pct) + check('centerDot', 'Fester Punkt in der Bildmitte') + check('calmLights', 'Flackerlicht abmildern') +
        check('subtitles', 'Untertitel') + select('subtitleSize', 'Untertitelgröße', [['s', 'Klein'], ['m', 'Mittel'], ['l', 'Groß']]);
    }
    const el = h(`<div class="panel settings"><h2>Einstellungen</h2>
      <div class="tabs">${[['ctrl', g.input.touchMode ? 'Steuerung' : 'Maus &amp; Tasten'], ['pad', 'Controller'], ['gfx', 'Grafik'], ['audio', 'Audio'], ['acc', 'Komfort']].map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'sel' : ''}">${n}</button>`).join('')}</div>
      <div class="body">${body}</div><div class="row"><button data-a="back">Zurück</button></div></div>`);
    if (tab === 'pad') el.dataset.padpage = '1';
    el.addEventListener('input', (e) => {
      const k = e.target.dataset.k; if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? parseFloat(e.target.value) : e.target.value;
      s[k] = v;
      const em = e.target.parentElement.querySelector('em');
      if (em) em.textContent = k === 'sensitivity' || k === 'padSens' ? Number(v).toFixed(2) : k === 'fov' ? v + '°' : Math.round(v * 100) + ' %';
      if (k === 'quality') g.setQuality(v);
      g.applySettings();
    });
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { this._tabId = t.dataset.tab; this.showSettings(back); return; }
      const b = e.target.closest('[data-bind]');
      if (b) {
        b.textContent = '… Taste drücken'; b.classList.add('wait');
        g.input.captureNextKey((code) => {
          if (code !== 'Escape') { s.bindings[b.dataset.bind] = [code]; g.applySettings(); }
          this.showSettings(back);
        });
        return;
      }
      const pb = e.target.closest('[data-pad]');
      if (pb) {
        if (!g.input.pad) { pb.textContent = 'kein Controller'; return; }
        pb.textContent = '… Knopf drücken'; pb.classList.add('wait');
        g.input.captureNextPad((i) => {
          // Doppelbelegung vermeiden: Die bisherige Aktion dieses Knopfs bekommt den alten Knopf
          if (i !== null && i < 12) { const act = pb.dataset.pad, old = s.pad[act], other = Object.keys(s.pad).find((k) => s.pad[k] === i); if (other) s.pad[other] = old; s.pad[act] = i; g.applySettings(); }
          this.showSettings(back);
        });
        return;
      }
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'back') back();
      if (a === 'resetpad') { s.pad = { ...DEFAULT_PAD }; g.applySettings(); this.showSettings(back); }
      if (a === 'resetkeys') { s.bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS)); g.applySettings(); this.showSettings(back); }
      if (a === 'fs') { if (window.NWO_APP) window.NWO_APP.vollbild(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); setTimeout(() => this.showSettings(back), 300); }
    });
    this._set(el, this.game.mode === 'menu' ? 'main' : 'overlay');
  }

  // ---------------- Pause ----------------
  showPause() {
    const g = this.game;
    const obj = g.phone.data.objective;
    const el = h(`<div class="panel pause"><h2>Pause</h2>${obj ? `<p class="obj"><small>ZIEL</small>${obj}</p>` : ''}
      <nav><button data-a="resume" class="primary">Fortsetzen</button><button data-a="settings">Einstellungen</button><button data-a="difficulty">Schwierigkeitsgrad</button><button data-a="cp">Letzten Checkpoint laden</button><button data-a="help">Steuerung</button><button data-a="menu">Hauptmenü</button></nav>
      <p class="small">${CHAPTERS[g.chapter?.id]?.name || ''} · ${g.difficulty.name}</p></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'resume') g.resume();
      if (a === 'settings') this.showSettings(() => this.showPause());
      if (a === 'difficulty') this.showDifficultySetting(() => this.showPause());
      if (a === 'cp') { this.hideAll(); g.mode = 'play'; g.audio.resume(); g.reloadCheckpoint(); }
      if (a === 'help') this.showHelp();
      if (a === 'menu') g.toMainMenu();
    });
    const keyH = (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (this.screen === el) { window.removeEventListener('keydown', keyH); g.resume(); } } };
    setTimeout(() => window.addEventListener('keydown', keyH), 250);
    this._set(el, 'overlay');
  }
  showHelp() {
    const g = this.game, L = (a) => g.input.key(a), G = padGlyph, m = g.settings.pad;
    this._redraw = () => this.showHelp();
    const tail = `<p class="small">Zombies hören Schritte, Türen und Würfe, sehen Bewegung und Licht. Im Dunkeln und geduckt bist du schwer zu sehen. Verstecke helfen – aber nicht immer. Fundstücke leuchten auf: Munition gelb, Heilmittel grün.</p><div class="row"><button data-a="back">Zurück</button></div></div>`;
    const el = h(g.input.device === 'pad' ? `<div class="panel help"><h2>Steuerung – Controller</h2><div class="grid">
      <span>Laufen (leicht drücken = langsam und leise)</span><b>${G('ls')}</b>
      <span>Umsehen</span><b>${G('rs')}</b>
      <span>Rennen an/aus (begrenzte Ausdauer)</span><b>${G(m.sprint)} drücken</b>
      <span>Schnelle Wende (180°)</span><b>${G(m.turn)} drücken</b>
      <span>Benutzen · Tür · Verstecken · Klettern</span><b>${G(m.interact)}</b>
      <span>Ducken · im Versteck: Atem anhalten</span><b>${G(m.crouch)}</b>
      <span>Zielen · Schießen · Nachladen</span><b>${G(m.aim)} · ${G(m.fire)} · ${G(m.reload)}</b>
      <span>Flasche werfen (Ablenkung)</span><b>${G(m.fire)}</b>
      <span>Taschenlampe · Heilen</span><b>${G(m.flashlight)} ${G(12)} · ${G(m.heal)} ${G(13)}</b>
      <span>Smartphone · Karte</span><b>${G(m.phone)} · ${G(m.map)}</b>
      <span>Losreißen, wenn gepackt</span><b>${G('ls')} schnell links/rechts · mit Skalpell: ${G(m.fire)}</b>
      <span>Lautlos ausschalten (Skalpell, von hinten)</span><b>${G(m.interact)}</b>
      <span>Pause</span><b>${G(m.pause)}</b>
    </div>` + tail : g.input.touchMode ? `<div class="panel help"><h2>Steuerung</h2><div class="grid">
      <span>Bewegen · Rennen</span><b>linke Hälfte: Stick · ganz nach außen schieben</b>
      <span>Umsehen</span><b>rechte Hälfte: wischen</b>
      <span>Schnelle Wende (180°)</span><b>Doppeltipp auf die rechte Hälfte</b>
      <span>Interagieren · Tür · Verstecken</span><b>Benutzen (großer Knopf)</b>
      <span>Klettern</span><b>großer Knopf wird vor Hindernissen zu „Klettern“</b>
      <span>Ducken · im Versteck: Atem anhalten</span><b>Ducken · wird im Versteck zu „Atem“ (halten)</b>
      <span>Taschenlampe · Smartphone</span><b>Lampe · Handy</b>
      <span>Zielen</span><b>links „Zielen“: tippen = an/aus, halten = solange gehalten</b>
      <span>Schießen</span><b>beim Zielen wird der große Knopf zu „Schießen“</b>
      <span>Nachladen</span><b>„Laden“ erscheint links, wenn das Magazin nicht voll ist</b>
      <span>Werfen (Ablenkung)</span><b>mit Flasche in der Hand wird „Zielen“ zu „Werfen“</b>
      <span>Heilen</span><b>„✚ Heilen“ erscheint oben neben der Lebensanzeige</b>
      <span>Karte, Nachrichten, Notizen</span><b>Handy öffnen und antippen</b>
      <span>Losreißen, wenn gepackt</span><b>◀ und ▶ abwechselnd · mit Klinge: „Skalpell“</b>
      <span>Lautlos ausschalten</span><b>mit Skalpell von hinten: „Erledigen“</b>
    </div>` + tail : `<div class="panel help"><h2>Steuerung</h2><div class="grid">
      <span>Bewegen</span><b>${L('forward')} ${L('left')} ${L('back')} ${L('right')}</b>
      <span>Rennen (begrenzte Ausdauer)</span><b>${L('sprint')}</b>
      <span>Schleichen / Ducken</span><b>${L('crouch')}</b>
      <span>Interagieren / Tür / Verstecken</span><b>${L('interact')}</b>
      <span>Klettern · im Versteck: Atem anhalten</span><b>${L('vault')}</b>
      <span>Smartphone</span><b>${L('phone')}</b>
      <span>Taschenlampe</span><b>${L('flashlight')}</b>
      <span>Heilen</span><b>${L('heal')}</b>
      <span>Gegenstand werfen (Ablenkung)</span><b>${L('throw')} · ${L('fire')}</b>
      <span>Glock: zielen · schießen · nachladen</span><b>${L('aim')} · ${L('fire')} · ${L('reload')}</b>
      <span>Schnelle Wende (180°)</span><b>${L('turn')}</b>
      <span>Karte</span><b>${L('map')}</b>
      <span>Losreißen, wenn gepackt</span><b>${L('left')} / ${L('right')} abwechselnd · mit Skalpell: ${L('fire')}</b>
      <span>Lautlos ausschalten (Skalpell, von hinten)</span><b>${L('interact')}</b>
    </div>` + tail);
    el.addEventListener('click', (e) => { if (e.target.closest('button')?.dataset.a === 'back') this.showPause(); });
    this._set(el, 'overlay');
  }

  // ---------------- Tod ----------------
  showDeath(kind) {
    const g = this.game;
    const line = DEATH_LINES[Math.floor(Math.random() * DEATH_LINES.length)];
    const cause = kind === 'group' ? 'Von mehreren Infizierten überwältigt.' : kind === 'bite' ? 'Gebissen.' : kind === 'fall' ? 'Zu tief gestürzt.' : kind === 'koloss' ? 'Vom Koloss zermalmt.' : kind === 'heli' ? 'Vom Dach gestürzt.' : 'Tödlich verletzt.';
    const el = h(`<div class="death"><h1>DU BIST TOT</h1><p>${cause}</p><p class="quote">„${line}“</p><nav><button data-a="retry" class="primary">Weiter vom Checkpoint</button><button data-a="menu">Hauptmenü</button></nav></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'retry') { this.hideAll(); g.renderer.fx.uFadeColor.value.setRGB(0, 0, 0); g.mode = 'play'; g.reloadCheckpoint(); }
      if (a === 'menu') { g.renderer.fx.uFadeColor.value.setRGB(0, 0, 0); g.toMainMenu(); }
    });
    const keyH = (e) => { if (['KeyE', 'Enter', 'Space'].includes(e.code) && this.screen === el) { window.removeEventListener('keydown', keyH); el.querySelector('[data-a=retry]').click(); } };
    window.addEventListener('keydown', keyH);
    this._set(el, 'overlay dead');
  }

  // ---------------- Ende ----------------
  ending(id) {
    const g = this.game;
    const e = ENDINGS[id];
    return new Promise((resolve) => {
      const pages = e.pages(g.state.flags, g);
      let i = 0;
      const el = h(`<div class="ending"><div class="ending-inner"><small class="etitle">ENDE · ${e.title.toUpperCase()}</small><div class="page"></div><div class="next">${g.input.either('[Klick / E] weiter', padGlyph(0) + ' weiter')}</div></div></div>`);
      const page = el.querySelector('.page');
      const show = () => {
        if (i >= pages.length) { finish(); return; }
        page.classList.remove('in'); void page.offsetWidth;
        page.innerHTML = pages[i]; page.classList.add('in');
        g.audio.play('ui', { vol: 0.3, rate: 0.6 });
      };
      const next = () => { i++; show(); };
      this._endingNext = () => { if (i < pages.length) next(); };
      const keyH = (ev) => { if (['KeyE', 'Enter', 'Space'].includes(ev.code)) next(); };
      const finish = () => {
        this._endingNext = null;
        window.removeEventListener('keydown', keyH);
        const meta = g.save.meta();
        g.save.saveStats(g.stats);
        const st = g.stats, rk = rankOf(st, { fragments: g.state.fragments.size });
        g.ach.finish(id, rk);
        const docs = (g.phone.data.docs || []).length;
        const statsHtml = `<div class="results"><div class="rank rank-${rk.letter}"><b>${rk.letter}</b><span>${rk.text}</span></div>
          <table><tr><td>Spielzeit</td><td>${fmtTime(st.time)}</td></tr><tr><td>Tode</td><td>${st.deaths}</td></tr>
          <tr><td>Erledigte Zombies · lautlos</td><td>${st.kills} · ${st.stealth || 0}</td></tr><tr><td>Schüsse · Treffer</td><td>${st.shots} · ${st.hits} (${Math.round(rk.acc * 100)} %)</td></tr>
          <tr><td>Kopftreffer</td><td>${st.heads}</td></tr><tr><td>Heilmittel benutzt</td><td>${st.heals}</td></tr>
          <tr><td>Dokumente · Aufnahmen</td><td>${docs} · ${g.state.fragments.size}/5</td></tr></table>
          ${st.from && st.from !== 'ch1' ? '<p class="small">Über die Kapitelwahl gestartet – die Wertung zählt erst ab dort.</p>' : ''}</div>`;
        const c = h(`<div class="panel credits endc"><h2>${e.title}</h2><p>${e.summary}</p>${statsHtml}<p class="small">Erreichte Enden: ${meta.endings.length}/3</p>${meta.endings.length < 3 ? `<p class="small hint">${Object.values(ENDINGS).filter((x) => !meta.endings.includes(x.id)).map((x) => '• ' + x.hint).join('<br>')}</p>` : '<p class="small">Du hast alle Enden gesehen. Danke fürs Spielen.</p>'}<div class="row"><button data-a="menu" class="primary">Hauptmenü</button></div></div>`);
        c.addEventListener('click', (ev) => { if (ev.target.closest('button')?.dataset.a === 'menu') { g.toMainMenu(); resolve(); } });
        this._set(c, 'main');
      };
      el.addEventListener('click', next);
      window.addEventListener('keydown', keyH);
      this._set(el, 'main');
      show();
    });
  }
}
