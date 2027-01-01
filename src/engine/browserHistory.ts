/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Unified Cross-Platform BrowserHistory Manager
 * Single authoritative session history, redirect-trap skipping, sentinel anchor,
 * and native Android/Desktop bridge dispatcher shared across:
 *   1. Web & PWA runtime (App.tsx, BrowserFrame, NavigationBar, ChromeMenuDropdown)
 *   2. Android Native/Hybrid WebView shell (window.OmarvioAndroid & __omarvioHandleBack)
 *   3. Windows/Linux Desktop Electron shell (window.OmarvioDesktop)
 */

import { useEffect, useRef } from 'react';
import type { Tab } from '../types/browser';
import { addBrowsingHistory } from './history';
import {
  isAndroidNativeShell,
  isDesktopNativeShell,
  navDesktopBack,
  navDesktopForward,
  goDesktopHome,
} from './nativeBridge';

export type RuntimeShell = 'desktop' | 'android' | 'pwa';

export interface BrowserHistorySnapshot {
  tabId: string;
  url: string;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  hasOpenOverlay: boolean;
  runtimeShell: RuntimeShell;
}

export interface BrowserHistoryStepBackContext {
  hasOpenOverlay: boolean;
  closeTopOverlay: () => boolean;
  activeTab: Tab | undefined;
  closeReadingMode: (tabId: string) => void;
  goBack: () => boolean;
}

export type TitleResolver = (url: string, isIncognito?: boolean) => string;

interface RegisteredHandlers {
  onBack?: () => void;
  onForward?: () => void;
  onGoHome?: () => void;
}

const DEFAULT_SNAPSHOT: BrowserHistorySnapshot = {
  tabId: '',
  url: '',
  title: 'New Tab',
  canGoBack: false,
  canGoForward: false,
  isLoading: false,
  hasOpenOverlay: false,
  runtimeShell: 'pwa',
};

let currentSnapshot: BrowserHistorySnapshot = { ...DEFAULT_SNAPSHOT };
const snapshotListeners = new Set<(snapshot: BrowserHistorySnapshot) => void>();
const registeredHandlers: RegisteredHandlers = {};

interface BackLayerEntry {
  id: string;
  onBack: () => boolean | void;
}

const backLayerStack: BackLayerEntry[] = [];
let backLayerCounter = 0;
let historyGuardSeq = 0;
let lastUserGestureTs = 0;

function hasRecentUserActivation(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const ua = (navigator as Navigator & { userActivation?: { isActive?: boolean } }).userActivation;
    if (ua?.isActive) return true;
  } catch {}
  return Date.now() - lastUserGestureTs < 1200;
}

export function getBackLayerCount(): number {
  return backLayerStack.length;
}

export function hasBackLayers(): boolean {
  return backLayerStack.length > 0;
}

export function registerBackLayer(id: string, onBack: () => boolean | void): () => void {
  const idxExisting = backLayerStack.findIndex((entry) => entry.id === id);
  if (idxExisting !== -1) {
    backLayerStack.splice(idxExisting, 1);
  }
  backLayerStack.push({ id, onBack });
  armHistoryGuard(true);

  return () => {
    const idx = backLayerStack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      backLayerStack.splice(idx, 1);
    }
  };
}

export function popTopBackLayer(): boolean {
  while (backLayerStack.length > 0) {
    const top = backLayerStack.pop();
    if (!top) continue;
    try {
      const result = top.onBack();
      if (result !== false) {
        return true;
      }
    } catch {
      return true;
    }
  }
  return false;
}

/**
 * React hook that registers a component's local modal, menu, lightbox, or sub-view
 * on the LIFO Back stack so phone hardware/gesture Back closes the innermost layer first.
 */
export function useBackLayer(
  isActive: boolean,
  onBack: () => boolean | void,
  idPrefix = 'layer'
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const layerIdRef = useRef<string>('');
  if (!layerIdRef.current) {
    layerIdRef.current = `${idPrefix}-${++backLayerCounter}`;
  }

  useEffect(() => {
    if (!isActive) return;
    return registerBackLayer(layerIdRef.current, () => onBackRef.current());
  }, [isActive]);
}

/**
 * Returns active host runtime ('desktop' | 'android' | 'pwa').
 */
export function getRuntimeShell(): RuntimeShell {
  if (isDesktopNativeShell()) return 'desktop';
  if (isAndroidNativeShell()) return 'android';
  return 'pwa';
}

/**
 * Canonicalizes URL keys for safe consecutive deduplication.
 */
export function normalizeUrlKey(raw: string): string {
  if (!raw || raw === 'about:blank') return '';
  try {
    const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    let pathname = parsed.pathname || '/';
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return raw.trim().replace(/\/+$/, '');
  }
}

/**
 * Identifies transient redirect/interstitial URLs that trap Back navigation
 * (mirroring Android WebBackNavigationManager.kt and Desktop main.cjs).
 */
export function isSkippableHistoryUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower === 'about:blank' || lower.startsWith('data:text/html') || lower.startsWith('javascript:')) {
    return true;
  }
  if (lower.includes('/url?q=') || lower.includes('/url?url=')) return true;
  if (lower.includes('duckduckgo.com/l/?') || lower.includes('duckduckgo.com/y.js') || lower.includes('uddg=')) {
    return true;
  }
  if (lower.includes('bing.com/ck/a') || lower.includes('bing.com/aclick')) return true;
  if (lower.includes('facebook.com/l.php') || lower.includes('facebook.com/flx/warn')) return true;
  if (lower.includes('google.com/httpservice/retry')) return true;
  return false;
}

/**
 * Computes consistent Back/Forward capabilities for a tab, ignoring transient redirect traps.
 */
export function getTabNavigationState(tab?: Tab | null): {
  canGoBack: boolean;
  canGoForward: boolean;
} {
  if (!tab) return { canGoBack: false, canGoForward: false };

  const history = Array.isArray(tab.history) ? tab.history : [''];
  const idx = typeof tab.historyIndex === 'number' ? tab.historyIndex : 0;

  let hasBackwardEntry = false;
  for (let i = idx - 1; i >= 0; i--) {
    if (!isSkippableHistoryUrl(history[i])) {
      hasBackwardEntry = true;
      break;
    }
  }
  const canGoBack = hasBackwardEntry || Boolean(tab.url);

  let canGoForward = false;
  for (let i = idx + 1; i < history.length; i++) {
    if (!isSkippableHistoryUrl(history[i])) {
      canGoForward = true;
      break;
    }
  }

  return { canGoBack, canGoForward };
}

/**
 * Records a clean navigation step on a tab, filtering skippable redirect traps,
 * avoiding consecutive duplicates, truncating stale forward branch entries,
 * and persisting non-incognito visits.
 */
export function recordNavigation(
  tab: Tab,
  rawUrl: string,
  resolveTitle: TitleResolver,
  options?: { isLoading?: boolean; fromFrame?: boolean; skipHistoryPersist?: boolean }
): Tab {
  const targetUrl = (rawUrl || '').trim();

  if (targetUrl && isSkippableHistoryUrl(targetUrl)) {
    return tab;
  }

  if (targetUrl && !tab.isIncognito && !options?.skipHistoryPersist) {
    addBrowsingHistory(targetUrl);
  }

  const baseHistory =
    Array.isArray(tab.history) && tab.history.length > 0 ? tab.history : [tab.url || ''];
  const currentIndex =
    typeof tab.historyIndex === 'number' && tab.historyIndex >= 0
      ? Math.min(tab.historyIndex, baseHistory.length - 1)
      : baseHistory.length - 1;

  if (targetUrl && normalizeUrlKey(tab.url) === normalizeUrlKey(targetUrl)) {
    if (options?.fromFrame) {
      return tab;
    }
    return {
      ...tab,
      isLoading: options?.isLoading ?? Boolean(targetUrl),
      isReadingMode: false,
      isSleeping: false,
    };
  }

  if (!targetUrl && !tab.url) {
    return {
      ...tab,
      url: '',
      title: tab.isIncognito ? 'Incognito Tab' : 'New Tab',
      isLoading: false,
      isReadingMode: false,
      isSleeping: false,
    };
  }

  const branch = baseHistory.slice(0, currentIndex + 1).filter((entry) => !isSkippableHistoryUrl(entry));
  if (branch.length === 0) {
    branch.push('');
  }

  const lastEntry = branch[branch.length - 1];
  const isDuplicateTail =
    targetUrl === ''
      ? lastEntry === ''
      : lastEntry !== '' && normalizeUrlKey(lastEntry) === normalizeUrlKey(targetUrl);

  if (!isDuplicateTail) {
    branch.push(targetUrl);
  }

  const newIndex = branch.length - 1;
  return {
    ...tab,
    url: targetUrl,
    title: targetUrl
      ? resolveTitle(targetUrl, tab.isIncognito)
      : tab.isIncognito
      ? 'Incognito Tab'
      : 'New Tab',
    history: branch,
    historyIndex: newIndex,
    canGoBack: newIndex > 0 || Boolean(targetUrl),
    canGoForward: false,
    isLoading: options?.isLoading ?? (options?.fromFrame ? false : Boolean(targetUrl)),
    isReadingMode: options?.fromFrame ? tab.isReadingMode : false,
    isSleeping: false,
  };
}

/**
 * Navigates backward inside a tab while skipping transient redirects.
 * When at the first page of a tab, steps cleanly back to OMARVIO Home ('')
 * instead of abandoning the browser session.
 */
export function goBackInTab(
  tab: Tab,
  resolveTitle: TitleResolver
): {
  updatedTab: Tab;
  moved: boolean;
  returnedHome: boolean;
  targetUrl: string;
} {
  const history = Array.isArray(tab.history) && tab.history.length > 0 ? tab.history : [tab.url || ''];
  const currentIndex =
    typeof tab.historyIndex === 'number'
      ? Math.min(Math.max(tab.historyIndex, 0), history.length - 1)
      : history.length - 1;

  const currentNorm = normalizeUrlKey(tab.url);
  let targetIdx = currentIndex - 1;
  while (targetIdx >= 0) {
    const candidate = history[targetIdx] ?? '';
    if (isSkippableHistoryUrl(candidate)) {
      targetIdx--;
      continue;
    }
    if (candidate && currentNorm && normalizeUrlKey(candidate) === currentNorm) {
      targetIdx--;
      continue;
    }
    break;
  }

  if (targetIdx >= 0) {
    const prevUrl = history[targetIdx] ?? '';
    const hasEarlierBack =
      targetIdx > 0 && history.slice(0, targetIdx).some((u) => !isSkippableHistoryUrl(u));
    const canBack = hasEarlierBack || Boolean(prevUrl);
    const returnedHome = prevUrl === '';

    dispatchNativeBack(returnedHome);

    return {
      updatedTab: {
        ...tab,
        url: prevUrl,
        title: prevUrl
          ? resolveTitle(prevUrl, tab.isIncognito)
          : tab.isIncognito
          ? 'Incognito Tab'
          : 'New Tab',
        history,
        historyIndex: targetIdx,
        canGoBack: canBack,
        canGoForward: true,
        isLoading: Boolean(prevUrl),
        isReadingMode: false,
        isSleeping: false,
      },
      moved: true,
      returnedHome,
      targetUrl: prevUrl,
    };
  }

  // At root of tab history with an active webpage -> step back safely to OMARVIO Home
  if (tab.url) {
    const nextHistory = history[0] === '' ? history : ['', ...history];
    dispatchNativeBack(true);

    return {
      updatedTab: {
        ...tab,
        url: '',
        title: tab.isIncognito ? 'Incognito Tab' : 'New Tab',
        history: nextHistory,
        historyIndex: 0,
        canGoBack: false,
        canGoForward: nextHistory.length > 1,
        isLoading: false,
        isReadingMode: false,
        isSleeping: false,
      },
      moved: true,
      returnedHome: true,
      targetUrl: '',
    };
  }

  return {
    updatedTab: tab,
    moved: false,
    returnedHome: false,
    targetUrl: tab.url,
  };
}

/**
 * Navigates forward inside a tab while skipping transient redirects.
 */
export function goForwardInTab(
  tab: Tab,
  resolveTitle: TitleResolver
): {
  updatedTab: Tab;
  moved: boolean;
  targetUrl: string;
} {
  const history = Array.isArray(tab.history) && tab.history.length > 0 ? tab.history : [tab.url || ''];
  const currentIndex =
    typeof tab.historyIndex === 'number'
      ? Math.min(Math.max(tab.historyIndex, 0), history.length - 1)
      : history.length - 1;

  const currentNorm = normalizeUrlKey(tab.url);
  let targetIdx = currentIndex + 1;
  while (targetIdx < history.length) {
    const candidate = history[targetIdx] ?? '';
    if (isSkippableHistoryUrl(candidate)) {
      targetIdx++;
      continue;
    }
    if (candidate && currentNorm && normalizeUrlKey(candidate) === currentNorm) {
      targetIdx++;
      continue;
    }
    break;
  }

  if (targetIdx < history.length) {
    const nextUrl = history[targetIdx] ?? '';
    const hasFurtherForward = history
      .slice(targetIdx + 1)
      .some((u) => !isSkippableHistoryUrl(u));

    dispatchNativeForward();

    return {
      updatedTab: {
        ...tab,
        url: nextUrl,
        title: nextUrl
          ? resolveTitle(nextUrl, tab.isIncognito)
          : tab.isIncognito
          ? 'Incognito Tab'
          : 'New Tab',
        history,
        historyIndex: targetIdx,
        canGoBack: true,
        canGoForward: hasFurtherForward,
        isLoading: Boolean(nextUrl),
        isReadingMode: false,
        isSleeping: false,
      },
      moved: true,
      targetUrl: nextUrl,
    };
  }

  return {
    updatedTab: tab,
    moved: false,
    targetUrl: tab.url,
  };
}

function dispatchNativeBack(returnedHome: boolean): void {
  if (typeof window === 'undefined') return;
  if (isDesktopNativeShell()) {
    if (returnedHome) {
      goDesktopHome();
    } else {
      navDesktopBack();
    }
  }
  if (isAndroidNativeShell() && typeof window.OmarvioAndroid?.goBack === 'function') {
    try {
      window.OmarvioAndroid.goBack();
    } catch {}
  }
}

function dispatchNativeForward(): void {
  if (typeof window === 'undefined') return;
  if (isDesktopNativeShell()) {
    navDesktopForward();
  }
  if (isAndroidNativeShell() && typeof window.OmarvioAndroid?.goForward === 'function') {
    try {
      window.OmarvioAndroid.goForward();
    } catch {}
  }
}

/**
 * Deterministic Back step-down shared by PWA popstate, Android MainActivity,
 * and Desktop shells: child back-layers -> App overlays -> Reader Mode -> tab history -> Home ('handled' vs 'at_home').
 */
export function stepBack(ctx: BrowserHistoryStepBackContext): 'handled' | 'at_home' {
  if (popTopBackLayer()) {
    return 'handled';
  }
  if (ctx.hasOpenOverlay && ctx.closeTopOverlay()) {
    return 'handled';
  }
  if (ctx.activeTab?.isReadingMode) {
    ctx.closeReadingMode(ctx.activeTab.id);
    return 'handled';
  }
  if (ctx.activeTab && (ctx.activeTab.historyIndex > 0 || Boolean(ctx.activeTab.url))) {
    return ctx.goBack() ? 'handled' : 'at_home';
  }
  return 'at_home';
}

/**
 * Pushes a user-activated sentinel layer whenever a view/modal/navigation opens
 * so Chromium's History Manipulation Intervention does not skip consecutive Back presses.
 */
export function armHistoryGuard(forcePushIfActivated = false): void {
  if (typeof window === 'undefined') return;
  try {
    const state = window.history.state as { omarvioGuard?: string; seq?: number } | null;
    if (!state || !state.omarvioGuard) {
      window.history.replaceState({ omarvioGuard: 'root', seq: 0, time: Date.now() }, '');
      historyGuardSeq = Math.max(historyGuardSeq, 1);
      window.history.pushState({ omarvioGuard: 'sentinel', seq: historyGuardSeq, time: Date.now() }, '');
      return;
    }

    const currentSeq = typeof state.seq === 'number' ? state.seq : 0;
    if (state.omarvioGuard !== 'sentinel') {
      historyGuardSeq = Math.max(historyGuardSeq + 1, 1);
      window.history.pushState({ omarvioGuard: 'sentinel', seq: historyGuardSeq, time: Date.now() }, '');
      return;
    }

    // When a new UI layer or navigation opens during a genuine user gesture, push a dedicated
    // user-activated entry (capped cleanly) so pressing Back multiple times in a row works seamlessly.
    if (forcePushIfActivated && hasRecentUserActivation() && currentSeq < 12) {
      historyGuardSeq = currentSeq + 1;
      window.history.pushState({ omarvioGuard: 'sentinel', seq: historyGuardSeq, time: Date.now() }, '');
    }
  } catch {}
}

/**
 * Maintains a single non-duplicating history sentinel anchor so OS/browser Back
 * events are intercepted cleanly without exiting the active browser workspace.
 */
export function syncSentinel(shouldGuard = true): void {
  if (!shouldGuard) return;
  armHistoryGuard(false);
}

/**
 * Binds `window.__omarvioHandleBack` (for Android/Desktop native shells) and
 * `window.popstate` (for PWA hardware/browser Back) with a 2-second double-back exit guard.
 */
export function registerPopStateGuard(options: {
  onStepBack: () => 'handled' | 'at_home';
  onExitWarn: () => void;
  exitWindowMs?: number;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  const exitWindowMs = options.exitWindowMs ?? 2000;
  let lastHomeBackPressAt = 0;

  syncSentinel(true);

  const markUserGesture = () => {
    lastUserGestureTs = Date.now();
    try {
      const st = window.history.state as { omarvioGuard?: string; seq?: number } | null;
      if (!st || st.omarvioGuard !== 'sentinel') {
        armHistoryGuard(false);
      }
    } catch {}
  };

  window.addEventListener('pointerdown', markUserGesture, true);
  window.addEventListener('keydown', markUserGesture, true);

  (window as any).__omarvioHandleBack = () => options.onStepBack();

  const handlePopState = (event: PopStateEvent) => {
    const poppedState = event.state as { omarvioGuard?: string; seq?: number } | null;
    const status = options.onStepBack();
    if (status === 'handled') {
      if (!poppedState || poppedState.omarvioGuard !== 'sentinel') {
        syncSentinel(true);
      }
      return;
    }

    const now = Date.now();
    if (now - lastHomeBackPressAt < exitWindowMs) {
      return;
    }
    lastHomeBackPressAt = now;
    options.onExitWarn();
    try {
      historyGuardSeq = Math.max(historyGuardSeq + 1, 1);
      window.history.pushState({ omarvioGuard: 'sentinel', seq: historyGuardSeq, time: Date.now() }, '');
    } catch {}
  };

  window.addEventListener('popstate', handlePopState);
  return () => {
    window.removeEventListener('pointerdown', markUserGesture, true);
    window.removeEventListener('keydown', markUserGesture, true);
    window.removeEventListener('popstate', handlePopState);
    try {
      delete (window as any).__omarvioHandleBack;
    } catch {}
  };
}

export function registerActions(handlers: RegisteredHandlers): void {
  if (handlers.onBack) registeredHandlers.onBack = handlers.onBack;
  if (handlers.onForward) registeredHandlers.onForward = handlers.onForward;
  if (handlers.onGoHome) registeredHandlers.onGoHome = handlers.onGoHome;
}

export function syncSnapshot(partial: Partial<BrowserHistorySnapshot>): void {
  const next: BrowserHistorySnapshot = {
    ...currentSnapshot,
    ...partial,
    runtimeShell: partial.runtimeShell ?? getRuntimeShell(),
  };

  if (
    next.tabId === currentSnapshot.tabId &&
    next.url === currentSnapshot.url &&
    next.title === currentSnapshot.title &&
    next.canGoBack === currentSnapshot.canGoBack &&
    next.canGoForward === currentSnapshot.canGoForward &&
    next.isLoading === currentSnapshot.isLoading &&
    next.hasOpenOverlay === currentSnapshot.hasOpenOverlay &&
    next.runtimeShell === currentSnapshot.runtimeShell
  ) {
    return;
  }

  currentSnapshot = next;
  snapshotListeners.forEach((listener) => {
    try {
      listener(currentSnapshot);
    } catch {}
  });
}

export function getSnapshot(): BrowserHistorySnapshot {
  return currentSnapshot;
}

export function subscribeSnapshot(
  listener: (snapshot: BrowserHistorySnapshot) => void
): () => void {
  snapshotListeners.add(listener);
  return () => {
    snapshotListeners.delete(listener);
  };
}

/**
 * Explicitly invoked by NavigationBar and BrowserFrame back buttons.
 */
export function triggerBack(fallback?: () => void): boolean {
  if (fallback) {
    fallback();
    return true;
  }
  if (registeredHandlers.onBack) {
    registeredHandlers.onBack();
    return true;
  }
  if (isDesktopNativeShell()) {
    return navDesktopBack();
  }
  if (isAndroidNativeShell() && typeof window.OmarvioAndroid?.goBack === 'function') {
    try {
      return Boolean(window.OmarvioAndroid.goBack());
    } catch {}
  }
  return false;
}

/**
 * Explicitly invoked by NavigationBar and BrowserFrame forward buttons.
 */
export function triggerForward(fallback?: () => void): boolean {
  if (fallback) {
    fallback();
    return true;
  }
  if (registeredHandlers.onForward) {
    registeredHandlers.onForward();
    return true;
  }
  if (isDesktopNativeShell()) {
    return navDesktopForward();
  }
  if (isAndroidNativeShell() && typeof window.OmarvioAndroid?.goForward === 'function') {
    try {
      return Boolean(window.OmarvioAndroid.goForward());
    } catch {}
  }
  return false;
}

export const BrowserHistory = {
  getRuntimeShell,
  normalizeUrlKey,
  isSkippableHistoryUrl,
  getTabNavigationState,
  recordNavigation,
  goBackInTab,
  goForwardInTab,
  stepBack,
  syncSentinel,
  armHistoryGuard,
  registerBackLayer,
  popTopBackLayer,
  hasBackLayers,
  getBackLayerCount,
  useBackLayer,
  registerPopStateGuard,
  registerActions,
  syncSnapshot,
  getSnapshot,
  subscribeSnapshot,
  triggerBack,
  triggerForward,
};

export default BrowserHistory;
