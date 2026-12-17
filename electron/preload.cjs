const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('renknotDesktop', {
  isDesktop: true,
  platform: process.platform,
  signInWithGoogle: (scopes) => ipcRenderer.invoke('renknot:google-signin', { scopes }),
});
