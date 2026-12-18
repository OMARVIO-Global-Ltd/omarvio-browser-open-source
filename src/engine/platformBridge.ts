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
import type { FocusModeConfig, MediaControlOptions } from './contentScripts';
import {
  buildGhostAutofillScript,
  type DoHProviderId,
  type GhostProfile,
} from './microTools';
import type { DetectedMedia } from './mediaSaver';
import { buildStandaloneTranslateScript } from './translator';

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
    hasNativeDoH: platform !== 'web',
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

  stopFindInPage(): void {
    try {
      window.OmarvioAndroid?.stopFindInPage?.();
    } catch {}
    try {
      void window.OmarvioDesktop?.stopFindInPage?.();
    } catch {}
  },

  setSiteControls(jsonMap: string): void {
    try {
      window.OmarvioAndroid?.setSiteControls?.(jsonMap);
    } catch {}
    try {
      void window.OmarvioDesktop?.setSiteControls?.(jsonMap);
    } catch {}
  },

  setSlowNetLite(enabled: boolean): void {
    try {
      window.OmarvioAndroid?.setSlowNetLite?.(enabled);
    } catch {}
    try {
      void window.OmarvioDesktop?.setSlowNetLite?.(enabled);
    } catch {}
  },

  setGpuAcceleration(enabled: boolean): void {
    try {
      window.OmarvioAndroid?.setGpuAcceleration?.(enabled);
    } catch {}
    try {
      void window.OmarvioDesktop?.setGpuAcceleration?.(enabled);
    } catch {}
  },

  translatePage(targetLang: string): boolean {
    const platform = detectRuntimePlatform();
    if (platform === 'web') return false;
    const scriptCode = buildStandaloneTranslateScript(targetLang);
    if (platform === 'desktop' && window.OmarvioDesktop?.translatePage) {
      void window.OmarvioDesktop.translatePage(targetLang, scriptCode);
      return true;
    }
    if (platform === 'android' && window.OmarvioAndroid?.translatePage) {
      window.OmarvioAndroid.translatePage(targetLang, scriptCode);
      return true;
    }
    return false;
  },

  setAutoScrollSpeed(speed: number): void {
    const cleanSpeed = Math.max(0, Math.min(300, Math.round(Number(speed) || 0)));
    try {
      window.OmarvioAndroid?.setAutoScrollSpeed?.(cleanSpeed);
    } catch {}
    try {
      void window.OmarvioDesktop?.setAutoScrollSpeed?.(cleanSpeed);
    } catch {}
  },

  async getProcessMetrics(): Promise<{
    source: OmarvioRuntimePlatform;
    totalRssMB: number;
    rendererMB: number;
    cpuPercent: number;
    batteryPercent: number | null;
    batteryCharging: boolean | null;
  } | null> {
    const platform = detectRuntimePlatform();
    if (platform === 'desktop' && window.OmarvioDesktop?.getProcessMetrics) {
      try {
        const res = await window.OmarvioDesktop.getProcessMetrics();
        if (res && typeof res.totalWorkingSetMB === 'number') {
          return {
            source: 'desktop',
            totalRssMB: res.totalWorkingSetMB,
            rendererMB: res.rendererMB || 0,
            cpuPercent: res.cpuPercent || 0,
            batteryPercent: null,
            batteryCharging: null,
          };
        }
      } catch {}
    }
    if (platform === 'android' && window.OmarvioAndroid?.getNativeProcessMetricsJson) {
      try {
        const raw = window.OmarvioAndroid.getNativeProcessMetricsJson();
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            source: 'android',
            totalRssMB: Number(parsed.totalPssMB || 0),
            rendererMB: Number(parsed.webViewPssMB || parsed.totalPssMB || 0),
            cpuPercent: Number(parsed.cpuPercent || 0),
            batteryPercent: typeof parsed.batteryPercent === 'number' ? parsed.batteryPercent : null,
            batteryCharging: typeof parsed.batteryCharging === 'boolean' ? parsed.batteryCharging : null,
          };
        }
      } catch {}
    }
    return null;
  },

  clearAllData(): void {
    clearNativeAndroidBrowsingData();
  },

  resetTrackerStats(): void {
    try {
      window.OmarvioAndroid?.resetTrackerStats?.();
    } catch {}
    try {
      void window.OmarvioDesktop?.resetTrackerStats?.();
    } catch {}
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

  async getActivePageText(): Promise<string> {
    const platform = detectRuntimePlatform();
    if (platform === 'android' && typeof window.OmarvioAndroid?.getActivePageText === 'function') {
      try {
        return String(window.OmarvioAndroid.getActivePageText() || '');
      } catch {}
    }
    if (platform === 'desktop' && typeof window.OmarvioDesktop?.getPageContent === 'function') {
      try {
        const res = await window.OmarvioDesktop.getPageContent();
        if (res && typeof res.text === 'string' && res.text.trim()) {
          return res.text.trim();
        }
      } catch {}
    }
    if (typeof window !== 'undefined') {
      return await new Promise<string>((resolve) => {
        const requestId = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        let done = false;
        const onRes = (ev: Event) => {
          const detail = (ev as CustomEvent)?.detail;
          if (!detail || detail.requestId !== requestId || done) return;
          done = true;
          window.removeEventListener('omarvio-bridge-response', onRes);
          resolve(typeof detail.payload === 'string' ? detail.payload : '');
        };
        window.addEventListener('omarvio-bridge-response', onRes);
        window.dispatchEvent(
          new CustomEvent('omarvio-bridge-request', { detail: { requestId, cmd: 'get_page_text' } })
        );
        window.setTimeout(() => {
          if (!done) {
            done = true;
            window.removeEventListener('omarvio-bridge-response', onRes);
            resolve('');
          }
        }, 1800);
      });
    }
    return '';
  },

  async getActiveMediaStreams(): Promise<DetectedMedia[]> {
    const platform = detectRuntimePlatform();
    if (platform === 'android' && typeof window.OmarvioAndroid?.getActiveMediaStreams === 'function') {
      try {
        const raw = window.OmarvioAndroid.getActiveMediaStreams();
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    if (platform === 'desktop' && typeof window.OmarvioDesktop?.getActiveMediaStreams === 'function') {
      try {
        const res = await window.OmarvioDesktop.getActiveMediaStreams();
        if (Array.isArray(res)) return res;
      } catch {}
    }
    if (typeof window !== 'undefined') {
      return await new Promise<DetectedMedia[]>((resolve) => {
        const requestId = `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        let done = false;
        const onRes = (ev: Event) => {
          const detail = (ev as CustomEvent)?.detail;
          if (!detail || detail.requestId !== requestId || done) return;
          done = true;
          window.removeEventListener('omarvio-bridge-response', onRes);
          resolve(Array.isArray(detail.payload) ? detail.payload : []);
        };
        window.addEventListener('omarvio-bridge-response', onRes);
        window.dispatchEvent(
          new CustomEvent('omarvio-bridge-request', { detail: { requestId, cmd: 'get_media_streams' } })
        );
        window.setTimeout(() => {
          if (!done) {
            done = true;
            window.removeEventListener('omarvio-bridge-response', onRes);
            resolve([]);
          }
        }, 1200);
      });
    }
    return [];
  },

  controlActiveMedia(opts: MediaControlOptions): void {
    const platform = detectRuntimePlatform();
    const json = JSON.stringify(opts);
    if (platform === 'android' && typeof window.OmarvioAndroid?.controlActiveMedia === 'function') {
      try {
        window.OmarvioAndroid.controlActiveMedia(json);
      } catch {}
      return;
    }
    if (platform === 'desktop' && typeof window.OmarvioDesktop?.controlActiveMedia === 'function') {
      try {
        void window.OmarvioDesktop.controlActiveMedia(opts);
      } catch {}
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('omarvio-media-control', { detail: opts }));
    }
  },

  async autofillGhostProfile(profile: GhostProfile): Promise<number> {
    const platform = detectRuntimePlatform();
    const scriptCode = buildGhostAutofillScript(profile);
    if (platform === 'android' && typeof window.OmarvioAndroid?.autofillGhostProfile === 'function') {
      try {
        return Number(window.OmarvioAndroid.autofillGhostProfile(scriptCode) || 0);
      } catch {
        return 0;
      }
    }
    if (platform === 'desktop' && typeof window.OmarvioDesktop?.autofillGhostProfile === 'function') {
      try {
        const count = await window.OmarvioDesktop.autofillGhostProfile(scriptCode);
        return Number(count || 0);
      } catch {
        return 0;
      }
    }
    if (typeof window !== 'undefined') {
      return await new Promise<number>((resolve) => {
        const requestId = `ghost-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        let done = false;
        const onRes = (ev: Event) => {
          const detail = (ev as CustomEvent)?.detail;
          if (!detail || detail.requestId !== requestId || done) return;
          done = true;
          window.removeEventListener('omarvio-bridge-response', onRes);
          resolve(Number(detail.payload || 0));
        };
        window.addEventListener('omarvio-bridge-response', onRes);
        window.dispatchEvent(
          new CustomEvent('omarvio-bridge-request', {
            detail: { requestId, cmd: 'ghost_autofill', profile, scriptCode },
          })
        );
        window.setTimeout(() => {
          if (!done) {
            done = true;
            window.removeEventListener('omarvio-bridge-response', onRes);
            resolve(0);
          }
        }, 1500);
      });
    }
    return 0;
  },
};
