/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO SEARCH — Zero-Cloudflare-Load Client-First Parallel Search Engine
 * 1. Checks local sessionStorage/RAM LRU cache first (0ms, 0 network).
 * 2. In Electron Desktop, delegates 7-source parallel aggregation directly to user's PC Node engine (0 Cloudflare hits).
 * 3. On Web/Mobile, queries CORS-enabled open knowledge & dev APIs directly from user device in parallel
 *    (Wikipedia bn/en, Wikimedia Commons, DuckDuckGo Instant Answer, GitHub Repos, StackOverflow)
 *    and executes pure client-side CORS parallel APIs with zero edge server dependency.
 */

import type {
  SearchKnowledgeSummary,
  SearchResponse,
  SearchResultCategory,
  SearchResultItem,
} from './types';
import { runNativeAndroidParallelSearch } from '../nativeBridge';

const CACHE_PREFIX = 'omarvio_scache_v2_';
const CACHE_TTL_MS = 15 * 60 * 1000;
const memoryCache = new Map<string, { data: SearchResponse; expires: number }>();

const TRACKING_KEYS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'fbclid', 'gclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'igshid', 'si',
  '_hsenc', '_hsmi', 'ref_src', 'ref_url',
]);

function normalizeUrlClean(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    for (const k of Array.from(u.searchParams.keys())) {
      if (TRACKING_KEYS.has(k.toLowerCase())) u.searchParams.delete(k);
    }
    return u.toString();
  } catch {
    return '';
  }
}

function canonicalKey(raw: string): string {
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
    const p = u.pathname.replace(/\/+$/, '') || '/';
    if (host === 'youtu.be') return `youtube.com/watch?v=${p.slice(1).split('/')[0]}`;
    if (host.endsWith('youtube.com') && p === '/watch') {
      const v = u.searchParams.get('v');
      if (v) return `youtube.com/watch?v=${v}`;
    }
    const q = u.searchParams.get('q') || u.searchParams.get('id') || u.searchParams.get('v') || '';
    return `${host}${p}${q ? `?q=${q}` : ''}`;
  } catch {
    return raw.toLowerCase();
  }
}

function categorize(url: string, title = ''): SearchResultCategory {
  const lu = url.toLowerCase();
  const lt = title.toLowerCase();
  if (lu.endsWith('.pdf') || lu.endsWith('.docx') || lt.includes('[pdf]')) return 'doc';
  if (lu.includes('youtube.com') || lu.includes('youtu.be') || lu.includes('vimeo.com')) return 'video';
  if (lu.includes('wikipedia.org') || lu.includes('britannica.com')) return 'wiki';
  if (lu.includes('github.com') || lu.includes('stackoverflow.com') || lu.includes('developer.mozilla.org')) return 'tech';
  if (lu.includes('/news') || lu.includes('bbc.com') || lu.includes('prothomalo.com') || lu.includes('reuters.com')) return 'news';
  return 'all';
}

function readCachedSearch(key: string): SearchResponse | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && mem.expires > now) {
    return { ...mem.data, meta: { ...(mem.data.meta || {}), cached: true } };
  }
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: SearchResponse; expires: number };
    if (parsed && parsed.expires > now && Array.isArray(parsed.data?.results)) {
      memoryCache.set(key, parsed);
      return { ...parsed.data, meta: { ...(parsed.data.meta || {}), cached: true } };
    }
    sessionStorage.removeItem(CACHE_PREFIX + key);
  } catch {}
  return null;
}

function writeCachedSearch(key: string, data: SearchResponse): void {
  if (!data.results || data.results.length === 0) return;
  const entry = { data, expires: Date.now() + CACHE_TTL_MS };
  memoryCache.set(key, entry);
  if (memoryCache.size > 50) {
    const first = memoryCache.keys().next().value;
    if (first) memoryCache.delete(first);
  }
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {}
}

async function fetchJsonTimed(url: string, timeoutMs = 3800): Promise<any | null> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchDirectWikipedia(q: string, lang: string): Promise<{
  items: SearchResultItem[];
  knowledge: SearchKnowledgeSummary | null;
}> {
  const hosts = lang === 'bn' ? ['bn.wikipedia.org', 'en.wikipedia.org'] : ['en.wikipedia.org'];
  const items: SearchResultItem[] = [];
  let knowledge: SearchKnowledgeSummary | null = null;

  const settled = await Promise.allSettled(
    hosts.map((host) =>
      fetchJsonTimed(
        `https://${host}/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=6&prop=pageimages|extracts|info&inprop=url&exintro=1&explaintext=1&exchars=320&pithumbsize=480`
      ).then((d) => ({ host, d }))
    )
  );

  for (const s of settled) {
    if (s.status !== 'fulfilled' || !s.value.d?.query?.pages) continue;
    const { host, d } = s.value;
    const pages = Object.values(d.query.pages) as any[];
    pages.sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const p of pages) {
      const fullUrl = normalizeUrlClean(String(p.fullurl || `https://${host}/?curid=${p.pageid}`));
      const title = String(p.title || '').trim();
      const extract = String(p.extract || '').trim();
      if (!fullUrl || !title) continue;
      const thumb = p.thumbnail?.source ? String(p.thumbnail.source) : undefined;
      if (!knowledge && extract.length > 40) {
        knowledge = {
          title,
          summary: extract,
          url: fullUrl,
          source: host === 'bn.wikipedia.org' ? (lang === 'bn' ? 'বাংলা উইকিপিডিয়া' : 'Wikipedia (BN)') : 'Wikipedia',
          thumbnail: thumb,
        };
      }
      items.push({
        title: `${title} — Wikipedia`,
        url: fullUrl,
        displayUrl: host,
        snippet: extract || (lang === 'bn' ? `উইকিপিডিয়া নিবন্ধ: ${title}` : `Wikipedia article: ${title}`),
        category: 'wiki',
        thumbnail: thumb,
        source: 'Wikipedia',
        sources: ['Wikipedia'],
      });
    }
  }

  return { items, knowledge };
}

async function fetchDirectDuckDuckGoIA(q: string): Promise<{
  items: SearchResultItem[];
  knowledge: SearchKnowledgeSummary | null;
}> {
  const items: SearchResultItem[] = [];
  let knowledge: SearchKnowledgeSummary | null = null;
  const data = await fetchJsonTimed(
    `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`,
    2200
  );
  if (!data) return { items, knowledge };

  if (data.AbstractText && data.AbstractURL) {
    const clean = normalizeUrlClean(String(data.AbstractURL));
    if (clean) {
      const thumb = data.Image
        ? String(data.Image).startsWith('http')
          ? String(data.Image)
          : `https://duckduckgo.com${data.Image}`
        : undefined;
      knowledge = {
        title: String(data.Heading || q),
        summary: String(data.AbstractText),
        url: clean,
        source: String(data.AbstractSource || 'DuckDuckGo Knowledge'),
        thumbnail: thumb,
      };
      items.push({
        title: String(data.Heading || q),
        url: clean,
        displayUrl: new URL(clean).hostname.replace(/^www\./, ''),
        snippet: String(data.AbstractText).slice(0, 220),
        category: categorize(clean, String(data.Heading || '')),
        thumbnail: thumb,
        source: 'DuckDuckGo',
        sources: ['DuckDuckGo'],
      });
    }
  }

  if (Array.isArray(data.Results)) {
    for (const r of data.Results.slice(0, 4)) {
      const clean = normalizeUrlClean(String(r.FirstURL || ''));
      if (clean && r.Text) {
        items.push({
          title: String(r.Text).split(' - ')[0].slice(0, 120),
          url: clean,
          displayUrl: new URL(clean).hostname.replace(/^www\./, ''),
          snippet: String(r.Text),
          category: categorize(clean, String(r.Text)),
          source: 'DuckDuckGo',
          sources: ['DuckDuckGo'],
        });
      }
    }
  }

  return { items, knowledge };
}

async function fetchDirectDevSources(q: string): Promise<SearchResultItem[]> {
  const items: SearchResultItem[] = [];
  const [gh, so] = await Promise.allSettled([
    fetchJsonTimed(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=4`),
    fetchJsonTimed(
      `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=stackoverflow&q=${encodeURIComponent(q)}&pagesize=3`
    ),
  ]);

  if (gh.status === 'fulfilled' && Array.isArray(gh.value?.items)) {
    for (const repo of gh.value.items.slice(0, 4)) {
      const url = normalizeUrlClean(String(repo.html_url || ''));
      if (!url || !repo.full_name) continue;
      const stars = repo.stargazers_count ? `${Number(repo.stargazers_count).toLocaleString()} stars` : '';
      items.push({
        title: `${repo.full_name} — GitHub`,
        url,
        displayUrl: `github.com/${repo.full_name}`,
        snippet: [repo.language, stars, repo.description].filter(Boolean).join(' · '),
        category: 'tech',
        source: 'GitHub',
        sources: ['GitHub'],
      });
    }
  }

  if (so.status === 'fulfilled' && Array.isArray(so.value?.items)) {
    for (const item of so.value.items.slice(0, 3)) {
      const url = normalizeUrlClean(String(item.link || ''));
      if (!url || !item.title) continue;
      items.push({
        title: String(item.title),
        url,
        displayUrl: 'stackoverflow.com',
        snippet: `StackOverflow · ${item.answer_count || 0} answers · Score ${item.score || 0}`,
        category: 'tech',
        source: 'GitHub',
        sources: ['StackOverflow'],
      });
    }
  }

  return items;
}

async function fetchDirectOpenKnowledgeSources(q: string, lang: string): Promise<{
  items: SearchResultItem[];
  responded: string[];
}> {
  const items: SearchResultItem[] = [];
  const responded: string[] = [];
  const lCode = lang === 'bn' ? 'bn' : 'en';

  const [wd, hn, oa, ol] = await Promise.allSettled([
    fetchJsonTimed(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=${lCode}&uselang=${lCode}&format=json&origin=*&limit=4`,
      2800
    ),
    fetchJsonTimed(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&hitsPerPage=6`,
      2800
    ),
    fetchJsonTimed(
      `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=4`,
      3200
    ),
    fetchJsonTimed(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=3`,
      3000
    ),
  ]);

  if (wd.status === 'fulfilled' && Array.isArray(wd.value?.search) && wd.value.search.length > 0) {
    responded.push('Wikidata');
    for (const ent of wd.value.search.slice(0, 4)) {
      const rawUrl = String(ent.concepturi || ent.url || '');
      const url = normalizeUrlClean(rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl);
      if (!url || !ent.label) continue;
      items.push({
        title: String(ent.label),
        url,
        displayUrl: 'wikidata.org',
        snippet: String(ent.description || (lang === 'bn' ? 'উইকিডাটা তথ্যসূত্র' : 'Wikidata knowledge entity')),
        category: 'wiki',
        source: 'Wikidata',
        sources: ['Wikidata'],
      });
    }
  }

  if (hn.status === 'fulfilled' && Array.isArray(hn.value?.hits) && hn.value.hits.length > 0) {
    responded.push('Hacker News');
    for (const hit of hn.value.hits.slice(0, 6)) {
      const rawUrl = hit.url || (hit.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : '');
      const url = normalizeUrlClean(String(rawUrl));
      if (!url || !hit.title) continue;
      let host = 'news.ycombinator.com';
      try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
      items.push({
        title: String(hit.title),
        url,
        displayUrl: host,
        snippet: `Hacker News · ${hit.points || 0} points · ${hit.num_comments || 0} comments`,
        category: categorize(url, String(hit.title)),
        source: 'Hacker News',
        sources: ['Hacker News'],
      });
    }
  }

  if (oa.status === 'fulfilled' && Array.isArray(oa.value?.results) && oa.value.results.length > 0) {
    responded.push('OpenAlex');
    for (const work of oa.value.results.slice(0, 4)) {
      const url = normalizeUrlClean(String(work.doi || work.id || ''));
      const title = String(work.title || '').trim();
      if (!url || !title) continue;
      let host = 'openalex.org';
      try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
      items.push({
        title,
        url,
        displayUrl: host,
        snippet: `Research · ${work.publication_year || ''} · ${work.cited_by_count || 0} citations`,
        category: 'doc',
        source: 'OpenAlex',
        sources: ['OpenAlex'],
      });
    }
  }

  if (ol.status === 'fulfilled' && Array.isArray(ol.value?.docs) && ol.value.docs.length > 0) {
    responded.push('OpenLibrary');
    for (const doc of ol.value.docs.slice(0, 3)) {
      const url = doc.key ? normalizeUrlClean(`https://openlibrary.org${doc.key}`) : '';
      const title = String(doc.title || '').trim();
      if (!url || !title) continue;
      const author = Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2).join(', ') : '';
      const yr = doc.first_publish_year ? ` (${doc.first_publish_year})` : '';
      items.push({
        title: `${title}${yr}`,
        url,
        displayUrl: 'openlibrary.org',
        snippet: author ? `Book by ${author} — Open Library` : 'Open Library book reference',
        category: 'doc',
        source: 'OpenLibrary',
        sources: ['OpenLibrary'],
      });
    }
  }

  return { items, responded };
}

function scoreAndMergeResults(
  buckets: SearchResultItem[][],
  cleanQ: string
): SearchResultItem[] {
  const merged = new Map<string, { item: SearchResultItem; sources: Set<string>; minRank: number }>();

  for (const list of buckets) {
    list.forEach((item, idx) => {
      const cleanUrl = normalizeUrlClean(item.url);
      if (!cleanUrl || !item.title) return;
      const key = canonicalKey(cleanUrl);
      const srcs = item.sources && item.sources.length > 0 ? item.sources : [item.source || 'Web'];
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, {
          item: { ...item, url: cleanUrl, sources: [...srcs] },
          sources: new Set(srcs),
          minRank: idx,
        });
      } else {
        srcs.forEach((s) => existing.sources.add(s));
        existing.minRank = Math.min(existing.minRank, idx);
        if (item.snippet && (!existing.item.snippet || item.snippet.length > existing.item.snippet.length + 15)) {
          existing.item.snippet = item.snippet;
        }
        if (!existing.item.thumbnail && item.thumbnail) {
          existing.item.thumbnail = item.thumbnail;
        }
      }
    });
  }

  const lowerQ = cleanQ.toLowerCase().trim();
  const tokens = lowerQ.split(/\s+/).filter((t) => t.length >= 2);

  const scored = Array.from(merged.values()).map(({ item, sources, minRank }) => {
    const srcArr = Array.from(sources);
    let score = (srcArr.length - 1) * 40 + Math.max(0, 14 - minRank) * 3;
    if (item.category === 'all') score += 10;
    else if (item.category === 'wiki' || item.category === 'news') score += 6;

    const lt = item.title.toLowerCase();
    const ls = (item.snippet || '').toLowerCase();
    const lu = item.url.toLowerCase();

    if (lowerQ && lt.includes(lowerQ)) score += 28;
    else if (lowerQ && ls.includes(lowerQ)) score += 14;

    if (tokens.length > 0) {
      let tm = 0;
      let bm = 0;
      for (const tok of tokens) {
        if (lt.includes(tok)) tm++;
        else if (ls.includes(tok) || lu.includes(tok)) bm++;
      }
      score += (tm / tokens.length) * 26 + (bm / tokens.length) * 12;
      if (tm === 0 && bm === 0 && srcArr.length === 1) {
        score -= 18;
      }
    }

    if (item.url.startsWith('https://')) score += 5;
    if (item.snippet && item.snippet.length >= 35) score += 4;
    if (typeof item.score === 'number' && item.score > 0) {
      score = Math.max(score, item.score);
    }

    return {
      ...item,
      sources: srcArr,
      source: srcArr[0],
      score: Math.round(score * 10) / 10,
    };
  });

  scored.sort((a, b) => (b.score || 0) - (a.score || 0));

  // Enforce domain diversity so one domain cannot crowd out top results
  const domainCounts = new Map<string, number>();
  const primary: SearchResultItem[] = [];
  const overflow: SearchResultItem[] = [];
  for (const item of scored) {
    let host = item.displayUrl;
    try { host = new URL(item.url).hostname.toLowerCase().replace(/^www\./, ''); } catch {}
    const count = domainCounts.get(host) || 0;
    const cap = host.endsWith('wikipedia.org') || host === 'wikidata.org' ? 2 : 3;
    if (count < cap) {
      domainCounts.set(host, count + 1);
      primary.push(item);
    } else {
      overflow.push(item);
    }
  }
  return [...primary, ...overflow].slice(0, 40);
}

async function fetchDirectWikimediaImages(query: string): Promise<SearchResultItem[]> {
  try {
    const data = await fetchJsonTimed(
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(
        query
      )}&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|mime&iiurlwidth=640`,
      2600
    );
    if (!data) return [];
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
    const items: SearchResultItem[] = [];

    for (const p of pages as any[]) {
      const info = Array.isArray(p?.imageinfo) ? p.imageinfo[0] : null;
      const mime = String(info?.mime || '').toLowerCase();
      const thumb = info?.thumburl || info?.url;
      if (!thumb || (!mime.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif)$/i.test(thumb))) {
        continue;
      }
      const cleanTitle = String(p?.title || query).replace(/^File:/i, '').replace(/\.[^/.]+$/, '');
      items.push({
        title: cleanTitle || query,
        url: info?.descriptionurl || `https://commons.wikimedia.org/?curid=${p.pageid}`,
        displayUrl: 'commons.wikimedia.org',
        snippet: `${cleanTitle} — Wikimedia Commons`,
        category: 'image',
        thumbnail: thumb,
        source: 'Wikimedia',
      });
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * Executes ultra-fast parallel search prioritizing local cache, Electron desktop native Node search,
 * Android native Kotlin search, and direct client-side CORS APIs (100% Zero-Server).
 */
export async function executeClientParallelSearch(
  query: string,
  engineId = 'omarvio',
  lang = 'en'
): Promise<SearchResponse> {
  const cleanQ = query.trim();
  const normalizedEngine = engineId.toLowerCase();
  const cacheKey = `${normalizedEngine}:${lang}:${cleanQ.toLowerCase()}`;

  const cached = readCachedSearch(cacheKey);
  if (cached) return cached;

  const startMs = Date.now();
  const desktopBridge = typeof window !== 'undefined' ? (window as any).OmarvioDesktop : null;

  // Path 1: Running inside Electron Desktop -> run 7-source search directly on user's computer!
  if (desktopBridge && typeof desktopBridge.parallelSearch === 'function') {
    try {
      const desktopRes = (await desktopBridge.parallelSearch(cleanQ, normalizedEngine, lang)) as SearchResponse;
      if (desktopRes && Array.isArray(desktopRes.results) && desktopRes.results.length > 0) {
        writeCachedSearch(cacheKey, desktopRes);
        return desktopRes;
      }
    } catch {}
  }

  // Path 1b: Running inside Android APK -> run parallel search directly from phone's network via Kotlin bridge
  try {
    const androidRes = await runNativeAndroidParallelSearch<SearchResponse>(cleanQ, normalizedEngine, lang);
    if (androidRes && Array.isArray(androidRes.results) && androidRes.results.length > 0) {
      writeCachedSearch(cacheKey, androidRes);
      return androidRes;
    }
  } catch {}

  // Path 2: 100% Client-side direct CORS APIs in parallel (Zero-Server)
  const isSmart = normalizedEngine === 'omarvio' || normalizedEngine === 'smart';

  const directWikiPromise = fetchDirectWikipedia(cleanQ, lang);
  const directDdgPromise = fetchDirectDuckDuckGoIA(cleanQ);
  const directDevPromise = isSmart ? fetchDirectDevSources(cleanQ) : Promise.resolve([]);
  const directOpenPromise = isSmart
    ? fetchDirectOpenKnowledgeSources(cleanQ, lang)
    : Promise.resolve({ items: [], responded: [] });
  const directWikimediaPromise = fetchDirectWikimediaImages(cleanQ);

  const [wikiData, ddgData, devItems, openData, wikimediaItems] = await Promise.all([
    directWikiPromise,
    directDdgPromise,
    directDevPromise,
    directOpenPromise,
    directWikimediaPromise,
  ]);

  const knowledge = wikiData.knowledge || ddgData.knowledge || null;
  const mergedResults = scoreAndMergeResults(
    [wikiData.items, ddgData.items, devItems, openData.items, wikimediaItems],
    cleanQ
  );

  const sourceSet = new Set<string>();
  if (wikiData.items.length > 0) sourceSet.add('Wikipedia');
  if (ddgData.items.length > 0) sourceSet.add('DuckDuckGo');
  if (devItems.length > 0) sourceSet.add('GitHub');
  for (const sName of openData.responded) sourceSet.add(sName);
  if (wikimediaItems.length > 0) sourceSet.add('Wikimedia');

  const response: SearchResponse = {
    engine: normalizedEngine,
    query: cleanQ,
    results: mergedResults,
    knowledge,
    meta: {
      page: 1,
      tookMs: Date.now() - startMs,
      cached: false,
      fallbackUsed: false,
      sourcesQueried: [
        'Wikipedia',
        'Wikidata',
        'DuckDuckGo',
        'Hacker News',
        'OpenAlex',
        'OpenLibrary',
        'GitHub',
        'StackOverflow',
        'Wikimedia',
      ],
      sourcesResponded: Array.from(sourceSet),
      totalBeforeDedup:
        wikiData.items.length +
        ddgData.items.length +
        devItems.length +
        openData.items.length +
        wikimediaItems.length,
    },
  };

  writeCachedSearch(cacheKey, response);
  return response;
}
