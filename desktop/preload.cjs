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
  launchExternalAppOrStore: (deepLink, fallbackWebUrl) =>
    ipcRenderer.invoke('desktop:launch-external', { deepLink, fallbackWebUrl }),
  parallelSearch: (query, engine, lang) =>
    ipcRenderer.invoke('desktop:parallel-search', { query, engine, lang }),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  downloadUpdate: (url) => ipcRenderer.invoke('desktop:download-update', url),
  dismissUpdate: () => ipcRenderer.invoke('desktop:dismiss-update'),
  getActivePageText: () => ipcRenderer.invoke('desktop:get-active-page-text'),
  consumePendingDoc: () => ipcRenderer.invoke('desktop:consume-pending-doc'),
  vaultProtect: (plainText) => ipcRenderer.invoke('desktop:vault-protect', String(plainText || '')),
  vaultUnprotect: (cipherText) => ipcRenderer.invoke('desktop:vault-unprotect', String(cipherText || '')),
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
});
