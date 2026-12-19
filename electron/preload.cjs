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
  getDesktopPrefs: () => ipcRenderer.invoke('renknot:get-desktop-prefs'),
  setDesktopAutoStart: (enabled) =>
    ipcRenderer.invoke('renknot:set-desktop-autostart', { enabled: Boolean(enabled) }),
  setDesktopWidgetEnabled: (enabled) =>
    ipcRenderer.invoke('renknot:set-desktop-widget', { enabled: Boolean(enabled) }),
  sendWidgetAction: (payload) => ipcRenderer.invoke('renknot:widget-action', payload),
  notifyNotesUpdated: () => ipcRenderer.invoke('renknot:notify-notes-updated'),
  onDesktopPrefsChanged: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('renknot:desktop-prefs-changed', handler);
    return () => ipcRenderer.removeListener('renknot:desktop-prefs-changed', handler);
  },
  onWidgetAction: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('renknot:widget-action', handler);
    return () => ipcRenderer.removeListener('renknot:widget-action', handler);
  },
  onNotesUpdated: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = () => callback();
    ipcRenderer.on('renknot:notes-updated', handler);
    return () => ipcRenderer.removeListener('renknot:notes-updated', handler);
  },
});
