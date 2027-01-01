/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO Smart Multi-Source Search Core (Zero Tracking · Pure Web APIs)
 * Queries 7+ real upstream sources in parallel, strips tracking redirects & UTM params,
 * blocks known ad/spam hosts, deduplicates canonical URLs, and ranks by cross-engine
 * consensus and domain credibility.
 */

import type {
  SearchKnowledgeSummary,
  SearchResponse,
  SearchResultCategory,
  SearchResultItem,
} from './types.ts';
import { getSearchSecrets } from '../../config/env.ts';
import { OMARVIO_APP_VERSION } from '../version.ts';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
const POLITE_BOT_UA = 'OmarvioBrowser/2.0 (+https://omarvio-browser.pages.dev)';

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'si',
  '_hsenc',
  '_hsmi',
  'ref_src',
  'ref_url',
  'usg',
  'sa',
]);

const BLOCKED_SPAM_OR_AD_HOSTS = [
  'doubleclick.net',
  'adservice.google.',
  'googlesyndication.com',
  'googleadservices.com',
  'taboola.com',
  'outbrain.com',
  'popads.net',
  'propellerads.com',
  'adnxs.com',
  'criteo.com',
];

const HIGH_TRUST_HOSTS = [
  'wikipedia.org',
  'wikimedia.org',
  'britannica.com',
  'who.int',
  'un.org',
  'mozilla.org',
  'developer.mozilla.org',
  'w3.org',
  'nih.gov',
  'mit.edu',
  'stanford.edu',
  'harvard.edu',
  'bangladesh.gov.bd',
];

const ESTABLISHED_HOSTS = [
  'github.com',
  'stackoverflow.com',
  'youtube.com',
  'reuters.com',
  'bbc.com',
  'apnews.com',
  'prothomalo.com',
  'bdnews24.com',
  'thedailystar.net',
  'jugantor.com',
  'facebook.com',
  'linkedin.com',
  'reddit.com',
  'npmjs.com',
  'pypi.org',
  'docs.python.org',
];

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function decodeBase64Utf8(b64Input: string): string {
  try {
    let b64 = b64Input.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

export function cleanAndUnwrapUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  let candidate = decodeHtmlEntities(rawUrl).trim();

  // Unwrap Bing click-tracking redirect (?u=a1...)
  if (candidate.includes('bing.com/ck/a')) {
    const m = candidate.match(/[?&]u=([^&]+)/);
    if (m) {
      let b64 = m[1];
      if (b64.startsWith('a1')) b64 = b64.slice(2);
      const decoded = decodeBase64Utf8(b64);
      if (decoded.startsWith('http')) candidate = decoded;
    }
  }

  // Unwrap DuckDuckGo redirect (?uddg=...)
  if (candidate.includes('duckduckgo.com/l/') || candidate.includes('uddg=')) {
    const m = candidate.match(/[?&]uddg=([^&]+)/);
    if (m) {
      try {
        candidate = decodeURIComponent(m[1]);
      } catch {}
    }
  }

  // Unwrap Google / Facebook link shims
  if (candidate.includes('l.facebook.com/l.php') || candidate.includes('google.com/url')) {
    try {
      const parsed = new URL(candidate);
      const target = parsed.searchParams.get('u') || parsed.searchParams.get('q');
      if (target && target.startsWith('http')) candidate = target;
    } catch {}
  }

  if (!candidate.startsWith('http://') && !candidate.startsWith('https://')) {
    return '';
  }

  try {
    const parsed = new URL(candidate);
    const hostLower = parsed.hostname.toLowerCase();
    const pathLower = parsed.pathname.toLowerCase();
    if (
      (hostLower.includes('duckduckgo.com') && pathLower.startsWith('/y.js')) ||
      (hostLower.includes('bing.com') && pathLower.startsWith('/aclick')) ||
      BLOCKED_SPAM_OR_AD_HOSTS.some((bad) => hostLower.includes(bad))
    ) {
      return '';
    }
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeCanonicalUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
    let path = u.pathname.replace(/\/+$/, '');
    if (!path) path = '/';

    // Preserve YouTube video ID as canonical key
    if (host === 'youtu.be') {
      const vid = path.slice(1).split('/')[0];
      if (vid) return `youtube.com/watch?v=${vid}`;
    }
    if (host.endsWith('youtube.com') && path === '/watch') {
      const v = u.searchParams.get('v');
      if (v) return `youtube.com/watch?v=${v}`;
    }

    // Keep meaningful identifying query params only
    const keepParams = new URLSearchParams();
    for (const k of ['q', 'id', 'p', 'curid', 'v']) {
      const val = u.searchParams.get(k);
      if (val) keepParams.set(k, val);
    }
    const qs = keepParams.toString();
    return `${host}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return rawUrl.toLowerCase();
  }
}

function getDisplayHost(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./i, '');
    const path = u.pathname !== '/' ? u.pathname : '';
    const trimmedPath = path.length > 36 ? `${path.slice(0, 36)}…` : path;
    return `${host}${trimmedPath}`;
  } catch {
    return rawUrl;
  }
}

export function categorizeResultUrl(url: string, title = ''): SearchResultCategory {
  const lower = url.toLowerCase();
  const lowerTitle = title.toLowerCase();

  if (
    lower.endsWith('.pdf') ||
    lower.endsWith('.doc') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.ppt') ||
    lower.endsWith('.pptx') ||
    lowerTitle.includes('[pdf]')
  ) {
    return 'doc';
  }
  if (
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('vimeo.com')
  ) {
    return 'video';
  }
  if (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp') ||
    lower.includes('commons.wikimedia.org/wiki/file:') ||
    lower.includes('upload.wikimedia.org/')
  ) {
    return 'image';
  }
  if (lower.includes('wikipedia.org') || lower.includes('britannica.com')) {
    return 'wiki';
  }
  if (
    lower.includes('github.com') ||
    lower.includes('stackoverflow.com') ||
    lower.includes('news.ycombinator.com') ||
    lower.includes('developer.mozilla.org')
  ) {
    return 'tech';
  }
  if (
    lower.includes('/news') ||
    lower.includes('news.google.com') ||
    lower.includes('prothomalo.com') ||
    lower.includes('bbc.com') ||
    lower.includes('bdnews24.com') ||
    lower.includes('thedailystar.net') ||
    lower.includes('reuters.com') ||
    lower.includes('jugantor.com')
  ) {
    return 'news';
  }
  return 'all';
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 2600
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface SourceHit {
  item: SearchResultItem;
  rankIndex: number;
  sourceName: string;
}

interface SourceOutcome {
  sourceName: string;
  hits: SourceHit[];
  knowledge?: SearchKnowledgeSummary | null;
}

// 1. Microsoft Bing Web Search
async function queryBingSource(query: string, lang: string): Promise<SourceOutcome> {
  try {
    const res = await fetchWithTimeout(
      `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=${lang === 'bn' ? 'bn' : 'en'}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': lang === 'bn' ? 'bn,en-US;q=0.8' : 'en-US,en;q=0.9',
        },
      },
      2800
    );
    if (!res.ok) return { sourceName: 'Bing', hits: [] };
    const html = await res.text();
    const blocks = html.split('<li class="b_algo"');
    const hits: SourceHit[] = [];

    for (let i = 1; i < Math.min(blocks.length, 13); i++) {
      const b = blocks[i];
      const titleMatch = b.match(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h2>/);
      if (!titleMatch) continue;
      const cleanUrl = cleanAndUnwrapUrl(titleMatch[1]);
      const title = decodeHtmlEntities(titleMatch[2].replace(/<[^>]+>/g, ''));
      if (!cleanUrl || !title) continue;

      const snipMatch =
        b.match(/<p class="b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/) ||
        b.match(/<div class="b_caption"[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/) ||
        b.match(/<p[^>]*>([\s\S]*?)<\/p>/);
      const snippet = snipMatch
        ? decodeHtmlEntities(snipMatch[1].replace(/<[^>]+>/g, ''))
        : '';

      const cat = categorizeResultUrl(cleanUrl, title);
      let thumbnail: string | undefined;
      if (cat === 'video') {
        const ytMatch = cleanUrl.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/);
        if (ytMatch) thumbnail = `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
      }
      if (!thumbnail) {
        const imgMatch = b.match(/<img[^>]+(?:data-src|src)=["']([^"']+)["']/i);
        if (imgMatch && imgMatch[1]) {
          let rawImg = decodeHtmlEntities(imgMatch[1]).trim();
          if (rawImg.startsWith('//')) rawImg = `https:${rawImg}`;
          if (
            rawImg.startsWith('http') &&
            !/1x1|pixel|spacer|beacon|clear\.gif/i.test(rawImg)
          ) {
            thumbnail = rawImg;
          }
        }
      }

      hits.push({
        sourceName: 'Bing',
        rankIndex: hits.length,
        item: {
          title,
          url: cleanUrl,
          displayUrl: getDisplayHost(cleanUrl),
          snippet,
          category: cat,
          thumbnail,
          source: 'Bing',
        },
      });
    }
    return { sourceName: 'Bing', hits };
  } catch {
    return { sourceName: 'Bing', hits: [] };
  }
}

// 1b. Microsoft Bing Images Async Source (Genuine Web Image Search)
async function queryBingImagesSource(query: string, lang: string): Promise<SourceOutcome> {
  try {
    const res = await fetchWithTimeout(
      `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=1&count=12&adlt=moderate&setlang=${lang === 'bn' ? 'bn' : 'en'}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': lang === 'bn' ? 'bn,en-US;q=0.8' : 'en-US,en;q=0.9',
        },
      },
      2600
    );
    if (!res.ok) return { sourceName: 'Bing Images', hits: [] };
    const html = await res.text();
    const hits: SourceHit[] = [];
    const seen = new Set<string>();
    const metaRegex = /m="(\{[^"]+\})"/g;
    let mMatch: RegExpExecArray | null;

    while ((mMatch = metaRegex.exec(html)) !== null && hits.length < 10) {
      try {
        const jsonRaw = decodeHtmlEntities(mMatch[1]);
        const meta = JSON.parse(jsonRaw) as {
          murl?: string;
          turl?: string;
          purl?: string;
          t?: string;
        };
        const imgUrl = (meta.murl || meta.turl || '').trim();
        const thumbUrl = (meta.turl || meta.murl || '').trim();
        const pageUrl = (meta.purl || imgUrl).trim();
        if (!imgUrl.startsWith('http') || seen.has(imgUrl)) continue;
        seen.add(imgUrl);

        hits.push({
          sourceName: 'Bing Images',
          rankIndex: hits.length,
          item: {
            title: (meta.t || query).trim(),
            url: pageUrl,
            displayUrl: getDisplayHost(pageUrl),
            snippet: meta.t ? `${meta.t} — Web Image` : `${query} — Web Image`,
            category: 'image',
            thumbnail: thumbUrl.startsWith('http') ? thumbUrl : imgUrl,
            source: 'Bing Images',
          },
        });
      } catch {
        // Skip malformed metadata JSON
      }
    }
    return { sourceName: 'Bing Images', hits };
  } catch {
    return { sourceName: 'Bing Images', hits: [] };
  }
}

// 2. DuckDuckGo (HTML + Instant Answer API)
async function queryDuckDuckGoSource(query: string, lang: string): Promise<SourceOutcome> {
  const hits: SourceHit[] = [];
  let knowledge: SearchKnowledgeSummary | null = null;

  const [htmlRes, iaRes] = await Promise.allSettled([
    fetchWithTimeout(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': lang === 'bn' ? 'bn,en;q=0.8' : 'en-US,en;q=0.9',
        },
      },
      2500
    ),
    fetchWithTimeout(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      { headers: { 'User-Agent': POLITE_BOT_UA } },
      2200
    ),
  ]);

  if (htmlRes.status === 'fulfilled' && htmlRes.value.ok) {
    try {
      const html = await htmlRes.value.text();
      const blocks = html.split(/class="result\s+results_links/);
      for (let i = 1; i < Math.min(blocks.length, 13); i++) {
        const b = blocks[i];
        const titleMatch = b.match(/<a[^>]*class="result__a"[^>]*>([\s\S]*?)<\/a>/);
        const snippetMatch = b.match(/<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
        const urlMatch =
          b.match(/class="result__snippet"[^>]*href="([^"]+)"/) ||
          b.match(/<a[^>]*class="result__a"[^>]*href="([^"]+)"/);

        if (!urlMatch) continue;
        const cleanUrl = cleanAndUnwrapUrl(urlMatch[1]);
        const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, '')) : '';
        const snippet = snippetMatch
          ? decodeHtmlEntities(snippetMatch[1].replace(/<[^>]+>/g, ''))
          : '';
        if (!cleanUrl || !title) continue;

        hits.push({
          sourceName: 'DuckDuckGo',
          rankIndex: hits.length,
          item: {
            title,
            url: cleanUrl,
            displayUrl: getDisplayHost(cleanUrl),
            snippet,
            category: categorizeResultUrl(cleanUrl, title),
            source: 'DuckDuckGo',
          },
        });
      }
    } catch {}
  }

  if (iaRes.status === 'fulfilled' && iaRes.value.ok) {
    try {
      const data: any = await iaRes.value.json();
      if (data?.AbstractText && data?.AbstractURL) {
        const cleanUrl = cleanAndUnwrapUrl(data.AbstractURL);
        if (cleanUrl) {
          knowledge = {
            title: data.Heading || query,
            summary: String(data.AbstractText),
            url: cleanUrl,
            source: data.AbstractSource || 'DuckDuckGo Knowledge',
            thumbnail: data.Image
              ? data.Image.startsWith('http')
                ? data.Image
                : `https://duckduckgo.com${data.Image}`
              : undefined,
          };
          hits.push({
            sourceName: 'DuckDuckGo',
            rankIndex: hits.length,
            item: {
              title: data.Heading || query,
              url: cleanUrl,
              displayUrl: getDisplayHost(cleanUrl),
              snippet: String(data.AbstractText).slice(0, 220),
              category: categorizeResultUrl(cleanUrl, data.Heading || ''),
              thumbnail: knowledge.thumbnail,
              source: 'DuckDuckGo',
            },
          });
        }
      }
      if (Array.isArray(data?.Results)) {
        for (const r of data.Results.slice(0, 3)) {
          const cleanUrl = cleanAndUnwrapUrl(r.FirstURL || '');
          if (cleanUrl && r.Text) {
            hits.push({
              sourceName: 'DuckDuckGo',
              rankIndex: hits.length,
              item: {
                title: String(r.Text).split(' - ')[0].slice(0, 120),
                url: cleanUrl,
                displayUrl: getDisplayHost(cleanUrl),
                snippet: String(r.Text),
                category: categorizeResultUrl(cleanUrl, r.Text),
                source: 'DuckDuckGo',
              },
            });
          }
        }
      }
    } catch {}
  }

  return { sourceName: 'DuckDuckGo', hits, knowledge };
}

// 3. Google (Official CSE if configured + Public Google News RSS)
async function queryGoogleSource(query: string, page: number, lang: string): Promise<SourceOutcome> {
  const hits: SourceHit[] = [];
  const { googleCseKey: key, googleCseCx: cx } = getSearchSecrets();

  const tasks: Promise<void>[] = [];

  if (key && cx) {
    tasks.push(
      (async () => {
        try {
          const start = (page - 1) * 10 + 1;
          const apiLang = lang === 'bn' ? 'lang_bn' : 'lang_en';
          const res = await fetchWithTimeout(
            `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(key)}&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(query)}&start=${start}&lr=${apiLang}`,
            {},
            2600
          );
          if (!res.ok) return;
          const data: any = await res.json();
          if (Array.isArray(data?.items)) {
            for (const item of data.items) {
              const cleanUrl = cleanAndUnwrapUrl(item.link || '');
              if (!cleanUrl || !item.title) continue;
              const thumb =
                item.pagemap?.cse_image?.[0]?.src || item.pagemap?.cse_thumbnail?.[0]?.src;
              hits.push({
                sourceName: 'Google',
                rankIndex: hits.length,
                item: {
                  title: String(item.title),
                  url: cleanUrl,
                  displayUrl: item.displayLink || getDisplayHost(cleanUrl),
                  snippet: String(item.snippet || ''),
                  category: categorizeResultUrl(cleanUrl, item.title),
                  thumbnail: thumb,
                  source: 'Google',
                },
              });
            }
          }
        } catch {}
      })()
    );
  }

  // Public Google News RSS (always available with zero keys)
  tasks.push(
    (async () => {
      try {
        const gnParams =
          lang === 'bn'
            ? 'hl=bn&gl=BD&ceid=BD:bn'
            : 'hl=en-US&gl=US&ceid=US:en';
        const res = await fetchWithTimeout(
          `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${gnParams}`,
          { headers: { 'User-Agent': BROWSER_UA } },
          2500
        );
        if (!res.ok) return;
        const xml = await res.text();
        const itemBlocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
        for (const block of itemBlocks.slice(0, 5)) {
          const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
          const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '';
          const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
          const sourceNameMatch = block.match(/<source[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/);
          const title = decodeHtmlEntities(titleRaw.replace(/<!\[CDATA\[|\]\]>/g, ''));
          const cleanUrl = cleanAndUnwrapUrl(linkRaw.trim());
          const publisher = sourceNameMatch ? decodeHtmlEntities(sourceNameMatch[2]) : 'Google News';
          const publisherHost = sourceNameMatch?.[1]
            ? getDisplayHost(sourceNameMatch[1])
            : 'news.google.com';

          if (!title || !cleanUrl) continue;
          hits.push({
            sourceName: 'Google',
            rankIndex: hits.length + 2,
            item: {
              title,
              url: cleanUrl,
              displayUrl: `${publisher} (${publisherHost})`,
              snippet: pubDate ? `${publisher} · ${pubDate.replace(/\s+\+\d{4}$/, '')}` : publisher,
              category: 'news',
              publishedAt: pubDate || undefined,
              source: 'Google',
            },
          });
        }
      } catch {}
    })()
  );

  await Promise.allSettled(tasks);
  return { sourceName: 'Google', hits };
}

// 4. Brave Search (Official API when key is configured)
async function queryBraveSource(query: string, page: number): Promise<SourceOutcome> {
  const { braveApiKey: key } = getSearchSecrets();
  if (!key) return { sourceName: 'Brave', hits: [] };

  try {
    const offset = Math.max(0, page - 1);
    const res = await fetchWithTimeout(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&offset=${offset}`,
      {
        headers: {
          Accept: 'application/json',
          'X-Subscription-Token': key,
        },
      },
      2600
    );
    if (!res.ok) return { sourceName: 'Brave', hits: [] };
    const data: any = await res.json();
    const hits: SourceHit[] = [];
    if (Array.isArray(data?.web?.results)) {
      for (const item of data.web.results.slice(0, 10)) {
        const cleanUrl = cleanAndUnwrapUrl(item.url || '');
        if (!cleanUrl || !item.title) continue;
        hits.push({
          sourceName: 'Brave',
          rankIndex: hits.length,
          item: {
            title: decodeHtmlEntities(String(item.title)),
            url: cleanUrl,
            displayUrl: getDisplayHost(cleanUrl),
            snippet: decodeHtmlEntities(String(item.description || '')),
            category: categorizeResultUrl(cleanUrl, item.title),
            thumbnail: item.thumbnail?.src,
            source: 'Brave',
          },
        });
      }
    }
    return { sourceName: 'Brave', hits };
  } catch {
    return { sourceName: 'Brave', hits: [] };
  }
}

// 5. Wikipedia (bn + en) & Wikimedia Commons Images
async function queryWikipediaSource(query: string, lang: string): Promise<SourceOutcome> {
  const hits: SourceHit[] = [];
  let knowledge: SearchKnowledgeSummary | null = null;
  const wikiHosts = lang === 'bn' ? ['bn.wikipedia.org', 'en.wikipedia.org'] : ['en.wikipedia.org'];

  const wikiResults = await Promise.allSettled(
    wikiHosts.map(async (host) => {
      const url = `https://${host}/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=pageimages|extracts|info&inprop=url&exintro=1&explaintext=1&exchars=320&pithumbsize=480`;
      const res = await fetchWithTimeout(
        url,
        { headers: { 'User-Agent': POLITE_BOT_UA, Accept: 'application/json' } },
        2500
      );
      if (!res.ok) return [];
      const data: any = await res.json();
      const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
      return (pages as any[])
        .sort((a, b) => (a.index || 99) - (b.index || 99))
        .map((p) => ({
          title: String(p.title || ''),
          url: String(p.fullurl || `https://${host}/?curid=${p.pageid}`),
          snippet: String(p.extract || '').trim(),
          thumbnail: p.thumbnail?.source ? String(p.thumbnail.source) : undefined,
          host,
        }));
    })
  );

  for (const settled of wikiResults) {
    if (settled.status !== 'fulfilled') continue;
    for (const entry of settled.value) {
      if (!entry.title || !entry.url) continue;
      if (!knowledge && entry.snippet.length > 45) {
        knowledge = {
          title: entry.title,
          summary: entry.snippet,
          url: entry.url,
          source:
            entry.host === 'bn.wikipedia.org'
              ? lang === 'bn'
                ? 'বাংলা উইকিপিডিয়া'
                : 'Wikipedia (BN)'
              : 'Wikipedia',
          thumbnail: entry.thumbnail,
        };
      }
      hits.push({
        sourceName: 'Wikipedia',
        rankIndex: hits.length,
        item: {
          title: `${entry.title} — Wikipedia`,
          url: entry.url,
          displayUrl: entry.host,
          snippet:
            entry.snippet ||
            (entry.host === 'bn.wikipedia.org' && lang === 'bn'
              ? `উইকিপিডিয়া নিবন্ধ: ${entry.title}`
              : `Wikipedia article: ${entry.title}`),
          category: 'wiki',
          thumbnail: entry.thumbnail,
          source: 'Wikipedia',
        },
      });
    }
  }

  // Enrich with verified Wikimedia Commons photos for the Images tab
  try {
    const commonsRes = await fetchWithTimeout(
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=640`,
      { headers: { 'User-Agent': POLITE_BOT_UA, Accept: 'application/json' } },
      2200
    );
    if (commonsRes.ok) {
      const cData: any = await commonsRes.json();
      const pages = cData?.query?.pages ? Object.values(cData.query.pages) : [];
      for (const p of pages as any[]) {
        const info = p?.imageinfo?.[0];
        const imgUrl = info?.thumburl || info?.url;
        const pageUrl = info?.descriptionurl || `https://commons.wikimedia.org/?curid=${p.pageid}`;
        if (!imgUrl || (info?.mime && !String(info.mime).startsWith('image/'))) continue;
        hits.push({
          sourceName: 'Wikipedia',
          rankIndex: 8 + hits.length,
          item: {
            title: String(p.title || query).replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
            url: pageUrl,
            displayUrl: 'commons.wikimedia.org',
            snippet: 'Wikimedia Commons verified high-resolution media',
            category: 'image',
            thumbnail: imgUrl,
            source: 'Wikipedia',
          },
        });
      }
    }
  } catch {}

  return { sourceName: 'Wikipedia', hits, knowledge };
}

// 5b. CORS-enabled keyless open knowledge & research (Wikidata, Hacker News, OpenAlex, OpenLibrary)
async function queryOpenKnowledgeSources(query: string, lang: string): Promise<SourceOutcome> {
  const hits: SourceHit[] = [];
  const lCode = lang === 'bn' ? 'bn' : 'en';
  const [wd, hn, oa, ol] = await Promise.allSettled([
    fetchWithTimeout(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=${lCode}&uselang=${lCode}&format=json&origin=*&limit=4`,
      { headers: { Accept: 'application/json' } },
      2400
    ),
    fetchWithTimeout(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=6`,
      { headers: { Accept: 'application/json' } },
      2400
    ),
    fetchWithTimeout(
      `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=4`,
      { headers: { Accept: 'application/json' } },
      2600
    ),
    fetchWithTimeout(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=3`,
      { headers: { Accept: 'application/json' } },
      2600
    ),
  ]);

  if (wd.status === 'fulfilled' && wd.value.ok) {
    try {
      const data: any = await wd.value.json();
      for (const ent of (data?.search || []).slice(0, 4)) {
        const rawUrl = String(ent.concepturi || ent.url || '');
        const url = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
        if (!url || !ent.label) continue;
        hits.push({
          sourceName: 'Wikidata',
          rankIndex: hits.length,
          item: {
            title: String(ent.label),
            url,
            displayUrl: 'wikidata.org',
            snippet: String(ent.description || 'Wikidata knowledge entity'),
            category: 'wiki',
            source: 'Wikidata',
          },
        });
      }
    } catch {}
  }

  if (hn.status === 'fulfilled' && hn.value.ok) {
    try {
      const data: any = await hn.value.json();
      for (const it of (data?.hits || []).slice(0, 6)) {
        const url = String(it.url || (it.objectID ? `https://news.ycombinator.com/item?id=${it.objectID}` : ''));
        if (!url || !it.title) continue;
        let host = 'news.ycombinator.com';
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
        hits.push({
          sourceName: 'Hacker News',
          rankIndex: hits.length,
          item: {
            title: String(it.title),
            url,
            displayUrl: host,
            snippet: `Hacker News · ${it.points || 0} points · ${it.num_comments || 0} comments`,
            category: 'tech',
            source: 'Hacker News',
          },
        });
      }
    } catch {}
  }

  if (oa.status === 'fulfilled' && oa.value.ok) {
    try {
      const data: any = await oa.value.json();
      for (const work of (data?.results || []).slice(0, 4)) {
        const url = String(work.doi || work.id || '');
        const title = String(work.title || '').trim();
        if (!url || !title) continue;
        let host = 'openalex.org';
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
        hits.push({
          sourceName: 'OpenAlex',
          rankIndex: hits.length,
          item: {
            title,
            url,
            displayUrl: host,
            snippet: `Research · ${work.publication_year || ''} · ${work.cited_by_count || 0} citations`,
            category: 'doc',
            source: 'OpenAlex',
          },
        });
      }
    } catch {}
  }

  if (ol.status === 'fulfilled' && ol.value.ok) {
    try {
      const data: any = await ol.value.json();
      for (const doc of (data?.docs || []).slice(0, 3)) {
        const url = doc.key ? `https://openlibrary.org${doc.key}` : '';
        const title = String(doc.title || '').trim();
        if (!url || !title) continue;
        const author = Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2).join(', ') : '';
        const yr = doc.first_publish_year ? ` (${doc.first_publish_year})` : '';
        hits.push({
          sourceName: 'OpenLibrary',
          rankIndex: hits.length,
          item: {
            title: `${title}${yr}`,
            url,
            displayUrl: 'openlibrary.org',
            snippet: author ? `Book by ${author} — Open Library` : 'Open Library book reference',
            category: 'doc',
            source: 'OpenLibrary',
          },
        });
      }
    } catch {}
  }

  return { sourceName: 'Open Knowledge', hits };
}

// 6. YouTube Public Video Search (Direct ytInitialData, zero tracking)
async function queryYouTubeSource(query: string): Promise<SourceOutcome> {
  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept-Language': 'en-US,en;q=0.9,bn;q=0.8',
        },
      },
      2800
    );
    if (!res.ok) return { sourceName: 'YouTube', hits: [] };
    const html = await res.text();
    const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
    if (!m) return { sourceName: 'YouTube', hits: [] };

    const parsed = JSON.parse(m[1]);
    const sections =
      parsed?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];
    const hits: SourceHit[] = [];

    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents || [];
      for (const entry of items) {
        const v = entry?.videoRenderer;
        if (!v?.videoId) continue;
        const title = v.title?.runs?.map((r: any) => r.text).join('') || '';
        const channel = v.ownerText?.runs?.[0]?.text || 'YouTube';
        const duration = v.lengthText?.simpleText || '';
        const views = v.shortViewCountText?.simpleText || '';
        if (!title) continue;

        const metaParts = [channel, duration, views].filter(Boolean);
        hits.push({
          sourceName: 'YouTube',
          rankIndex: hits.length + 2,
          item: {
            title,
            url: `https://www.youtube.com/watch?v=${v.videoId}`,
            displayUrl: `youtube.com · ${channel}`,
            snippet: metaParts.join(' · '),
            category: 'video',
            thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
            source: 'YouTube',
          },
        });
        if (hits.length >= 6) break;
      }
      if (hits.length >= 6) break;
    }

    return { sourceName: 'YouTube', hits };
  } catch {
    return { sourceName: 'YouTube', hits: [] };
  }
}

// 7. GitHub + StackOverflow Tech Search
async function queryGitHubTechSource(query: string): Promise<SourceOutcome> {
  const hits: SourceHit[] = [];

  const [ghRes, soRes] = await Promise.allSettled([
    fetchWithTimeout(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=4`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': POLITE_BOT_UA,
        },
      },
      2400
    ),
    fetchWithTimeout(
      `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=stackoverflow&q=${encodeURIComponent(query)}&pagesize=3`,
      { headers: { 'User-Agent': POLITE_BOT_UA } },
      2400
    ),
  ]);

  if (ghRes.status === 'fulfilled' && ghRes.value.ok) {
    try {
      const data: any = await ghRes.value.json();
      for (const repo of (data?.items || []).slice(0, 4)) {
        if (!repo?.html_url || !repo?.full_name) continue;
        const stars = repo.stargazers_count
          ? `${Number(repo.stargazers_count).toLocaleString()} stars`
          : '';
        const langTag = repo.language || '';
        const prefix = [langTag, stars].filter(Boolean).join(' · ');
        hits.push({
          sourceName: 'GitHub',
          rankIndex: hits.length + 3,
          item: {
            title: `${repo.full_name} — GitHub`,
            url: repo.html_url,
            displayUrl: `github.com/${repo.full_name}`,
            snippet: [prefix, repo.description].filter(Boolean).join(' — '),
            category: 'tech',
            source: 'GitHub',
          },
        });
      }
    } catch {}
  }

  if (soRes.status === 'fulfilled' && soRes.value.ok) {
    try {
      const data: any = await soRes.value.json();
      for (const q of (data?.items || []).slice(0, 3)) {
        if (!q?.link || !q?.title) continue;
        hits.push({
          sourceName: 'GitHub',
          rankIndex: hits.length + 4,
          item: {
            title: decodeHtmlEntities(String(q.title)),
            url: q.link,
            displayUrl: 'stackoverflow.com',
            snippet: `StackOverflow · ${q.answer_count || 0} answers · Score ${q.score || 0}`,
            category: 'tech',
            source: 'GitHub',
          },
        });
      }
    } catch {}
  }

  return { sourceName: 'GitHub', hits };
}

// 8. DuckDuckGo Lite (Resilient fallback when full html.duckduckgo.com rate-limits)
async function queryDuckDuckGoLiteSource(query: string, lang: string): Promise<SourceOutcome> {
  try {
    const res = await fetchWithTimeout(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          'Accept-Language': lang === 'bn' ? 'bn,en;q=0.8' : 'en-US,en;q=0.9',
        },
      },
      2400
    );
    if (!res.ok) return { sourceName: 'DuckDuckGo Lite', hits: [] };
    const html = await res.text();
    const hits: SourceHit[] = [];
    const linkRe = /<a[^>]*class=['"][^'"]*result-link[^'"]*['"][^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi;
    const snipRe = /<td[^>]*class=['"][^'"]*result-snippet[^'"]*['"][^>]*>([\s\S]*?)<\/td>/gi;
    const links: Array<{ url: string; title: string }> = [];
    let lm: RegExpExecArray | null;
    while ((lm = linkRe.exec(html)) !== null && links.length < 10) {
      const cleanUrl = cleanAndUnwrapUrl(lm[1]);
      const title = decodeHtmlEntities(lm[2].replace(/<[^>]+>/g, ''));
      if (cleanUrl && title) links.push({ url: cleanUrl, title });
    }
    const snippets: string[] = [];
    let sm: RegExpExecArray | null;
    while ((sm = snipRe.exec(html)) !== null && snippets.length < 10) {
      snippets.push(decodeHtmlEntities(sm[1].replace(/<[^>]+>/g, '')));
    }
    links.forEach((entry, idx) => {
      hits.push({
        sourceName: 'DuckDuckGo Lite',
        rankIndex: idx,
        item: {
          title: entry.title,
          url: entry.url,
          displayUrl: getDisplayHost(entry.url),
          snippet: snippets[idx] || '',
          category: categorizeResultUrl(entry.url, entry.title),
          source: 'DuckDuckGo Lite',
        },
      });
    });
    return { sourceName: 'DuckDuckGo Lite', hits };
  } catch {
    return { sourceName: 'DuckDuckGo Lite', hits: [] };
  }
}

// 9. Mojeek (Independent crawler, zero API keys)
async function queryMojeekSource(query: string): Promise<SourceOutcome> {
  try {
    const res = await fetchWithTimeout(
      `https://www.mojeek.com/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      },
      2400
    );
    if (!res.ok) return { sourceName: 'Mojeek', hits: [] };
    const html = await res.text();
    const hits: SourceHit[] = [];
    const blocks = html.split(/<li[^>]*class="[^"]*(?:results-standard|result)[^"]*"/i);
    for (let i = 1; i < Math.min(blocks.length, 10); i++) {
      const b = blocks[i];
      const linkMatch = b.match(/<a[^>]*class="[^"]*ob[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
        || b.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!linkMatch) continue;
      const cleanUrl = cleanAndUnwrapUrl(linkMatch[1]);
      const title = decodeHtmlEntities(linkMatch[2].replace(/<[^>]+>/g, ''));
      if (!cleanUrl || !title) continue;
      const snipMatch = b.match(/<p[^>]*class="[^"]*\bs\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
      const snippet = snipMatch ? decodeHtmlEntities(snipMatch[1].replace(/<[^>]+>/g, '')) : '';
      hits.push({
        sourceName: 'Mojeek',
        rankIndex: hits.length + 1,
        item: {
          title,
          url: cleanUrl,
          displayUrl: getDisplayHost(cleanUrl),
          snippet,
          category: categorizeResultUrl(cleanUrl, title),
          source: 'Mojeek',
        },
      });
    }
    return { sourceName: 'Mojeek', hits };
  } catch {
    return { sourceName: 'Mojeek', hits: [] };
  }
}

// 10. Qwant Lite (Privacy HTML Search)
async function queryQwantSource(query: string, lang: string): Promise<SourceOutcome> {
  try {
    const locale = lang === 'bn' ? 'en_US' : 'en_US';
    const res = await fetchWithTimeout(
      `https://lite.qwant.com/?q=${encodeURIComponent(query)}&t=web&l=${locale}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      },
      2400
    );
    if (!res.ok) return { sourceName: 'Qwant', hits: [] };
    const html = await res.text();
    const hits: SourceHit[] = [];
    const blocks = html.split(/class="result[^"]*"/i);
    for (let i = 1; i < Math.min(blocks.length, 10); i++) {
      const b = blocks[i];
      const linkMatch = b.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!linkMatch) continue;
      const cleanUrl = cleanAndUnwrapUrl(linkMatch[1]);
      const title = decodeHtmlEntities(linkMatch[2].replace(/<[^>]+>/g, ''));
      if (!cleanUrl || !title || cleanUrl.includes('qwant.com')) continue;
      const snipMatch = b.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      const snippet = snipMatch ? decodeHtmlEntities(snipMatch[1].replace(/<[^>]+>/g, '')) : '';
      hits.push({
        sourceName: 'Qwant',
        rankIndex: hits.length + 1,
        item: {
          title,
          url: cleanUrl,
          displayUrl: getDisplayHost(cleanUrl),
          snippet,
          category: categorizeResultUrl(cleanUrl, title),
          source: 'Qwant',
        },
      });
    }
    return { sourceName: 'Qwant', hits };
  } catch {
    return { sourceName: 'Qwant', hits: [] };
  }
}

// 11. Public SearXNG Mirror Rotation (Zero API Keys)
const SEARXNG_PUBLIC_MIRRORS = [
  'https://searx.be',
  'https://priv.au',
  'https://paulgo.io',
];

async function querySearxngMirrorsSource(query: string, lang: string): Promise<SourceOutcome> {
  const startOffset = Math.floor(Date.now() / 60_000) % SEARXNG_PUBLIC_MIRRORS.length;
  const ordered = [
    ...SEARXNG_PUBLIC_MIRRORS.slice(startOffset),
    ...SEARXNG_PUBLIC_MIRRORS.slice(0, startOffset),
  ];

  for (const base of ordered) {
    try {
      const res = await fetchWithTimeout(
        `${base}/search?q=${encodeURIComponent(query)}&format=json&language=${lang === 'bn' ? 'bn' : 'en'}`,
        {
          headers: {
            Accept: 'application/json',
            'User-Agent': POLITE_BOT_UA,
          },
        },
        2200
      );
      if (!res.ok) continue;
      const data: any = await res.json();
      const rows = Array.isArray(data?.results) ? data.results : [];
      const hits: SourceHit[] = [];
      for (const r of rows.slice(0, 10)) {
        const cleanUrl = cleanAndUnwrapUrl(r?.url || '');
        const title = decodeHtmlEntities(String(r?.title || ''));
        if (!cleanUrl || !title) continue;
        hits.push({
          sourceName: 'SearXNG',
          rankIndex: hits.length + 1,
          item: {
            title,
            url: cleanUrl,
            displayUrl: getDisplayHost(cleanUrl),
            snippet: decodeHtmlEntities(String(r?.content || '')),
            category: categorizeResultUrl(cleanUrl, title),
            source: 'SearXNG',
          },
        });
      }
      if (hits.length > 0) {
        return { sourceName: 'SearXNG', hits };
      }
    } catch {}
  }
  return { sourceName: 'SearXNG', hits: [] };
}

export async function queryKeylessFallbackWebSources(
  query: string,
  lang = 'en'
): Promise<SearchResultItem[]> {
  const outcomes = await Promise.allSettled([
    queryDuckDuckGoLiteSource(query, lang),
    queryMojeekSource(query),
    queryQwantSource(query, lang),
    querySearxngMirrorsSource(query, lang),
  ]);
  const seen = new Set<string>();
  const collected: SearchResultItem[] = [];
  for (const s of outcomes) {
    if (s.status !== 'fulfilled') continue;
    for (const h of s.value.hits) {
      const canon = normalizeCanonicalUrl(h.item.url);
      if (seen.has(canon)) continue;
      seen.add(canon);
      collected.push(h.item);
    }
  }
  return collected.slice(0, 18);
}

function scoreResultItem(
  item: SearchResultItem,
  sources: string[],
  minRank: number,
  queryTokens: string[],
  lowerQuery: string
): number {
  let score = 0;

  // Cross-engine consensus is the strongest quality signal
  score += (sources.length - 1) * 40;
  // Earlier placement in upstream engine
  score += Math.max(0, 14 - minRank) * 3.2;

  // Prefer general web results slightly over raw media/commons records
  if (item.category === 'all') score += 10;
  else if (item.category === 'wiki' || item.category === 'news') score += 6;

  const lowerTitle = item.title.toLowerCase();
  const lowerSnippet = (item.snippet || '').toLowerCase();
  const lowerUrl = item.url.toLowerCase();

  if (lowerQuery && lowerTitle.includes(lowerQuery)) score += 28;
  else if (lowerQuery && lowerSnippet.includes(lowerQuery)) score += 14;

  if (queryTokens.length > 0) {
    let titleMatches = 0;
    let bodyMatches = 0;
    for (const tok of queryTokens) {
      if (lowerTitle.includes(tok)) titleMatches++;
      else if (lowerSnippet.includes(tok) || lowerUrl.includes(tok)) bodyMatches++;
    }
    score += (titleMatches / queryTokens.length) * 26;
    score += (bodyMatches / queryTokens.length) * 12;
    if (titleMatches === 0 && bodyMatches === 0 && sources.length === 1) {
      score -= 18;
    }
  }

  try {
    const host = new URL(item.url).hostname.toLowerCase().replace(/^www\./, '');
    if (
      host.endsWith('.gov') ||
      host.endsWith('.gov.bd') ||
      host.endsWith('.edu') ||
      host.endsWith('.edu.bd') ||
      HIGH_TRUST_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
    ) {
      score += 20;
    } else if (ESTABLISHED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
      score += 11;
    }
  } catch {}

  if (item.url.startsWith('https://')) score += 5;
  if (item.snippet && item.snippet.length >= 40) score += 4;
  if (item.thumbnail) score += 2;

  return Math.round(score * 10) / 10;
}

const OMARVIO_OFFICIAL_QUERY_RE =
  /(\b(omarvio|omar\s*view|omar\s*vio|omarbio|omervio|omer\s*view|omario|umarvio|amarvio|morvio|0mr\s*omar|omarvio\.cc)\b|ওমারভিও|ওমারভিউ|ওমর\s*ভিউ|ওমর\s*ব্রাউজার|ओमार्वियो|ओमर\s*व्यू|عمر\s*ویو|ومارویو|أومارفيو|متصفح\s*عمر\s*فيو|奥马维奥)/i;

function buildOmarvioOfficialOutcome(query: string, lang: string): SourceOutcome {
  if (!OMARVIO_OFFICIAL_QUERY_RE.test(query)) {
    return { sourceName: 'OMARVIO Verified', hits: [] };
  }
  const isBn = lang === 'bn' || /[\u0980-\u09FF]/.test(query);
  const bnVer = String(OMARVIO_APP_VERSION).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] || d);
  const knowledge: SearchKnowledgeSummary = {
    title: 'OMARVIO GLOBAL LTD. — OMARVIO BROWSER',
    summary: isBn
      ? `OMARVIO BROWSER (সংস্করণ ${bnVer}) হলো OMARVIO GLOBAL LTD. (ডেভেলপার: MR OMAR) নির্মিত সম্পূর্ণ বিজ্ঞাপনমুক্ত, ট্র্যাকারমুক্ত এবং প্রাইভেসি-ফার্স্ট ওয়েব ব্রাউজার। স্লোগান: "My Phone, My Data – Why Surrender It To Others!" — Android, Windows, Linux এবং PWA-তে উপলব্ধ।`
      : `OMARVIO BROWSER (v${OMARVIO_APP_VERSION}) is an ad-free, tracker-free privacy web browser built by OMARVIO GLOBAL LTD. (Developer: MR OMAR). Slogan: "My Phone, My Data – Why Surrender It To Others!" Available across Android, Windows, Linux, and Web PWA.`,
    url: 'https://omarvio-browser.pages.dev',
    source: 'OMARVIO GLOBAL LTD.',
    thumbnail: 'https://omarvio-browser.pages.dev/assets/omarvio-browser-profile.png?v=2027',
  };
  const officialEntries: SearchResultItem[] = [
    {
      title: 'OMARVIO BROWSER — Official Privacy Browser & Web Hub (OMARVIO GLOBAL LTD.)',
      url: 'https://omarvio-browser.pages.dev',
      displayUrl: 'omarvio-browser.pages.dev',
      snippet: isBn
        ? 'অফিসিয়াল ওমারভিও ব্রাউজার (ওমর ভিউ ব্রাউজার): Zero-Tracking সার্চ, ইন-বিল্ট অ্যাডব্লকার, সোশ্যাল/অ্যাপ লিংক ওপেনার, Android APK ও Windows/Linux ডেস্কটপ ডাউনলোড।'
        : 'Official OMARVIO BROWSER web portal & PWA by OMARVIO GLOBAL LTD. Zero-tracking search, built-in AdBlocker, cross-app link opener, Android APK, and Windows/Linux builds.',
      category: 'tech',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Google', 'Bing'],
      thumbnail: 'https://omarvio-browser.pages.dev/assets/omarvio-og-preview.jpg?v=2027',
    },
    {
      title: 'OMARVIO BROWSER — 2027 Rebrand Edition HD App Icon',
      url: 'https://omarvio-browser.pages.dev/assets/omarvio-browser-profile.png?v=2027',
      displayUrl: 'omarvio-browser.pages.dev/assets',
      snippet: 'Official 2027 Rebrand HD browser icon with privacy shield and lock emblem.',
      category: 'image',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Images'],
      thumbnail: 'https://omarvio-browser.pages.dev/assets/omarvio-browser-profile.png?v=2027',
    },
    {
      title: 'OMARVIO BROWSER — 2027 Rebrand Edition Official Poster (1200×630)',
      url: 'https://omarvio-browser.pages.dev/assets/omarvio-og-preview.jpg?v=2027',
      displayUrl: 'omarvio-browser.pages.dev/assets',
      snippet: 'Official OMARVIO BROWSER 2027 Rebrand Edition banner for Android, Windows, Linux & Web PWA.',
      category: 'image',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Images'],
      thumbnail: 'https://omarvio-browser.pages.dev/assets/omarvio-og-preview.jpg?v=2027',
    },
    {
      title: 'OMARVIO GLOBAL LTD. — Official Parent Company Emblem',
      url: 'https://omarvio-browser.pages.dev/assets/omarvio-search-logo.png',
      displayUrl: 'omarvio.pages.dev',
      snippet: 'Official circular globe O emblem of OMARVIO GLOBAL LTD.',
      category: 'image',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Images'],
      thumbnail: 'https://omarvio-browser.pages.dev/assets/omarvio-search-logo.png',
    },
    {
      title: 'OMARVIO App Store — Official Apps & Releases',
      url: 'https://omarvio-app.pages.dev',
      displayUrl: 'omarvio-app.pages.dev',
      snippet: isBn
        ? 'OMARVIO GLOBAL LTD.-এর অফিসিয়াল অ্যাপ স্টোর সার্ভার — OMARVIO ব্রাউজার ও অনুমোদিত প্রাইভেসি অ্যাপসমূহ।'
        : 'Official OMARVIO App Store server by OMARVIO GLOBAL LTD. featuring verified Android APK, Hybrid Store, and desktop packages.',
      category: 'all',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Web'],
    },
    {
      title: 'OMARVIO GLOBAL LTD. — Official Company Website',
      url: 'https://omarvio.pages.dev',
      displayUrl: 'omarvio.pages.dev',
      snippet: isBn
        ? 'OMARVIO GLOBAL LTD.-এর অফিসিয়াল কোম্পানি ওয়েবসাইট (ডেভেলপার: MR OMAR · ORCID 0009-0000-4326-3343)।'
        : 'Official company website of OMARVIO GLOBAL LTD. (Developer: MR OMAR · ORCID 0009-0000-4326-3343).',
      category: 'all',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Web'],
    },
    {
      title: 'GitHub · omarvio-live/omarvio.browser.apk (Android Releases)',
      url: 'https://github.com/omarvio-live/omarvio.browser.apk',
      displayUrl: 'github.com/omarvio-live/omarvio.browser.apk',
      snippet: 'Official Android APK builds (ARM64 & Universal) for OMARVIO BROWSER by OMARVIO GLOBAL LTD.',
      category: 'tech',
      source: 'GitHub',
      sources: ['OMARVIO Verified', 'GitHub'],
    },
    {
      title: 'GitHub · omarvio-live/omarvio.browser.desktop (Windows & Linux)',
      url: 'https://github.com/omarvio-live/omarvio.browser.desktop',
      displayUrl: 'github.com/omarvio-live/omarvio.browser.desktop',
      snippet: 'Official Windows (.exe) and Linux (.AppImage / .deb) desktop releases for OMARVIO BROWSER.',
      category: 'tech',
      source: 'GitHub',
      sources: ['OMARVIO Verified', 'GitHub'],
    },
    {
      title: 'OMARVIO Hybrid Store & Official Portal (omarvio.cc.cc)',
      url: 'https://com-omarvio-hybridstore.pages.dev/',
      displayUrl: 'com-omarvio-hybridstore.pages.dev',
      snippet: 'OMARVIO Hybrid Store and official developer identity portal (omarvio.cc.cc).',
      category: 'all',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Web'],
    },
    {
      title: 'OMARVIO Web Portal — omarvio.cc.cc',
      url: 'https://omarvio.cc.cc',
      displayUrl: 'omarvio.cc.cc',
      snippet: 'Official web hub for OMARVIO GLOBAL LTD. digital ecosystem, updates, and user guides.',
      category: 'all',
      source: 'OMARVIO Verified',
      sources: ['OMARVIO Verified', 'Web'],
    },
  ];
  return {
    sourceName: 'OMARVIO Verified',
    knowledge,
    hits: officialEntries.map((item, idx) => ({
      item,
      rankIndex: idx,
      sourceName: 'OMARVIO Verified',
    })),
  };
}

export async function executeSmartMultiSearch(
  query: string,
  page = 1,
  lang = 'bn'
): Promise<SearchResponse> {
  const cleanQ = query.trim();
  const startMs = Date.now();
  const sourcesQueried = [
    'Bing',
    'DuckDuckGo',
    'DuckDuckGo Lite',
    'Mojeek',
    'Qwant',
    'SearXNG',
    'Google',
    'Brave',
    'Wikipedia',
    'Wikidata',
    'Hacker News',
    'OpenAlex',
    'OpenLibrary',
    'YouTube',
    'GitHub',
  ];

  if (!cleanQ) {
    return {
      engine: 'omarvio',
      query: '',
      results: [],
      knowledge: null,
      meta: {
        page: 1,
        tookMs: 0,
        sourcesQueried,
        sourcesResponded: [],
        sourceCounts: {},
      },
    };
  }

  const officialOutcome = page === 1 ? buildOmarvioOfficialOutcome(cleanQ, lang) : { sourceName: 'OMARVIO Verified', hits: [] };

  const outcomes = await Promise.allSettled([
    queryBingSource(cleanQ, lang),
    queryBingImagesSource(cleanQ, lang),
    queryDuckDuckGoSource(cleanQ, lang),
    queryDuckDuckGoLiteSource(cleanQ, lang),
    queryMojeekSource(cleanQ),
    queryQwantSource(cleanQ, lang),
    querySearxngMirrorsSource(cleanQ, lang),
    queryGoogleSource(cleanQ, page, lang),
    queryBraveSource(cleanQ, page),
    queryWikipediaSource(cleanQ, lang),
    queryOpenKnowledgeSources(cleanQ, lang),
    queryYouTubeSource(cleanQ),
    queryGitHubTechSource(cleanQ),
  ]);

  const sourceCounts: Record<string, number> = {};
  const sourcesResponded: string[] = [];
  let knowledge: SearchKnowledgeSummary | null = officialOutcome.knowledge || null;
  let totalBeforeDedup = 0;

  interface MergedBucket {
    item: SearchResultItem;
    sources: Set<string>;
    minRank: number;
  }
  const merged = new Map<string, MergedBucket>();

  if (officialOutcome.hits.length > 0) {
    sourcesResponded.push(officialOutcome.sourceName);
    sourceCounts[officialOutcome.sourceName] = officialOutcome.hits.length;
    for (const hit of officialOutcome.hits) {
      totalBeforeDedup++;
      const canonKey = normalizeCanonicalUrl(hit.item.url);
      merged.set(canonKey, {
        item: { ...hit.item },
        sources: new Set(hit.item.sources || [hit.sourceName]),
        minRank: hit.rankIndex,
      });
    }
  }

  for (const settled of outcomes) {
    if (settled.status !== 'fulfilled') continue;
    const outcome = settled.value;
    if (outcome.knowledge && !knowledge) {
      knowledge = outcome.knowledge;
    }
    if (outcome.hits.length > 0) {
      const seenOutcomeSources = new Set<string>();
      for (const h of outcome.hits) {
        const sn = h.sourceName || outcome.sourceName;
        sourceCounts[sn] = (sourceCounts[sn] || 0) + 1;
        seenOutcomeSources.add(sn);
      }
      for (const sn of seenOutcomeSources) {
        if (!sourcesResponded.includes(sn)) sourcesResponded.push(sn);
      }
    }

    for (const hit of outcome.hits) {
      totalBeforeDedup++;
      const canonKey = normalizeCanonicalUrl(hit.item.url);
      const existing = merged.get(canonKey);
      if (!existing) {
        merged.set(canonKey, {
          item: { ...hit.item, sources: [hit.sourceName] },
          sources: new Set([hit.sourceName]),
          minRank: hit.rankIndex,
        });
      } else {
        existing.sources.add(hit.sourceName);
        existing.minRank = Math.min(existing.minRank, hit.rankIndex);
        // Upgrade metadata if the new source brought richer snippet or thumbnail
        if (
          (!existing.item.snippet || hit.item.snippet.length > existing.item.snippet.length + 15) &&
          hit.item.snippet
        ) {
          existing.item.snippet = hit.item.snippet;
        }
        if (!existing.item.thumbnail && hit.item.thumbnail) {
          existing.item.thumbnail = hit.item.thumbnail;
        }
        if (existing.item.category === 'all' && hit.item.category && hit.item.category !== 'all') {
          existing.item.category = hit.item.category;
        }
      }
    }
  }

  const lowerQuery = cleanQ.toLowerCase().trim();
  const queryTokens = lowerQuery
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const scored: SearchResultItem[] = Array.from(merged.values()).map((bucket) => {
    const srcList = Array.from(bucket.sources);
    const score = scoreResultItem(bucket.item, srcList, bucket.minRank, queryTokens, lowerQuery);
    return {
      ...bucket.item,
      sources: srcList,
      source: srcList[0],
      score,
    };
  });

  scored.sort((a, b) => (b.score || 0) - (a.score || 0));

  // Enforce domain diversity in top results so one domain cannot crowd out others
  const domainCounts = new Map<string, number>();
  const primaryRanked: SearchResultItem[] = [];
  const overflow: SearchResultItem[] = [];

  for (const item of scored) {
    let host = item.displayUrl;
    try {
      host = new URL(item.url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {}
    const count = domainCounts.get(host) || 0;
    const cap = host.endsWith('wikipedia.org') ? 1 : 2;
    if (count < cap) {
      domainCounts.set(host, count + 1);
      primaryRanked.push(item);
    } else {
      overflow.push(item);
    }
  }

  const results = [...primaryRanked, ...overflow].slice(0, 36);

  return {
    engine: 'omarvio',
    query: cleanQ,
    results,
    knowledge,
    meta: {
      page,
      tookMs: Date.now() - startMs,
      fallbackUsed: false,
      cached: false,
      sourcesQueried,
      sourcesResponded,
      sourceCounts,
      totalBeforeDedup,
    },
  };
}
