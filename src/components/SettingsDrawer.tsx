/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  X,
  Globe,
  Shield,
  Moon,
  Sun,
  Contrast,
  Cookie,
  Smartphone,
  Download,
  Trash2,
  FileText,
  Lock,
  Sparkles,
  Check,
  Search,
  Bookmark,
  Info,
  Copy,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Cpu,
  Sliders,
  Send,
  MessageSquare,
  Star,
  ExternalLink,
  Mail,
  Zap,
  CheckCircle2,
  Key,
  Upload,
  History as HistoryIcon,
  BatteryCharging,
  Activity,
  Power,
  PauseCircle,
  Bot,
  Loader2,
  RotateCcw,
  AlertCircle,
  Mic,
  MicOff,
  Volume2,
  Square,
  ArrowRight,
  Lightbulb,
  Bug,
  Rocket,
  Store,
  Wifi,
  Code2,
} from 'lucide-react';
import type { Tab } from '../types/browser';
import {
  getRealtimeProcessMemorySnapshot,
  fetchNativeProcessMetrics,
  ProcessMemorySnapshot,
} from '../engine/metrics';
import { SUPPORTED_LANGUAGES, LanguageCode, useLanguage } from '../engine/i18n';
import { getV247LocaleLabels } from '../engine/v247ShieldsI18n';
import {
  OMARVIO_COMPANY,
  SIMPLE_USER_GUIDE_POINTS,
  STRONG_PRIVACY_PROMISES,
  DETAILED_TERMS_POINTS,
  OPEN_SOURCE_AUDIT_MODULES,
} from '../config/companyProfile';
import {
  encryptData,
  createEncryptedVaultBackup,
  restoreEncryptedVaultBackup,
  hasVaultPin,
  setVaultPin,
  verifyVaultPin,
  clearVaultPin,
} from '../engine/vault';
import {
  getBrowsingHistory,
  deleteHistoryItem,
  clearAllBrowsingHistory,
  HistoryItem,
  subscribeHistory,
} from '../engine/history';
import {
  detectPlatform,
  registerProtocolHandler,
  launchAndroidDefaultAppsIntent,
  unwrapAndSanitizeExternalUrl,
  CleanedExternalLinkResult,
} from '../engine/linkInterceptor';
import {
  SavedBookmark,
  getBookmarks,
  saveBookmarks,
  deleteBookmarkById,
  subscribeBookmarks,
} from '../engine/bookmarks';
import {
  getPrivacyFilterSettings,
  setPrivacyFilterSettings,
  subscribePrivacyFilterSettings,
  getAdblockStats,
  subscribeAdblockStats,
  PrivacyFilterSettings,
  ADBLOCK_FILTER_LISTS,
  AdblockListId,
  getAllowedHttpHosts,
  revokeHttpHost,
  clearAllAllowedHttpHosts,
  subscribeHttpExceptions,
  getFilterListSyncMeta,
  refreshDynamicFilterLists,
  FilterListSyncMeta,
  getExtendedPrivacyShields,
  setExtendedPrivacyShields,
  subscribeExtendedPrivacyShields,
  ExtendedPrivacyShields,
  getAdblockCacheEpoch,
  invalidateAdblockerMiddlewareCache,
  resetAdblockStats,
  getAdblockRuleCounts,
} from '../engine/adblocker';
import {
  submitFeedbackToServer,
  fetchLiveServerStats,
  LiveServerStats,
} from '../engine/feedbackTelemetry';
import { clearAllTabTrackerRecords } from '../engine/trackerRadar';
import { runPrivacySelfTest, PrivacySelfTestReport } from '../engine/privacySelfTest';
import { subscribeBrowserEvent } from '../engine/eventBus';
import {
  OMARVIO_APP_VERSION,
  OMARVIO_VERSION_CODE,
  OMARVIO_OPENSOURCE_REPO,
  OMARVIO_PUBLIC_APK_URL,
} from '../engine/version';
import {
  syncPrivacyConfigWithAndroid,
  syncSearchEngineWithAndroid,
  fetchLiveApkReleaseStatus,
  ApkReleaseStatus,
  triggerAndroidAppUpdateCheck,
  isAndroidNativeShell,
  isDesktopNativeShell,
} from '../engine/nativeBridge';
import {
  runOmarvioAiChat,
  normalizeActiveAiModelId,
  AiReasoningLevel,
  AiRoutingPreference,
  BUILTIN_AND_LOCAL_AI_MODELS,
  DIRECT_AI_WEB_ENGINES,
  detectLocalAiCapabilities,
  speakTextOutLoud,
  stopSpeakingOutLoud,
} from '../engine/aiClient';
import {
  getGpuAccelerationEnabled,
  toggleGpuAcceleration,
  subscribeGpuAcceleration,
} from '../engine/gpuAcceleration';
import {
  getThemeMode,
  setThemeMode,
  subscribeThemeMode,
  ThemeMode,
} from '../engine/darkMode';

import { PrivacyPolicyView } from './PrivacyPolicyView';
import { SEARCH_ENGINES as ENGINE_ICON_LIST } from './SearchEngineSelectorModal';
import { useBackLayer } from '../engine/browserHistory';
import {
  getUiMode,
  setUiMode,
  UiPresetMode,
  getDoHProvider,
  setDoHProvider,
  getCustomDoHUrl,
  setCustomDoHUrl,
  probeDoHEndpoint,
  DoHProviderId,
  getClipboardGuardEnabled,
  setClipboardGuardEnabled,
  getSlowNetLiteEnabled,
  setSlowNetLiteEnabled,
  OMARVIO_ECOSYSTEM_APPS,
  OMARVIO_UPDATE_POLICY,
} from '../engine/microTools';
import { OmarvioPlatformBridge } from '../engine/platformBridge';
import { generateTextPdfBlob, triggerLocalPdfSave } from '../engine/pdfGenerator';

export type SettingsTabId =
  | 'index'
  | 'general'
  | 'search'
  | 'performance'
  | 'history'
  | 'default-browser'
  | 'ai'
  | 'privacy'
  | 'vault'
  | 'appstore'
  | 'feedback'
  | 'display'
  | 'about'
  | 'policy';

export interface AIModelOption {
  id: string;
  name: string;
  nameBn?: string;
  developer: string;
  developerBn?: string;
  badge: string;
  badgeBn?: string;
  badgeColor: string;
  desc: string;
  tagBn: string;
}

export const AI_MODELS: AIModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    developer: 'Google DeepMind',
    badge: 'Default · Balanced',
    badgeBn: 'ডিফল্ট · ব্যালেন্সড',
    badgeColor: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    desc: 'Next-generation balanced intelligence for instant search summaries, Q&A, and live webpage analysis.',
    tagBn: 'সর্বোচ্চ গতির মাল্টিমোডাল সার্চ সারসংক্ষেপ, প্রশ্নোত্তর ও তাৎক্ষণিক পেজ বিশ্লেষণ।',
  },
  {
    id: 'gemini-4-hydrogen-deep',
    name: 'Gemini 4 Deep Thinking',
    developer: 'Google DeepMind',
    badge: 'Deep Reasoning',
    badgeBn: 'গভীর রিজনিং',
    badgeColor: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    desc: 'High reasoning depth for complex code inspection, mathematics, and structured research.',
    tagBn: 'জটিল প্রোগ্রামিং, গণিত ও গভীর যৌক্তিক ডকুমেন্ট গবেষণার জন্য হাই-থিংকিং মোড।',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash-Lite',
    developer: 'Google DeepMind',
    badge: 'Ultra Fast & Light',
    badgeBn: 'অতি দ্রুত ও হালকা',
    badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    desc: 'Ultra-low latency lightweight model for instant translation and quick digests.',
    tagBn: 'সবচেয়ে কম ডেটা ও তাৎক্ষণিক বাংলা ভাবানুবাদ এবং দ্রুত উত্তর দেওয়ার জন্য।',
  },
  {
    id: 'gemini-4-bangla',
    name: 'Gemini 4 Bangla Pro',
    nameBn: 'Gemini 4 বাংলা প্রো',
    developer: 'Google DeepMind · Bengali Focus',
    developerBn: 'Google DeepMind · বাংলা ফোকাসড',
    badge: 'Bangla Specialist',
    badgeBn: 'বাংলা স্পেশালিস্ট',
    badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    desc: 'Natural, idiomatic Bengali explanations, summarization, and structured writing.',
    tagBn: 'সহজ, প্রমিত ও সাবলীল বাংলায় যেকোনো বিষয় ব্যাখ্যা, লেখা ও অনুবাদের জন্য।',
  },
  ...BUILTIN_AND_LOCAL_AI_MODELS.filter((m) => m.group === 'local').map((m) => ({
    id: m.id,
    name: m.name,
    nameBn: m.nameBn,
    developer:
      m.id === 'local-ollama'
        ? 'Local PC Server (127.0.0.1:11434)'
        : m.id === 'local-nano'
        ? 'On-Device Chromium AI'
        : 'DuckDuckGo + Wikipedia',
    badge: m.badge,
    badgeBn: m.badgeBn,
    badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    desc: m.descriptionEn,
    tagBn: m.descriptionBn,
  })),
];

const SEARCH_ENGINES = [
  {
    id: 'omarvio',
    name: 'OMARVIO Search',
    nameBn: 'OMARVIO Search',
    badge: 'Smart',
    desc: 'Smart, fast & tracker-free private web search.',
    descBn: 'স্মার্ট, দ্রুত ও ট্র্যাকারমুক্ত গোপনীয় ওয়েব সার্চ।',
  },
  {
    id: 'google',
    name: 'Google Search',
    badge: 'Popular',
    desc: 'Unmatched global indexing with OMARVIO zero-telemetry privacy shield.',
    descBn: 'ওমারভিও জিরো-টেলিমেট্রি প্রাইভেসি শিল্ডসহ বিশ্বমানের ওয়েব সার্চ ইন্ডেক্সিং।',
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    badge: 'Tracker-Free',
    desc: 'Zero user tracking, no profiling, encrypted searches.',
    descBn: 'জিরো ইউজার ট্র্যাকিং, প্রোফাইলিং-মুক্ত এনক্রিপ্টেড সার্চ।',
  },
  {
    id: 'brave',
    name: 'Brave Search',
    badge: 'Independent',
    desc: 'Independent index, zero surveillance, privacy focused.',
    descBn: 'স্বাধীন সার্চ ইন্ডেক্স, নজরদারিমুক্ত ও প্রাইভেসি-কেন্দ্রিক।',
  },
  {
    id: 'bing',
    name: 'Microsoft Bing',
    badge: 'Fast',
    desc: 'Comprehensive web indexing with image discovery.',
    descBn: 'ছবি ও সমৃদ্ধ ওয়েব রেজাল্টসহ দ্রুতগতির সার্চ।',
  },
  {
    id: 'startpage',
    name: 'Startpage',
    badge: 'High Privacy',
    desc: 'Google search results with zero data surveillance.',
    descBn: 'ডেটা নজরদারি ছাড়াই গুগলের সার্চ রেজাল্ট।',
  },
  {
    id: 'ecosia',
    name: 'Ecosia',
    badge: 'Eco Friendly',
    desc: 'Trees planted for every search performed.',
    descBn: 'প্রতিটি সার্চের মাধ্যমে গাছ লাগাতে সহায়তা করে।',
  },
];

const OFFICIAL_EMAIL = OMARVIO_COMPANY.email;
const OFFICIAL_TELEGRAM_ITEM =
  OMARVIO_COMPANY.socialLinks.find((s) => s.id === 'telegram') || {
    handle: '@omarvio_app',
    url: 'https://t.me/omarvio_app',
  };
const OFFICIAL_TELEGRAM_LINK = OFFICIAL_TELEGRAM_ITEM.url;
const OFFICIAL_FACEBOOK_ITEM =
  OMARVIO_COMPANY.socialLinks.find((s) => s.id === 'facebook') || {
    handle: '@omarvio.official',
    url: 'https://www.facebook.com/omarvio.official',
  };
const OFFICIAL_WEBSITE_URL = OMARVIO_COMPANY.websites.officialWebsite || 'https://omarvio.pages.dev';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTabId;
  isOledDark: boolean;
  onToggleOledDark: () => void;
  onOpenDownloads: () => void;
  onTranslatePage: () => void;
  onToast: (msg: string) => void;
  currentUrl?: string;
  onNavigate?: (url: string) => void;
  tabs?: Tab[];
  aliveTabIds?: string[];
  activeTabId?: string;
  activeMediaUrl?: string | null;
  energySaverEnabled?: boolean;
  onToggleEnergySaver?: () => void;
  gpuAccelerationEnabled?: boolean;
  onToggleGpuAcceleration?: () => void;
  onSleepTab?: (tabId: string) => void;
  onSleepAllBackgroundTabs?: () => void;
  onCloseTab?: (tabId: string) => void;
}

const CARD_CLASS =
  'rounded-2xl bg-white dark:bg-[#0f172a] [.omarvio-oled_&]:bg-[#080808] border border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 overflow-hidden shadow-xs';
const DIVIDER_CLASS =
  'divide-y divide-slate-200/80 dark:divide-slate-800/80 [.omarvio-oled_&]:divide-neutral-800/80';
const GROUP_LABEL_CLASS =
  'text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 mb-1.5 block';
const ROW_HOVER_CLASS =
  'hover:bg-slate-50 dark:hover:bg-slate-800/50 [.omarvio-oled_&]:hover:bg-neutral-900/70 transition-colors';

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  onClose,
  initialTab = 'general',
  onToggleOledDark,
  onOpenDownloads,
  onTranslatePage,
  onToast,
  currentUrl = '',
  onNavigate,
  tabs = [],
  aliveTabIds = [],
  activeTabId = '',
  activeMediaUrl = null,
  energySaverEnabled = false,
  onToggleEnergySaver,
  gpuAccelerationEnabled,
  onToggleGpuAcceleration,
  onSleepTab,
  onSleepAllBackgroundTabs,
  onCloseTab,
}) => {
  const resolveStartTab = (tab: SettingsTabId): SettingsTabId =>
    tab === 'general' ? 'index' : tab;

  const [activeTab, setActiveTab] = useState<SettingsTabId>(() => resolveStartTab(initialTab));
  const [tabHistory, setTabHistory] = useState<SettingsTabId[]>([]);
  const [themeMode, setLocalThemeMode] = useState<ThemeMode>(getThemeMode);
  const [uiModeState, setUiModeState] = useState<UiPresetMode>(getUiMode);
  const [slowNetLiteState, setSlowNetLiteState] = useState<boolean>(getSlowNetLiteEnabled);
  const [dohProviderState, setDohProviderState] = useState<DoHProviderId>(getDoHProvider);
  const [customDoHInput, setCustomDoHInput] = useState<string>(getCustomDoHUrl);
  const [dnsProbeStatus, setDnsProbeStatus] = useState<string>('');
  const [isProbingDns, setIsProbingDns] = useState<boolean>(false);
  const [showPrivateDnsGuide, setShowPrivateDnsGuide] = useState<boolean>(true);
  const [copiedDnsHost, setCopiedDnsHost] = useState<string | null>(null);
  const [clipboardGuardState, setClipboardGuardState] = useState<boolean>(getClipboardGuardEnabled);

  const {
    lang: currentLang,
    setLang: setGlobalLanguage,
    t,
    tx,
    currentOption: currentLangOption,
  } = useLanguage();
  const [isLanguageTableOpen, setIsLanguageTableOpen] = useState(false);
  const [languageSearchQuery, setLanguageSearchQuery] = useState('');
  const [apkStatus, setApkStatus] = useState<ApkReleaseStatus | null>(null);
  const [publicStats, setPublicStats] = useState<LiveServerStats | null>(null);
  const [memorySnapshot, setMemorySnapshot] = useState<ProcessMemorySnapshot | null>(null);
  const [localGpuEnabled, setLocalGpuEnabled] = useState<boolean>(getGpuAccelerationEnabled);
  const [expandedLegalDoc, setExpandedLegalDoc] = useState<'guide' | 'privacy' | 'terms' | null>('guide');
  const [shieldViewMode, setShieldViewMode] = useState<'simple' | 'advanced'>('simple');

  useEffect(() => subscribeGpuAcceleration(setLocalGpuEnabled), []);
  useEffect(() => subscribeThemeMode(setLocalThemeMode), []);

  const isGpuAccelerated = gpuAccelerationEnabled ?? localGpuEnabled;

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(resolveStartTab(initialTab));
      setTabHistory([]);
    } else if (!isOpen) {
      setTabHistory([]);
      setIsLanguageTableOpen(false);
    }
  }, [isOpen, initialTab]);

  const navigateToTab = (nextTab: SettingsTabId) => {
    if (nextTab === activeTab) return;
    setTabHistory((prev) => [...prev, activeTab]);
    setActiveTab(nextTab);
  };

  const handleHeaderBack = () => {
    if (tabHistory.length > 0) {
      const previousTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      setActiveTab(previousTab);
      return;
    }
    if (activeTab !== 'index') {
      setActiveTab('index');
      return;
    }
    onClose();
  };

  useBackLayer(
    isOpen && (tabHistory.length > 0 || activeTab !== 'index'),
    handleHeaderBack,
    'settings-subtab'
  );
  useBackLayer(
    isOpen && isLanguageTableOpen,
    () => setIsLanguageTableOpen(false),
    'settings-lang-table'
  );

  // Fetch live APK release status & anonymous public telemetry when drawer opens
  useEffect(() => {
    if (!isOpen) return;
    fetchLiveApkReleaseStatus().then((live) => {
      if (live) setApkStatus(live);
    });
    fetchLiveServerStats().then((st) => {
      if (st) setPublicStats(st);
    });
  }, [isOpen]);

  // Real-time Energy Saver & Process Memory Dashboard polling (live Native Desktop/Android + Web)
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const refreshMemory = async () => {
      const snap = await fetchNativeProcessMetrics(
        tabs,
        aliveTabIds,
        activeTabId,
        activeMediaUrl,
        energySaverEnabled
      );
      if (!cancelled) {
        setMemorySnapshot(snap);
      }
    };
    void refreshMemory();
    const intervalMs = energySaverEnabled ? 2500 : 1500;
    const timer = window.setInterval(() => {
      void refreshMemory();
    }, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen, tabs, aliveTabIds, activeTabId, activeMediaUrl, energySaverEnabled]);

  // Browsing History State
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>(getBrowsingHistory);
  const [historySearch, setHistorySearch] = useState('');

  useEffect(() => {
    if (isOpen) {
      setHistoryItems(getBrowsingHistory());
    }
    return subscribeHistory((items) => setHistoryItems(items));
  }, [isOpen]);

  // Search Engine
  const [selectedEngine, setSelectedEngine] = useState<string>(() => {
    try {
      return localStorage.getItem('omarvio_search_engine') || 'omarvio';
    } catch {
      return 'omarvio';
    }
  });

  // AI Model & Live Interactive Assistant State
  const [selectedAIModel, setSelectedAIModel] = useState<string>(() => {
    try {
      return normalizeActiveAiModelId(localStorage.getItem('omarvio_ai_model'));
    } catch {
      return 'gemini-4-hydrogen';
    }
  });
  const [aiSearchSummary, setAiSearchSummary] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('omarvio_ai_search_summary');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [aiPromptSanitizer, setAiPromptSanitizer] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('omarvio_ai_prompt_sanitizer');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [aiReasoningLevel, setAiReasoningLevel] = useState<AiReasoningLevel>(() => {
    try {
      const v = localStorage.getItem('omarvio_ai_reasoning_level');
      return v === 'LOW' || v === 'HIGH' ? v : 'MEDIUM';
    } catch {
      return 'MEDIUM';
    }
  });
  const [aiAutoTranslateBn, setAiAutoTranslateBn] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('omarvio_ai_auto_translate_bn');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [aiRoutingPref, setAiRoutingPref] = useState<AiRoutingPreference>(() => {
    try {
      return localStorage.getItem('omarvio_ai_routing') === 'edge-first'
        ? 'edge-first'
        : 'direct-first';
    } catch {
      return 'direct-first';
    }
  });
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [aiResponseModel, setAiResponseModel] = useState('');
  const [aiError, setAiError] = useState<string | null>(null);
  const [isAiRunning, setIsAiRunning] = useState(false);
  const [isAiListening, setIsAiListening] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [localAiCaps, setLocalAiCaps] = useState<{
    browserNanoSupported: boolean;
    ollamaAvailable: boolean;
    ollamaModels: string[];
  }>({ browserNanoSupported: false, ollamaAvailable: false, ollamaModels: [] });
  const [ollamaUrlInput, setOllamaUrlInput] = useState<string>(() => {
    try {
      return localStorage.getItem('omarvio_ollama_url') || 'http://127.0.0.1:11434';
    } catch {
      return 'http://127.0.0.1:11434';
    }
  });
  const [ollamaModelInput, setOllamaModelInput] = useState<string>(() => {
    try {
      return localStorage.getItem('omarvio_ollama_model') || '';
    } catch {
      return '';
    }
  });
  const aiRecognitionRef = React.useRef<any>(null);

  useEffect(() => {
    if (isOpen && activeTab === 'ai') {
      detectLocalAiCapabilities().then((caps) => {
        setLocalAiCaps(caps);
        if (!ollamaModelInput && caps.ollamaModels.length > 0) {
          setOllamaModelInput(caps.ollamaModels[0]);
          try {
            localStorage.setItem('omarvio_ollama_model', caps.ollamaModels[0]);
          } catch {}
        }
      });
    }
  }, [isOpen, activeTab]);

  // Privacy Shields (Backed by unified adblocker + contentScripts + native bridges)
  const [linkClinicActive, setLinkClinicActive] = useState<boolean>(
    () => getExtendedPrivacyShields().linkClinic
  );
  const [cookieRejecterActive, setCookieRejecterActive] = useState<boolean>(
    () => getExtendedPrivacyShields().cookieRejecter
  );
  const [cacheCleaned, setCacheCleaned] = useState(false);
  const [webrtcShield, setWebrtcShield] = useState<boolean>(
    () => getExtendedPrivacyShields().webrtcShield
  );
  const [dntHeader, setDntHeader] = useState<boolean>(
    () => getExtendedPrivacyShields().dntHeader
  );
  const [fingerprintShield, setFingerprintShield] = useState<boolean>(
    () => getExtendedPrivacyShields().fingerprintShield
  );
  const [stripReferrer, setStripReferrer] = useState<boolean>(
    () => getExtendedPrivacyShields().stripReferrer
  );
  const [extShields, setExtShields] = useState<ExtendedPrivacyShields>(getExtendedPrivacyShields);

  // Core Adblocker Middleware
  const [privacyFilters, setPrivacyFilters] = useState<PrivacyFilterSettings>(getPrivacyFilterSettings);
  const [adblockStats, setAdblockStats] = useState(getAdblockStats);
  const [httpExceptions, setHttpExceptions] = useState<string[]>(getAllowedHttpHosts);
  const [filterSyncMeta, setFilterSyncMeta] = useState<FilterListSyncMeta>(getFilterListSyncMeta);
  const [isSyncingLists, setIsSyncingLists] = useState(false);
  const [adblockEpoch, setAdblockEpoch] = useState<number>(() => getAdblockCacheEpoch());
  const [isInvalidatingAdblockCache, setIsInvalidatingAdblockCache] = useState(false);
  const [selfTestReport, setSelfTestReport] = useState<PrivacySelfTestReport | null>(null);
  const [isRunningSelfTest, setIsRunningSelfTest] = useState(false);
  const isNativeShieldRuntime = OmarvioPlatformBridge.getPlatform() !== 'web';

  // Vault PIN Lock State
  const [vaultPinConfigured, setVaultPinConfigured] = useState<boolean>(hasVaultPin);
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(() => !hasVaultPin());
  const [vaultPinInput, setVaultPinInput] = useState('');
  const [newVaultPinInput, setNewVaultPinInput] = useState('');

  // Feedback Form State
  const [feedbackCategory, setFeedbackCategory] = useState<'bug' | 'feature' | 'ai' | 'speed' | 'general'>('feature');
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackContact, setFeedbackContact] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // Bookmarks Vault
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(() => getBookmarks());

  // Default Browser & Simulator States
  const [defaultStepTab, setDefaultStepTab] = useState<'samsung' | 'xiaomi' | 'pixel' | 'ios' | 'pc'>('samsung');
  const [testSimUrl, setTestSimUrl] = useState('https://l.facebook.com/l.php?u=https%3A%2F%2Fprothomalo.com&fbclid=IwAR999');
  const [simResult, setSimResult] = useState<CleanedExternalLinkResult | null>(null);
  const [isProtoRegistered, setIsProtoRegistered] = useState(false);

  // E2EE Backup State
  const [e2eePassphrase, setE2eePassphrase] = useState('');
  const [restoreCipherInput, setRestoreCipherInput] = useState('');
  const [showE2eePanel, setShowE2eePanel] = useState(false);
  const [isExportingE2ee, setIsExportingE2ee] = useState(false);

  useBackLayer(isOpen && showE2eePanel, () => setShowE2eePanel(false), 'settings-e2ee');

  useEffect(() => {
    const unsubFilters = subscribePrivacyFilterSettings(setPrivacyFilters);
    const unsubStats = subscribeAdblockStats(setAdblockStats);
    const unsubHttp = subscribeHttpExceptions(setHttpExceptions);
    const unsubBm = subscribeBookmarks(setBookmarks);
    const unsubExt = subscribeExtendedPrivacyShields((next) => {
      setExtShields(next);
      setLinkClinicActive(next.linkClinic);
      setCookieRejecterActive(next.cookieRejecter);
      setWebrtcShield(next.webrtcShield);
      setDntHeader(next.dntHeader);
      setFingerprintShield(next.fingerprintShield);
      setStripReferrer(next.stripReferrer);
    });
    const unsubInvalidated = subscribeBrowserEvent('ADBLOCK_CACHE_INVALIDATED', (payload) => {
      setAdblockEpoch(payload.epoch);
      setFilterSyncMeta(getFilterListSyncMeta());
    });
    return () => {
      unsubFilters();
      unsubStats();
      unsubHttp();
      unsubBm();
      unsubExt();
      unsubInvalidated();
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setHttpExceptions(getAllowedHttpHosts());
      setFilterSyncMeta(getFilterListSyncMeta());
      const pinExists = hasVaultPin();
      setVaultPinConfigured(pinExists);
      if (!pinExists) setVaultUnlocked(true);
    } else {
      if (hasVaultPin()) setVaultUnlocked(false);
      setVaultPinInput('');
      stopSpeakingOutLoud();
      setIsAiSpeaking(false);
      try {
        aiRecognitionRef.current?.stop?.();
      } catch {}
      setIsAiListening(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const liveVersion = apkStatus?.version || OMARVIO_APP_VERSION;
  const directApkUrl = apkStatus?.directApkUrl || OMARVIO_PUBLIC_APK_URL;

  const officialAppStore = OMARVIO_ECOSYSTEM_APPS[0];

  const handleSetTheme = (nextMode: ThemeMode) => {
    setThemeMode(nextMode);
    setLocalThemeMode(nextMode);
    const label =
      nextMode === 'light'
        ? tx('Light Mode activated', 'লাইট মোড চালু হয়েছে')
        : nextMode === 'oled'
        ? tx('OLED True Black Mode activated', 'OLED ট্রু ব্ল্যাক মোড চালু হয়েছে')
        : tx('Dark Mode activated', 'ডার্ক মোড চালু হয়েছে');
    onToast(label);
  };

  const handleLanguageChange = (lang: LanguageCode) => {
    setGlobalLanguage(lang);
    const picked = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
    setIsLanguageTableOpen(false);
    setLanguageSearchQuery('');
    onToast(
      lang === 'bn'
        ? `ভাষা পরিবর্তিত হয়েছে: ${picked?.nativeLabel || lang}`
        : `Language switched to: ${picked?.nativeLabel || lang}`
    );
  };

  const filteredLanguages = SUPPORTED_LANGUAGES.filter((item) => {
    const q = languageSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.country.toLowerCase().includes(q) ||
      item.nativeLabel.toLowerCase().includes(q) ||
      item.englishLabel.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q)
    );
  });

  const handleSelectEngine = (engineId: string) => {
    setSelectedEngine(engineId);
    syncSearchEngineWithAndroid(engineId);
    try {
      localStorage.setItem('omarvio_search_engine', engineId);
    } catch {}
    const engine = SEARCH_ENGINES.find((e) => e.id === engineId);
    const engName = currentLang === 'bn' && engine?.nameBn ? engine.nameBn : engine?.name || engineId;
    onToast(tx(`Default search engine: ${engName}`, `ডিফল্ট সার্চ ইঞ্জিন: ${engName}`));
  };

  const handleSelectAIModel = (modelId: string) => {
    const normalized = normalizeActiveAiModelId(modelId);
    setSelectedAIModel(normalized);
    try {
      localStorage.setItem('omarvio_ai_model', normalized);
    } catch {}
    const model = AI_MODELS.find((m) => m.id === normalized);
    const modelName = currentLang === 'bn' && model?.nameBn ? model.nameBn : model?.name || normalized;
    onToast(tx(`Active AI model: ${modelName}`, `সক্রিয় AI মডেল: ${modelName}`));
  };

  const handleRunAiPrompt = async (customPrompt?: string) => {
    const text = (customPrompt ?? aiPrompt).trim();
    if (!text) {
      onToast(tx('Please enter a question or prompt', 'অনুগ্রহ করে একটি প্রশ্ন বা নির্দেশনা লিখুন'));
      return;
    }
    stopSpeakingOutLoud();
    setIsAiSpeaking(false);
    setIsAiRunning(true);
    setAiError(null);
    try {
      const result = await runOmarvioAiChat({
        prompt: text,
        model: selectedAIModel,
        reasoningLevel: aiReasoningLevel,
        autoTranslateBn: aiAutoTranslateBn,
        sanitizePrompt: aiPromptSanitizer,
        routingPreference: aiRoutingPref,
      });
      setAiResponse(result.text);
      setAiResponseModel(result.modelUsed);
    } catch (err) {
      setAiResponse('');
      setAiError(
        err instanceof Error
          ? err.message
          : tx('Unable to get a response from the AI model.', 'AI মডেল থেকে উত্তর পাওয়া যায়নি।')
      );
    } finally {
      setIsAiRunning(false);
    }
  };

  const handleToggleAiVoice = () => {
    if (isAiListening) {
      try {
        aiRecognitionRef.current?.stop?.();
      } catch {}
      setIsAiListening(false);
      return;
    }
    const SpeechCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechCtor) {
      onToast(tx('Voice input is not supported in this browser', 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়'));
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = currentLang === 'bn' ? 'bn-BD' : currentLang === 'hi' ? 'hi-IN' : 'en-US';
      rec.onstart = () => setIsAiListening(true);
      rec.onresult = (event: any) => {
        const spoken = String(event?.results?.[0]?.[0]?.transcript || '').trim();
        if (spoken) setAiPrompt(spoken);
        setIsAiListening(false);
      };
      rec.onerror = () => {
        setIsAiListening(false);
        onToast(tx('Voice not recognized, please try again', 'ভয়েস শনাক্ত হয়নি, আবার চেষ্টা করুন'));
      };
      rec.onend = () => setIsAiListening(false);
      aiRecognitionRef.current = rec;
      rec.start();
    } catch {
      setIsAiListening(false);
    }
  };

  const handleSummarizeActivePage = async () => {
    if (!currentUrl) {
      onToast(
        tx('Open any website first to summarize it', 'সামারাইজ করার জন্য আগে যেকোনো একটি ওয়েবসাইট ওপেন করুন')
      );
      return;
    }
    setIsAiRunning(true);
    setAiError(null);
    try {
      let pageContext = '';
      let pageTitle = currentUrl;
      try {
        const snapshot = await OmarvioPlatformBridge.getActivePageText();
        if (snapshot) {
          pageContext = snapshot
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 7000);
        }
        if (!pageContext && currentUrl.includes('wikipedia.org/wiki/')) {
          const wikiSlug = currentUrl.split('wikipedia.org/wiki/')[1]?.split('#')[0]?.split('?')[0];
          if (wikiSlug) {
            const wRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${wikiSlug}`);
            if (wRes.ok) {
              const wJson = await wRes.json();
              if (wJson?.title) pageTitle = String(wJson.title);
              if (wJson?.extract) pageContext = String(wJson.extract).slice(0, 7000);
            }
          }
        }
      } catch {}

      const result = await runOmarvioAiChat({
        prompt: `Summarize the key points of this webpage ("${pageTitle}") in concise bullet points for the user.`,
        model: selectedAIModel,
        reasoningLevel: aiReasoningLevel,
        autoTranslateBn: aiAutoTranslateBn,
        sanitizePrompt: aiPromptSanitizer,
        routingPreference: aiRoutingPref,
        pageContext: pageContext || undefined,
        pageUrl: currentUrl,
      });
      setAiResponse(result.text);
      setAiResponseModel(result.modelUsed);
    } catch (err) {
      setAiResponse('');
      setAiError(
        err instanceof Error
          ? err.message
          : tx('Could not summarize the webpage.', 'পেজ সামারাইজ করা যায়নি।')
      );
    } finally {
      setIsAiRunning(false);
    }
  };

  const handleClearCache = async () => {
    try {
      sessionStorage.clear();
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      clearAllBrowsingHistory();
      const lang = localStorage.getItem('omarvio_lang');
      const se = localStorage.getItem('omarvio_search_engine');
      const ai = localStorage.getItem('omarvio_ai_model');
      const tm = localStorage.getItem('omarvio_theme_mode');
      localStorage.clear();
      if (lang) localStorage.setItem('omarvio_lang', lang);
      if (se) localStorage.setItem('omarvio_search_engine', se);
      if (ai) localStorage.setItem('omarvio_ai_model', ai);
      if (tm) localStorage.setItem('omarvio_theme_mode', tm);
    } catch {}
    setCacheCleaned(true);
    onToast(
      tx(
        'All cache and browsing data cleared to free memory',
        'সমস্ত ক্যাশ ও ব্রাউজিং ডেটা সফলভাবে মুছে ফোন ফ্রি করা হয়েছে!'
      )
    );
    setTimeout(() => setCacheCleaned(false), 2500);
  };

  const handleTogglePrivacyFilter = (
    key: 'aggressiveTrackerBlocking' | 'adsFiltering' | 'httpsOnlyMode'
  ) => {
    const updated = setPrivacyFilterSettings({ [key]: !privacyFilters[key] });
    setPrivacyFilters(updated);
    syncPrivacyConfigWithAndroid(updated);
    if (key === 'aggressiveTrackerBlocking') {
      onToast(
        updated.aggressiveTrackerBlocking
          ? tx('Aggressive Tracker Blocking enabled', 'অ্যাগ্রেসিভ ট্র্যাকার ব্লকিং চালু হয়েছে')
          : tx('Aggressive Tracker Blocking paused', 'অ্যাগ্রেসিভ ট্র্যাকার ব্লকিং সাময়িক বন্ধ')
      );
    } else if (key === 'adsFiltering') {
      onToast(
        updated.adsFiltering
          ? tx('Ads Filtering enabled', 'বিজ্ঞাপন ফিল্টারিং চালু হয়েছে')
          : tx('Ads Filtering paused', 'বিজ্ঞাপন ফিল্টারিং সাময়িক বন্ধ')
      );
    } else {
      onToast(
        updated.httpsOnlyMode
          ? tx('HTTPS-Only Mode enabled', 'HTTPS-Only মোড চালু হয়েছে')
          : tx('HTTPS-Only Mode disabled', 'HTTPS-Only মোড বন্ধ করা হয়েছে')
      );
    }
  };

  const applyPrivacyPreset = (preset: 'balanced' | 'strict' | 'battery') => {
    if (preset === 'balanced') {
      const updated = setPrivacyFilterSettings({
        aggressiveTrackerBlocking: true,
        adsFiltering: true,
        httpsOnlyMode: true,
      });
      setPrivacyFilters(updated);
      setExtendedPrivacyShields({
        linkClinic: true,
        cookieRejecter: true,
        webrtcShield: true,
        dntHeader: true,
        fingerprintShield: true,
        stripReferrer: true,
        localNetworkShield: true,
        cnameShield: true,
        sensorBatterySpoof: true,
        ultrasonicBlock: true,
        metadataStripper: true,
        promptSanitizer: true,
        brandPhishingGuard: true,
        activeDeception: true,
        behavioralJitter: true,
        decoyTraffic: false,
        antiAdblockDefuser: true,
        bounceTrackingEviction: true,
        offscreenWebglShield: true,
        hardwareScreenNorm: true,
      });
      syncPrivacyConfigWithAndroid(updated);
      if (energySaverEnabled && onToggleEnergySaver) onToggleEnergySaver();
      onToast(tx('Balanced Preset applied — all sites stay compatible', 'ব্যালেন্সড প্রিসেট চালু — সব ওয়েবসাইট নির্বিঘ্নে চলবে'));
    } else if (preset === 'strict') {
      const updated = setPrivacyFilterSettings({
        aggressiveTrackerBlocking: true,
        adsFiltering: true,
        httpsOnlyMode: true,
      });
      setPrivacyFilters(updated);
      setExtendedPrivacyShields({
        linkClinic: true,
        cookieRejecter: true,
        webrtcShield: true,
        dntHeader: true,
        fingerprintShield: true,
        stripReferrer: true,
        localNetworkShield: true,
        cnameShield: true,
        sensorBatterySpoof: true,
        ultrasonicBlock: true,
        metadataStripper: true,
        promptSanitizer: true,
        brandPhishingGuard: true,
        activeDeception: true,
        behavioralJitter: true,
        decoyTraffic: false,
        antiAdblockDefuser: true,
        bounceTrackingEviction: true,
        offscreenWebglShield: true,
        hardwareScreenNorm: true,
      });
      syncPrivacyConfigWithAndroid(updated);
      setShieldViewMode('advanced');
      onToast(tx('Strict Privacy Preset applied — all shields active (Decoy kept OFF to prevent heat)', 'কঠোর প্রাইভেসি চালু — সব শিল্ড সক্রিয় (গরম রোধে Decoy বন্ধ)'));
    } else {
      const updated = setPrivacyFilterSettings({
        aggressiveTrackerBlocking: true,
        adsFiltering: true,
        httpsOnlyMode: true,
      });
      setPrivacyFilters(updated);
      setExtendedPrivacyShields({
        decoyTraffic: false,
        behavioralJitter: false,
        activeDeception: false,
        offscreenWebglShield: false,
      });
      syncPrivacyConfigWithAndroid(updated);
      if (!energySaverEnabled && onToggleEnergySaver) onToggleEnergySaver();
      onToast(tx('Battery Saver Preset applied — core shields ON, heavy scripts paused', 'ব্যাটারি সেভার চালু — মূল শিল্ড সক্রিয়, ভারী ব্যাকগ্রাউন্ড বন্ধ'));
    }
  };

  const handleToggleBlockList = (listId: AdblockListId) => {
    const currentVal = privacyFilters.enabledLists[listId] !== false;
    const updated = setPrivacyFilterSettings({
      enabledLists: { [listId]: !currentVal },
    });
    setPrivacyFilters(updated);
    syncPrivacyConfigWithAndroid(updated);
    const listMeta = ADBLOCK_FILTER_LISTS.find((l) => l.id === listId);
    onToast(
      updated.enabledLists[listId]
        ? tx(`${listMeta?.name || listId} enabled`, `${listMeta?.name || listId} সক্রিয় হয়েছে`)
        : tx(`${listMeta?.name || listId} disabled`, `${listMeta?.name || listId} বন্ধ করা হয়েছে`)
    );
  };

  const handleApplyBlocklistPreset = (preset: 'strict' | 'balanced') => {
    const nextLists: Record<AdblockListId, boolean> =
      preset === 'strict'
        ? {
            easylist: true,
            easyprivacy: true,
            privacyBadger: true,
            peterLowe: true,
            malwarePhishing: true,
            annoyances: true,
            adguard: true,
            regional: true,
          }
        : {
            easylist: true,
            easyprivacy: false,
            privacyBadger: true,
            peterLowe: true,
            malwarePhishing: true,
            annoyances: false,
            adguard: true,
            regional: true,
          };
    const updated = setPrivacyFilterSettings({
      aggressiveTrackerBlocking: true,
      adsFiltering: true,
      enabledLists: nextLists,
    });
    setPrivacyFilters(updated);
    syncPrivacyConfigWithAndroid(updated);
    onToast(
      preset === 'strict'
        ? tx('Strict 8-List / 38-Layer Shield mode activated', 'Strict ৮-লিস্ট / ৩৮-লেয়ার শিল্ড মোড চালু হয়েছে')
        : tx('Balanced Genuine-Site mode activated', 'Balanced Genuine-Site মোড চালু হয়েছে')
    );
  };

  const handleAddCurrentBookmark = async () => {
    if (!currentUrl) {
      onToast(tx('No active webpage to bookmark', 'বুকমার্ক করার মতো কোনো সক্রিয় ওয়েবপেজ নেই'));
      return;
    }
    await encryptData(currentUrl);
    const newBm: SavedBookmark = {
      id: `bm-${Date.now()}`,
      title: currentUrl ? new URL(currentUrl).hostname : 'New Page',
      url: currentUrl,
      encrypted: true,
      timestamp: Date.now(),
    };
    const updated = saveBookmarks([newBm, ...bookmarks]);
    setBookmarks(updated);
    onToast(tx('Page saved to AES-256 encrypted vault', 'পেজটি AES-256 এনক্রিপ্টেড ভল্টে সেভ করা হয়েছে!'));
  };

  const handleDeleteBookmark = (id: string) => {
    setBookmarks(deleteBookmarkById(id));
    onToast(tx('Bookmark deleted', 'বুকমার্ক মুছে ফেলা হয়েছে'));
  };

  const handleExportE2eeBackup = async () => {
    if (!e2eePassphrase || e2eePassphrase.length < 4) {
      onToast(tx('Passphrase must be at least 4 characters', 'পাসফ্রেজ কমপক্ষে ৪ অক্ষরের হতে হবে'));
      return;
    }
    setIsExportingE2ee(true);
    try {
      const backupBase64 = await createEncryptedVaultBackup(bookmarks, e2eePassphrase);
      const blob = new Blob([backupBase64], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omarvio-vault-backup-${Date.now()}.omarvio`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast(tx('AES-256 E2EE vault backup (.omarvio) downloaded', 'AES-256 E2EE ভল্ট ব্যাকআপ ফাইল (.omarvio) ডাউনলোড হয়েছে!'));
    } catch {
      onToast(tx('Failed to create encrypted backup', 'এনক্রিপ্টেড ব্যাকআপ তৈরিতে সমস্যা হয়েছে'));
    } finally {
      setIsExportingE2ee(false);
    }
  };

  const handleRestoreE2eeBackup = async () => {
    if (!e2eePassphrase) {
      onToast(tx('Enter your master passphrase to unlock backup', 'ব্যাকআপ খোলার জন্য মূল পাসফ্রেজটি লিখুন'));
      return;
    }
    if (!restoreCipherInput.trim()) {
      onToast(tx('Paste backup cipher text or file content', 'ব্যাকআপ ডেটা বা ফাইল কনটেন্ট পেস্ট করুন'));
      return;
    }
    const res = await restoreEncryptedVaultBackup(restoreCipherInput.trim(), e2eePassphrase);
    if (res.success && Array.isArray(res.data)) {
      setBookmarks(saveBookmarks(res.data));
      setRestoreCipherInput('');
      onToast(tx('Vault decrypted and restored successfully', 'ভল্ট সফলভাবে ডিক্রিপ্ট এবং রিস্টোর সম্পন্ন হয়েছে!'));
    } else {
      onToast(res.error || tx('Decryption failed! Invalid passphrase', 'ডিক্রিপশন ব্যর্থ হয়েছে! ভুল পাসফ্রেজ'));
    }
  };

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(OFFICIAL_EMAIL);
    onToast(tx(`Email copied: ${OFFICIAL_EMAIL}`, `ইমেইল কপি করা হয়েছে: ${OFFICIAL_EMAIL}`));
  };

  const handleOpenTelegram = () => {
    const a = document.createElement('a');
    a.href = OFFICIAL_TELEGRAM_LINK;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast(tx('Opening Telegram channel...', 'টেলিগ্রাম চ্যানেল খোলা হচ্ছে...'));
  };

  const handleOpenAppStoreDirect = () => {
    onClose();
    const launched = OmarvioPlatformBridge.launchEcosystemApp(
      officialAppStore.deepLink,
      officialAppStore.webUrl
    );
    if (!launched && onNavigate) {
      onNavigate(officialAppStore.webUrl);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMessage.trim()) {
      onToast(tx('Please write your feedback or message first', 'অনুগ্রহ করে আপনার মতামত বা মেসেজটি লিখুন!'));
      return;
    }
    if (isSubmittingFeedback) return;
    setIsSubmittingFeedback(true);

    const platformTag: 'web' | 'desktop' | 'android' = isAndroidNativeShell()
      ? 'android'
      : isDesktopNativeShell()
      ? 'desktop'
      : 'web';

    try {
      const res = await submitFeedbackToServer({
        category: feedbackCategory,
        rating: feedbackRating,
        message: feedbackMessage.trim(),
        contact: feedbackContact.trim(),
        platform: platformTag,
        appVersion: liveVersion,
      });

      try {
        const historyStr = localStorage.getItem('omarvio_feedback_history') || '[]';
        const history = JSON.parse(historyStr);
        history.push({
          id: `fb-${Date.now()}`,
          category: feedbackCategory,
          rating: feedbackRating,
          message: feedbackMessage.trim(),
          contact: feedbackContact.trim(),
          deliveredToServer: res.ok,
          date: new Date().toISOString(),
        });
        localStorage.setItem('omarvio_feedback_history', JSON.stringify(history.slice(-30)));
      } catch {}

      setFeedbackSubmitted(true);
      if (res.ok) {
        onToast(
          tx(
            'Saved locally! Opening your email client or use GitHub/Telegram to deliver.',
            'লোকালি সংরক্ষিত হয়েছে! পাঠাতে ইমেইল অ্যাপ বা টেলিগ্রাম ব্যবহার করুন।'
          )
        );
        handleOpenEmailFallback();
      } else {
        onToast(tx('Please write a message first.', 'অনুগ্রহ করে আগে মতামত লিখুন।'));
      }

      setTimeout(() => {
        setFeedbackMessage('');
        setFeedbackSubmitted(false);
      }, 3500);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleOpenEmailFallback = () => {
    const currentModelName = AI_MODELS.find((m) => m.id === selectedAIModel)?.name || 'Gemini 4 Hydrogen';
    const categoryLabels: Record<string, string> = {
      bug: tx('Bug Report', 'বাগ বা ত্রুটি'),
      feature: tx('Feature Request', 'নতুন ফিচারের প্রস্তাব'),
      ai: tx('AI Model', 'এআই মডেল সংক্রান্ত'),
      speed: tx('Speed & Performance', 'গতি ও পারফরম্যান্স'),
      general: tx('General Review', 'সাধারণ মন্তব্য'),
    };
    const subject = encodeURIComponent(`[OMARVIO Feedback] ${categoryLabels[feedbackCategory]} (${feedbackRating} Stars)`);
    const body = encodeURIComponent(
      `${tx('Category', 'মতামত ক্যাটাগরি')}: ${categoryLabels[feedbackCategory]}\n` +
      `${tx('Rating', 'রেটিং')}: ${feedbackRating} / 5 Stars\n` +
      `${tx('Active AI Model', 'সক্রিয় AI মডেল')}: ${currentModelName}\n` +
      `${tx('User Contact', 'ব্যবহারকারীর যোগাযোগ')}: ${feedbackContact.trim() || 'Anonymous'}\n\n` +
      `${tx('Details', 'বিস্তারিত মতামত')}:\n${feedbackMessage.trim() || '-'}\n\n` +
      `OMARVIO BROWSER v${liveVersion} (OMARVIO GLOBAL LTD.)`
    );
    window.location.href = `mailto:${OFFICIAL_EMAIL}?subject=${subject}&body=${body}`;
  };

  const activeEngineObj = SEARCH_ENGINES.find((e) => e.id === selectedEngine) || SEARCH_ENGINES[0];
  const activeModelObj = AI_MODELS.find((m) => m.id === selectedAIModel) || AI_MODELS[0];
  const totalBlockedCount = adblockStats.trackersBlocked + adblockStats.adsDestroyed;
  const adblockRuleCounts = getAdblockRuleCounts();

  const getPageTitle = (): string => {
    switch (activeTab) {
      case 'search':
        return t('searchEngine');
      case 'ai':
        return t('tabAI');
      case 'privacy':
        return t('tabPrivacy');
      case 'vault':
        return t('tabVault');
      case 'history':
        return t('tabHistory');
      case 'performance':
        return tx('Performance & Battery', 'পারফরম্যান্স ও ব্যাটারি');
      case 'default-browser':
        return t('tabDefaultBrowser');
      case 'appstore':
        return tx('App Store & Update Policy', 'অ্যাপ স্টোর ও আপডেট নীতি');
      case 'feedback':
        return t('tabFeedback');
      case 'about':
        return t('tabAbout');
      case 'policy':
        return t('tabPolicy');
      case 'display':
      case 'general':
      case 'index':
      default:
        return t('settingsTitle');
    }
  };

  const renderToggleSwitch = (
    checked: boolean,
    onToggle: () => void,
    label: string,
    accentClass = 'bg-cyan-500'
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
        checked ? accentClass : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  const renderLanguagePickerContent = () => (
    <div className="border-t border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 bg-slate-50/80 dark:bg-slate-950/90 [.omarvio-oled_&]:bg-black p-3 space-y-2 animate-fadeIn">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
        <input
          type="text"
          value={languageSearchQuery}
          onChange={(e) => setLanguageSearchQuery(e.target.value)}
          placeholder={t('languageSearchPlaceholder')}
          className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500"
        />
      </div>

      <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-1.5 px-2.5 font-bold">{tx('Country', 'দেশ')}</th>
              <th className="py-1.5 px-2 font-bold">{tx('Language', 'ভাষা')}</th>
              <th className="py-1.5 px-2 text-right font-bold">{tx('Status', 'অবস্থা')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {filteredLanguages.map((item) => {
              const active = currentLang === item.code;
              return (
                <tr
                  key={item.code}
                  onClick={() => handleLanguageChange(item.code)}
                  className={`cursor-pointer transition-colors ${
                    active
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-900 dark:text-cyan-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <td className="py-2 px-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base leading-none shrink-0">{item.flag}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.country}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 block leading-tight">
                      {item.nativeLabel}
                    </span>
                    <span className="text-[10px] text-slate-500">{item.englishLabel}</span>
                  </td>
                  <td className="py-2 px-2 text-right">
                    {active ? (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-cyan-500 text-slate-950">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-500 uppercase">
                        {item.code}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const isIndexView = activeTab === 'index' || activeTab === 'general' || activeTab === 'display';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end animate-fadeIn select-none">
      {/* Background backdrop click to close */}
      <div className="flex-1 hidden sm:block" onClick={onClose} />

      <div className="w-full max-w-md md:max-w-lg h-full bg-slate-100 dark:bg-[#0b1120] [.omarvio-oled_&]:bg-black border-l border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
        {/* ========================================================= */}
        {/* TOP HEADER                                                */}
        {/* ========================================================= */}
        <header className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 flex items-center justify-between gap-2 sticky top-0 bg-white/95 dark:bg-[#0b1120]/95 [.omarvio-oled_&]:bg-black/95 backdrop-blur-md z-20 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleHeaderBack}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800/90 [.omarvio-oled_&]:bg-neutral-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-cyan-300 transition-all active:scale-95 border border-slate-200 dark:border-slate-700/70 shrink-0 cursor-pointer"
              aria-label={isIndexView ? t('close') : t('back')}
              title={isIndexView ? t('backToBrowser') : t('back')}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {getPageTitle()}
              </h2>
              <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium leading-tight">
                {isIndexView
                  ? `${OMARVIO_COMPANY.productName} · ${OMARVIO_COMPANY.companyName}`
                  : tx('Settings & Privacy Hub', 'সেটিংস ও প্রাইভেসি হাব')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700/60">
              v{liveVersion}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={t('close')}
              title={t('close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* ========================================================= */}
        {/* SCROLLABLE BODY                                           */}
        {/* ========================================================= */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
          {/* ======================================================= */}
          {/* LEVEL 1: GROUPED LINE-BY-LINE SETTINGS INDEX            */}
          {/* ======================================================= */}
          {isIndexView && (
            <div className="space-y-5 animate-fadeIn">
              {/* Brand Slogan & Shield Summary Row */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={OMARVIO_COMPANY.images.logo}
                      alt={OMARVIO_COMPANY.productName}
                      className="w-10 h-10 rounded-xl object-contain bg-slate-950 border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {OMARVIO_COMPANY.slogan}
                      </p>
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                        {totalBlockedCount} {tx('ads & trackers blocked locally', 'টি বিজ্ঞাপন ও ট্র্যাকার ব্লক করা হয়েছে')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* GROUP 1: APPEARANCE & LANGUAGE */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Appearance & Language', 'থিম, ভাষা ও ইন্টারফেস')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {/* 3-Way Theme Mode Selector */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                          {themeMode === 'light' ? (
                            <Sun className="w-4.5 h-4.5" />
                          ) : themeMode === 'oled' ? (
                            <Contrast className="w-4.5 h-4.5" />
                          ) : (
                            <Moon className="w-4.5 h-4.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {tx('Appearance Theme', 'ডিসপ্লে থিম')}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {tx(
                              'Switch between Light, Dark, and OLED True Black.',
                              'লাইট, ডার্ক ও OLED ট্রু ব্ল্যাক মোড পরিবর্তন করুন।'
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0">
                        {themeMode === 'light'
                          ? tx('Light', 'লাইট')
                          : themeMode === 'oled'
                          ? 'OLED'
                          : tx('Dark', 'ডার্ক')}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-900 border border-slate-200 dark:border-slate-800">
                      {(
                        [
                          { id: 'light', label: tx('Light', 'লাইট'), Icon: Sun },
                          { id: 'dark', label: tx('Dark', 'ডার্ক'), Icon: Moon },
                          { id: 'oled', label: tx('OLED Black', 'OLED ব্ল্যাক'), Icon: Contrast },
                        ] as const
                      ).map(({ id, label, Icon }) => {
                        const active = themeMode === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleSetTheme(id)}
                            className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-white dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-800 text-cyan-600 dark:text-cyan-300 shadow-xs border border-slate-200 dark:border-slate-700'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* App Language Row (Expandable) */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setIsLanguageTableOpen((prev) => !prev)}
                      aria-expanded={isLanguageTableOpen}
                      className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                          <Globe className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {t('language')}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {currentLangOption.flag} {currentLangOption.nativeLabel} ({currentLangOption.country})
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isLanguageTableOpen ? 'rotate-180 text-cyan-500' : ''
                        }`}
                      />
                    </button>
                    {isLanguageTableOpen && renderLanguagePickerContent()}
                  </div>

                  {/* Browser Interface Mode Row */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                        <Sliders className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx('Browser Interface Mode', 'ব্রাউজার ইন্টারফেস মোড')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx(
                            'Simple Clean keeps Home minimal; Pro shows power controls upfront.',
                            'Simple Clean হোম পরিচ্ছন্ন রাখে; Pro মোডে সব পাওয়ার টুল সামনে থাকে।'
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-900 border border-slate-200 dark:border-slate-800">
                      {(['simple', 'pro'] as UiPresetMode[]).map((preset) => {
                        const active = uiModeState === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setUiMode(preset);
                              setUiModeState(preset);
                              onToast(
                                preset === 'simple'
                                  ? tx('Switched to Simple Clean UI', 'Simple Clean UI চালু হয়েছে')
                                  : tx('Switched to Pro Power UI', 'Pro Power UI চালু হয়েছে')
                              );
                            }}
                            className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? 'bg-white dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-800 text-cyan-600 dark:text-cyan-300 shadow-xs border border-slate-200 dark:border-slate-700'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {preset === 'simple' ? 'Simple Clean' : 'Pro Power'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Slow-Net Lite Toggle Row */}
                  <div className={`min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 ${ROW_HOVER_CLASS}`}>
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
                        <Wifi className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx('Slow-Net Lite (2G/3G)', 'স্লো-নেট লাইট (2G/3G)')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Loads text fast and hides heavy page assets.', 'ভারী ছবি বাদ দিয়ে দ্রুত পেজ লোড করে ও ডেটা বাঁচায়।')}
                        </p>
                      </div>
                    </div>
                    {renderToggleSwitch(
                      slowNetLiteState,
                      () => {
                        const next = !slowNetLiteState;
                        setSlowNetLiteEnabled(next);
                        setSlowNetLiteState(next);
                        window.dispatchEvent(new CustomEvent('omarvio-slownet-updated'));
                        onToast(
                          next
                            ? tx('Slow-Net Lite Mode enabled', 'Slow-Net Lite চালু — ডেটা সাশ্রয় হবে')
                            : tx('Slow-Net Lite Mode disabled', 'Slow-Net Lite বন্ধ করা হয়েছে')
                        );
                      },
                      tx('Slow-Net Lite (2G/3G)', 'স্লো-নেট লাইট'),
                      'bg-emerald-500'
                    )}
                  </div>
                </div>
              </div>

              {/* GROUP 2: SEARCH & INTELLIGENCE */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Search & Intelligence', 'সার্চ ও এআই বুদ্ধিমত্তা')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {/* Default Search Engine */}
                  <button
                    type="button"
                    onClick={() => navigateToTab('search')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                        <Search className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('searchEngine')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx(activeEngineObj.name, activeEngineObj.nameBn || activeEngineObj.name)} · {activeEngineObj.badge}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* AI Models & Assistant */}
                  <button
                    type="button"
                    onClick={() => navigateToTab('ai')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                        <Cpu className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabAI')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx(activeModelObj.name, activeModelObj.nameBn || activeModelObj.name)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* Translate Current Page */}
                  <button
                    type="button"
                    onClick={() => {
                      onTranslatePage();
                      onClose();
                    }}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <Globe className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('translatePage')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('1-Tap page translation across languages', '১-ট্যাপে যেকোনো ওয়েবপেজ অনুবাদ করুন')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* Save Clean Offline PDF */}
                  <button
                    type="button"
                    onClick={async () => {
                      const target = currentUrl || window.location.href;
                      const ok = await OmarvioPlatformBridge.exportCleanPdf(target);
                      if (!ok) {
                        const blob = generateTextPdfBlob({
                          title: 'OMARVIO Page Snapshot',
                          sourceUrl: target,
                          paragraphs: [`URL: ${target}`, `Captured: ${new Date().toISOString()}`, OMARVIO_COMPANY.slogan],
                        });
                        triggerLocalPdfSave(blob, `omarvio-page-${Date.now()}`, target);
                      }
                      onToast(tx('Clean Offline PDF exported!', 'ক্লিন অফলাইন PDF এক্সপোর্ট হয়েছে!'));
                    }}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <FileText className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx('Save Clean Offline PDF', 'অফলাইন Clean PDF সেভ')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Export current webpage without ads or clutter', 'বিজ্ঞাপন ছাড়া পরিষ্কার পিডিএফ ডাউনলোড করুন')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* GROUP 3: PRIVACY & SECURITY VAULT */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Privacy & Security Vault', 'প্রাইভেসি শিল্ড ও নিরাপদ ভল্ট')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  <button
                    type="button"
                    onClick={() => navigateToTab('privacy')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabPrivacy')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx(
                            `Adblocker, DoH DNS & 6 Filter Lists · ${totalBlockedCount} blocked`,
                            `অ্যাডব্লকার, DoH DNS ও ফিল্টার লিস্ট · ${totalBlockedCount}টি ব্লকড`
                          )}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('vault')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
                        <Lock className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabVault')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {bookmarks.length} {tx('encrypted bookmarks', 'এনক্রিপ্টেড বুকমার্ক')} ·{' '}
                          {vaultPinConfigured ? tx('PIN Locked', 'PIN লক সক্রিয়') : tx('AES-256 Ready', 'AES-256 প্রস্তুত')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('history')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                        <HistoryIcon className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabHistory')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {historyItems.length} {tx('local items on device', 'টি লোকাল আইটেম')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* GROUP 4: PERFORMANCE & SYSTEM */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Performance & System', 'পারফরম্যান্স ও সিস্টেম')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {/* Energy Saver & RAM Monitor */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => navigateToTab('performance')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') navigateToTab('performance');
                    }}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <BatteryCharging className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx('Energy Saver & RAM Monitor', 'এনার্জি সেভার ও RAM মনিটর')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {memorySnapshot
                            ? `${memorySnapshot.isLiveHeapApi ? `${memorySnapshot.usedHeapMB} MB` : `~${memorySnapshot.totalProcessMB} MB`} · ${tx('Tap for details', 'বিস্তারিত দেখতে ট্যাপ করুন')}`
                            : t('energySaverDesc')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {renderToggleSwitch(
                        energySaverEnabled,
                        () => onToggleEnergySaver?.(),
                        t('energySaver'),
                        'bg-emerald-500'
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>

                  {/* Default Browser & Link Optimizer */}
                  <button
                    type="button"
                    onClick={() => navigateToTab('default-browser')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <Zap className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabDefaultBrowser')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Set OMARVIO default & clean social links', 'ডিফল্ট ব্রাউজার সেটআপ ও লিংক আনর‍্যাপার')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* Offline Downloads Hub */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenDownloads();
                      onClose();
                    }}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                        <Download className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('downloads')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Saved offline pages, files & PDFs', 'সেভ করা অফলাইন ফাইল ও পিডিএফ')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  {/* Clear Browser Cache */}
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <Trash2 className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-rose-600 dark:text-rose-300 leading-snug">
                          {cacheCleaned
                            ? tx('Cache Cleared Successfully!', 'ক্যাশ সফলভাবে মুছে গেছে!')
                            : t('clearCache')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Free memory & remove temporary session data', 'অস্থায়ী ক্যাশ মুছে মেমোরি খালি করুন')}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 shrink-0">
                      {tx('Clear', 'মুছুন')}
                    </span>
                  </button>
                </div>
              </div>

              {/* GROUP 5: OMARVIO APP STORE & UPDATE POLICY */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('OMARVIO App Store & Update Policy', 'OMARVIO অ্যাপ স্টোর ও আপডেট নীতি')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {/* Direct OMARVIO App Store Row */}
                  <button
                    type="button"
                    onClick={handleOpenAppStoreDirect}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Store className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx(officialAppStore.name, officialAppStore.nameBn)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx(officialAppStore.tagline, officialAppStore.taglineBn)}
                        </p>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />
                  </button>

                  {/* Update Policy & App Updates Detail Row */}
                  <button
                    type="button"
                    onClick={() => navigateToTab('appstore')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx('App Updates & Update Policy', 'অ্যাপ আপডেট ও আপডেট নীতি')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx(
                            `Current v${liveVersion} · SHA-256 verified official releases`,
                            `বর্তমান ভার্সন v${liveVersion} · SHA-256 যাচাইকৃত রিলিজ`
                          )}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* GROUP 6: SUPPORT & LEGAL */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Support & Legal', 'সাপোর্ট ও নীতিমালা')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  <button
                    type="button"
                    onClick={() => navigateToTab('feedback')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabFeedback')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {OFFICIAL_EMAIL} · {OFFICIAL_TELEGRAM_ITEM.handle}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('about')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-slate-500/15 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                        <Info className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabAbout')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Simple User Guide, Company Info & ORCID', 'ব্যবহার নির্দেশিকা, কোম্পানি পরিচিতি ও রিসার্চ আইডি')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('policy')}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <FileText className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {t('tabPolicy')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {tx('Official read-only Privacy Policy & Terms', 'অফিসিয়াল প্রাইভেসি নীতি ও শর্তাবলী')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: DEFAULT SEARCH ENGINE                          */}
          {/* ======================================================= */}
          {activeTab === 'search' && (
            <div className="space-y-3 animate-fadeIn">
              <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                {SEARCH_ENGINES.map((engine) => {
                  const matchedIcon = ENGINE_ICON_LIST.find((e) => e.id === engine.id)?.logo;
                  const active = selectedEngine === engine.id;
                  return (
                    <button
                      key={engine.id}
                      type="button"
                      onClick={() => handleSelectEngine(engine.id)}
                      className={`w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-cyan-50/90 dark:bg-blue-950/60 [.omarvio-oled_&]:bg-neutral-900'
                          : ROW_HOVER_CLASS
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {matchedIcon && (
                          <span className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center shrink-0 [&>*]:scale-[0.82]">
                            {matchedIcon}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                              {tx(engine.name, engine.nameBn || engine.name)}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-slate-200 dark:border-slate-700">
                              {engine.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {tx(engine.desc, engine.descBn || engine.desc)}
                          </p>
                        </div>
                      </div>
                      {active ? (
                        <CheckCircle2 className="w-5 h-5 text-cyan-500 shrink-0" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: PERFORMANCE, RAM & BATTERY MONITOR             */}
          {/* ======================================================= */}
          {activeTab === 'performance' && (
            <div className="space-y-4 animate-fadeIn">
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <BatteryCharging className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{t('energySaver')}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        {t('energySaverDesc')}
                      </p>
                    </div>
                    {renderToggleSwitch(
                      energySaverEnabled,
                      () => onToggleEnergySaver?.(),
                      t('energySaver'),
                      'bg-emerald-500'
                    )}
                  </div>

                  {memorySnapshot && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 [.omarvio-oled_&]:bg-black border border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-cyan-500" />
                          <span>{tx('Real-Time Process Memory', 'রিয়েল-টাইম প্রসেস মেমোরি')}</span>
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
                          {memorySnapshot.nativeSource !== 'web'
                            ? `${memorySnapshot.totalProcessMB} MB (${memorySnapshot.nativeSource === 'desktop' ? 'Native OS' : 'Android'})`
                            : memorySnapshot.isLiveHeapApi
                            ? `${memorySnapshot.usedHeapMB} / ${memorySnapshot.heapLimitMB} MB`
                            : `~${memorySnapshot.totalProcessMB} MB (${memorySnapshot.estimatedTabsMB} MB Tabs)`}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            memorySnapshot.percentUsed > 75
                              ? 'bg-rose-500'
                              : memorySnapshot.percentUsed > 45
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(8, Math.min(100, memorySnapshot.percentUsed))}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums flex-wrap gap-2">
                        <span>{tx('Active Tabs:', 'সক্রিয় ট্যাব:')} {memorySnapshot.aliveCount}</span>
                        <span className="inline-flex items-center gap-1">
                          <Moon className="w-3 h-3 text-emerald-500" />
                          <span>{tx('Sleeping Tabs:', 'স্লিপিং ট্যাব:')} {memorySnapshot.sleepingCount}</span>
                        </span>
                        {typeof memorySnapshot.cpuPercent === 'number' && (
                          <span>CPU: {memorySnapshot.cpuPercent.toFixed(1)}%</span>
                        )}
                        {typeof memorySnapshot.batteryPercent === 'number' && (
                          <span>
                            {tx('Battery:', 'ব্যাটারি:')} {memorySnapshot.batteryPercent}%
                            {memorySnapshot.batteryCharging ? '⚡' : ''}
                          </span>
                        )}
                        <span>
                          {energySaverEnabled
                            ? tx('Eco Throttling On', 'ইকো থ্রটলিং চালু')
                            : tx('Normal Power', 'নরমাল পাওয়ার')}
                        </span>
                      </div>

                      {/* Battery Health Insight */}
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-emerald-600 dark:text-emerald-300 font-semibold flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>{tx('Battery Health Insight', 'ব্যাটারি হেলথ ইনসাইট')}</span>
                          </span>
                          <span className="font-mono font-bold text-cyan-600 dark:text-cyan-300 tabular-nums">
                            {currentLang === 'bn'
                              ? `${memorySnapshot.batteryHealth.projectedExtensionLabelBn} সাশ্রয়`
                              : `${memorySnapshot.batteryHealth.projectedExtensionLabel} saved`}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[10px] tabular-nums">
                          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-slate-500 dark:text-slate-400">{tx('Health Score', 'স্বাস্থ্য স্কোর')}</p>
                            <p className="font-bold text-emerald-600 dark:text-emerald-300">
                              {memorySnapshot.batteryHealth.healthScore}/100
                            </p>
                          </div>
                          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-slate-500 dark:text-slate-400">{tx('Battery Save', 'ব্যাটারি সেভ')}</p>
                            <p className="font-bold text-cyan-600 dark:text-cyan-300">
                              {memorySnapshot.batteryHealth.batterySavePercent}%
                            </p>
                          </div>
                          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-slate-500 dark:text-slate-400">{tx('Saved RAM', 'সেভড RAM')}</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">
                              {memorySnapshot.batteryHealth.estimatedSavedRamMB} MB
                            </p>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {currentLang === 'bn'
                            ? memorySnapshot.batteryHealth.summaryBn
                            : memorySnapshot.batteryHealth.summaryEn}
                        </p>
                      </div>
                    </div>
                  )}

                  {onSleepAllBackgroundTabs && (
                    <button
                      type="button"
                      onClick={onSleepAllBackgroundTabs}
                      disabled={
                        !tabs.some(
                          (tabItem) =>
                            tabItem.id !== activeTabId &&
                            Boolean(tabItem.url) &&
                            !tabItem.isSleeping &&
                            aliveTabIds.includes(tabItem.id)
                        )
                      }
                      className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 disabled:opacity-45 disabled:cursor-not-allowed border border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <PauseCircle className="w-4 h-4 text-emerald-500" />
                      <span>
                        {tx(
                          'Sleep All Background Tabs (Save Battery)',
                          'সব ব্যাকগ্রাউন্ড ট্যাব স্লিপ করুন (ব্যাটারি বাঁচান)'
                        )}
                      </span>
                    </button>
                  )}

                  {/* Active Tabs List */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <span>{tx('High-Energy & Active Tabs', 'হাই-এনার্জি ও রানিং ট্যাব তালিকা')}</span>
                      <span className="font-mono text-cyan-600 dark:text-cyan-400">
                        {memorySnapshot
                          ? `${memorySnapshot.highEnergyCount} ${tx('High-Energy', 'হাই-এনার্জি')}`
                          : `0 ${tx('High-Energy', 'হাই-এনার্জি')}`}
                      </span>
                    </div>

                    {memorySnapshot && memorySnapshot.tabProfiles.length > 0 ? (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {memorySnapshot.tabProfiles.map((profile) => (
                          <div
                            key={profile.tabId}
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                              profile.isHighEnergy
                                ? 'bg-amber-50 dark:bg-amber-950/25 border-amber-200 dark:border-amber-500/35'
                                : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[11px] font-bold text-slate-900 dark:text-slate-200">
                                  {profile.title}
                                </span>
                                {profile.isHighEnergy && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-[9px] font-bold shrink-0">
                                    {tx('High-Energy', 'হাই-এনার্জি')}
                                  </span>
                                )}
                                {profile.isSleeping && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold shrink-0 inline-flex items-center gap-0.5">
                                    <Moon className="w-2.5 h-2.5" />
                                    <span>{tx('Sleeping', 'স্লিপিং')}</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                                <span>~{profile.estimatedMB} MB</span>
                                <span>•</span>
                                <span className="font-sans">
                                  {currentLang === 'bn' ? profile.reasonBn : profile.reasonEn}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {!profile.isSleeping && onSleepTab && (
                                <button
                                  type="button"
                                  onClick={() => onSleepTab(profile.tabId)}
                                  className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-emerald-600 text-emerald-600 dark:text-emerald-300 hover:text-white border border-slate-200 dark:border-slate-700 text-[10px] font-bold transition-colors cursor-pointer"
                                >
                                  {tx('Sleep', 'স্লিপ')}
                                </button>
                              )}
                              {onCloseTab && (
                                <button
                                  type="button"
                                  onClick={() => onCloseTab(profile.tabId)}
                                  className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-200 dark:border-rose-500/30 text-[10px] font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
                                >
                                  <Power className="w-3 h-3" />
                                  <span>{tx('Close', 'বন্ধ')}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500 py-3 text-center bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
                        {tx(
                          'No heavy web tabs loaded right now (0 MB background process)',
                          'এই মুহূর্তে কোনো ভারী ওয়েব ট্যাব লোড নেই (০ MB ব্যাকগ্রাউন্ড প্রসেস)'
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* GPU Hardware Acceleration */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>GPU Hardware Acceleration</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                      {currentLang === 'bn'
                        ? 'উচ্চ রেজোলিউশন পেজ স্মুথ রেন্ডার করতে CSS will-change: transform সক্রিয় করে।'
                        : 'Enables CSS will-change: transform on BrowserFrame for smooth high-resolution rendering.'}
                    </p>
                  </div>
                  {renderToggleSwitch(
                    isGpuAccelerated,
                    () => {
                      if (onToggleGpuAcceleration) {
                        onToggleGpuAcceleration();
                      } else {
                        const next = toggleGpuAcceleration();
                        onToast(
                          next
                            ? tx('GPU Hardware Acceleration enabled', 'GPU Hardware Acceleration চালু হয়েছে')
                            : tx('GPU Hardware Acceleration disabled', 'GPU Hardware Acceleration বন্ধ করা হয়েছে')
                        );
                      }
                    },
                    'GPU Hardware Acceleration',
                    'bg-cyan-500'
                  )}
                </div>
              </div>

              {/* Forced Adblocker Middleware Cache Invalidation & Filter List Re-Apply */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <RotateCcw className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>
                          {tx(
                            'Adblocker Middleware Cache & Filter Sync',
                            'অ্যাডব্লকার মিডলওয়্যার ক্যাশ রিসেট ও ফিল্টার রি-অ্যাপ্লাই'
                          )}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        {tx(
                          'Force-purge stale Adblocker middleware, proxy, and Service Worker caches and re-fetch fresh filter rules if search engines or webpage layouts render incorrectly.',
                          'সার্চ ইঞ্জিন বা কোনো ওয়েবসাইট সঠিকভাবে রেন্ডার না হলে জমে থাকা অ্যাডব্লকার মিডলওয়্যার, প্রক্সি ও ব্রাউজার ক্যাশ মুছে নতুন করে ফিল্টার তালিকা প্রয়োগ করুন।'
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-neutral-800/80">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/70">
                        {tx('Filter', 'ফিল্টার')}: {filterSyncMeta.version}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/70">
                        {tx('Rules', 'নিয়ম')}: {adblockRuleCounts.total.toLocaleString()} ({adblockRuleCounts.builtInCount} + {adblockRuleCounts.communityCount})
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/70">
                        #{String(adblockEpoch).slice(-4)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isInvalidatingAdblockCache}
                      onClick={async () => {
                        if (isInvalidatingAdblockCache) return;
                        setIsInvalidatingAdblockCache(true);
                        try {
                          const res = await invalidateAdblockerMiddlewareCache({ reFetchLists: true });
                          setAdblockEpoch(res.epoch);
                          setFilterSyncMeta(res.meta);
                          onToast(
                            res.reFetched
                              ? tx(
                                  `Middleware cache purged & ${res.meta.extraRuleCount || 'fresh'} filter rules re-applied.`,
                                  `মিডলওয়্যার ক্যাশ মুছে ফেলা হয়েছে এবং ${res.meta.extraRuleCount || 'নতুন'} ফিল্টার পুনরায় প্রয়োগ হয়েছে।`
                                )
                              : tx(
                                  'Adblocker middleware, proxy & browser caches invalidated cleanly.',
                                  'অ্যাডব্লকার মিডলওয়্যার, প্রক্সি ও ব্রাউজার ক্যাশ সফলভাবে পরিষ্কার হয়েছে।'
                                )
                          );
                        } finally {
                          setIsInvalidatingAdblockCache(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 font-bold text-[11px] flex items-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer touch-manipulation"
                    >
                      {isInvalidatingAdblockCache ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isInvalidatingAdblockCache
                          ? tx('Invalidating & Syncing…', 'রিসেট ও সিঙ্ক হচ্ছে…')
                          : tx('Purge Cache & Re-Apply Filters', 'ক্যাশ মুছুন ও ফিল্টার রি-অ্যাপ্লাই করুন')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: APP STORE & UPDATE POLICY                      */}
          {/* ======================================================= */}
          {activeTab === 'appstore' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Official App Store Hero */}
              <div className={CARD_CLASS}>
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Store className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {tx(officialAppStore.name, officialAppStore.nameBn)}
                        </h3>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                          {officialAppStore.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {tx(officialAppStore.tagline, officialAppStore.taglineBn)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenAppStoreDirect}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-98 cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    <span>{tx('Open OMARVIO App Store', 'OMARVIO অ্যাপ স্টোর খুলুন')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Direct Browser Update Hub */}
              <div className={CARD_CLASS}>
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Download className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{t('appUpdates')}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {currentLang === 'bn'
                          ? `সর্বশেষ ভার্সন: v${liveVersion} · সরাসরি অফিশিয়াল আপডেট`
                          : `Latest release: v${liveVersion} · Direct official install`}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                      v{liveVersion}
                    </span>
                  </div>

                  {isAndroidNativeShell() ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (!triggerAndroidAppUpdateCheck()) {
                          window.location.href = directApkUrl;
                        }
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-98 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {currentLang === 'bn'
                          ? `আপডেট চেক ও ইনস্টল করুন (v${liveVersion})`
                          : `Check & Install Update (v${liveVersion})`}
                      </span>
                    </button>
                  ) : (
                    <a
                      href={directApkUrl}
                      download="omarvio-browser.apk"
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-98 cursor-pointer no-underline"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {currentLang === 'bn'
                          ? `সর্বশেষ Android APK ডাউনলোড করুন (v${liveVersion})`
                          : `Download Latest Android APK (v${liveVersion})`}
                      </span>
                    </a>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <a
                      href={OMARVIO_UPDATE_POLICY.androidRepoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 flex items-center justify-between gap-2 no-underline"
                    >
                      <span>{tx('Android APK Releases', 'Android APK রিলিজ')}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                    <a
                      href={OMARVIO_UPDATE_POLICY.desktopRepoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 flex items-center justify-between gap-2 no-underline"
                    >
                      <span>{tx('Windows & Linux Releases', 'Windows ও Linux রিলিজ')}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Official Update Policy Table */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Official Update Policy', 'অফিসিয়াল আপডেট নীতি')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {OMARVIO_UPDATE_POLICY.rules.map((rule) => (
                    <div key={rule.id} className="p-3.5 flex items-start gap-3">
                      <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {tx(rule.titleEn, rule.titleBn)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                          {tx(rule.descEn, rule.descBn)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: BROWSING HISTORY                               */}
          {/* ======================================================= */}
          {activeTab === 'history' && (
            <div className="space-y-4 animate-fadeIn">
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0">
                      <HistoryIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                        <span>{t('tabHistory')}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-mono">
                          {historyItems.length} {tx('items', 'আইটেম')}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {tx(
                          'Encrypted locally on your device. Zero server tracking.',
                          'সম্পূর্ণ আপনার ডিভাইসের মেমোরিতে সংরক্ষিত। জিরো সার্ভার ট্র্যাকিং।'
                        )}
                      </p>
                    </div>
                  </div>

                  {historyItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearAllBrowsingHistory();
                        onToast(tx('All browsing history cleared!', 'সমস্ত হিস্টরি মুছে দেওয়া হয়েছে!'));
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900 border border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-300 text-[11px] font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{tx('Clear All', 'সব মুছুন')}</span>
                    </button>
                  )}
                </div>
              </div>

              {historyItems.length > 0 && (
                <div className="relative">
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder={tx('Search history (URL or title)...', 'হিস্টরি থেকে খুঁজুন (URL বা নাম)...')}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                </div>
              )}

              <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                {historyItems.length === 0 ? (
                  <div className="p-8 text-center flex flex-col items-center justify-center">
                    <HistoryIcon className="w-8 h-8 text-slate-400 dark:text-slate-600 mb-2" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {tx('No browsing history saved', 'কোনো হিস্টরি সংরক্ষিত নেই')}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {tx(
                        'Pages you visit in OMARVIO Browser will appear here.',
                        'ওমারভিও ব্রাউজারে পেজ ভিজিট করলে তা এই তালিকায় দেখা যাবে।'
                      )}
                    </p>
                  </div>
                ) : (
                  historyItems
                    .filter((item) => {
                      if (!historySearch.trim()) return true;
                      const q = historySearch.toLowerCase();
                      return (
                        item.title.toLowerCase().includes(q) ||
                        item.url.toLowerCase().includes(q) ||
                        item.domain.toLowerCase().includes(q)
                      );
                    })
                    .map((item) => (
                      <div
                        key={item.id}
                        className={`group flex items-center justify-between p-3 cursor-pointer ${ROW_HOVER_CLASS}`}
                        onClick={() => {
                          if (onNavigate) {
                            onNavigate(item.url);
                            onClose();
                          }
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
                            <Globe className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors leading-snug">
                              {item.title}
                            </p>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                              <span className="font-mono text-cyan-700 dark:text-cyan-400/90 break-all">
                                {item.domain}
                              </span>
                              <span>•</span>
                              <span>
                                {new Date(item.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteHistoryItem(item.id);
                            onToast(tx('Item removed from history', 'আইটেমটি হিস্টরি থেকে মোছা হয়েছে'));
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 ml-1 cursor-pointer"
                          title={tx('Delete', 'মুছে ফেলুন')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: DEFAULT BROWSER & LINK OPTIMIZER               */}
          {/* ======================================================= */}
          {activeTab === 'default-browser' && (
            <div className="space-y-4 animate-fadeIn">
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {tx('Default Browser & Link Suggestions', 'ডিফল্ট ব্রাউজার ও লিংক সাজেশন')}
                      </h3>
                      <span className="text-[9px] uppercase font-bold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 px-1.5 py-0.5 rounded-md">
                        {tx('#1 Suggestion', '#১ সাজেশন')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                      {tx(
                        'Links from WhatsApp, Messenger, or SMS will open directly in OMARVIO.',
                        'WhatsApp, Messenger বা SMS লিংকে ক্লিক করলেই ওমারভিও ওপেন হবে।'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* 1-Click Android Intent Jumper */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200">
                      {tx('Device Detection:', 'ডিভাইস ডিটেকশন:')}
                    </span>
                    <span className="text-[11px] font-mono text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                      {detectPlatform().name}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
                    {tx(
                      'Tap below to open "Default Apps > Browser app" settings and choose OMARVIO:',
                      'সরাসরি ফোনের "Default Apps > Browser app" সেটিংসে গিয়ে ওমারভিও নির্বাচন করুন:'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      launchAndroidDefaultAppsIntent();
                      onToast(tx('Opening Android Default Apps settings...', 'অ্যান্ড্রয়েড ডিফল্ট অ্যাপ সেটিংস ওপেন হচ্ছে...'));
                    }}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 active:scale-95 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    <span>{tx('1-Tap Android Default Settings', '১-ক্লিকে অ্যান্ড্রয়েড ডিফল্ট সেটিংসে যান')}</span>
                  </button>
                </div>
              </div>

              {/* Protocol Registration */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-200">
                      {tx('Web Protocol Handler', 'ওয়েব প্রোটোকল হ্যান্ডলার')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tx('Associate with web+omarvio links', 'web+omarvio লিংকের সাথে যুক্ত করুন')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await registerProtocolHandler();
                      if (res.success) {
                        setIsProtoRegistered(true);
                        onToast(tx('Protocol registered successfully!', 'প্রোটোকল সফলভাবে রেজিস্টার করা হয়েছে!'));
                      } else {
                        onToast(tx('Protocol status: Managed by browser', 'প্রোটোকল স্ট্যাটাস: ব্রাউজার দ্বারা পরিচালিত'));
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950 hover:bg-cyan-100 dark:hover:bg-cyan-900 border border-cyan-200 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    {isProtoRegistered ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{tx('Registered', 'রেজিস্টার্ড')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{tx('Register', 'রেজিস্টার')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Brand Guide */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-2.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                    {tx('Brand-Specific Setup Guide', 'ব্র্যান্ড অনুযায়ী ডিফল্ট করার গাইড')}
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    {(['samsung', 'xiaomi', 'pixel', 'ios', 'pc'] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setDefaultStepTab(b)}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                          defaultStepTab === b
                            ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40'
                            : 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {b === 'samsung' && 'Samsung'}
                        {b === 'xiaomi' && 'Xiaomi'}
                        {b === 'pixel' && 'Pixel/Realme'}
                        {b === 'ios' && 'iPhone'}
                        {b === 'pc' && 'PC'}
                      </button>
                    ))}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                    {defaultStepTab === 'samsung' && (
                      <>
                        <div>{tx('1. Go to Settings > Apps', '1. Settings > Apps এ যান')}</div>
                        <div>{tx('2. Tap Choose default apps > Browser app', '2. Choose default apps > Browser app ট্যাপ করুন')}</div>
                        <div>
                          {currentLang === 'bn' ? (
                            <>3. <strong>OMARVIO BROWSER</strong> নির্বাচন করুন</>
                          ) : (
                            <>3. Select <strong>OMARVIO BROWSER</strong></>
                          )}
                        </div>
                      </>
                    )}
                    {defaultStepTab === 'xiaomi' && (
                      <>
                        <div>1. Settings &gt; Apps &gt; Manage apps</div>
                        <div>{tx('2. Tap the top-right menu > Default apps > Browser', '2. ডানপাশের ৩-ডট (⋮) > Default apps > Browser')}</div>
                        <div>
                          {currentLang === 'bn' ? (
                            <>3. <strong>OMARVIO BROWSER</strong> নির্বাচন করুন</>
                          ) : (
                            <>3. Select <strong>OMARVIO BROWSER</strong></>
                          )}
                        </div>
                      </>
                    )}
                    {defaultStepTab === 'pixel' && (
                      <>
                        <div>1. Settings &gt; Apps &gt; Default apps</div>
                        <div>
                          {currentLang === 'bn' ? (
                            <>2. Browser app &gt; <strong>OMARVIO BROWSER</strong> সিলেক্ট করুন</>
                          ) : (
                            <>2. Browser app &gt; Select <strong>OMARVIO BROWSER</strong></>
                          )}
                        </div>
                        <div>{tx('3. All Messenger & chat links will open in OMARVIO', '3. সব মেসেঞ্জার ও চ্যাট লিংক এখন ওমারভিওতেই খুলবে')}</div>
                      </>
                    )}
                    {defaultStepTab === 'ios' && (
                      <>
                        <div>{tx('1. Tap "Add to Home Screen" from Safari Share sheet', '1. Safari শেয়ার শিট থেকে "Add to Home Screen" করুন')}</div>
                        <div>{tx('2. Long-press links in WhatsApp and choose Share > OmarVio', '2. WhatsApp-এ লিংক লং-প্রেস করে Share > OmarVio দিন')}</div>
                      </>
                    )}
                    {defaultStepTab === 'pc' && (
                      <>
                        <div>1. Windows Settings &gt; Apps &gt; Default apps</div>
                        <div>{tx('2. Select OMARVIO as your Web browser', '2. Web browser হিসেবে OMARVIO সিলেক্ট করুন')}</div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* WhatsApp/Messenger Link Cleaning Simulator */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200">
                      {tx('WhatsApp/Messenger Unwrapper Test', 'WhatsApp/Messenger আনর‍্যাপার টেস্ট')}
                    </span>
                    <span className="text-[10px] text-cyan-700 dark:text-cyan-300 font-mono bg-cyan-500/10 px-1.5 py-0.5 rounded">
                      Auto-Clean
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={testSimUrl}
                      onChange={(e) => setTestSimUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = unwrapAndSanitizeExternalUrl(testSimUrl);
                        setSimResult(res);
                        onToast(tx('Link unwrapped and trackers removed!', 'লিংক আনর‍্যাপ ও ট্র্যাকার রিমুভ সম্পন্ন!'));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      {tx('Test', 'টেস্ট')}
                    </button>
                  </div>

                  {simResult && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-[#070e20] border border-emerald-200 dark:border-emerald-500/30 text-[11px] space-y-1.5">
                      <div className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        {tx('Clean Link:', 'ক্লিন লিংক:')}
                      </div>
                      <div className="text-emerald-800 dark:text-emerald-300 font-mono break-all bg-white dark:bg-emerald-950/30 p-1.5 rounded border border-emerald-200 dark:border-transparent">
                        {simResult.cleanedUrl}
                      </div>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(simResult.cleanedUrl);
                            onClose();
                          }}
                          className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold text-center cursor-pointer"
                        >
                          {tx('Open in Tab', 'ট্যাবে ওপেন করুন')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: AI MODELS & ASSISTANT                          */}
          {/* ======================================================= */}
          {activeTab === 'ai' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Live Interactive AI Assistant */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Bot className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>{tx('Live OMARVIO AI Assistant', 'লাইভ OMARVIO AI অ্যাসিস্ট্যান্ট')}</span>
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-slate-200 dark:border-slate-700 font-mono">
                        {localAiCaps.ollamaAvailable
                          ? `Ollama (${localAiCaps.ollamaModels.length})`
                          : localAiCaps.browserNanoSupported
                          ? 'Nano Ready'
                          : 'Direct AI'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next: AiRoutingPreference =
                            aiRoutingPref === 'direct-first' ? 'edge-first' : 'direct-first';
                          setAiRoutingPref(next);
                          try {
                            localStorage.setItem('omarvio_ai_routing', next);
                          } catch {}
                          onToast(
                            next === 'direct-first'
                              ? tx('Direct AI Engine (Zero Limit)', 'Direct AI ইঞ্জিন সক্রিয়')
                              : tx('Edge AI Fallback Mode', 'Edge AI ফলব্যাক মোড')
                          );
                        }}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono cursor-pointer"
                      >
                        {aiRoutingPref === 'direct-first' ? 'Direct AI' : 'Edge Mode'}
                      </button>
                    </div>
                  </div>

                  {selectedAIModel === 'local-ollama' && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/30 space-y-2 text-[11px]">
                      <div className="text-emerald-800 dark:text-emerald-200 font-semibold">
                        {tx('Offline Ollama Configuration', 'অফলাইন Ollama কনফিগারেশন')} (
                        {localAiCaps.ollamaAvailable
                          ? tx('● Connected', '● সংযুক্ত')
                          : tx('○ Offline', '○ অফলাইন')}
                        )
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={ollamaUrlInput}
                          onChange={(e) => {
                            setOllamaUrlInput(e.target.value);
                            try {
                              localStorage.setItem('omarvio_ollama_url', e.target.value);
                            } catch {}
                          }}
                          placeholder="http://127.0.0.1:11434"
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-900 dark:text-white outline-none"
                        />
                        <input
                          type="text"
                          value={ollamaModelInput}
                          onChange={(e) => {
                            setOllamaModelInput(e.target.value);
                            try {
                              localStorage.setItem('omarvio_ollama_model', e.target.value);
                            } catch {}
                          }}
                          placeholder="llama3.2 / qwen2.5"
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-900 dark:text-white outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Quick Action Prompt Buttons */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={isAiRunning || !currentUrl}
                      onClick={handleSummarizeActivePage}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/90 hover:bg-cyan-100 dark:hover:bg-cyan-900 disabled:opacity-45 disabled:cursor-not-allowed border border-cyan-200 dark:border-cyan-500/40 text-cyan-800 dark:text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3 h-3 text-cyan-500" />
                      <span>{tx('Summarize This Page', 'এই পেজ সামারাইজ করুন')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isAiRunning}
                      onClick={() => {
                        const q =
                          currentLang === 'bn'
                            ? 'ইন্টারনেটে নিরাপদে ও বিজ্ঞাপন ছাড়া ব্রাউজ করার ৫টি কার্যকর উপায় সহজ বাংলায় বলো।'
                            : 'List 5 practical ways to browse the web safely and ad-free.';
                        setAiPrompt(q);
                        handleRunAiPrompt(q);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      {tx('Privacy Tips', 'প্রাইভেসি টিপস')}
                    </button>
                    <button
                      type="button"
                      disabled={isAiRunning}
                      onClick={() => {
                        const q =
                          currentLang === 'bn'
                            ? 'আজকের গুরুত্বপূর্ণ টেকনোলজি ট্রেন্ড সংক্ষেপে বুঝিয়ে দাও।'
                            : 'Briefly explain the top technology trends today.';
                        setAiPrompt(q);
                        handleRunAiPrompt(q);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      {tx('Tech Trends', 'টেক ট্রেন্ড')}
                    </button>
                  </div>

                  {/* Prompt Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleRunAiPrompt();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder={
                        isAiListening
                          ? tx('Speak now (Listening...)', 'কথা বলুন (শুনছি...)')
                          : tx('Type any question or speak...', 'যেকোনো প্রশ্ন লিখুন বা মুখে বলুন...')
                      }
                      className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-cyan-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleToggleAiVoice}
                      title={tx('Voice input', 'ভয়েস ইনপুট')}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                        isAiListening
                          ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-cyan-600 dark:text-cyan-400'
                      }`}
                    >
                      {isAiListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="submit"
                      disabled={isAiRunning || !aiPrompt.trim()}
                      className="px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0 transition-all"
                    >
                      {isAiRunning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{tx('Ask', 'জিজ্ঞাসা')}</span>
                    </button>
                  </form>

                  {isAiRunning && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-cyan-700 dark:text-cyan-300">
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>{tx('Direct AI engine is analyzing...', 'Direct AI ইঞ্জিন বিশ্লেষণ করছে...')}</span>
                    </div>
                  )}

                  {!isAiRunning && aiError && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{aiError}</span>
                    </div>
                  )}

                  {!isAiRunning && !aiError && aiResponse && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-cyan-500/30 space-y-2">
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                        <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400">
                          {aiResponseModel || selectedAIModel}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isAiSpeaking) {
                                stopSpeakingOutLoud();
                                setIsAiSpeaking(false);
                              } else {
                                const ok = speakTextOutLoud(aiResponse, () => setIsAiSpeaking(false));
                                if (ok) setIsAiSpeaking(true);
                                else onToast(tx('Voice output is unavailable', 'ভয়েস আউটপুট পাওয়া যায়নি'));
                              }
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                              isAiSpeaking
                                ? 'bg-rose-600 text-white'
                                : 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-300 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {isAiSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                            <span>{isAiSpeaking ? tx('Stop', 'থামান') : tx('Listen', 'শুনুন')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(aiResponse);
                              onToast(tx('AI response copied', 'AI উত্তর কপি করা হয়েছে'));
                            }}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                            title={tx('Copy response', 'উত্তর কপি করুন')}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              stopSpeakingOutLoud();
                              setIsAiSpeaking(false);
                              setAiResponse('');
                              setAiError(null);
                            }}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                            title={tx('Clear', 'পরিষ্কার করুন')}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap select-text max-h-60 overflow-y-auto">
                        {aiResponse}
                      </div>
                    </div>
                  )}

                  {/* 12 Global AI Web Launchers */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
                      {tx('Open leading global AI platforms directly (12 engines):', 'বিশ্বসেরা AI মডেল সরাসরি ওপেন করুন (১২টি প্ল্যাটফর্ম):')}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {DIRECT_AI_WEB_ENGINES.map((eng) => {
                        const targetUrl = eng.buildUrl(aiPrompt.trim());
                        const useNative = isAndroidNativeShell() || isDesktopNativeShell();
                        const tip = currentLang === 'bn' ? eng.descriptionBn : eng.descriptionEn;
                        if (useNative && onNavigate) {
                          return (
                            <button
                              key={eng.id}
                              type="button"
                              onClick={() => {
                                onClose();
                                onNavigate(targetUrl);
                              }}
                              title={tip}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-cyan-700 dark:text-cyan-200 flex items-center gap-1 cursor-pointer"
                            >
                              <span>{eng.name}</span>
                              <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                            </button>
                          );
                        }
                        return (
                          <a
                            key={eng.id}
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={tip}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-cyan-700 dark:text-cyan-200 flex items-center gap-1 cursor-pointer no-underline"
                          >
                            <span>{eng.name}</span>
                            <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Models List Table */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Available AI Models (Select Active Model)', 'উপলব্ধ AI মডেলসমূহ')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {AI_MODELS.map((model) => {
                    const isSelected = selectedAIModel === model.id;
                    return (
                      <div
                        key={model.id}
                        onClick={() => handleSelectAIModel(model.id)}
                        className={`p-3.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-cyan-50/90 dark:bg-blue-950/60 [.omarvio-oled_&]:bg-neutral-900'
                            : ROW_HOVER_CLASS
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {tx(model.name, model.nameBn || model.name)}
                            </span>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${model.badgeColor}`}>
                              {tx(model.badge, model.badgeBn || model.badge)}
                            </span>
                          </div>
                          {isSelected ? (
                            <CheckCircle2 className="w-4.5 h-4.5 text-cyan-500 shrink-0" />
                          ) : (
                            <div className="w-4.5 h-4.5 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-cyan-700 dark:text-cyan-300/80 font-mono mb-1">
                          {tx('Developer:', 'ডেভেলপার:')} {tx(model.developer, model.developerBn || model.developer)}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {tx(model.desc, model.tagBn)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* AI Privacy & Behavioral Controls Table */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('AI Intelligence & Privacy Controls', 'AI বুদ্ধিমত্তা ও গোপনীয়তা সেটিংস')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-200">
                        {tx('Smart Search Summary (AI Summary)', 'স্মার্ট সার্চ সারসংক্ষেপ (AI Summary)')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tx('Show instant key insights at the top of search queries.', 'সার্চ কোয়েরির শীর্ষে তাৎক্ষণিক মূল তথ্য প্রদর্শন।')}
                      </p>
                    </div>
                    {renderToggleSwitch(
                      aiSearchSummary,
                      () => {
                        const val = !aiSearchSummary;
                        setAiSearchSummary(val);
                        try {
                          localStorage.setItem('omarvio_ai_search_summary', String(val));
                        } catch {}
                        onToast(val ? tx('AI search summary enabled', 'AI সার্চ সারাংশ সক্রিয়') : tx('AI search summary disabled', 'AI সার্চ সারাংশ বন্ধ'));
                      },
                      'Smart Search Summary'
                    )}
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-200">
                        {tx('Prompt Privacy Shield (Zero IP Leak)', 'প্রম্পট প্রাইভেসি শিল্ড (Zero IP Leak)')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tx('Filters personal details before AI processing.', 'AI প্রসেসিংয়ের পূর্বে ব্যক্তিগত তথ্য ফিল্টার করা হয়।')}
                      </p>
                    </div>
                    {renderToggleSwitch(
                      aiPromptSanitizer,
                      () => {
                        const val = !aiPromptSanitizer;
                        setAiPromptSanitizer(val);
                        try {
                          localStorage.setItem('omarvio_ai_prompt_sanitizer', String(val));
                        } catch {}
                        onToast(val ? tx('Prompt Privacy Shield enabled', 'প্রম্পট প্রাইভেসি শিল্ড সক্রিয়') : tx('Prompt Privacy Shield disabled', 'প্রাইভেসি শিল্ড নিষ্ক্রিয়'));
                      },
                      'Prompt Privacy Shield'
                    )}
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-200">
                        {tx('Instant Smart Translation', 'তাৎক্ষণিক বাংলা ভাবানুবাদ')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tx('Translates foreign articles into natural, readable text.', 'বিদেশি ভাষার তথ্য সহজ ও সাবলীল বাংলায় রূপান্তর।')}
                      </p>
                    </div>
                    {renderToggleSwitch(
                      aiAutoTranslateBn,
                      () => {
                        const val = !aiAutoTranslateBn;
                        setAiAutoTranslateBn(val);
                        try {
                          localStorage.setItem('omarvio_ai_auto_translate_bn', String(val));
                        } catch {}
                        onToast(val ? tx('Auto-translation enabled', 'স্বয়ংক্রিয় ভাবানুবাদ সক্রিয়') : tx('Auto-translation disabled', 'ভাবানুবাদ বন্ধ'));
                      },
                      'Instant Smart Translation'
                    )}
                  </div>

                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-200">
                        {tx('AI Reasoning Depth:', 'AI রিজনিং গভীরতা:')}
                      </span>
                      <span className="text-cyan-600 dark:text-cyan-400 font-mono font-bold">{aiReasoningLevel}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'LOW', labelEn: 'Fast (LOW)', labelBn: 'দ্রুত (LOW)' },
                          { id: 'MEDIUM', labelEn: 'Balanced (MED)', labelBn: 'ভারসাম্য (MED)' },
                          { id: 'HIGH', labelEn: 'Deep (HIGH)', labelBn: 'গভীর (HIGH)' },
                        ] as const
                      ).map((lvl) => {
                        const lbl = tx(lvl.labelEn, lvl.labelBn);
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => {
                              setAiReasoningLevel(lvl.id);
                              try {
                                localStorage.setItem('omarvio_ai_reasoning_level', lvl.id);
                              } catch {}
                              onToast(tx(`AI Thinking Level: ${lbl}`, `AI থিংকিং লেভেল: ${lbl}`));
                            }}
                            className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                              aiReasoningLevel === lvl.id
                                ? 'bg-cyan-500/15 border-cyan-500 text-cyan-700 dark:text-cyan-200'
                                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: PRIVACY SHIELDS & BLOCKLISTS                   */}
          {/* ======================================================= */}
          {activeTab === 'privacy' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Company Banner & Promises */}
              <div className={CARD_CLASS}>
                <img
                  src={OMARVIO_COMPANY.images.companyBanner}
                  alt={OMARVIO_COMPANY.companyName}
                  className="w-full h-28 object-cover"
                />
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-cyan-700 dark:text-cyan-300 uppercase tracking-wide">
                      {t('whyOmarvioTitle')}
                    </h3>
                    <span className="text-[9px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      ZERO TRACKING
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white italic">
                    {OMARVIO_COMPANY.slogan}
                  </p>
                  <div className="space-y-1.5">
                    {STRONG_PRIVACY_PROMISES.map((item, idx) => (
                      <div key={idx} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                        <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span>{currentLang === 'bn' ? item.titleBn : item.titleEn}</span>
                        </p>
                        <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                          {currentLang === 'bn' ? item.bodyBn : item.bodyEn}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {!isNativeShieldRuntime && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-left space-y-1.5">
                  <p className="text-[11.5px] font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {tx(
                        'Web/PWA Sandbox Limitation Notice',
                        'Web/PWA ব্রাউজার স্যান্ডবক্স সীমাবদ্ধতা'
                      )}
                    </span>
                  </p>
                  <p className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    {tx(
                      'Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, redirect/bounce tracking blocking, script-level blocking, third-party storage isolation, mixed-content blocking, or live tracking detection. These shields are fully functional only on Android, Windows, and Linux versions.',
                      'ব্রাউজার স্যান্ডবক্স সীমাবদ্ধতার কারণে Web/PWA ভার্সনে নেটওয়ার্ক অ্যাড/ট্র্যাকার ব্লকিং, ফিঙ্গারপ্রিন্টিং সুরক্ষা, রিডাইরেক্ট/বাউন্স ট্র্যাকিং ব্লকিং, স্ক্রিপ্ট ব্লকিং, থার্ড-পার্টি স্টোরেজ আইসোলেশন, মিক্সড-কনটেন্ট ব্লকিং এবং লাইভ ট্র্যাকিং ডিটেকশন কাজ করে না। এই শিল্ডগুলো কেবল Android, Windows এবং Linux ভার্সনেই সম্পূর্ণ কার্যকর।'
                    )}
                  </p>
                </div>
              )}

              {/* Live Stats Summary */}
              <div className={CARD_CLASS}>
                <div className="px-3.5 pt-3 pb-1 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{tx('Live Privacy Telemetry (Zero-Residue)', 'লাইভ প্রাইভেসি কাউন্টার (জিরো-রেসিডিউ)')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearAllTabTrackerRecords();
                      resetAdblockStats();
                      OmarvioPlatformBridge.resetTrackerStats();
                      onToast(tx('Tracker counters & logs reset to 0.', 'সব ট্র্যাকার কাউন্টার ও লগ ০-এ রিসেট হয়েছে।'));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-[10.5px] font-bold text-rose-600 dark:text-rose-300 flex items-center gap-1 active:scale-95 transition-all cursor-pointer touch-manipulation"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{tx('Reset Stats', 'রিসেট')}</span>
                  </button>
                </div>
                <div className="p-3.5 pt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-extrabold text-cyan-600 dark:text-cyan-300 font-mono tabular-nums">
                      {adblockStats.trackersBlocked}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{t('trackersBlocked')}</p>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-300 font-mono tabular-nums">
                      {adblockStats.adsDestroyed}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{t('adsFiltered')}</p>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-extrabold text-blue-600 dark:text-blue-300 font-mono tabular-nums">
                      {adblockStats.dataSavedMB} MB
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{t('dataSaved')}</p>
                  </div>
                </div>
                {publicStats && (
                  <div className="px-3.5 pb-2 grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                      <p className="text-xs font-extrabold text-cyan-600 dark:text-cyan-300 font-mono tabular-nums">
                        {publicStats.homeOpens}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {tx('Local Opens', 'লোকাল ওপেন')}
                      </p>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                      <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-300 font-mono tabular-nums">
                        {publicStats.apkDownloads}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {tx('Installer Taps', 'ডাউনলোড ট্যাপ')}
                      </p>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                      <p className="text-xs font-extrabold text-blue-600 dark:text-blue-300 font-mono tabular-nums">
                        {isNativeShieldRuntime ? '38 / 38' : 'Native Only'}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {isNativeShieldRuntime ? tx('Shield Layers', 'সক্রিয় শিল্ড') : tx('Web Sandbox', 'ওয়েব স্যান্ডবক্স')}
                      </p>
                    </div>
                  </div>
                )}
                <p className="px-3.5 pb-3 text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                  {tx(
                    '100% Zero-Server counts stay strictly on your device and wipe cleanly to 0 on tab close, Home navigation, Clear Browsing Data, or Panic Wipe.',
                    '১০০% জিরো-সার্ভার পরিসংখ্যান কেবল আপনার ডিভাইসে থাকে এবং ট্যাব বন্ধ, হোমে ফেরা, Clear Data বা Panic Wipe করলে ০ হয়।'
                  )}
                </p>
              </div>

              {/* Live 1-Click 38-Layer Shield Self-Test Card */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center justify-between gap-2.5 border-b border-slate-200/80 dark:border-slate-800/80">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{tx('Live 38-Layer Engine Self-Test (13 Probes)', 'লাইভ ৩৮-লেয়ার ইঞ্জিন সেল্ফ-টেস্ট (১৩টি প্রোব)')}</span>
                    </p>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {tx(
                        'Executes genuine binary EXIF, uBO $third-party, LAN block, AST & live DoH probes on-device.',
                        'ডিভাইসের ভেতর আসল EXIF বাইনারি, uBO $third-party, LAN ব্লক, স্ক্রিপ্ট ও DoH টেস্ট চালায়।'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isRunningSelfTest}
                    onClick={async () => {
                      setIsRunningSelfTest(true);
                      try {
                        const report = await runPrivacySelfTest();
                        setSelfTestReport(report);
                        onToast(
                          tx(
                            `Self-Test finished: ${report.passed}/${report.totalChecks} verified (${report.activeRuleCount.toLocaleString()} rules)`,
                            `সেল্ফ-টেস্ট সম্পন্ন: ${report.passed}/${report.totalChecks} পাস (${report.activeRuleCount.toLocaleString()} রুল সক্রিয়)`
                          )
                        );
                      } finally {
                        setIsRunningSelfTest(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-[11px] shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isRunningSelfTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    <span>{isRunningSelfTest ? tx('Running...', 'চলছে...') : tx('Run Self-Test', 'টেস্ট চালান')}</span>
                  </button>
                </div>

                {selfTestReport && (
                  <div className="p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] bg-slate-50 dark:bg-slate-950/70 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {selfTestReport.passed}/{selfTestReport.totalChecks} {tx('Passed', 'পাস')}
                        {selfTestReport.warned > 0 ? ` · ${selfTestReport.warned} ${tx('Warn', 'সতর্কতা')}` : ''}
                        {selfTestReport.failed > 0 ? ` · ${selfTestReport.failed} ${tx('Fail', 'ব্যর্থ')}` : ''}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {selfTestReport.activeRuleCount.toLocaleString()} {tx('active rules', 'সক্রিয় রুল')}
                      </span>
                    </div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                      {selfTestReport.checks.map((chk) => (
                        <div
                          key={chk.id}
                          className="p-2 rounded-xl bg-slate-50/80 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100 leading-tight">
                              {currentLang === 'bn' ? chk.titleBn : chk.title}
                            </p>
                            <p className="text-[9.5px] font-mono text-cyan-700 dark:text-cyan-300 mt-0.5">
                              {chk.shieldLayer}
                            </p>
                            <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5 break-words">
                              {chk.detail}
                            </p>
                          </div>
                          <div className="flex flex-col items-end shrink-0 gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                                chk.status === 'pass'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                  : chk.status === 'warn'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                              }`}
                            >
                              {chk.status}
                            </span>
                            <span className="text-[9px] font-mono text-slate-400">
                              {chk.durationMs}ms
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Open-Source Code Audit Table & In-Browser Button */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Open-Source Code Audit & Transparency', 'ওপেন-সোর্স কোড অডিট ও স্বচ্ছতা')}
                </span>
                <div className={CARD_CLASS}>
                  <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0">
                        <Code2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                          {tx('Public Open-Source Audit Mirror', 'পাবলিক ওপেন-সোর্স অডিট রিপোজিটরি')}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {tx('Zero-stub client, search core, 38-Layer shields, NOTICE & unblocked builds', 'স্টাব-মুক্ত ক্লায়েন্ট, সার্চ কোর, ৩৮-লেয়ার শিল্ড ও NOTICE কোড অডিট করুন')}
                        </p>
                      </div>
                    </div>
                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                      Apache-2.0
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-100/80 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <th scope="col" className="px-3.5 py-2 font-bold">
                            {tx('Audited Module', 'অডিটযোগ্য অংশ')}
                          </th>
                          <th scope="col" className="px-3.5 py-2 font-bold">
                            {tx('Source / Scope', 'ফাইল ও বিবরণ')}
                          </th>
                          <th scope="col" className="px-3.5 py-2 font-bold text-right">
                            {tx('Direct Link', 'সরাসরি লিংক')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className={DIVIDER_CLASS}>
                        <tr className="bg-slate-50/60 dark:bg-slate-950/40">
                          <th scope="row" className="px-3.5 py-2 font-bold text-slate-500 dark:text-slate-400 align-top">
                            {tx('Main Repository', 'মূল রিপোজিটরি')}
                          </th>
                          <td className="px-3.5 py-2 font-mono font-semibold text-cyan-700 dark:text-cyan-300 break-all">
                            {OMARVIO_OPENSOURCE_REPO} · v{liveVersion} ({OMARVIO_VERSION_CODE})
                          </td>
                          <td className="px-3.5 py-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                const repoUrl = `https://github.com/${OMARVIO_OPENSOURCE_REPO}`;
                                if (onNavigate) {
                                  onNavigate(repoUrl);
                                  onClose();
                                } else {
                                  window.location.href = repoUrl;
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[10.5px] font-bold text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
                            >
                              <span>{tx('Open Repo', 'রিপো খুলুন')}</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                        {OPEN_SOURCE_AUDIT_MODULES.map((mod, idx) => {
                          const targetUrl = `https://github.com/${OMARVIO_OPENSOURCE_REPO}/${mod.kind}/main/${mod.repoPath}`;
                          return (
                            <tr
                              key={mod.id}
                              className={idx % 2 === 1 ? 'bg-slate-50/60 dark:bg-slate-950/40' : ''}
                            >
                              <th scope="row" className="px-3.5 py-2 font-bold text-slate-800 dark:text-slate-200 align-top">
                                {currentLang === 'bn' ? mod.labelBn : mod.labelEn}
                              </th>
                              <td className="px-3.5 py-2 text-slate-600 dark:text-slate-300 align-top">
                                <span className="block font-mono text-[10px] text-cyan-700 dark:text-cyan-300 break-all">
                                  {mod.repoPath}
                                </span>
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {currentLang === 'bn' ? mod.scopeBn : mod.scopeEn}
                                </span>
                              </td>
                              <td className="px-3.5 py-2 text-right whitespace-nowrap align-top">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onNavigate) {
                                      onNavigate(targetUrl);
                                      onClose();
                                      onToast(
                                        tx(
                                          `Auditing ${mod.repoPath} inside browser...`,
                                          `ব্রাউজারেই ${mod.repoPath} অডিট করা হচ্ছে...`
                                        )
                                      );
                                    } else {
                                      window.location.href = targetUrl;
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-[10px] font-bold text-cyan-700 dark:text-cyan-300 cursor-pointer"
                                >
                                  <span>{tx('Inspect', 'দেখুন')}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="p-3 bg-slate-50/80 dark:bg-slate-950/70 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const auditUrl = `https://github.com/${OMARVIO_OPENSOURCE_REPO}`;
                        if (onNavigate) {
                          onNavigate(auditUrl);
                          onClose();
                          onToast(tx('Opening Open-Source Code Repository in browser...', 'ব্রাউজারেই ওপেন-সোর্স কোড রিপোজিটরি খোলা হচ্ছে...'));
                        } else {
                          window.location.href = auditUrl;
                        }
                      }}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer shadow-xs"
                    >
                      <Code2 className="w-4 h-4 shrink-0" />
                      <span>{tx('Audit Open-Source Code Inside Browser', 'ব্রাউজারেই ওপেন-সোর্স কোড অডিট করুন')}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const auditUrl = `https://github.com/${OMARVIO_OPENSOURCE_REPO}`;
                        try {
                          navigator.clipboard?.writeText(auditUrl);
                        } catch {}
                        onToast(tx(`Copied repo URL: ${auditUrl}`, `রিপো লিংক কপি হয়েছে: ${auditUrl}`));
                      }}
                      className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{tx('Copy Link', 'কপি')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick 1-Tap Privacy Presets & Simple/Advanced Switch */}
              <div className={CARD_CLASS}>
                <div className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {tx('Quick Privacy Profiles', 'এক-ট্যাপ প্রাইভেসি প্রোফাইল')}
                    </span>
                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setShieldViewMode('simple')}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                          shieldViewMode === 'simple'
                            ? 'bg-cyan-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {tx('Simple', 'সহজ')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShieldViewMode('advanced')}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                          shieldViewMode === 'advanced'
                            ? 'bg-cyan-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {tx('Advanced (All)', 'অ্যাডভান্সড (সব)')}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => applyPrivacyPreset('balanced')}
                      className="p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-left transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        {tx('Balanced (Default)', 'ব্যালেন্সড (ডিফল্ট)')}
                      </p>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                        {tx('Strong privacy · all websites open smoothly', 'শক্তিশালী সুরক্ষা · সব সাইট সহজে খোলে')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPrivacyPreset('strict')}
                      className="p-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-left transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                        {tx('Strict Privacy', 'কঠোর প্রাইভেসি')}
                      </p>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                        {tx('All shields ON · max tracker blocking', 'সব শিল্ড চালু · সর্বোচ্চ ট্র্যাকার ব্লক')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPrivacyPreset('battery')}
                      className="p-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-left transition-colors cursor-pointer"
                    >
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        {tx('Battery Saver', 'ব্যাটারি সেভার')}
                      </p>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                        {tx('Core shields ON · cooler & lower power', 'মূল শিল্ড চালু · ফোন কম গরম হবে')}
                      </p>
                    </button>
                  </div>
                </div>
              </div>

              {/* Network Middleware Table */}
              <div>
                <span className={GROUP_LABEL_CLASS}>
                  {tx('Network Adblocker & DNS', 'নেটওয়ার্ক অ্যাডব্লকার ও DNS')}
                </span>
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {(() => {
                    const shieldLbl = getV247LocaleLabels(currentLang);
                    return (
                      <>
                        <div className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                              <Shield className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                              <span>{tx('Aggressive Tracker Blocking', 'আক্রমণাত্মক ট্র্যাকার ব্লকিং')}</span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                {shieldLbl.recommendedOn}
                              </span>
                            </p>
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-400/90 leading-snug">
                              {shieldLbl.protects}: {tx('Strips utm_*, fbclid, gclid, and telemetry scripts before loading.', 'লোডের আগেই utm_*, fbclid, gclid ও টেলিমেট্রি স্ক্রিপ্ট মুছে ফেলে।')}
                            </p>
                            <p className="text-[10.5px] text-amber-700 dark:text-amber-400/90 leading-snug">
                              {shieldLbl.whenOff}: {tx('Only if a specific checkout, redirect, or login link breaks.', 'শুধুমাত্র কোনো চেকআউট, রিডাইরেক্ট বা লগইন লিংক কাজ না করলে বন্ধ করুন।')}
                            </p>
                          </div>
                          {renderToggleSwitch(
                            privacyFilters.aggressiveTrackerBlocking,
                            () => handleTogglePrivacyFilter('aggressiveTrackerBlocking'),
                            'Aggressive Tracker Blocking',
                            'bg-cyan-500'
                          )}
                        </div>

                        <div className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                              <Zap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>{tx('Ads Filtering', 'বিজ্ঞাপন ফিল্টারিং')}</span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                {shieldLbl.recommendedOn}
                              </span>
                            </p>
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-400/90 leading-snug">
                              {shieldLbl.protects}: {tx('Blocks ad-network requests, pop-ups, and video ads.', 'অ্যাড-নেটওয়ার্ক, পপ-আপ ও ভিডিও বিজ্ঞাপন ব্লক করে।')}
                            </p>
                            <p className="text-[10.5px] text-amber-700 dark:text-amber-400/90 leading-snug">
                              {shieldLbl.whenOff}: {tx('Only if a site refuses to play content or requires adblock off.', 'কোনো সাইট বিজ্ঞাপন ব্লকার বন্ধ না করে কন্টেন্ট না দেখালে সাময়িক বন্ধ করুন।')}
                            </p>
                          </div>
                          {renderToggleSwitch(
                            privacyFilters.adsFiltering,
                            () => handleTogglePrivacyFilter('adsFiltering'),
                            'Ads Filtering',
                            'bg-emerald-500'
                          )}
                        </div>

                        <div className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                              <span>{tx('HTTPS-Only Mode', 'HTTPS-অনলি মোড')}</span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                {shieldLbl.recommendedOn}
                              </span>
                            </p>
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-400/90 leading-snug">
                              {shieldLbl.protects}: {tx('Upgrades insecure HTTP sites to encrypted HTTPS automatically.', 'অনিরাপদ HTTP সাইট স্বয়ংক্রিয়ভাবে এনক্রিপ্টেড HTTPS-এ আপগ্রেড করে।')}
                            </p>
                            <p className="text-[10.5px] text-amber-700 dark:text-amber-400/90 leading-snug">
                              {shieldLbl.whenOff}: {tx('Only when opening legacy HTTP-only local routers, intranet, or older portals.', 'পুরোনো HTTP-only লোকাল রাউটার, ইন্ট্রানেট বা পুরোনো ওয়েবসাইট খোলার সময় বন্ধ করুন।')}
                            </p>
                          </div>
                          {renderToggleSwitch(
                            privacyFilters.httpsOnlyMode,
                            () => handleTogglePrivacyFilter('httpsOnlyMode'),
                            'HTTPS-Only Mode',
                            'bg-blue-500'
                          )}
                        </div>
                      </>
                    );
                  })()}

                  <div className="p-3.5 space-y-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                      <span>{tx('Encrypted Private DNS (DoH / Custom Hostname)', 'এনক্রিপ্টেড Private DNS (DoH ও কাস্টম হোস্টনাম)')}</span>
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {(
                        [
                          { id: 'system', label: tx('System', 'সিস্টেম') },
                          { id: 'cloudflare', label: 'Cloudflare' },
                          { id: 'quad9', label: 'Quad9 Sec' },
                          { id: 'adguard', label: 'AdGuard' },
                          { id: 'custom', label: tx('Custom', 'কাস্টম') },
                        ] as { id: DoHProviderId; label: string }[]
                      ).map((doh) => {
                        const active = dohProviderState === doh.id;
                        return (
                          <button
                            key={doh.id}
                            type="button"
                            onClick={() => {
                              setDoHProvider(doh.id);
                              setDohProviderState(doh.id);
                              setDnsProbeStatus('');
                              OmarvioPlatformBridge.setDoHProvider(doh.id, customDoHInput);
                              window.dispatchEvent(new CustomEvent('omarvio-doh-updated'));
                              window.dispatchEvent(new CustomEvent('omarvio-powertools-updated'));
                              onToast(tx(`DoH DNS set to ${doh.label}`, `DoH DNS সেট হয়েছে: ${doh.label}`));
                            }}
                            className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-cyan-500/15 border-cyan-500 text-cyan-700 dark:text-cyan-200'
                                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {doh.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-1 space-y-1.5">
                      <div className="flex flex-col sm:flex-row gap-1.5">
                        <input
                          type="text"
                          value={customDoHInput}
                          onChange={(e) => setCustomDoHInput(e.target.value)}
                          placeholder={tx(
                            'Custom Private DNS host or DoH URL (e.g. dns.adguard-dns.com or https://...)',
                            'কাস্টম Private DNS হোস্টনাম বা DoH URL (যেমন: dns.adguard-dns.com)'
                          )}
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="button"
                          disabled={isProbingDns}
                          onClick={async () => {
                            const trimmed = customDoHInput.trim();
                            const nextMode: DoHProviderId = trimmed ? 'custom' : dohProviderState;
                            if (trimmed) {
                              setCustomDoHUrl(trimmed);
                              setDoHProvider('custom');
                              setDohProviderState('custom');
                            }
                            OmarvioPlatformBridge.setDoHProvider(nextMode, trimmed);
                            window.dispatchEvent(new CustomEvent('omarvio-doh-updated'));
                            window.dispatchEvent(new CustomEvent('omarvio-powertools-updated'));
                            setIsProbingDns(true);
                            setDnsProbeStatus(tx('Testing DNS latency...', 'DNS স্পিড যাচাই হচ্ছে...'));
                            const res = await probeDoHEndpoint(nextMode, trimmed);
                            setIsProbingDns(false);
                            if (res.ok) {
                              const msg = tx(
                                `Active: ${res.message}`,
                                `সক্রিয়: ${res.message}`
                              );
                              setDnsProbeStatus(msg);
                              onToast(msg);
                            } else {
                              const msg = tx(
                                `Saved locally (probe error: ${res.message || 'offline'})`,
                                `লোকালি সেভ হয়েছে (যাচাই ত্রুটি: ${res.message || 'অফলাইন'})`
                              );
                              setDnsProbeStatus(msg);
                              onToast(msg);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          {isProbingDns
                            ? tx('Testing...', 'যাচাই চলছে...')
                            : tx('Save & Test DNS', 'সেভ ও টেস্ট')}
                        </button>
                      </div>
                      {dnsProbeStatus && (
                        <p className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-300 px-0.5">
                          {dnsProbeStatus}
                        </p>
                      )}
                    </div>

                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPrivateDnsGuide((v) => !v)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{tx('Verified Free Private DNS (DoT/DoH) Presets & Setup Guide', 'ভেরিফায়েড ফ্রি Private DNS (DoT/DoH) তালিকা ও গাইড')}</span>
                        </span>
                        {showPrivateDnsGuide ? (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 rotate-180 transition-transform" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 transition-transform" />
                        )}
                      </button>

                      {showPrivateDnsGuide && (
                        <div className="mt-2 p-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 space-y-2">
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                            {tx(
                              'Copy any verified hostname below and paste it into Android Settings -> Network & Internet -> Private DNS (or Windows/Linux DNS settings) for ad-free, fast, block-bypassing resolution even on slow mobile networks.',
                              'স্লো ইন্টারনেটেও দ্রুত, অ্যাড-ফ্রি ও সিকিউর ব্রাউজিংয়ের জন্য নিচের যে কোনো হোস্টনাম কপি করে ফোনের Settings -> Network & Internet -> Private DNS অথবা PC-র DNS সেটিংসে বসান।'
                            )}
                          </p>
                          <div className="space-y-1.5">
                            {[
                              {
                                host: 'one.one.one.one',
                                title: tx('Cloudflare Fast (Zero Log · Ultra Fast)', 'Cloudflare Fast (শূন্য লগ · সুপার স্পিড)'),
                                tag: tx('Fast', 'ফাস্ট'),
                              },
                              {
                                host: 'security.cloudflare-dns.com',
                                title: tx('Cloudflare Malware & Phishing Block', 'Cloudflare Malware ব্লকার'),
                                tag: tx('Malware', 'সুরক্ষা'),
                              },
                              {
                                host: 'family.cloudflare-dns.com',
                                title: tx('Cloudflare Family Safe Shield', 'Cloudflare Family Safe'),
                                tag: tx('Family', 'ফ্যামিলি'),
                              },
                              {
                                host: 'dns.adguard-dns.com',
                                title: tx('AdGuard Ad-Block & Tracker DNS', 'AdGuard Ad-Block DNS (বিজ্ঞাপন ব্লক)'),
                                tag: tx('AdBlock', 'অ্যাডব্লক'),
                              },
                              {
                                host: 'family.adguard-dns.com',
                                title: tx('AdGuard Family Protection DNS', 'AdGuard Family Shield'),
                                tag: tx('Family', 'ফ্যামিলি'),
                              },
                              {
                                host: 'dns.quad9.net',
                                title: tx('Quad9 Threat Intelligence DNS', 'Quad9 Threat Block (নিরাপত্তা-ফার্স্ট)'),
                                tag: tx('Security', 'সিকিউর'),
                              },
                            ].map((preset) => {
                              const isCopied = copiedDnsHost === preset.host;
                              return (
                                <div
                                  key={preset.host}
                                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <code className="text-[11px] font-bold text-cyan-600 dark:text-cyan-300 truncate">
                                        {preset.host}
                                      </code>
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                                        {preset.tag}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                      {preset.title}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      try {
                                        navigator.clipboard?.writeText(preset.host);
                                      } catch {}
                                      setCopiedDnsHost(preset.host);
                                      onToast(tx(`Copied DNS host: ${preset.host}`, `DNS হোস্ট কপি হয়েছে: ${preset.host}`));
                                      window.setTimeout(() => {
                                        setCopiedDnsHost((cur) => (cur === preset.host ? null : cur));
                                      }, 2200);
                                    }}
                                    className="px-2 py-1 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-[10px] font-bold text-cyan-700 dark:text-cyan-300 flex items-center gap-1 shrink-0 cursor-pointer"
                                  >
                                    {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                    <span>{isCopied ? tx('Copied', 'কপিড') : tx('Copy', 'কপি')}</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Copy className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{tx('Clipboard Auto-Wipe Guard (45s)', 'ক্লিপবোর্ড অটো-ওয়াইপ গার্ড (৪৫ সে.)')}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                        {tx('Clears copied links from clipboard after 45 seconds.', 'কপি করা লিংক ৪৫ সেকেন্ড পর স্বয়ংক্রিয়ভাবে ক্লিপবোর্ড থেকে মুছে দেয়।')}
                      </p>
                    </div>
                    {renderToggleSwitch(
                      clipboardGuardState,
                      () => {
                        const next = !clipboardGuardState;
                        setClipboardGuardEnabled(next);
                        setClipboardGuardState(next);
                        OmarvioPlatformBridge.setClipboardGuard(next);
                        onToast(next ? tx('Clipboard Auto-Wipe enabled', 'ক্লিপবোর্ড অটো-ওয়াইপ চালু') : tx('Clipboard Auto-Wipe disabled', 'ক্লিপবোর্ড অটো-ওয়াইপ বন্ধ'));
                      },
                      'Clipboard Auto-Wipe Guard',
                      'bg-emerald-500'
                    )}
                  </div>
                </div>
              </div>

              {/* Granular Adblock Lists */}
              <div>
                <div className="flex items-center justify-between px-1 mb-1.5 gap-2">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {tx('Granular Adblock Lists', 'গ্রানুলার অ্যাডব্লক লিস্ট')} ({Object.values(privacyFilters.enabledLists).filter(Boolean).length}/{ADBLOCK_FILTER_LISTS.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyBlocklistPreset('strict')}
                      className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-bold text-cyan-700 dark:text-cyan-300 cursor-pointer"
                    >
                      {tx('All Strict', 'সব স্ট্রিক্ট')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyBlocklistPreset('balanced')}
                      className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      {tx('Balanced', 'ব্যালেন্সড')}
                    </button>
                  </div>
                </div>

                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {ADBLOCK_FILTER_LISTS.map((list) => {
                    const isChecked = privacyFilters.enabledLists[list.id] !== false;
                    return (
                      <div key={list.id} className="p-3.5 flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{list.name}</p>
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-slate-200 dark:border-slate-700">
                              {list.badge} · {(adblockRuleCounts.byList[list.id] ?? 0).toLocaleString()} {tx('active rules', 'সক্রিয় নিয়ম')}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {currentLang === 'bn' ? list.descriptionBn : list.description}
                          </p>
                        </div>
                        {renderToggleSwitch(isChecked, () => handleToggleBlockList(list.id), list.name, 'bg-cyan-500')}
                      </div>
                    );
                  })}

                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {tx('Dynamic Filter List Sync', 'ডাইনামিক ফিল্টার লিস্ট সিঙ্ক')} ({filterSyncMeta.version})
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx('Last updated:', 'সর্বশেষ আপডেট:')} {filterSyncMeta.syncedAt} · {adblockRuleCounts.communityCount.toLocaleString()} {tx('community rules', 'কমিউনিটি রুল')} · {adblockRuleCounts.builtInCount} {tx('built-in', 'বিল্ট-ইন')}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSyncingLists}
                      onClick={async () => {
                        setIsSyncingLists(true);
                        const res = await refreshDynamicFilterLists(true);
                        setFilterSyncMeta(res.meta);
                        setIsSyncingLists(false);
                        onToast(
                          res.success
                            ? tx(`Filter lists updated (${res.meta.version})`, `ফিল্টার লিস্ট আপডেট হয়েছে (${res.meta.version})`)
                            : tx('Could not update filter lists', 'ফিল্টার লিস্ট আপডেট করা যায়নি')
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] shrink-0 cursor-pointer transition-colors"
                    >
                      {isSyncingLists ? tx('Syncing...', 'সিঙ্ক হচ্ছে...') : tx('Update Lists', 'লিস্ট আপডেট')}
                    </button>
                  </div>
                </div>
              </div>

              {/* HTTP Exceptions */}
              <div>
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {tx('HTTPS-Only Host Exceptions', 'HTTPS-অনলি হোস্ট এক্সসেপশন')} ({httpExceptions.length})
                  </span>
                  {httpExceptions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearAllAllowedHttpHosts();
                        onToast(tx('All HTTP exceptions cleared', 'সকল HTTP অনুমোদন বাতিল করা হয়েছে'));
                      }}
                      className="text-[10px] font-bold text-rose-500 hover:text-rose-400 cursor-pointer"
                    >
                      {tx('Clear All', 'সব মুছুন')}
                    </button>
                  )}
                </div>
                <div className={CARD_CLASS}>
                  {httpExceptions.length === 0 ? (
                    <p className="text-[11px] text-slate-500 px-3.5 py-3">
                      {tx('No insecure HTTP sites are currently allowed.', 'কোনো অনিরাপদ HTTP সাইটে অনুমতি দেওয়া নেই।')}
                    </p>
                  ) : (
                    <div className={DIVIDER_CLASS}>
                      {httpExceptions.map((host) => (
                        <div key={host} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                          <span className="text-xs font-mono text-amber-700 dark:text-amber-300 break-all">{host}</span>
                          <button
                            type="button"
                            onClick={() => {
                              revokeHttpHost(host);
                              onToast(tx(`HTTP permission revoked for ${host}`, `${host}-এর HTTP অনুমতি বাতিল হয়েছে`));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-300 text-[10px] font-bold border border-rose-200 dark:border-rose-500/30 shrink-0 cursor-pointer"
                          >
                            {tx('Revoke', 'বাতিল')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Additional Shields Table */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {tx('Additional Shields & Protection (20 Controls)', 'অতিরিক্ত শিল্ড ও সুরক্ষা (২০টি নিয়ন্ত্রণ)')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShieldViewMode(shieldViewMode === 'simple' ? 'advanced' : 'simple')}
                    className="text-[10.5px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    {shieldViewMode === 'simple'
                      ? tx('Show All 20', 'সব ২০টি দেখুন')
                      : tx('Collapse to Simple', 'সংক্ষিপ্ত করুন')}
                  </button>
                </div>
                {shieldViewMode === 'simple' ? (
                  <button
                    type="button"
                    onClick={() => setShieldViewMode('advanced')}
                    className="w-full p-3.5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {tx('20 Extended Privacy Shields configured safely', '২০টি অতিরিক্ত প্রাইভেসি শিল্ড নিরাপদভাবে সেট করা আছে')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx('Tap to inspect each Keep ON / Default OFF badge and when to turn OFF.', 'প্রতিটি শিল্ডের Keep ON / Default OFF ব্যাজ ও বন্ধ করার কারণ দেখতে ট্যাপ করুন।')}
                      </p>
                    </div>
                    <ChevronDown className="w-4 h-4 text-cyan-500 shrink-0" />
                  </button>
                ) : (
                <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                  {[
                    {
                      title: t('linkClinic'),
                      desc: t('linkClinicDesc'),
                      whenOff: tx('Only if you want to skip automatic link sanitization warnings.', 'স্বয়ংক্রিয় লিংক পরীক্ষা এড়াতে চাইলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: linkClinicActive,
                      onToggle: () => {
                        const val = !linkClinicActive;
                        setLinkClinicActive(val);
                        setExtendedPrivacyShields({ linkClinic: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Link Clinic radar enabled', 'লিংক ক্লিনিক রাডার সক্রিয়') : tx('Link Clinic disabled', 'লিংক ক্লিনিক বন্ধ'));
                      },
                    },
                    {
                      title: t('cookieRejecter'),
                      desc: t('cookieRejecterDesc'),
                      whenOff: tx('Turn OFF if a cookie banner hides required login or payment buttons.', 'কুকি ব্যানারে প্রয়োজনীয় লগইন/পেমেন্ট বাটন ঢেকে গেলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: cookieRejecterActive,
                      onToggle: () => {
                        const val = !cookieRejecterActive;
                        setCookieRejecterActive(val);
                        setExtendedPrivacyShields({ cookieRejecter: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Cookie Auto-Rejector enabled', 'কুকি রিজেক্টর সক্রিয়') : tx('Cookie Auto-Rejector disabled', 'কুকি রিজেক্টর বন্ধ'));
                      },
                    },
                    {
                      title: tx('WebRTC Real IP Leak Shield', 'WebRTC আসল IP সুরক্ষা শিল্ড'),
                      desc: tx('Prevents local IP addresses from leaking via WebRTC.', 'মোবাইল বা ওয়াই-ফাই নেটওয়ার্কের লোকাল আইপি ফাঁস হতে দেয় না।'),
                      whenOff: tx('Turn OFF temporarily if voice/video calls (Meet, Zoom, Teams) fail to connect.', 'ভয়েস/ভিডিও কল (Meet, Zoom, Teams) সংযুক্ত না হলে সাময়িক বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: webrtcShield,
                      onToggle: () => {
                        const val = !webrtcShield;
                        setWebrtcShield(val);
                        setExtendedPrivacyShields({ webrtcShield: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('WebRTC Shield enabled', 'WebRTC শিল্ড সক্রিয়') : tx('WebRTC Shield disabled', 'WebRTC শিল্ড বন্ধ'));
                      },
                    },
                    {
                      title: tx('Global Privacy Control (GPC / DNT)', 'গ্লোবাল প্রাইভেসি কন্ট্রোল (GPC / DNT)'),
                      desc: tx('Broadcasts Sec-GPC: 1 and Do-Not-Track headers.', 'প্রতিটি রিকোয়েস্টে Sec-GPC: 1 ও Do-Not-Track সিগন্যাল পাঠায়।'),
                      whenOff: tx('Rarely needs turning OFF; safe to leave ON on all websites.', 'প্রায় কখনোই বন্ধ করার দরকার হয় না; সব সাইটে চালু রাখা নিরাপদ।'),
                      recommended: 'on' as const,
                      checked: dntHeader,
                      onToggle: () => {
                        const val = !dntHeader;
                        setDntHeader(val);
                        setExtendedPrivacyShields({ dntHeader: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('GPC Signal enabled', 'GPC সিগন্যাল সক্রিয়') : tx('GPC Signal disabled', 'GPC বন্ধ'));
                      },
                    },
                    {
                      title: tx('Canvas & Audio Fingerprint Scrambler', 'ক্যানভাস ও অডিও ফিঙ্গারপ্রিন্ট স্ক্র্যাম্বলার'),
                      desc: tx('Confuses ad-network device fingerprinting scripts.', 'বিজ্ঞাপনী নেটওয়ার্কের ফিঙ্গারপ্রিন্টিং বটকে বিভ্রান্ত করে।'),
                      whenOff: tx('Turn OFF if Google Maps, CAPTCHAs, design tools, or banking checks glitch.', 'Google Maps, CAPTCHA, ডিজাইন টুল বা ব্যাংক চেক সমস্যা করলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: fingerprintShield,
                      onToggle: () => {
                        const val = !fingerprintShield;
                        setFingerprintShield(val);
                        setExtendedPrivacyShields({ fingerprintShield: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Fingerprint Scrambler enabled', 'ফিঙ্গারপ্রিন্ট স্ক্র্যাম্বলার সক্রিয়') : tx('Fingerprint Scrambler disabled', 'স্ক্র্যাম্বলার বন্ধ'));
                      },
                    },
                    {
                      title: tx('SSO-Safe Referrer Trimming', 'SSO-সেফ রেফারার ট্রিমিং'),
                      desc: tx(
                        'Strips cross-origin referrers while preserving same-ecosystem Google, YouTube & Microsoft SSO sign-ins.',
                        'অন্য ওয়েবসাইটে যাওয়ার সময় রেফারার গোপন রাখে তবে Google ও Microsoft-এর নিজস্ব সাইন-ইন সচল রাখে।'
                      ),
                      whenOff: tx('Only if a bank, exam portal, or third-party SSO payment gateway fails validation.', 'ব্যাংক, পরীক্ষার পোর্টাল বা থার্ড-পার্টি পেমেন্ট গেটওয়ে আটকে গেলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: stripReferrer,
                      onToggle: () => {
                        const val = !stripReferrer;
                        setStripReferrer(val);
                        setExtendedPrivacyShields({ stripReferrer: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Referrer Blocker enabled', 'রেফারার ব্লকার সক্রিয়') : tx('Referrer Blocker disabled', 'রেফারার ব্লকার বন্ধ'));
                      },
                    },
                    {
                      title: tx('Local Network Port-Scan Shield', 'লোকাল নেটওয়ার্ক পোর্ট-স্ক্যান শিল্ড'),
                      desc: tx('Blocks public websites from scanning localhost, router IPs (192.168.x.x), or LAN ports.', 'পাবলিক ওয়েবপেজ থেকে localhost বা 192.168.x.x রাউটার পোর্ট স্ক্যান ব্লক করে।'),
                      whenOff: tx('Only when connecting to local Wi-Fi routers, printers, or localhost dev tools.', 'লোকাল রাউটার, প্রিন্টার বা localhost ডেভ টুলে সংযুক্ত হওয়ার সময় বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.localNetworkShield,
                      onToggle: () => {
                        const val = !extShields.localNetworkShield;
                        setExtendedPrivacyShields({ localNetworkShield: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Local Network Shield enabled', 'লোকাল নেটওয়ার্ক শিল্ড সক্রিয়') : tx('Local Network Shield disabled', 'লোকাল নেটওয়ার্ক শিল্ড বন্ধ'));
                      },
                    },
                    {
                      title: tx('CNAME Cloaking Defense', 'CNAME ক্লোকিং সুরক্ষা'),
                      desc: tx('Detects trackers disguised behind first-party subdomains using live DNS CNAME inspection.', 'প্রথম-পক্ষ সাবডোমেইনের আড়ালে লুকানো ট্র্যাকার DNS CNAME চেক করে ধরে।'),
                      whenOff: tx('Only if a legitimate first-party CDN subdomain fails to load.', 'কোনো বৈধ সাইটের নিজস্ব সাবডোমেইন লোড না হলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.cnameShield,
                      onToggle: () => {
                        const val = !extShields.cnameShield;
                        setExtendedPrivacyShields({ cnameShield: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('CNAME Cloaking Defense enabled', 'CNAME ক্লোকিং সুরক্ষা সক্রিয়') : tx('CNAME Cloaking Defense disabled', 'CNAME সুরক্ষা বন্ধ'));
                      },
                    },
                    {
                      title: tx('Sensor & Battery API Spoofing', 'সেন্সর ও ব্যাটারি API স্পুফিং'),
                      desc: tx('Spoofs battery level and hides accelerometer/gyroscope hardware motion signatures.', 'ব্যাটারির চার্জ ও অ্যাক্সেলেরোমিটার/জাইরোস্কোপ সেন্সর ফিঙ্গারপ্রিন্ট লুকায়।'),
                      whenOff: tx('Only if a compass, AR map, or motion-controlled web game needs real sensors.', 'কম্পাস, AR ম্যাপ বা মোশন গেমের জন্য আসল সেন্সর দরকার হলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.sensorBatterySpoof,
                      onToggle: () => {
                        const val = !extShields.sensorBatterySpoof;
                        setExtendedPrivacyShields({ sensorBatterySpoof: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Sensor & Battery Spoof enabled', 'সেন্সর ও ব্যাটারি স্পুফ সক্রিয়') : tx('Sensor & Battery Spoof disabled', 'সেন্সর স্পুফ বন্ধ'));
                      },
                    },
                    {
                      title: tx('Ultrasonic Cross-Device Blocker', 'আল্ট্রাসনিক ক্রস-ডিভাইস ব্লকার'),
                      desc: tx('Silences hidden 17.5–22 kHz audio tracking beacons emitted by ad scripts.', '১৮-২২ kHz অদৃশ্য শব্দতরঙ্গের মাধ্যমে ডিভাইস লিংক ও ট্র্যাকিং বন্ধ করে।'),
                      whenOff: tx('Only if specialized ultrasonic audio pairing or acoustic apps require it.', 'বিশেষ আল্ট্রাসনিক পেয়ারিং বা অডিও অ্যাপ ব্যবহার করলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.ultrasonicBlock,
                      onToggle: () => {
                        const val = !extShields.ultrasonicBlock;
                        setExtendedPrivacyShields({ ultrasonicBlock: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Ultrasonic Blocker enabled', 'আল্ট্রাসনিক ব্লকার সক্রিয়') : tx('Ultrasonic Blocker disabled', 'আল্ট্রাসনিক ব্লকার বন্ধ'));
                      },
                    },
                    {
                      title: tx('EXIF & Steganography Upload Stripper', 'ছবি আপলোড EXIF ও মেটাডেটা ক্লিনার'),
                      desc: tx('Auto-strips GPS coordinates, camera serials, and EXIF metadata before image uploads.', 'ছবি আপলোডের আগেই GPS লোকেশন, ফোনের মডেল ও গোপন EXIF তথ্য মুছে দেয়।'),
                      whenOff: tx('Turn OFF only when a photography or verification site requires original camera metadata.', 'কোনো ফটোগ্রাফি বা ভেরিফিকেশন সাইটে আসল ক্যামেরা মেটাডেটা চাইলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.metadataStripper,
                      onToggle: () => {
                        const val = !extShields.metadataStripper;
                        setExtendedPrivacyShields({ metadataStripper: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Upload Metadata Stripper enabled', 'আপলোড EXIF ক্লিনার সক্রিয়') : tx('Upload Metadata Stripper disabled', 'আপলোড EXIF ক্লিনার বন্ধ'));
                      },
                    },
                    {
                      title: tx('AI Prompt & 1x1 Pixel Sanitizer', 'AI প্রম্পট ও ১x১ পিক্সেল স্যানিটাইজার'),
                      desc: tx('Removes 1x1 tracking pixels and hidden prompt-injection instructions before rendering.', 'অদৃশ্য ১x১ ট্র্যাকিং পিক্সেল এবং লুকানো AI Prompt Injection রেন্ডারের আগেই সরায়।'),
                      whenOff: tx('Keep ON for safety; turn OFF only if a dynamic web app layout misses hidden spacer icons.', 'নিরাপত্তার জন্য চালু রাখুন; কোনো অ্যাপের UI আইকন হারালে পরীক্ষা করতে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.promptSanitizer,
                      onToggle: () => {
                        const val = !extShields.promptSanitizer;
                        setExtendedPrivacyShields({ promptSanitizer: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Prompt & Pixel Sanitizer enabled', 'প্রম্পট ও পিক্সেল স্যানিটাইজার সক্রিয়') : tx('Prompt & Pixel Sanitizer disabled', 'স্যানিটাইজার বন্ধ'));
                      },
                    },
                    {
                      title: tx('Semantic Anti-Phishing Shield', 'সেমান্টিক অ্যান্টি-ফিশিং শিল্ড'),
                      desc: tx('Warns in real time when fake bKash, Nagad, PayPal, Google, or Meta login pages impersonate official domains.', 'নকল bKash, Nagad, PayPal, Google বা Facebook লগইন পেজ ধরলে তাৎক্ষণিক সতর্ক করে।'),
                      whenOff: tx('Always recommended ON. Only pause briefly if testing your own staging login page.', 'সর্বদা চালু রাখা জরুরি। কেবল নিজের টেস্টিং পেজ যাচাই করতে সাময়িক বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.brandPhishingGuard,
                      onToggle: () => {
                        const val = !extShields.brandPhishingGuard;
                        setExtendedPrivacyShields({ brandPhishingGuard: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Semantic Anti-Phishing enabled', 'অ্যান্টি-ফিশিং শিল্ড সক্রিয়') : tx('Semantic Anti-Phishing disabled', 'অ্যান্টি-ফিশিং শিল্ড বন্ধ'));
                      },
                    },
                    {
                      title: tx('Active Deception / Honey-Token Poisoning', 'অ্যাক্টিভ ডিসেপশন / ভুয়া টেলিমেট্রি'),
                      desc: tx('Feeds synthetic 200 OK payloads to blocked analytics beacons so pages stay fast and unbroken.', 'ট্র্যাকারে ভুয়া 200 OK সিগন্যাল পাঠিয়ে অ্যানালিটিক্স অকেজো করে ও সাইট সচল রাখে।'),
                      whenOff: tx('Only if a strict anti-bot or telemetry-dependent site refuses to continue.', 'কোনো কঠোর অ্যান্টি-বট সাইট কাজ না করলে সাময়িক বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.activeDeception,
                      onToggle: () => {
                        const val = !extShields.activeDeception;
                        setExtendedPrivacyShields({ activeDeception: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Active Deception enabled', 'অ্যাক্টিভ ডিসেপশন সক্রিয়') : tx('Active Deception disabled', 'অ্যাক্টিভ ডিসেপশন বন্ধ'));
                      },
                    },
                    {
                      title: tx('Behavioral Biometrics Timing Shield', 'বিহেভিয়ারাল বায়োমেট্রিক্স টাইমিং শিল্ড'),
                      desc: tx('Adds sub-millisecond timing noise to prevent keystroke and pointer profiling (auto-bypassed on video/CAPTCHAs).', 'টাইপিং ও ক্লিক টাইমিংয়ে সূক্ষ্ম নয়েজ যোগ করে আচরণগত ট্র্যাকিং আটকায়।'),
                      whenOff: tx('Turn OFF if fast typing tests, rhythm games, or strict CAPTCHAs behave sluggishly.', 'ফাস্ট টাইপিং টেস্ট, গেম বা CAPTCHA ধীর হলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.behavioralJitter,
                      onToggle: () => {
                        const val = !extShields.behavioralJitter;
                        setExtendedPrivacyShields({ behavioralJitter: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Behavioral Timing Shield enabled', 'বিহেভিয়ারাল শিল্ড সক্রিয়') : tx('Behavioral Timing Shield disabled', 'বিহেভিয়ারাল শিল্ড বন্ধ'));
                      },
                    },
                    {
                      title: tx('Decoy Traffic & Chaff Generator', 'ডিকয় ট্র্যাফিক ও শ্যাফ জেনারেটর'),
                      desc: tx('Emits lightweight background decoy requests to obscure traffic timing analysis (optional, off in Energy Saver).', 'নজরদারি প্যাটার্ন আড়াল করতে ব্যাকগ্রাউন্ডে হালকা ডিকয় রিকোয়েস্ট পাঠায়।'),
                      whenOff: tx('Recommended OFF by default to save mobile data and battery heat.', 'মোবাইল ডেটা ও ব্যাটারি/গরম বাঁচাতে ডিফল্ট বন্ধ রাখা ভালো।'),
                      recommended: 'off' as const,
                      checked: extShields.decoyTraffic,
                      onToggle: () => {
                        const val = !extShields.decoyTraffic;
                        setExtendedPrivacyShields({ decoyTraffic: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Decoy Traffic enabled', 'ডিকয় ট্র্যাফিক চালু') : tx('Decoy Traffic disabled', 'ডিকয় ট্র্যাফিক বন্ধ'));
                      },
                    },
                    {
                      title: tx('Anti-Adblock Scriptlet Defuser', 'অ্যান্টি-অ্যাডব্লক স্ক্রিপ্টলেট ডিফিউজার'),
                      desc: tx('Neutralizes adblock-detector traps and "disable adblocker" overlays cleanly without breaking site layouts.', 'বিজ্ঞাপন ব্লকার শনাক্তকারী স্ক্রিপ্ট ও ব্লকার পপ-আপ সাইট না ভেঙেই অকেজো করে।'),
                      whenOff: tx('Only if a legitimate site player or modal dialog disappears unexpectedly.', 'কোনো বৈধ সাইটের প্লেয়ার বা ডায়ালগ অদৃশ্য হলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.antiAdblockDefuser,
                      onToggle: () => {
                        const val = !extShields.antiAdblockDefuser;
                        setExtendedPrivacyShields({ antiAdblockDefuser: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Anti-Adblock Defuser enabled', 'অ্যান্টি-অ্যাডব্লক ডিফিউজার চালু') : tx('Anti-Adblock Defuser disabled', 'অ্যান্টি-অ্যাডব্লক ডিফিউজার বন্ধ'));
                      },
                    },
                    {
                      title: tx('Bounce-Tracking Cookie Eviction', 'বাউন্স-ট্র্যাকিং কুকি ইভিকশন'),
                      desc: tx('Evicts intermediate tracking cookies dropped by link redirect hops automatically.', 'লিংক রিডাইরেক্টের মাঝে বসানো গোপন ট্র্যাকিং কুকি স্বয়ংক্রিয়ভাবে মুছে দেয়।'),
                      whenOff: tx('Turn OFF only if a multi-step SSO login redirect signs you out immediately.', 'মাল্টি-স্টেপ SSO লগইনে বারবার লগআউট হয়ে গেলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.bounceTrackingEviction,
                      onToggle: () => {
                        const val = !extShields.bounceTrackingEviction;
                        setExtendedPrivacyShields({ bounceTrackingEviction: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Bounce-Tracking Eviction enabled', 'বাউন্স-ট্র্যাকিং ইভিকশন চালু') : tx('Bounce-Tracking Eviction disabled', 'বাউন্স-ট্র্যাকিং ইভিকশন বন্ধ'));
                      },
                    },
                    {
                      title: tx('OffscreenCanvas & WebGL Guard', 'OffscreenCanvas ও WebGL সুরক্ষা'),
                      desc: tx('Prevents background worker OffscreenCanvas and GPU shader strings from fingerprinting your device.', 'ব্যাকগ্রাউন্ড OffscreenCanvas ও WebGL শেডার দিয়ে হার্ডওয়্যার ট্র্যাকিং আটকায়।'),
                      whenOff: tx('Turn OFF if 3D maps (Google Earth/Maps), CAD tools, or WebGL games fail to render.', '3D ম্যাপ (Google Maps/Earth), CAD বা WebGL গেম লোড না হলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.offscreenWebglShield,
                      onToggle: () => {
                        const val = !extShields.offscreenWebglShield;
                        setExtendedPrivacyShields({ offscreenWebglShield: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('OffscreenCanvas & WebGL Guard enabled', 'OffscreenCanvas/WebGL গার্ড চালু') : tx('OffscreenCanvas & WebGL Guard disabled', 'গার্ড বন্ধ'));
                      },
                    },
                    {
                      title: tx('Hardware & Screen Metrics Normalization', 'হার্ডওয়্যার ও স্ক্রিন নরমালাইজেশন'),
                      desc: tx('Normalizes distinctive hardwareConcurrency, deviceMemory, and colorDepth fingerprinting attributes.', 'CPU কোর, RAM ও ডিসপ্লে রঙের গভীরতা দিয়ে ডিভাইস ট্র্যাকিং আটকায়।'),
                      whenOff: tx('Only if a web game or video editor needs exact hardware specs to pick quality.', 'কোনো ওয়েব গেম বা ভিডিও এডিটরে সঠিক হার্ডওয়্যার ডিটেকশন দরকার হলে বন্ধ করুন।'),
                      recommended: 'on' as const,
                      checked: extShields.hardwareScreenNorm,
                      onToggle: () => {
                        const val = !extShields.hardwareScreenNorm;
                        setExtendedPrivacyShields({ hardwareScreenNorm: val });
                        syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
                        onToast(val ? tx('Hardware/Screen Normalization enabled', 'হার্ডওয়্যার/স্ক্রিন নরমালাইজেশন চালু') : tx('Hardware/Screen Normalization disabled', 'নরমালাইজেশন বন্ধ'));
                      },
                    },
                  ].map((item, idx) => {
                    const shieldLbl = getV247LocaleLabels(currentLang);
                    const isRecOn = item.recommended === 'on';
                    return (
                      <div key={idx} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-200">{item.title}</p>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                isRecOn
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                              }`}
                            >
                              {isRecOn ? shieldLbl.recommendedOn : shieldLbl.defaultOff}
                            </span>
                          </div>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400/90 leading-snug">
                            {shieldLbl.protects}: {item.desc}
                          </p>
                          <p className="text-[10.5px] text-amber-700 dark:text-amber-400/90 leading-snug">
                            {shieldLbl.whenOff}: {item.whenOff}
                          </p>
                        </div>
                        {renderToggleSwitch(item.checked, item.onToggle, item.title, 'bg-cyan-500')}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: ENCRYPTED VAULT                                */}
          {/* ======================================================= */}
          {activeTab === 'vault' && (
            <div className="space-y-4 animate-fadeIn">
              <div className={CARD_CLASS}>
                <div className="p-3.5 flex items-center gap-3">
                  <Lock className="w-5 h-5 text-emerald-500 shrink-0" />
                  <div className="text-[11px]">
                    <p className="font-bold text-slate-900 dark:text-emerald-200">
                      {tx('AES-GCM-256 Zero-Knowledge Local Encryption', 'AES-GCM-256 জিরো-নলেজ স্থানীয় এনক্রিপশন')}
                    </p>
                    <p className="text-slate-500 dark:text-emerald-300/80">
                      {tx(
                        'Keys are generated locally via your device Web Crypto API. No server copy ever exists.',
                        'চাবি আপনার ডিভাইসের Web Crypto API দিয়ে তৈরি হয়। সার্ভারে কোনো কপি যায় না।'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {vaultPinConfigured && !vaultUnlocked ? (
                <div className={`${CARD_CLASS} p-5 text-center space-y-3`}>
                  <Lock className="w-8 h-8 text-cyan-500 mx-auto" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {tx('Privacy Vault is Locked', 'প্রাইভেসি ভল্ট লক করা আছে')}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {tx('Enter your secret PIN to view bookmarks and backups.', 'সংরক্ষিত বুকমার্ক ও ব্যাকআপ দেখতে আপনার গোপন PIN দিন।')}
                    </p>
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={vaultPinInput}
                    onChange={(e) => setVaultPinInput(e.target.value)}
                    placeholder={tx('Enter your PIN (min 4 digits)', 'আপনার PIN লিখুন (কমপক্ষে ৪ সংখ্যা)')}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-center text-sm text-slate-900 dark:text-white font-mono tracking-widest focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await verifyVaultPin(vaultPinInput);
                      if (ok) {
                        setVaultUnlocked(true);
                        setVaultPinInput('');
                        onToast(tx('Vault unlocked', 'ভল্ট আনলক হয়েছে'));
                      } else {
                        onToast(tx('Incorrect PIN! Please try again', 'ভুল PIN! আবার চেষ্টা করুন'));
                      }
                    }}
                    className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {tx('Unlock Vault', 'ভল্ট আনলক করুন')}
                  </button>
                </div>
              ) : (
                <>
                  {/* Vault PIN Management */}
                  <div className={CARD_CLASS}>
                    <div className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {tx('Vault PIN Passcode Lock (SHA-256)', 'ভল্ট PIN পাসকোড লক (SHA-256)')}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {vaultPinConfigured
                              ? tx('Active: PIN required when opening Vault.', 'সক্রিয়: ভল্ট খোলার সময় PIN লাগবে।')
                              : tx('Inactive: Lock bookmarks with a PIN.', 'নিষ্ক্রিয়: বুকমার্ক PIN দিয়ে লক করুন।')}
                          </p>
                        </div>
                        {vaultPinConfigured && (
                          <button
                            type="button"
                            onClick={() => {
                              clearVaultPin();
                              setVaultPinConfigured(false);
                              setVaultUnlocked(true);
                              onToast(tx('Vault PIN lock removed', 'ভল্ট PIN লক সরানো হয়েছে'));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-300 text-[10px] font-bold cursor-pointer"
                          >
                            {tx('Disable PIN', 'PIN বন্ধ করুন')}
                          </button>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          inputMode="numeric"
                          value={newVaultPinInput}
                          onChange={(e) => setNewVaultPinInput(e.target.value)}
                          placeholder={
                            vaultPinConfigured
                              ? tx('Enter new PIN (change)', 'নতুন PIN দিন (পরিবর্তন)')
                              : tx('New 4+ digit PIN', '৪+ সংখ্যার নতুন PIN')
                          }
                          className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await setVaultPin(newVaultPinInput);
                            if (ok) {
                              setVaultPinConfigured(true);
                              setNewVaultPinInput('');
                              onToast(tx('Vault PIN saved', 'ভল্ট PIN সেভ হয়েছে'));
                            } else {
                              onToast(tx('Enter a PIN with at least 4 digits', 'কমপক্ষে ৪ সংখ্যার PIN দিন'));
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          {tx('Save PIN', 'PIN সেভ')}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Save Current Page */}
                  <button
                    type="button"
                    onClick={handleAddCurrentBookmark}
                    className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4" />
                    <span>{tx('Encrypt & Save Current Page in Vault', 'বর্তমান পেজটি ভল্টে এনক্রিপ্ট করে রাখুন')}</span>
                  </button>

                  {/* Bookmarks List */}
                  <div>
                    <span className={GROUP_LABEL_CLASS}>
                      {tx('Saved Encrypted Bookmarks', 'সংরক্ষিত নিরাপদ বুকমার্ক')} ({bookmarks.length})
                    </span>
                    <div className={`${CARD_CLASS} ${DIVIDER_CLASS}`}>
                      {bookmarks.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-6">
                          {tx('No bookmarks saved in your encrypted vault yet.', 'আপনার এনক্রিপ্টেড ভল্টে কোনো সংরক্ষিত বুকমার্ক নেই।')}
                        </p>
                      ) : (
                        bookmarks.map((bm) => (
                          <div key={bm.id} className={`flex items-center justify-between p-3 ${ROW_HOVER_CLASS}`}>
                            <div
                              onClick={() => {
                                if (onNavigate) {
                                  onNavigate(bm.url);
                                  onClose();
                                }
                              }}
                              className="min-w-0 cursor-pointer flex-1 pr-2"
                            >
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-300 leading-snug">
                                {bm.title}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 break-all font-mono">
                                {bm.url}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[9px] text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded font-mono">
                                AES-256
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteBookmark(bm.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                                title={tx('Delete', 'মুছে ফেলুন')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Decentralized E2EE Backup & Restore */}
                  <div className={CARD_CLASS}>
                    <div className="p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Key className="w-4 h-4 text-cyan-500" />
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {tx('Decentralized E2EE Sync & Backup', 'ডিসেন্ট্রালাইজড E2EE ব্যাকআপ')}
                            </h4>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {tx('Passphrase-locked AES-256 backup (.omarvio)', 'পাসফ্রেজ নির্ভর AES-256 ব্যাকআপ (.omarvio)')}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                          E2EE
                        </span>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          {tx('Your Secret Passphrase:', 'আপনার গোপন পাসফ্রেজ:')}
                        </label>
                        <input
                          type="password"
                          value={e2eePassphrase}
                          onChange={(e) => setE2eePassphrase(e.target.value)}
                          placeholder={tx('Enter passphrase (e.g. MySecretPass2026)', 'পাসফ্রেজ লিখুন (যেমন: MySecretPass2026)')}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-cyan-500"
                        />
                        <p className="text-[9px] text-slate-500 mt-1">
                          {tx(
                            'Derived locally via PBKDF2 (100,000 iterations). Zero server uploads.',
                            'PBKDF2 (১০০,০০০ ইটারেশন) দিয়ে ডিভাইসে তৈরি হয়। সার্ভারে কোনো কপি যায় না।'
                          )}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleExportE2eeBackup}
                          disabled={isExportingE2ee}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-cyan-50 dark:bg-cyan-950/80 hover:bg-cyan-100 dark:hover:bg-cyan-900 border border-cyan-200 dark:border-cyan-500/40 text-cyan-800 dark:text-cyan-200 text-xs font-bold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-cyan-500" />
                          <span>{isExportingE2ee ? tx('Generating...', 'তৈরি হচ্ছে...') : tx('Export Backup', 'ব্যাকআপ এক্সপোর্ট')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowE2eePanel(!showE2eePanel)}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{tx('Restore Backup', 'ব্যাকআপ রিস্টোর')}</span>
                        </button>
                      </div>

                      {showE2eePanel && (
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 animate-fadeIn">
                          <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                            {tx('Paste .omarvio backup file content:', '.omarvio ব্যাকআপ ফাইল কনটেন্ট পেস্ট করুন:')}
                          </label>
                          <textarea
                            rows={3}
                            value={restoreCipherInput}
                            onChange={(e) => setRestoreCipherInput(e.target.value)}
                            placeholder={tx('Paste encrypted backup text here...', 'এখানে এনক্রিপ্টেড ব্যাকআপ টেক্সট পেস্ট করুন...')}
                            className="w-full p-2 rounded-lg bg-white dark:bg-[#070b16] border border-slate-300 dark:border-slate-800 text-[10px] text-emerald-700 dark:text-emerald-300 font-mono focus:outline-none focus:border-cyan-500 resize-none"
                          />
                          <button
                            type="button"
                            onClick={handleRestoreE2eeBackup}
                            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{tx('Decrypt & Complete Restore', 'ডিক্রিপ্ট এবং রিস্টোর সম্পন্ন করুন')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: FEEDBACK, HELPLINE & OFFICIAL SOCIALS          */}
          {/* ======================================================= */}
          {activeTab === 'feedback' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className={`${CARD_CLASS} p-3 flex flex-col justify-between gap-2`}>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-cyan-500 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200">{t('feedbackEmail')}</span>
                  </div>
                  <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-300 break-all select-all">
                    {OFFICIAL_EMAIL}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent('[OMARVIO Feedback]')}`}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold no-underline"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{currentLang === 'bn' ? 'সরাসরি ইমেইল' : 'Send Email'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-cyan-500" />
                      <span>{currentLang === 'bn' ? 'কপি' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className={`${CARD_CLASS} p-3 flex flex-col justify-between gap-2`}>
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200">{t('feedbackTelegram')}</span>
                  </div>
                  <p className="text-[11px] font-mono text-sky-700 dark:text-sky-300">
                    {OFFICIAL_TELEGRAM_ITEM.handle}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenTelegram}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{currentLang === 'bn' ? 'টেলিগ্রামে যুক্ত হোন' : 'Open Telegram'}</span>
                  </button>
                </div>

                <div className={`${CARD_CLASS} p-3 flex flex-col justify-between gap-2`}>
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200">
                      {currentLang === 'bn' ? 'অফিসিয়াল ফেসবুক পেজ' : 'Official Facebook Page'}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-blue-700 dark:text-blue-300">
                    {OFFICIAL_FACEBOOK_ITEM.handle}
                  </p>
                  <a
                    href={OFFICIAL_FACEBOOK_ITEM.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold no-underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{currentLang === 'bn' ? 'ফেসবুকে ফলো করুন' : 'Follow on Facebook'}</span>
                  </a>
                </div>

                <div className={`${CARD_CLASS} p-3 flex flex-col justify-between gap-2`}>
                  <a
                    href={OFFICIAL_WEBSITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 no-underline group"
                    title="OMARVIO GLOBAL LTD. — https://omarvio.pages.dev"
                  >
                    <img
                      src={OMARVIO_COMPANY.images.companyLogo}
                      alt="OMARVIO GLOBAL LTD. Logo"
                      className="w-6 h-6 rounded-full object-contain bg-white shrink-0"
                    />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
                      {OMARVIO_COMPANY.companyName}
                    </span>
                  </a>
                  <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 break-all">
                    https://omarvio.pages.dev
                  </p>
                  <a
                    href={OFFICIAL_WEBSITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold no-underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{currentLang === 'bn' ? 'অফিসিয়াল ওয়েবসাইট ভিজিট করুন' : 'Visit Official Website'}</span>
                  </a>
                </div>
              </div>

              <div className={`${CARD_CLASS} p-3.5 space-y-2.5`}>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  {t('socialHubTitle')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {OMARVIO_COMPANY.socialLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors no-underline"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">{link.label}</p>
                        <p className="text-[10px] font-mono text-cyan-700 dark:text-cyan-300/90 break-all">{link.handle}</p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmitFeedback} className={`${CARD_CLASS} p-3.5 space-y-3`}>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-900 dark:text-slate-200">
                    {currentLang === 'bn' ? 'মতামত ও ফিডব্যাক ফর্ম' : 'Send Feedback or Report Issue'}
                  </label>
                  <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">
                    {tx('No Login Required', 'লগইন ছাড়াই')}
                  </span>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
                    {currentLang === 'bn' ? 'ক্যাটাগরি নির্বাচন করুন:' : 'Select Category:'}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'feature', Icon: Lightbulb, labelEn: 'Feature Request', labelBn: 'নতুন ফিচার' },
                        { id: 'bug', Icon: Bug, labelEn: 'Bug / Issue', labelBn: 'বাগ বা সমস্যা' },
                        { id: 'ai', Icon: Bot, labelEn: 'AI Mode', labelBn: 'AI মডেল' },
                        { id: 'speed', Icon: Rocket, labelEn: 'Speed', labelBn: 'গতি ও ব্রাউজিং' },
                        { id: 'general', Icon: Star, labelEn: 'General', labelBn: 'সাধারণ মন্তব্য' },
                      ] as const
                    ).map(({ id, Icon, labelEn, labelBn }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFeedbackCategory(id)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                          feedbackCategory === id
                            ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{tx(labelEn, labelBn)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    {currentLang === 'bn' ? 'ওমারভিও ব্রাউজার রেটিং:' : 'Rate OMARVIO Browser:'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFeedbackRating(star)}
                        className="p-1 hover:scale-110 transition-transform cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= feedbackRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-mono text-amber-600 dark:text-amber-300">
                      {feedbackRating} {tx('/ 5 Stars', '/ ৫ স্টার')}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    {currentLang === 'bn' ? 'আপনার নাম / ইমেইল / টেলিগ্রাম (ঐচ্ছিক):' : 'Your Name / Email / Telegram (Optional):'}
                  </label>
                  <input
                    type="text"
                    value={feedbackContact}
                    onChange={(e) => setFeedbackContact(e.target.value)}
                    placeholder={currentLang === 'bn' ? 'যেমন: সাকিব, user@gmail.com' : 'e.g. Alex, alex@gmail.com'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    {currentLang === 'bn' ? 'আপনার বক্তব্য বা পরামর্শ:' : 'Your Message or Suggestion:'}
                  </label>
                  <textarea
                    rows={3}
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    placeholder={
                      currentLang === 'bn'
                        ? 'কোন ফিচারটি যোগ করা প্রয়োজন বা কি সমস্যা হয়েছে লিখুন...'
                        : 'Tell us how we can improve OMARVIO Browser or describe any issue...'
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 resize-none"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                    <span>{OMARVIO_COMPANY.companyName} Support</span>
                    <span>{feedbackMessage.length} chars</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={isSubmittingFeedback}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 text-white font-bold text-xs shadow-sm cursor-pointer"
                  >
                    {isSubmittingFeedback ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>
                      {isSubmittingFeedback
                        ? tx('Preparing Feedback...', 'প্রস্তুত করা হচ্ছে...')
                        : feedbackSubmitted
                        ? tx('Saved & Email Ready!', 'সংরক্ষিত ও ইমেইল প্রস্তুত!')
                        : tx('Send Feedback via Email App', 'ইমেইল অ্যাপের মাধ্যমে পাঠান')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenEmailFallback}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-[11px] cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-cyan-500" />
                    <span>{tx('Send via Email App instead', 'বিকল্প: ইমেইল অ্যাপ দিয়ে পাঠান')}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: ABOUT & SIMPLE USER GUIDE                      */}
          {/* ======================================================= */}
          {activeTab === 'about' && (
            <div className="space-y-4 text-center animate-fadeIn">
              <div className={`${CARD_CLASS} p-3 text-left border-cyan-300/70 dark:border-cyan-500/35 bg-cyan-50/70 dark:bg-cyan-950/30`}>
                <p className="text-[11px] leading-relaxed text-slate-800 dark:text-cyan-100">
                  {tx(
                    '100% Privacy Transparency: The Web/PWA version lives strictly as static files only—we have zero central server, zero database, and zero admin panel, so no personal data is ever sent to us. For 100% engine-level privacy shields, download the Android APK or Windows/Linux app.',
                    'পূর্ণ স্বচ্ছতা: ওয়েব ভার্সন শুধু স্ট্যাটিক ফাইল হিসেবে চলে—আমাদের কোনো সেন্ট্রাল সার্ভার, ডেটাবেস বা মাস্টার অ্যাডমিন প্যানেল নেই, তাই আমাদের কাছে কোনো ব্যক্তিগত ডেটা যায় না। ১০০% পূর্ণাঙ্গ প্রাইভেসি শিল্ডের জন্য Android APK বা Windows/Linux অ্যাপ ডাউনলোড করুন।'
                  )}
                </p>
              </div>
              <div className={CARD_CLASS}>
                <img
                  src={OMARVIO_COMPANY.images.companyBanner}
                  alt={OMARVIO_COMPANY.companyName}
                  className="w-full h-32 object-cover"
                />
                <div className="p-3.5 flex items-center justify-center gap-3">
                  <img
                    src={OMARVIO_COMPANY.images.logo}
                    alt={OMARVIO_COMPANY.productName}
                    className="w-12 h-12 rounded-xl object-contain bg-black border border-slate-200 dark:border-slate-800"
                  />
                  <div className="text-left">
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100 tracking-tight">
                      {OMARVIO_COMPANY.productName}
                    </h3>
                    <p className="text-xs font-bold text-cyan-600 dark:text-cyan-400">
                      {OMARVIO_COMPANY.companyName} · {OMARVIO_COMPANY.storeName}
                    </p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-300 font-mono">
                      v{liveVersion} · {OMARVIO_COMPANY.slogan}
                    </p>
                  </div>
                </div>
              </div>

              <div className={CARD_CLASS}>
                <img
                  src={OMARVIO_COMPANY.images.productPoster}
                  alt="OMARVIO BROWSER Global Privacy Poster"
                  className="w-full h-40 object-cover"
                />
              </div>

              <div className={`${CARD_CLASS} p-3.5 text-left space-y-2 text-xs`}>
                <h4 className="text-xs font-bold text-cyan-700 dark:text-cyan-300 uppercase tracking-wider">
                  {t('companyOfficialTitle')}
                </h4>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                      {tx('Company / Store', 'কোম্পানি / স্টোর')}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">{OMARVIO_COMPANY.companyName}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                      {tx('Developer', 'ডেভেলপার')}
                    </span>
                    <span className="font-bold text-cyan-700 dark:text-cyan-200">{OMARVIO_COMPANY.developerName}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                      {tx('Official IDs', 'অফিসিয়াল আইডি')}
                    </span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      OID: {OMARVIO_COMPANY.ids.oid} · ODR: {OMARVIO_COMPANY.ids.odr} · OMA: {OMARVIO_COMPANY.ids.oma}
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                      {tx('ORCID Research ID', 'ORCID রিসার্চ আইডি')}
                    </span>
                    <a
                      href={OMARVIO_COMPANY.orcidUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-cyan-700 dark:text-cyan-300 hover:underline block break-all"
                    >
                      0009-0000-4326-3343
                    </a>
                  </div>
                </div>
              </div>

              {/* Simple User Guide, Privacy & Terms Accordion */}
              <div className="space-y-2 text-left" aria-label="User Guide, Privacy & Terms">
                <div className={CARD_CLASS}>
                  <button
                    type="button"
                    aria-expanded={expandedLegalDoc === 'guide'}
                    onClick={() => setExpandedLegalDoc(expandedLegalDoc === 'guide' ? null : 'guide')}
                    className={`w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-cyan-700 dark:text-cyan-300">
                      <Globe className="w-4 h-4 shrink-0" />
                      <span>{t('simpleGuideTitle')}</span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        expandedLegalDoc === 'guide' ? 'rotate-90 text-cyan-500' : ''
                      }`}
                    />
                  </button>
                  {expandedLegalDoc === 'guide' && (
                    <div className="px-3.5 pb-3.5 pt-2 text-[11.5px] text-slate-700 dark:text-slate-300 space-y-2.5 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
                      {SIMPLE_USER_GUIDE_POINTS.map((pt, idx) => (
                        <div key={idx}>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {idx + 1}. {currentLang === 'bn' ? pt.titleBn : pt.titleEn}
                          </p>
                          <p className="mt-0.5">{currentLang === 'bn' ? pt.bodyBn : pt.bodyEn}</p>
                        </div>
                      ))}
                      <a
                        href="./guide.html"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 hover:underline font-semibold pt-1"
                      >
                        <span>{t('userGuideLink')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                <div className={CARD_CLASS}>
                  <button
                    type="button"
                    aria-expanded={expandedLegalDoc === 'privacy'}
                    onClick={() => setExpandedLegalDoc(expandedLegalDoc === 'privacy' ? null : 'privacy')}
                    className={`w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{t('privacyPolicyTitle')}</span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        expandedLegalDoc === 'privacy' ? 'rotate-90 text-emerald-500' : ''
                      }`}
                    />
                  </button>
                  {expandedLegalDoc === 'privacy' && (
                    <div className="px-3.5 pb-3.5 pt-2 text-[11.5px] text-slate-700 dark:text-slate-300 space-y-2.5 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
                      {STRONG_PRIVACY_PROMISES.map((pt, idx) => (
                        <div key={idx}>
                          <p className="font-bold text-slate-900 dark:text-white">
                            • {currentLang === 'bn' ? pt.titleBn : pt.titleEn}
                          </p>
                          <p className="mt-0.5">{currentLang === 'bn' ? pt.bodyBn : pt.bodyEn}</p>
                        </div>
                      ))}
                      <a
                        href="./privacy.html"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-semibold pt-1"
                      >
                        <span>{t('privacyLink')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                <div className={CARD_CLASS}>
                  <button
                    type="button"
                    aria-expanded={expandedLegalDoc === 'terms'}
                    onClick={() => setExpandedLegalDoc(expandedLegalDoc === 'terms' ? null : 'terms')}
                    className={`w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer ${ROW_HOVER_CLASS}`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <FileText className="w-4 h-4 shrink-0" />
                      <span>{t('termsTitle')}</span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        expandedLegalDoc === 'terms' ? 'rotate-90 text-amber-500' : ''
                      }`}
                    />
                  </button>
                  {expandedLegalDoc === 'terms' && (
                    <div className="px-3.5 pb-3.5 pt-2 text-[11.5px] text-slate-700 dark:text-slate-300 space-y-2.5 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
                      {DETAILED_TERMS_POINTS.map((term, idx) => (
                        <div key={idx}>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {currentLang === 'bn' ? term.titleBn : term.titleEn}
                          </p>
                          <p className="mt-0.5">{currentLang === 'bn' ? term.bodyBn : term.bodyEn}</p>
                        </div>
                      ))}
                      <a
                        href="./terms.html"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 hover:underline font-semibold pt-1"
                      >
                        <span>{t('termsLink')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigateToTab('policy')}
                className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>
                  {t('tabPolicy')} ({tx('Read-Only Document', 'শুধুমাত্র পাঠযোগ্য ডকুমেন্ট')})
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <p className="text-[10px] text-slate-500">
                Copyright © {new Date().getFullYear()} {OMARVIO_COMPANY.companyName} All Rights Reserved.
              </p>
            </div>
          )}

          {/* ======================================================= */}
          {/* LEVEL 2: READ-ONLY PRIVACY POLICY & TERMS               */}
          {/* ======================================================= */}
          {activeTab === 'policy' && <PrivacyPolicyView liveVersion={liveVersion} />}
        </div>

        {/* ========================================================= */}
        {/* STICKY BOTTOM BAR                                         */}
        {/* ========================================================= */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 bg-white dark:bg-[#0b1120] [.omarvio-oled_&]:bg-black shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 text-xs font-bold transition-all active:scale-98 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>{t('backToBrowser')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
