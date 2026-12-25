/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * OMARVIO BROWSER - Hybrid PWA & Privacy-First Client Architecture
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  MoreVertical,
  Languages,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Home,
  Download,
  Share2,
  BookOpen,
  Globe,
  X,
  Grid3X3,
  Search,
  ArrowLeftRight,
  Layers,
  NotebookPen,
} from 'lucide-react';
import { Tab } from './types/browser';
import { HeaderBranding } from './components/HeaderBranding';
import { Omnibox } from './components/Omnibox';
import { TabBar } from './components/TabBar';
import { BrowserHome } from './components/BrowserHome';
import { BrowserFrame, normalizeUrlKey } from './components/BrowserFrame';
import { NavigationBar } from './components/NavigationBar';
import { InstallBanner } from './components/InstallBanner';
import { TabSwitcherModal } from './components/TabSwitcherModal';
import { MediaControllerFloating } from './components/MediaControllerFloating';
import type { SettingsTabId } from './components/SettingsDrawer';
import type { DownloadedItem } from './components/DownloadsModal';
import { ChromeMenuDropdown } from './components/ChromeMenuDropdown';
import { FindInPageBar } from './components/FindInPageBar';
import { SearchSuggestionsOverlay } from './components/SearchSuggestionsOverlay';
import { SplashScreen } from './components/SplashScreen';
import { ScratchpadSidebar } from './components/ScratchpadSidebar';
import { registerServiceWorker } from './engine/swRegister';
import {
  computeAliveTabIds,
  getMaxAliveTabs,
  putTabToSleep,
  wakeSleepingTab,
  clearSleepingTab,
} from './engine/tabManager';
import { markTabSwitchStart, measureTabSwitchEnd } from './engine/metrics';
import {
  getEnergySaverEnabled,
  toggleEnergySaver,
  subscribeEnergySaver,
  applyEnergySaverDomClass,
} from './engine/energySaver';
import {
  getGpuAccelerationEnabled,
  toggleGpuAcceleration,
  subscribeGpuAcceleration,
  applyGpuAccelerationDomClass,
} from './engine/gpuAcceleration';
import {
  isAndroidNativeShell,
  isDesktopNativeShell,
  openUrlInNativeAndroid,
  navigateInNativeDesktop,
  navigateWebViewUrl,
  syncDesktopModeWithAndroid,
  clearNativeAndroidBrowsingData,
  openAndroidDownloadsHub,
  fetchLiveApkReleaseStatus,
  ApkReleaseStatus,
  triggerAndroidAppUpdateCheck,
  pinWebsiteToAndroidHomeScreen,
  resolveNavigableUrl,
  navDesktopBack,
  navDesktopForward,
  goDesktopHome,
} from './engine/nativeBridge';
import { BrowserHistory } from './engine/browserHistory';
import {
  emitBrowserEvent,
  useBrowserEvent,
  setGlobalPwaInstallPrompt,
  getGlobalPwaInstallPrompt,
} from './engine/eventBus';

// Module M7: Code-split heavy modals with React.lazy
const SettingsDrawer = React.lazy(() => import('./components/SettingsDrawer').then(m => ({ default: m.SettingsDrawer })));
const DownloadsModal = React.lazy(() => import('./components/DownloadsModal').then(m => ({ default: m.DownloadsModal })));
const DocumentViewerModal = React.lazy(() => import('./components/DocumentViewerModal').then(m => ({ default: m.DocumentViewerModal })));
const CameraLensModal = React.lazy(() => import('./components/CameraLensModal').then(m => ({ default: m.CameraLensModal })));
const SmartShareModal = React.lazy(() => import('./components/SmartShareModal').then(m => ({ default: m.SmartShareModal })));
const DefaultBrowserModal = React.lazy(() => import('./components/DefaultBrowserModal').then(m => ({ default: m.DefaultBrowserModal })));
const SiteControlsModal = React.lazy(() => import('./components/SiteControlsModal').then(m => ({ default: m.SiteControlsModal })));
const ClearDataModal = React.lazy(() => import('./components/ClearDataModal').then(m => ({ default: m.ClearDataModal })));
const PanicModal = React.lazy(() => import('./components/PanicModal').then(m => ({ default: m.PanicModal })));
const LinkClinicModal = React.lazy(() => import('./components/LinkClinicModal').then(m => ({ default: m.LinkClinicModal })));
const AiAssistantModal = React.lazy(() => import('./components/AiAssistantModal').then(m => ({ default: m.AiAssistantModal })));
const AppSuiteLauncherModal = React.lazy(() => import('./components/AppSuiteLauncherModal').then(m => ({ default: m.AppSuiteLauncherModal })));
const TrackerRadarModal = React.lazy(() => import('./components/TrackerRadarModal').then(m => ({ default: m.TrackerRadarModal })));
const PowerToolsModal = React.lazy(() => import('./components/PowerToolsModal').then(m => ({ default: m.PowerToolsModal })));
import type { PowerToolsTab } from './components/PowerToolsModal';
import { OmarvioPlatformBridge, getPlatformCapabilities } from './engine/platformBridge';
import { getNightShieldConfig } from './engine/contentScripts';
import { generateTextPdfBlob, triggerLocalPdfSave } from './engine/pdfGenerator';
import { setTabTrackerContext, clearTabTrackerRecords, clearAllTabTrackerRecords } from './engine/trackerRadar';

import {
  initLocalProxyBridge,
  triggerServiceWorkerPanicWipe,
  initHighPriorityWarmUp,
  initNativeDownloadObserver,
} from './engine/proxy';
import { unwrapAndSanitizeExternalUrl } from './engine/linkInterceptor';
import {
  runAdblockerMiddleware,
  refreshDynamicFilterLists,
  getAdblockStats,
  resetAdblockStats,
  getPrivacyFilterSettings,
  getExtendedPrivacyShields,
  subscribeExtendedPrivacyShields,
  emitDecoyChaffTick,
  syncNativeAdblockDelta,
} from './engine/adblocker';
import { detectRunningMedia, DetectedMedia } from './engine/mediaSaver';
import { saveActiveWebpageOffline } from './engine/inAppDownloader';
import { updateLockScreenMediaSession, clearLockScreenMediaSession } from './engine/media';
import { toggleOledDarkMode, getOledDarkStatus, subscribeThemeMode } from './engine/darkMode';
import { auditUrlSecurity, SecurityAuditResult } from './engine/security';
import { translateCurrentPage, TRANSLATE_LANGUAGES } from './engine/translator';
import { getLanguage, tx, useLanguage } from './engine/i18n';
import {
  addBrowsingHistory,
  clearAllBrowsingHistory,
  clearBrowsingHistorySince,
} from './engine/history';
import { clearVaultPin } from './engine/vault';
import { isUrlBookmarked, toggleBookmark } from './engine/bookmarks';
import {
  clearAllScratchpadNotes,
  getSavedSidebarOpenPreference,
  setSavedSidebarOpenPreference,
} from './engine/scratchpad';
import { getSiteControlsMap } from './engine/siteControls';
import { getSlowNetLiteEnabled } from './engine/microTools';
import { recordTelemetryEvent } from './engine/feedbackTelemetry';

const createDefaultTab = (id?: string, isIncognito?: boolean): Tab => ({
  id: id || `tab-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
  title: isIncognito ? 'Incognito Tab' : 'New Tab',
  url: '',
  history: [''],
  historyIndex: 0,
  isLoading: false,
  canGoBack: false,
  canGoForward: false,
  isSecure: true,
  createdAt: Date.now(),
  isDesktopMode: false,
  isReadingMode: false,
  isIncognito: !!isIncognito,
  isBookmarked: false,
});

export default function App() {
  const [tabs, setTabs] = useState<Tab[]>(() => {
    // Check if there is an incoming shared URL from PWA Share Target, WhatsApp, Messenger, or protocol handler
    const searchParams = new URLSearchParams(window.location.search);
    const smartSearchQuery = searchParams.get('smartSearch') || searchParams.get('q');
    const sharedUrl =
      searchParams.get('url') ||
      searchParams.get('text') ||
      searchParams.get('link') ||
      searchParams.get('openUrl');
    const isIncognitoMode = searchParams.get('mode') === 'incognito';

    if (smartSearchQuery && smartSearchQuery.trim()) {
      const initialTab = createDefaultTab('tab-smart-search', isIncognitoMode);
      const cleanSmartQ = smartSearchQuery.trim();
      const smartTarget = `search:omarvio:${encodeURIComponent(cleanSmartQ)}`;
      initialTab.url = smartTarget;
      initialTab.title = `${cleanSmartQ} — OMARVIO Search`;
      initialTab.history = [smartTarget];
      return [initialTab];
    }

    if (sharedUrl) {
      const initialTab = createDefaultTab('tab-initial', isIncognitoMode);
      const sanitized = unwrapAndSanitizeExternalUrl(sharedUrl);
      initialTab.url = sanitized.cleanedUrl;
      initialTab.title = sanitized.cleanedUrl;
      initialTab.history = [sanitized.cleanedUrl];
      return [initialTab];
    }

    if (isIncognitoMode) {
      return [createDefaultTab('tab-incognito', true)];
    }

    return [createDefaultTab('tab-1')];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || 'tab-1');
  const [isDefaultBrowserModalOpen, setIsDefaultBrowserModalOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      return searchParams.get('mode') === 'intent_picker';
    }
    return false;
  });
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isTabSwitcherOpen, setIsTabSwitcherOpen] = useState(false);
  const [isPanicModalOpen, setIsPanicModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('openSettings');
      return Boolean(p && p !== '0' && p !== 'false');
    }
    return false;
  });
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('openSettings');
      const valid: SettingsTabId[] = [
        'index',
        'general',
        'search',
        'performance',
        'history',
        'default-browser',
        'ai',
        'privacy',
        'vault',
        'appstore',
        'feedback',
        'display',
        'about',
        'policy',
      ];
      if (p && (valid as string[]).includes(p)) {
        return p as SettingsTabId;
      }
    }
    return 'general';
  });

  const openSettings = (tab: SettingsTabId = 'general') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  };
  const [isLensOpen, setIsLensOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isDownloadsOpen, setIsDownloadsOpen] = useState(false);
  const [isChromeMenuOpen, setIsChromeMenuOpen] = useState(false);
  const [isSiteControlsOpen, setIsSiteControlsOpen] = useState(false);
  const [isFindInPageOpen, setIsFindInPageOpen] = useState(false);
  const [isTranslateBarOpen, setIsTranslateBarOpen] = useState(false);
  const [pageTranslateLang, setPageTranslateLang] = useState<string>('original');
  const [autoListenReader, setAutoListenReader] = useState(false);
  const [isClearDataOpen, setIsClearDataOpen] = useState(false);
  const [isSearchOverlayOpen, setIsSearchOverlayOpen] = useState(false);
  const [searchOverlayQuery, setSearchOverlayQuery] = useState('');
  const [activeDocItem, setActiveDocItem] = useState<DownloadedItem | null>(null);
  const [currentThreatAudit, setCurrentThreatAudit] = useState<SecurityAuditResult | null>(null);
  const [pendingSafeUrl, setPendingSafeUrl] = useState<string | null>(null);
  const [showToast, setShowToast] = useState<string | null>(null);
  const [activeMedia, setActiveMedia] = useState<DetectedMedia | null>(null);
  const [isOledDark, setIsOledDark] = useState(getOledDarkStatus());
  const { lang: currentLang, t } = useLanguage();
  const [energySaverEnabled, setEnergySaverEnabled] = useState<boolean>(getEnergySaverEnabled);
  const [gpuAccelerationEnabled, setGpuAccelerationEnabled] = useState<boolean>(
    getGpuAccelerationEnabled
  );
  const [liveApkStatus, setLiveApkStatus] = useState<ApkReleaseStatus | null>(null);
  const [liveBlockedCount, setLiveBlockedCount] = useState<number>(() => {
    const s = getAdblockStats();
    return s.trackersBlocked + s.adsDestroyed;
  });
  const [addToHomeModal, setAddToHomeModal] = useState<{
    isOpen: boolean;
    title: string;
    url: string;
    isPwaHome: boolean;
  }>({ isOpen: false, title: '', url: '', isPwaHome: false });
  const [hasPwaPrompt, setHasPwaPrompt] = useState<boolean>(() => Boolean(getGlobalPwaInstallPrompt()));

  const [isAppLauncherOpen, setIsAppLauncherOpen] = useState(false);
  const [isTrackerRadarOpen, setIsTrackerRadarOpen] = useState(false);
  const [isPowerToolsOpen, setIsPowerToolsOpen] = useState(false);
  const [powerToolsTab, setPowerToolsTab] = useState<PowerToolsTab>('focus');
  const [isScratchpadSidebarOpen, setIsScratchpadSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024
      ? getSavedSidebarOpenPreference()
      : false
  );

  const handleSetScratchpadSidebarOpen = (nextOpen: boolean) => {
    setIsScratchpadSidebarOpen(nextOpen);
    setSavedSidebarOpenPreference(nextOpen);
  };

  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setIsScratchpadSidebarOpen((prev) => {
          const next = !prev;
          setSavedSidebarOpenPreference(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);
  const [splitSecondUrl, setSplitSecondUrl] = useState<string | null>(null);
  const splitSecondUrlRef = useRef<string | null>(null);
  splitSecondUrlRef.current = splitSecondUrl;
  const [splitHistory, setSplitHistory] = useState<string[]>([]);
  const [splitEngine, setSplitEngine] = useState<'omarvio' | 'google' | 'duckduckgo' | 'bing' | 'brave'>('omarvio');
  const [splitOmniboxInput, setSplitOmniboxInput] = useState<string>('');
  const [splitReloadNonce, setSplitReloadNonce] = useState<number>(0);
  const [isSplitTabPickerOpen, setIsSplitTabPickerOpen] = useState(false);
  const [nightShield, setNightShield] = useState(getNightShieldConfig);
  const [desktopNavFlags, setDesktopNavFlags] = useState<{ canGoBack: boolean; canGoForward: boolean }>({
    canGoBack: false,
    canGoForward: false,
  });

  const isAndroidShell = React.useMemo(() => isAndroidNativeShell(), []);
  const isDesktopShell = React.useMemo(() => isDesktopNativeShell(), []);
  const platformCaps = React.useMemo(() => getPlatformCapabilities(), []);
  const isDesktopUnifiedUi = platformCaps.isDesktopUnifiedChrome;
  const isEmbeddedNativeShell = isAndroidShell || isDesktopShell;

  useBrowserEvent(
    'BLOCKED_STAT_UPDATED',
    React.useCallback((st) => {
      setLiveBlockedCount(st.trackersBlocked + st.adsDestroyed);
    }, [])
  );

  useBrowserEvent(
    'PWA_INSTALL_PROMPT_READY',
    React.useCallback((payload) => {
      setHasPwaPrompt(payload.available);
    }, [])
  );

  // Capture PWA beforeinstallprompt globally for 1-tap Chrome "Add to Home screen / Install app"
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setGlobalPwaInstallPrompt(e);
      setHasPwaPrompt(true);
    };
    const onAppInstalled = () => {
      setGlobalPwaInstallPrompt(null);
      setHasPwaPrompt(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Apply & subscribe Energy Saver mode globally (limits background tabs + throttles UI animations)
  useEffect(() => {
    applyEnergySaverDomClass(energySaverEnabled);
    return subscribeEnergySaver(setEnergySaverEnabled);
  }, [energySaverEnabled]);

  // Apply & subscribe GPU Hardware Acceleration globally
  useEffect(() => {
    applyGpuAccelerationDomClass(gpuAccelerationEnabled);
    return subscribeGpuAcceleration(setGpuAccelerationEnabled);
  }, [gpuAccelerationEnabled]);

  // Decoy Traffic & Chaff Generator (active ONLY when explicitly enabled by user and not saving energy)
  const [decoyTrafficEnabled, setDecoyTrafficEnabled] = useState<boolean>(
    () => getExtendedPrivacyShields().decoyTraffic
  );
  useEffect(() => {
    return subscribeExtendedPrivacyShields((next) => {
      setDecoyTrafficEnabled(next.decoyTraffic);
    });
  }, []);
  useEffect(() => {
    if (!decoyTrafficEnabled || energySaverEnabled) return;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    const scheduleNext = () => {
      const delayMs = 25000 + Math.floor(Math.random() * 50000);
      timerId = setTimeout(() => {
        if (cancelled) return;
        if (typeof document === 'undefined' || !document.hidden) {
          void emitDecoyChaffTick();
        }
        scheduleNext();
      }, delayMs);
    };
    scheduleNext();
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [decoyTrafficEnabled, energySaverEnabled]);

  // Keep live APK update status fresh on mount & focus
  useEffect(() => {
    const refreshApkStatus = () => {
      fetchLiveApkReleaseStatus().then((live) => {
        if (live) {
          setLiveApkStatus(live);
          emitBrowserEvent('APK_UPDATE_AVAILABLE', {
            version: live.version,
            versionCode: live.versionCode,
            directApkUrl: live.directApkUrl,
          });
        }
      });
    };
    refreshApkStatus();
    window.addEventListener('focus', refreshApkStatus);
    return () => window.removeEventListener('focus', refreshApkStatus);
  }, []);

  // Splash Screen Engine & PWA Readiness Lifecycle
  const [isSplashMounted, setIsSplashMounted] = useState(() => {
    if (isAndroidNativeShell() || isDesktopNativeShell()) return false;
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('smartSearch') || sp.get('q')) return false;
    } catch {}
    return true;
  });
  const [isSplashExiting, setIsSplashExiting] = useState(false);
  const [splashProgress, setSplashProgress] = useState(25);
  const [splashStageLabel, setSplashStageLabel] = useState(() =>
    tx('Loading PWA preferences...', 'PWA ও থিম সেটিংস লোড হচ্ছে...')
  );
  const [showSplashSkip, setShowSplashSkip] = useState(false);

  const dismissSplash = React.useCallback(() => {
    setSplashProgress(100);
    setSplashStageLabel(tx('Browser ready', 'ব্রাউজার প্রস্তুত'));
    setIsSplashExiting(true);
  }, []);

  useEffect(() => {
    if (!isSplashExiting) return;
    const unmountTimer = window.setTimeout(() => {
      setIsSplashMounted(false);
    }, 220);
    return () => window.clearTimeout(unmountTimer);
  }, [isSplashExiting]);

  // Module M3: Tab Manager Alive Tabs LRU State (Strictly constrained to 1 when Energy Saver is active)
  const [aliveTabIds, setAliveTabIds] = useState<string[]>(() => [activeTabId]);

  useEffect(() => {
    const explicitlySleepingIds = new Set(
      tabs.filter((tabItem) => tabItem.isSleeping).map((tabItem) => tabItem.id)
    );
    setAliveTabIds((prev) =>
      computeAliveTabIds(
        prev,
        activeTabId,
        tabs.map((tabItem) => tabItem.id),
        getMaxAliveTabs(energySaverEnabled),
        explicitlySleepingIds
      )
    );
  }, [activeTabId, tabs, energySaverEnabled]);

  const activeTab = tabs.find((tabItem) => tabItem.id === activeTabId) || tabs[0] || createDefaultTab();

  // Emit instant Event Bus notifications whenever tabs or active tab attributes mutate
  useEffect(() => {
    const sleepingCount = tabs.filter((t) => Boolean(t.isSleeping)).length;
    emitBrowserEvent('TABS_UPDATED', {
      count: tabs.length,
      activeTabId,
      sleepingCount,
    });
    emitBrowserEvent('ACTIVE_TAB_UPDATED', {
      tabId: activeTab.id,
      url: activeTab.url,
      title: activeTab.title,
      isLoading: activeTab.isLoading,
      isDesktopMode: Boolean(activeTab.isDesktopMode),
      isReadingMode: Boolean(activeTab.isReadingMode),
      isBookmarked: Boolean(activeTab.isBookmarked || (activeTab.url && isUrlBookmarked(activeTab.url))),
    });
  }, [
    tabs,
    activeTabId,
    activeTab.id,
    activeTab.url,
    activeTab.title,
    activeTab.isLoading,
    activeTab.isDesktopMode,
    activeTab.isReadingMode,
    activeTab.isBookmarked,
  ]);

  // Register Service Worker, proxy bridge, DNS pre-warmer, and coordinate splash readiness
  useEffect(() => {
    let cancelled = false;
    const bootStartedAt = performance.now();
    const isBn = getLanguage() === 'bn';

    const skipRevealTimer = window.setTimeout(() => {
      if (!cancelled) setShowSplashSkip(true);
    }, 400);

    const maxCeilingTimer = window.setTimeout(() => {
      if (!cancelled) dismissSplash();
    }, 900);

    if (!getEnergySaverEnabled()) {
      initHighPriorityWarmUp();
    }
    refreshDynamicFilterLists().catch(() => {});
    OmarvioPlatformBridge.setSiteControls(JSON.stringify(getSiteControlsMap()));
    OmarvioPlatformBridge.setSlowNetLite(getSlowNetLiteEnabled());
    OmarvioPlatformBridge.setGpuAcceleration(getGpuAccelerationEnabled());
    void recordTelemetryEvent('visitor');
    if (!cancelled) {
      setSplashProgress(55);
      setSplashStageLabel(
        tx('Warming DNS & download shield...', 'DNS প্রি-ওয়ার্ম ও ডাউনলোড শিল্ড চালু হচ্ছে...')
      );
    }

    initNativeDownloadObserver((item) => {
      setShowToast(
        tx(
          `Saved to OMARVIO Download History: ${item.title}`,
          `ওমারভিও ডাউনলোড হিস্ট্রিতে সংরক্ষিত: ${item.title}`
        )
      );
    });
    initLocalProxyBridge({
      onTrackerBlocked: () => {
        // Tracker stat automatically updated in store
      },
      onMediaBufferDetected: (streamUrl, isAudio) => {
        setActiveMedia((prev) => {
          if (!prev) {
            return {
              id: `sniff-${Date.now()}`,
              type: isAudio ? 'audio' : 'video',
              title: isAudio ? 'Live Audio Stream' : 'Live Video Stream',
              src: streamUrl,
              format: isAudio ? 'MP3/AAC' : 'MP4/WEBM',
            };
          }
          return prev;
        });
      },
    });
    if (!cancelled) {
      setSplashProgress(78);
      setSplashStageLabel(
        tx(
          'Registering offline Service Worker...',
          'লোকাল প্রক্সি ও অফলাইন সার্ভিস ওয়ার্কার যুক্ত হচ্ছে...'
        )
      );
    }

    registerServiceWorker().then(() => {
      if (cancelled) return;
      setSplashProgress(100);
      setSplashStageLabel(tx('Omarvio engine ready', 'ওমারভিও ইঞ্জিন প্রস্তুত'));
      const elapsed = performance.now() - bootStartedAt;
      const settleDelay = Math.max(0, 420 - elapsed);
      window.setTimeout(() => {
        if (!cancelled) dismissSplash();
      }, settleDelay);
    });

    // Notify if opened via external link (WhatsApp, Messenger, Share Target) or native QR/Camera trigger
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('openCameraLens') === '1' || sp.get('qrScanner') === '1') {
      dismissSplash();
      if (!OmarvioPlatformBridge.openNativeQrScanner()) {
        setIsLensOpen(true);
      }
      try {
        sp.delete('openCameraLens');
        sp.delete('qrScanner');
        const nextQs = sp.toString();
        window.history.replaceState(
          {},
          document.title,
          nextQs ? `${window.location.pathname}?${nextQs}` : window.location.pathname
        );
      } catch {}
    }
    const incomingUrl = sp.get('url') || sp.get('text') || sp.get('link') || sp.get('openUrl');
    if (incomingUrl) {
      setShowToast(
        tx(
          'External link unwrapped, cleaned, and opened safely in OMARVIO.',
          'WhatsApp/Messenger লিংক আনর‍্যাপ ও স্যানিটাইজ করে ওমারভিও-তে ওপেন করা হয়েছে!'
        )
      );
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch {}
    }

    return () => {
      cancelled = true;
      window.clearTimeout(skipRevealTimer);
      window.clearTimeout(maxCeilingTimer);
    };
  }, [dismissSplash]);

  // Detect media whenever the active tab URL changes
  useEffect(() => {
    if (activeTab.url) {
      const detected = detectRunningMedia(activeTab.url);
      setActiveMedia(detected);
      if (detected) {
        updateLockScreenMediaSession({
          title: detected.title,
          artist: 'OMARVIO Ad-Free Stream',
          playbackState: 'playing',
        });
      } else {
        clearLockScreenMediaSession();
      }
    } else {
      setActiveMedia(null);
      clearLockScreenMediaSession();
    }
  }, [activeTab.url]);

  // Also inspect real DOM/Native media streams after active tab finishes loading
  useEffect(() => {
    if (!activeTab.url || activeTab.isLoading) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void OmarvioPlatformBridge.getActiveMediaStreams().then((streams) => {
        if (cancelled || !Array.isArray(streams) || streams.length === 0) return;
        setActiveMedia((prev) => prev || streams[0]);
        if (streams[0]) {
          updateLockScreenMediaSession({
            title: streams[0].title,
            artist: 'OMARVIO Ad-Free Stream',
          });
        }
      });
    }, 650);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab.url, activeTab.isLoading]);

  // Sync live night-shield updates, theme mode, Time-Capsule auto-close, and local document bridge
  useEffect(() => {
    const onPowerToolsUpdated = () => setNightShield(getNightShieldConfig());
    window.addEventListener('omarvio-powertools-updated', onPowerToolsUpdated);
    const unsubTheme = subscribeThemeMode((mode) => setIsOledDark(mode === 'oled'));

    const pruneExpiredTabs = () => {
      const now = Date.now();
      setTabs((prev) => {
        if (!prev.some((t) => t.expiresAt && t.expiresAt <= now)) return prev;
        const kept = prev.filter((t) => !(t.expiresAt && t.expiresAt <= now));
        return kept.length > 0 ? kept : [createDefaultTab()];
      });
    };
    pruneExpiredTabs();
    const pruneTimer = window.setInterval(pruneExpiredTabs, 60_000);

    const onBeforeUnload = () => {
      setTabs((prev) => prev.filter((t) => t.workspace !== 'burn' && !t.isSandboxed));
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    const acceptLocalDocument = (rawDoc: unknown) => {
      if (!rawDoc || typeof rawDoc !== 'object') return;
      const d = rawDoc as Record<string, unknown>;
      const title = typeof d.title === 'string' && d.title.trim() ? d.title.trim() : 'OMARVIO Document';
      const docType: DownloadedItem['type'] = d.type === 'pdf' ? 'pdf' : 'doc';
      const item: DownloadedItem = {
        id: typeof d.id === 'string' ? d.id : `local-doc-${Date.now()}`,
        title,
        type: docType,
        size: typeof d.size === 'string' ? d.size : 'Local',
        date: typeof d.date === 'string' ? d.date : new Date().toLocaleDateString(),
        url: typeof d.url === 'string' ? d.url : '',
        sourceUrl: typeof d.sourceUrl === 'string' ? d.sourceUrl : '',
        content: typeof d.content === 'string' ? d.content : '',
      };
      setActiveDocItem(item);
    };

    window.__omarvioOpenLocalDoc = acceptLocalDocument;
    if (window.__omarvioPendingDoc) {
      const pending = window.__omarvioPendingDoc;
      window.__omarvioPendingDoc = undefined;
      acceptLocalDocument(pending);
    }

    const unsubDesktopDoc = window.OmarvioDesktop?.onOpenLocalFile?.((docPayload) => {
      acceptLocalDocument(docPayload);
    });
    void window.OmarvioDesktop?.consumePendingDoc?.().then((docPayload) => {
      if (docPayload) acceptLocalDocument(docPayload);
    });

    return () => {
      window.removeEventListener('omarvio-powertools-updated', onPowerToolsUpdated);
      unsubTheme();
      window.clearInterval(pruneTimer);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (typeof unsubDesktopDoc === 'function') unsubDesktopDoc();
    };
  }, []);

  const desktopTopChromeRef = useRef<HTMLDivElement>(null);

  // Helper to show temporary toast notification
  const triggerToast = (msg: string) => {
    setShowToast(msg);
    setTimeout(() => setShowToast(null), 2500);
  };

  // Tab Management
  const handleNewTab = () => {
    if (isDesktopUnifiedUi && window.OmarvioDesktop?.newTab) {
      void window.OmarvioDesktop.newTab(false);
      triggerToast(tx('New Tab Created', 'নতুন ট্যাব খোলা হয়েছে'));
      return;
    }
    const newTab = createDefaultTab();
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    triggerToast(tx('New Tab Created', 'নতুন ট্যাব খোলা হয়েছে'));
  };

  const handleNewIncognitoTab = () => {
    if (isDesktopUnifiedUi && window.OmarvioDesktop?.newTab) {
      void window.OmarvioDesktop.newTab(true);
      triggerToast(
        tx(
          'New Incognito Tab Opened (Zero traces recorded)',
          'নতুন ইনকগনিটো ট্যাব খোলা হয়েছে (কোনো হিস্ট্রি সংরক্ষিত হবে না)'
        )
      );
      return;
    }
    const incognitoTab = createDefaultTab(undefined, true);
    setTabs((prev) => [...prev, incognitoTab]);
    setActiveTabId(incognitoTab.id);
    triggerToast(
      tx(
        'New Incognito Tab Opened (Zero traces recorded)',
        'নতুন ইনকগনিটো ট্যাব খোলা হয়েছে (কোনো হিস্ট্রি সংরক্ষিত হবে না)'
      )
    );
  };

  const GROUP_COLORS = ['cyan', 'emerald', 'amber', 'violet', 'rose'];

  const getNextGroupMeta = (currentTabs: Tab[], preferredName?: string) => {
    const existingIds = new Set<string>();
    currentTabs.forEach((t) => {
      if (t.groupId) existingIds.add(t.groupId);
    });
    const nextNumber = existingIds.size + 1;
    const groupId = `group-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const groupName = (preferredName || '').trim() || `Group ${nextNumber}`;
    const groupColor = GROUP_COLORS[existingIds.size % GROUP_COLORS.length];
    return { groupId, groupName, groupColor };
  };

  const handleAddTabToGroup = (targetTabId?: string, preferredName?: string) => {
    const idToGroup = targetTabId || activeTabId;
    let createdGroupName = '';
    setTabs((prev) => {
      const { groupId, groupName, groupColor } = getNextGroupMeta(prev, preferredName);
      createdGroupName = groupName;
      return prev.map((t) =>
        t.id === idToGroup ? { ...t, groupId, groupName, groupColor } : t
      );
    });
    const groupLabel = createdGroupName || tx('New Group', 'নতুন গ্রুপ');
    triggerToast(tx(`Added tab to ${groupLabel}`, `${groupLabel}-এ ট্যাব যুক্ত হয়েছে`));
  };

  const handleGroupTabs = (sourceTabId: string, targetTabId: string) => {
    if (!sourceTabId || !targetTabId || sourceTabId === targetTabId) return;
    setTabs((prev) => {
      const targetTab = prev.find((t) => t.id === targetTabId);
      if (!targetTab) return prev;
      if (targetTab.groupId) {
        return prev.map((t) =>
          t.id === sourceTabId
            ? {
                ...t,
                groupId: targetTab.groupId,
                groupName: targetTab.groupName || 'Tab Group',
                groupColor: targetTab.groupColor || 'cyan',
              }
            : t
        );
      }
      const { groupId, groupName, groupColor } = getNextGroupMeta(prev);
      return prev.map((t) =>
        t.id === sourceTabId || t.id === targetTabId
          ? { ...t, groupId, groupName, groupColor }
          : t
      );
    });
    triggerToast(tx('Tabs grouped together', 'ট্যাবগুলো গ্রুপ করা হয়েছে'));
  };

  const handleAssignTabToGroup = (
    tabId: string,
    groupId: string,
    groupName: string,
    groupColor = 'cyan'
  ) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId ? { ...t, groupId, groupName, groupColor } : t
      )
    );
    triggerToast(tx(`Moved tab to ${groupName}`, `${groupName}-এ ট্যাব সরানো হয়েছে`));
  };

  const handleRemoveTabFromGroup = (tabId: string) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId
          ? { ...t, groupId: undefined, groupName: undefined, groupColor: undefined }
          : t
      )
    );
    triggerToast(tx('Tab removed from group', 'গ্রুপ থেকে ট্যাব সরানো হয়েছে'));
  };

  const handleRenameGroup = (groupId: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    setTabs((prev) =>
      prev.map((t) => (t.groupId === groupId ? { ...t, groupName: clean } : t))
    );
  };

  const handleCloseGroup = (groupId: string) => {
    const remaining = tabs.filter((t) => t.groupId !== groupId);
    if (remaining.length === 0) {
      const freshTab = createDefaultTab();
      setTabs([freshTab]);
      setActiveTabId(freshTab.id);
    } else {
      setTabs(remaining);
      if (!remaining.some((t) => t.id === activeTabId)) {
        setActiveTabId(remaining[remaining.length - 1].id);
      }
    }
    triggerToast(tx('Tab group closed', 'ট্যাব গ্রুপ বন্ধ করা হয়েছে'));
  };

  const handleNewTabInGroup = (groupId: string, groupName: string, groupColor = 'cyan') => {
    const newTab = createDefaultTab();
    newTab.groupId = groupId;
    newTab.groupName = groupName;
    newTab.groupColor = groupColor;
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  };

  const handleDuplicateTab = (tabId: string) => {
    const source = tabs.find((t) => t.id === tabId);
    if (!source) return;
    const copy: Tab = {
      ...source,
      id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      isLoading: Boolean(source.url),
    };
    setTabs((prev) => [...prev, copy]);
    setActiveTabId(copy.id);
    triggerToast(tx('Tab duplicated', 'ট্যাব ডুপ্লিকেট করা হয়েছে'));
  };

  const handleToggleBookmark = () => {
    if (!activeTab.url) {
      openSettings('vault');
      return;
    }
    const { added } = toggleBookmark(activeTab.url, activeTab.title);
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, isBookmarked: added } : t))
    );
    triggerToast(
      added
        ? tx('Bookmark saved', 'বুকমার্ক সংরক্ষিত হয়েছে')
        : tx('Bookmark removed', 'বুকমার্ক সরানো হয়েছে')
    );
  };

  const handleToggleDesktopSite = () => {
    const nextState = !activeTab.isDesktopMode;
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, isDesktopMode: nextState } : t))
    );
    emitBrowserEvent('DESKTOP_MODE_CHANGED', { tabId: activeTabId, isDesktopMode: nextState });
    syncDesktopModeWithAndroid(nextState);
    triggerToast(
      nextState
        ? tx('Desktop site enabled (1280px layout)', 'ডেস্কটপ সাইট চালু হয়েছে (১২৮০px লেআউট)')
        : tx('Mobile view restored', 'মোবাইল ভিউ ফিরে এসেছে')
    );
  };

  const handleToggleReadingMode = (forceState?: boolean, targetTabId?: string, startListening = false) => {
    const idToUpdate = targetTabId || activeTabId;
    const current = tabs.find((t) => t.id === idToUpdate);
    if (!current || !current.url) return;

    const nextState = typeof forceState === 'boolean' ? forceState : !current.isReadingMode;
    setAutoListenReader(nextState && startListening);
    setTabs((prev) =>
      prev.map((t) => (t.id === idToUpdate ? { ...t, isReadingMode: nextState } : t))
    );
    emitBrowserEvent('READING_MODE_CHANGED', { tabId: idToUpdate, isReadingMode: nextState });
    triggerToast(
      nextState
        ? startListening
          ? tx('Starting article voice reading...', 'আর্টিকেল ভয়েস রিডিং শুরু হচ্ছে...')
          : tx(
              'Clean Reader Mode enabled — sidebars, ads, and footers removed',
              'ক্লিন রিডার মোড চালু হয়েছে — সাইডবার, বিজ্ঞাপন ও ফুটার সরানো হয়েছে'
            )
        : tx('Normal webpage view restored', 'ওয়েবসাইটের স্বাভাবিক ভিউ ফিরে এসেছে')
    );
  };

  const handleDownloadPage = async () => {
    if (!activeTab.url) {
      triggerToast(
        tx(
          'Open any website first to save it offline',
          'অফলাইনে সেভ করার জন্য আগে যেকোনো একটি ওয়েবসাইট খুলুন'
        )
      );
      return;
    }
    triggerToast(
      tx(
        'Saving webpage for offline reading...',
        'ওয়েবপেজ অফলাইন রিডিংয়ের জন্য সংরক্ষণ হচ্ছে...'
      )
    );
    const result = await saveActiveWebpageOffline(activeTab.title, activeTab.url);
    triggerToast(result.message);
  };

  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  const handleCloseAllTabs = () => {
    clearAllTabTrackerRecords();
    resetAdblockStats();
    setLiveBlockedCount(0);
    OmarvioPlatformBridge.resetTrackerStats();
    const freshTab = createDefaultTab();
    setTabs([freshTab]);
    setActiveTabId(freshTab.id);
    triggerToast(tx('All tabs closed', 'সকল ট্যাব বন্ধ করা হয়েছে'));
  };

  const handleClearBrowsingData = (options: {
    history: boolean;
    cookies: boolean;
    cache: boolean;
    passwords: boolean;
    timeRange?: 'lastHour' | 'last24' | 'last7' | 'all';
  }) => {
    if (options.history) {
      if (!options.timeRange || options.timeRange === 'all') {
        clearAllBrowsingHistory();
      } else {
        const now = Date.now();
        const deltaMs =
          options.timeRange === 'lastHour'
            ? 3600_000
            : options.timeRange === 'last24'
            ? 86400_000
            : 7 * 86400_000;
        clearBrowsingHistorySince(now - deltaMs);
      }
    }
    if (options.cache || options.cookies) {
      clearNativeAndroidBrowsingData();
      clearAllTabTrackerRecords();
      resetAdblockStats();
      setLiveBlockedCount(0);
      OmarvioPlatformBridge.resetTrackerStats();
      try {
        sessionStorage.clear();
        if (typeof caches !== 'undefined') {
          caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
        }
      } catch {}
    }
    if (options.passwords) {
      clearVaultPin();
      try {
        localStorage.removeItem('omarvio_vault_data');
      } catch {}
    }
    triggerToast(
      tx(
        'Selected history, cache & tracker counters cleared successfully',
        'নির্বাচিত হিস্টরি, ক্যাশ ও ট্র্যাকার কাউন্টার সফলভাবে মুছে দেওয়া হয়েছে'
      )
    );
  };

  const handleToggleEnergySaver = () => {
    const next = toggleEnergySaver();
    if (next) {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTabId && tab.url && !tab.isSleeping) {
            putTabToSleep(tab.id, tab.url, tab.title);
            return { ...tab, isSleeping: true, isLoading: false };
          }
          return tab;
        })
      );
    }
    triggerToast(
      next
        ? tx(
            'Energy Saver enabled — background tabs slept and UI animations reduced',
            'এনার্জি সেভার চালু — ব্যাকগ্রাউন্ড ট্যাব স্লিপ ও UI অ্যানিমেশন কমানো হয়েছে'
          )
        : tx('Normal power mode restored', 'নরমাল পাওয়ার মোড চালু হয়েছে')
    );
  };

  const handleToggleGpuAcceleration = () => {
    const next = toggleGpuAcceleration();
    triggerToast(
      next
        ? tx('GPU Hardware Acceleration enabled', 'GPU Hardware Acceleration সক্রিয় হয়েছে')
        : tx('GPU Hardware Acceleration disabled', 'GPU Hardware Acceleration বন্ধ করা হয়েছে')
    );
  };

  const handleSleepTab = (tabId: string) => {
    const target = tabs.find((tabItem) => tabItem.id === tabId);
    if (!target) return;
    if (target.url) {
      putTabToSleep(target.id, target.url, target.title);
    }
    setTabs((prev) =>
      prev.map((tabItem) =>
        tabItem.id === tabId ? { ...tabItem, isSleeping: true, isLoading: false } : tabItem
      )
    );
    setAliveTabIds((prev) => prev.filter((id) => id !== tabId));
    triggerToast(
      tx(
        `"${target.title || 'Tab'}" put to sleep (RAM freed)`,
        `"${target.title || 'Tab'}" স্লিপ করা হয়েছে (RAM ফ্রি)`
      )
    );
  };

  const handleWakeTab = (tabId: string) => {
    wakeSleepingTab(tabId);
    setTabs((prev) =>
      prev.map((tabItem) =>
        tabItem.id === tabId ? { ...tabItem, isSleeping: false } : tabItem
      )
    );
    setAliveTabIds((prev) => (prev.includes(tabId) ? prev : [tabId, ...prev]));
  };

  const handleSleepAllBackgroundTabs = () => {
    if (isDesktopUnifiedUi && window.OmarvioDesktop?.sleepAllBackgroundTabs) {
      void window.OmarvioDesktop.sleepAllBackgroundTabs();
    }
    let sleptCount = 0;
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTabId && tab.url && !tab.isSleeping) {
          sleptCount += 1;
          putTabToSleep(tab.id, tab.url, tab.title);
          return { ...tab, isSleeping: true, isLoading: false };
        }
        return tab;
      })
    );
    setAliveTabIds([activeTabId]);
    triggerToast(
      sleptCount > 0
        ? tx(
            `${sleptCount} background tabs put to sleep to save RAM and battery`,
            `${sleptCount}টি ব্যাকগ্রাউন্ড ট্যাব স্লিপ করে RAM ও ব্যাটারি সাশ্রয় করা হয়েছে`
          )
        : tx(
            'All background tabs are already sleeping',
            'সব ব্যাকগ্রাউন্ড ট্যাব ইতিমধ্যেই স্লিপ অবস্থায় আছে'
          )
    );
  };

  const handleInstallShortcut = () => {
    if (!activeTab.url) {
      setAddToHomeModal({
        isOpen: true,
        title: 'OMARVIO BROWSER',
        url: window.location.origin,
        isPwaHome: true,
      });
      return;
    }
    const host = extractSafeHostname(activeTab.url);
    setAddToHomeModal({
      isOpen: true,
      title: (activeTab.title && activeTab.title !== 'New Tab' ? activeTab.title : host).slice(0, 28),
      url: activeTab.url,
      isPwaHome: false,
    });
  };

  const handleConfirmAddToHomeScreen = async (mode: 'shortcut' | 'pwa') => {
    const cleanTitle = addToHomeModal.title.trim() || 'Website';
    const targetUrl = addToHomeModal.url.trim() || window.location.origin;

    if (mode === 'pwa') {
      const promptEvent = getGlobalPwaInstallPrompt();
      if (promptEvent && typeof promptEvent.prompt === 'function') {
        try {
          promptEvent.prompt();
          const { outcome } = await promptEvent.userChoice;
          setGlobalPwaInstallPrompt(null);
          setAddToHomeModal((prev) => ({ ...prev, isOpen: false }));
          triggerToast(
            outcome === 'accepted'
              ? tx(
                  'OMARVIO PWA installed on your home screen',
                  'OMARVIO PWA আপনার ফোনের হোম স্ক্রিনে ইনস্টল হয়েছে!'
                )
              : tx('PWA install cancelled', 'PWA ইনস্টল বাতিল করা হয়েছে')
          );
          return;
        } catch {}
      }
    }

    // Save to persistent Omarvio Home Shortcuts + pin on Android Phone Launcher if in native APK
    try {
      const raw = localStorage.getItem('omarvio_shortcuts_v5');
      const existing = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(existing) ? existing : [];
      if (!addToHomeModal.isPwaHome && !list.some((item: any) => item.url === targetUrl)) {
        const colors = ['bg-cyan-600', 'bg-blue-600', 'bg-emerald-600', 'bg-indigo-600'];
        const chosenColor = colors[list.length % colors.length];
        list.push({
          id: `shortcut-${Date.now()}`,
          name: cleanTitle.slice(0, 18),
          url: targetUrl,
          colorBg: chosenColor,
          textColor: 'text-white',
          letter: cleanTitle.charAt(0).toUpperCase() || 'W',
        });
        localStorage.setItem('omarvio_shortcuts_v5', JSON.stringify(list));
        localStorage.setItem('omarvio_custom_shortcuts', JSON.stringify(list));
        window.dispatchEvent(new Event('omarvio-shortcuts-updated'));
        emitBrowserEvent('SHORTCUTS_UPDATED', { count: list.length, latestUrl: targetUrl });
      }
    } catch {}

    const pinnedNative = pinWebsiteToAndroidHomeScreen(targetUrl, cleanTitle);
    setAddToHomeModal((prev) => ({ ...prev, isOpen: false }));
    if (pinnedNative) {
      triggerToast(
        tx(
          `"${cleanTitle}" added to your phone and OMARVIO home screen`,
          `"${cleanTitle}" ফোনের হোম স্ক্রিন ও ওমারভিও হোমে যুক্ত হয়েছে!`
        )
      );
    } else if (addToHomeModal.isPwaHome) {
      triggerToast(
        tx(
          'Tap "Add to Home screen" or "Install app" from the browser menu',
          'ব্রাউজার মেনু (⋮) থেকে "Add to Home screen" / "Install app" চাপুন'
        )
      );
    } else {
      triggerToast(
        tx(
          `"${cleanTitle}" pinned to OMARVIO home screen`,
          `"${cleanTitle}" ওমারভিও হোম স্ক্রিনে পিন করা হয়েছে!`
        )
      );
    }
  };

  const handleOpenSearchSuggestions = (initialText = '') => {
    setSearchOverlayQuery(initialText || activeTab.url || '');
    setIsSearchOverlayOpen(true);
  };

  const handleCloseTab = (tabIdToClose: string) => {
    const targetTab = tabs.find((t) => t.id === tabIdToClose);
    if (isDesktopUnifiedUi && window.OmarvioDesktop?.closeTab) {
      void window.OmarvioDesktop.closeTab(tabIdToClose);
      clearSleepingTab(tabIdToClose);
      clearTabTrackerRecords(tabIdToClose);
      return;
    }
    clearSleepingTab(tabIdToClose);
    clearTabTrackerRecords(tabIdToClose);
    if (targetTab?.isIncognito || targetTab?.isSandboxed) {
      try {
        if (typeof sessionStorage !== 'undefined') {
          Object.keys(sessionStorage).forEach((k) => {
            if (k.includes(tabIdToClose)) sessionStorage.removeItem(k);
          });
        }
      } catch {}
    }
    if (tabs.length <= 1) {
      const freshTab = createDefaultTab();
      setTabs([freshTab]);
      setActiveTabId(freshTab.id);
      return;
    }

    const newTabs = tabs.filter((tabItem) => tabItem.id !== tabIdToClose);
    setTabs(newTabs);

    if (activeTabId === tabIdToClose) {
      setActiveTabId(newTabs[newTabs.length - 1].id);
    }
  };

  const handleSelectTab = (tabId: string) => {
    if (isDesktopUnifiedUi && window.OmarvioDesktop?.switchTab) {
      void window.OmarvioDesktop.switchTab(tabId);
    }
    markTabSwitchStart();
    wakeSleepingTab(tabId);
    setTabs((prev) =>
      prev.map((tabItem) =>
        tabItem.id === tabId && tabItem.isSleeping
          ? { ...tabItem, isSleeping: false }
          : tabItem
      )
    );
    setActiveTabId(tabId);
    setTimeout(() => {
      measureTabSwitchEnd(aliveTabIds.length);
    }, 0);
  };

  const extractSafeHostname = (targetUrl: string): string => {
    if (!targetUrl) return 'New Tab';
    try {
      if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
        return new URL(targetUrl).hostname;
      }
      if (targetUrl.startsWith('search:') || targetUrl.startsWith('ai:')) {
        return 'Search';
      }
      return new URL(`https://${targetUrl}`).hostname || targetUrl;
    } catch {
      return targetUrl;
    }
  };

  const handleLoadStart = React.useCallback((targetTabId?: string) => {
    const idToUpdate = targetTabId || activeTabId;
    setTabs((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        if (t.id === idToUpdate && !t.isLoading) {
          changed = true;
          return { ...t, isLoading: true };
        }
        return t;
      });
      return changed ? next : prev;
    });
  }, [activeTabId]);

  const handleLoadEnd = React.useCallback((targetTabId?: string) => {
    const idToUpdate = targetTabId || activeTabId;
    setTabs((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        if (t.id === idToUpdate && t.isLoading) {
          changed = true;
          return { ...t, isLoading: false };
        }
        return t;
      });
      return changed ? next : prev;
    });
  }, [activeTabId]);

  const handleTitleChangeFromFrame = React.useCallback((newTitle: string, targetTabId?: string) => {
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return;
    const idToUpdate = targetTabId || activeTabId;
    setTabs((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        if (t.id === idToUpdate && t.title !== cleanTitle) {
          changed = true;
          return { ...t, title: cleanTitle };
        }
        return t;
      });
      return changed ? next : prev;
    });
  }, [activeTabId]);

  // Direct Execution Navigation via unified BrowserHistory
  const executeNavigate = (targetUrl: string) => {
    if (targetUrl) {
      setTabTrackerContext(activeTabId, targetUrl);
    } else {
      clearTabTrackerRecords(activeTabId);
      setTabTrackerContext(activeTabId, '');
    }
    if (!targetUrl && isDesktopShell) {
      if (goDesktopHome()) {
        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === activeTabId ? { ...tab, url: '', title: 'New Tab', isLoading: false } : tab
          )
        );
        return;
      }
    }
    if (targetUrl && !targetUrl.startsWith('search:omarvio:')) {
      if (isAndroidShell) {
        if (navigateWebViewUrl(targetUrl, { isIncognito: !!activeTab.isIncognito, replace: true })) return;
      }
      if (isDesktopShell) {
        if (navigateWebViewUrl(targetUrl, { isIncognito: !!activeTab.isIncognito, replace: true })) return;
      }
    }
    wakeSleepingTab(activeTabId);
    if (targetUrl && !activeTab.isIncognito && !BrowserHistory.isSkippableHistoryUrl(targetUrl)) {
      addBrowsingHistory(targetUrl);
    }
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTabId) return tab;
        return BrowserHistory.recordNavigation(
          tab,
          targetUrl,
          (u) => extractSafeHostname(u),
          { isLoading: Boolean(targetUrl), fromFrame: false, skipHistoryPersist: true }
        );
      })
    );
  };

  const isInlineViewableDocUrl = (targetUrl: string): boolean => {
    try {
      const cleanPath = targetUrl.split('?')[0].split('#')[0].toLowerCase();
      return /\.(pdf|txt|md|csv|json)$/.test(cleanPath);
    } catch {
      return false;
    }
  };

  const openRemoteDocumentInViewer = (
    docUrl: string,
    explicitName?: string,
    explicitType?: 'pdf' | 'doc'
  ) => {
    const cleanPath = docUrl.split('?')[0].split('#')[0];
    const derivedName =
      explicitName?.trim() ||
      (() => {
        try {
          const seg = decodeURIComponent(cleanPath.split('/').pop() || '');
          return seg || 'OMARVIO_Document.pdf';
        } catch {
          return 'OMARVIO_Document.pdf';
        }
      })();
    const isPdf = explicitType === 'pdf' || cleanPath.toLowerCase().endsWith('.pdf');
    setActiveDocItem({
      id: `remote-doc-${Date.now()}`,
      title: derivedName,
      type: isPdf ? 'pdf' : 'doc',
      size: 'Remote Document',
      date: new Date().toLocaleDateString(),
      url: docUrl,
      sourceUrl: docUrl,
    });
    triggerToast(
      isPdf
        ? tx('Opening PDF inside OMARVIO viewer...', 'OMARVIO ভিউয়ারে PDF খুলছে...')
        : tx('Opening document inside OMARVIO viewer...', 'OMARVIO ভিউয়ারে ডকুমেন্ট খুলছে...')
    );
  };

  // Pre-flight Adblocker Middleware + Link Clinic Security Scanner + Navigation
  const handleNavigate = (rawUrl: string) => {
    if (!rawUrl) {
      executeNavigate('');
      return;
    }

    const mw = runAdblockerMiddleware({
      url: rawUrl,
      resourceType: 'document',
    });

    if (!mw.allowed) {
      triggerToast(
        mw.blockedBy === 'ad'
          ? tx(
              'Blocked by Ads Filtering middleware before loading.',
              'লোড হওয়ার আগেই বিজ্ঞাপন ফিল্টারিং মিডলওয়্যার দ্বারা ব্লক করা হয়েছে।'
            )
          : tx(
              'Blocked by Aggressive Tracker Blocking middleware before loading.',
              'লোড হওয়ার আগেই অ্যাগ্রেসিভ ট্র্যাকার ব্লকিং দ্বারা ব্লক করা হয়েছে।'
            )
      );
      return;
    }

    const cleanUrl = mw.cleanedUrl;
    if (mw.strippedParams.length > 0 || mw.unwrappedRedirect) {
      triggerToast(
        mw.strippedParams.length > 0
          ? tx(
              `Privacy Middleware: Cleaned ${mw.strippedParams.length} tracking tokens from URL`,
              `প্রাইভেসি মিডলওয়্যার: URL থেকে ${mw.strippedParams.length}টি ট্র্যাকিং টোকেন মুছে ফেলা হয়েছে`
            )
          : tx(
              'Privacy Middleware: Cleaned tracking redirect from URL',
              'প্রাইভেসি মিডলওয়্যার: URL থেকে ট্র্যাকিং রিডাইরেক্ট পরিষ্কার করা হয়েছে'
            )
      );
    }

    // Link Clinic Pre-Flight Audit
    const audit = auditUrlSecurity(cleanUrl);
    if (!audit.isSafe && audit.riskLevel === 'dangerous') {
      setCurrentThreatAudit(audit);
      setPendingSafeUrl(cleanUrl);
      return;
    }

    if (!isAndroidShell && isInlineViewableDocUrl(cleanUrl)) {
      openRemoteDocumentInViewer(cleanUrl);
      return;
    }

    executeNavigate(cleanUrl);
  };

  const handleProceedThreat = () => {
    if (pendingSafeUrl) {
      executeNavigate(pendingSafeUrl);
      setPendingSafeUrl(null);
    }
    setCurrentThreatAudit(null);
  };

  const handleCancelThreat = () => {
    setCurrentThreatAudit(null);
    setPendingSafeUrl(null);
    triggerToast(
      tx('OMARVIO Link Clinic: Returned to safety.', 'OMARVIO লিংক ক্লিনিক: নিরাপদ পেজে ফিরে আসা হয়েছে।')
    );
  };

  const handleGoBack = React.useCallback(() => {
    if (isDesktopUnifiedUi && activeTab.url && !activeTab.url.startsWith('search:')) {
      navDesktopBack();
      return;
    }
    const target = tabs.find((tab) => tab.id === activeTabId);
    if (!target) return;
    const { updatedTab } = BrowserHistory.goBackInTab(target, (u) => extractSafeHostname(u));
    setTabs((prev) => prev.map((tab) => (tab.id === activeTabId ? updatedTab : tab)));
  }, [activeTabId, activeTab.url, isDesktopUnifiedUi, tabs]);

  const handleGoForward = React.useCallback(() => {
    if (isDesktopUnifiedUi && activeTab.url && !activeTab.url.startsWith('search:')) {
      navDesktopForward();
      return;
    }
    const target = tabs.find((tab) => tab.id === activeTabId);
    if (!target) return;
    const { updatedTab } = BrowserHistory.goForwardInTab(target, (u) => extractSafeHostname(u));
    setTabs((prev) => prev.map((tab) => (tab.id === activeTabId ? updatedTab : tab)));
  }, [activeTabId, activeTab.url, isDesktopUnifiedUi, tabs]);

  const handleReload = () => {
    if (!activeTab.url) return;
    if (isDesktopUnifiedUi && !activeTab.url.startsWith('search:')) {
      OmarvioPlatformBridge.navAction('reload');
      return;
    }
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id === activeTabId) {
          return { ...tab, isLoading: true };
        }
        return tab;
      })
    );
  };

  const handleGoHome = () => {
    handleNavigate('');
  };

  const handleUrlChangeFromFrame = (newUrl: string, targetTabId?: string) => {
    const idToUpdate = targetTabId || activeTabId;
    if (BrowserHistory.isSkippableHistoryUrl(newUrl)) {
      return;
    }
    const mw = runAdblockerMiddleware({
      url: newUrl,
      resourceType: 'document',
      recordStats: false,
    });
    if (!mw.allowed) {
      triggerToast(
        mw.blockedBy === 'ad'
          ? tx(
              'Ads Filtering blocked a frame navigation attempt.',
              'বিজ্ঞাপন ফিল্টারিং একটি ফ্রেম নেভিগেশন প্রচেষ্টা ব্লক করেছে।'
            )
          : tx(
              'Aggressive Tracker Blocking stopped a tracker navigation attempt.',
              'অ্যাগ্রেসিভ ট্র্যাকার ব্লকিং একটি ট্র্যাকার নেভিগেশন থামিয়েছে।'
            )
      );
      return;
    }
    const cleanUrl = mw.cleanedUrl;
    if (!cleanUrl || BrowserHistory.isSkippableHistoryUrl(cleanUrl)) return;

    const targetTab = tabs.find((t) => t.id === idToUpdate);
    if (targetTab && !targetTab.isIncognito) {
      addBrowsingHistory(cleanUrl);
    }

    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== idToUpdate) return tab;
        return BrowserHistory.recordNavigation(
          tab,
          cleanUrl,
          (u) => extractSafeHostname(u),
          { isLoading: false, fromFrame: true, skipHistoryPersist: true }
        );
      })
    );
  };

  const hasOpenOverlay = Boolean(
    isAppLauncherOpen ||
      isTrackerRadarOpen ||
      isPowerToolsOpen ||
      isScratchpadSidebarOpen ||
      activeDocItem ||
      currentThreatAudit ||
      addToHomeModal.isOpen ||
      isPanicModalOpen ||
      isClearDataOpen ||
      isSiteControlsOpen ||
      isShareModalOpen ||
      isLensOpen ||
      isAiModalOpen ||
      isDefaultBrowserModalOpen ||
      isDownloadsOpen ||
      isSettingsOpen ||
      isTabSwitcherOpen ||
      isChromeMenuOpen ||
      isSearchOverlayOpen ||
      isFindInPageOpen ||
      isTranslateBarOpen
  );

  const closeTopOverlay = (): boolean => {
    if (isPowerToolsOpen) {
      setIsPowerToolsOpen(false);
      return true;
    }
    if (isTrackerRadarOpen) {
      setIsTrackerRadarOpen(false);
      return true;
    }
    if (isAppLauncherOpen) {
      setIsAppLauncherOpen(false);
      return true;
    }
    if (isScratchpadSidebarOpen) {
      handleSetScratchpadSidebarOpen(false);
      return true;
    }
    if (activeDocItem) {
      setActiveDocItem(null);
      return true;
    }
    if (currentThreatAudit) {
      handleCancelThreat();
      return true;
    }
    if (addToHomeModal.isOpen) {
      setAddToHomeModal((prev) => ({ ...prev, isOpen: false }));
      return true;
    }
    if (isPanicModalOpen) {
      setIsPanicModalOpen(false);
      return true;
    }
    if (isClearDataOpen) {
      setIsClearDataOpen(false);
      return true;
    }
    if (isSiteControlsOpen) {
      setIsSiteControlsOpen(false);
      return true;
    }
    if (isShareModalOpen) {
      setIsShareModalOpen(false);
      return true;
    }
    if (isLensOpen) {
      setIsLensOpen(false);
      return true;
    }
    if (isAiModalOpen) {
      setIsAiModalOpen(false);
      return true;
    }
    if (isDefaultBrowserModalOpen) {
      setIsDefaultBrowserModalOpen(false);
      return true;
    }
    if (isDownloadsOpen) {
      setIsDownloadsOpen(false);
      return true;
    }
    if (isSettingsOpen) {
      setIsSettingsOpen(false);
      return true;
    }
    if (isTabSwitcherOpen) {
      setIsTabSwitcherOpen(false);
      return true;
    }
    if (isChromeMenuOpen) {
      setIsChromeMenuOpen(false);
      return true;
    }
    if (isSearchOverlayOpen) {
      setIsSearchOverlayOpen(false);
      return true;
    }
    if (isFindInPageOpen) {
      setIsFindInPageOpen(false);
      return true;
    }
    if (isTranslateBarOpen) {
      setIsTranslateBarOpen(false);
      return true;
    }
    return false;
  };

  const stepBackNavigation = (): 'handled' | 'at_home' => {
    if (!hasOpenOverlay && splitSecondUrl) {
      if (splitHistory.length > 0) {
        const prevUrl = splitHistory[splitHistory.length - 1];
        setSplitHistory((prev) => prev.slice(0, -1));
        setSplitSecondUrl(prevUrl);
        setSplitOmniboxInput(
          prevUrl.startsWith('search:omarvio:')
            ? decodeURIComponent(prevUrl.slice('search:omarvio:'.length))
            : prevUrl
        );
        OmarvioPlatformBridge.setSplitScreen(true, prevUrl);
        return 'handled';
      }
      setSplitSecondUrl(null);
      setSplitHistory([]);
      setIsSplitTabPickerOpen(false);
      OmarvioPlatformBridge.setSplitScreen(false, '');
      triggerToast(tx('Split-Screen view closed', 'স্প্লিট-স্ক্রিন বন্ধ করা হয়েছে'));
      return 'handled';
    }
    return BrowserHistory.stepBack({
      hasOpenOverlay,
      closeTopOverlay,
      activeTab,
      closeReadingMode: (tabId) => handleToggleReadingMode(false, tabId),
      goBack: () => {
        const navState = BrowserHistory.getTabNavigationState(activeTab);
        if (!navState.canGoBack) return false;
        handleGoBack();
        return true;
      },
    });
  };

  const stepBackRef = React.useRef(stepBackNavigation);
  stepBackRef.current = stepBackNavigation;

  const rawNavState = BrowserHistory.getTabNavigationState(activeTab);
  const activeNavState = React.useMemo(() => {
    if (isDesktopUnifiedUi && activeTab.url && !activeTab.url.startsWith('search:')) {
      return {
        canGoBack: desktopNavFlags.canGoBack,
        canGoForward: desktopNavFlags.canGoForward,
      };
    }
    return rawNavState;
  }, [isDesktopUnifiedUi, activeTab.url, desktopNavFlags, rawNavState]);

  // Sync unified BrowserHistory snapshot & explicit Back/Forward handlers across all shells
  useEffect(() => {
    BrowserHistory.registerActions({
      onBack: handleGoBack,
      onForward: handleGoForward,
      onGoHome: () => handleNavigate(''),
    });
    BrowserHistory.syncSnapshot({
      tabId: activeTab.id,
      url: activeTab.url,
      title: activeTab.title || 'New Tab',
      canGoBack: activeNavState.canGoBack,
      canGoForward: activeNavState.canGoForward,
      isLoading: activeTab.isLoading,
      hasOpenOverlay,
    });
  }, [
    activeTab.id,
    activeTab.url,
    activeTab.title,
    activeTab.isLoading,
    activeNavState.canGoBack,
    activeNavState.canGoForward,
    hasOpenOverlay,
    handleGoBack,
    handleGoForward,
  ]);

  // Keep user-activated history layers armed so multi-step hardware/gesture Back never skips out of the app
  useEffect(() => {
    if (
      hasOpenOverlay ||
      Boolean(splitSecondUrl) ||
      activeTab.isReadingMode ||
      activeTab.historyIndex > 0 ||
      Boolean(activeTab.url)
    ) {
      BrowserHistory.armHistoryGuard(true);
    }
  }, [hasOpenOverlay, splitSecondUrl, activeTab.isReadingMode, activeTab.historyIndex, activeTab.url]);

  // Synchronize browser history, Android hybrid bridge, Desktop bridge, and popstate Back navigation
  useEffect(() => {
    return BrowserHistory.registerPopStateGuard({
      onStepBack: () => stepBackRef.current(),
      onExitWarn: () =>
        triggerToast(
          getLanguage() === 'bn'
            ? 'অ্যাপ থেকে বের হতে আবার Back চাপুন'
            : 'Press Back again to exit'
        ),
      exitWindowMs: 2000,
    });
  }, []);

  // 1-Tap Ghost Panic Wipe
  const handlePanicWipe = () => {
    clearNativeAndroidBrowsingData();
    clearAllTabTrackerRecords();
    resetAdblockStats();
    setLiveBlockedCount(0);
    OmarvioPlatformBridge.resetTrackerStats();
    try {
      sessionStorage.clear();
      localStorage.clear();
    } catch {}
    clearAllScratchpadNotes();
    handleSetScratchpadSidebarOpen(false);
    triggerServiceWorkerPanicWipe();
    const freshTab = createDefaultTab('tab-fresh');
    setTabs([freshTab]);
    setActiveTabId(freshTab.id);
    setIsPanicModalOpen(false);
    setActiveMedia(null);
    clearLockScreenMediaSession();
    triggerToast(
      tx(
        'Ghost Wipe Complete: All sessions, tabs, tracker counts & caches permanently destroyed.',
        'ঘোস্ট ওয়াইপ সম্পন্ন: সকল সেশন, ট্যাব, ট্র্যাকার কাউন্ট ও ক্যাশ স্থায়ীভাবে মুছে ফেলা হয়েছে।'
      )
    );
  };

  const handleToggleOledDark = () => {
    const next = toggleOledDarkMode();
    setIsOledDark(next);
    triggerToast(
      next
        ? tx('OLED True Black Dark Mode activated', 'OLED ট্রু ব্ল্যাক ডার্ক মোড চালু হয়েছে')
        : tx('Standard display restored', 'স্ট্যান্ডার্ড ডিসপ্লে ফিরে এসেছে')
    );
  };

  const handleTranslateWebPage = () => {
    if (!activeTab.url) {
      const res = translateCurrentPage(currentLang);
      triggerToast(res.message);
      return;
    }
    setIsTranslateBarOpen((prev) => !prev);
  };

  const handleListenCurrentPage = () => {
    if (!activeTab.url) {
      triggerToast(
        tx(
          'Open a website or article first to listen',
          'শোনার জন্য আগে একটি ওয়েবসাইট বা আর্টিকেল খুলুন'
        )
      );
      return;
    }
    handleToggleReadingMode(true, activeTabId, true);
  };

  // Subscribe to Desktop WebContentsView state updates & keep Electron chrome height synced
  useEffect(() => {
    if (!isDesktopUnifiedUi || !window.OmarvioDesktop?.onState) return;
    const unsubscribe = window.OmarvioDesktop.onState((dState) => {
      if (Array.isArray(dState.tabs) && dState.tabs.length > 0) {
        setTabs((prev) => {
          const prevMap = new Map(prev.map((t) => [t.id, t]));
          return dState.tabs.map((dt) => {
            const existing = prevMap.get(dt.id);
            const preservedLocalSearch =
              existing && existing.url.startsWith('search:omarvio:') && !dt.url
                ? existing.url
                : dt.url;
            return {
              ...(existing || createDefaultTab(dt.id, dt.isIncognito)),
              id: dt.id,
              title: existing && preservedLocalSearch.startsWith('search:omarvio:')
                ? existing.title
                : dt.title || 'New Tab',
              url: preservedLocalSearch,
              isSleeping: dt.isSleeping,
              isIncognito: dt.isIncognito,
              isSandboxed: Boolean(dt.isSandboxed),
              history: preservedLocalSearch ? [preservedLocalSearch] : [],
              historyIndex: preservedLocalSearch ? 0 : -1,
            };
          });
        });
      }
      if (dState.activeTabId) {
        setActiveTabId(dState.activeTabId);
      }
      setDesktopNavFlags({
        canGoBack: Boolean(dState.canGoBack),
        canGoForward: Boolean(dState.canGoForward),
      });
      if (typeof dState.blockedCount === 'number') {
        if (dState.blockedCount > 0) {
          syncNativeAdblockDelta(dState.blockedCount);
        }
        setLiveBlockedCount(dState.blockedCount);
      }
      if (typeof dState.splitScreenUrl === 'string') {
        setSplitSecondUrl(dState.splitScreenUrl || null);
      }
    });
    void window.OmarvioDesktop.getState?.();
    return unsubscribe;
  }, [isDesktopUnifiedUi]);

  // Sync native Android blocked tracker delta into shared adblockStats on mount & resume
  useEffect(() => {
    if (!isAndroidShell) return;
    const syncAndroidCount = () => {
      try {
        const count = Number(window.OmarvioAndroid?.getBlockedCount?.() || 0);
        if (count > 0) {
          syncNativeAdblockDelta(count);
        }
      } catch {}
    };
    syncAndroidCount();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAndroidCount();
      }
    };
    window.addEventListener('focus', syncAndroidCount);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', syncAndroidCount);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isAndroidShell]);

  // Sync Electron unified top chrome height when Home, Search view, Reader Mode, or overlays open
  useEffect(() => {
    if (isDesktopUnifiedUi) {
      const needsExpandedViewport =
        !activeTab.url ||
        activeTab.url.startsWith('search:') ||
        activeTab.url.startsWith('doc:') ||
        Boolean(activeTab.isReadingMode) ||
        hasOpenOverlay;
      OmarvioPlatformBridge.setChromeExpanded(needsExpandedViewport);
    }
  }, [isDesktopUnifiedUi, activeTab.url, activeTab.isReadingMode, hasOpenOverlay]);

  // Measure actual rendered top chrome height (header + TabBar + Translate/Find bars)
  // so Desktop WebContentsView always sits strictly below the unified toolbar with zero upward clipping
  useEffect(() => {
    if (!isDesktopUnifiedUi) return;
    const el = desktopTopChromeRef.current;
    if (!el) return;
    const pushHeight = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 0) {
        OmarvioPlatformBridge.setToolbarHeight(Math.ceil(rect.height));
      }
    };
    pushHeight();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(pushHeight);
      ro.observe(el);
    }
    window.addEventListener('resize', pushHeight);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', pushHeight);
    };
  }, [isDesktopUnifiedUi, activeTab.url, isTranslateBarOpen, isFindInPageOpen]);

  const handleSwipeOmniboxTab = (dir: 'prev' | 'next') => {
    if (tabs.length < 2) return;
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    if (idx === -1) return;
    const nextIdx = dir === 'next' ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
    handleSelectTab(tabs[nextIdx].id);
  };

  const handleOpenSandboxedTab = (targetUrl = '') => {
    const resolved = targetUrl ? resolveNavigableUrl(targetUrl) : '';
    if (resolved && OmarvioPlatformBridge.openSandboxedTab(resolved)) {
      triggerToast(tx('Opened isolated sandboxed session', 'আইসোলেটেড স্যান্ডবক্স সেশন খোলা হয়েছে'));
      return;
    }
    const sandboxTab: Tab = {
      ...createDefaultTab(undefined, true),
      isSandboxed: true,
      workspace: 'burn',
      url: resolved,
      title: resolved ? extractSafeHostname(resolved) : 'Sandboxed Tab',
      history: [resolved],
      isLoading: Boolean(resolved),
    };
    setTabs((prev) => [...prev, sandboxTab]);
    setActiveTabId(sandboxTab.id);
    triggerToast(tx('Sandboxed isolated tab opened', 'সুরক্ষিত স্যান্ডবক্স ট্যাব খোলা হয়েছে'));
  };

  const handleSetTabWorkspace = (tabId: string, workspace?: Tab['workspace']) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, workspace } : t))
    );
    triggerToast(
      workspace
        ? tx(`Moved tab to ${workspace} workspace`, `ট্যাবটি ${workspace} ওয়ার্কস্পেসে যুক্ত হয়েছে`)
        : tx('Workspace label cleared', 'ওয়ার্কস্পেস লেবেল সরানো হয়েছে')
    );
  };

  const handleSetTabExpiry = (tabId: string, expiresAt?: number) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, expiresAt } : t))
    );
    triggerToast(
      expiresAt
        ? tx('Time-Capsule auto-close scheduled', 'টাইম-ক্যাপসুল অটো-ক্লোজ সেট করা হয়েছে')
        : tx('Auto-close timer removed', 'অটো-ক্লোজ টাইমার সরানো হয়েছে')
    );
  };

  const navigateSplitUrl = React.useCallback(
    (rawInput: string, pushHistory = true, engineOverride?: 'omarvio' | 'google' | 'duckduckgo' | 'bing' | 'brave') => {
      const trimmed = (rawInput || '').trim();
      if (!trimmed) return;
      const activeSplitEngine = engineOverride || splitEngine;
      const isDirectScheme = /^(https?:\/\/|search:|doc:|about:|blob:|data:)/i.test(trimmed);
      const isHostLike = !/\s/.test(trimmed) && trimmed.includes('.');
      let resolved = trimmed;
      if (isDirectScheme) {
        resolved = trimmed;
      } else if (isHostLike) {
        resolved = `https://${trimmed}`;
      } else {
        if (activeSplitEngine === 'omarvio') {
          resolved = `search:omarvio:${encodeURIComponent(trimmed)}`;
        } else if (activeSplitEngine === 'google') {
          resolved = `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
        } else if (activeSplitEngine === 'duckduckgo') {
          resolved = `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
        } else if (activeSplitEngine === 'bing') {
          resolved = `https://www.bing.com/search?q=${encodeURIComponent(trimmed)}`;
        } else {
          resolved = `https://search.brave.com/search?q=${encodeURIComponent(trimmed)}`;
        }
      }
      const prevSplit = splitSecondUrlRef.current;
      if (pushHistory && prevSplit && prevSplit !== resolved) {
        setSplitHistory((h) => [...h.slice(-19), prevSplit]);
      }
      setSplitSecondUrl(resolved);
      splitSecondUrlRef.current = resolved;
      setSplitOmniboxInput(
        resolved.startsWith('search:omarvio:')
          ? decodeURIComponent(resolved.slice('search:omarvio:'.length))
          : resolved
      );
      setIsSplitTabPickerOpen(false);
      OmarvioPlatformBridge.setSplitScreen(true, resolved);
    },
    [splitEngine]
  );

  const handleSplitBack = () => {
    if (splitHistory.length === 0) return;
    const prevUrl = splitHistory[splitHistory.length - 1];
    setSplitHistory((prev) => prev.slice(0, -1));
    setSplitSecondUrl(prevUrl);
    setSplitOmniboxInput(
      prevUrl.startsWith('search:omarvio:')
        ? decodeURIComponent(prevUrl.slice('search:omarvio:'.length))
        : prevUrl
    );
    OmarvioPlatformBridge.setSplitScreen(true, prevUrl);
  };

  const handleSwapSplitWithMain = () => {
    if (!splitSecondUrl) return;
    const mainUrl = activeTab.url || '';
    const nextMain = splitSecondUrl;
    if (mainUrl) {
      navigateSplitUrl(mainUrl, false);
    } else {
      setSplitSecondUrl(null);
      setSplitHistory([]);
      OmarvioPlatformBridge.setSplitScreen(false, '');
    }
    executeNavigate(nextMain);
    triggerToast(tx('Swapped Split pane with main view', 'স্প্লিট ও মেইন পেজ অদল-বদল হয়েছে'));
  };

  const handleToggleSplitScreen = () => {
    if (splitSecondUrl) {
      setSplitSecondUrl(null);
      setSplitHistory([]);
      setIsSplitTabPickerOpen(false);
      OmarvioPlatformBridge.setSplitScreen(false, '');
      triggerToast(tx('Split-Screen view closed', 'স্প্লিট-স্ক্রিন বন্ধ করা হয়েছে'));
      return;
    }
    const secondary = 'search:omarvio:OMARVIO';
    setSplitHistory([]);
    setSplitSecondUrl(secondary);
    setSplitOmniboxInput('OMARVIO');
    setIsSplitTabPickerOpen(false);
    OmarvioPlatformBridge.setSplitScreen(true, secondary);
    triggerToast(tx('Split-Screen active (2 pages side by side)', 'স্প্লিট-স্ক্রিন চালু হয়েছে'));
  };

  const handleExportCleanPdf = async () => {
    const title = activeTab.title || 'OMARVIO_Document';
    const nativeOk = await OmarvioPlatformBridge.exportCleanPdf(title);
    if (nativeOk) {
      triggerToast(tx('Exported clean PDF locally', 'ক্লিন PDF ডিভাইসে সেভ হয়েছে'));
      return;
    }
    const blob = generateTextPdfBlob({
      title,
      sourceUrl: activeTab.url || window.location.href,
      paragraphs: [
        `Document exported locally by OMARVIO Zero-Server PDF Engine.`,
        `Title: ${title}`,
        `Source URL: ${activeTab.url || 'omarvio://home'}`,
        `Note: Open Clean Reader Mode on any article for full extracted paragraphs.`,
      ],
    });
    triggerLocalPdfSave(blob, title, activeTab.url);
    triggerToast(tx('Clean PDF generated offline (%PDF-1.4)', 'অফলাইন ক্লিন PDF তৈরি ও সেভ হয়েছে'));
  };

  const handleDropLocalFile = (e: React.DragEvent<HTMLDivElement>) => {
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'txt', 'md', 'csv', 'json', 'html'].includes(ext)) return;
    e.preventDefault();
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const docType: DownloadedItem['type'] = ext === 'pdf' ? 'pdf' : 'doc';
      setActiveDocItem({
        id: `drop-${Date.now()}`,
        title: file.name,
        type: docType,
        size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        date: new Date().toLocaleTimeString(),
        url: ext === 'pdf' ? content : '#',
        content: ext === 'pdf' ? undefined : content,
      });
    };
    if (ext === 'pdf') {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  };

  const activeTabHostLabel = activeTab.url ? extractSafeHostname(activeTab.url) : '';
  const activeTabDisplayTitle = activeTab.url
    ? (activeTab.title && activeTab.title !== 'New Tab' ? activeTab.title : activeTabHostLabel)
    : (activeTab.isIncognito ? 'Incognito New Tab' : 'OMARVIO Home');

  const [tabNavAnnouncement, setTabNavAnnouncement] = useState<string>('');
  const prevTabIdRef = React.useRef<string>(activeTabId);
  const prevTabUrlRef = React.useRef<string>(activeTab.url);
  const prevTabsCountRef = React.useRef<number>(tabs.length);

  useEffect(() => {
    const tabChanged = prevTabIdRef.current !== activeTabId;
    const countChanged = prevTabsCountRef.current !== tabs.length;
    const returnedHome = Boolean(prevTabUrlRef.current) && !activeTab.url;
    const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === activeTabId));

    if (tabChanged || countChanged || returnedHome) {
      const hostSuffix =
        activeTabHostLabel && activeTabDisplayTitle !== activeTabHostLabel
          ? ` (${activeTabHostLabel})`
          : '';
      const modeSuffix = `${activeTab.isIncognito ? ', Incognito' : ''}${
        activeTab.isSleeping ? ', Sleeping' : ''
      }`;

      let nextMsg = '';
      if (!activeTab.url && returnedHome && !tabChanged) {
        nextMsg = `Navigated to ${activeTabDisplayTitle}.`;
      } else if (tabs.length > prevTabsCountRef.current && tabChanged) {
        nextMsg = `Opened new tab ${activeIndex + 1} of ${tabs.length}: ${activeTabDisplayTitle}${hostSuffix}${modeSuffix}.`;
      } else if (tabs.length < prevTabsCountRef.current) {
        nextMsg = `Tab closed. Active tab ${activeIndex + 1} of ${tabs.length}: ${activeTabDisplayTitle}${hostSuffix}${modeSuffix}.`;
      } else if (tabChanged) {
        nextMsg = `Switched to tab ${activeIndex + 1} of ${tabs.length}: ${activeTabDisplayTitle}${hostSuffix}${modeSuffix}.`;
      }

      if (nextMsg) {
        setTabNavAnnouncement((prev) => (prev === nextMsg ? `${nextMsg} ` : nextMsg));
      }
    }

    prevTabIdRef.current = activeTabId;
    prevTabUrlRef.current = activeTab.url;
    prevTabsCountRef.current = tabs.length;
  }, [
    activeTabId,
    activeTab.url,
    activeTab.isIncognito,
    activeTab.isSleeping,
    activeTabDisplayTitle,
    activeTabHostLabel,
    tabs,
  ]);

  const rootPointerStateRef = React.useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    moved: boolean;
    targetEl: HTMLElement | null;
  } | null>(null);

  const clearRootPressedState = React.useCallback(() => {
    const active = rootPointerStateRef.current;
    if (active?.targetEl) {
      active.targetEl.removeAttribute('data-omarvio-pressed');
    }
    rootPointerStateRef.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener('blur', clearRootPressedState);
    return () => window.removeEventListener('blur', clearRootPressedState);
  }, [clearRootPressedState]);

  const handleRootPointerDownCapture = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      try {
        document.documentElement.dataset.omarvioPointerType = e.pointerType || 'touch';
      } catch {}

      clearRootPressedState();

      const rawTarget = e.target as HTMLElement | null;
      const interactive = rawTarget?.closest?.(
        'button, a, input, select, textarea, summary, details, label, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], [tabindex]:not([tabindex="-1"]), .cursor-pointer'
      ) as HTMLElement | null;

      if (interactive) {
        const isDisabled =
          interactive.hasAttribute('disabled') ||
          interactive.getAttribute('aria-disabled') === 'true';

        if (!isDisabled) {
          interactive.setAttribute('data-omarvio-pressed', 'true');
        }
      }

      rootPointerStateRef.current = {
        pointerId: e.pointerId,
        pointerType: e.pointerType || 'touch',
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        targetEl: interactive,
      };
    },
    [clearRootPressedState]
  );

  const handleRootPointerMoveCapture = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const active = rootPointerStateRef.current;
      if (!active || active.pointerId !== e.pointerId || active.moved) return;
      const slop = active.pointerType === 'mouse' ? 6 : 10;
      if (Math.hypot(e.clientX - active.startX, e.clientY - active.startY) > slop) {
        active.moved = true;
        if (active.targetEl) {
          active.targetEl.removeAttribute('data-omarvio-pressed');
        }
      }
    },
    []
  );

  const handleRootPointerUpCapture = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const active = rootPointerStateRef.current;
      if (active && active.pointerId !== e.pointerId) return;

      const wasCleanTap = Boolean(active && !active.moved);
      const tappedEl = (e.target as HTMLElement | null) || active?.targetEl || null;
      clearRootPressedState();

      if (wasCleanTap && (e.pointerType === 'touch' || e.pointerType === 'pen') && tappedEl) {
        const editable = tappedEl.closest?.('input, textarea') as
          | HTMLInputElement
          | HTMLTextAreaElement
          | null;
        if (editable && !editable.disabled && !editable.readOnly) {
          const nonTextTypes = new Set(['checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'range', 'color']);
          const isTextEditable =
            editable.tagName === 'TEXTAREA' ||
            !nonTextTypes.has((editable as HTMLInputElement).type || 'text');
          if (isTextEditable) {
            queueMicrotask(() => {
              if (document.activeElement !== editable) {
                try {
                  editable.focus({ preventScroll: true });
                } catch {}
              }
            });
          }
        }
      }
    },
    [clearRootPressedState]
  );

  const handleRootPointerCancelCapture = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const active = rootPointerStateRef.current;
      if (!active || active.pointerId === e.pointerId) {
        clearRootPressedState();
      }
    },
    [clearRootPressedState]
  );

  return (
    <div
      onPointerDownCapture={handleRootPointerDownCapture}
      onPointerMoveCapture={handleRootPointerMoveCapture}
      onPointerUpCapture={handleRootPointerUpCapture}
      onPointerCancelCapture={handleRootPointerCancelCapture}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
      }}
      onDrop={handleDropLocalFile}
      className={`relative w-full h-[100dvh] flex flex-col bg-slate-50 text-slate-900 dark:bg-[#060913] dark:text-slate-100 [.omarvio-oled_&]:bg-black overflow-hidden font-sans touch-manipulation ${
        isOledDark ? 'bg-black' : ''
      }`}
    >
      {/* Night Eye-Shield Warm Amber Overlay */}
      {nightShield.enabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] transition-opacity"
          style={{
            backgroundColor: `rgba(255, 162, 60, ${Math.min(0.42, (nightShield.warmth / 100) * 0.45)})`,
            mixBlendMode: 'multiply',
          }}
        />
      )}

      {/* Screen Reader Live Announcement for Tab Switches, Tab Lifecycle & Home Navigation */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {tabNavAnnouncement}
      </div>
      {/* Branded Initialization Splash Screen */}
      <SplashScreen
        isVisible={isSplashMounted}
        isExiting={isSplashExiting}
        progress={splashProgress}
        stageLabel={splashStageLabel}
        showSkip={showSplashSkip}
        isOledDark={isOledDark}
        language={currentLang}
        onSkip={dismissSplash}
      />

      {/* Smart Auto-Hide "Add to Home Screen" Banner (shown only on Home, hidden inside active tabs & native shells) */}
      {!isEmbeddedNativeShell && !activeTab.url && <InstallBanner />}

      <div ref={desktopTopChromeRef} className="w-full shrink-0 z-30 flex flex-col">
      {/* Unified Top Browser Header (Shown in Web PWA and Unified Desktop Shell; hidden in Android shell where native toolbar handles top bar) */}
      {(!isEmbeddedNativeShell || isDesktopUnifiedUi) && (
      <header
        role="banner"
        aria-label="Browser toolbar and address bar"
        className={`w-full max-w-full overflow-x-clip border-b px-2.5 sm:px-4 py-2 flex flex-col gap-1.5 z-30 safe-top shadow-sm transition-colors bg-white border-slate-200 dark:bg-[#18191c] dark:border-neutral-800 [.omarvio-oled_&]:bg-black [.omarvio-oled_&]:border-neutral-900`}
      >
        <div className="w-full min-w-0 flex items-center gap-1 sm:gap-1.5">
          {/* Desktop Navigation buttons (hidden on mobile, where bottom bar is used) */}
          <div className="hidden md:flex items-center gap-1 shrink-0" role="group" aria-label="Page history navigation">
            <button
              type="button"
              onClick={() => BrowserHistory.triggerBack(handleGoBack)}
              disabled={!activeNavState.canGoBack}
              aria-label="Go back"
              aria-disabled={!activeNavState.canGoBack}
              className={`p-1.5 rounded-full transition-colors touch-manipulation ${
                activeNavState.canGoBack
                  ? 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 cursor-pointer'
                  : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
              }`}
              title="Back"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => BrowserHistory.triggerForward(handleGoForward)}
              disabled={!activeNavState.canGoForward}
              aria-label="Go forward"
              aria-disabled={!activeNavState.canGoForward}
              className={`p-1.5 rounded-full transition-colors touch-manipulation ${
                activeNavState.canGoForward
                  ? 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 cursor-pointer'
                  : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
              }`}
              title="Forward"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleReload}
              disabled={!activeTab.url}
              aria-label={activeTab.isLoading ? 'Reloading current page' : 'Reload current page'}
              aria-disabled={!activeTab.url}
              className={`p-1.5 rounded-full transition-colors touch-manipulation ${
                activeTab.url
                  ? 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 cursor-pointer'
                  : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
              }`}
              title="Reload"
            >
              <RotateCw className={`w-4 h-4 ${activeTab.isLoading ? 'animate-spin text-cyan-500 dark:text-cyan-400' : ''}`} aria-hidden="true" />
            </button>
          </div>

          {/* Left Anchor: Brand Mark on Home / Home Icon during active browsing */}
          {!activeTab.url ? (
            <button
              type="button"
              onClick={handleGoHome}
              title="OMARVIO Home"
              aria-label="OMARVIO Home"
              className="p-1 sm:px-2 sm:py-1 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-colors touch-manipulation active:scale-95 shrink-0 flex items-center cursor-pointer"
            >
              <HeaderBranding compact={true} hideTextOnMobile={true} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoHome}
              className="p-1.5 sm:p-2 rounded-full text-cyan-600 dark:text-cyan-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors touch-manipulation active:scale-95 shrink-0 cursor-pointer"
              title="Home"
              aria-label="Return to browser home"
            >
              <Home className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </button>
          )}

          {/* Unified Omnibox Address & Search Bar (Shown ONLY during active browsing; Home has its own full search bar) */}
          {activeTab.url ? (
            <div className="flex-1 min-w-0">
              <Omnibox
                currentUrl={activeTab.url}
                isLoading={activeTab.isLoading}
                onNavigate={handleNavigate}
                onGoHome={handleGoHome}
                onNewTab={handleNewTab}
                onOpenLens={() => {
                  if (!OmarvioPlatformBridge.openNativeQrScanner()) {
                    setIsLensOpen(true);
                  }
                }}
                onOpenSearchOverlay={() => handleOpenSearchSuggestions(activeTab.url)}
                onOpenSiteControls={() => {
                  if (!OmarvioPlatformBridge.openNativeSiteControls()) {
                    setIsSiteControlsOpen(true);
                  }
                }}
                onSwipeTab={handleSwipeOmniboxTab}
                onOpenTabSwitcher={() => setIsTabSwitcherOpen(true)}
              />
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {/* Right Action Controls (Unified across Home & Browsing modes) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Quick Reading Mode Toggle: visible on tablet/desktop */}
            <button
              type="button"
              onClick={() => handleToggleReadingMode()}
              disabled={!activeTab.url}
              aria-label={activeTab.isReadingMode ? t('exitReaderMode') : t('readingMode')}
              aria-pressed={!!activeTab.isReadingMode}
              title={
                activeTab.isReadingMode
                  ? t('exitReaderMode')
                  : tx(
                      'Reading Mode (Strip sidebars, ads & footers)',
                      'রিডিং মোড (সাইডবার, বিজ্ঞাপন ও ফুটার সরান)'
                    )
              }
              className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center transition-colors active:scale-95 shrink-0 touch-manipulation ${
                !activeTab.url
                  ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-50'
                  : activeTab.isReadingMode
                  ? 'bg-cyan-500/20 border border-cyan-500/60 text-cyan-700 dark:text-cyan-300 cursor-pointer'
                  : 'text-slate-600 dark:text-[#c4c7c5] hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] cursor-pointer'
              }`}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Quick Translate Button: visible on tablet/desktop */}
            <button
              type="button"
              onClick={handleTranslateWebPage}
              title={t('translatePage')}
              aria-label={t('translatePage')}
              aria-expanded={isTranslateBarOpen}
              className="hidden sm:flex w-8 h-8 rounded-lg text-slate-600 dark:text-[#c4c7c5] hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            >
              <Languages className="w-4 h-4 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
            </button>

            {/* Quick Smart Share: visible on tablet/desktop */}
            <button
              type="button"
              onClick={handleShare}
              title={tx('Smart Share & QR Code', 'স্মার্ট শেয়ার ও কিউআর কোড')}
              aria-label={tx('Share current webpage or QR code', 'বর্তমান পেজ বা কিউআর কোড শেয়ার করুন')}
              className="hidden sm:flex w-8 h-8 rounded-lg text-slate-600 dark:text-[#c4c7c5] hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            >
              <Share2 className="w-4 h-4 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
            </button>

            {/* Quick Scratchpad Sidebar Toggle: visible on tablet/desktop (Alt+N) */}
            <button
              type="button"
              onClick={() => handleSetScratchpadSidebarOpen(!isScratchpadSidebarOpen)}
              title={tx('Quick Scratchpad Sidebar (Alt+N)', 'কুইক স্ক্র্যাচপ্যাড সাইডবার (Alt+N)')}
              aria-label={tx('Toggle Quick Scratchpad sidebar', 'কুইক স্ক্র্যাচপ্যাড সাইডবার খুলুন বা বন্ধ করুন')}
              aria-pressed={isScratchpadSidebarOpen}
              className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation ${
                isScratchpadSidebarOpen
                  ? 'bg-cyan-500/20 border border-cyan-500/60 text-cyan-700 dark:text-cyan-300'
                  : 'text-slate-600 dark:text-[#c4c7c5] hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043]'
              }`}
            >
              <NotebookPen className="w-4 h-4 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
            </button>

            {/* Privacy Shield Badge -> Opens Live Tracker Radar & Privacy Score */}
            <button
              type="button"
              onClick={() => setIsTrackerRadarOpen(true)}
              title={`OMARVIO Tracker Radar (${liveBlockedCount} ads & trackers blocked)`}
              aria-label={`Open Tracker Radar, ${liveBlockedCount} ads and trackers blocked`}
              className="h-9 min-h-[36px] px-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/70 border border-cyan-200 dark:border-cyan-500/35 flex items-center gap-1 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            >
              <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="text-[10px] font-mono font-bold text-cyan-800 dark:text-cyan-200 tabular-nums">
                {liveBlockedCount}
              </span>
            </button>

            {/* 9-Dot OMARVIO App & Power Tools Suite Launcher */}
            <button
              type="button"
              onClick={() => setIsAppLauncherOpen(true)}
              title={tx('OMARVIO Suite & Power Tools (⠿)', 'ওমারভিও স্যুট ও পাওয়ার টুলস')}
              aria-label="Open OMARVIO App & Power Tools Suite"
              className="w-8 h-8 rounded-lg text-slate-600 dark:text-[#c4c7c5] hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            >
              <Grid3X3 className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Tab Counter Badge [N] */}
            <button
              type="button"
              onClick={() => setIsTabSwitcherOpen(true)}
              title="Tabs Overview"
              aria-label={`Open tabs overview, ${tabs.length} ${tabs.length === 1 ? 'tab' : 'tabs'} open`}
              className="w-8 h-8 rounded-lg border border-slate-300 dark:border-[#3c4043] bg-slate-100 dark:bg-[#28292c] text-slate-800 dark:text-[#e3e3e3] hover:text-slate-950 dark:hover:text-white hover:border-cyan-500/60 font-mono font-bold text-xs tabular-nums transition-colors flex items-center justify-center active:scale-95 shadow-xs cursor-pointer shrink-0 touch-manipulation"
            >
              {tabs.length}
            </button>

            {/* 3-Dot Overflow Menu */}
            <button
              type="button"
              onClick={() => setIsChromeMenuOpen(true)}
              title="More Options"
              aria-label="Open browser menu options"
              aria-expanded={isChromeMenuOpen}
              className="w-8 h-8 rounded-full text-slate-600 dark:text-[#c4c7c5] hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation"
            >
              <MoreVertical className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Desktop Horizontal Tab Bar (Visible on medium/large desktop screens) */}
        <div className="hidden md:block pt-0.5 min-w-0 overflow-hidden">
          <TabBar
            tabs={tabs}
            activeTabId={activeTabId}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onNewTab={handleNewTab}
          />
        </div>
      </header>
      )}

      {/* Top Browser Loading Progress Indicator */}
      {activeTab.isLoading && (
        <div
          role="progressbar"
          aria-label={`Loading ${activeTabDisplayTitle}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`Loading ${activeTabDisplayTitle}`}
          aria-busy="true"
          className="w-full h-1 bg-slate-200/90 dark:bg-slate-900/90 overflow-hidden z-40 relative"
        >
          <div className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 animate-pulse w-3/4 rounded-r-full shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
        </div>
      )}

      {/* Find in Page Floating Bar */}
      <FindInPageBar
        isOpen={isFindInPageOpen}
        activeUrl={activeTab.url}
        onClose={() => setIsFindInPageOpen(false)}
        onToast={triggerToast}
      />

      {/* Chrome-Style Live Page Translation Language Bar */}
      {isTranslateBarOpen && activeTab.url && (
        <div
          role="region"
          aria-label="Page translation language selector"
          className="w-full px-3 py-2 bg-slate-100 dark:bg-[#161b26] border-b border-cyan-500/30 flex items-center gap-1.5 overflow-x-auto z-30 shrink-0"
        >
          <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 shrink-0 mr-1 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('translatePage')}:</span>
          </span>
          {TRANSLATE_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => {
                setPageTranslateLang(lang.code);
                const handledNatively = OmarvioPlatformBridge.translatePage(lang.code);
                if (handledNatively) {
                  triggerToast(
                    lang.code === 'original'
                      ? tx('Restoring original webpage language...', 'ওয়েবপেজ মূল ভাষায় ফিরিয়ে আনা হচ্ছে...')
                      : tx(`Translating page to ${lang.nativeLabel}...`, `পেজটি ${lang.nativeLabel}-এ অনুবাদ করা হচ্ছে...`)
                  );
                } else {
                  triggerToast(translateCurrentPage(lang.code).message);
                }
              }}
              aria-pressed={pageTranslateLang === lang.code}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                pageTranslateLang === lang.code
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-transparent'
              }`}
            >
              {lang.nativeLabel}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIsTranslateBarOpen(false)}
            aria-label={t('close')}
            className="ml-auto p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
      </div>

      {/* Main Browser Viewport + Collapsible Scratchpad Sidebar */}
      <div className="flex-1 min-h-0 w-full flex overflow-hidden relative">
      <main
        role="main"
        aria-label="Active browser content viewport"
        className="flex-1 min-w-0 relative h-full overflow-hidden touch-manipulation bg-slate-50 dark:bg-[#060913] [.omarvio-oled_&]:bg-black"
      >
        {/* Contextual Floating Media Bar when playable YouTube/Facebook/Video is active */}
        {activeMedia && activeTab.url && !activeTab.isSleeping && (
          <MediaControllerFloating
            media={activeMedia}
            pageUrl={activeTab.url}
            pageTitle={activeTab.title}
            onClose={() => setActiveMedia(null)}
            onToast={triggerToast}
            onSleepTimerExpire={() => handleSleepTab(activeTabId)}
          />
        )}

        {!activeTab.url && (
          <BrowserHome
            onNavigate={handleNavigate}
            onOpenLens={() => {
              if (!OmarvioPlatformBridge.openNativeQrScanner()) {
                setIsLensOpen(true);
              }
            }}
            onOpenSearchSuggestions={handleOpenSearchSuggestions}
            onOpenIncognitoTab={handleNewIncognitoTab}
            onOpenAIMode={() => setIsAiModalOpen(true)}
            onOpenBookmarks={() => openSettings('vault')}
            onOpenScratchpadSidebar={() => handleSetScratchpadSidebarOpen(true)}
          />
        )}

        {/* Module M3: Zero-Reload Multi-Tab Container + Split-Screen support */}
        {tabs.map((tab) => {
          if (!tab.url) return null;
          const isAlive = aliveTabIds.includes(tab.id);
          const isActive = tab.id === activeTabId;
          const isSleeping = !isAlive || Boolean(tab.isSleeping);
          const tabNavState = BrowserHistory.getTabNavigationState(tab);
          const hasSplit = isActive && Boolean(splitSecondUrl);
          return (
            <div
              key={tab.id}
              className={`w-full h-full absolute inset-0 touch-manipulation ${hasSplit ? 'grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 [.omarvio-oled_&]:divide-neutral-800' : ''}`}
              style={{
                display: isActive ? (hasSplit ? 'grid' : 'block') : 'none',
              }}
              aria-hidden={!isActive}
            >
              <div className="relative w-full h-full min-h-0">
                <BrowserFrame
                  url={tab.url}
                  tabId={tab.id}
                  isDesktopMode={tab.isDesktopMode}
                  isReadingMode={!!tab.isReadingMode}
                  isActive={isActive}
                  isSleeping={isSleeping}
                  canGoBack={tabNavState.canGoBack}
                  canGoForward={tabNavState.canGoForward}
                  translateLang={pageTranslateLang}
                  autoStartListen={autoListenReader && isActive}
                  onLoadStart={() => handleLoadStart(tab.id)}
                  onLoadEnd={() => handleLoadEnd(tab.id)}
                  onUrlChange={(newUrl) => handleUrlChangeFromFrame(newUrl, tab.id)}
                  onTitleChange={(newTitle) => handleTitleChangeFromFrame(newTitle, tab.id)}
                  onGoBack={handleGoBack}
                  onGoForward={handleGoForward}
                  onToggleReadingMode={(next) => handleToggleReadingMode(next, tab.id)}
                  onToast={triggerToast}
                  onShare={handleShare}
                  onWakeTab={() => handleWakeTab(tab.id)}
                  onOpenDocument={(doc) =>
                    openRemoteDocumentInViewer(doc.url, doc.filename, doc.type)
                  }
                />
              </div>

              {hasSplit && splitSecondUrl && (
                <div className="relative w-full h-full min-h-0 flex flex-col bg-white dark:bg-[#060913] [.omarvio-oled_&]:bg-black">
                  <div className="relative z-20 px-2 py-1.5 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 shrink-0">
                    <button
                      type="button"
                      onClick={handleSplitBack}
                      disabled={splitHistory.length === 0}
                      className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-35 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      title={tx('Split Back', 'স্প্লিট ব্যাকে যান')}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>

                    <select
                      value={splitEngine}
                      onChange={(e) => {
                        const nextEng = e.target.value as 'omarvio' | 'google' | 'duckduckgo' | 'bing' | 'brave';
                        setSplitEngine(nextEng);
                        if (splitOmniboxInput && !/^(https?:\/\/|doc:)/i.test(splitOmniboxInput.trim())) {
                          navigateSplitUrl(splitOmniboxInput, true, nextEng);
                        }
                      }}
                      className="h-7 px-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
                      title={tx('Split search engine', 'স্প্লিট সার্চ ইঞ্জিন')}
                    >
                      <option value="omarvio">OMARVIO</option>
                      <option value="google">Google</option>
                      <option value="duckduckgo">DuckDuckGo</option>
                      <option value="bing">Bing</option>
                      <option value="brave">Brave</option>
                    </select>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        navigateSplitUrl(splitOmniboxInput, true);
                      }}
                      className="flex-1 min-w-0 flex items-center gap-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md px-2 h-7"
                    >
                      <input
                        type="text"
                        value={splitOmniboxInput}
                        onChange={(e) => setSplitOmniboxInput(e.target.value)}
                        placeholder={tx('Search or URL in Split View...', 'সার্চ বা URL লিখুন...')}
                        className="w-full min-w-0 bg-transparent text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                      />
                      <button
                        type="submit"
                        className="p-0.5 text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 cursor-pointer shrink-0"
                        title={tx('Go / Search', 'খুলুন / সার্চ করুন')}
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </form>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsSplitTabPickerOpen((v) => !v)}
                        className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                        title={tx('Load from open tabs', 'ওপেন ট্যাব থেকে বেছে নিন')}
                      >
                        <Layers className="w-3.5 h-3.5" />
                      </button>
                      {isSplitTabPickerOpen && (
                        <div className="absolute right-0 top-8 w-56 max-h-56 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 z-40">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {tx('Open Tabs -> Split View', 'ওপেন ট্যাব -> স্প্লিট ভিউ')}
                          </div>
                          {tabs.map((tItem, idx) => (
                            <button
                              key={tItem.id}
                              type="button"
                              onClick={() => {
                                const target = tItem.url || 'search:omarvio:OMARVIO';
                                navigateSplitUrl(target, true);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] text-slate-800 dark:text-slate-200 truncate cursor-pointer"
                            >
                              {idx + 1}. {tItem.title || tItem.url || 'New Tab'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSplitReloadNonce((n) => n + 1)}
                      className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      title={tx('Reload Split View', 'রিলোড করুন')}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleSwapSplitWithMain}
                      className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      title={tx('Swap with main tab', 'মেইন ট্যাবের সাথে অদল-বদল করুন')}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleSplitScreen}
                      className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                      title={tx('Close Split View', 'স্প্লিট ভিউ বন্ধ করুন')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 relative">
                    <BrowserFrame
                      key={`${tab.id}-split-${splitReloadNonce}`}
                      url={splitSecondUrl}
                      tabId={`${tab.id}-split`}
                      isDesktopMode={tab.isDesktopMode}
                      isReadingMode={false}
                      isActive={isActive}
                      isSleeping={false}
                      canGoBack={splitHistory.length > 0}
                      canGoForward={false}
                      onLoadStart={() => {}}
                      onLoadEnd={() => {}}
                      onUrlChange={(next) => {
                        const prevSplit = splitSecondUrlRef.current;
                        if (prevSplit && prevSplit !== next) {
                          setSplitHistory((h) => [...h.slice(-19), prevSplit]);
                        }
                        setSplitSecondUrl(next);
                        splitSecondUrlRef.current = next;
                        setSplitOmniboxInput(
                          next.startsWith('search:omarvio:')
                            ? decodeURIComponent(next.slice('search:omarvio:'.length))
                            : next
                        );
                      }}
                      onTitleChange={() => {}}
                      onGoBack={handleSplitBack}
                      onGoForward={() => {}}
                      onToggleReadingMode={() => {}}
                      onToast={triggerToast}
                      onShare={handleShare}
                      onOpenDocument={(doc) =>
                        openRemoteDocumentInViewer(doc.url, doc.filename, doc.type)
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </main>

      <ScratchpadSidebar
        isOpen={isScratchpadSidebarOpen}
        onClose={() => handleSetScratchpadSidebarOpen(false)}
        currentUrl={activeTab.url}
        currentTitle={activeTab.title}
        onToast={triggerToast}
      />
      </div>

      {/* Conditionally render bottom NavigationBar only during active Web PWA browsing (hidden inside Native Android/Desktop shells) */}
      {!isEmbeddedNativeShell && activeTab.url ? (
        <NavigationBar
          canGoBack={activeNavState.canGoBack}
          canGoForward={activeNavState.canGoForward}
          isLoading={activeTab.isLoading}
          onGoBack={handleGoBack}
          onGoForward={handleGoForward}
          onReload={handleReload}
          onOpenPanic={() => setIsPanicModalOpen(true)}
          onNewTab={handleNewTab}
        />
      ) : null}

      {/* Mobile Tab Switcher Modal (2-Column Grid with Visual Tab Groups & Drag-and-Drop) */}
      <TabSwitcherModal
        isOpen={isTabSwitcherOpen}
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
        onCloseModal={() => setIsTabSwitcherOpen(false)}
        onCloseAllTabs={handleCloseAllTabs}
        onNewIncognitoTab={handleNewIncognitoTab}
        onGroupTabs={handleGroupTabs}
        onAddTabToNewGroup={handleAddTabToGroup}
        onAssignTabToGroup={handleAssignTabToGroup}
        onRemoveTabFromGroup={handleRemoveTabFromGroup}
        onRenameGroup={handleRenameGroup}
        onCloseGroup={handleCloseGroup}
        onNewTabInGroup={handleNewTabInGroup}
        onDuplicateTab={handleDuplicateTab}
        onSleepTab={handleSleepTab}
        onSetTabWorkspace={handleSetTabWorkspace}
        onSetTabExpiry={handleSetTabExpiry}
      />

      {/* Chrome Android Authentic 3-Dot Overflow Menu Dropdown */}
      <ChromeMenuDropdown
        isOpen={isChromeMenuOpen}
        onClose={() => setIsChromeMenuOpen(false)}
        isHomePage={!activeTab.url}
        canGoBack={activeNavState.canGoBack}
        canGoForward={activeNavState.canGoForward}
        isBookmarked={Boolean(activeTab.url && (activeTab.isBookmarked || isUrlBookmarked(activeTab.url)))}
        isDesktopMode={!!activeTab.isDesktopMode}
        isReadingMode={!!activeTab.isReadingMode}
        onGoBack={() => BrowserHistory.triggerBack(handleGoBack)}
        onGoForward={() => BrowserHistory.triggerForward(handleGoForward)}
        onToggleBookmark={handleToggleBookmark}
        onDownloadPage={handleDownloadPage}
        onReload={handleReload}
        onNewTab={handleNewTab}
        onNewIncognitoTab={handleNewIncognitoTab}
        onAddTabToGroup={handleAddTabToGroup}
        onOpenHistory={() => openSettings('history')}
        onOpenDeleteData={() => setIsClearDataOpen(true)}
        onOpenSiteControls={() => {
          if (!OmarvioPlatformBridge.openNativeSiteControls()) {
            setIsSiteControlsOpen(true);
          }
        }}
        onOpenDownloads={() => {
          if (!openAndroidDownloadsHub()) {
            setIsDownloadsOpen(true);
          }
        }}
        onOpenBookmarks={() => openSettings('vault')}
        onOpenRecentTabs={() => setIsTabSwitcherOpen(true)}
        onShare={() => handleShare()}
        onFindInPage={() => setIsFindInPageOpen(true)}
        onTranslate={handleTranslateWebPage}
        onListenPage={handleListenCurrentPage}
        onToggleReadingMode={() => handleToggleReadingMode()}
        onInstallShortcut={handleInstallShortcut}
        onOpenDefaultBrowser={() => setIsDefaultBrowserModalOpen(true)}
        onToggleDesktopSite={handleToggleDesktopSite}
        onCustomizeHome={() => openSettings('general')}
        onOpenAIMode={() => setIsAiModalOpen(true)}
        onOpenScratchpad={() => handleSetScratchpadSidebarOpen(!isScratchpadSidebarOpen)}
        onOpenSettings={() => openSettings('general')}
        onOpenHelp={() => openSettings('feedback')}
      />

      {/* Full-Screen Search Suggestions Overlay */}
      <SearchSuggestionsOverlay
        isOpen={isSearchOverlayOpen}
        initialQuery={searchOverlayQuery}
        tabs={tabs}
        onClose={() => setIsSearchOverlayOpen(false)}
        onNavigate={handleNavigate}
        onSelectTab={handleSelectTab}
        onNewTabWithQuery={(q) => {
          const targetUrl = q.includes('.')
            ? q.startsWith('http')
              ? q
              : `https://${q}`
            : `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;
          if (isAndroidShell && openUrlInNativeAndroid(targetUrl)) {
            addBrowsingHistory(targetUrl);
            return;
          }
          if (isDesktopShell && navigateInNativeDesktop(targetUrl)) {
            addBrowsingHistory(targetUrl);
            return;
          }
          const newTab = BrowserHistory.recordNavigation(
            createDefaultTab(),
            targetUrl,
            () => q,
            { isLoading: true }
          );
          setTabs((prev) => [...prev, newTab]);
          setActiveTabId(newTab.id);
        }}
      />

      {/* Module M7: Code-Split Heavy Modals (Loaded on-demand via Suspense) */}
      <React.Suspense fallback={null}>
        {/* Default Browser Modal */}
        {isDefaultBrowserModalOpen && (
          <DefaultBrowserModal
            isOpen={isDefaultBrowserModalOpen}
            onClose={() => setIsDefaultBrowserModalOpen(false)}
            onOpenCleanUrl={(cleanUrl) => {
              handleNavigate(cleanUrl);
              triggerToast(
                tx('Link opened in a safe OMARVIO tab', 'নিরাপদ ওমারভিও ট্যাবে লিংক খোলা হয়েছে')
              );
            }}
          />
        )}

        {/* Smart Share Hub & Dynamic QR Code Studio Modal */}
        {isShareModalOpen && (
          <SmartShareModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            currentUrl={activeTab.url}
            pageTitle={activeTab.title}
            activeMedia={activeMedia}
            onToast={triggerToast}
          />
        )}

        {/* Site Controls Permission Modal */}
        {isSiteControlsOpen && (
          <SiteControlsModal
            isOpen={isSiteControlsOpen}
            onClose={() => setIsSiteControlsOpen(false)}
            currentUrl={activeTab.url}
            onToast={triggerToast}
          />
        )}

        {/* Delete Browsing Data Clean Modal */}
        {isClearDataOpen && (
          <ClearDataModal
            isOpen={isClearDataOpen}
            onClose={() => setIsClearDataOpen(false)}
            onConfirmClear={handleClearBrowsingData}
          />
        )}

        {/* 1-Tap Ghost Panic Modal */}
        {isPanicModalOpen && (
          <PanicModal
            isOpen={isPanicModalOpen}
            onConfirmWipe={handlePanicWipe}
            onCancel={() => setIsPanicModalOpen(false)}
          />
        )}

        {/* Full Settings & Privacy Drawer */}
        {isSettingsOpen && (
          <SettingsDrawer
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            initialTab={settingsTab}
            isOledDark={isOledDark}
            onToggleOledDark={handleToggleOledDark}
            onOpenDownloads={() => {
              if (!openAndroidDownloadsHub()) {
                setIsDownloadsOpen(true);
              }
            }}
            onTranslatePage={handleTranslateWebPage}
            onToast={triggerToast}
            currentUrl={activeTab.url}
            onNavigate={handleNavigate}
            tabs={tabs}
            aliveTabIds={aliveTabIds}
            activeTabId={activeTabId}
            activeMediaUrl={activeMedia?.src || null}
            energySaverEnabled={energySaverEnabled}
            onToggleEnergySaver={handleToggleEnergySaver}
            gpuAccelerationEnabled={gpuAccelerationEnabled}
            onToggleGpuAcceleration={handleToggleGpuAcceleration}
            onSleepTab={handleSleepTab}
            onSleepAllBackgroundTabs={handleSleepAllBackgroundTabs}
            onCloseTab={handleCloseTab}
          />
        )}

        {/* Omarvio Privacy Lens Scanner Modal */}
        {isLensOpen && (
          <CameraLensModal
            isOpen={isLensOpen}
            onClose={() => setIsLensOpen(false)}
            onNavigate={handleNavigate}
            onFlagSecurityThreat={(audit) => {
              setCurrentThreatAudit(audit);
              setPendingSafeUrl(audit.url);
            }}
          />
        )}

        {/* Omarvio Link Clinic Threat Warning Modal */}
        {currentThreatAudit && (
          <LinkClinicModal
            auditResult={currentThreatAudit}
            onProceed={handleProceedThreat}
            onCancel={handleCancelThreat}
          />
        )}

        {/* Downloads & Offline Files Modal */}
        {isDownloadsOpen && (
          <DownloadsModal
            isOpen={isDownloadsOpen}
            onClose={() => setIsDownloadsOpen(false)}
            onOpenDocument={(doc) => setActiveDocItem(doc)}
            onToast={triggerToast}
          />
        )}

        {/* In-Browser Offline Document / PDF Viewer Modal */}
        {activeDocItem && (
          <DocumentViewerModal
            documentItem={activeDocItem}
            onClose={() => setActiveDocItem(null)}
            onToast={triggerToast}
          />
        )}

        {/* Instant Chrome-Aligned AI & Voice Assistant Modal */}
        {isAiModalOpen && (
          <AiAssistantModal
            isOpen={isAiModalOpen}
            onClose={() => setIsAiModalOpen(false)}
            currentUrl={activeTab.url}
            onNavigate={handleNavigate}
            onToast={triggerToast}
          />
        )}

        {/* 9-Dot OMARVIO App & Power Tools Suite Launcher */}
        {isAppLauncherOpen && (
          <AppSuiteLauncherModal
            isOpen={isAppLauncherOpen}
            onClose={() => setIsAppLauncherOpen(false)}
            onOpenPowerTools={(initial) => {
              if (!OmarvioPlatformBridge.openNativePowerTools()) {
                setPowerToolsTab((initial as PowerToolsTab) || 'focus');
                setIsPowerToolsOpen(true);
              }
            }}
            onOpenTrackerRadar={() => setIsTrackerRadarOpen(true)}
            onToggleSplitScreen={handleToggleSplitScreen}
            onOpenSandboxedTab={() => handleOpenSandboxedTab(activeTab.url || '')}
            onOpenOfflinePdf={handleExportCleanPdf}
            onOpenScratchpad={() => handleSetScratchpadSidebarOpen(true)}
            onNavigate={handleNavigate}
          />
        )}

        {/* Live Privacy Score & Tracker Radar Modal */}
        {isTrackerRadarOpen && (
          <TrackerRadarModal
            isOpen={isTrackerRadarOpen}
            onClose={() => setIsTrackerRadarOpen(false)}
            tabId={activeTabId}
            currentUrl={activeTab.url}
            thirdPartyCookiesBlocked={getPrivacyFilterSettings().aggressiveTrackerBlocking}
            onOpenInSandbox={(url) => {
              setIsTrackerRadarOpen(false);
              handleOpenSandboxedTab(url);
            }}
          />
        )}

        {/* Zero-Cost Power Tools Lab Modal */}
        {isPowerToolsOpen && (
          <PowerToolsModal
            isOpen={isPowerToolsOpen}
            initialTab={powerToolsTab}
            currentUrl={activeTab.url}
            currentTitle={activeTab.title}
            onClose={() => setIsPowerToolsOpen(false)}
            onToast={triggerToast}
            onNightShieldChange={(enabled, warmth) => setNightShield({ enabled, warmth })}
          />
        )}
      </React.Suspense>

      {/* Chrome-Style Add to Home Screen / PWA Install Modal */}
      {addToHomeModal.isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn"
          onClick={() => setAddToHomeModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#202124] border border-slate-200 dark:border-[#3c4043] p-5 shadow-2xl text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-black text-lg shadow-lg shrink-0">
                {(addToHomeModal.title.trim().charAt(0) || 'O').toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {tx('Add to Home screen', 'হোম স্ক্রিনে যোগ করুন')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{addToHomeModal.url}</p>
              </div>
            </div>

            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              {tx('Shortcut or App Name', 'শর্টকাট বা অ্যাপের নাম')}
            </label>
            <input
              type="text"
              value={addToHomeModal.title}
              onChange={(e) =>
                setAddToHomeModal((prev) => ({ ...prev, title: e.target.value }))
              }
              maxLength={32}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#28292c] border border-slate-300 dark:border-[#3c4043] focus:border-cyan-500 focus:outline-none text-sm text-slate-900 dark:text-white mb-4"
              placeholder={tx('Website name', 'ওয়েবসাইটের নাম')}
            />

            <div className="flex flex-col gap-2">
              {hasPwaPrompt && !isAndroidShell && (
                <button
                  type="button"
                  onClick={() => handleConfirmAddToHomeScreen('pwa')}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs cursor-pointer transition-all active:scale-95"
                >
                  {tx('Install App Directly (PWA)', 'Install PWA App (ডাইরেক্ট অ্যাপ ইনস্টল)')}
                </button>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddToHomeModal((prev) => ({ ...prev, isOpen: false }))}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmAddToHomeScreen('shortcut')}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer transition-all active:scale-95"
                >
                  {t('add')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-slate-900/95 dark:bg-cyan-950/95 [.omarvio-oled_&]:bg-neutral-950 border border-slate-700 dark:border-cyan-400/50 text-white dark:text-cyan-200 text-xs font-semibold shadow-2xl backdrop-blur-md animate-fadeIn">
          {showToast}
        </div>
      )}
    </div>
  );
}

