/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Module M1 Search Gateway Dispatcher
 * Supports OMARVIO Smart Multi-Source Search ('omarvio' / 'smart') + individual engines,
 * normalized responses, 3s provider timeout, 10-minute cache, auto-fallback.
 */

import type { SearchEngineAdapter, SearchResponse, SearchResultItem } from './types.ts';
import { duckduckgoAdapter } from './duckduckgoAdapter.ts';
import { googleAdapter } from './googleAdapter.ts';
import { braveAdapter } from './braveAdapter.ts';
import { executeSmartMultiSearch, queryKeylessFallbackWebSources } from './smartSearchCore.ts';

const adapters: Record<string, SearchEngineAdapter> = {
  duckduckgo: duckduckgoAdapter,
  google: googleAdapter,
  brave: braveAdapter,
};

interface CacheRecord {
  data: SearchResponse;
  expires: number;
}
const searchCache = new Map<string, CacheRecord>();

function getCacheKey(engine: string, query: string, page: number, lang: string): string {
  return `${engine}:${lang}:${page}:${query.toLowerCase().trim()}`;
}

export function clearSearchGatewayCache(): number {
  const cleared = searchCache.size;
  searchCache.clear();
  return cleared;
}

export async function executeGatewaySearch(
  engineId = 'omarvio',
  query: string,
  page = 1,
  lang = 'bn'
): Promise<SearchResponse> {
  const cleanQ = query.trim();
  const normalizedEngine = engineId.toLowerCase();

  if (!cleanQ) {
    return {
      engine: normalizedEngine,
      query: '',
      results: [],
      meta: { page: 1, tookMs: 0 },
    };
  }

  const cacheKey = getCacheKey(normalizedEngine, cleanQ, page, lang);
  const now = Date.now();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expires > now) {
    return {
      ...cached.data,
      meta: {
        ...cached.data.meta,
        cached: true,
      },
    };
  }

  // OMARVIO Smart Multi-Source Search (7 parallel sources, consensus ranked)
  if (normalizedEngine === 'omarvio' || normalizedEngine === 'smart') {
    const smartResponse = await executeSmartMultiSearch(cleanQ, page, lang);
    if (smartResponse.results.length > 0) {
      searchCache.set(cacheKey, {
        data: smartResponse,
        expires: now + 10 * 60 * 1000,
      });
      if (searchCache.size > 150) {
        const firstKey = searchCache.keys().next().value;
        if (firstKey) searchCache.delete(firstKey);
      }
    }
    return smartResponse;
  }

  const startMs = Date.now();
  const primaryAdapter = adapters[normalizedEngine] || adapters.google || duckduckgoAdapter;
  let results: SearchResultItem[] = [];
  let fallbackUsed = false;

  try {
    results = await primaryAdapter.search(cleanQ, page, lang);
  } catch {
    // Primary failed
  }

  if ((!results || results.length === 0) && primaryAdapter.id !== 'duckduckgo') {
    try {
      results = await duckduckgoAdapter.search(cleanQ, page, lang);
      fallbackUsed = true;
    } catch {
      results = [];
    }
  }

  if (!results || results.length === 0) {
    try {
      results = await queryKeylessFallbackWebSources(cleanQ, lang);
      fallbackUsed = results.length > 0;
    } catch {
      results = [];
    }
  }

  const response: SearchResponse = {
    engine: primaryAdapter.id,
    query: cleanQ,
    results,
    meta: {
      page,
      tookMs: Date.now() - startMs,
      fallbackUsed,
      cached: false,
    },
  };

  if (results.length > 0) {
    searchCache.set(cacheKey, {
      data: response,
      expires: now + 10 * 60 * 1000,
    });
    if (searchCache.size > 150) {
      const firstKey = searchCache.keys().next().value;
      if (firstKey) searchCache.delete(firstKey);
    }
  }

  return response;
}

/**
 * Autocomplete suggestions endpoint helper
 */
export async function fetchSearchSuggestions(query: string, engine = 'google'): Promise<string[]> {
  const cleanQ = query.trim();
  if (!cleanQ) return [];

  const isBengali = /[\u0980-\u09FF]/.test(cleanQ) || engine.toLowerCase() === 'bn';
  const hl = isBengali ? 'bn' : 'en';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);

  const collected: string[] = [];
  const seen = new Set<string>([cleanQ.toLowerCase()]);
  const pushUnique = (item: unknown) => {
    if (typeof item !== 'string') return;
    const trimmed = item.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);
    collected.push(trimmed);
  };

  try {
    const googleTask = fetch(
      `https://suggestqueries.google.com/complete/search?client=chrome&hl=${hl}&q=${encodeURIComponent(cleanQ)}`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: any) => {
        if (Array.isArray(data) && Array.isArray(data[1])) {
          data[1].slice(0, 8).forEach(pushUnique);
        }
      })
      .catch(() => {});

    const wikiHost = isBengali ? 'bn.wikipedia.org' : 'en.wikipedia.org';
    const wikiTask = fetch(
      `https://${wikiHost}/w/api.php?action=opensearch&origin=*&search=${encodeURIComponent(cleanQ)}&limit=5&namespace=0&format=json`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: any) => {
        if (Array.isArray(data) && Array.isArray(data[1])) {
          data[1].slice(0, 5).forEach(pushUnique);
        }
      })
      .catch(() => {});

    await Promise.allSettled([googleTask, wikiTask]);
  } finally {
    clearTimeout(timeout);
  }

  return collected.slice(0, 8);
}
