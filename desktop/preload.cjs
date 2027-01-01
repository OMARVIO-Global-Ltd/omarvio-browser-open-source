/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('OmarvioDesktop', {
  getState: () => ipcRenderer.invoke('desktop:get-state'),
  navigate: (input, engineBase) => ipcRenderer.invoke('desktop:navigate', { input, engineBase }),
  newTab: (isIncognito = false, options = {}) =>
    ipcRenderer.invoke('desktop:new-tab', { isIncognito, ...(options || {}) }),
  switchTab: (tabId) => ipcRenderer.invoke('desktop:switch-tab', tabId),
  closeTab: (tabId) => ipcRenderer.invoke('desktop:close-tab', tabId),
  goHome: () => ipcRenderer.invoke('desktop:go-home'),
  navAction: (action) => ipcRenderer.invoke('desktop:nav-action', action),
  toggleShields: () => ipcRenderer.invoke('desktop:toggle-shields'),
  toggleEnergySaver: () => ipcRenderer.invoke('desktop:toggle-energy'),
  setPrivacyConfig: (jsonConfig) => ipcRenderer.invoke('desktop:set-privacy-config', jsonConfig),
  setThemeMode: (mode) => ipcRenderer.invoke('desktop:set-theme-mode', mode),
  setEnergySaver: (enabled) => ipcRenderer.invoke('desktop:set-energy-saver', enabled),
  setChromeExpanded: (expanded) => ipcRenderer.invoke('desktop:set-chrome-expanded', Boolean(expanded)),
  setToolbarHeight: (heightPx) => ipcRenderer.invoke('desktop:set-toolbar-height', Number(heightPx) || 0),
  invalidateAdblockCache: () => ipcRenderer.invoke('desktop:invalidate-adblock-cache'),
  resetTrackerStats: () => ipcRenderer.invoke('desktop:reset-tracker-stats'),
  clearBrowsingData: () => ipcRenderer.invoke('desktop:clear-browsing-data'),
  getTabTrackerReport: (tabId) => ipcRenderer.invoke('desktop:get-tab-tracker-report', tabId),
  sleepTab: (tabId) => ipcRenderer.invoke('desktop:sleep-tab', tabId),
  sleepAllBackgroundTabs: () => ipcRenderer.invoke('desktop:sleep-all-background-tabs'),
  exportCleanPdf: (title) => ipcRenderer.invoke('desktop:export-clean-pdf', title),
  setSplitScreen: (enabled, secondUrl = '') =>
    ipcRenderer.invoke('desktop:set-split-screen', { enabled: Boolean(enabled), secondUrl }),
  openFloatingMiniWindow: (url) => ipcRenderer.invoke('desktop:open-mini-window', url),
  installPwaWindow: (url, title = '') =>
    ipcRenderer.invoke('desktop:install-pwa-window', { url, title }),
  setDoHProvider: (provider) => ipcRenderer.invoke('desktop:set-doh-provider', provider),
  setFocusConfig: (jsonConfig) => ipcRenderer.invoke('desktop:set-focus-config', jsonConfig),
  setChameleonEnabled: (enabled) => ipcRenderer.invoke('desktop:set-chameleon-enabled', Boolean(enabled)),
  setNightFilter: (enabled, warmth = 35) =>
    ipcRenderer.invoke('desktop:set-night-filter', { enabled: Boolean(enabled), warmth }),
  findInPage: (query, forward = true) =>
    ipcRenderer.invoke('desktop:find-in-page', { query, forward: Boolean(forward) }),
  stopFindInPage: () => ipcRenderer.invoke('desktop:stop-find-in-page'),
  onFindResult: (handler) => {
    const listener = (_event, res) => handler(res);
    ipcRenderer.on('desktop:find-result', listener);
    return () => ipcRenderer.removeListener('desktop:find-result', listener);
  },
  setSiteControls: (jsonMap) => ipcRenderer.invoke('desktop:set-site-controls', String(jsonMap || '{}')),
  setSlowNetLite: (enabled) => ipcRenderer.invoke('desktop:set-slow-net-lite', Boolean(enabled)),
  setGpuAcceleration: (enabled) => ipcRenderer.invoke('desktop:set-gpu-acceleration', Boolean(enabled)),
  translatePage: (targetLang, scriptCode = '') =>
    ipcRenderer.invoke('desktop:translate-page', { targetLang: String(targetLang || 'original'), scriptCode: String(scriptCode || '') }),
  setAutoScrollSpeed: (speed) => ipcRenderer.invoke('desktop:set-auto-scroll', Number(speed) || 0),
  getProcessMetrics: () => ipcRenderer.invoke('desktop:get-process-metrics'),
  launchExternalAppOrStore: (deepLink, fallbackWebUrl) =>
    ipcRenderer.invoke('desktop:launch-external', { deepLink, fallbackWebUrl }),
  parallelSearch: (query, engine, lang) =>
    ipcRenderer.invoke('desktop:parallel-search', { query, engine, lang }),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  downloadUpdate: (url) => ipcRenderer.invoke('desktop:download-update', url),
  dismissUpdate: () => ipcRenderer.invoke('desktop:dismiss-update'),
  getActivePageText: () => ipcRenderer.invoke('desktop:get-active-page-text'),
  getPageContent: () => ipcRenderer.invoke('desktop:get-active-page-text'),
  setTapToRead: (enabled) => ipcRenderer.invoke('desktop:set-tap-to-read', Boolean(enabled)),
  getTapToReadState: () => ipcRenderer.invoke('desktop:get-tap-to-read-state'),
  getActiveMediaStreams: () => ipcRenderer.invoke('desktop:get-active-media-streams'),
  controlActiveMedia: (opts) => ipcRenderer.invoke('desktop:control-active-media', opts || {}),
  autofillGhostProfile: (scriptCode) =>
    ipcRenderer.invoke('desktop:autofill-ghost-profile', String(scriptCode || '')),
  consumePendingDoc: () => ipcRenderer.invoke('desktop:consume-pending-doc'),
  vaultProtect: (plainText) => ipcRenderer.invoke('desktop:vault-protect', String(plainText || '')),
  vaultUnprotect: (cipherText) => ipcRenderer.invoke('desktop:vault-unprotect', String(cipherText || '')),
  updateV247Shields: (patch) => ipcRenderer.invoke('desktop:update-v247-shields', patch || {}),
  setPersona: (personaId) => ipcRenderer.invoke('desktop:set-persona', String(personaId || 'default')),
  clearEphemeralSession: () => ipcRenderer.invoke('desktop:clear-ephemeral-session'),
  onOpenLocalFile: (handler) => {
    const listener = (_event, docPayload) => handler(docPayload);
    ipcRenderer.on('desktop:open-local-file', listener);
    return () => ipcRenderer.removeListener('desktop:open-local-file', listener);
  },
  onState: (handler) => {
    const listener = (_event, state) => handler(state);
    ipcRenderer.on('desktop:state', listener);
    return () => ipcRenderer.removeListener('desktop:state', listener);
  },
  getDownloads: () => ipcRenderer.invoke('desktop:get-downloads'),
  revealDownloadsFolder: () => ipcRenderer.invoke('desktop:reveal-downloads-folder'),
  openDownload: (filePath) => ipcRenderer.invoke('desktop:open-download', String(filePath || '')),
  deleteDownload: (id) => ipcRenderer.invoke('desktop:delete-download', String(id || '')),
  onDownloadCaptured: (handler) => {
    const listener = (_event, record) => handler(record);
    ipcRenderer.on('desktop:download-captured', listener);
    return () => ipcRenderer.removeListener('desktop:download-captured', listener);
  },
});
