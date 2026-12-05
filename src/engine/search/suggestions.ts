/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Unified Always-On Live Search Suggestions Engine
 * Zero-latency local matches (Tabs, Bookmarks, History) + live web autocomplete
 * via Wikipedia OpenSearch (CORS) & /api/suggest, with automatic offline fallback.
 */

import type { Tab } from '../../types/browser';
import { getBookmarks } from '../bookmarks';
import { getBrowsingHistory } from '../history';
import { getLanguage, tx as moduleTx } from '../i18n';
import { evaluateInstantOmnibox } from '../speedEngine';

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
 * Fetches live autocomplete suggestions from CORS-enabled Wikipedia OpenSearch
 * plus same-origin /api/suggest, with a fast heuristic fallback if offline.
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

  const fetchApiSuggest = async (): Promise<void> => {
    const { sig, cleanup } = createTimedSignal(1800);
    try {
      const res = await fetch(
        `/api/suggest?q=${encodeURIComponent(cleanQ)}&hl=${encodeURIComponent(langCode)}`,
        { signal: sig }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.suggestions)) {
        data.suggestions.forEach(addCandidate);
      }
    } catch {
      // Non-fatal; fallback/Wikipedia covers it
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

  await Promise.allSettled([fetchApiSuggest(), fetchWikiSuggest()]);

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
