/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  X,
  History,
  Search,
  ArrowUpLeft,
  Bookmark,
  Globe,
  TrendingUp,
  Calculator,
} from 'lucide-react';
import { Tab } from '../types/browser';
import { getSanitizedSearchUrl } from '../engine/adblocker';
import { getBrowsingHistory } from '../engine/history';
import { getBookmarks } from '../engine/bookmarks';
import { useLanguage } from '../engine/i18n';
import {
  fetchLiveWebSuggestions,
  getInstantLocalSuggestions,
} from '../engine/search/suggestions';
import { ensureLiveCurrencyRates } from '../engine/currency';

interface SearchSuggestionsOverlayProps {
  isOpen: boolean;
  initialQuery?: string;
  tabs?: Tab[];
  onClose: () => void;
  onNavigate: (url: string) => void;
  onSelectTab?: (tabId: string) => void;
  onNewTabWithQuery: (query: string) => void;
}

interface SuggestionItem {
  id: string;
  type: 'history' | 'bookmark' | 'url' | 'trending' | 'tab' | 'instant';
  text: string;
  subtext?: string;
  url?: string;
  targetTabId?: string;
  copyValue?: string;
}

export const SearchSuggestionsOverlay: React.FC<SearchSuggestionsOverlayProps> = ({
  isOpen,
  initialQuery = '',
  tabs = [],
  onClose,
  onNavigate,
  onSelectTab,
  onNewTabWithQuery,
}) => {
  const { t, tx } = useLanguage();
  const [query, setQuery] = useState(initialQuery);
  const [liveWebSuggestions, setLiveWebSuggestions] = useState<string[]>([]);
  const [fxTick, setFxTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const defaultTrending: SuggestionItem[] = [
    {
      id: 'tr-1',
      type: 'trending',
      text: tx('Bangladesh cricket live score today', 'বাংলাদেশ ক্রিকেট লাইভ স্কোর আজ'),
      subtext: tx('Trending Search', 'জনপ্রিয় সার্চ'),
    },
    {
      id: 'tr-2',
      type: 'trending',
      text: tx('Latest global breaking news today', 'প্রথম আলো আজকের সর্বশেষ খবর'),
      subtext: tx('Trending News', 'জনপ্রিয় সংবাদ'),
    },
    {
      id: 'tr-3',
      type: 'url',
      text: tx('en.wikipedia.org', 'bn.m.wikipedia.org'),
      url: tx('https://en.wikipedia.org', 'https://bn.m.wikipedia.org'),
      subtext: tx('Fast Ad-Free Reference', 'দ্রুত বিজ্ঞাপনমুক্ত তথ্যকোষ'),
    },
  ];

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 60);
    } else {
      setLiveWebSuggestions([]);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setLiveWebSuggestions([]);
      return;
    }

    let cancelled = false;
    if (
      /\b[a-z]{3}\b/i.test(trimmed) ||
      /\b(?:to|in|tk|taka|dollar|usd|bdt|eur|inr|sar|aed|gbp|pkr|myr|sgd|jpy|cny|cad|aud|try|qar|kwd|omr|bhd|thb|idr)\b/i.test(trimmed)
    ) {
      void ensureLiveCurrencyRates(false).then((fx) => {
        if (!cancelled && fx && !fx.fallbackUsed) {
          setFxTick((n) => n + 1);
        }
      });
    }

    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      fetchLiveWebSuggestions(trimmed, ctrl.signal).then((items) => {
        if (!ctrl.signal.aborted) {
          setLiveWebSuggestions(items);
        }
      });
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const getSuggestions = (): SuggestionItem[] => {
    void fxTick;
    const q = query.trim().toLowerCase();
    const seen = new Set<string>();
    const results: SuggestionItem[] = [];

    if (q) {
      results.push({
        id: 'direct-user',
        type: q.includes('.') && !q.includes(' ') ? 'url' : 'trending',
        text: query.trim(),
        subtext:
          q.includes('.') && !q.includes(' ')
            ? tx('Go directly to website', 'সরাসরি ওয়েবসাইটে যান')
            : tx('Search privately with Omarvio', 'ওমারভিও-তে গোপনে খুঁজুন'),
      });

      const instantItems = getInstantLocalSuggestions(query.trim(), {
        includeDirectQuery: false,
        includeEmptyTrending: false,
        maxItems: 2,
      }).filter((s) => s.source === 'instant');
      instantItems.forEach((inst) => {
        results.push({
          id: inst.id,
          type: 'instant',
          text: inst.text,
          subtext: inst.subtext,
          copyValue: inst.copyValue,
        });
      });
    }

    // 1. Open tabs matching query (switch-to-tab)
    tabs.forEach((tab) => {
      if (!tab.url) return;
      const matches =
        !q ||
        tab.title.toLowerCase().includes(q) ||
        tab.url.toLowerCase().includes(q);
      if (matches && !seen.has(`tab:${tab.id}`)) {
        seen.add(`tab:${tab.id}`);
        results.push({
          id: `open-tab-${tab.id}`,
          type: 'tab',
          text: tab.title || tab.url,
          subtext: `${tx('Switch to open tab', 'খোলা ট্যাবে যান')} · ${tab.url}`,
          url: tab.url,
          targetTabId: tab.id,
        });
      }
    });

    // 2. Real Bookmarks from Vault
    const bookmarks = getBookmarks();
    bookmarks.slice(0, 6).forEach((bm) => {
      const matches =
        !q ||
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q);
      if (matches && !seen.has(bm.url)) {
        seen.add(bm.url);
        results.push({
          id: `bm-${bm.id}`,
          type: 'bookmark',
          text: bm.title,
          subtext: bm.url,
          url: bm.url,
        });
      }
    });

    // 3. Real Browsing History
    const history = getBrowsingHistory();
    history.slice(0, 12).forEach((h) => {
      const matches =
        !q ||
        h.title.toLowerCase().includes(q) ||
        h.url.toLowerCase().includes(q) ||
        h.domain.toLowerCase().includes(q);
      if (matches && !seen.has(h.url)) {
        seen.add(h.url);
        results.push({
          id: `hist-${h.id}`,
          type: 'history',
          text: h.title || h.domain,
          subtext: h.url,
          url: h.url,
        });
      }
    });

    // 4. Live web autocomplete suggestions
    liveWebSuggestions.forEach((txt, idx) => {
      const lower = txt.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        results.push({
          id: `web-live-${idx}-${lower}`,
          type: 'trending',
          text: txt,
          subtext: tx('Search suggestion', 'সার্চ সাজেশন'),
        });
      }
    });

    // 5. Trending queries fallback
    defaultTrending.forEach((tr) => {
      const matches = !q || tr.text.toLowerCase().includes(q);
      if (matches && !seen.has(tr.text.toLowerCase())) {
        seen.add(tr.text.toLowerCase());
        results.push(tr);
      }
    });

    return results.slice(0, 14);
  };

  const handleSelect = (item: SuggestionItem) => {
    if (item.type === 'instant' && item.copyValue) {
      try {
        void navigator.clipboard?.writeText(item.copyValue);
      } catch {}
      setQuery(item.copyValue);
      return;
    }
    if (item.type === 'tab' && item.targetTabId && onSelectTab) {
      onSelectTab(item.targetTabId);
      onClose();
      return;
    }
    if (item.url) {
      onNavigate(item.url);
    } else if (item.text.includes('.') && !item.text.includes(' ')) {
      const url = item.text.startsWith('http') ? item.text : `https://${item.text}`;
      onNavigate(url);
    } else {
      onNavigate(getSanitizedSearchUrl(item.text));
    }
    onClose();
  };

  const handleFillInput = (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    setQuery(text);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const text = query.trim();
    if (text.includes('.') && !text.includes(' ')) {
      const target = text.startsWith('http') ? text : `https://${text}`;
      onNavigate(target);
    } else {
      onNavigate(getSanitizedSearchUrl(text));
    }
    onClose();
  };

  const suggestions = getSuggestions();

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-[#1f1f23] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-white flex flex-col animate-fadeIn touch-manipulation">
      {/* Top Search Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="w-full flex items-center gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 bg-white dark:bg-[#28292c] [.omarvio-oled_&]:bg-neutral-950"
      >
        <button
          type="button"
          onClick={() => {
            onNewTabWithQuery(query);
            onClose();
          }}
          title={tx('Open query in new tab', 'নতুন ট্যাবে সার্চ খুলুন')}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-[#3c4043] text-slate-600 dark:text-[#c4c7c5] hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>

        <div className="flex-1 flex items-center min-w-0">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('omniboxPlaceholder')}
            className="w-full bg-transparent text-base text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#9aa0a6] focus:outline-none truncate"
          />
        </div>

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 dark:text-[#9aa0a6] hover:text-slate-900 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-[#3c4043] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-2.5 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:text-cyan-800 dark:hover:text-cyan-300 transition-colors shrink-0 cursor-pointer"
        >
          {t('cancel')}
        </button>
      </form>

      {/* Real Suggestions List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#2f3136] [.omarvio-oled_&]:divide-neutral-900">
        {suggestions.map((item) => (
          <div
            key={item.id}
            onClick={() => handleSelect(item)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-100 dark:hover:bg-[#28292c] [.omarvio-oled_&]:hover:bg-neutral-950 active:bg-slate-200 dark:active:bg-[#35363a] transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {item.type === 'history' && (
                <History className="w-5 h-5 text-slate-500 dark:text-[#9aa0a6] group-hover:text-cyan-600 dark:group-hover:text-cyan-400 shrink-0" />
              )}
              {item.type === 'bookmark' && (
                <Bookmark className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
              )}
              {item.type === 'url' && (
                <Globe className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              )}
              {item.type === 'trending' && (
                <TrendingUp className="w-5 h-5 text-slate-500 dark:text-[#9aa0a6] group-hover:text-cyan-600 dark:group-hover:text-cyan-400 shrink-0" />
              )}
              {item.type === 'tab' && (
                <div className="w-5 h-5 rounded-md bg-cyan-600/80 border border-cyan-500/50 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                  T
                </div>
              )}
              {item.type === 'instant' && (
                <Calculator className="w-5 h-5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              )}

              <div className="flex flex-col min-w-0">
                <span className="text-sm font-normal text-slate-900 dark:text-[#e3e3e3] truncate group-hover:text-black dark:group-hover:text-white">
                  {item.text}
                </span>
                {item.subtext && (
                  <span className="text-[11px] text-slate-500 dark:text-[#9aa0a6] truncate flex items-center gap-1 font-medium">
                    {item.subtext}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => handleFillInput(e, item.url || item.text)}
              title={tx('Insert into search', 'সার্চ বক্সে বসান')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 dark:text-[#80868b] hover:text-slate-900 dark:hover:text-[#e3e3e3] hover:bg-slate-200 dark:hover:bg-[#3c4043] rounded-xl transition-colors shrink-0 ml-2 cursor-pointer"
            >
              <ArrowUpLeft className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
