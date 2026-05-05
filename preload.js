const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('linuxclipboard', {
  onClipboardUpdate: (callback) => ipcRenderer.on('clipboard-update', (event, data) => callback(data)),
  clearHistory: () => ipcRenderer.send('clear-history'),
  togglePin: (itemId) => ipcRenderer.send('toggle-pin', itemId),
  removeItem: (itemId) => ipcRenderer.send('remove-item', itemId),
  copyImage: (dataUrl) => ipcRenderer.send('copy-image', dataUrl),
  copyText: (text) => ipcRenderer.send('copy-text', text),
  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveShortcut: (shortcut) => ipcRenderer.send('save-shortcut', shortcut),
  setAutoStart: (enabled) => ipcRenderer.send('set-auto-start', enabled),
  saveMaxHistory: (value) => ipcRenderer.send('save-max-history', value)
});
