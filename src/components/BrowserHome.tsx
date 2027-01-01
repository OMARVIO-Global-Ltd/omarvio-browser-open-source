/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * OMARVIO BROWSER - Sleek, Clean Chrome/Brave-Style Home Interface
 * Copyright (c) OMARVIO GLOBAL LTD.
 * Slogan: "My Phone, My Data – Why Surrender It To Others!"
 * 
 * Clean, uncluttered layout:
 * - Prominent OMARVIO branding
 * - Unified Smart Omnibox with Instant Search Engine Picker
 * - Sleek AI Mode & Incognito Quick Actions
 * - Spacious 4-Column Grid of Circular Shortcuts
 * - Direct Android APK Download & PWA Install Hub
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Mic,
  MicOff,
  Sparkles,
  Ghost,
  Search,
  Plus,
  X,
  ChevronDown,
  TrendingUp,
  Bookmark,
  ArrowUpLeft,
  RefreshCw,
  Globe,
  History as HistoryIcon,
  NotebookPen,
  PanelRightOpen,
  Copy,
  Check,
  Download,
  Eraser,
  RotateCcw,
  Pin,
  Clock,
} from 'lucide-react';
import { ModernSendIcon, ModernDownloadIcon, ModernTrashIcon, ModernShieldIcon } from './icons/ModernIcons';
import { OmarvioWordmark } from './OmarvioWordmark';
import { getSanitizedSearchUrl } from '../engine/adblocker';
const WebHubShowcase =
  (import.meta as any).env?.VITE_BUILD_TARGET === 'app'
    ? null
    : React.lazy(() =>
        import('./WebHubShowcase').then((m) => ({ default: m.WebHubShowcase }))
      );
import {
  OMARVIO_APP_VERSION,
  OMARVIO_PUBLIC_APK_URL,
  OMARVIO_PUBLIC_DESKTOP_REPO,
} from '../engine/version';
import {
  isAndroidNativeShell,
  syncSearchEngineWithAndroid,
  fetchLiveApkReleaseStatus,
  ApkReleaseStatus,
} from '../engine/nativeBridge';
import { useLanguage, getLanguage, tx as moduleTx } from '../engine/i18n';
import { OMARVIO_COMPANY } from '../config/companyProfile';
import {
  SavedBookmark,
  getBookmarks,
  deleteBookmarkById,
  subscribeBookmarks,
} from '../engine/bookmarks';
import {
  SearchEngineSelectorModal,
  SEARCH_ENGINES,
} from './SearchEngineSelectorModal';
import { subscribeBrowserEvent, emitBrowserEvent } from '../engine/eventBus';
import { useBackLayer } from '../engine/browserHistory';
import {
  UnifiedSuggestion,
  getInstantLocalSuggestions,
  fetchLiveWebSuggestions,
  mergeLocalAndLiveSuggestions,
} from '../engine/search/suggestions';
import { preconnectOnIntent } from '../engine/speedEngine';
import {
  recordTelemetryEvent,
  fetchLiveServerStats,
  type LiveServerStats,
} from '../engine/feedbackTelemetry';
import { getAdblockStats, subscribeAdblockStats } from '../engine/adblocker';
import {
  ScratchpadNote,
  getScratchpadNotes,
  getActiveScratchpadNoteId,
  setActiveScratchpadNoteId,
  createScratchpadNote,
  updateScratchpadNote,
  subscribeScratchpad,
  deriveScratchpadLabel,
  getScratchpadStats,
  formatScratchpadSavedTime,
  exportScratchpadNoteFile,
} from '../engine/scratchpad';

interface BrowserHomeProps {
  onNavigate: (url: string) => void;
  onOpenLens?: () => void;
  onOpenSearchSuggestions?: (initialText?: string) => void;
  onOpenIncognitoTab?: () => void;
  onOpenAIMode?: () => void;
  onOpenBookmarks?: () => void;
  onOpenScratchpadSidebar?: () => void;
}

export interface CustomShortcut {
  id: string;
  name: string;
  url: string;
  colorBg: string;
  textColor?: string;
  letter: string;
}

const DEFAULT_SHORTCUTS: CustomShortcut[] = [
  {
    id: 'google',
    name: 'Google',
    url: 'https://www.google.com',
    colorBg: 'bg-white',
    textColor: 'text-[#4285F4]',
    letter: 'G',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    url: 'https://m.youtube.com',
    colorBg: 'bg-[#ff0000]',
    textColor: 'text-white',
    letter: 'YT',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    url: 'https://m.facebook.com',
    colorBg: 'bg-[#1877f2]',
    textColor: 'text-white',
    letter: 'f',
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    url: 'https://www.wikipedia.org',
    colorBg: 'bg-white',
    textColor: 'text-slate-900',
    letter: 'W',
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    url: 'https://duckduckgo.com',
    colorBg: 'bg-[#de5833]',
    textColor: 'text-white',
    letter: 'D',
  },
  {
    id: 'omarvio-store',
    name: 'App Store',
    url: 'https://omarvio-app.pages.dev',
    colorBg: 'bg-white',
    textColor: 'text-[#0284C7]',
    letter: 'OS',
  },
  {
    id: 'github',
    name: 'GitHub',
    url: 'https://github.com',
    colorBg: 'bg-slate-900',
    textColor: 'text-white',
    letter: 'GH',
  },
  {
    id: 'prothomalo',
    name: 'Prothom Alo',
    url: 'https://www.prothomalo.com',
    colorBg: 'bg-[#0a192f]',
    textColor: 'text-rose-400',
    letter: 'PA',
  },
];

const renderShortcutIcon = (item: CustomShortcut) => {
  const id = item.id.toLowerCase();
  const url = item.url.toLowerCase();

  if (id === 'google' || url.includes('google.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
      </svg>
    );
  }

  if (id === 'youtube' || url.includes('youtube.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" aria-hidden="true">
        <path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z" />
      </svg>
    );
  }

  if (id === 'facebook' || url.includes('facebook.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    );
  }

  if (id === 'duckduckgo' || url.includes('duckduckgo.com')) {
    return (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#DE5833" />
        <path d="M16.2 6.4c-3.3 0-5.6 2.2-5.6 5.4 0 1.4.5 2.7 1.2 3.7l-.5 3.1c-.2 1.2.6 2.1 1.8 2.1h6.3c1.1 0 1.9-.9 1.7-2l-.4-2.5c1.2-1 1.9-2.6 1.9-4.4 0-3.3-2.6-5.4-6.4-5.4z" fill="#FFFFFF" />
        <circle cx="17.8" cy="11.2" r="1.2" fill="#0F172A" />
        <path d="M18.6 12.8c1.9-.1 4.1.6 4.4 1.8.2 1.1-1.9 1.9-4.1 1.7-1.1-.1-1.9-.6-2-1.4-.1-.9.7-2 1.7-2.1z" fill="#F59E0B" />
        <path d="M12.7 21.8l3.3-1.4 3.3 1.4-3.3 1.5-3.3-1.5z" fill="#16A34A" />
        <circle cx="16" cy="21.8" r="0.9" fill="#22C55E" />
      </svg>
    );
  }

  if (id === 'omarvio-store' || url.includes('omarvio-app.pages.dev')) {
    return (
      <img
        src="/assets/omarvio-app-store.png"
        alt="OMARVIO App Store"
        className="w-7 h-7 rounded-md object-contain"
        loading="eager"
      />
    );
  }

  if (id === 'bing' || url.includes('bing.com')) {
    return (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <defs>
          <linearGradient id="homeBingA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0D9488" />
            <stop offset="55%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="homeBingB" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>
        <path d="M8.5 5.2c0-.7.7-1.2 1.4-.9l4 1.7c.5.2.9.7.9 1.3v10.9l5.9-3.4-2.5-1.2c-.6-.3-.8-1-.4-1.6l1.7-2.6c.3-.5.9-.7 1.4-.4l5.2 2.6c.9.5 1.4 1.4 1.4 2.4v2.3c0 1-.5 1.9-1.4 2.4l-11 6.4c-1.1.6-2.4.6-3.5 0l-2-1.1c-.7-.4-1.1-1.2-1.1-2V5.2z" fill="url(#homeBingA)" />
        <path d="M14.8 18.2l5.9-3.4 4.1 2c.7.3 1.1 1 1.1 1.8v.1l-11.1 6.4c-.6.3-1.3.1-1.6-.4-.1-.2-.2-.4-.2-.6v-5.9z" fill="url(#homeBingB)" opacity="0.92" />
      </svg>
    );
  }

  if (id === 'github' || url.includes('github.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a10.97 10.97 0 0 1 5.77 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
      </svg>
    );
  }

  if (id === 'prothomalo' || url.includes('prothomalo.com')) {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="#E11D48" />
        <path d="M8.2 7.5h4.2c2.1 0 3.4 1.1 3.4 2.9s-1.3 2.9-3.4 2.9H10.4v3.2H8.2V7.5zm2.2 1.8v2.2h1.8c.9 0 1.4-.4 1.4-1.1s-.5-1.1-1.4-1.1h-1.8z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (id === 'wikipedia' || url.includes('wikipedia.org')) {
    return (
      <span className="font-serif font-black text-slate-900 text-lg">W</span>
    );
  }

  return <span>{item.letter}</span>;
};

interface TrendingQueryItem {
  id: string;
  queryEn: string;
  queryBn: string;
  topicBn: string;
  topicEn: string;
}

const TRENDING_QUERY_SETS: TrendingQueryItem[][] = [
  [
    {
      id: 'tr-1',
      queryEn: 'Live cricket & football scores today',
      queryBn: 'বাংলাদেশ ক্রিকেট লাইভ স্কোর আজ',
      topicBn: 'খেলাধুলা · লাইভ',
      topicEn: 'Sports · Live',
    },
    {
      id: 'tr-2',
      queryEn: 'Global breaking technology news',
      queryBn: 'প্রথম আলো আজকের সর্বশেষ খবর',
      topicBn: 'বাংলাদেশ · সংবাদ',
      topicEn: 'World · News',
    },
    {
      id: 'tr-3',
      queryEn: 'AI privacy browser features 2027',
      queryBn: 'AI প্রাইভেসি ব্রাউজার ফিচার ২০২৭',
      topicBn: 'প্রযুক্তি · এআই',
      topicEn: 'Tech · AI',
    },
    {
      id: 'tr-4',
      queryEn: 'Local weather forecast today',
      queryBn: 'ঢাকার আবহাওয়ার পূর্বাভাস আজ',
      topicBn: 'আবহাওয়া · ঢাকা',
      topicEn: 'Weather · Today',
    },
  ],
  [
    {
      id: 'tr-5',
      queryEn: 'Remote tech & engineering jobs',
      queryBn: 'বিসিএস ও সরকারি চাকরির খবর',
      topicBn: 'ক্যারিয়ার · আপডেট',
      topicEn: 'Careers · Updates',
    },
    {
      id: 'tr-6',
      queryEn: 'USD currency exchange rate today',
      queryBn: 'ডলার থেকে টাকা রেট আজ',
      topicBn: 'অর্থনীতি · রেট',
      topicEn: 'Finance · Exchange',
    },
    {
      id: 'tr-7',
      queryEn: 'Open source Android privacy apps',
      queryBn: 'ওপেন সোর্স অ্যান্ড্রয়েড প্রাইভেসি অ্যাপ',
      topicBn: 'ওপেন সোর্স · নিরাপত্তা',
      topicEn: 'Open Source · Security',
    },
    {
      id: 'tr-8',
      queryEn: 'Open AI & cyber security updates',
      queryBn: 'বাংলাদেশ প্রযুক্তি ও স্টার্টআপ সংবাদ',
      topicBn: 'উদ্ভাবন · টেক',
      topicEn: 'Innovation · Security',
    },
  ],
];

function extractBookmarkHost(url: string): string {
  try {
    return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

function formatBookmarkRelativeTime(
  timestamp: number,
  tx: (en: string, bn: string) => string
): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMin < 60) {
    return tx(`${diffMin}m ago`, `${diffMin} মিনিট আগে`);
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return tx(`${diffHours}h ago`, `${diffHours} ঘণ্টা আগে`);
  }
  const diffDays = Math.floor(diffHours / 24);
  return tx(`${diffDays}d ago`, `${diffDays} দিন আগে`);
}

export const BrowserHome: React.FC<BrowserHomeProps> = ({
  onNavigate,
  onOpenLens,
  onOpenIncognitoTab,
  onOpenAIMode,
  onOpenBookmarks,
  onOpenScratchpadSidebar,
}) => {
  const [homeQuery, setHomeQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [homeSuggestions, setHomeSuggestions] = useState<UnifiedSuggestion[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [speechFeedback, setSpeechFeedback] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const suggestSeqRef = useRef(0);

  // Quick Scratchpad State (synced live with Sidebar via scratchpad engine)
  const [scratchNotes, setScratchNotes] = useState<ScratchpadNote[]>(() => getScratchpadNotes());
  const [activeScratchNoteId, setActiveScratchNoteId] = useState<string>(() =>
    getActiveScratchpadNoteId()
  );
  const [scratchCopied, setScratchCopied] = useState(false);
  const [scratchUndo, setScratchUndo] = useState<{
    noteId: string;
    title: string;
    content: string;
  } | null>(null);
  const scratchTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Trending Searches & Recent Bookmarks State
  const [activeDiscoveryTab, setActiveDiscoveryTab] = useState<'trending' | 'bookmarks'>('trending');
  const [trendingSetIndex, setTrendingSetIndex] = useState(0);
  const [recentBookmarks, setRecentBookmarks] = useState<SavedBookmark[]>(() => getBookmarks());
  const { lang, t, tx } = useLanguage();
  const [apkStatus, setApkStatus] = useState<ApkReleaseStatus | null>(null);
  const [adblockStats, setAdblockStats] = useState(getAdblockStats);
  const [publicServerStats, setPublicServerStats] = useState<LiveServerStats | null>(null);

  useEffect(() => {
    const syncScratchpad = () => {
      const next = getScratchpadNotes();
      setScratchNotes(next);
      setActiveScratchNoteId(getActiveScratchpadNoteId(next));
    };
    syncScratchpad();
    void recordTelemetryEvent('home_open');
    const unsubScratchpad = subscribeScratchpad(syncScratchpad);
    const unsubAdblock = subscribeAdblockStats(setAdblockStats);
    setRecentBookmarks(getBookmarks());
    const unsubBookmarks = subscribeBookmarks(setRecentBookmarks);
    fetchLiveApkReleaseStatus().then((live) => {
      if (live) setApkStatus(live);
    });
    fetchLiveServerStats().then((st) => {
      if (st) setPublicServerStats(st);
    });
    const handleShortcutsUpdated = () => {
      try {
        const saved = localStorage.getItem('omarvio_shortcuts_v5');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setShortcuts(parsed);
          }
        }
      } catch {
        // Ignore malformed shortcuts
      }
    };
    window.addEventListener('omarvio-shortcuts-updated', handleShortcutsUpdated);
    const unsubShortcutsBus = subscribeBrowserEvent('SHORTCUTS_UPDATED', handleShortcutsUpdated);
    const unsubBookmarksBus = subscribeBrowserEvent('BOOKMARK_UPDATED', () => {
      setRecentBookmarks(getBookmarks());
    });
    const unsubApkBus = subscribeBrowserEvent('APK_UPDATE_AVAILABLE', (payload) => {
      setApkStatus((prev) => ({
        ...(prev || {}),
        version: payload.version,
        versionCode: payload.versionCode,
        directApkUrl: payload.directApkUrl,
      }));
    });
    return () => {
      unsubScratchpad();
      unsubAdblock();
      unsubBookmarks();
      unsubShortcutsBus();
      unsubBookmarksBus();
      unsubApkBus();
      window.removeEventListener('omarvio-shortcuts-updated', handleShortcutsUpdated);
    };
  }, []);

  // Search Engine Selector State
  const [isEngineModalOpen, setIsEngineModalOpen] = useState(false);
  const [currentEngineId, setCurrentEngineId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('omarvio_search_engine') || 'omarvio';
      if (saved === 'firefox' || saved === 'mozilla') {
        localStorage.setItem('omarvio_search_engine', 'omarvio');
        return 'omarvio';
      }
      return saved;
    }
    return 'omarvio';
  });

  // User Customizable Shortcuts State (automatically migrates deprecated entries)
  const [shortcuts, setShortcuts] = useState<CustomShortcut[]>(() => {
    const migrateList = (list: CustomShortcut[]) => {
      const hasStore = list.some(
        (s) => s && (s.id === 'omarvio-store' || s.url?.toLowerCase().includes('omarvio-app.pages.dev'))
      );
      return list.map((s) => {
        if (s && (s.id === 'firefox' || s.name?.toLowerCase() === 'firefox')) {
          return {
            id: 'github',
            name: 'GitHub',
            url: 'https://github.com',
            colorBg: 'bg-slate-900',
            textColor: 'text-white',
            letter: 'GH',
          };
        }
        if (
          !hasStore &&
          s &&
          (s.id === 'bing' || s.name?.toLowerCase() === 'bing') &&
          s.url?.toLowerCase().includes('bing.com')
        ) {
          return {
            id: 'omarvio-store',
            name: 'App Store',
            url: 'https://omarvio-app.pages.dev',
            colorBg: 'bg-white',
            textColor: 'text-[#0284C7]',
            letter: 'OS',
          };
        }
        return s;
      });
    };

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('omarvio_shortcuts_v5');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length >= 8) {
            return migrateList(parsed);
          }
        }
        // If older storage exists, merge custom additions with the 8 core defaults
        const oldSaved = localStorage.getItem('omarvio_custom_shortcuts');
        if (oldSaved) {
          const oldParsed = JSON.parse(oldSaved);
          if (Array.isArray(oldParsed)) {
            const defaultIds = new Set(DEFAULT_SHORTCUTS.map((s) => s.id));
            const customOnly = oldParsed.filter(
              (s: any) => s && s.id && !defaultIds.has(s.id) && s.id.startsWith('shortcut-')
            );
            return migrateList([...DEFAULT_SHORTCUTS, ...customOnly]);
          }
        }
      } catch {}
    }
    return DEFAULT_SHORTCUTS;
  });

  // Add Shortcut Dialog Modal State
  const [isAddShortcutOpen, setIsAddShortcutOpen] = useState(false);
  const [newShortcutName, setNewShortcutName] = useState('');
  const [newShortcutUrl, setNewShortcutUrl] = useState('');
  const [isManageShortcuts, setIsManageShortcuts] = useState(false);

  useBackLayer(isEngineModalOpen, () => setIsEngineModalOpen(false), 'home-engine-modal');
  useBackLayer(isAddShortcutOpen, () => setIsAddShortcutOpen(false), 'home-add-shortcut');
  useBackLayer(isManageShortcuts, () => setIsManageShortcuts(false), 'home-manage-shortcuts');
  useBackLayer(
    isSearchFocused && homeSuggestions.length > 0,
    () => {
      setIsSearchFocused(false);
      searchInputRef.current?.blur();
    },
    'home-search-suggestions'
  );

  // Always-on Live Search Suggestions (instant local + debounced live web autocomplete)
  useEffect(() => {
    if (!isSearchFocused) return;
    const trimmed = homeQuery.trim();
    const local = getInstantLocalSuggestions(trimmed, {
      includeDirectQuery: trimmed.length > 0,
      includeEmptyTrending: trimmed.length === 0,
      maxItems: 6,
    });
    setHomeSuggestions(local);

    if (trimmed.length < 1) {
      suggestAbortRef.current?.abort();
      return;
    }

    const seq = ++suggestSeqRef.current;
    const timer = window.setTimeout(() => {
      suggestAbortRef.current?.abort();
      const ctrl = new AbortController();
      suggestAbortRef.current = ctrl;

      fetchLiveWebSuggestions(trimmed, ctrl.signal).then((liveList) => {
        if (ctrl.signal.aborted || seq !== suggestSeqRef.current) return;
        setHomeSuggestions(mergeLocalAndLiveSuggestions(local, liveList, 8));
      });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      suggestAbortRef.current?.abort();
    };
  }, [homeQuery, isSearchFocused]);

  // Persist shortcuts
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('omarvio_shortcuts_v5', JSON.stringify(shortcuts));
      localStorage.setItem('omarvio_custom_shortcuts', JSON.stringify(shortcuts));
    }
  }, [shortcuts]);

  const activeEngine =
    SEARCH_ENGINES.find((e) => e.id === currentEngineId) || SEARCH_ENGINES[0];

  const handleSelectEngine = (engineId: string) => {
    setCurrentEngineId(engineId);
    syncSearchEngineWithAndroid(engineId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('omarvio_search_engine', engineId);
    }
  };

  const handleAddShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShortcutName.trim() || !newShortcutUrl.trim()) return;

    let finalUrl = newShortcutUrl.trim();
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = `https://${finalUrl}`;
    }

    const colors = [
      'bg-indigo-600',
      'bg-emerald-600',
      'bg-blue-600',
      'bg-rose-600',
      'bg-amber-600',
      'bg-teal-600',
      'bg-purple-600',
    ];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const letter = newShortcutName.trim().charAt(0).toUpperCase();

    const newEntry: CustomShortcut = {
      id: `shortcut-${Date.now()}`,
      name: newShortcutName.trim(),
      url: finalUrl,
      colorBg: randomColor,
      textColor: 'text-white',
      letter,
    };

    setShortcuts((prev) => {
      const next = [...prev, newEntry];
      emitBrowserEvent('SHORTCUTS_UPDATED', { count: next.length, latestUrl: finalUrl });
      return next;
    });
    setNewShortcutName('');
    setNewShortcutUrl('');
    setIsAddShortcutOpen(false);
  };

  const handleDeleteShortcut = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShortcuts((prev) => {
      const next = prev.filter((s) => s.id !== id);
      emitBrowserEvent('SHORTCUTS_UPDATED', { count: next.length });
      return next;
    });
  };

  // Web Speech API Voice Search
  const toggleVoiceSearch = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsListening(false);
      setSpeechFeedback(null);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechFeedback(moduleTx('Voice search unsupported', 'ভয়েস সার্চ সমর্থিত নয়'));
      setTimeout(() => setSpeechFeedback(null), 2500);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      const localeMap: Record<string, string> = {
        en: 'en-US',
        bn: 'bn-BD',
        hi: 'hi-IN',
        ar: 'ar-SA',
        es: 'es-ES',
        fr: 'fr-FR',
        pt: 'pt-BR',
        de: 'de-DE',
        zh: 'zh-CN',
        ja: 'ja-JP',
        ko: 'ko-KR',
        ru: 'ru-RU',
        tr: 'tr-TR',
        id: 'id-ID',
        ur: 'ur-PK',
        it: 'it-IT',
        vi: 'vi-VN',
        th: 'th-TH',
        nl: 'nl-NL',
        pl: 'pl-PL',
      };
      const activeLocale = getLanguage();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = localeMap[activeLocale] || 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechFeedback(
          moduleTx('Listening... Speak now', 'কথা বলুন (বাংলা বা ইংরেজি)...')
        );
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setHomeQuery(transcript);
          setIsListening(false);
          setSpeechFeedback(null);
          // Navigate with query to the active engine
          onNavigate(getSanitizedSearchUrl(transcript, currentEngineId));
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        setSpeechFeedback(
          moduleTx('Voice not detected. Please try again.', 'ভয়েস শনাক্ত হয়নি। পুনরায় চেষ্টা করুন।')
        );
        setTimeout(() => setSpeechFeedback(null), 2500);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechFeedback(moduleTx('Microphone unavailable.', 'মাইক্রোফোন পাওয়া যায়নি।'));
      setTimeout(() => setSpeechFeedback(null), 2500);
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = homeQuery.trim();
    if (!q) return;

    // Direct URL check
    if (
      q.startsWith('http://') ||
      q.startsWith('https://') ||
      (q.includes('.') && !q.includes(' ') && !q.startsWith('?'))
    ) {
      const targetUrl = q.startsWith('http://') || q.startsWith('https://') ? q : `https://${q}`;
      onNavigate(targetUrl);
      return;
    }

    onNavigate(getSanitizedSearchUrl(q, currentEngineId));
  };

  const getPlaceholderText = () => {
    if (lang !== 'en' && lang !== 'bn') {
      return t('searchPlaceholder');
    }
    const useBn = lang === 'bn';
    switch (currentEngineId) {
      case 'omarvio':
      case 'smart':
        return useBn
          ? 'OMARVIO সার্চ বা ওয়েব ঠিকানা লিখুন...'
          : 'Search with OMARVIO or enter URL...';
      case 'brave':
        return useBn ? 'Brave Search বা URL লিখুন...' : 'Search Brave or enter URL...';
      case 'duckduckgo':
        return useBn ? 'DuckDuckGo প্রাইভেট সার্চ...' : 'Search privately with DuckDuckGo...';
      case 'qwant':
        return useBn ? 'Qwant দিয়ে সার্চ করুন...' : 'Search privately with Qwant...';
      case 'bing':
        return useBn ? 'Bing সার্চ বা URL লিখুন...' : 'Search Bing or enter URL...';
      case 'startpage':
        return useBn ? 'Startpage প্রাইভেট সার্চ...' : 'Search privately with Startpage...';
      case 'ecosia':
        return useBn ? 'Ecosia দিয়ে সার্চ করুন...' : 'Search eco-friendly with Ecosia...';
      case 'google':
      default:
        return useBn
          ? 'গুগলে সার্চ বা ওয়েব ঠিকানা লিখুন...'
          : 'Search Google or enter website URL...';
    }
  };

  const activeTrendingQueries = TRENDING_QUERY_SETS[trendingSetIndex % TRENDING_QUERY_SETS.length];
  const visibleBookmarks = recentBookmarks.slice(0, 4);
  const activeScratchNote =
    scratchNotes.find((n) => n.id === activeScratchNoteId) || scratchNotes[0];
  const scratchStats = getScratchpadStats(activeScratchNote?.content || '');

  const handleCopyHomeScratchpad = async () => {
    if (!activeScratchNote) return;
    const text = activeScratchNote.title.trim()
      ? `${activeScratchNote.title.trim()}\n\n${activeScratchNote.content}`
      : activeScratchNote.content;
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setScratchCopied(true);
      window.setTimeout(() => setScratchCopied(false), 1800);
    } catch {}
  };

  const handleInsertHomeScratchTime = () => {
    if (!activeScratchNote) return;
    const stamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const el = scratchTextareaRef.current;
    const prev = activeScratchNote.content;
    if (!el) {
      const prefix = prev && !prev.endsWith('\n') && !prev.endsWith(' ') ? ' ' : '';
      updateScratchpadNote(activeScratchNote.id, { content: `${prev}${prefix}[${stamp}] ` });
      return;
    }
    const start = el.selectionStart ?? prev.length;
    const end = el.selectionEnd ?? prev.length;
    const before = prev.slice(0, start);
    const after = prev.slice(end);
    const needsSpace = before.length > 0 && !before.endsWith('\n') && !before.endsWith(' ');
    const snippet = `${needsSpace ? ' ' : ''}[${stamp}] `;
    updateScratchpadNote(activeScratchNote.id, { content: `${before}${snippet}${after}` });
    window.requestAnimationFrame(() => {
      if (!scratchTextareaRef.current) return;
      const pos = before.length + snippet.length;
      scratchTextareaRef.current.focus();
      scratchTextareaRef.current.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-gradient-to-b from-slate-50 via-white to-slate-100 dark:from-[#0b1021] dark:via-[#080d1a] dark:to-[#04060d] [.omarvio-oled_&]:from-black [.omarvio-oled_&]:via-black [.omarvio-oled_&]:to-black text-slate-900 dark:text-white scrollbar-none touch-manipulation transition-colors">
      <div className="relative w-full min-h-full flex flex-col items-center justify-start px-4 pt-6 sm:pt-10 pb-20 max-w-lg md:max-w-3xl mx-auto">
        {/* Glow ambient background sphere */}
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-72 h-72 bg-blue-500/10 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none -z-0" />

        {/* Short plain-language transparency notice for Web/PWA visitors only */}
        {typeof window !== 'undefined' &&
          !(window as any).OmarvioDesktop &&
          !window.location.search.includes('androidShell=1') &&
          !window.location.href.startsWith('https://appassets.androidplatform.net') && (
            <div className="w-full max-w-lg mb-4 relative z-10 rounded-xl border border-cyan-200/80 dark:border-cyan-500/30 bg-cyan-50/85 dark:bg-cyan-950/35 px-3 py-2 text-center text-[11px] leading-snug text-slate-700 dark:text-cyan-100/90">
              {tx(
                'Web version runs strictly as static files — no central server, no database, no admin panel, and no personal data is sent to us. For 100% privacy shields, download the Android APK or Windows/Linux app.',
                'ওয়েব ভার্সন শুধু স্ট্যাটিক ফাইল হিসেবে চলে — কোনো সেন্ট্রাল সার্ভার, ডেটাবেস বা অ্যাডমিন প্যানেল নেই; আমাদের কাছে কোনো ডেটা যায় না। ১০০% প্রাইভেসির জন্য Android APK বা Windows/Linux অ্যাপ ব্যবহার করুন।'
              )}
            </div>
          )}

        {/* ============================================================== */}
        {/* 1. CLEAN SLEEK BRANDING                                        */}
        {/* ============================================================== */}
        <div className="flex flex-col items-center mb-6 relative z-10 text-center select-none max-w-lg w-full">
          <div className="w-28 h-28 sm:w-32 sm:h-32 aspect-square rounded-[26px] bg-white p-0 ring-2 ring-white/95 shadow-xl dark:shadow-2xl dark:shadow-cyan-950/60 mb-3 flex items-center justify-center overflow-hidden">
            <img
              src="./assets/omarvio-browser-profile.png"
              alt="OMARVIO BROWSER Logo"
              decoding="sync"
              fetchPriority="high"
              className="w-full h-full object-contain scale-[1.03]"
            />
          </div>
          <h1 className="mb-1 flex items-center justify-center">
            <OmarvioWordmark size="lg" />
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-cyan-700 dark:text-cyan-200/95 tracking-wide">
            {t('slogan')}
          </p>
        </div>

        {/* ============================================================== */}
        {/* 2. UNIFIED SMART OMNIBOX WITH ENGINE PICKER                   */}
        {/* ============================================================== */}
        <div className="w-full max-w-lg relative z-30 mb-3">
          <form
            onSubmit={(e) => {
              setIsSearchFocused(false);
              handleSearchSubmit(e);
            }}
            className="w-full h-13 sm:h-14 rounded-2xl bg-white text-slate-800 px-3.5 py-2 flex items-center justify-between shadow-2xl hover:shadow-cyan-500/20 transition-all touch-manipulation border border-slate-200"
          >
            {/* Left: Interactive Engine Picker Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSearchFocused(false);
                setIsEngineModalOpen(true);
              }}
              title={tx(
                `Active search engine: ${activeEngine.name} (Click to change)`,
                `বর্তমান সার্চ ইঞ্জিন: ${activeEngine.name} (ক্লিক করে পরিবর্তন করুন)`
              )}
              className="flex items-center gap-1 p-1 rounded-xl hover:bg-slate-100 transition-colors mr-1 cursor-pointer shrink-0"
            >
              <div className="scale-90">{activeEngine.logo}</div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {/* Search Input */}
            <div className="flex-1 min-w-0 pr-1">
              <input
                ref={searchInputRef}
                type="text"
                value={homeQuery}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setIsSearchFocused(false), 180);
                }}
                onChange={(e) => {
                  setHomeQuery(e.target.value);
                  if (!isSearchFocused) setIsSearchFocused(true);
                }}
                placeholder={getPlaceholderText()}
                autoComplete="off"
                className="w-full bg-transparent text-sm text-slate-800 placeholder-slate-400 focus:outline-none font-medium truncate"
              />
            </div>

            {/* Right Action Icons: Clear, Search, Mic, Lens, Submit */}
            <div className="flex items-center gap-1 shrink-0">
              {homeQuery && (
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setHomeQuery('');
                    searchInputRef.current?.focus();
                  }}
                  title={tx('Clear', 'মুছুন')}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer touch-manipulation"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {/* Search Icon */}
              <button
                type="button"
                onClick={() => {
                  setIsSearchFocused(false);
                  handleSearchSubmit();
                }}
                title={t('searchBtn')}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Mic Voice Search */}
              <button
                type="button"
                onClick={toggleVoiceSearch}
                title={tx('Voice Search', 'ভয়েস সার্চ')}
                className={`p-1.5 rounded-xl hover:bg-slate-100 transition-colors ${
                  isListening ? 'text-rose-600 animate-pulse bg-rose-50' : 'text-slate-500'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {/* Lens Camera */}
              {onOpenLens && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSearchFocused(false);
                    onOpenLens();
                  }}
                  title={t('lensScan')}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-cyan-600 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                </button>
              )}

              {/* Submit Arrow */}
              <button
                type="submit"
                title={t('searchBtn')}
                className="w-8 h-8 rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-colors shadow-sm ml-0.5 active:scale-95 cursor-pointer shrink-0"
              >
                <ModernSendIcon className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Always-On Live Autocomplete Suggestions Dropdown */}
          {isSearchFocused && homeSuggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-white/95 dark:bg-[#11182c]/95 [.omarvio-oled_&]:bg-black/95 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md divide-y divide-slate-200/70 dark:divide-slate-800/70 max-h-72 overflow-y-auto z-50">
              {homeSuggestions.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => {
                    setIsSearchFocused(false);
                    if (item.url) {
                      onNavigate(item.url);
                    } else {
                      setHomeQuery(item.text);
                      onNavigate(getSanitizedSearchUrl(item.text, currentEngineId));
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsSearchFocused(false);
                      if (item.url) {
                        onNavigate(item.url);
                      } else {
                        setHomeQuery(item.text);
                        onNavigate(getSanitizedSearchUrl(item.text, currentEngineId));
                      }
                    }
                  }}
                  className="flex items-center justify-between min-h-[46px] px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/80 active:bg-slate-200 dark:active:bg-slate-800 transition-colors cursor-pointer touch-manipulation"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {item.source === 'history' ? (
                      <HistoryIcon className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : item.source === 'bookmark' ? (
                      <Bookmark className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                    ) : item.source === 'url' ? (
                      <Globe className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    ) : item.source === 'trending' ? (
                      <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Search className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 text-left">
                      <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.text}
                      </p>
                      {item.subtext && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {item.subtext}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setHomeQuery(item.url || item.text);
                      searchInputRef.current?.focus();
                    }}
                    title={tx('Fill search box', 'সার্চ বারে বসান')}
                    className="min-w-[38px] min-h-[38px] rounded-xl text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-200 dark:hover:bg-slate-700/60 flex items-center justify-center transition-colors shrink-0 ml-1 cursor-pointer touch-manipulation"
                  >
                    <ArrowUpLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Voice Feedback Tooltip */}
        {speechFeedback && (
          <div className="mb-3 px-4 py-1.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/90 border border-cyan-300 dark:border-cyan-400/50 text-cyan-800 dark:text-cyan-200 text-xs font-semibold shadow-lg animate-fadeIn z-20">
            {speechFeedback}
          </div>
        )}

        {/* ============================================================== */}
        {/* 3. TWO ACTION BUTTONS: AI Mode & Incognito                     */}
        {/* ============================================================== */}
        <div className="w-full max-w-lg flex items-center justify-center gap-2.5 mb-6 relative z-10">
          <button
            type="button"
            onClick={onOpenAIMode}
            className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-white dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white active:scale-97 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer border border-slate-200 dark:border-slate-700/60"
          >
            <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span className="text-xs font-semibold whitespace-nowrap">{t('aiMode')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenIncognitoTab?.()}
            className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-white dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white active:scale-97 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer border border-slate-200 dark:border-slate-700/60"
          >
            <Ghost className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span className="text-xs font-semibold whitespace-nowrap">{t('incognito')}</span>
          </button>
        </div>

        {/* ============================================================== */}
        {/* 4. MODERN SQUIRCLE 4-COLUMN SHORTCUTS GRID                     */}
        {/* ============================================================== */}
        <div className="w-full mb-6 relative z-10">
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('topSites')}
            </span>
            <button
              type="button"
              onClick={() => setIsManageShortcuts(!isManageShortcuts)}
              className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {isManageShortcuts ? t('done') : t('edit')}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-y-4 gap-x-2">
            {shortcuts.map((item) => {
              const displayName = item.id === 'prothomalo' ? tx('Prothom Alo', 'প্রথম আলো') : item.name;
              const targetShortcutUrl =
                item.id === 'wikipedia'
                  ? lang === 'bn'
                    ? 'https://bn.m.wikipedia.org'
                    : 'https://en.m.wikipedia.org'
                  : item.url;
              return (
                <div
                  key={item.id}
                  className="relative flex flex-col items-center gap-1.5 group select-none"
                >
                  {/* Delete button in edit mode */}
                  {isManageShortcuts && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteShortcut(item.id, e)}
                      title={tx('Remove shortcut', 'শর্টকাট মুছুন')}
                      className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-lg active:scale-90"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  <button
                    type="button"
                    onPointerEnter={() => preconnectOnIntent(targetShortcutUrl)}
                    onTouchStart={() => preconnectOnIntent(targetShortcutUrl)}
                    onClick={() => onNavigate(targetShortcutUrl)}
                    className="w-13 h-13 rounded-2xl bg-white dark:bg-[#1b2234] hover:bg-slate-100 dark:hover:bg-[#222b42] border border-slate-200 dark:border-slate-700/60 hover:border-cyan-500/60 flex items-center justify-center text-slate-900 dark:text-white shadow-sm dark:shadow-md group-hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <div className={`w-10 h-10 rounded-xl ${item.colorBg} flex items-center justify-center font-bold text-base shadow-sm ${item.textColor || 'text-white'}`}>
                      {renderShortcutIcon(item)}
                    </div>
                  </button>
                  <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 group-hover:text-slate-950 dark:group-hover:text-white truncate max-w-[68px] text-center">
                    {displayName}
                  </span>
                </div>
              );
            })}

            {/* '+' Add Shortcut Tile */}
            <div className="flex flex-col items-center gap-1.5 select-none">
              <button
                type="button"
                onClick={() => setIsAddShortcutOpen(true)}
                title={tx('Add shortcut', 'নতুন শর্টকাট যোগ করুন')}
                className="w-13 h-13 rounded-2xl border-2 border-dashed border-cyan-500/50 bg-cyan-50 dark:bg-cyan-950/20 hover:bg-cyan-100 dark:hover:bg-cyan-900/30 flex items-center justify-center text-cyan-700 dark:text-cyan-300 hover:text-cyan-900 dark:hover:text-white transition-all active:scale-95 cursor-pointer shadow-sm"
              >
                <Plus className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              </button>
              <span className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300 text-center">
                {t('add')}
              </span>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 4A. INSTANT QUICK SCRATCHPAD (ON-DEVICE, ZERO TELEMETRY)       */}
        {/* ============================================================== */}
        {activeScratchNote && (
          <section
            className="w-full mb-6 relative z-10"
            aria-label={tx('Quick Scratchpad', 'কুইক স্ক্র্যাচপ্যাড')}
          >
            <div className="rounded-2xl bg-white dark:bg-slate-900/65 [.omarvio-oled_&]:bg-[#080a0f] border border-slate-200 dark:border-slate-800/90 overflow-hidden shadow-sm">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800/80">
                <div className="flex items-center gap-2.5 min-w-0">
                  <NotebookPen className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide truncate">
                      {tx('Quick Scratchpad', 'কুইক স্ক্র্যাচপ্যাড')}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {formatScratchpadSavedTime(activeScratchNote.updatedAt, tx)} ·{' '}
                      {scratchStats.words}{' '}
                      {scratchStats.words === 1 ? tx('word', 'শব্দ') : tx('words', 'শব্দ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {scratchNotes.length > 1 && (
                    <select
                      aria-label={tx('Select note', 'নোট নির্বাচন করুন')}
                      value={activeScratchNote.id}
                      onChange={(e) => {
                        setScratchUndo(null);
                        setActiveScratchpadNoteId(e.target.value);
                        setActiveScratchNoteId(e.target.value);
                      }}
                      className="h-8 max-w-[130px] px-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                    >
                      {scratchNotes.map((note) => (
                        <option key={note.id} value={note.id}>
                          {deriveScratchpadLabel(note, tx('Quick Note', 'দ্রুত নোট'))}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setScratchUndo(null);
                      const { created } = createScratchpadNote();
                      setActiveScratchNoteId(created.id);
                      window.requestAnimationFrame(() => scratchTextareaRef.current?.focus());
                    }}
                    title={tx('New scratchpad note', 'নতুন নোট তৈরি করুন')}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                    <span>{tx('New', 'নতুন')}</span>
                  </button>

                  {onOpenScratchpadSidebar && (
                    <button
                      type="button"
                      onClick={onOpenScratchpadSidebar}
                      title={tx('Open in browser sidebar', 'সাইডবারে খুলুন')}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 border border-cyan-200 dark:border-cyan-500/30 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{tx('Sidebar', 'সাইডবার')}</span>
                    </button>
                  )}
                </div>
              </div>

              {scratchUndo && (
                <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-500/30 flex items-center justify-between gap-2 text-xs">
                  <span className="text-amber-800 dark:text-amber-200">
                    {tx('Note cleared.', 'নোট মুছে ফেলা হয়েছে।')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      updateScratchpadNote(scratchUndo.noteId, {
                        title: scratchUndo.title,
                        content: scratchUndo.content,
                      });
                      setScratchUndo(null);
                      scratchTextareaRef.current?.focus();
                    }}
                    className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{tx('Undo', 'ফিরিয়ে আনুন')}</span>
                  </button>
                </div>
              )}

              {/* Instant Note Input */}
              <div className="px-4 pt-2.5 pb-1">
                <input
                  type="text"
                  value={activeScratchNote.title}
                  onChange={(e) =>
                    updateScratchpadNote(activeScratchNote.id, { title: e.target.value })
                  }
                  placeholder={tx('Optional title...', 'শিরোনাম (ঐচ্ছিক)...')}
                  maxLength={120}
                  className="w-full bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none pb-1.5 border-b border-slate-100 dark:border-slate-800/70"
                />
                <textarea
                  ref={scratchTextareaRef}
                  rows={4}
                  value={activeScratchNote.content}
                  onChange={(e) => {
                    if (scratchUndo) setScratchUndo(null);
                    updateScratchpadNote(activeScratchNote.id, { content: e.target.value });
                  }}
                  placeholder={tx(
                    'Type a quick note, link, or reminder right here... Auto-saved on your device.',
                    'যেকোনো নোট, লিংক বা রিমাইন্ডার এখানেই লিখে রাখুন... স্বয়ংক্রিয়ভাবে ডিভাইসে সেভ হবে।'
                  )}
                  className="w-full pt-2 pb-1 resize-y min-h-[96px] max-h-[240px] bg-transparent text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none select-text"
                />
              </div>

              {/* Compact Bottom Toolbar */}
              <div className="px-4 py-2 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleInsertHomeScratchTime}
                    title={tx('Insert current time', 'সময় যোগ করুন')}
                    className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tx('Time', 'সময়')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateScratchpadNote(activeScratchNote.id, {
                        pinned: !activeScratchNote.pinned,
                      })
                    }
                    aria-pressed={activeScratchNote.pinned}
                    title={activeScratchNote.pinned ? tx('Unpin note', 'পিন সরান') : tx('Pin note', 'পিন করুন')}
                    className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeScratchNote.pinned
                        ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{activeScratchNote.pinned ? tx('Pinned', 'পিন্ড') : tx('Pin', 'পিন')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyHomeScratchpad}
                    disabled={!activeScratchNote.content.trim() && !activeScratchNote.title.trim()}
                    title={tx('Copy note', 'কপি করুন')}
                    className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {scratchCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{scratchCopied ? tx('Copied', 'কপি হয়েছে') : tx('Copy', 'কপি')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportScratchpadNoteFile(activeScratchNote, 'txt')}
                    disabled={!activeScratchNote.content.trim() && !activeScratchNote.title.trim()}
                    title={tx('Export as .txt', '.txt ডাউনলোড')}
                    className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tx('Export', 'সেভ')}</span>
                  </button>

                  {(activeScratchNote.content || activeScratchNote.title) && (
                    <button
                      type="button"
                      onClick={() => {
                        setScratchUndo({
                          noteId: activeScratchNote.id,
                          title: activeScratchNote.title,
                          content: activeScratchNote.content,
                        });
                        updateScratchpadNote(activeScratchNote.id, { content: '', title: '' });
                      }}
                      title={tx('Clear note', 'মুছুন')}
                      className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{tx('Clear', 'মুছুন')}</span>
                    </button>
                  )}
                </div>

                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {scratchStats.chars} {tx('chars', 'অক্ষর')} · {tx('Local only', 'ডিভাইসে সংরক্ষিত')}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* 4B. TRENDING SEARCH QUERIES & RECENT BOOKMARKS                 */}
        {/* ============================================================== */}
        <section className="w-full mb-6 relative z-10" aria-label={t('trendingQueriesTitle')}>
          {/* Mobile Segmented Switcher (<md) */}
          <div className="flex md:hidden items-center gap-1 p-1 mb-3 bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveDiscoveryTab('trending')}
              className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeDiscoveryTab === 'trending'
                  ? 'bg-white dark:bg-[#1b2234] text-cyan-700 dark:text-cyan-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>{t('trending')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDiscoveryTab('bookmarks')}
              className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeDiscoveryTab === 'bookmarks'
                  ? 'bg-white dark:bg-[#1b2234] text-cyan-700 dark:text-cyan-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t('bookmarks')} ({recentBookmarks.length})
              </span>
            </button>
          </div>

          {/* Responsive Grid: Segmented single-view on mobile, 2-column split on md+ desktop */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Panel 1: Trending Search Queries */}
            <div
              className={`rounded-2xl bg-white dark:bg-slate-900/65 [.omarvio-oled_&]:bg-[#080a0f] border border-slate-200 dark:border-slate-800/90 overflow-hidden shadow-sm ${
                activeDiscoveryTab === 'trending' ? 'block' : 'hidden md:block'
              }`}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800/80">
                <div className="flex items-center gap-2 min-w-0">
                  <TrendingUp className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide truncate">
                    {t('trendingQueriesTitle')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTrendingSetIndex((prev) => prev + 1)}
                  title={t('refresh')}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-cyan-700 dark:text-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t('refresh')}</span>
                </button>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {activeTrendingQueries.map((item, idx) => {
                  const localizedQuery = lang === 'bn' ? item.queryBn : item.queryEn;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/45 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigate(getSanitizedSearchUrl(localizedQuery, currentEngineId))}
                        className="flex-1 min-w-0 min-h-[52px] px-4 py-2.5 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <span className="w-5 text-xs font-mono font-semibold text-cyan-600 dark:text-cyan-400/90 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {localizedQuery}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {tx(item.topicEn, item.topicBn)} · {activeEngine.name}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHomeQuery(localizedQuery);
                          searchInputRef.current?.focus();
                        }}
                        title={tx('Fill search box', 'সার্চ বারে বসান')}
                        className="min-w-[44px] min-h-[44px] mr-1 rounded-xl text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <ArrowUpLeft className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Panel 2: Recent Bookmarks */}
            <div
              className={`rounded-2xl bg-white dark:bg-slate-900/65 [.omarvio-oled_&]:bg-[#080a0f] border border-slate-200 dark:border-slate-800/90 overflow-hidden shadow-sm ${
                activeDiscoveryTab === 'bookmarks' ? 'block' : 'hidden md:block'
              }`}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800/80">
                <div className="flex items-center gap-2 min-w-0">
                  <Bookmark className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                  <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide truncate">
                    {t('recentBookmarksTitle')}
                  </h2>
                </div>
                {onOpenBookmarks && (
                  <button
                    type="button"
                    onClick={onOpenBookmarks}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-cyan-700 dark:text-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {t('viewAll')}
                  </button>
                )}
              </div>

              {visibleBookmarks.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    {t('noBookmarks')}
                  </p>
                  {onOpenBookmarks && (
                    <button
                      type="button"
                      onClick={onOpenBookmarks}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-cyan-700 dark:text-cyan-300 transition-colors cursor-pointer"
                    >
                      {t('openVault')}
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {visibleBookmarks.map((bm) => {
                    const host = extractBookmarkHost(bm.url);
                    return (
                      <div
                        key={bm.id}
                        className="flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/45 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onNavigate(bm.url)}
                          className="flex-1 min-w-0 min-h-[52px] px-4 py-2.5 flex items-center gap-3 text-left cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0">
                            <Globe className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {bm.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                              {host} · {formatBookmarkRelativeTime(bm.timestamp, tx)}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecentBookmarks(deleteBookmarkById(bm.id))}
                          title={tx('Remove bookmark', 'বুকমার্ক মুছুন')}
                          className="min-w-[44px] min-h-[44px] mr-1 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                          <ModernTrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 5. NATIVE ANDROID APK DOWNLOAD HUB (Hidden inside Android APK) */}
        {/* ============================================================== */}
        {!isAndroidNativeShell() && (
          <div className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900/60 [.omarvio-oled_&]:bg-[#080a0f] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 mb-4 relative z-10 shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <ModernDownloadIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm truncate">
                  {t('appDownloadTitle')}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  v{apkStatus?.version || OMARVIO_APP_VERSION} ·{' '}
                  {tx(
                    'Install Native App for 100% direct network/DoH shields · Web is preview & tools',
                    '১০০% ডাইরেক্ট শিল্ড ও DoH পেতে নেটিভ অ্যাপ নিন · ওয়েব হলো প্রিভিউ ও টুলস'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={apkStatus?.directApkUrl || OMARVIO_PUBLIC_APK_URL}
                download="omarvio-browser.apk"
                onClick={() => void recordTelemetryEvent('apk_download', 'home_apk')}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <ModernDownloadIcon className="w-3.5 h-3.5" />
                <span>APK</span>
              </a>
              <a
                href={`https://github.com/${OMARVIO_PUBLIC_DESKTOP_REPO}/releases/latest`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void recordTelemetryEvent('apk_download', 'home_desktop')}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-cyan-700 dark:text-cyan-200 font-semibold text-xs flex items-center gap-1 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                title={tx('Download Windows (.exe) & Linux (.AppImage / .deb)', 'Windows (.exe) ও Linux (.AppImage / .deb) ডাউনলোড করুন')}
              >
                <ModernDownloadIcon className="w-3.5 h-3.5" />
                <span>PC / Linux</span>
              </a>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 6. PROMINENT SLOGAN + TRUST BADGE & GUIDE/PRIVACY/TERMS LINKS  */}
        {/* ============================================================== */}
        <div className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900/55 [.omarvio-oled_&]:bg-[#080a0f] border border-cyan-500/25 flex flex-col items-center justify-center gap-2 text-center select-none relative z-10 shadow-sm">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <ModernShieldIcon className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span>{t('shieldTagline')}</span>
            </span>
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-cyan-700 dark:text-cyan-200">
              {t('slogan')}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <a href="./guide.html" className="text-cyan-700 dark:text-cyan-300/90 hover:text-cyan-600 dark:hover:text-cyan-200 hover:underline font-medium">
              {t('userGuideLink')}
            </a>
            <a href="./privacy.html" className="text-cyan-700 dark:text-cyan-300/90 hover:text-cyan-600 dark:hover:text-cyan-200 hover:underline font-medium">
              {t('privacyLink')}
            </a>
            <a href="./terms.html" className="text-cyan-700 dark:text-cyan-300/90 hover:text-cyan-600 dark:hover:text-cyan-200 hover:underline font-medium">
              {t('termsLink')}
            </a>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-0.5">
            <span>
              {tx('Session Blocked:', 'সেশন ব্লকড:')}{' '}
              <strong className="font-mono text-cyan-700 dark:text-cyan-300">
                {adblockStats.trackersBlocked + adblockStats.adsDestroyed}
              </strong>
            </span>
            {publicServerStats && (
              <>
                <span>·</span>
                <span>
                  {tx('Local Opens:', 'লোকাল ওপেন:')}{' '}
                  <strong className="font-mono text-emerald-700 dark:text-emerald-300">
                    {publicServerStats.homeOpens}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  {tx('Installer Taps:', 'ডাউনলোড ট্যাপ:')}{' '}
                  <strong className="font-mono text-blue-700 dark:text-blue-300">
                    {publicServerStats.apkDownloads}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* BRAVE SEARCH ENGINE SELECTOR MODAL                             */}
      {/* ============================================================== */}
      <SearchEngineSelectorModal
        isOpen={isEngineModalOpen}
        currentEngine={currentEngineId}
        onSelectEngine={handleSelectEngine}
        onClose={() => setIsEngineModalOpen(false)}
      />

      {/* ============================================================== */}
      {/* ADD CUSTOM SHORTCUT DIALOG                                     */}
      {/* ============================================================== */}
      {isAddShortcutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-sm animate-fadeIn"
          onClick={() => setIsAddShortcutOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#1c1d24] rounded-3xl border border-slate-200 dark:border-neutral-700 p-5 shadow-2xl animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200 dark:border-neutral-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>{tx('Add New Shortcut', 'নতুন শর্টকাট যোগ করুন')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddShortcutOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddShortcut} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tx('Site Name', 'সাইটের নাম')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={tx('e.g. Wikipedia, GitHub', 'যেমন: প্রথম আলো, GitHub')}
                  value={newShortcutName}
                  onChange={(e) => setNewShortcutName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-neutral-900 border border-slate-300 dark:border-neutral-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tx('Web Address (URL)', 'ওয়েব অ্যাড্রেস (URL)')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={tx('e.g. wikipedia.org or https://...', 'যেমন: prothomalo.com বা https://...')}
                  value={newShortcutUrl}
                  onChange={(e) => setNewShortcutUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-neutral-900 border border-slate-300 dark:border-neutral-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddShortcutOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 shadow-md transition-colors cursor-pointer"
                >
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {WebHubShowcase ? (
        <React.Suspense fallback={null}>
          <WebHubShowcase />
        </React.Suspense>
      ) : null}
    </div>
  );
};
