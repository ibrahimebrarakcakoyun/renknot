const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('renknotDesktop', {
  isDesktop: true,
  platform: process.platform,
  signInWithGoogle: (scopes, options) =>
    ipcRenderer.invoke('renknot:google-signin', { scopes, ...(options || {}) }),
  openExternal: (url) => ipcRenderer.invoke('renknot:open-external', { url }),
  getAppInfo: () => ipcRenderer.invoke('renknot:get-app-info'),
  downloadAndInstallUpdate: (url, fileName) =>
    ipcRenderer.invoke('renknot:download-and-install-update', { url, fileName }),
  onUpdateProgress: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('renknot:update-progress', handler);
    return () => ipcRenderer.removeListener('renknot:update-progress', handler);
  },
});
