// NO WAY OUT als Windows-Programm (Electron): ein Fenster, darin das Spiel aus dem Ordner „spiel“. Es gibt keine Verbindung ins Internet.
const { app, BrowserWindow, Menu, dialog, ipcMain, powerSaveBlocker, protocol, screen, session } = require('electron');
const fs = require('node:fs'), path = require('node:path');

const SPIEL = path.join(__dirname, 'spiel'), HERKUNFT = 'nwo://spiel', START = HERKUNFT + '/index.html';
const ARTEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src data: blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; font-src data:";

// Laptops mit zwei Grafikchips: den schnellen nehmen
app.commandLine.appendSwitch('force_high_performance_gpu');
// Das Spiel braucht kein Internet: Jede Adresse zeigt auf einen geschlossenen Anschluss im eigenen PC. Chromium lüde sonst beim ersten Start ein Wörterbuch von Google.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * 127.0.0.1:9'); app.commandLine.appendSwitch('no-proxy-server');
protocol.registerSchemesAsPrivileged([{ scheme: 'nwo', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

let fenster = null, wach = null;
const merkDatei = () => path.join(app.getPath('userData'), 'fenster.json');
const merk = { vollbild: true };

// Beim Spielen mit dem Controller hielte Windows den PC für unbenutzt und schaltete den Bildschirm ab
function wachhalten(an) {
  if (an && wach === null) wach = powerSaveBlocker.start('prevent-display-sleep');
  else if (!an && wach !== null) { powerSaveBlocker.stop(wach); wach = null; }
}

async function liefere(anfrage) {
  const u = new URL(anfrage.url), datei = path.normalize(path.join(SPIEL, decodeURIComponent(u.pathname)));
  if (u.host !== 'spiel' || !datei.startsWith(SPIEL + path.sep)) return new Response('', { status: 403 });
  try {
    const inhalt = await fs.promises.readFile(datei);
    return new Response(inhalt, { headers: { 'content-type': ARTEN[path.extname(datei)] || 'application/octet-stream', 'content-length': String(inhalt.length), 'content-security-policy': CSP } });
  } catch (e) { return new Response('', { status: 404 }); }
}

function oeffne() {
  const platz = screen.getPrimaryDisplay().workAreaSize;
  const f = fenster = new BrowserWindow({
    title: 'NO WAY OUT', backgroundColor: '#000000', show: false, center: true, autoHideMenuBar: true, icon: path.join(__dirname, 'symbol.png'),
    width: Math.min(1600, platz.width), height: Math.min(900, platz.height), minWidth: 800, minHeight: 450,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  f.once('ready-to-show', () => { if (merk.vollbild) f.setFullScreen(true); f.show(); f.focus(); });
  const vollbild = (an) => { merk.vollbild = an; try { fs.writeFileSync(merkDatei(), JSON.stringify(merk)); } catch (e) { /* dann gilt es nur bis zum Beenden */ } if (!f.isDestroyed()) f.webContents.send('vollbild', an); };
  f.on('enter-full-screen', () => vollbild(true)); f.on('leave-full-screen', () => vollbild(false));
  f.on('focus', () => wachhalten(true)); f.on('blur', () => { wachhalten(false); session.defaultSession.flushStorageData(); });
  f.on('close', () => session.defaultSession.flushStorageData()); f.on('closed', () => { wachhalten(false); fenster = null; });
  const w = f.webContents;
  w.on('before-input-event', (e, t) => { if (t.type === 'keyDown' && !t.isAutoRepeat && (t.key === 'F11' || (t.key === 'Enter' && t.alt))) { e.preventDefault(); f.setFullScreen(!f.isFullScreen()); } });
  // Das Spiel bleibt auf seiner Seite und öffnet keine weiteren Fenster
  w.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('will-navigate', (e) => { if (!e.url.startsWith(HERKUNFT + '/')) e.preventDefault(); });
  w.on('render-process-gone', (e, d) => {
    if (d.reason === 'clean-exit' || f.isDestroyed()) return;
    const k = dialog.showMessageBoxSync(f, { type: 'error', title: 'NO WAY OUT', message: 'Das Spiel ist unerwartet stehen geblieben.', detail: 'Dein Stand vom letzten Speicherpunkt ist gesichert.', buttons: ['Neu starten', 'Beenden'], defaultId: 0, cancelId: 1, noLink: true });
    if (k === 0) w.reload(); else app.quit();
  });
  f.loadURL(START);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });
  app.whenReady().then(() => {
    try { Object.assign(merk, JSON.parse(fs.readFileSync(merkDatei(), 'utf8'))); } catch (e) { /* erster Start */ }
    Menu.setApplicationMenu(null);   // sonst schlössen oder lüden Tastenkürzel wie Strg+W und F5 das Spiel mitten im Lauf
    const erlaubt = (r) => r === 'pointerLock' || r === 'fullscreen';
    session.defaultSession.setPermissionRequestHandler((w, r, antwort) => antwort(erlaubt(r))); session.defaultSession.setPermissionCheckHandler((w, r) => erlaubt(r));
    session.defaultSession.setSpellCheckerEnabled(false);
    protocol.handle('nwo', liefere);
    const vomSpiel = (e) => !!fenster && e.senderFrame?.url.startsWith(HERKUNFT + '/');
    ipcMain.on('ende', (e) => { if (vomSpiel(e)) app.quit(); });
    ipcMain.on('vollbild', (e) => { if (vomSpiel(e)) fenster.setFullScreen(!fenster.isFullScreen()); });
    ipcMain.on('istVollbild', (e) => { e.returnValue = vomSpiel(e) ? fenster.isFullScreen() : false; });
    oeffne();
  });
  app.on('window-all-closed', () => app.quit());
}
