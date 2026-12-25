'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('vidro', {
  info: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),

  notes: {
    list: () => ipcRenderer.invoke('notes:list'),
    create: (patch) => ipcRenderer.invoke('notes:create', patch),
    update: (id, patch) => ipcRenderer.invoke('notes:update', { id, patch }),
    remove: (id) => ipcRenderer.invoke('notes:remove', id),
    export: (id) => ipcRenderer.invoke('notes:export', id),
    exportPdf: (id) => ipcRenderer.invoke('notes:export-pdf', id),
    import: () => ipcRenderer.invoke('notes:import'),
  },

  backups: {
    list: () => ipcRenderer.invoke('backups:list'),
    create: () => ipcRenderer.invoke('backups:create'),
    restore: (name) => ipcRenderer.invoke('backups:restore', name),
  },

  settings: {
    set: (patch) => ipcRenderer.invoke('settings:set', patch),
  },

  voice: {
    getModel: () => ipcRenderer.invoke('voice:model'),
  },

  spell: {
    review: (text) => ipcRenderer.invoke('spell:review', text),
    addWord: (word) => ipcRenderer.invoke('spell:add-word', word),
  },

  ai: {
    complete: (payload) => ipcRenderer.invoke('ai:complete', payload),
    modelStatus: () => ipcRenderer.invoke('ai:model-status'),
    downloadModel: () => ipcRenderer.invoke('ai:download-model'),
    onDownloadProgress: (callback) => subscribe('ai:download-progress', callback),
  },

  recordings: {
    save: (payload) => ipcRenderer.invoke('recordings:save', payload),
    read: (file) => ipcRenderer.invoke('recordings:read', file),
    remove: (noteId, file) => ipcRenderer.invoke('recordings:remove', { noteId, file }),
  },

  update: {
    support: () => ipcRenderer.invoke('update:support'),
    state: () => ipcRenderer.invoke('update:state'),
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    openReleases: () => ipcRenderer.invoke('update:open-releases'),
    onState: (callback) => subscribe('update:state', callback),
  },

  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    toggleFullscreen: () => ipcRenderer.send('window:toggle-fullscreen'),
    close: () => ipcRenderer.send('window:close'),
    onState: (callback) => subscribe('window:state', callback),
  },
});
