/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Web UI <-> Native Android Chromium Bridge
 * Allows a single React/Cloudflare UI codebase to drive the native Android
 * Chromium WebView engine seamlessly with zero duplicate UI maintenance.
 */

import { getSanitizedSearchUrl, getExtendedPrivacyShields, PrivacyFilterSettings } from './adblocker';
import { OMARVIO_APP_VERSION, OMARVIO_VERSION_CODE, OMARVIO_APK_RELEASE_JSON_URL, OMARVIO_PUBLIC_APK_REPO, OMARVIO_PUBLIC_APK_URL } from './version';

export interface OmarvioAndroidBridge {
  openUrl: (url: string, isIncognito?: boolean) => void;
  openIncognitoHome?: () => void;
  goBack?: () => boolean;
  goForward?: () => boolean;
  setSearchEngine?: (engineId: string) => void;
  setDesktopMode?: (enabled: boolean) => void;
  setAdBlockEnabled?: (enabled: boolean) => void;
  setBlockThirdPartyCookies?: (blocked: boolean) => void;
  setHttpsOnly?: (enabled: boolean) => void;
  setPrivacyConfig?: (jsonConfig: string) => void;
  openDownloads?: () => void;
  registerDownload?: (url: string, title: string, category?: string) => void;
  checkAppUpdate?: () => void;
  openNativeSettings?: () => void;
  clearAllData?: () => void;
  setEnergySaver?: (enabled: boolean) => void;
  getAppVersion?: () => string;
  getBlockedCount?: () => number;
  pinToHomeScreen?: (url: string, title: string) => boolean;
  // Extended unified bridge methods (synced via version.ts)
  setThemeMode?: (mode: 'light' | 'dark' | 'oled') => void;
  getTabTrackerReport?: (tabId?: string) => string;
  setFocusConfig?: (jsonConfig: string) => void;
  setChameleonEnabled?: (enabled: boolean) => void;
  setNightFilter?: (enabled: boolean, warmth?: number) => void;
  exportCleanPdf?: (title?: string) => boolean;
  setSplitScreen?: (enabled: boolean, secondUrl?: string) => void;
  openSandboxedTab?: (url: string) => void;
  setDoHMode?: (provider: string) => void;
  setCustomDoH?: (provider: string, customInput: string) => void;
  openNativeQrScanner?: () => void;
  openNativePowerTools?: () => void;
  openNativeLinkClinic?: (url?: string) => void;
  openNativeSiteControls?: () => void;
  setClipboardGuard?: (enabled: boolean) => void;
  openFloatingMiniWindow?: (url: string) => void;
  findInPage?: (query: string, forward?: boolean) => void;
  stopFindInPage?: () => void;
  setSiteControls?: (jsonMap: string) => void;
  setSlowNetLite?: (enabled: boolean) => void;
  setGpuAcceleration?: (enabled: boolean) => void;
  translatePage?: (targetLang: string, scriptCode: string) => void;
  setAutoScrollSpeed?: (speed: number) => void;
  getNativeProcessMetricsJson?: () => string;
  launchExternalAppOrStore?: (deepLink: string, fallbackWebUrl: string) => void;
  invalidateAdblockCache?: () => void;
  resetTrackerStats?: () => void;
  vaultProtect?: (plainText: string) => string;
  vaultUnprotect?: (cipherText: string) => string;
  getActivePageText?: () => string;
  getActiveMediaStreams?: () => string;
  controlActiveMedia?: (optionsJson: string) => void;
  autofillGhostProfile?: (scriptCode: string) => number;
  updateV247Shields?: (json: string) => void;
  setPersona?: (personaId: string) => void;
  clearEphemeralSession?: () => void;
}

export interface OmarvioDesktopState {
  tabs: Array<{
    id: string;
    title: string;
    url: string;
    isSleeping: boolean;
    isIncognito: boolean;
    isSandboxed?: boolean;
  }>;
  activeTabId: string | null;
  activeUrl: string;
  canGoBack: boolean;
  canGoForward: boolean;
  adBlockEnabled: boolean;
  httpsOnlyEnabled: boolean;
  energySaverEnabled: boolean;
  blockedCount: number;
  splitScreenUrl?: string | null;
}

export interface OmarvioDesktopBridge {
  getState: () => Promise<boolean>;
  navigate: (input: string, engineBase?: string) => Promise<void>;
  newTab: (isIncognito?: boolean, options?: { isSandboxed?: boolean; url?: string }) => Promise<void>;
  switchTab: (tabId: string) => Promise<void>;
  closeTab: (tabId: string) => Promise<void>;
  goHome: () => Promise<void>;
  navAction: (action: 'back' | 'forward' | 'reload') => Promise<void>;
  toggleShields: () => Promise<void>;
  toggleEnergySaver: () => Promise<void>;
  setPrivacyConfig?: (jsonConfig: string) => Promise<void>;
  setThemeMode?: (mode: 'light' | 'dark' | 'oled') => Promise<void>;
  setEnergySaver?: (enabled: boolean) => Promise<void>;
  clearBrowsingData?: () => Promise<void>;
  setChromeExpanded?: (expanded: boolean) => Promise<void>;
  setToolbarHeight?: (heightPx: number) => Promise<void>;
  invalidateAdblockCache?: () => Promise<{ ok: boolean }>;
  resetTrackerStats?: () => Promise<{ ok: boolean }>;
  getTabTrackerReport?: (tabId?: string) => Promise<unknown>;
  sleepTab?: (tabId: string) => Promise<void>;
  sleepAllBackgroundTabs?: () => Promise<void>;
  exportCleanPdf?: (title?: string) => Promise<{ ok: boolean; path?: string }>;
  setSplitScreen?: (enabled: boolean, secondUrl?: string) => Promise<void>;
  openFloatingMiniWindow?: (url: string) => Promise<void>;
  installPwaWindow?: (url: string, title?: string) => Promise<boolean>;
  setDoHProvider?: (provider: string) => Promise<void>;
  setFocusConfig?: (jsonConfig: string) => Promise<void>;
  setChameleonEnabled?: (enabled: boolean) => Promise<void>;
  setNightFilter?: (enabled: boolean, warmth?: number) => Promise<void>;
  findInPage?: (query: string, forward?: boolean) => Promise<void>;
  stopFindInPage?: () => Promise<void>;
  onFindResult?: (handler: (res: { activeMatchOrdinal: number; matches: number; finalUpdate?: boolean }) => void) => () => void;
  setSiteControls?: (jsonMap: string) => Promise<void>;
  setSlowNetLite?: (enabled: boolean) => Promise<void>;
  setGpuAcceleration?: (enabled: boolean) => Promise<void>;
  translatePage?: (targetLang: string, scriptCode: string) => Promise<{ ok: boolean }>;
  setAutoScrollSpeed?: (speed: number) => Promise<void>;
  getProcessMetrics?: () => Promise<{ totalWorkingSetMB: number; rendererMB: number; cpuPercent: number; processCount: number } | null>;
  launchExternalAppOrStore?: (deepLink: string, fallbackWebUrl: string) => Promise<void>;
  getActivePageText?: () => Promise<{ title: string; url: string; text: string }>;
  getPageContent?: () => Promise<{ title: string; url: string; text: string }>;
  getActiveMediaStreams?: () => Promise<any[]>;
  controlActiveMedia?: (opts: any) => Promise<boolean>;
  autofillGhostProfile?: (scriptCode: string) => Promise<number>;
  consumePendingDoc?: () => Promise<unknown>;
  onOpenLocalFile?: (handler: (docPayload: unknown) => void) => () => void;
  vaultProtect?: (plainText: string) => Promise<{ ok: boolean; data?: string; backend?: string }>;
  vaultUnprotect?: (cipherText: string) => Promise<{ ok: boolean; data?: string }>;
  updateV247Shields?: (patch: Record<string, boolean>) => Promise<{ ok: boolean }>;
  setPersona?: (personaId: string) => Promise<{ ok: boolean; persona?: string; partition?: string }>;
  clearEphemeralSession?: () => Promise<{ ok: boolean }>;
  onState: (handler: (state: OmarvioDesktopState) => void) => () => void;
}

export interface ApkReleaseStatus {
  version: string;
  versionCode: number;
  directApkUrl: string;
  githubRepo?: string | null;
  hasLocalBinary?: boolean;
  sha256?: string;
}

export interface OmarvioNativeSearchBridge {
  parallelSearchAsync?: (requestId: string, query: string, engine: string, lang: string) => void;
}

declare global {
  interface Window {
    OmarvioAndroid?: OmarvioAndroidBridge;
    OmarvioDesktop?: OmarvioDesktopBridge;
    OmarvioNativeSearch?: OmarvioNativeSearchBridge;
    __omarvioNativeSearchResolve?: (requestId: string, payload: unknown) => void;
    __omarvioOpenLocalDoc?: (docPayload: unknown) => void;
    __omarvioPendingDoc?: unknown;
  }
}

const nativeSearchPending = new Map<string, (payload: unknown) => void>();
let nativeSearchSeq = 0;

function ensureNativeSearchHandlerRegistered(): void {
  if (typeof window === 'undefined') return;
  if (!window.__omarvioNativeSearchResolve) {
    window.__omarvioNativeSearchResolve = (requestId: string, payload: unknown) => {
      const resolver = nativeSearchPending.get(requestId);
      if (resolver) {
        nativeSearchPending.delete(requestId);
        resolver(payload);
      }
    };
  }
}

export function runNativeAndroidParallelSearch<T = unknown>(
  query: string,
  engine: string,
  lang: string,
  timeoutMs = 3200
): Promise<T | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const bridge = window.OmarvioNativeSearch;
  if (!bridge || typeof bridge.parallelSearchAsync !== 'function') {
    return Promise.resolve(null);
  }
  ensureNativeSearchHandlerRegistered();
  const reqId = `ns_${Date.now()}_${++nativeSearchSeq}`;

  return new Promise<T | null>((resolve) => {
    const timer = window.setTimeout(() => {
      nativeSearchPending.delete(reqId);
      resolve(null);
    }, timeoutMs);

    nativeSearchPending.set(reqId, (payload: unknown) => {
      window.clearTimeout(timer);
      resolve((payload as T) ?? null);
    });

    try {
      bridge.parallelSearchAsync?.(reqId, query, engine, lang);
    } catch {
      window.clearTimeout(timer);
      nativeSearchPending.delete(reqId);
      resolve(null);
    }
  });
}

const SHELL_SESSION_KEY = 'omarvio_android_shell_v1';
const DESKTOP_SHELL_SESSION_KEY = 'omarvio_desktop_shell_v1';

export function isAndroidNativeShell(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    OmarvioAndroid?: OmarvioAndroidBridge;
    OmarvioReader?: unknown;
    OmarvioDownloader?: unknown;
  };
  if (
    (win.OmarvioAndroid && typeof win.OmarvioAndroid.openUrl === 'function') ||
    Boolean(win.OmarvioReader) ||
    Boolean(win.OmarvioDownloader)
  ) {
    try {
      sessionStorage.setItem(SHELL_SESSION_KEY, '1');
    } catch {}
    return true;
  }
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('androidShell') === '1') {
      sessionStorage.setItem(SHELL_SESSION_KEY, '1');
      return true;
    }
    return sessionStorage.getItem(SHELL_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function isDesktopNativeShell(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.OmarvioDesktop && typeof window.OmarvioDesktop.navAction === 'function') {
    try {
      sessionStorage.setItem(DESKTOP_SHELL_SESSION_KEY, '1');
    } catch {}
    return true;
  }
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('desktopShell') === '1') {
      sessionStorage.setItem(DESKTOP_SHELL_SESSION_KEY, '1');
      return true;
    }
    return sessionStorage.getItem(DESKTOP_SHELL_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function navigateInNativeDesktop(rawUrl: string): boolean {
  if (typeof window === 'undefined' || !window.OmarvioDesktop?.navigate) return false;
  const resolved = resolveNavigableUrl(rawUrl);
  if (!resolved) return false;
  try {
    void window.OmarvioDesktop.navigate(resolved);
    return true;
  } catch {
    return false;
  }
}

export function navDesktopBack(): boolean {
  if (typeof window === 'undefined' || !window.OmarvioDesktop?.navAction) return false;
  try {
    void window.OmarvioDesktop.navAction('back');
    return true;
  } catch {
    return false;
  }
}

export function navDesktopForward(): boolean {
  if (typeof window === 'undefined' || !window.OmarvioDesktop?.navAction) return false;
  try {
    void window.OmarvioDesktop.navAction('forward');
    return true;
  } catch {
    return false;
  }
}

export function goDesktopHome(): boolean {
  if (typeof window === 'undefined' || !window.OmarvioDesktop?.goHome) return false;
  try {
    void window.OmarvioDesktop.goHome();
    return true;
  } catch {
    return false;
  }
}

export function getNativeAndroidVersion(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.OmarvioAndroid?.getAppVersion?.() || null;
  } catch {
    return null;
  }
}

export function isEmbeddedAndroidWebView(): boolean {
  if (typeof window === 'undefined') return false;
  if (isAndroidNativeShell()) return true;
  try {
    const host = window.location.hostname?.toLowerCase() || '';
    if (host === 'appassets.androidplatform.net' || window.location.protocol === 'file:') {
      return true;
    }
    const ua = navigator.userAgent || '';
    return /\bwv\b/i.test(ua) || (/Android/i.test(ua) && /Version\/[\d.]+/i.test(ua));
  } catch {
    return false;
  }
}

function isUnsafeNavigationScheme(rawUrl: string): boolean {
  return /^\s*(javascript|vbscript|data:text\/html)/i.test(rawUrl);
}

export function shouldReplaceWebViewHistory(resolvedUrl: string, explicitReplace?: boolean): boolean {
  if (typeof explicitReplace === 'boolean') {
    return explicitReplace;
  }
  if (typeof window === 'undefined') return true;
  if (isEmbeddedAndroidWebView() || isAndroidNativeShell() || isDesktopNativeShell()) {
    return true;
  }
  try {
    const currentHref = window.location.href || '';
    if (
      !currentHref ||
      currentHref === 'about:blank' ||
      currentHref.startsWith('https://appassets.androidplatform.net') ||
      currentHref.startsWith('file://') ||
      resolvedUrl === currentHref
    ) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

export function navigateWebViewUrl(
  rawUrl: string,
  options: { isIncognito?: boolean; replace?: boolean } = {}
): boolean {
  if (typeof window === 'undefined') return false;
  if (!rawUrl || isUnsafeNavigationScheme(rawUrl)) return false;

  const resolved = resolveNavigableUrl(rawUrl);
  if (!resolved || isUnsafeNavigationScheme(resolved)) return false;

  if (isAndroidNativeShell() && openUrlInNativeAndroid(resolved, Boolean(options.isIncognito))) {
    return true;
  }
  if (isDesktopNativeShell() && navigateInNativeDesktop(resolved)) {
    return true;
  }

  try {
    if (shouldReplaceWebViewHistory(resolved, options.replace)) {
      window.location.replace(resolved);
    } else {
      window.location.assign(resolved);
    }
    return true;
  } catch {
    try {
      window.location.replace(resolved);
      return true;
    } catch {
      return false;
    }
  }
}

export function resolveNavigableUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || isUnsafeNavigationScheme(trimmed)) return '';
  if (trimmed.startsWith('search:omarvio:')) {
    const q = trimmed.slice('search:omarvio:'.length);
    return `https://omarvio-browser.pages.dev/?smartSearch=${q}&androidShell=1`;
  }
  if (trimmed.startsWith('search:ai:')) {
    return getSanitizedSearchUrl(trimmed.slice('search:ai:'.length), 'google');
  }
  if (trimmed.startsWith('ai:search:')) {
    return getSanitizedSearchUrl(trimmed.slice('ai:search:'.length), 'google');
  }
  if (trimmed.startsWith('search:')) {
    const engine = (typeof localStorage !== 'undefined' && localStorage.getItem('omarvio_search_engine')) || 'omarvio';
    const q = trimmed.slice('search:'.length);
    if (engine === 'omarvio' || engine === 'smart') {
      return `https://omarvio-browser.pages.dev/?smartSearch=${encodeURIComponent(q)}&androidShell=1`;
    }
    return getSanitizedSearchUrl(q, engine);
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  const engine = (typeof localStorage !== 'undefined' && localStorage.getItem('omarvio_search_engine')) || 'omarvio';
  if (engine === 'omarvio' || engine === 'smart') {
    return `https://omarvio-browser.pages.dev/?smartSearch=${encodeURIComponent(trimmed)}&androidShell=1`;
  }
  return getSanitizedSearchUrl(trimmed, engine);
}

export function openUrlInNativeAndroid(rawUrl: string, isIncognito = false): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = window.OmarvioAndroid;
  if (!bridge || typeof bridge.openUrl !== 'function') return false;
  const resolved = resolveNavigableUrl(rawUrl);
  if (!resolved) return false;
  try {
    bridge.openUrl(resolved, isIncognito);
    return true;
  } catch {
    return false;
  }
}

export function syncSearchEngineWithAndroid(engineId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.setSearchEngine?.(engineId);
  } catch {}
}

export function syncDesktopModeWithAndroid(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.setDesktopMode?.(enabled);
  } catch {}
}

export function syncAdBlockWithAndroid(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.setAdBlockEnabled?.(enabled);
  } catch {}
}

function buildUnifiedPrivacyPayload(settings: PrivacyFilterSettings): string {
  const extended = getExtendedPrivacyShields();
  return JSON.stringify({
    ...settings,
    ...extended,
    blockThirdPartyCookies:
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('omarvio_block_third_party_cookies') !== 'false'
        : true,
  });
}

export function syncPrivacyConfigWithDesktop(settings: PrivacyFilterSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioDesktop?.setPrivacyConfig?.(buildUnifiedPrivacyPayload(settings));
  } catch {}
}

export function syncPrivacyConfigWithAndroid(settings: PrivacyFilterSettings): void {
  if (typeof window === 'undefined') return;
  const payload = buildUnifiedPrivacyPayload(settings);
  try {
    window.OmarvioAndroid?.setAdBlockEnabled?.(
      settings.aggressiveTrackerBlocking || settings.adsFiltering
    );
    window.OmarvioAndroid?.setHttpsOnly?.(settings.httpsOnlyMode);
    window.OmarvioAndroid?.setPrivacyConfig?.(payload);
  } catch {}
  syncPrivacyConfigWithDesktop(settings);
}

export function syncThirdPartyCookieBlockWithAndroid(blocked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.setBlockThirdPartyCookies?.(blocked);
  } catch {}
}

export function openAndroidDownloadsHub(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.OmarvioAndroid?.openDownloads === 'function') {
      window.OmarvioAndroid.openDownloads();
      return true;
    }
  } catch {}
  return false;
}

export function registerDownloadInAndroid(url: string, title: string, category = 'doc'): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.OmarvioAndroid?.registerDownload === 'function') {
      window.OmarvioAndroid.registerDownload(url, title, category);
      return true;
    }
  } catch {}
  return false;
}

export function triggerAndroidAppUpdateCheck(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.OmarvioAndroid?.checkAppUpdate === 'function') {
      window.OmarvioAndroid.checkAppUpdate();
      return true;
    }
  } catch {}
  return false;
}

export function openNativeAndroidSettings(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.OmarvioAndroid?.openNativeSettings === 'function') {
      window.OmarvioAndroid.openNativeSettings();
      return true;
    }
  } catch {}
  return false;
}

export function clearNativeDesktopBrowsingData(): void {
  if (typeof window === 'undefined') return;
  try {
    void window.OmarvioDesktop?.clearBrowsingData?.();
  } catch {}
}

export function clearNativeAndroidBrowsingData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.clearAllData?.();
  } catch {}
  clearNativeDesktopBrowsingData();
}

export function syncEnergySaverWithDesktop(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    void window.OmarvioDesktop?.setEnergySaver?.(enabled);
  } catch {}
}

export function syncEnergySaverWithAndroid(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.setEnergySaver?.(enabled);
  } catch {}
  syncEnergySaverWithDesktop(enabled);
}

export function pinWebsiteToAndroidHomeScreen(url: string, title: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.OmarvioAndroid?.pinToHomeScreen === 'function') {
      return Boolean(window.OmarvioAndroid.pinToHomeScreen(url, title));
    }
  } catch {}
  return false;
}

const DEFAULT_GITHUB_APK_URL = OMARVIO_PUBLIC_APK_URL;
const GITHUB_RAW_RELEASE_URL = OMARVIO_APK_RELEASE_JSON_URL;

function parseReleaseManifest(data: any, hasLocalBinary = false): ApkReleaseStatus | null {
  if (!data || !data.version) return null;
  const repo = data.githubRepo ?? data.repo ?? OMARVIO_PUBLIC_APK_REPO;
  const resolvedDirectUrl =
    String(data.directApkUrl || data.apkUrl || '').trim() ||
    `https://github.com/${repo}/releases/latest/download/omarvio-browser.apk` ||
    DEFAULT_GITHUB_APK_URL;
  return {
    version: String(data.version || OMARVIO_APP_VERSION),
    versionCode: Number(data.versionCode || 0),
    directApkUrl: resolvedDirectUrl,
    githubRepo: repo,
    hasLocalBinary,
    sha256: data.sha256 ? String(data.sha256) : undefined,
  };
}

export async function fetchLiveApkReleaseStatus(): Promise<ApkReleaseStatus | null> {
  if (typeof window === 'undefined') return null;
  const ts = Date.now();

  // 1. GitHub Raw CDN (live cross-repo latest without hitting Cloudflare Worker quota)
  try {
    const rawRes = await fetch(`${GITHUB_RAW_RELEASE_URL}?t=${ts}`, { cache: 'no-store' });
    if (rawRes.ok) {
      const parsed = parseReleaseManifest(await rawRes.json(), false);
      if (parsed) return parsed;
    }
  } catch {}

  // 2. Static offline/Pages asset (./apk-release.json - 0 Worker invocations)
  try {
    const staticRes = await fetch(`./apk-release.json?t=${ts}`, { cache: 'no-store' });
    if (staticRes.ok) {
      const parsed = parseReleaseManifest(await staticRes.json(), false);
      if (parsed) return parsed;
    }
  } catch {}

  // 3. GitHub Releases REST API fallback (Zero-Server, works directly from client)
  try {
    const res = await fetch(`https://api.github.com/repos/${OMARVIO_PUBLIC_APK_REPO}/releases/latest`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const release = await res.json();
      const tag = String(release?.tag_name || '').replace(/^v/i, '');
      const apkAsset = Array.isArray(release?.assets)
        ? release.assets.find((a: any) => typeof a?.name === 'string' && a.name.endsWith('.apk'))
        : null;
      if (tag) {
        return {
          version: tag,
          versionCode: OMARVIO_VERSION_CODE,
          directApkUrl: apkAsset?.browser_download_url || DEFAULT_GITHUB_APK_URL,
          githubRepo: OMARVIO_PUBLIC_APK_REPO,
          hasLocalBinary: false,
        };
      }
    }
  } catch {}

  return null;
}

