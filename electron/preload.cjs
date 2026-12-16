const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('renknotDesktop', {
  isDesktop: true,
  platform: process.platform,
});
