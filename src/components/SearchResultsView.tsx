/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * OMARVIO BROWSER - Module M2 Own Ad-Free Search Results Engine
 * Native high-speed, ad-free web results from user-selected engine (Google, DuckDuckGo, Brave, Bing)
 * Categorized Search System (Google-Style):
 * - All (সব)
 * - Images (ছবি) with Responsive Grid, Lightbox Preview, and Direct In-App Download
 * - Docs (ডকুমেন্ট) with PDF/DOCX badging, Smart Reader, and Direct Download
 * - Videos (ভিডিও) with Thumbnails & In-App Zero-Ad Theater Player
 * - News (সংবাদ), Wiki (উইকিপিডিয়া), Tech (টেক)
 * 100% Ad-Free, Zero Tracker Injection, Sub-100ms Skeleton Feedback.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ExternalLink,
  BookOpen,
  Globe,
  ArrowRight,
  RefreshCw,
  Share2,
  Newspaper,
  BookMarked,
  Code2,
  Video,
  CheckCircle2,
  ChevronDown,
  Image as ImageIcon,
  FileText,
  X,
  Play,
  Maximize2,
  FileDown,
  Sparkles,
  Bot,
  ChevronUp,
  AlertCircle,
  Bookmark,
  History as HistoryIcon,
  ArrowUpLeft,
  TrendingUp,
} from 'lucide-react';
import { SearchKnowledgeSummary, SearchResponse, SearchResultItem } from '../engine/search/types';
import { SEARCH_ENGINES, SearchEngineOption, SearchEngineSelectorModal } from './SearchEngineSelectorModal';
import { downloadFileInApp } from '../engine/inAppDownloader';
import { ModernDownloadIcon, ModernShieldIcon } from './icons/ModernIcons';
import { runOmarvioAiChat, getSavedAiSettings } from '../engine/aiClient';
import { getSanitizedSearchUrl } from '../engine/adblocker';
import { executeClientParallelSearch } from '../engine/search/clientParallelSearch';
import { isAndroidNativeShell, isDesktopNativeShell } from '../engine/nativeBridge';
import { tx as moduleTx, useLanguage } from '../engine/i18n';
import { useBackLayer } from '../engine/browserHistory';
import {
  UnifiedSuggestion,
  getInstantLocalSuggestions,
  fetchLiveWebSuggestions,
  mergeLocalAndLiveSuggestions,
} from '../engine/search/suggestions';

interface SearchResultsViewProps {
  query: string;
  initialEngine?: string;
  onNavigate: (url: string) => void;
  onOpenReaderMode?: (title: string, url: string, content: string) => void;
  onShare?: (title: string, url: string) => void;
}

type SearchCategory = 'all' | 'image' | 'doc' | 'video' | 'news' | 'wiki' | 'tech';

function cleanQueryTerm(raw: string): string {
  if (!raw) return '';
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const u = new URL(raw);
      const q =
        u.searchParams.get('smartSearch') ||
        u.searchParams.get('q') ||
        u.searchParams.get('query') ||
        u.searchParams.get('p');
      if (q) return q.trim();
    }
  } catch {}
  const stripped = raw.replace(/^search:(omarvio:|smart:|ai:)?/i, '').trim();
  try {
    return decodeURIComponent(stripped);
  } catch {
    return stripped;
  }
}

function getOfficialEngineUrl(engineId: string, q: string, isRaw = false): string {
  const encoded = encodeURIComponent(q.trim());
  const rawSuffix = isRaw ? '&raw=1' : '';
  switch (engineId) {
    case 'google':
      return `https://www.google.com/search?q=${encoded}${rawSuffix}`;
    case 'duckduckgo':
      return `https://duckduckgo.com/?q=${encoded}${rawSuffix}`;
    case 'brave':
      return `https://search.brave.com/search?q=${encoded}${rawSuffix}`;
    case 'bing':
      return `https://www.bing.com/search?q=${encoded}${rawSuffix}`;
    case 'startpage':
      return `https://www.startpage.com/sp/search?query=${encoded}${rawSuffix}`;
    case 'ecosia':
      return `https://www.ecosia.org/search?q=${encoded}${rawSuffix}`;
    default:
      return `https://www.google.com/search?q=${encoded}${rawSuffix}`;
  }
}

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  query,
  initialEngine,
  onNavigate,
  onOpenReaderMode,
  onShare,
}) => {
  const { lang, t, tx } = useLanguage();
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [extraCategoryResults, setExtraCategoryResults] = useState<SearchResultItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [isEngineModalOpen, setIsEngineModalOpen] = useState(false);

  // Verified Knowledge Summary & Multi-Source Telemetry Metadata
  const [knowledgeSummary, setKnowledgeSummary] = useState<SearchKnowledgeSummary | null>(null);
  const [searchMeta, setSearchMeta] = useState<SearchResponse['meta'] | null>(null);

  // Modal Lightbox state for images
  const [previewImage, setPreviewImage] = useState<SearchResultItem | null>(null);

  // In-app Video Theater player state
  const [theaterVideo, setTheaterVideo] = useState<{ id: string; title: string; url: string } | null>(null);

  useBackLayer(isEngineModalOpen, () => setIsEngineModalOpen(false), 'search-engine-modal');
  useBackLayer(Boolean(previewImage), () => setPreviewImage(null), 'search-image-lightbox');
  useBackLayer(Boolean(theaterVideo), () => setTheaterVideo(null), 'search-video-theater');

  // Live Gemini AI Search Summary state (explicitly skipped when using OMARVIO Smart Search)
  const [aiSummary, setAiSummary] = useState<string>('');
  const [aiSummaryModel, setAiSummaryModel] = useState<string>('');
  const [aiSummaryLoading, setAiSummaryLoading] = useState<boolean>(false);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);
  const [aiSummaryCollapsed, setAiSummaryCollapsed] = useState<boolean>(false);
  const [aiSummaryNonce, setAiSummaryNonce] = useState<number>(0);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const [currentEngineId, setCurrentEngineId] = useState<string>(() => {
    if (initialEngine && SEARCH_ENGINES.some((e) => e.id === initialEngine)) {
      return initialEngine;
    }
    if (typeof window !== 'undefined') {
      return localStorage.getItem('omarvio_search_engine') || 'omarvio';
    }
    return 'omarvio';
  });

  const cleanQ = cleanQueryTerm(query);
  const [searchInput, setSearchInput] = useState(cleanQ);
  const [isSearchBoxFocused, setIsSearchBoxFocused] = useState(false);
  const [boxSuggestions, setBoxSuggestions] = useState<UnifiedSuggestion[]>([]);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const suggestAbortRef = React.useRef<AbortController | null>(null);
  const suggestSeqRef = React.useRef(0);

  useBackLayer(
    isSearchBoxFocused && boxSuggestions.length > 0,
    () => {
      setIsSearchBoxFocused(false);
      searchInputRef.current?.blur();
    },
    'search-results-suggestions'
  );

  useEffect(() => {
    if (!isSearchBoxFocused) return;
    const trimmed = searchInput.trim();
    const local = getInstantLocalSuggestions(trimmed, {
      includeDirectQuery: trimmed.length > 0 && trimmed.toLowerCase() !== cleanQ.toLowerCase(),
      includeEmptyTrending: trimmed.length === 0,
      maxItems: 6,
    });
    setBoxSuggestions(local);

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
        setBoxSuggestions(mergeLocalAndLiveSuggestions(local, liveList, 8));
      });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      suggestAbortRef.current?.abort();
    };
  }, [searchInput, isSearchBoxFocused, cleanQ]);

  useEffect(() => {
    if (initialEngine && SEARCH_ENGINES.some((e) => e.id === initialEngine)) {
      setCurrentEngineId(initialEngine);
    }
  }, [initialEngine]);

  const currentEngineObj: SearchEngineOption =
    SEARCH_ENGINES.find((e) => e.id === currentEngineId) || SEARCH_ENGINES[0];

  const handleSelectEngine = (engineId: string) => {
    setCurrentEngineId(engineId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('omarvio_search_engine', engineId);
    }
  };

  // 1. Fetch primary live search results via Zero-Cloudflare-Load Client-First Parallel Search
  useEffect(() => {
    if (!cleanQ) return;
    let cancelled = false;
    setSearchInput(cleanQ);
    setIsLoading(true);
    setExtraCategoryResults([]);
    setKnowledgeSummary(null);
    setSearchMeta(null);

    const isBengali = /[\u0980-\u09FF]/.test(cleanQ);
    const searchLang = isBengali ? 'bn' : 'en';

    executeClientParallelSearch(cleanQ, currentEngineId, searchLang)
      .then((data) => {
        if (cancelled) return;
        if (data && Array.isArray(data.results)) {
          setResults(data.results);
          setKnowledgeSummary(data.knowledge || null);
          setSearchMeta(data.meta || null);
        } else {
          setResults([]);
        }
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cleanQ, currentEngineId]);

  // 1b. Live Gemini AI Search Summary (only for external engines when enabled; OMARVIO Smart uses verified Knowledge & multi-source fusion)
  const aiSettingsSnapshot = getSavedAiSettings();
  useEffect(() => {
    if (!cleanQ || isLoading) return;
    const saved = getSavedAiSettings();
    if (currentEngineId === 'omarvio' || currentEngineId === 'smart' || !saved.searchSummary) {
      setAiSummary('');
      setAiSummaryError(null);
      setAiSummaryLoading(false);
      return;
    }

    let cancelled = false;
    setAiSummaryLoading(true);
    setAiSummaryError(null);

    const snippets = results
      .slice(0, 5)
      .map((r, i) => `${i + 1}. ${r.title} (${r.displayUrl}): ${r.snippet || ''}`)
      .join('\n');

    runOmarvioAiChat({
      prompt: `Search query: "${cleanQ}"\nProvide a concise, factual summary with 3-4 bullet points helping the user understand this topic right away.${snippets ? `\n\nTop search snippets for grounding:\n${snippets}` : ''}`,
      model: saved.model,
      reasoningLevel: saved.reasoningLevel,
      autoTranslateBn: saved.autoTranslateBn,
      sanitizePrompt: saved.sanitizePrompt,
    })
      .then((res) => {
        if (cancelled) return;
        setAiSummary(res.text);
        setAiSummaryModel(res.modelUsed);
      })
      .catch((err) => {
        if (cancelled) return;
        setAiSummary('');
        setAiSummaryError(
          err instanceof Error
            ? err.message
            : moduleTx('Could not generate AI summary.', 'AI সারসংক্ষেপ তৈরি করা যায়নি।')
        );
      })
      .finally(() => {
        if (!cancelled) setAiSummaryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cleanQ, isLoading, aiSummaryNonce, results, currentEngineId]);

  // 2. Dynamic Auto-Enrichment when user selects Images or Docs and current results are sparse
  useEffect(() => {
    if (!cleanQ) return;

    if (activeCategory === 'image') {
      const existingImages = results.filter((r) => r.category === 'image' || !!r.thumbnail);
      if (existingImages.length < 8) {
        // Fetch Wikimedia Commons + Wikipedia open high-res images for rich Image Grid
        const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=640`;
        const wikiMediaUrl = `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=12&prop=pageimages|extracts&piprop=thumbnail&pithumbsize=600&pilimit=12`;
        Promise.allSettled([
          fetch(commonsUrl).then((r) => r.json()),
          fetch(wikiMediaUrl).then((r) => r.json()),
        ])
          .then(([commonsRes, wikiRes]) => {
            const fetched: SearchResultItem[] = [];
            if (commonsRes.status === 'fulfilled' && commonsRes.value?.query?.pages) {
              Object.values(commonsRes.value.query.pages).forEach((page: any) => {
                const info = Array.isArray(page?.imageinfo) ? page.imageinfo[0] : null;
                const thumb = info?.thumburl || info?.url;
                const mime = String(info?.mime || '').toLowerCase();
                if (thumb && (mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(thumb))) {
                  fetched.push({
                    title: String(page.title || cleanQ).replace(/^File:/i, '').replace(/\.[^/.]+$/, ''),
                    url: info?.descriptionurl || `https://commons.wikimedia.org/?curid=${page.pageid}`,
                    displayUrl: 'commons.wikimedia.org',
                    snippet: 'Wikimedia Commons web image',
                    category: 'image',
                    thumbnail: thumb,
                  });
                }
              });
            }
            if (wikiRes.status === 'fulfilled' && wikiRes.value?.query?.pages) {
              Object.values(wikiRes.value.query.pages).forEach((page: any) => {
                if (page.thumbnail?.source) {
                  fetched.push({
                    title: page.title || cleanQ,
                    url: `https://en.wikipedia.org/?curid=${page.pageid}`,
                    displayUrl: 'wikipedia.org',
                    snippet: page.extract || 'High-resolution web image',
                    category: 'image',
                    thumbnail: page.thumbnail.source,
                  });
                }
              });
            }
            if (fetched.length > 0) {
              setExtraCategoryResults(fetched);
            }
          })
          .catch(() => {});
      }
    } else if (activeCategory === 'doc') {
      const existingDocs = results.filter((r) => r.category === 'doc');
      if (existingDocs.length < 3) {
        const isBengali = /[\u0980-\u09FF]/.test(cleanQ);
        executeClientParallelSearch(`${cleanQ} filetype:pdf`, currentEngineId, isBengali ? 'bn' : 'en')
          .then((data) => {
            if (data?.results && Array.isArray(data.results)) {
              const docItems: SearchResultItem[] = data.results.map((item) => ({
                ...item,
                category: 'doc',
              }));
              if (docItems.length > 0) {
                setExtraCategoryResults(docItems);
              }
            }
          })
          .catch(() => {});
      }
    }
  }, [activeCategory, cleanQ, results, currentEngineId]);

  // Combined Results Filtered by Category
  const activeItems = useMemo(() => {
    const combined = [...results, ...extraCategoryResults];
    // Deduplicate by URL
    const seen = new Set<string>();
    const unique = combined.filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });

    if (activeCategory === 'all') return results;
    if (activeCategory === 'image') {
      return unique.filter((item) => item.category === 'image' || !!item.thumbnail);
    }
    if (activeCategory === 'doc') {
      return unique.filter((item) => {
        const u = (item.url || '').toLowerCase();
        const t = (item.title || '').toLowerCase();
        return (
          item.category === 'doc' ||
          u.endsWith('.pdf') ||
          u.endsWith('.doc') ||
          u.endsWith('.docx') ||
          u.endsWith('.ppt') ||
          u.endsWith('.pptx') ||
          t.includes('[pdf]')
        );
      });
    }
    if (activeCategory === 'video') {
      return unique.filter((item) => {
        const u = (item.url || '').toLowerCase();
        return (
          item.category === 'video' ||
          u.includes('youtube.com') ||
          u.includes('youtu.be') ||
          u.includes('vimeo.com')
        );
      });
    }
    return unique.filter((item) => item.category === activeCategory);
  }, [results, extraCategoryResults, activeCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    onNavigate(getSanitizedSearchUrl(searchInput.trim(), currentEngineId));
  };

  const handleCopyLink = (url: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
      showToast(t('copiedLabel'));
    } catch {}
  };

  const handleDownload = async (url: string, title?: string, type?: 'pdf' | 'doc' | 'audio' | 'video', e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    showToast(moduleTx('Starting download...', 'ডাউনলোড শুরু হচ্ছে...'));
    const res = await downloadFileInApp(url, title, type);
    showToast(res.message);
  };

  const extractYtId = (targetUrl: string): string | null => {
    try {
      if (targetUrl.includes('youtube.com/watch?v=')) {
        return targetUrl.split('v=')[1]?.split('&')[0] || null;
      }
      if (targetUrl.includes('youtu.be/')) {
        return targetUrl.split('youtu.be/')[1]?.split('?')[0] || null;
      }
      if (targetUrl.includes('youtube.com/shorts/')) {
        return targetUrl.split('shorts/')[1]?.split('?')[0] || null;
      }
      if (targetUrl.includes('youtube.com/embed/')) {
        return targetUrl.split('embed/')[1]?.split('?')[0] || null;
      }
    } catch {}
    return null;
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-50 dark:bg-[#070913] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-slate-100 overflow-y-auto scrollbar-none touch-manipulation transition-colors">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/95 border border-cyan-300 dark:border-cyan-500/50 text-cyan-800 dark:text-cyan-200 text-xs font-semibold shadow-2xl backdrop-blur-md animate-fade-in flex items-center gap-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Search Header */}
      <div className="sticky top-0 z-20 w-full bg-white/95 dark:bg-[#0a0d1a]/95 [.omarvio-oled_&]:bg-black/95 backdrop-blur-md border-b border-slate-200 dark:border-neutral-800/80 px-2.5 sm:px-4 pt-1.5 sm:pt-2.5 pb-1 shadow-sm dark:shadow-md">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 sm:gap-3 mb-1.5 sm:mb-2">
          {/* Active Search Engine Branding Badge & Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsEngineModalOpen(true)}
              title={tx(
                `Current engine: ${currentEngineObj.name} (Click to switch)`,
                `বর্তমান ইঞ্জিন: ${currentEngineObj.name} (ক্লিক করে পরিবর্তন করুন)`
              )}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 text-slate-900 dark:text-white transition-all cursor-pointer select-none active:scale-95"
            >
              <span className="w-6 h-6 sm:w-7 sm:h-7 inline-flex items-center justify-center shrink-0 [&>*]:scale-[0.72] sm:[&>*]:scale-[0.76]">
                {currentEngineObj.logo}
              </span>
              <span className="text-xs sm:text-sm font-bold tracking-tight">{currentEngineObj.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            </button>
            <span className="text-[10px] px-2 py-0.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/30 font-medium">
              {t('adFreeBadge')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            <ModernShieldIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="hidden sm:inline">
              {tx('100% Tracker-Free & Protected', '১০০% ট্র্যাকারমুক্ত ও সুরক্ষিত')}
            </span>
          </div>
        </div>

        {/* Omnibar-style Search Box with Always-On Live Suggestions */}
        <div className="max-w-4xl mx-auto relative mb-1.5 sm:mb-2">
          <form
            onSubmit={(e) => {
              setIsSearchBoxFocused(false);
              handleSearchSubmit(e);
            }}
            className="flex items-center gap-1.5 sm:gap-2"
          >
            <div className="flex-1 flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-slate-100 dark:bg-[#131728] border border-slate-300 dark:border-neutral-700/80 focus-within:border-cyan-500 dark:focus-within:border-cyan-400 transition-all shadow-inner">
              <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onFocus={() => setIsSearchBoxFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setIsSearchBoxFocused(false), 180);
                }}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!isSearchBoxFocused) setIsSearchBoxFocused(true);
                }}
                placeholder={tx(
                  `Search ${currentEngineObj.name} (Images, PDF, News)...`,
                  `${currentEngineObj.name}-এ সার্চ করুন (যেমন: ছবি, পিডিএফ, খবর)...`
                )}
                autoComplete="off"
                className="flex-1 bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none"
              />
              {searchInput && isSearchBoxFocused && (
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchInput('');
                    searchInputRef.current?.focus();
                  }}
                  className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer shrink-0 touch-manipulation"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {isLoading && (
                <RefreshCw className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 animate-spin shrink-0" />
              )}
            </div>

            <button
              type="submit"
              className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-sm active:scale-95 transition-all cursor-pointer shrink-0 touch-manipulation"
            >
              {t('searchBtn')}
            </button>
          </form>

          {isSearchBoxFocused && boxSuggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-white/95 dark:bg-[#0f1526]/95 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md divide-y divide-slate-200/70 dark:divide-slate-800/70 max-h-72 overflow-y-auto z-50">
              {boxSuggestions.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => {
                    setIsSearchBoxFocused(false);
                    if (item.url) {
                      onNavigate(item.url);
                    } else {
                      setSearchInput(item.text);
                      onNavigate(getSanitizedSearchUrl(item.text, currentEngineId));
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsSearchBoxFocused(false);
                      if (item.url) {
                        onNavigate(item.url);
                      } else {
                        setSearchInput(item.text);
                        onNavigate(getSanitizedSearchUrl(item.text, currentEngineId));
                      }
                    }
                  }}
                  className="flex items-center justify-between min-h-[44px] px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer touch-manipulation"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">{item.text}</p>
                      {item.subtext && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{item.subtext}</p>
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
                      setSearchInput(item.url || item.text);
                      searchInputRef.current?.focus();
                    }}
                    title={tx('Fill search box', 'সার্চ বারে বসান')}
                    className="p-2 text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 rounded-xl shrink-0 ml-1 cursor-pointer touch-manipulation"
                  >
                    <ArrowUpLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Categorized Tabs: All, Images, Docs, Videos, News, Wiki, Tech */}
        <div className="max-w-4xl mx-auto flex items-center gap-2 overflow-x-auto scrollbar-none text-xs border-t border-slate-200 dark:border-neutral-800/60 pt-1.5">
          {[
            { id: 'all', label: t('catAll'), icon: Search, color: 'text-cyan-600 dark:text-cyan-400' },
            { id: 'image', label: t('catImages'), icon: ImageIcon, color: 'text-amber-600 dark:text-amber-400' },
            { id: 'doc', label: t('catDocs'), icon: FileText, color: 'text-rose-600 dark:text-rose-400' },
            { id: 'video', label: t('catVideos'), icon: Video, color: 'text-red-600 dark:text-red-400' },
            { id: 'news', label: t('catNews'), icon: Newspaper, color: 'text-emerald-600 dark:text-emerald-400' },
            { id: 'wiki', label: t('catWiki'), icon: BookMarked, color: 'text-sky-600 dark:text-sky-400' },
            { id: 'tech', label: t('catTech'), icon: Code2, color: 'text-purple-600 dark:text-purple-400' },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id as SearchCategory)}
                className={`pb-1.5 px-2.5 font-semibold transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? 'border-cyan-600 dark:border-cyan-400 text-cyan-700 dark:text-cyan-300 font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-700 dark:text-cyan-300' : tab.color}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Results Body */}
      <div className="max-w-4xl w-full mx-auto px-3 sm:px-4 py-3 space-y-3">
        {/* Multi-Source Verification Strip for OMARVIO Smart Search */}
        {!isLoading && searchMeta?.sourcesResponded && searchMeta.sourcesResponded.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 py-1.5 border-b border-slate-200 dark:border-neutral-800/70 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-cyan-700 dark:text-cyan-300 font-semibold">{tx('Verified Sources:', 'যাচাইকৃত সোর্স:')}</span>
              <span>{searchMeta.sourcesResponded.join(' · ')}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums text-slate-500 dark:text-slate-400">
              <span>{tx(`${results.length} results`, `${results.length}টি ফলাফল`)}</span>
              {typeof searchMeta.tookMs === 'number' && searchMeta.tookMs > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{(searchMeta.tookMs / 1000).toFixed(2)}s</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Verified Instant Knowledge Overview Card */}
        {activeCategory === 'all' && !isLoading && knowledgeSummary && (
          <article className="p-4 rounded-2xl bg-white dark:bg-[#0e1526] border border-slate-200 dark:border-cyan-500/25 shadow-sm dark:shadow-md flex flex-col sm:flex-row gap-3.5 items-start">
            {knowledgeSummary.thumbnail && (
              <img
                src={knowledgeSummary.thumbnail}
                alt={knowledgeSummary.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.proxied && knowledgeSummary.thumbnail?.startsWith('http')) {
                    img.dataset.proxied = '1';
                    img.src = `/api/proxy?url=${encodeURIComponent(knowledgeSummary.thumbnail)}`;
                  } else {
                    img.style.display = 'none';
                  }
                }}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover bg-slate-100 dark:bg-slate-900 shrink-0 border border-slate-200 dark:border-slate-800"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="text-cyan-700 dark:text-cyan-300 font-semibold">{tx('Knowledge Summary', 'তথ্য সারসংক্ষেপ')}</span>
                <span aria-hidden="true">·</span>
                <span>{knowledgeSummary.source}</span>
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {knowledgeSummary.title}
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {knowledgeSummary.summary}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(knowledgeSummary.url)}
                  className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{tx('Read Full Article', 'মূল নিবন্ধ পড়ুন')}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          </article>
        )}

        {/* Live Gemini AI Smart Summary Card (External single-engine mode only) */}
        {currentEngineId !== 'omarvio' && currentEngineId !== 'smart' && aiSettingsSnapshot.searchSummary && activeCategory === 'all' && (aiSummaryLoading || aiSummary || aiSummaryError) && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-50 via-white to-slate-50 dark:from-[#0e172c] dark:via-[#0c1324] dark:to-[#0a1a24] border border-cyan-200 dark:border-cyan-500/35 shadow-sm dark:shadow-lg space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tx('OMARVIO AI Smart Summary', 'OMARVIO AI স্মার্ট সারসংক্ষেপ')}
                    </span>
                    {aiSummaryModel && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/90 border border-cyan-300 dark:border-cyan-500/30 text-cyan-800 dark:text-cyan-300 font-mono truncate">
                        {aiSummaryModel}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!aiSummaryLoading && (
                  <button
                    type="button"
                    onClick={() => setAiSummaryNonce((n) => n + 1)}
                    title={t('refresh')}
                    className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAiSummaryCollapsed((v) => !v)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  {aiSummaryCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!aiSummaryCollapsed && (
              <>
                {aiSummaryLoading && (
                  <div className="flex items-center gap-2 text-xs text-cyan-700 dark:text-cyan-300 py-1">
                    <Bot className="w-4 h-4 animate-pulse shrink-0" />
                    <span>{tx('Analyzing key points for this topic...', 'Gemini AI এই বিষয়ের মূল তথ্য বিশ্লেষণ করছে...')}</span>
                  </div>
                )}
                {!aiSummaryLoading && aiSummaryError && (
                  <div className="flex items-center justify-between gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-500/30 rounded-xl px-3 py-2">
                    <span className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{aiSummaryError}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiSummaryNonce((n) => n + 1)}
                      className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      {tx('Retry', 'আবার চেষ্টা করুন')}
                    </button>
                  </div>
                )}
                {!aiSummaryLoading && !aiSummaryError && aiSummary && (
                  <div className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap select-text">
                    {aiSummary}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Skeleton Loading State (< 100ms instant feedback) */}
        {isLoading && results.length === 0 && (
          <div className="space-y-3 pt-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="p-4 rounded-2xl bg-white dark:bg-[#0e1220] border border-slate-200 dark:border-neutral-800/80 animate-pulse space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-md bg-slate-200 dark:bg-slate-800" />
                  <div className="w-24 h-3 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="w-3/4 h-4 rounded bg-slate-300 dark:bg-slate-700/80" />
                <div className="w-full h-3 rounded bg-slate-200 dark:bg-slate-800/60" />
                <div className="w-2/3 h-3 rounded bg-slate-200 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>
        )}

        {/* Empty Results Placeholder */}
        {!isLoading && activeItems.length === 0 && (
          <div className="py-12 text-center space-y-2">
            <p className="text-slate-700 dark:text-slate-300 font-semibold text-sm">
              {activeCategory === 'image'
                ? tx('No images found for this query', 'কোনো ছবি পাওয়া যায়নি')
                : activeCategory === 'doc'
                ? tx('No documents or PDFs found', 'কোনো ডকুমেন্ট বা পিডিএফ পাওয়া যায়নি')
                : t('noResultsTitle')}
            </p>
            <p className="text-slate-500 text-xs">{t('noResultsDesc')}</p>
          </div>
        )}

        {/* VIEW A: DEDICATED IMAGE SEARCH GRID */}
        {activeCategory === 'image' && activeItems.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-semibold px-1">
              <span>{tx(`Image Results (${activeItems.length})`, `ছবির ফলাফল (${activeItems.length})`)}</span>
              <span className="text-cyan-700 dark:text-cyan-400">
                {tx('Tap to view full size & save', 'ট্যাপ করে পূর্ণ সাইজে দেখুন ও সেভ করুন')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {activeItems.map((item, idx) => {
                const imgSource = item.thumbnail || item.url;
                return (
                  <div
                    key={`img-${item.url}-${idx}`}
                    onClick={() => setPreviewImage(item)}
                    className="group relative rounded-2xl bg-white dark:bg-[#0e1220] border border-slate-200 dark:border-neutral-800 hover:border-cyan-500/50 overflow-hidden cursor-pointer transition-all hover:scale-[1.02] active:scale-95 shadow-sm dark:shadow-md flex flex-col"
                  >
                    {/* Image Viewport */}
                    <div className="w-full aspect-square bg-slate-100 dark:bg-slate-900 overflow-hidden relative flex items-center justify-center">
                      <ImageIcon className="w-8 h-8 text-slate-400 dark:text-slate-600 pointer-events-none" />
                      <img
                        src={imgSource}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.proxied && imgSource.startsWith('http')) {
                            img.dataset.proxied = '1';
                            img.src = `/api/proxy?url=${encodeURIComponent(imgSource)}`;
                          } else {
                            img.style.display = 'none';
                          }
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2">
                        <span className="text-[10px] text-white/90 font-mono truncate max-w-[80%]">
                          {item.displayUrl || 'image'}
                        </span>
                        <div className="w-6 h-6 rounded-lg bg-cyan-500 text-slate-950 flex items-center justify-center shadow">
                          <Maximize2 className="w-3 h-3" />
                        </div>
                      </div>
                    </div>

                    {/* Image Title & Quick Action Footer */}
                    <div className="p-2 flex flex-col justify-between flex-1 bg-white dark:bg-[#0b0e1b]">
                      <h4 className="text-[11px] font-medium text-slate-800 dark:text-slate-200 line-clamp-2 leading-tight group-hover:text-cyan-700 dark:group-hover:text-cyan-300">
                        {item.title}
                      </h4>
                      <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-slate-200/70 dark:border-neutral-800/60 text-[10px]">
                        <span className="text-slate-500 dark:text-slate-400 font-mono truncate max-w-[60%]">
                          {item.displayUrl || 'web'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDownload(imgSource, item.title, 'doc', e)}
                          title={tx('Download image', 'ছবি ডাউনলোড করুন')}
                          className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-cyan-600 dark:text-cyan-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          <ModernDownloadIcon className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW B: DEDICATED DOCUMENT & PDF SEARCH CARDS */}
        {activeCategory === 'doc' && activeItems.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-semibold px-1">
              <span>{tx(`Documents & Papers (${activeItems.length})`, `ডকুমেন্ট ও গবেষণা পেপারের তালিকা (${activeItems.length})`)}</span>
              <span className="text-rose-600 dark:text-rose-400">
                {tx('Clean PDF reader & offline save supported', 'পিডিএফ ক্লিন রিডার ও অফলাইন সেভ সমর্থিত')}
              </span>
            </div>

            {activeItems.map((item, idx) => {
              const isPdf = item.url.split('?')[0].split('#')[0].toLowerCase().endsWith('.pdf') || item.title.toLowerCase().includes('[pdf]');
              return (
                <div
                  key={`doc-${item.url}-${idx}`}
                  onClick={() => onNavigate(item.url)}
                  className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0e1220] hover:bg-slate-50 dark:hover:bg-[#141a2e] border border-slate-200 dark:border-neutral-800 hover:border-rose-500/50 transition-all shadow-sm dark:shadow-md group cursor-pointer touch-manipulation active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 ${
                        isPdf
                          ? 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40'
                          : 'bg-blue-50 dark:bg-blue-950/90 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-500/40'
                      }`}>
                        <FileText className="w-3 h-3" />
                        <span>{isPdf ? tx('PDF Document', 'PDF ডকুমেন্ট') : tx('Document', 'ডকুমেন্ট')}</span>
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                        {item.displayUrl || item.url}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDownload(item.url, item.title, isPdf ? 'pdf' : 'doc', e)}
                      className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 hover:bg-rose-100 dark:hover:bg-rose-900 border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer active:scale-95 shrink-0"
                    >
                      <FileDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>{t('saveMedia')}</span>
                    </button>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-rose-700 dark:text-rose-300 group-hover:underline line-clamp-2 leading-snug mb-1">
                    {item.title}
                  </h3>

                  {item.snippet && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 mb-3 font-sans">
                      {item.snippet}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-neutral-800/60 text-xs">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(item.url);
                      }}
                      className="px-3 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950 border border-cyan-300 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300 hover:text-cyan-900 dark:hover:text-white transition-all text-[11px] font-semibold flex items-center gap-1 cursor-pointer active:scale-95"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{isPdf ? tx('Open PDF', 'PDF খুলুন') : tx('Open Document', 'ডকুমেন্ট খুলুন')}</span>
                    </button>

                    {onOpenReaderMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenReaderMode(item.title, item.url, item.snippet);
                        }}
                        className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all text-[11px] flex items-center gap-1 cursor-pointer active:scale-95"
                      >
                        <BookOpen className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                        <span>{t('smartReaderBtn')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleCopyLink(item.url, e)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-slate-400 text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {copiedUrl === item.url ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">{t('copiedLabel')}</span>
                        </>
                      ) : (
                        <span>{t('copyLinkBtn')}</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW C: DEDICATED VIDEO CARDS VIEW */}
        {activeCategory === 'video' && activeItems.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-semibold px-1">
              <span>{tx(`Video Results (${activeItems.length})`, `ভিডিও তালিকা (${activeItems.length})`)}</span>
              <span className="text-red-600 dark:text-red-400">
                {tx('Tap to play in zero-ad theater mode', 'ট্যাপ করলেই বিজ্ঞাপনমুক্ত থিয়েটারে প্লে হবে')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeItems.map((item, idx) => {
                const ytId = extractYtId(item.url);
                const thumb = item.thumbnail || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null);
                return (
                  <div
                    key={`vid-${item.url}-${idx}`}
                    onClick={() => {
                      if (ytId) {
                        setTheaterVideo({ id: ytId, title: item.title, url: item.url });
                      } else {
                        onNavigate(item.url);
                      }
                    }}
                    className="p-2.5 rounded-2xl bg-white dark:bg-[#0e1220] hover:bg-slate-50 dark:hover:bg-[#141a2e] border border-slate-200 dark:border-neutral-800 hover:border-red-500/50 transition-all flex flex-col gap-2 cursor-pointer group shadow-sm dark:shadow-md"
                  >
                    <div className="w-full aspect-video rounded-xl bg-slate-900 relative overflow-hidden shrink-0 flex items-center justify-center">
                      <Video className="w-10 h-10 text-slate-600 pointer-events-none" />
                      {thumb && (
                        <img
                          src={thumb}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.proxied && thumb.startsWith('http')) {
                              img.dataset.proxied = '1';
                              img.src = `/api/proxy?url=${encodeURIComponent(thumb)}`;
                            } else {
                              img.style.display = 'none';
                            }
                          }}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/10 transition-colors">
                        <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-red-600 dark:group-hover:text-red-300 line-clamp-2 leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                        {item.snippet || item.displayUrl}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW D: ALL / NEWS / WIKI / TECH STANDARD SEARCH LIST */}
        {activeCategory !== 'image' && activeCategory !== 'doc' && activeCategory !== 'video' && (
          <div className="space-y-3">
            {activeItems.map((item, idx) => (
              <div
                key={`${item.url}-${idx}`}
                onClick={() => onNavigate(item.url)}
                className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0e1220] hover:bg-slate-50 dark:hover:bg-[#141a2e] active:bg-slate-100 dark:active:bg-[#182038] border border-slate-200 dark:border-neutral-800 hover:border-cyan-500/50 transition-all shadow-sm dark:shadow-md group cursor-pointer touch-manipulation active:scale-[0.99]"
              >
                {/* Header: Favicon & Domain + Clean Unboxed Source Attribution */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                      {item.displayUrl || item.url}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                    {item.sources && item.sources.length > 1
                      ? `${tx(`${item.sources.length} sources`, `${item.sources.length} সোর্স`)} · ${item.sources.slice(0, 2).join(' · ')}`
                      : item.sources?.[0] || item.source || tx('Safe', 'নিরাপদ')}
                  </span>
                </div>

                {/* Title + Snippet + Optional Right Thumbnail */}
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm sm:text-base font-bold text-blue-700 dark:text-blue-400 group-hover:text-blue-600 dark:group-hover:text-blue-300 group-hover:underline line-clamp-2 leading-snug mb-1">
                      {item.title}
                    </h3>
                    {item.snippet && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 mb-3 font-sans">
                        {item.snippet}
                      </p>
                    )}
                  </div>
                  {item.thumbnail && (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.proxied && item.thumbnail?.startsWith('http')) {
                          img.dataset.proxied = '1';
                          img.src = `/api/proxy?url=${encodeURIComponent(item.thumbnail)}`;
                        } else {
                          img.style.display = 'none';
                        }
                      }}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 mb-2"
                    />
                  )}
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-neutral-800/60 text-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.url);
                    }}
                    className="px-3 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950 border border-cyan-300 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900 transition-all font-medium text-[11px] flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{t('openBtn')}</span>
                  </button>

                  {!isAndroidNativeShell() && !isDesktopNativeShell() && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={tx('Open directly in browser tab (no proxy)', 'সরাসরি ব্রাউজার ট্যাবে খুলুন (প্রক্সি ছাড়া)')}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 text-emerald-700 dark:text-emerald-300 transition-all font-medium text-[11px] flex items-center gap-1 cursor-pointer touch-manipulation"
                    >
                      <ArrowRight className="w-3 h-3" />
                      <span>{t('directBtn')}</span>
                    </a>
                  )}

                  {onOpenReaderMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenReaderMode(item.title, item.url, item.snippet);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all text-[11px] flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95"
                    >
                      <BookOpen className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      <span>{t('smartReaderBtn')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => handleCopyLink(item.url, e)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 text-[11px] flex items-center gap-1 transition-colors cursor-pointer touch-manipulation"
                    title={t('copyLinkBtn')}
                  >
                    {copiedUrl === item.url ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-600 dark:text-emerald-400">{t('copiedLabel')}</span>
                      </>
                    ) : (
                      <span>{t('copyLinkBtn')}</span>
                    )}
                  </button>

                  {onShare && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onShare(item.title, item.url);
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer ml-auto touch-manipulation"
                      title={tx('Share result', 'ফলাফল শেয়ার করুন')}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Switch to official search engine web page link */}
        <div className="py-6 text-center border-t border-slate-200 dark:border-neutral-800/80 mt-6">
          {currentEngineId === 'omarvio' || currentEngineId === 'smart' ? (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {tx('Want to open the official search engine webpage directly?', 'সরাসরি নির্দিষ্ট ইঞ্জিনের ওয়েব পেজ দেখতে চান?')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(['google', 'bing', 'duckduckgo'] as const).map((engId) => (
                  <button
                    key={engId}
                    type="button"
                    onClick={() => onNavigate(getOfficialEngineUrl(engId, cleanQ, true))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 hover:border-cyan-500 dark:hover:border-cyan-400 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:text-cyan-900 dark:hover:text-white transition-all cursor-pointer active:scale-95"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{engId === 'google' ? 'Google' : engId === 'bing' ? 'Bing' : 'DuckDuckGo'}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                {tx('Want to browse directly from the official engine?', 'অফিসিয়াল ইঞ্জিন থেকে সরাসরি ব্রাউজ করতে চান?')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate(getOfficialEngineUrl(currentEngineId, cleanQ, true))}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 hover:border-cyan-500 dark:hover:border-cyan-400 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:text-cyan-900 dark:hover:text-white transition-all cursor-pointer active:scale-95"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>
                  {tx(`Visit Official ${currentEngineObj.name} Page`, `অফিসিয়াল ${currentEngineObj.name} ওয়েব পেজে যান`)}
                </span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* MODAL 1: IMAGE LIGHTBOX FULL PREVIEW & DOWNLOAD MODAL */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 dark:bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-fade-in"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-3xl w-full max-h-[90vh] bg-white dark:bg-[#0c1020] border border-slate-200 dark:border-cyan-500/40 rounded-3xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-3.5 bg-slate-50 dark:bg-[#080b16] border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewImage.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Image Display */}
            <div className="flex-1 bg-slate-100 dark:bg-black flex items-center justify-center p-2 overflow-hidden min-h-[250px] max-h-[60vh]">
              <img
                src={previewImage.thumbnail || previewImage.url}
                alt={previewImage.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  const orig = previewImage.thumbnail || previewImage.url;
                  if (!img.dataset.proxied && orig.startsWith('http')) {
                    img.dataset.proxied = '1';
                    img.src = `/api/proxy?url=${encodeURIComponent(orig)}`;
                  }
                }}
                className="max-w-full max-h-full object-contain rounded-lg"
              />
            </div>

            {/* Modal Actions Footer */}
            <div className="p-3.5 bg-slate-50 dark:bg-[#080b16] border-t border-slate-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-mono truncate max-w-[200px]">
                {previewImage.displayUrl || previewImage.url}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewImage.thumbnail || previewImage.url, previewImage.title, 'doc')}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-90 text-white font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                >
                  <ModernDownloadIcon className="w-4 h-4" />
                  <span>{tx('Save Image', 'ছবি সেভ করুন')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewImage(null);
                    onNavigate(previewImage.url);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{tx('Visit Source Page', 'মূল পেজে যান')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: IN-APP ZERO-AD VIDEO THEATER MODAL */}
      {theaterVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 dark:bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-fade-in"
          onClick={() => setTheaterVideo(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white dark:bg-[#0c1020] border border-red-300 dark:border-red-500/40 rounded-3xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-3 bg-slate-50 dark:bg-[#080b16] border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                  {theaterVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTheaterVideo(null)}
                className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1080p Zero-Ad Embed */}
            <div className="w-full aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${theaterVideo.id}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1`}
                title={theaterVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-none bg-black"
              />
            </div>

            {/* Footer */}
            <div className="p-3 bg-slate-50 dark:bg-[#080b16] border-t border-slate-200 dark:border-neutral-800 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[10px] text-cyan-700 dark:text-cyan-400 font-mono">
                <ModernShieldIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{tx('OMARVIO Zero-Ad Theater', 'ওমারভিও জিরো-অ্যাড থিয়েটার')}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setTheaterVideo(null);
                  onNavigate(theaterVideo.url);
                }}
                className="px-3 py-1 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{tx('Open on YouTube', 'ইউটিউব পেজে যান')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Engine Selector Dialog */}
      <SearchEngineSelectorModal
        isOpen={isEngineModalOpen}
        currentEngine={currentEngineId}
        onSelectEngine={handleSelectEngine}
        onClose={() => setIsEngineModalOpen(false)}
      />
    </div>
  );
};
