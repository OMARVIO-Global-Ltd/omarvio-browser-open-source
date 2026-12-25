/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Unified Always-On Live Search Suggestions Engine
 * Zero-latency local matches (Tabs, Bookmarks, History) + live web autocomplete
 * via DuckDuckGo & Wikipedia OpenSearch (CORS), with automatic offline fallback.
 */

import type { Tab } from '../../types/browser';
import { getBookmarks } from '../bookmarks';
import { getBrowsingHistory } from '../history';
import { getLanguage, tx as moduleTx } from '../i18n';
import { evaluateInstantOmnibox } from '../speedEngine';
import { ensureLiveCurrencyRates } from '../currency';

export interface UnifiedSuggestion {
  id: string;
  text: string;
  subtext?: string;
  url?: string;
  source: 'tab' | 'bookmark' | 'history' | 'web' | 'trending' | 'url' | 'instant';
  targetTabId?: string;
  copyValue?: string;
}

const LIVE_CACHE = new Map<string, { items: string[]; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function isLikelyDomainOrUrl(raw: string): boolean {
  const q = raw.trim();
  if (!q || q.includes(' ')) return false;
  if (/^https?:\/\//i.test(q)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(q);
}

export function getInstantLocalSuggestions(
  rawQuery: string,
  options?: {
    tabs?: Tab[];
    includeDirectQuery?: boolean;
    includeEmptyTrending?: boolean;
    maxItems?: number;
  }
): UnifiedSuggestion[] {
  const qRaw = rawQuery.trim();
  const q = qRaw.toLowerCase();
  const tabs = options?.tabs || [];
  const maxItems = options?.maxItems ?? 10;
  const seenText = new Set<string>();
  const results: UnifiedSuggestion[] = [];

  const pushUnique = (item: UnifiedSuggestion) => {
    const key = `${item.source === 'tab' ? 'tab:' : ''}${(item.url || item.text).toLowerCase()}`;
    if (seenText.has(key)) return;
    seenText.add(key);
    results.push(item);
  };

  if (qRaw) {
    if (/^(-?\d+(?:\.\d+)?)\s*[a-zA-Z]+\s+(?:to|in)\s+[a-zA-Z]+$/i.test(qRaw)) {
      void ensureLiveCurrencyRates(false);
    }
    const instant = evaluateInstantOmnibox(qRaw);
    if (instant) {
      pushUnique({
        id: 'instant-calc',
        source: 'instant',
        text: `${instant.label} ${instant.answer}`,
        subtext: moduleTx('Instant 0.01s Answer (Tap to copy)', 'তাৎক্ষণিক ০.০১ সে. উত্তর (কপি করতে ট্যাপ)'),
        copyValue: instant.copyValue,
      });
    }
  }

  if (qRaw && options?.includeDirectQuery !== false) {
    const isUrl = isLikelyDomainOrUrl(qRaw);
    pushUnique({
      id: 'direct-query',
      source: isUrl ? 'url' : 'web',
      text: qRaw,
      url: isUrl ? (qRaw.startsWith('http') ? qRaw : `https://${qRaw}`) : undefined,
      subtext: isUrl
        ? moduleTx('Open website directly', 'সরাসরি ওয়েবসাইটে যান')
        : moduleTx('OMARVIO Search', 'OMARVIO সার্চ'),
    });
  }

  // 0. Cross-App Direct Link & Official OMARVIO Server Suggestions
  const crossAppDirectory: Array<{
    id: string;
    keys: string[];
    text: string;
    url: string;
    subtextEn: string;
    subtextBn: string;
  }> = [
    {
      id: 'app-omarvio-hub',
      keys: ['omarvio', 'omar view', 'omervio', 'omarbio', 'umarvio', 'ওমারভিও', 'ওমর ভিউ', 'ওমর', 'omr'],
      text: 'OMARVIO BROWSER · Official Hub',
      url: 'https://omarvio-browser.pages.dev/',
      subtextEn: 'Official OMARVIO Server · Zero-Telemetry Privacy Browser',
      subtextBn: 'অফিসিয়াল ওমারভিও সার্ভার · বিজ্ঞাপনমুক্ত প্রাইভেট ব্রাউজার',
    },
    {
      id: 'app-omarvio-store',
      keys: ['omarvio', 'omar view', 'store', 'app', 'ওমারভিও', 'ওমর ভিউ', 'স্টোর'],
      text: 'OMARVIO App Store · Official Releases',
      url: 'https://omarvio-app.pages.dev/',
      subtextEn: 'Official OMARVIO App Store & Android APK Downloads',
      subtextBn: 'অফিসিয়াল ওমারভিও অ্যাপ স্টোর ও Android APK',
    },
    {
      id: 'app-omarvio-global',
      keys: ['omarvio', 'global', 'company', 'ltd', 'website', 'ওমারভিও'],
      text: 'OMARVIO GLOBAL LTD. · Official Website',
      url: 'https://omarvio.pages.dev/',
      subtextEn: 'Official Company Website · https://omarvio.pages.dev',
      subtextBn: 'অফিসিয়াল কোম্পানি ওয়েবসাইট · https://omarvio.pages.dev',
    },
    {
      id: 'app-facebook',
      keys: ['facebook', 'fb', 'ফেসবুক', 'fb.com', 'l.facebook'],
      text: 'Facebook · Open Ad-Free in OMARVIO',
      url: 'https://m.facebook.com/',
      subtextEn: 'Opens Facebook links without trackers or login popups',
      subtextBn: 'ট্র্যাকার ও অবাঞ্ছিত বিজ্ঞাপন ছাড়াই ফেসবুক খুলুন',
    },
    {
      id: 'app-linkedin',
      keys: ['linkedin', 'in', 'লিংকডইন', 'lnkd'],
      text: 'LinkedIn · Open Cleanly in OMARVIO',
      url: 'https://www.linkedin.com/',
      subtextEn: 'Open LinkedIn jobs, posts & shared links cleanly',
      subtextBn: 'লিংকডইন পোস্ট ও শেয়ার করা লিংক পরিষ্কারভাবে খুলুন',
    },
    {
      id: 'app-youtube',
      keys: ['youtube', 'yt', 'ইউটিউব', 'youtu.be'],
      text: 'YouTube · Ad-Free + Background PiP',
      url: 'https://m.youtube.com/',
      subtextEn: 'Play with ad shield, PiP minimize & screen-off audio',
      subtextBn: 'অ্যাড শিল্ড, মিনিমাইজ PiP ও স্ক্রিন-অফ অডিওসহ চালাতে ট্যাপ করুন',
    },
    {
      id: 'app-instagram',
      keys: ['instagram', 'insta', 'ig', 'ইনস্টাগ্রাম'],
      text: 'Instagram · Tracker-Free Web App',
      url: 'https://www.instagram.com/',
      subtextEn: 'Browse profiles & reels links safely inside OMARVIO',
      subtextBn: 'ট্র্যাকিং ছাড়াই ইনস্টাগ্রাম রিলস ও লিংক দেখুন',
    },
    {
      id: 'app-whatsapp',
      keys: ['whatsapp', 'wa', 'হোয়াটসঅ্যাপ'],
      text: 'WhatsApp Web · Direct Link Opener',
      url: 'https://web.whatsapp.com/',
      subtextEn: 'Open WhatsApp & shared chat links inside OMARVIO',
      subtextBn: 'হোয়াটসঅ্যাপ ও শেয়ার করা চ্যাট লিংক ওপেন করুন',
    },
    {
      id: 'app-telegram',
      keys: ['telegram', 'tg', 't.me', 'টেলিগ্রাম'],
      text: 'Telegram Web · Fast Link Viewer',
      url: 'https://web.telegram.org/',
      subtextEn: 'Open Telegram channels & direct download links',
      subtextBn: 'টেলিগ্রাম চ্যানেল ও সরাসরি ডাউনলোড লিংক খুলুন',
    },
    {
      id: 'app-x',
      keys: ['twitter', 'x.com', 'tweet', 'টুইটার'],
      text: 'X (Twitter) · Ad-Free Reader',
      url: 'https://x.com/',
      subtextEn: 'Open X posts & threads without ad trackers',
      subtextBn: 'বিজ্ঞাপন ট্র্যাকার ছাড়াই X (টুইটার) পোস্ট পড়ুন',
    },
    {
      id: 'app-github',
      keys: ['github', 'git', 'apk', 'omarvio'],
      text: 'GitHub · OMARVIO Official APK & PC Releases',
      url: 'https://github.com/omarvio-live/omarvio.browser.apk',
      subtextEn: 'Official signed releases & open-source packages',
      subtextBn: 'অফিসিয়াল ভেরিফাইড APK ও ডেস্কটপ রিলিজ',
    },
  ];

  if (q.length >= 2) {
    for (const appEntry of crossAppDirectory) {
      const matched = appEntry.keys.some((k) =>
        k.length <= 2 ? q === k : k.startsWith(q) || q.includes(k)
      );
      if (matched) {
        pushUnique({
          id: appEntry.id,
          source: 'url',
          text: appEntry.text,
          url: appEntry.url,
          subtext: moduleTx(appEntry.subtextEn, appEntry.subtextBn),
        });
      }
      if (results.length >= maxItems) return results.slice(0, maxItems);
    }
  }

  // 1. Open Tabs matching query
  for (const tab of tabs) {
    if (!tab.url) continue;
    const matches =
      !q ||
      (tab.title || '').toLowerCase().includes(q) ||
      tab.url.toLowerCase().includes(q);
    if (matches) {
      pushUnique({
        id: `tab-${tab.id}`,
        source: 'tab',
        text: tab.title || tab.url,
        subtext: `${moduleTx('Switch to open tab', 'খোলা ট্যাবে যান')} · ${tab.url}`,
        url: tab.url,
        targetTabId: tab.id,
      });
    }
    if (results.length >= maxItems) return results.slice(0, maxItems);
  }

  // 2. Saved Bookmarks
  for (const bm of getBookmarks().slice(0, 12)) {
    const matches =
      !q ||
      (bm.title || '').toLowerCase().includes(q) ||
      (bm.url || '').toLowerCase().includes(q);
    if (matches) {
      pushUnique({
        id: `bm-${bm.id}`,
        source: 'bookmark',
        text: bm.title || bm.url,
        subtext: bm.url,
        url: bm.url,
      });
    }
    if (results.length >= maxItems) return results.slice(0, maxItems);
  }

  // 3. Browsing History
  for (const h of getBrowsingHistory().slice(0, 20)) {
    const matches =
      !q ||
      (h.title || '').toLowerCase().includes(q) ||
      (h.url || '').toLowerCase().includes(q) ||
      (h.domain || '').toLowerCase().includes(q);
    if (matches) {
      pushUnique({
        id: `hist-${h.id}`,
        source: 'history',
        text: h.title || h.domain || h.url,
        subtext: h.url,
        url: h.url,
      });
    }
    if (results.length >= maxItems) return results.slice(0, maxItems);
  }

  // 4. Trending fallback when query is empty or matches curated topics
  if (!q || options?.includeEmptyTrending) {
    const trendingItems: UnifiedSuggestion[] = [
      {
        id: 'tr-1',
        source: 'trending',
        text: moduleTx('Bangladesh cricket live score today', 'বাংলাদেশ ক্রিকেট লাইভ স্কোর আজ'),
        subtext: moduleTx('Trending search', 'জনপ্রিয় সার্চ'),
      },
      {
        id: 'tr-2',
        source: 'trending',
        text: moduleTx('Latest world breaking news', 'আজকের সর্বশেষ সংবাদ'),
        subtext: moduleTx('Trending news', 'জনপ্রিয় সংবাদ'),
      },
      {
        id: 'tr-3',
        source: 'trending',
        text: moduleTx('Local weather forecast today', 'আজকের আবহাওয়ার পূর্বাভাস'),
        subtext: moduleTx('Weather', 'আবহাওয়া'),
      },
      {
        id: 'tr-4',
        source: 'url',
        text: moduleTx('en.wikipedia.org', 'bn.m.wikipedia.org'),
        url: moduleTx('https://en.wikipedia.org', 'https://bn.m.wikipedia.org'),
        subtext: moduleTx('Ad-free encyclopedia', 'বিজ্ঞাপনমুক্ত বিশ্বকোষ'),
      },
    ];

    for (const tr of trendingItems) {
      if (!q || tr.text.toLowerCase().includes(q)) {
        pushUnique(tr);
      }
      if (results.length >= maxItems) break;
    }
  }

  return results.slice(0, maxItems);
}

/**
 * Fetches live autocomplete suggestions directly from CORS-enabled Wikipedia OpenSearch
 * and DuckDuckGo AC API, with a fast heuristic fallback if offline.
 */
export async function fetchLiveWebSuggestions(
  rawQuery: string,
  signal?: AbortSignal
): Promise<string[]> {
  const cleanQ = rawQuery.trim();
  if (!cleanQ || isLikelyDomainOrUrl(cleanQ)) return [];

  const isBengaliQuery = /[\u0980-\u09FF]/.test(cleanQ);
  const activeLang = getLanguage();
  const langCode = isBengaliQuery ? 'bn' : activeLang === 'bn' ? 'bn' : 'en';
  const cacheKey = `${langCode}:${cleanQ.toLowerCase()}`;

  const cached = LIVE_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const collected: string[] = [];
  const seen = new Set<string>([cleanQ.toLowerCase()]);

  const addCandidate = (s: unknown) => {
    if (typeof s !== 'string') return;
    const trimmed = s.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);
    collected.push(trimmed);
  };

  const createTimedSignal = (ms: number): { sig: AbortSignal; cleanup: () => void } => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), ms);
    const onParentAbort = () => ctrl.abort();
    if (signal) {
      if (signal.aborted) ctrl.abort();
      else signal.addEventListener('abort', onParentAbort, { once: true });
    }
    return {
      sig: ctrl.signal,
      cleanup: () => {
        window.clearTimeout(timer);
        signal?.removeEventListener('abort', onParentAbort);
      },
    };
  };

  const fetchDdgSuggest = async (): Promise<void> => {
    const { sig, cleanup } = createTimedSignal(1800);
    try {
      const res = await fetch(
        `https://duckduckgo.com/ac/?q=${encodeURIComponent(cleanQ)}&type=list`,
        { signal: sig }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[1])) {
        data[1].forEach(addCandidate);
      }
    } catch {
      // Non-fatal; Wikipedia/fallback covers it
    } finally {
      cleanup();
    }
  };

  const fetchWikiSuggest = async (): Promise<void> => {
    const { sig, cleanup } = createTimedSignal(1800);
    try {
      const wikiHost = isBengaliQuery ? 'bn.wikipedia.org' : `${langCode === 'bn' ? 'bn' : 'en'}.wikipedia.org`;
      const url = `https://${wikiHost}/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQ)}&limit=6&namespace=0&format=json&origin=*`;
      const res = await fetch(url, { signal: sig });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[1])) {
        data[1].forEach(addCandidate);
      }
    } catch {
      // Non-fatal
    } finally {
      cleanup();
    }
  };

  await Promise.allSettled([fetchDdgSuggest(), fetchWikiSuggest()]);

  // Guaranteed contextual fallback if both network requests return empty
  if (collected.length === 0) {
    const suffixHints = isBengaliQuery || langCode === 'bn'
      ? ['সংবাদ', 'ভিডিও', 'উইকিপিডিয়া', 'পিডিএফ']
      : ['news', 'wikipedia', 'guide', 'official'];
    suffixHints.forEach((hint) => addCandidate(`${cleanQ} ${hint}`));
  }

  const finalItems = collected.slice(0, 8);
  if (finalItems.length > 0 && !signal?.aborted) {
    LIVE_CACHE.set(cacheKey, {
      items: finalItems,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    if (LIVE_CACHE.size > 150) {
      const oldest = LIVE_CACHE.keys().next().value;
      if (oldest) LIVE_CACHE.delete(oldest);
    }
  }

  return finalItems;
}

export function mergeLocalAndLiveSuggestions(
  localItems: UnifiedSuggestion[],
  liveStrings: string[],
  maxItems = 10
): UnifiedSuggestion[] {
  const merged = [...localItems];
  const seen = new Set(
    localItems.map((i) => (i.url || i.text).trim().toLowerCase())
  );

  for (let i = 0; i < liveStrings.length && merged.length < maxItems; i++) {
    const text = liveStrings[i].trim();
    const lower = text.toLowerCase();
    if (!text || seen.has(lower)) continue;
    seen.add(lower);
    merged.push({
      id: `live-${i}-${lower}`,
      source: 'web',
      text,
      subtext: moduleTx('Search suggestion', 'সার্চ সাজেশন'),
    });
  }

  return merged.slice(0, maxItems);
}
