/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Unified Platform Bridge Adapter
 * Connects the single master offline React UI to whichever engine runs underneath:
 * - Android Native Chromium (WebView + AdBlockEngine + DownloadManager + Biometrics)
 * - Desktop Native Electron (WebContentsView + session.webRequest + printToPDF)
 * - Web / Offline PWA Sandbox Engine
 */

import {
  isAndroidNativeShell,
  isDesktopNativeShell,
  openUrlInNativeAndroid,
  navigateInNativeDesktop,
  navDesktopBack,
  navDesktopForward,
  syncPrivacyConfigWithAndroid,
  syncEnergySaverWithAndroid,
  syncSearchEngineWithAndroid,
  clearNativeAndroidBrowsingData,
  resolveNavigableUrl,
} from './nativeBridge';
import type { PrivacyFilterSettings } from './adblocker';
import type { FocusModeConfig } from './contentScripts';
import type { DoHProviderId } from './microTools';

export type OmarvioRuntimePlatform = 'android' | 'desktop' | 'web';

export interface PlatformCapabilities {
  platform: OmarvioRuntimePlatform;
  isDesktopUnifiedChrome: boolean;
  hasNativeEnginePool: boolean;
  hasNativePdfExport: boolean;
  hasNativeSplitScreen: boolean;
  hasNativeDoH: boolean;
  hasFloatingMiniWindow: boolean;
}

export function detectRuntimePlatform(): OmarvioRuntimePlatform {
  if (isAndroidNativeShell()) return 'android';
  if (isDesktopNativeShell()) return 'desktop';
  return 'web';
}

export function isDesktopUnifiedChromeShell(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    return isDesktopNativeShell() && sp.get('unifiedUi') === '1';
  } catch {
    return false;
  }
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const platform = detectRuntimePlatform();
  return {
    platform,
    isDesktopUnifiedChrome: isDesktopUnifiedChromeShell(),
    hasNativeEnginePool: platform !== 'web',
    hasNativePdfExport: platform !== 'web',
    hasNativeSplitScreen: true,
    hasNativeDoH: platform === 'desktop',
    hasFloatingMiniWindow: platform !== 'web',
  };
}

export const OmarvioPlatformBridge = {
  getPlatform: detectRuntimePlatform,
  getCapabilities: getPlatformCapabilities,

  navigate(url: string, isIncognito = false): boolean {
    const platform = detectRuntimePlatform();
    if (platform === 'android') {
      return openUrlInNativeAndroid(url, isIncognito);
    }
    if (platform === 'desktop') {
      return navigateInNativeDesktop(url);
    }
    return false;
  },

  navAction(action: 'back' | 'forward' | 'reload'): boolean {
    const platform = detectRuntimePlatform();
    if (platform === 'desktop') {
      if (action === 'back') return navDesktopBack();
      if (action === 'forward') return navDesktopForward();
      void window.OmarvioDesktop?.navAction?.('reload');
      return true;
    }
    if (platform === 'android') {
      if (action === 'back') return Boolean(window.OmarvioAndroid?.goBack?.());
      if (action === 'forward') return Boolean(window.OmarvioAndroid?.goForward?.());
    }
    return false;
  },

  setChromeExpanded(expanded: boolean): void {
    if (!isDesktopUnifiedChromeShell()) return;
    try {
      void window.OmarvioDesktop?.setChromeExpanded?.(expanded);
    } catch {}
  },

  setToolbarHeight(heightPx: number): void {
    if (!isDesktopUnifiedChromeShell()) return;
    try {
      void window.OmarvioDesktop?.setToolbarHeight?.(Math.max(48, Math.ceil(heightPx)));
    } catch {}
  },

  setSearchEngine(engineId: string): void {
    syncSearchEngineWithAndroid(engineId);
  },

  setPrivacyConfig(settings: PrivacyFilterSettings): void {
    syncPrivacyConfigWithAndroid(settings);
  },

  setEnergySaver(enabled: boolean): void {
    syncEnergySaverWithAndroid(enabled);
  },

  setFocusConfig(cfg: FocusModeConfig): void {
    const json = JSON.stringify(cfg);
    try {
      window.OmarvioAndroid?.setFocusConfig?.(json);
    } catch {}
    try {
      void window.OmarvioDesktop?.setFocusConfig?.(json);
    } catch {}
  },

  setChameleonEnabled(enabled: boolean): void {
    try {
      window.OmarvioAndroid?.setChameleonEnabled?.(enabled);
    } catch {}
    try {
      void window.OmarvioDesktop?.setChameleonEnabled?.(enabled);
    } catch {}
  },

  setNightFilter(enabled: boolean, warmth: number): void {
    try {
      window.OmarvioAndroid?.setNightFilter?.(enabled, warmth);
    } catch {}
    try {
      void window.OmarvioDesktop?.setNightFilter?.(enabled, warmth);
    } catch {}
  },

  setDoHProvider(provider: DoHProviderId, customInput = ''): void {
    const payload = provider === 'custom' && customInput.trim() ? `custom|${customInput.trim()}` : provider;
    try {
      if (typeof window.OmarvioAndroid?.setCustomDoH === 'function') {
        window.OmarvioAndroid.setCustomDoH(provider, customInput.trim());
      } else {
        window.OmarvioAndroid?.setDoHMode?.(payload);
      }
    } catch {}
    try {
      void window.OmarvioDesktop?.setDoHProvider?.(payload);
    } catch {}
  },

  openNativeQrScanner(): boolean {
    if (detectRuntimePlatform() === 'android' && typeof window.OmarvioAndroid?.openNativeQrScanner === 'function') {
      window.OmarvioAndroid.openNativeQrScanner();
      return true;
    }
    return false;
  },

  openNativePowerTools(): boolean {
    if (detectRuntimePlatform() === 'android' && typeof window.OmarvioAndroid?.openNativePowerTools === 'function') {
      window.OmarvioAndroid.openNativePowerTools();
      return true;
    }
    return false;
  },

  openNativeLinkClinic(url = ''): boolean {
    if (detectRuntimePlatform() === 'android' && typeof window.OmarvioAndroid?.openNativeLinkClinic === 'function') {
      window.OmarvioAndroid.openNativeLinkClinic(url);
      return true;
    }
    return false;
  },

  openNativeSiteControls(): boolean {
    if (detectRuntimePlatform() === 'android' && typeof window.OmarvioAndroid?.openNativeSiteControls === 'function') {
      window.OmarvioAndroid.openNativeSiteControls();
      return true;
    }
    return false;
  },

  setClipboardGuard(enabled: boolean): void {
    try {
      window.OmarvioAndroid?.setClipboardGuard?.(enabled);
    } catch {}
  },

  async getTabTrackerReport(tabId?: string): Promise<unknown> {
    const platform = detectRuntimePlatform();
    if (platform === 'android') {
      try {
        const raw = window.OmarvioAndroid?.getTabTrackerReport?.(tabId);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }
    if (platform === 'desktop') {
      try {
        return await window.OmarvioDesktop?.getTabTrackerReport?.(tabId);
      } catch {
        return null;
      }
    }
    return null;
  },

  async exportCleanPdf(title?: string): Promise<boolean> {
    const platform = detectRuntimePlatform();
    if (platform === 'android' && window.OmarvioAndroid?.exportCleanPdf) {
      return Boolean(window.OmarvioAndroid.exportCleanPdf(title));
    }
    if (platform === 'desktop' && window.OmarvioDesktop?.exportCleanPdf) {
      const res = await window.OmarvioDesktop.exportCleanPdf(title);
      return Boolean(res?.ok);
    }
    return false;
  },

  setSplitScreen(enabled: boolean, secondUrl = ''): void {
    const resolved = secondUrl ? resolveNavigableUrl(secondUrl) : '';
    try {
      window.OmarvioAndroid?.setSplitScreen?.(enabled, resolved);
    } catch {}
    try {
      void window.OmarvioDesktop?.setSplitScreen?.(enabled, resolved);
    } catch {}
  },

  openSandboxedTab(url: string): boolean {
    const resolved = resolveNavigableUrl(url);
    if (!resolved) return false;
    if (detectRuntimePlatform() === 'android' && window.OmarvioAndroid?.openSandboxedTab) {
      window.OmarvioAndroid.openSandboxedTab(resolved);
      return true;
    }
    if (detectRuntimePlatform() === 'desktop' && window.OmarvioDesktop?.newTab) {
      void window.OmarvioDesktop.newTab(false, { isSandboxed: true, url: resolved });
      return true;
    }
    return false;
  },

  openFloatingMiniWindow(url: string): boolean {
    const resolved = resolveNavigableUrl(url);
    if (!resolved) return false;
    if (detectRuntimePlatform() === 'android' && window.OmarvioAndroid?.openFloatingMiniWindow) {
      window.OmarvioAndroid.openFloatingMiniWindow(resolved);
      return true;
    }
    if (detectRuntimePlatform() === 'desktop' && window.OmarvioDesktop?.openFloatingMiniWindow) {
      void window.OmarvioDesktop.openFloatingMiniWindow(resolved);
      return true;
    }
    return false;
  },

  findInPage(query: string, forward = true): void {
    try {
      window.OmarvioAndroid?.findInPage?.(query, forward);
    } catch {}
    try {
      void window.OmarvioDesktop?.findInPage?.(query, forward);
    } catch {}
  },

  clearAllData(): void {
    clearNativeAndroidBrowsingData();
  },

  launchEcosystemApp(deepLink: string, fallbackWebUrl: string): boolean {
    const platform = detectRuntimePlatform();
    if (platform === 'android' && window.OmarvioAndroid?.launchExternalAppOrStore) {
      window.OmarvioAndroid.launchExternalAppOrStore(deepLink, fallbackWebUrl);
      return true;
    }
    if (platform === 'desktop' && window.OmarvioDesktop?.launchExternalAppOrStore) {
      void window.OmarvioDesktop.launchExternalAppOrStore(deepLink, fallbackWebUrl);
      return true;
    }
    return false;
  },
};
