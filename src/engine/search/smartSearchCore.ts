/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Open-Audit Remote Search Gateway Stub
 * Delegates multi-source consensus queries to the verified OMARVIO edge endpoint
 * or falls back cleanly to DuckDuckGo Instant/HTML Search. Proprietary ranking &
 * multi-engine aggregation internals remain private on OMARVIO edge infrastructure.
 */

import type { SearchResponse, SearchResultCategory } from './types.ts';
import { duckduckgoAdapter } from './duckduckgoAdapter.ts';
import { OMARVIO_WEB_DOMAIN } from '../version';

export function decodeBase64Utf8(b64Input: string): string {
  try {
    let b64 = b64Input.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

export function cleanAndUnwrapUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return '';
  try {
    const parsed = new URL(trimmed);
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid']) {
      parsed.searchParams.delete(k);
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeCanonicalUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return `${u.hostname.toLowerCase().replace(/^(www|m)\./, '')}${u.pathname.replace(/\/+$/, '') || '/'}`;
  } catch {
    return rawUrl.toLowerCase();
  }
}

export function categorizeResultUrl(url: string): SearchResultCategory {
  const lower = url.toLowerCase();
  if (lower.includes('wikipedia.org')) return 'wiki';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'video';
  if (lower.includes('github.com') || lower.includes('stackoverflow.com')) return 'tech';
  return 'all';
}

export async function executeSmartMultiSearch(
  query: string,
  page = 1,
  lang = 'bn'
): Promise<SearchResponse> {
  const cleanQ = query.trim();
  const startMs = Date.now();
  if (!cleanQ) {
    return { engine: 'omarvio', query: '', results: [], knowledge: null, meta: { page: 1, tookMs: 0 } };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const endpoint = `${OMARVIO_WEB_DOMAIN}/api/search?engine=omarvio&q=${encodeURIComponent(cleanQ)}&page=${page}&lang=${encodeURIComponent(lang)}`;
      const res = await fetch(endpoint, { signal: controller.signal });
      if (res.ok) {
        const payload = (await res.json()) as SearchResponse;
        if (payload && Array.isArray(payload.results)) {
          return payload;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {}

  const fallbackResults = await duckduckgoAdapter.search(cleanQ, page, lang).catch(() => []);
  return {
    engine: 'omarvio',
    query: cleanQ,
    results: fallbackResults,
    knowledge: null,
    meta: {
      page,
      tookMs: Date.now() - startMs,
      fallbackUsed: true,
      cached: false,
      sourcesQueried: ['OMARVIO Edge Gateway', 'DuckDuckGo'],
      sourcesResponded: fallbackResults.length > 0 ? ['DuckDuckGo'] : [],
    },
  };
}
