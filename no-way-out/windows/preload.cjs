// Brücke zwischen Spiel und Fenster: nur diese vier Dinge
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('NWO_APP', {
  ende: () => ipcRenderer.send('ende'),
  vollbild: () => ipcRenderer.send('vollbild'),
  istVollbild: () => ipcRenderer.sendSync('istVollbild'),
  beiVollbild: (f) => { ipcRenderer.on('vollbild', (e, an) => f(!!an)); },
});
