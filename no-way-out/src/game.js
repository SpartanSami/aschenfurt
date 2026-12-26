// Zentrale Spielklasse: verbindet alle Systeme, steuert Spielzustände, Kapitel, Checkpoints,
// Tod/Neustart, Angriffe, Verstecke, Gegenstände und die Hauptschleife.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadSettings, saveSettings, DIFFICULTY, QUALITY, IS_TOUCH } from './core/config.js';
import { Input } from './core/input.js';
import { SaveManager } from './core/save.js';
import { bus } from './core/events.js';
import { Renderer } from './render/renderer.js';
import { setTextureQuality } from './render/textures.js';
import { loadPhotos, setPhotoQuality, setEnvironment } from './render/photo.js';
import { preparePhotoScales, setSurfaceQuality } from './render/materials.js';
import { loadModels, modelsReady, setModelQuality } from './render/models.js';
import { TouchControls } from './ui/touch.js';
import { PhoneUI } from './ui/phoneui.js';
import { FX } from './render/fx.js';
import { FlashBeam } from './render/beam.js';
import { TitleScene } from './render/title.js';
import { chapterAudio } from './systems/samples.js';
import { AudioEngine } from './systems/audio.js';
import { Phone } from './systems/phone.js';
import { AutoMap } from './systems/automap.js';
import { Story } from './systems/story.js';
import { Inventory } from './systems/inventory.js';
import { Player } from './player/player.js';
import { Weapon } from './player/weapon.js';
import { Hands } from './player/hands.js';
import { NoiseSystem } from './ai/noise.js';
import { ZS } from './ai/zombie.js';
import { makeZombie } from './ai/boss.js';
import { NPC } from './ai/npc.js';
import { Humanoid } from './ai/humanoid.js';
import { Level } from './world/level.js';
import { moveAgent } from './world/physics.js';
import { LevelDef } from './world/leveldef.js';
import { HUD } from './ui/hud.js';
import { DocViewer } from './ui/docs.js';
import { Keypad } from './ui/keypad.js';
import { Achievements } from './systems/achievements.js';
import { Menu } from './ui/menu.js';
import { CHAPTERS, CHAPTER_ORDER, CHAPTER_SEQ } from './data/chapters/index.js';
import { RNG } from './core/rng.js';
import { freshStats } from './systems/stats.js';

function freshState() {
  return { flags: {}, done: new Set(), picked: new Set(), doors: {}, power: {}, removed: new Set(), hasPhone: false, fragments: new Set() };
}

// Lichtbild der Handy-LED: heller Kern, weicher Ring, leichte Unregelmäßigkeiten der Linse
function flashCookie() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); if (!x) return null;
  const d = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u);
    let k = 0.42 + 0.58 * Math.exp(-r * r * 7) + 0.13 * Math.exp(-(((r - 0.62) / 0.07) ** 2)) - 0.1 * Math.exp(-(((r - 0.5) / 0.05) ** 2));
    k *= 1 + 0.05 * Math.sin(a * 3 + 0.8) * r + 0.035 * Math.sin(a * 7 + r * 9) * r;
    const w = Math.max(0, Math.min(1, k)), o = (j * n + i) * 4, e = r > 0.55 ? Math.min(1, (r - 0.55) * 1.4) : 0;
    d.data[o] = 255 * w; d.data[o + 1] = 255 * w * (1 - 0.03 * e); d.data[o + 2] = 255 * w * (1 - 0.1 * e); d.data[o + 3] = 255;
  }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
}

export class Game {
  constructor(root) {
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.settings = loadSettings();
    this.difficulty = DIFFICULTY[this.settings.difficulty] || DIFFICULTY.normal;
    this.input = new Input(this.canvas, this.settings);
    this.renderer = new Renderer(this.canvas, this.settings);
    const q = QUALITY[this.settings.quality] || QUALITY.medium;
    // Tablets: kleinere Texturen (Speichergrenze für Zeichenflächen in Safari)
    setTextureQuality(IS_TOUCH ? Math.min(q.texSize, 256) : q.texSize, Math.min(q.aniso || 8, this.renderer.r.capabilities.getMaxAnisotropy()));
    setPhotoQuality(IS_TOUCH && !/high|ultra/.test(this.settings.quality) ? 512 : q.photo, IS_TOUCH || !q.surf ? 256 : 512, Math.min(IS_TOUCH ? 4 : q.aniso || 8, this.renderer.r.capabilities.getMaxAnisotropy()));
    setSurfaceQuality(q.surf);
    this._modelQuality(q); loadPhotos(); loadModels();   // läuft im Menü schon im Hintergrund
    // Grafikkontext verloren (z. B. iPad im Hintergrund unter Speicherdruck): nach der Wiederherstellung neu laden,
    // der Spielstand liegt am letzten Checkpoint.
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { try { location.reload(); } catch (err) { /* */ } });
    this.audio = new AudioEngine(this.settings);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.05, 90);
    this.scene.add(this.camera);
    this.hemi = new THREE.HemisphereLight(0x8090a0, 0x202020, 0.0);
    this.scene.add(this.hemi);
    // Taschenlampe (Smartphone-LED) – wirft Schatten
    this.flash = new THREE.SpotLight(0xfff2e0, 0, 24, 0.5, 0.55, 1.4);
    this.flash.castShadow = true;
    this.flash.shadow.mapSize.set(q.shadow, q.shadow);
    this.flash.shadow.camera.near = 0.15; this.flash.shadow.camera.far = 24;
    this.flash.shadow.bias = -0.0006; this.flash.shadow.normalBias = 0.03;
    this.scene.add(this.flash); this.scene.add(this.flash.target);
    this.flash.map = flashCookie();
    // Streulicht: Der angestrahlte Fleck erhellt seine Umgebung (ein einfaches Punktlicht kurz vor dem Auftreffpunkt)
    this.bounce = new THREE.PointLight(0xffecd2, 0, 7.5, 1.5); this.bounceT = 3; this.bounce.visible = !!q.surf; this.scene.add(this.bounce);
    this.flashDir = new THREE.Vector3(0, 0, -1);
    this.secCam = new THREE.PerspectiveCamera(70, 1, 0.1, 60);
    this.state = freshState();
    this.save = new SaveManager();
    this.stats = freshStats();
    this.inventory = new Inventory();
    this.noise = new NoiseSystem(this);
    this.player = new Player(this, this.camera);
    this.weapon = new Weapon(this);
    this.phone = new Phone(this);
    this.automap = new AutoMap(this);
    this.hands = new Hands(this, this.phone.canvas);
    this.story = new Story(this);
    this.fx = new FX(this);
    this.fx.attach(this.scene);
    // Sichtbarer Lichtkegel mit Schwebstaub
    this.beam = new FlashBeam(this, IS_TOUCH ? 1500 : 3200);
    this.beam.attach(this.scene);
    this.ui = root.querySelector('#ui');
    this.hud = new HUD(this, this.ui);
    this.docs = new DocViewer(this, this.ui);
    this.keypad = new Keypad(this, this.ui);
    this.ach = new Achievements(this);
    this.menu = new Menu(this, this.ui);
    // Touch-Steuerung auf Tablets (oder zum Testen mit ?touch in der Adresse)
    let forceTouch = false; try { forceTouch = /[?&]touch\b/.test(location.search); } catch (e) { /* */ }
    if (IS_TOUCH || forceTouch) {
      this.input.touchMode = true; this.touchUI = new TouchControls(this); document.body.classList.add('is-touch');
      // große, antippbare Handy-Ansicht (liegt über dem HUD, unter Dokumenten und Menüs)
      this.phoneUI = new PhoneUI(this, this.ui, this.docs.el);
    }
    this.zombies = []; this.npcs = [];
    this.level = null; this.chapter = null;
    this.mode = 'menu'; this.modal = null;
    this.time = 0; this.fps = 60; this.threatLevel = 0;
    this.pathBudget = 4;
    this.qte = null;
    this.rng = new RNG(99);
    this.debug = /[?&]debug/.test(location.search);
    this.renderer.r.debug.checkShaderErrors = this.debug;   // die Prüfung kostet beim Laden sonst mehrere Sekunden
    this.godMode = false;
    this.renderer.onResize = (w, h) => { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.hands.resize(w, h); this.secCam.aspect = w / h; this.secCam.updateProjectionMatrix(); };
    this.renderer.resize();
    // Kann der Mauszeiger nicht eingefangen werden (z. B. eingebettetes Fenster), hilft Umsehen per Ziehen
    this.input.onLockFail = () => {
      if (this.mode !== 'play' || this._lockHintShown || this.input.touchMode) return;
      this._lockHintShown = true;
      this.hud.toast('Mauszeiger kann hier nicht eingefangen werden: <b>mit gedrückter Maustaste ziehen</b>, um dich umzusehen.', 7);
    };
    this.input.onLockChange = (locked) => {
      if (locked && this.mode !== 'play') { this._allowUnlock = true; this.input.exitLock(); return; }   // kam zu spät: im Menü muss der Zeiger frei sein
      if (!locked && this.mode === 'play' && !this.modal && !this._allowUnlock && !this.noAutoPause) this.pause();
      this._allowUnlock = false;
    };
    this.audio.occlusionFn = (pos) => this.level ? !this.level.grid.losLight(this.camera.position.x, this.camera.position.z, pos.x, pos.z) : false;
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !this.noAutoPause) this.pause(); });
    // Gerätewechsel (Maus/Tastatur ↔ Controller): Hinweise umschalten, Mauszeiger ausblenden
    const devClass = (d) => { const c = document.body.classList; c.toggle('dev-pad', d === 'pad'); c.toggle('dev-kbm', d !== 'pad'); };
    devClass('kbm');
    this.input.onDevice = (d) => { devClass(d); this.phone.dirty = true; };
    this.input.onPad = (on, name, was) => {
      if (on) this.hud.toast(name + ' verbunden');
      else if (was && this.mode === 'play' && !this.noAutoPause) { this.pause(); this.hud.toast('Controller getrennt'); }
      this.menu.padChanged();
    };
    // Auch ein Knopfdruck am Controller schaltet den Ton frei (sofern der Browser das erlaubt)
    this.input.onPadButton = () => { if (!this.audio.ready) this.audio.init(); this.audio.unlock(); };
    window.NWO = this;
    // Lebendiges Titelbild nur am PC; Testläufe (debug) und Touch-Geräte starten mit dem schlichten Hintergrund
    if (!IS_TOUCH && !forceTouch && !this.debug) { this.title = new TitleScene(this); setTimeout(() => this.title.prepare(), 60); }
    this.last = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
    this.menu.showMain();
    const first = () => { this.audio.init(); window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); };
    window.addEventListener('pointerdown', first); window.addEventListener('keydown', first);
    if (window.NWO_APP) first();   // Windows-Fassung: der Ton darf sofort starten, ein Browser erlaubt ihn erst nach dem ersten Klick
  }

  // ---------------- Einstellungen ----------------
  applySettings() {
    saveSettings(this.settings);
    this.camera.fov = this.settings.fov; this.camera.updateProjectionMatrix();
    this.applyComfort();
    this.audio.applyVolumes();
    this.renderer.resize();
  }
  applyComfort() {
    document.body.classList.toggle('center-dot', !!this.settings.centerDot);
    if (this.level) this.level.lights.calm = !!this.settings.calmLights;
  }
  _modelQuality(q) { const low = !q.surf || (IS_TOUCH && !/high|ultra/.test(this.settings.quality)); setModelQuality(low ? 1 : 0, low || IS_TOUCH ? 256 : 512); }
  setQuality(name) {
    this.settings.quality = name;
    const q = QUALITY[name];
    this.renderer.setQuality(name); setSurfaceQuality(q.surf); this._modelQuality(q); this.bounce.visible = !!q.surf;
    this.flash.shadow.mapSize.set(q.shadow, q.shadow);
    if (this.flash.shadow.map) { this.flash.shadow.map.dispose(); this.flash.shadow.map = null; }
    saveSettings(this.settings);
  }

  // ---------------- Spielablauf ----------------
  async newGame(diffId) {
    this.audio.init();
    this.settings.difficulty = diffId; saveSettings(this.settings);
    this.difficulty = DIFFICULTY[diffId];
    this.state = freshState();
    this.inventory.reset(); this.phone.reset(); this.weapon.reset();
    this.player.hp = 100;
    this.save.newRun();
    this.stats = freshStats('ch1'); this.save.saveStats(this.stats);
    await this.loadChapter('ch1', 'start', null);
  }
  async continueGame() {
    this.audio.init();
    const s = this.save.get();
    if (!s || !s.snapshot) return;
    this.stats = { ...freshStats(s.snapshot.chapter), ...(s.stats || {}) };
    await this.restore(s.snapshot);
  }
  async startChapter(id) {
    this.audio.init();
    const snap = this.save.chapterStart(id);
    // Kapitelwahl: laufende Statistik weiterführen, sonst neu (vermerkt, ab welchem Kapitel gespielt wurde)
    const old = this.save.stats();
    this.stats = old ? { ...freshStats(), ...old } : freshStats(id);
    if (id !== 'ch1' && (!old || old.from !== 'ch1')) this.stats.from = id;
    if (snap) await this.restore(snap);
    else { this.state = freshState(); this.inventory.reset(); this.phone.reset(); this.weapon.reset(); if (id !== 'ch1') this.weapon.give(17, 17); await this.loadChapter(id, 'start', null); }
  }
  async restore(snap) {
    this.difficulty = DIFFICULTY[snap.difficulty] || this.difficulty;
    const st = freshState();
    st.flags = { ...snap.flags }; st.done = new Set(snap.done); st.picked = new Set(snap.picked);
    st.doors = { ...snap.doors }; st.power = { ...snap.power }; st.removed = new Set(snap.removed);
    st.hasPhone = snap.hasPhone; st.fragments = new Set(snap.fragments || []);
    this.state = st;
    this.inventory.load(snap.inventory);
    this.weapon.load(snap.weapon);
    this.phone.load(snap.phone);
    this.phone.clock = snap.clock || this.phone.clock;
    this.player.hp = snap.hp;
    this.player.painkiller = 0;
    await this.loadChapter(snap.chapter, snap.checkpoint, snap);
  }

  // Laden mit Fehlerbehandlung: Schlägt der Aufbau fehl, erscheint eine Meldung statt eines endlosen Ladebildschirms
  async loadChapter(id, cp = 'start', snap = null) {
    try { return await this._loadChapter(id, cp, snap); }
    catch (e) {
      console.error('Kapitel konnte nicht geladen werden', e);
      this.menu.loading(false);
      this.mode = 'menu';
      this.hud.setVisible(false);
      this.menu.showLoadError(e && e.message ? e.message : String(e));
    }
  }
  async _loadChapter(id, cp = 'start', snap = null) {
    this.mode = 'loading';
    this.menu.hideAll();
    this.menu.loading(true, CHAPTERS[id]);
    this.input.requestLock();
    await new Promise((r) => setTimeout(r, 30));
    this.menu.loadStep('Oberflächen und Modelle', 0.12);
    // Foto-Oberflächen abwarten; dauert es zu lange, geht es mit den gerechneten Texturen weiter
    await Promise.race([Promise.all([loadPhotos(), loadModels()]), new Promise((r) => setTimeout(r, 30000))]);
    preparePhotoScales();
    this.menu.loadStep('Gebäude', 0.3); await new Promise((r) => setTimeout(r, 20));
    this._teardown();
    const chapter = CHAPTERS[id];
    this.chapter = chapter;
    if (!snap && cp === 'start') { // frischer Kapitelstart: Welt-Zustand zurücksetzen
      this.state.doors = {}; this.state.power = {}; this.state.removed = new Set(); this.state.picked = new Set([...this.state.picked].filter((x) => !x.startsWith(id + ':')));
    }
    const def = new LevelDef(chapter.w, chapter.h, chapter.opts || {});
    chapter.build(def, this);
    const level = new Level(this, chapter, def);
    this.level = level;
    level.build(this.scene, this.renderer.quality);
    this.menu.loadStep('Möbel und Geräte', 0.38);
    await Promise.race([modelsReady(), new Promise((r) => setTimeout(r, 20000))]);   // Bilder der benutzten Modelle
    this.automap.reset(level, snap && snap.map);
    // Welt-Zustand anwenden
    for (const d of level.doors) {
      const s = this.state.doors[d.id];
      if (!s) continue;
      if (s.locked !== undefined) d.setLocked(s.locked);
      if (s.broken) { d.broken = true; }
      if (s.open !== undefined) { d.amount = d.target = s.open ? 1 : 0; d._place(); d._applyFlags(); }
    }
    for (const [g, on] of Object.entries(this.state.power)) level.lights.setPower(g, on);
    for (const gl of level.glass) if (this.state.flags['glass:' + gl.id]) { gl.broken = true; gl.pane.visible = false; level.grid.clear(gl.x, gl.y, 32); }
    level.updateGridTex(); level.updateAmbient();
    // Umgebung
    const env = chapter.env || {};
    setEnvironment(env.refl || { ch1: 'klinik', ch1b: 'klinik', ch2: 'klinik', ch2c: 'klinik', ch3: 'garage', ch4b: 'garage', ch3b: 'keller', ch5: 'nacht' }[id] || 'keller');
    this._fogTween = null;
    this.scene.fog = new THREE.FogExp2(env.fog ?? 0x050607, env.fogDensity ?? 0.055);
    this.scene.background = new THREE.Color(env.bg ?? 0x020203);
    this.hemi.color.setHex(env.hemiSky ?? 0x6070a0); this.hemi.groundColor.setHex(env.hemiGround ?? 0x101010);
    this.hemi.intensity = env.hemi ?? 0.05;
    this.renderer.r.toneMappingExposure = env.exposure ?? 1.0;
    this.renderer.fx.uTint.value.set(env.tint ?? 0xffffff);
    this.chapterNoiseMul = env.noiseMul ?? 1;
    this.storyDate = env.date || 'Donnerstag, 13. November';
    this.hands.setSleeve(env.sleeve ?? 0x8fb0c4);
    // Gegner
    for (const zd of def.zombies) {
      if (this.state.removed.has(zd.id)) continue;
      if (zd.spawnIf && !zd.spawnIf(this.state.flags)) continue;
      this.zombies.push(makeZombie(this, zd));
    }
    // Begleiter aus dem Speicherstand
    if (snap && snap.npcs) for (const n of snap.npcs) this.addNpc(n.id, n.x, n.z, { mode: n.mode });
    this.applyComfort();
    this.ach.startChapter(!snap && cp === 'start');
    // Story
    this.story.load(chapter);
    const cpd = def.checkpoints[cp] || def.checkpoints.start;
    this.player.spawn(cpd.x, cpd.z, cpd.yaw);
    this.player.flashlight = snap ? !!snap.flashlight : this.player.flashlight;
    this.hands.setFlashlight(this.player.flashlight);
    this.player.carry = null; this.hands.setCarry(null);
    for (const n of this.npcs) if (n.mode === 'follow') { const sp = n._spotBehindPlayer() || { x: cpd.x, z: cpd.z }; n.teleport(sp.x, sp.z, cpd.yaw); }
    this.audio.init();
    this.audio.stopAllLoops();
    // Ton darf den Levelaufbau nie verhindern
    try {
      if (env.reverb) this.audio.setReverb(env.reverb[0], env.reverb[1]);
      if (env.reverbMix != null) this.audio.setReverbMix(env.reverbMix);
    } catch (e) { console.warn('Hall konnte nicht gesetzt werden', e); }
    this.audio.prepareChapter(chapterAudio(id));
    if (chapter.ambience) chapter.ambience(this);
    for (const e of level.emitters) this._startEmitter(e);
    this.audio.music && this.audio.music.setForced(null);
    this.fx.setRain(!!env.rain);
    await this._warmUp();
    this.fx.fade = 1; this.fx.fadeTo(0, 1.5);
    this.menu.loading(false);
    this.mode = 'play';
    this.hud.setVisible(true);
    this.hud.objective(this.phone.data.objective || '');
    const ctx = this.story.ctx;
    if (chapter.onLoad) chapter.onLoad(ctx, { restored: !!snap, checkpoint: cp, snap });
    // Kapitelanfang (frisch, nach einem frühen Tod oder über die Kapitelwahl): Der Einstieg läuft immer vollständig
    // ab. Deshalb wird der Start-Speicherstand VOR dem Einstiegsskript angelegt, und ein älterer Speicherstand,
    // der dessen Merker schon enthält, wird bereinigt – sonst öffnet sich z. B. der Aufzug in Kapitel 2 nie.
    if (cp === 'start' && chapter.startFlag) delete this.state.flags[chapter.startFlag];
    if (!snap && cp === 'start') this.checkpoint('start');
    this.story.fire('start');
    if (snap) this.story.fire('restore:' + cp);
    this.input.requestLock();
  }

  _teardown() {
    this.story.cancelAll();
    for (const z of this.zombies) z.despawn();
    for (const n of this.npcs) n.despawn();
    this.zombies = []; this.npcs = [];
    if (this.level) this.level.dispose(this.scene);
    this.level = null;
    this.bossFight = false; this.hud.boss(null); this.keypad.close(false);
    this.fx.clear();
    this.audio.stopAllLoops();
    this.qte = null;
    this.player.forcedLook = null;
    this.hud.qteShow(null);
    this.hud.callBanner(null);
    this.phone.incoming = null; this.phone.inCall = null; this.phone.open = false;
    this.fx.camMode = false; this.hud.camOverlay(null); this.camView = null;
  }

  _startEmitter(e) {
    const pos = new THREE.Vector3(e.x, e.y, e.z);
    const id = 'em_' + e.x.toFixed(1) + '_' + e.z.toFixed(1);
    if (e.kind === 'beep') { e._t = Math.random(); e._id = id; e._pos = pos; e.kind2 = 'beep'; }
    else if (e.kind === 'flatline') this.audio.loop(id, 'flatline', { pos, vol: 0.12, bus: 'sfx', ref: 1, rolloff: 2 });
    else if (e.kind === 'drip') { e._t = Math.random() * 3; e._pos = pos; e.kind2 = 'drip'; }
    else if (e.kind === 'buzz') this.audio.loop(id, 'buzz_loop', { pos, vol: 0.12, bus: 'sfx', ref: 1, rolloff: 2 });
    else if (e.kind === 'fire') this.audio.loop(id, 'fire_loop', { pos, vol: 0.5, bus: 'sfx', ref: 2, rolloff: 1.5 });
    else if (e.kind === 'alarm') this.audio.loop(id, 'alarm', { pos, vol: e.vol ?? 0.25, bus: 'sfx', ref: 3, rolloff: 1 });
    else if (e.kind === 'caralarm_idle') { e._t = Math.random() * 2; e._pos = pos; e.kind2 = 'caridle'; }
    else if (e.kind === 'loop') this.audio.loop(e.id || id, e.sound, { pos, vol: e.vol ?? 0.3, bus: 'sfx', ref: e.ref ?? 2, rolloff: e.rolloff ?? 1.4 });
  }
  _tickEmitters(dt) {
    for (const e of this.level.emitters) {
      if (!e.kind2) continue;
      e._t -= dt;
      if (e._t > 0) continue;
      if (e.kind2 === 'beep') { e._t = 1.0; if (this.camera.position.distanceTo(e._pos) < 12) this.audio.play('beep', { pos: e._pos, vol: 0.18, ref: 1, rolloff: 2, reverbSend: 0.2 }); }
      else if (e.kind2 === 'drip') { e._t = 0.8 + Math.random() * 3.5; if (this.camera.position.distanceTo(e._pos) < 14) this.audio.play('drip', { pos: e._pos, vol: 0.35, ref: 1, rolloff: 1.5, reverbSend: 1 }); }
      else if (e.kind2 === 'caridle') { e._t = 1.5; if (this.camera.position.distanceTo(e._pos) < 10) this.audio.play('caralarm_idle', { pos: e._pos, vol: 0.2, ref: 1 }); }
    }
  }

  // ---------------- Checkpoints ----------------
  snapshot(cp) {
    const doors = {};
    for (const d of this.level.doors) doors[d.id] = { locked: d.locked, open: d.target > 0.5, broken: d.broken };
    return {
      chapter: this.chapter.id, checkpoint: cp, difficulty: this.difficulty.id,
      flags: JSON.parse(JSON.stringify(this.state.flags, (k, v) => (v && typeof v === 'object' && (v.isObject3D || v.root || v.model)) ? undefined : v)), done: [...this.state.done], picked: [...this.state.picked],
      doors, power: { ...this.state.power }, removed: [...this.state.removed], hasPhone: this.state.hasPhone,
      fragments: [...this.state.fragments],
      inventory: this.inventory.serialize(), weapon: this.weapon.serialize(), hp: Math.max(this.player.hp, cp === 'start' ? this.player.hp : 1), phone: this.phone.serialize(), clock: this.phone.clock,
      flashlight: this.player.flashlight,
      map: this.automap.serialize(),
      npcs: this.npcs.filter((n) => n.active).map((n) => ({ id: n.id, mode: n.mode === 'goto' ? 'follow' : n.mode, x: n.pos.x, z: n.pos.z })),
    };
  }
  checkpoint(cp) {
    if (!this.level) return;
    if (!this.level.def.checkpoints[cp]) console.warn('Checkpoint ohne Position:', cp);
    const snap = this.snapshot(cp);
    this.lastSnapshot = snap;
    this.save.saveSnapshot(snap);
    this.save.saveStats(this.stats);
    this.hud.saved();
  }
  reloadCheckpoint() {
    const snap = this.lastSnapshot || this.save.get()?.snapshot;
    if (snap) this.restore(snap);
  }

  async endChapter(next) {
    this.ach.endChapter(this.chapter.id);
    this.fx.fadeTo(1, 1.2);
    this.audio.music.setForced(0);
    await this.story.wait(1.3);
    const idx = CHAPTER_ORDER.indexOf(next);
    const ch = CHAPTERS[next];
    if (!ch) return;
    this.mode = 'loading';
    // Teilabschnitte eines Kapitels (z. B. ch1b) bekommen nur eine kurze Ortsangabe
    if (ch.part) await this.hud.titleCard(ch.name.toUpperCase(), ch.partName || ch.tagline, 2.6);
    else await this.hud.titleCard(`KAPITEL ${idx + 1}`, ch.name, 3.6);
    await this.loadChapter(next, 'start', null);
  }

  async playEnding(id) {
    this.save.addEnding(id);
    this.mode = 'ending';
    this.input.exitLock();
    this.hud.setVisible(false);
    this.audio.music.setForced(0);
    await this.menu.ending(id);
  }

  // ---------------- Modal / Pause ----------------
  setModal(m) { this.modal = m; }
  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'paused';
    // Mauszeiger immer freigeben, egal auf welchem Weg pausiert wurde (Taste, Gamepad, Fensterwechsel)
    this._allowUnlock = true; this.input.exitLock();
    this.audio.suspend();
    this.menu.showPause();
  }
  resume() {
    if (this.mode !== 'paused') return;
    this.menu.hideAll();
    this.mode = 'play'; this.input.consume('pause');   // derselbe Tastendruck darf nicht gleich wieder pausieren
    this.audio.resume();
    this.input.requestLock();
    this.last = performance.now();
  }
  toMainMenu() {
    this._teardown();
    this.mode = 'menu';
    this.hud.setVisible(false);
    this.audio.resume();
    this.audio.stopAllLoops();
    if (this.audio.music) this.audio.music.setForced(0);
    this.menu.showMain();
  }

  // Bildschirm mit änderbarem Text (z. B. ARGUS-Nachrichten der Kontaktperson)
  makeScreen(o) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * o.h / o.w);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const grp = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.08, o.h + 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4 }));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat); scr.position.z = 0.032;
    grp.add(frame); grp.add(scr);
    grp.position.set(o.x, o.y, o.z); grp.rotation.y = o.rotY || 0;
    this.level.root.add(grp);
    const s = { cv, tex, grp };
    this.setScreen(s, o.text, o.color);
    const glow = this.level.lights.add({ x: o.x + Math.sin(o.rotY || 0) * 0.6, y: o.y, z: o.z + Math.cos(o.rotY || 0) * 0.6, color: 0x80b0ff, intensity: 1.2, range: 3.5, mode: 'steady', group: 'screens' });
    s.glow = glow;
    return s;
  }
  setScreen(s, text, color = '#9fd3ff') {
    if (!s) return;
    const x = s.cv.getContext('2d'), W = s.cv.width, H = s.cv.height;
    x.fillStyle = '#04080c'; x.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 4) { x.fillStyle = 'rgba(255,255,255,0.03)'; x.fillRect(0, y, W, 1); }
    const lines = String(text).split('\n');
    const longest = Math.max(...lines.map((l) => l.length), 1);
    const fs = Math.floor(Math.min(H / (lines.length * 1.5 + 0.5), (W * 0.9) / (longest * 0.62)));
    x.fillStyle = color; x.font = `bold ${fs}px monospace`; x.textBaseline = 'top';
    lines.forEach((l, i) => x.fillText(l, W * 0.05, H * 0.12 + i * fs * 1.45));
    s.tex.needsUpdate = true;
    if (s.glow) s.glow.color.set(color);
  }

  // Statische Figur als Dekoration (z. B. auf einer Überwachungskamera)
  decor(o) {
    const h = new Humanoid({ outfit: o.outfit || 'mine', skin: o.skin || 'human', hair: o.hair ?? 0x1a110c, hairStyle: o.hairStyle || 'long', scale: o.scale || 0.95, limp: 0 });
    h.setPose(o.pose || 'sitting', true);
    for (let i = 0; i < 30; i++) h.update(0.05);
    if (o.merge) return this._mergeDecor(h, o);
    h.root.position.set(o.x, this.level.grid.heightAt(o.x, o.z), o.z);
    h.root.rotation.y = o.yaw || 0;
    this.level.root.add(h.root);
    return h;
  }
  // Unbewegliche Figur (z. B. Schaufensterpuppe): Teile je Material zu wenigen Meshes zusammenfassen
  _mergeDecor(h, o) {
    h.root.updateMatrixWorld(true);
    const byMat = new Map();
    h.root.traverse((m) => {
      if (!m.isMesh || !m.visible) return;
      let g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
      if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));   // Materialien der Figuren nutzen Vertexfarben
      if (!byMat.has(m.material)) byMat.set(m.material, []);
      byMat.get(m.material).push(g);
    });
    const grp = new THREE.Group();
    for (const [mat, geos] of byMat) {
      const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
      for (const g of merged ? [merged] : geos) { const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh); }
    }
    grp.position.set(o.x, this.level.grid.heightAt(o.x, o.z), o.z);
    grp.rotation.y = o.yaw || 0;
    this.level.root.add(grp);
    return { root: grp, merged: true };
  }

  // ---------------- Begleiter ----------------
  npc(id) { return this.npcs.find((n) => n.id === id && n.active); }
  addNpc(id, x, z, o = {}) {
    const ex = this.npc(id); if (ex) { ex.teleport(x, z); if (o.mode) ex.mode = o.mode; return ex; }
    const n = new NPC(this, id, x, z, o);
    this.npcs.push(n);
    return n;
  }

  // ---------------- Gegenstände ----------------
  pickUp(it) {
    const info = it.info;
    const kind = info.kind;
    if (kind === 'heal' || kind === 'blade') {
      if (!this.inventory.canAdd(it.type)) { if (!it._warned) { this.hud.toast('Mehr ' + info.name + ' kann Sami nicht tragen'); it._warned = true; } return; }
      this.inventory.add(it.type);
      this.hud.pickup(info.name); this.hud.showStatus();
      if (kind === 'blade' && !this.state.flags.blade_hint) {
        this.state.flags.blade_hint = true;
        this.hud.toast(this.input.touchMode ? 'Von hinten anschleichen und <kbd>Erledigen</kbd> – oder zustechen, wenn dich einer packt. Jede Klinge hält einmal.' : `Von hinten anschleichen und ${this.input.key('interact')} – oder mit ${this.input.key('fire')} zustechen, wenn dich einer packt. Jede Klinge hält einmal.`, 8);
      }
    } else if (kind === 'key') {
      this.inventory.add(it.type, it.keyId || it.id, it.name || info.name);
      this.hud.pickup(it.name || info.name);
    } else if (kind === 'doc') {
      this.audio.play('paper', { vol: 0.5 });
      this.docs.open(it.doc || it.id);
      this.story.fire('pickup:' + it.id);
      return;
    } else if (kind === 'fragment') {
      this.state.fragments.add(it.id);
      this.state.flags['frag:' + it.id] = true;
      const f = it.fragment;
      if (f) { this.phone.addVoice(it.id, f.title, f.lines, { fragment: true, from: 'Diktiergerät' }); this.story.playLines(f.lines, { channel: 'memo' }); }
      this.hud.pickup('Aufnahme ' + this.state.fragments.size + '/5 gefunden');
      if (this.state.fragments.size >= 5) this.ach.unlock('stimmen');
    } else if (kind === 'throw') {
      if (this.player.carry) { this.hud.toast('Die Hand ist schon belegt'); return; }
      this.player.carry = it.type; this.hands.setCarry(it.type);
      this.hud.toast(info.name + ' genommen — werfen, um abzulenken');
    } else if (kind === 'weapon') {
      // Samis eigene Glock aus seiner Zeit bei der Polizei – mit einem halb vollen Magazin
      this.weapon.give(it.mag ?? 10, it.reserve ?? 7);
      this.state.flags['has:glock'] = true;
      this.hud.pickup('Glock 17 · ' + this.weapon.mag + ' + ' + this.weapon.reserve + ' Schuss');
      if (this.input.touchMode) this.hud.toast('Links <kbd>Zielen</kbd> antippen – dann wird der große Knopf zu <kbd>Schießen</kbd>. Schüsse sind laut.', 8);
      else this.hud.toast(`${this.input.key('aim')} Zielen · ${this.input.key('fire')} Schießen · ${this.input.key('reload')} Nachladen — Schüsse sind laut`, 6);
      this.hud.showAmmo();
    } else if (kind === 'ammo') {
      const n = Math.max(2, Math.round((it.rounds || 12) * (this.difficulty.ammoMul || 1)));
      this.weapon.addAmmo(n);
      this.hud.pickup(info.name + ' (+' + n + ')');
      this.hud.showAmmo();
    } else if (kind === 'story') {
      if (it.type === 'phone') { this.state.hasPhone = true; }
      else this.inventory.add(it.type, it.keyId || it.id, it.name || info.name);
      this.state.flags['has:' + (it.keyId || it.id)] = true;
      this.hud.pickup(it.name || info.name);
    }
    this.audio.play('pickup', { vol: 0.6 });
    this.level.removeItem(it);
    this.state.picked.add(it.pid);
    this.story.fire('pickup:' + it.id);
  }

  // ---------------- Angriffe ----------------
  resolveZombieAttack(z) {
    const p = this.player;
    const d = Math.hypot(p.pos.x - z.pos.x, p.pos.z - z.pos.z);
    if (['hidden', 'dead', 'vault', 'hideMove'].includes(p.mode) || this.qte) return;
    if (d > z.type.reach + 0.4 || !this.level.grid.los(z.pos.x, z.pos.z, p.pos.x, p.pos.z)) { this.audio.play('whoosh', { pos: new THREE.Vector3(z.pos.x, 1.4, z.pos.z), vol: 0.5 }); return; }
    if (this.time < (p.invulnUntil || 0)) return;
    const others = this.zombies.filter((o) => o !== z && o.alive && [ZS.ATTACK, ZS.GRAB, ZS.CHASE].includes(o.state) && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 1.5);
    const look = new THREE.Vector3(); this.camera.getWorldDirection(look);
    const to = new THREE.Vector3(z.pos.x - p.pos.x, 0, z.pos.z - p.pos.z).normalize();
    const behind = new THREE.Vector3(look.x, 0, look.z).normalize().dot(to) < -0.35;
    if (others.length >= 2 || (others.length >= 1 && p.healthState !== 'healthy')) {
      p.damage(58, 'group');
      this.hud.toast('Umzingelt!');
      p.invulnUntil = this.time + 1.0;
      return;
    }
    if (behind) {
      p.damage(z.type.damage + 8, 'ambush');
      this._knock(z, 0.5);
      p.invulnUntil = this.time + 1.0;
      return;
    }
    const grabChance = z.type.grab * (p.sprinting ? 0.6 : 1);
    if (this.rng.next() < grabChance && p.mode === 'normal') { this.startGrab(z); return; }
    p.damage(z.type.damage, 'hit');
    this._knock(z, 0.4);
    p.invulnUntil = this.time + 0.8;
  }
  // Verschiebt Spieler oder Gegner, ohne dass sie durch Wände, Geländer oder Türen rutschen
  shift(a, dx, dz) { const p = a === this.player; moveAgent(this.level, a.pos, dx, dz, { radius: a.radius, height: p ? a.height : 1.7, zombie: !p }); }
  _knock(z, amt) {
    const p = this.player;
    const dx = p.pos.x - z.pos.x, dz = p.pos.z - z.pos.z, d = Math.hypot(dx, dz) || 1;
    p.vel.x += dx / d * amt * 6; p.vel.z += dz / d * amt * 6;
  }
  startGrab(z) {
    const p = this.player;
    p.mode = 'grabbed'; p.interruptHeal();
    this.phone.close();
    z.setState(ZS.GRAB);
    const diff = this.difficulty;
    this.qte = { z, need: diff.qtePresses, count: 0, t: 0, window: 2.7 * diff.qteMul, last: null };
    this.audio.play('bite', { vol: 0.4, rate: 0.7 });
    this.audio.music.sting('chase_hit');
    p.trauma = 0.6;
    this.story.fire('grabbed');
  }
  _updateQTE(dt) {
    const q = this.qte, p = this.player, z = q.z, inp = this.input;
    q.t += dt;
    const head = new THREE.Vector3(z.pos.x, z.pos.y + 1.55, z.pos.z);
    p.forcedLook = { x: head.x, y: head.y, z: head.z, speed: 3 };
    for (const k of ['left', 'right']) if (inp.pressed(k)) { q.count += q.last === k ? 0.35 : 1; q.last = k; this.audio.play('cloth', { vol: 0.4, rate: 1.5 }); p.trauma = Math.min(1, p.trauma + 0.12); }
    if (inp.pressed('interact') || inp.pressed('vault')) { q.count += 0.55; }
    // Zombie zieht den Spieler heran
    const dx = z.pos.x - p.pos.x, dz = z.pos.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.75) this.shift(p, dx / d * dt * 0.8, dz / d * dt * 0.8);
    const blade = this.inventory.count('scalpel');
    this.hud.qteShow(q.count / q.need, 1 - q.t / q.window, blade);
    // Mit dem Skalpell sofort befreien (verbraucht die Klinge, verletzt den Angreifer schwer)
    if (blade && (inp.pressed('fire') || inp.pressed('reload')) && this.inventory.take('scalpel')) {
      this._endQTE();
      p.mode = 'normal'; p.invulnUntil = this.time + 1.8; this.hands.stab();
      this.audio.play('stab', { vol: 0.9 });
      this.fx.puff(head.x, head.y - 0.2, head.z, { n: 30, w: 0.2, d: 0.2, size: 0.1, life: 0.8, color: 0x6a0c0a });
      const k = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) || 1; this.shift(z, (z.pos.x - p.pos.x) / k * 0.5, (z.pos.z - p.pos.z) / k * 0.5);
      if (z.takeHit(3, false)) { this.stats.kills++; this.ach.kill({}); } else { z.staggerDur = 3.2; z.setState(ZS.STAGGER); }
      this.hud.toast('Abgewehrt!'); this.ach.unlock('abwehr'); this.story.fire('escapedGrab');
      return;
    }
    // weitere Zombies
    const other = this.zombies.find((o) => o !== z && o.alive && o.state === ZS.CHASE && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 1.2);
    if (other) {
      this._endQTE();
      p.damage(62, 'group');
      if (p.hp > 0) { z.staggerDur = 1.0; z.setState(ZS.STAGGER); p.mode = 'normal'; p.invulnUntil = this.time + 1.2; }
      return;
    }
    if (q.count >= q.need) {
      this._endQTE();
      z.staggerDur = 2.4; z.setState(ZS.STAGGER);
      const kx = -dx / (d || 1), kz = -dz / (d || 1);
      this.shift(z, -kx * 0.9, -kz * 0.9);
      p.mode = 'normal'; p.invulnUntil = this.time + 1.8;
      p.stamina = Math.min(p.staminaMax(), p.stamina + 25); p.exhausted = false;
      this.hands.push();
      this.audio.play('hit', { vol: 0.7 });
      this.hud.toast('Losgerissen!');
      if (p.healthState === 'severe') this.ach.unlock('haarscharf');
      this.story.fire('escapedGrab');
    } else if (q.t >= q.window) {
      this._endQTE();
      p.damage(z.type.damage * 1.7, 'bite');
      if (p.hp > 0) { z.staggerDur = 1.3; z.setState(ZS.STAGGER); p.mode = 'normal'; p.invulnUntil = this.time + 1.6; }
    }
  }
  _endQTE() { this.qte = null; this.hud.qteShow(null); this.player.forcedLook = null; }

  pullFromHide(z, h) {
    const p = this.player;
    if (p.mode !== 'hidden' || p.hide !== h) return;
    if (h.door) h.door.rotation.y = -1.7;
    this.audio.play('door_slam', { pos: new THREE.Vector3(h.x, 1.2, h.z), vol: 0.8 });
    p.hide = null; h.occupied = false;
    p.pos.set(h.exit.x, this.level.grid.heightAt(h.exit.x, h.exit.z), h.exit.z);
    p.crouched = false; p.crouchT = 0;
    p.mode = 'normal';
    setTimeout(() => { if (h.door) h.door.rotation.y = 0; }, 900);
    this.hud.toast('Entdeckt!');
    this.startGrab(z);
  }
  onHideEnter(h) {
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const alert = [ZS.CHASE, ZS.ALERT, ZS.ATTACK, ZS.SEARCH, ZS.INVESTIGATE].includes(z.state);
      if (alert && (z.time - z.lastSeenT < 1.4 || z.seen)) z.sawHide = h;
    }
    this.story.fire('hide');
  }
  onHideExit() { this.story.fire('unhide'); }
  onZombieChase(z) {
    if (this.time - (this._lastChaseSting || -99) > 12) { this.audio.music.sting(); this._lastChaseSting = this.time; }
    this.story.fire('chase', z);
  }
  onPlayerDeath(kind) {
    const p = this.player;
    if (this.mode !== 'play') return;
    p.mode = 'dead';
    this._endQTE();
    this.phone.close();
    this.mode = 'dead';
    this.deathT = 0; this.input.rumble(1, 1, 650);
    this.stats.deaths++; this.save.saveStats(this.stats);
    this.audio.music.setForced(0);
    this.audio.play('sting', { vol: 0.6, rate: 0.6 });
    this.fx.fadeTo(0.85, 2.5);
    this.renderer.fx.uFadeColor.value.setRGB(0.18, 0.0, 0.0);
    this.deathKind = kind;
    setTimeout(() => { this.input.exitLock(); this.menu.showDeath(kind); }, 2300);
  }

  // Überwachungskameras
  viewCameras(list) {
    this.camView = { list, i: 0 };
    this.fx.camMode = true;
    this.player.mode = 'locked';
    this._setCam();
    return new Promise((res) => { this.camView.res = res; });
  }
  _setCam() {
    const c = this.camView.list[this.camView.i];
    this.secCam.position.set(c.x, c.y ?? 2.7, c.z);
    this.secCam.lookAt(c.tx, c.ty ?? 0.8, c.tz);
    const note = c.note ? `<div class="camnote">${c.note}</div>` : '';
    this.hud.camOverlay(`<b>● REC</b> ${c.label}${note}<br><small>${this.input.either(`${this.input.key('left')}${this.input.key('right')}`, `${this.input.key('left')} ◀ ▶`)} Kamera wechseln · ${this.input.key('interact')} beenden</small>`);
    if (c.note) this.audio.play('glitch', { vol: 0.35 });
    if (c.onView) c.onView(this.story.ctx);
  }
  _updateCams() {
    const v = this.camView, inp = this.input;
    if (inp.pressed('left')) { v.i = (v.i + v.list.length - 1) % v.list.length; this._setCam(); this.audio.play('glitch', { vol: 0.3 }); }
    if (inp.pressed('right')) { v.i = (v.i + 1) % v.list.length; this._setCam(); this.audio.play('glitch', { vol: 0.3 }); }
    if (inp.pressed('interact') || inp.pressed('phone') || inp.padPressed('crouch')) {
      inp.consume('interact'); inp.consume('phone'); inp.consume('crouch');
      this.fx.camMode = false; this.hud.camOverlay(null);
      this.player.mode = 'normal';
      const r = v.res; this.camView = null; if (r) r();
    }
  }

  // Autoalarm: Spieler (rennend) oder verfolgende Zombies, die ein scharfes Auto berühren
  _carAlarms(dt) {
    const lv = this.level, p = this.player;
    if (!lv.alarmCars) lv.alarmCars = lv.colliders.filter((c) => c.alarm).map((c) => ({ c, t: 0, done: false }));
    for (const a of lv.alarmCars) {
      if (a.t > 0) {
        a.t -= dt; a.n = (a.n || 0) - dt;
        if (a.n <= 0) { a.n = 1.4; this.noise.emit(a.c.cx, a.c.cz, 22, 'alarm'); }
        if (a.t <= 0) { this.audio.stopLoop('car_' + a.c.cx.toFixed(1), 1); for (const f of a.fx) f.mode = 'off'; lv.powerChanged(); }
        continue;
      }
      if (a.done) continue;
      const near = (x, z, r) => { const dx = x - a.c.cx, dz = z - a.c.cz; const lx = dx * a.c.cos - dz * a.c.sin, lz = dx * a.c.sin + dz * a.c.cos; return Math.abs(lx) < a.c.hx + r && Math.abs(lz) < a.c.hz + r; };
      let hit = p.speedNow > 3.1 && near(p.pos.x, p.pos.z, p.radius + 0.12);
      if (!hit) for (const z of this.zombies) if (z.alive && z.state === 'chase' && near(z.pos.x, z.pos.z, 0.36)) { hit = true; break; }
      if (hit) this.triggerCarAlarm(a);
    }
  }
  triggerCarAlarm(a) {
    a.done = true; a.t = 16; a.n = 0;
    a.fx = this.level.lights.fixtures.filter((f) => f.group === 'caralarm' && Math.hypot(f.x - a.c.cx, f.z - a.c.cz) < 3.2);
    for (const f of a.fx) { f.mode = 'strobe'; f.on = true; }
    this.audio.loop('car_' + a.c.cx.toFixed(1), 'caralarm', { pos: new THREE.Vector3(a.c.cx, 1, a.c.cz), vol: 0.7, bus: 'sfx', ref: 3, rolloff: 0.8, fadeIn: 0.05 });
    this.story.fire('caralarm', a);
    this.hud.toast('Autoalarm!'); this.ach.unlock('alarm');
  }

  teleportPlayer(x, z, yaw) { this.player.spawn(x, z, yaw ?? this.player.yaw); }

  // ---------------- Hauptschleife ----------------
  _loop(now) {
    requestAnimationFrame(this._loop);
    if (this.simulating) { this.last = now; return; }
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) dt = 0.001;
    this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
    this.input.beginFrame(dt);
    // Wucht eines Treffers: das Bild hält für einen Wimpernschlag fast an
    if (this.stopT > 0) { this.stopT -= dt; dt *= 0.08; }
    try { this.update(dt); } catch (e) { console.error(e); if (this.debug) this.hud.toast('Fehler: ' + e.message); }
    if (this.title) this.titleOn = this.title.tick(dt, this.mode === 'menu' && !this.level);
    // Hinter dem Ladebildschirm nicht zeichnen: Das würde halbfertige Shader sofort erzwingen und alles aufhalten
    if (this.mode !== 'loading' || !this.menu.loadingEl.classList.contains('show')) this.render(dt);
    // nur im laufenden Spiel nachregeln (Ladepausen und Menüs verfälschen die Bildrate)
    if (this.mode === 'play' && !this.renderer.noAdapt) this.renderer.adapt();
    this.input.endFrame();
  }

  // Sehr kurzer Stopp bei schweren Treffern (0,04–0,08 s); abgeschaltet, wenn ruhige Kamera gewünscht ist
  hitStop(sec) { if (this.settings.shake > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.stopT = Math.max(this.stopT || 0, sec); }

  update(dt) {
    if (this.touchUI) this.touchUI.update();
    if (this.phoneUI) this.phoneUI.update(dt);
    const inp = this.input;
    if (this.debug) this._debugKeys();
    this.input.dragLook = this.mode === 'play';
    // Womit der linke Stick und das Steuerkreuz gerade bedienen: Menü/Dialog, Handy oder Laufen
    inp.padUI = this.mode !== 'play' || this.modal || this.camView || this.qte ? 'all' : this.phone.isOpen() ? 'dpad' : null;
    if (this.mode === 'play') {
      this.time += dt;
      this.stats.time += dt;
      if (this.docs.isOpen()) { this.docs.update(inp, dt); }
      else if (this.modal === 'keypad') this.keypad.update(dt, inp);
      else if (this.modal === 'choice') {
        // Welt pausiert; Auswahl per Tastatur/Gamepad
        const cs = this.hud.choiceState;
        if (cs) {
          if (inp.pressed('forward')) cs.move(-1);
          if (inp.pressed('back')) cs.move(1);
          if (inp.pressed('interact') || inp.rawPressed('Enter')) { inp.consume('interact'); this.hud.choiceState = null; cs.confirm(); }
        }
      }
      else if (inp.pressed('pause') && !this.camView && !this.qte) { this._allowUnlock = true; this.input.exitLock(); this.pause(); }
      else if (this.camView) {
        this._updateCams();
        for (const l of this.level.lifts) l.update(dt, this);
        this._world(dt * 1.0, true);
      } else {
        this.phone.update(dt, inp);
        for (const l of this.level.lifts) l.update(dt, this);   // vor den Figuren: der Boden trägt sie mit
        if (this.qte) { this._updateQTE(dt); this.player.update(dt, inp); }
        else { this.player.update(dt, inp); this.weapon.update(dt, inp); }
        this._world(dt, false);
      }
      this.hands.update(dt);
      this.hud.update(dt);
    } else if (this.mode === 'dead') {
      this.deathT += dt;
      const p = this.player;
      p.pos.y = Math.max(this.level.grid.heightAt(p.pos.x, p.pos.z) - 1.25, p.pos.y - dt * 1.6);
      this.camera.position.y = Math.max(0.35, this.camera.position.y - dt * 1.4);
      this.camera.rotation.z = Math.min(0.9, this.camera.rotation.z + dt * 0.6);
      for (const z of this.zombies) if (z.alive) z.update(dt * 0.5);
      this.fx.update(dt);
    } else if (this.mode === 'ending' || this.mode === 'menu') {
      // Menü- und Abspannmusik (alle 0,5 s nachregeln, bis die Aufnahme geladen ist)
      if (this.audio.ready && this.audio.music && (this._menuMusT = (this._menuMusT || 0) - dt) <= 0) { this._menuMusT = 0.5; this.audio.music.menu(true); }
      this.fx.update && this.level && this.fx.update(dt);
      if (this.mode === 'ending' && this.menu._endingNext && inp.padPressed('interact')) { inp.consume('interact'); this.menu._endingNext(); }
    } else if (this.mode === 'paused') {
      if (inp.padPressed('pause')) { inp.consume('pause'); this.resume(); }
    }
    // Gamepad-Navigation in Menüs (Hauptmenü, Pause, Tod, Einstellungen, Abspann)
    if (this.mode !== 'play' && this.mode !== 'loading') this.menu.padNav(inp, dt);
    // Audio-Hörer
    if (this.audio.ready) {
      const fwd = new THREE.Vector3(); (this.camView ? this.camera : this.camera).getWorldDirection(fwd);
      this.audio.setListener(this.camera.position, fwd);
      if (this.mode === 'play' || this.mode === 'dead') this.audio.update(dt, this);
    }
  }

  _world(dt, camMode) {
    const p = this.player;
    this.pathBudget = 5;
    for (const z of this.zombies) z.update(dt);
    for (const n of this.npcs) n.update(dt);
    if (this._fogTween && this._fogTween(dt)) this._fogTween = null;
    this.level.update(dt, this.camera.position);
    this.automap.update(dt);
    this._tickEmitters(dt);
    // Auslösezonen
    for (const t of this.level.triggers) {
      const inside = p.pos.x >= t.x && p.pos.x <= t.x + t.w && p.pos.z >= t.y && p.pos.z <= t.y + t.h && (t.yMin == null || p.pos.y >= t.yMin);
      if (inside && !t.inside) { t.inside = true; this.story.onEnterZone(t.id); }
      else if (!inside && t.inside) { t.inside = false; this.story.onExitZone(t.id); }
    }
    this._carAlarms(dt);
    if (this.chapter.update) this.chapter.update(this.story.ctx, dt);
    this.story.update(dt);
    this.noise.update(dt);
    this.fx.update(dt);
    // Bedrohung (für Musik)
    let th = 0;
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z);
      if ([ZS.CHASE, ZS.ATTACK, ZS.GRAB, ZS.BASH].includes(z.state) && d < 40) th = Math.max(th, 3);
      else if (z.state === ZS.ALERT && d < 30) th = Math.max(th, 2.6);
      else if ((z.state === ZS.SEARCH || z.state === ZS.CHECKHIDE) && d < 22) th = Math.max(th, 2);
      else if (z.state === ZS.INVESTIGATE && d < 16) th = Math.max(th, z.suspicion > 0.3 ? 2 : 1.3);
      else if (d < 8 && z.state !== ZS.DORMANT) th = Math.max(th, 1);
    }
    this.threatLevel = th;
    // Taschenlampe
    const fl = this.flash;
    const camDir = new THREE.Vector3(); this.camera.getWorldDirection(camDir);
    this.flashDir.lerp(camDir, 1 - Math.exp(-14 * dt)).normalize();
    const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();
    fl.position.copy(this.camera.position).addScaledVector(right, -0.16).add(new THREE.Vector3(0, -0.18, 0)).addScaledVector(camDir, 0.15);
    fl.target.position.copy(fl.position).addScaledVector(this.flashDir, 10);
    fl.visible = p.flashlight;
    let bt = this.beam._length(fl.position, this.flashDir);
    // Das Auge passt sich an: Steht etwas dicht vor der Lampe (Wand, Zombie, Begleiter), blendet sie nicht mehr aus
    if (p.flashlight) for (const z of [...this.zombies, ...this.npcs]) {
      const dx = z.pos.x - fl.position.x, dz = z.pos.z - fl.position.z, d = Math.hypot(dx, dz);
      if (d < bt && d > 0.05 && (dx * this.flashDir.x + dz * this.flashDir.z) / d > 0.9) bt = d;
    }
    const k = Math.min(1, Math.max(0.12, bt * bt * 0.095));   // auf nahen Flächen immer gleich hell, wie bei einer Kamera mit Belichtungsautomatik
    this._flK = (this._flK ?? k) + (k - (this._flK ?? k)) * Math.min(1, dt * 6);
    fl.intensity = p.flashlight ? (p.mode !== 'hidden' ? 26 * this._flK : 8) : 0;
    this.bounceT += (bt - this.bounceT) * Math.min(1, dt * 10);
    this.bounce.position.copy(fl.position).addScaledVector(this.flashDir, Math.max(0.3, this.bounceT - 0.35 - this.bounceT * 0.22));
    this.bounce.intensity = fl.intensity * 0.085 / (1 + this.bounceT * 0.1);
    this.beam.update(dt, this.camera, fl, this.flashDir, p.flashlight && p.mode !== 'hidden' && !camMode, this.canvas.height);
  }

  // Alles, was beim ersten Blick stocken würde, noch im Ladebildschirm erledigen: Shader übersetzen (für Taschenlampe
  // aus und an, denn die Lichtzahl gehört zur Shader-Variante), Texturen hochladen, ein Bild vorab zeichnen.
  // Nur am PC; im Debug-Modus entfällt es, damit die Testläufe ohne Grafikkarte nicht minutenlang laden.
  async _warmUp() {
    if (IS_TOUCH || this.debug) return;
    const R = this.renderer, fl = this.flash, on = !!this.player.flashlight, pairs = [[this.scene, this.camera], [this.hands.scene, this.hands.camera]];
    try {
      this.menu.loadStep('Licht und Schatten', 0.45); await new Promise((r) => setTimeout(r, 20));
      fl.visible = on; const now = R.compile(...pairs);
      fl.visible = !on; R.compile(...pairs); fl.visible = on;      // zweite Variante läuft im Hintergrund weiter
      await R.compiled(now, 9000, (k) => this.menu.loadStep('Licht und Schatten', 0.45 + k * 0.35));
      await R.upload(this.scene, 4000, (k) => this.menu.loadStep('Oberflächen', 0.8 + k * 0.14));
      this.menu.loadStep('Fertig', 1);
      this.player.updateCamera(0); this.render(0);
    } catch (e) { console.warn('Vorbereitung übersprungen', e); fl.visible = on; }
  }

  render(dt) {
    // Beim Zielen leicht heranzoomen
    if (this.weapon) { const fov = this.settings.fov - this.weapon.aimT * 9; if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); } }
    if (!this.level) {
      this.renderer.level = null; const T = this.titleOn && this.mode === 'menu' ? this.title : null;
      if (T) this.renderer.render(T.scene, T.camera, null, null, dt); else this.renderer.render(this.scene, this.camera, null, null, dt);
      return;
    }
    const cam = this.camView ? this.secCam : this.camera;
    const vm = this.camView || this.mode === 'dead' ? null : this.hands.scene;
    this.level.vision.update(dt, cam.position, this.scene.fog ? this.scene.fog.density : 0.03, [...this.zombies, ...this.npcs]);
    this.renderer.level = this.level;
    if (this.renderer.mirror) this.renderer.mirrorHide = [this.beam.dust, this.beam.shaft, this.fx.rain, this.level.root.getObjectByName('clutter')];
    this.renderer.render(this.scene, cam, vm, this.hands.camera, dt);
  }

  // ---------- Test-/Debug-Hilfen (für automatisierte Durchspieltests) ----------
  simulate(seconds, step = 1 / 30, each = null) {
    const n = Math.ceil(seconds / step);
    for (let i = 0; i < n; i++) {
      this.input.beginFrame(step);
      if (each) { const r = each(this, i * step); if (r === 'stop') { this.input.endFrame(); return i * step; } }
      this.update(step);
      this.input.endFrame();
    }
    return seconds;
  }
  // Draufsicht des Levels als PNG-DataURL (Debug/QA)
  debugMap(sc = 8) {
    const g = this.level.grid, c = document.createElement('canvas');
    c.width = g.w * sc; c.height = g.h * sc;
    const x = c.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      const v = g.f[g.idx(i, j)];
      if (!(v & 2) || (v & 1)) continue;
      let col = '#556';
      if (v & 4) col = (v & 1024) ? '#a33' : '#3a3';
      else if (v & 32) col = '#4aa';
      else if (v & 64) col = '#753';
      else if (v & 256) col = '#aa4';
      else if (v & 8) col = (v & 16) ? '#866' : '#665';
      else if (v & 16) col = '#646';
      const fy = g.floorY[g.idx(i, j)];
      x.fillStyle = col; x.fillRect(i * sc, j * sc, sc - 1, sc - 1);
      if (fy !== 0) { x.fillStyle = 'rgba(255,255,255,' + Math.min(0.5, Math.abs(fy) * 0.1) + ')'; x.fillRect(i * sc, j * sc, sc - 1, sc - 1); }
    }
    x.font = (sc * 1.2) + 'px sans-serif';
    for (const r of this.level.def.rooms) { x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText(r.name, r.x * sc + 2, r.y * sc + sc * 1.2); }
    for (const t of this.level.triggers) { x.strokeStyle = 'rgba(255,200,0,.6)'; x.strokeRect(t.x * sc, t.y * sc, t.w * sc, t.h * sc); }
    for (const f of this.level.lights.fixtures) { x.fillStyle = f.group === 'main' ? '#ff8' : '#f80'; x.fillRect(f.x * sc - 1, f.z * sc - 1, 3, 3); }
    for (const it of this.level.items) { x.fillStyle = '#0ff'; x.beginPath(); x.arc(it.pos.x * sc, it.pos.z * sc, sc * 0.3, 0, 7); x.fill(); }
    for (const ia of this.level.interacts) if (ia.kind !== 'item') { x.fillStyle = '#f0f'; x.fillRect(ia.pos.x * sc - 2, ia.pos.z * sc - 2, 4, 4); }
    for (const h of this.level.hides) { x.strokeStyle = '#0f0'; x.strokeRect(h.x * sc - 3, h.z * sc - 3, 6, 6); }
    for (const z of this.zombies) if (z.alive) { x.fillStyle = '#f33'; x.beginPath(); x.arc(z.pos.x * sc, z.pos.z * sc, sc * 0.4, 0, 7); x.fill(); x.strokeStyle = '#f33'; x.beginPath(); x.moveTo(z.pos.x * sc, z.pos.z * sc); x.lineTo((z.pos.x - Math.sin(z.yaw)) * sc, (z.pos.z - Math.cos(z.yaw)) * sc); x.stroke(); }
    for (const cp of Object.values(this.level.def.checkpoints)) { x.fillStyle = '#fff'; x.fillText('★' + cp.id, cp.x * sc, cp.z * sc); }
    const p = this.player.pos; x.fillStyle = '#4f4'; x.beginPath(); x.arc(p.x * sc, p.z * sc, sc * 0.45, 0, 7); x.fill();
    return c.toDataURL('image/png');
  }

  // Wie simulate, aber Promise-Fortsetzungen (Story-Skripte) laufen zwischen den Frames
  async simulateAsync(seconds, step = 1 / 30, each = null) {
    const n = Math.ceil(seconds / step);
    this.simulating = true;
    try {
    for (let i = 0; i < n; i++) {
      if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0)); // Netz/Audio-Promises (Makrotasks) zulassen
      this.input.beginFrame(step);
      if (each) { const r = each(this, i * step); if (r === 'stop') { this.input.endFrame(); return i * step; } }
      this.update(step);
      this.input.endFrame();
      for (let k = 0; k < 4; k++) await null;
      if (this._simAbort) { this._simAbort = false; return i * step; }
    }
    } finally { this.simulating = false; this.last = performance.now(); }
    return seconds;
  }
  keyDown(code) { this.input.keys.add(code); this.input.pressedThisFrame.add(code); }
  keyUp(code) { this.input.keys.delete(code); this.input.releasedThisFrame.add(code); }
  tap(code) { this.input.pressedThisFrame.add(code); }

  _debugKeys() {
    const i = this.input;
    if (i.rawPressed('F3')) { this.hud.debugEl.classList.toggle('show'); }
    if (i.rawPressed('F4')) { this.godMode = !this.godMode; this.hud.toast('Unverwundbar: ' + (this.godMode ? 'an' : 'aus')); }
    if (i.rawPressed('F7')) { this.godInvisible = !this.godInvisible; this.hud.toast('Unsichtbar: ' + (this.godInvisible ? 'an' : 'aus')); }
    if (i.rawPressed('F8') && this.chapter) { const k = CHAPTER_SEQ.indexOf(this.chapter.id); if (k >= 0 && k < CHAPTER_SEQ.length - 1) this.loadChapter(CHAPTER_SEQ[k + 1], 'start', null); }
  }
}

bus.on('door', (e) => {
  const g = window.NWO; if (!g || !g.level) return;
  const d = e.door;
  const pos = e.pos;
  if (e.action === 'open') { g.audio.play(d.sliding ? 'slide_door' : d.shutter ? 'slide_door' : 'door_open', { pos, vol: e.loud ? 1 : 0.7, rate: d.shutter ? 0.6 : 1 }); g.noise.emit(pos.x, pos.z, e.loud ? 13 : (d.sliding ? 6 : 5), 'door'); }
  else if (e.action === 'close') { g.noise.emit(pos.x, pos.z, e.loud ? 13 : 4.5, 'door'); if (d.sliding || d.shutter) g.audio.play('slide_door', { pos, vol: 0.7, rate: d.shutter ? 0.6 : 0.9 }); }
  else if (e.action === 'shut') { g.audio.play(d.sliding ? 'door_close' : 'door_close', { pos, vol: 0.8 }); }
  else if (e.action === 'bash') { g.audio.play('door_bash', { pos, vol: 1, jitter: 0.15 }); }
  else if (e.action === 'burst') { g.audio.play('door_slam', { pos, vol: 1 }); g.noise.emit(pos.x, pos.z, 15, 'door'); }
});

export { LevelDef };
