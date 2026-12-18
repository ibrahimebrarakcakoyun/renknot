const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('renknotDesktop', {
  isDesktop: true,
  platform: process.platform,
  signInWithGoogle: (scopes, options) =>
    ipcRenderer.invoke('renknot:google-signin', { scopes, ...(options || {}) }),
  openExternal: (url) => ipcRenderer.invoke('renknot:open-external', { url }),
});
