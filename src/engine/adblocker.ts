/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Tracking parameters to sanitize from URLs (Google, Meta, WhatsApp, Messenger, Big Tech surveillance)
import { emitBrowserEvent } from './eventBus.ts';
import { OMARVIO_FILTER_LISTS_JSON_URL } from './version.ts';
import { getThemeMode } from './darkMode.ts';
import { getDoHQueryParams } from './microTools.ts';

export const TRACKING_PARAMS = [
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'igshid',
  'igsh',
  'yclid',
  'mc_eid',
  'mc_cid',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
  'wa_click_id',
  'ttclid',
  'twclid',
  'msclkid',
  'ref_src',
  'ref_url',
  'mibextid',
  '_openstat',
  'wickedid',
  'oly_enc_id',
  'oly_anon_id',
  'vero_id',
  'vero_conv',
  's_cid',
  'irclickid',
  'epik',
  '_gl',
  's_kwcid',
  'at_medium',
  'at_campaign',
];

const DYNAMIC_TRACKING_PARAM_REGEX = /^(utm_|mtm_|pk_|hsa_|oly_|vero_|ga_|fb_action_|sc_)/i;
const PROTECTED_OAUTH_PARAMS = new Set([
  'code', 'state', 'token', 'access_token', 'id_token', 'refresh_token',
  'redirect_uri', 'client_id', 'scope', 'nonce', 'session_id', 'paymentid', 'payerid'
]);

const isTrackingQueryParam = (paramKey: string): boolean => {
  const lower = paramKey.toLowerCase();
  if (PROTECTED_OAUTH_PARAMS.has(lower)) return false;
  return TRACKING_PARAMS.includes(lower) || DYNAMIC_TRACKING_PARAM_REGEX.test(lower);
};

export type AdblockListId =
  | 'easylist'
  | 'easyprivacy'
  | 'privacyBadger'
  | 'peterLowe'
  | 'malwarePhishing'
  | 'annoyances'
  | 'adguard'
  | 'regional';

export interface AdblockListDefinition {
  id: AdblockListId;
  name: string;
  badge: string;
  category: 'ads' | 'trackers' | 'security' | 'annoyances';
  description: string;
  descriptionBn: string;
  ruleCountLabel: string;
}

export const ADBLOCK_FILTER_LISTS: AdblockListDefinition[] = [
  {
    id: 'easylist',
    name: 'EasyList + uBO Network Parser',
    badge: 'Ads Core',
    category: 'ads',
    description: 'Blocks banner ads, pop-ups, pop-unders, and video ad networks with uBO rule syntax.',
    descriptionBn: 'সকল ব্যানার বিজ্ঞাপন, পপ-আপ, পপ-আন্ডার ও ভিডিও অ্যাড uBO সিনট্যাক্সে ব্লক করে।',
    ruleCountLabel: 'Active List',
  },
  {
    id: 'easyprivacy',
    name: 'EasyPrivacy Tracker Shield',
    badge: 'No Telemetry',
    category: 'trackers',
    description: 'Stops analytics scripts, beacon pixels, heatmaps, and third-party user profiling.',
    descriptionBn: 'Analytics, বেকন পিক্সেল, হিটম্যাপ ও থার্ড-পার্টি ইউজার প্রোফাইলিং আটকে দেয়।',
    ruleCountLabel: 'Active List',
  },
  {
    id: 'privacyBadger',
    name: 'Cross-Site Tracker & Param Shield',
    badge: 'Static + Heuristic',
    category: 'trackers',
    description: 'Uses static cross-site tracker lists, CNAME lookup, and fbclid/utm_* parameter stripping.',
    descriptionBn: 'স্ট্যাটিক ক্রস-সাইট ট্র্যাকার লিস্ট, CNAME চেক এবং fbclid/utm_* ট্র্যাকিং টোকেন মুছে ফেলে।',
    ruleCountLabel: 'Host + Param Rules',
  },
  {
    id: 'peterLowe',
    name: "Peter Lowe's Ad & Tracking List",
    badge: 'Fast Hosts',
    category: 'ads',
    description: 'Ultra-fast 0ms domain filtering that speeds up browsing and saves mobile data.',
    descriptionBn: 'অতি দ্রুত ০-মিলিসেকেন্ড ডোমেইন ফিল্টারিং, যা ব্রাউজারের স্পিড বাড়ায় ও ডেটা বাঁচায়।',
    ruleCountLabel: 'Live Hosts Sync',
  },
  {
    id: 'adguard',
    name: 'AdGuard Base & Social Tracking Shield',
    badge: 'AdGuard Core',
    category: 'trackers',
    description: 'Blocks Meta/TikTok/LinkedIn/Bing conversion pixels and mobile telemetry SDKs.',
    descriptionBn: 'Meta, TikTok, LinkedIn ও Bing কনভার্সন পিক্সেল এবং মোবাইল টেলিমেট্রি ব্লক করে।',
    ruleCountLabel: 'AdGuard Sync',
  },
  {
    id: 'regional',
    name: 'Regional BD / IN / Arabic & Global Ad Shield',
    badge: 'Regional',
    category: 'ads',
    description: 'Targets South-Asian & international ad brokers, local news popunders, and push spam.',
    descriptionBn: 'বাংলাদেশ, দক্ষিণ এশিয়া ও আন্তর্জাতিক অ্যাড ব্রোকার ও পপ-আন্ডার স্প্যাম ব্লক করে।',
    ruleCountLabel: 'Regional List',
  },
  {
    id: 'malwarePhishing',
    name: 'Malware, Scam & Phishing Shield',
    badge: 'Security',
    category: 'security',
    description: 'Blocks malicious malware, phishing pages, crypto-drainers, and fake download sites.',
    descriptionBn: 'ক্ষতিকর ম্যালওয়্যার, ফিশিং পেজ, ক্রিপ্টো-ড্রেইনার ও ফেক ডাউনলোড সাইট ব্লক করে।',
    ruleCountLabel: 'Real-Time',
  },
  {
    id: 'annoyances',
    name: 'Cookie Banners, Defuser & Annoyances',
    badge: 'Clean Web',
    category: 'annoyances',
    description: 'Hides cookie consent pop-ups, newsletter overlays, and defuses anti-adblock walls.',
    descriptionBn: 'কুকি পপ-আপ, নিউজলেটার ওভারলে লুকায় এবং Anti-Adblock ওয়াল নিরাপদে ডিফিউজ করে।',
    ruleCountLabel: 'Cosmetic + JS',
  },
];

export const DEFAULT_ENABLED_LISTS: Record<AdblockListId, boolean> = {
  easylist: true,
  easyprivacy: true,
  privacyBadger: true,
  peterLowe: true,
  malwarePhishing: true,
  annoyances: true,
  adguard: true,
  regional: true,
};

export interface PrivacyFilterSettings {
  aggressiveTrackerBlocking: boolean;
  adsFiltering: boolean;
  httpsOnlyMode: boolean;
  enabledLists: Record<AdblockListId, boolean>;
}

export const PRIVACY_STORAGE_KEYS = {
  AGGRESSIVE_TRACKER_BLOCKING: 'omarvio_aggressive_tracker_blocking',
  ADS_FILTERING: 'omarvio_ads_filtering',
  HTTPS_ONLY_MODE: 'omarvio_https_only',
  ENABLED_LISTS: 'omarvio_adblock_lists',
} as const;

let privacyFilterListeners: Array<(settings: PrivacyFilterSettings) => void> = [];

// Strictly session-only in-memory allow-list for HTTPS-Only overrides ("Continue to HTTP Once")
const HTTP_ALLOWED_STORAGE_KEY = 'omarvio_http_allowed_hosts';
const DYNAMIC_RULES_STORAGE_KEY = 'omarvio_dynamic_filter_rules';
const DYNAMIC_META_STORAGE_KEY = 'omarvio_dynamic_filter_meta';

// Purge any legacy permanently persisted HTTP downgrade overrides on load
if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
  try {
    localStorage.removeItem(HTTP_ALLOWED_STORAGE_KEY);
  } catch {}
}

const sessionHttpAllowedHosts = new Set<string>();
let httpExceptionListeners: Array<(hosts: string[]) => void> = [];

const persistAllowedHttpHosts = () => {
  const list = Array.from(sessionHttpAllowedHosts);
  httpExceptionListeners.forEach((fn) => {
    try {
      fn(list);
    } catch {}
  });
};

export const getAllowedHttpHosts = (): string[] => Array.from(sessionHttpAllowedHosts);

export const subscribeHttpExceptions = (fn: (hosts: string[]) => void): (() => void) => {
  httpExceptionListeners.push(fn);
  return () => {
    httpExceptionListeners = httpExceptionListeners.filter((l) => l !== fn);
  };
};

export const allowHttpHostOnce = (hostOrUrl: string): void => {
  try {
    const h = hostOrUrl.includes('://')
      ? new URL(hostOrUrl).hostname.toLowerCase()
      : hostOrUrl.toLowerCase().trim();
    if (h) {
      sessionHttpAllowedHosts.add(h);
      persistAllowedHttpHosts();
    }
  } catch {}
};

export const revokeHttpHost = (hostOrUrl: string): string[] => {
  try {
    const h = hostOrUrl.includes('://')
      ? new URL(hostOrUrl).hostname.toLowerCase()
      : hostOrUrl.toLowerCase().trim();
    if (h) {
      sessionHttpAllowedHosts.delete(h);
      persistAllowedHttpHosts();
    }
  } catch {}
  return getAllowedHttpHosts();
};

export const clearAllAllowedHttpHosts = (): void => {
  sessionHttpAllowedHosts.clear();
  persistAllowedHttpHosts();
};

export const isHttpAllowedForHost = (hostOrUrl: string): boolean => {
  try {
    const h = hostOrUrl.includes('://')
      ? new URL(hostOrUrl).hostname.toLowerCase()
      : hostOrUrl.toLowerCase().trim();
    return sessionHttpAllowedHosts.has(h);
  } catch {
    return false;
  }
};

export interface FilterListSyncMeta {
  version: string;
  syncedAt: string;
  extraRuleCount: number;
}

type DynamicFilterListKey =
  | 'easylist'
  | 'easyprivacy'
  | 'privacyBadger'
  | 'peterLowe'
  | 'malwarePhishing'
  | 'annoyances'
  | 'adguard'
  | 'regional';
type DynamicFilterRuleMap = Partial<Record<DynamicFilterListKey, string[]>>;

const COMMUNITY_IDB_NAME = 'omarvio_community_filters_v1';
const COMMUNITY_IDB_STORE = 'lists';

const DYNAMIC_HOST_SETS: Record<DynamicFilterListKey, Set<string>> = {
  easylist: new Set(),
  easyprivacy: new Set(),
  privacyBadger: new Set(),
  peterLowe: new Set(),
  malwarePhishing: new Set(),
  annoyances: new Set(),
  adguard: new Set(),
  regional: new Set(),
};

export interface UboNetworkRule {
  pattern: string;
  hostOnly: boolean;
  isException: boolean;
  thirdPartyOnly: boolean;
  firstPartyOnly: boolean;
  resourceTypes?: Set<string>;
}

const CUSTOM_UBO_RULES: UboNetworkRule[] = [];

export function parseUboNetworkRule(rawLine: string): UboNetworkRule | null {
  const trimmed = String(rawLine || '').trim();
  if (!trimmed || trimmed.startsWith('!') || trimmed.startsWith('[') || trimmed.includes('##') || trimmed.includes('#@#')) {
    return null;
  }
  let line = trimmed;
  let isException = false;
  if (line.startsWith('@@')) {
    isException = true;
    line = line.slice(2);
  }
  const dollarIdx = line.lastIndexOf('$');
  let optStr = '';
  if (dollarIdx > 0) {
    optStr = line.slice(dollarIdx + 1).toLowerCase();
    line = line.slice(0, dollarIdx);
  }
  const hostOnly = line.startsWith('||');
  const pattern = line.replace(/^\|\|/, '').replace(/[\^*]+$/g, '').toLowerCase().trim();
  if (!pattern || pattern.length < 3) return null;

  let thirdPartyOnly = false;
  let firstPartyOnly = false;
  const resourceTypes = new Set<string>();
  if (optStr) {
    for (const opt of optStr.split(',')) {
      const o = opt.trim();
      if (o === 'third-party' || o === '3p') thirdPartyOnly = true;
      else if (o === '~third-party' || o === '1p' || o === 'first-party') firstPartyOnly = true;
      else if (o === 'script') resourceTypes.add('script');
      else if (o === 'image') resourceTypes.add('image');
      else if (o === 'subdocument') resourceTypes.add('subframe');
      else if (o === 'xmlhttprequest' || o === 'xhr') {
        resourceTypes.add('xhr');
        resourceTypes.add('fetch');
      } else if (o === 'media') resourceTypes.add('media');
      else if (o === 'document' || o === 'doc') resourceTypes.add('document');
    }
  }
  return {
    pattern,
    hostOnly,
    isException,
    thirdPartyOnly,
    firstPartyOnly,
    resourceTypes: resourceTypes.size > 0 ? resourceTypes : undefined,
  };
}

export function matchesUboNetworkRule(
  rule: UboNetworkRule,
  targetUrl: string,
  targetHost: string,
  resourceType?: string,
  isThirdParty = true
): boolean {
  if (rule.thirdPartyOnly && !isThirdParty) return false;
  if (rule.firstPartyOnly && isThirdParty) return false;
  if (rule.resourceTypes && resourceType && !rule.resourceTypes.has(resourceType)) return false;

  if (rule.hostOnly) {
    const cleanPattern = rule.pattern.split('/')[0];
    if (targetHost === cleanPattern || targetHost.endsWith(`.${cleanPattern}`)) {
      return rule.pattern.includes('/')
        ? targetUrl.toLowerCase().includes(rule.pattern)
        : true;
    }
    return false;
  }
  // If pattern looks like a bare domain (no slash), enforce hostname boundary instead of loose substring match
  if (!rule.pattern.includes('/') && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(rule.pattern)) {
    return targetHost === rule.pattern || targetHost.endsWith(`.${rule.pattern}`);
  }
  return targetUrl.toLowerCase().includes(rule.pattern);
}

export function setCustomUboRules(lines: string[]): number {
  CUSTOM_UBO_RULES.length = 0;
  for (const line of lines) {
    const parsed = parseUboNetworkRule(line);
    if (parsed) CUSTOM_UBO_RULES.push(parsed);
  }
  return CUSTOM_UBO_RULES.length;
}

function syncDynamicHostSets(map: DynamicFilterRuleMap): void {
  (Object.keys(DYNAMIC_HOST_SETS) as DynamicFilterListKey[]).forEach((key) => {
    const arr = Array.isArray(map[key]) ? map[key]! : [];
    DYNAMIC_HOST_SETS[key] = new Set(arr.map((h) => h.trim().toLowerCase()).filter(Boolean));
  });
}

export function parseCommunityFilterText(rawText: string, maxDomains = 22000): string[] {
  const out = new Set<string>();
  const lines = String(rawText || '').split(/\r?\n/);
  for (const rawLine of lines) {
    if (out.size >= maxDomains) break;
    const line = rawLine.trim();
    if (!line || line.startsWith('!') || line.startsWith('#') || line.startsWith('[') || line.startsWith('@@')) continue;
    // Adblock Plus domain rule: ||example.com^ or ||sub.example.com^$third-party
    const abpMatch = line.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^/i);
    if (abpMatch) {
      const host = abpMatch[1].toLowerCase().replace(/^www\./, '');
      if (host.includes('.')) out.add(host);
      continue;
    }
    // Hosts file format: 0.0.0.0 domain.tld or 127.0.0.1 domain.tld
    const hostsMatch = line.match(/^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([a-z0-9.-]+\.[a-z]{2,})/i);
    if (hostsMatch) {
      const host = hostsMatch[1].toLowerCase();
      if (host !== 'localhost' && host.includes('.')) out.add(host);
    }
  }
  return Array.from(out);
}

function openCommunityFilterDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(COMMUNITY_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(COMMUNITY_IDB_STORE)) {
          db.createObjectStore(COMMUNITY_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveCommunityFiltersToIdb(map: DynamicFilterRuleMap): Promise<void> {
  const db = await openCommunityFilterDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(COMMUNITY_IDB_STORE, 'readwrite');
      tx.objectStore(COMMUNITY_IDB_STORE).put(map, 'rules');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

async function loadCommunityFiltersFromIdb(): Promise<DynamicFilterRuleMap | null> {
  const db = await openCommunityFilterDb();
  if (!db) return null;
  try {
    return await new Promise<DynamicFilterRuleMap | null>((resolve) => {
      const tx = db.transaction(COMMUNITY_IDB_STORE, 'readonly');
      const req = tx.objectStore(COMMUNITY_IDB_STORE).get('rules');
      req.onsuccess = () => resolve((req.result as DynamicFilterRuleMap) || null);
      req.onerror = () => resolve(null);
    });
  } finally {
    db.close();
  }
}

const loadDynamicRules = (): DynamicFilterRuleMap => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DYNAMIC_RULES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DynamicFilterRuleMap) : {};
  } catch {
    return {};
  }
};

let dynamicFilterRules: DynamicFilterRuleMap = loadDynamicRules();
syncDynamicHostSets(dynamicFilterRules);

if (typeof window !== 'undefined') {
  void loadCommunityFiltersFromIdb().then((idbRules) => {
    if (!idbRules) return;
    const total = Object.values(idbRules).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
    if (total > 0) {
      dynamicFilterRules = idbRules;
      syncDynamicHostSets(dynamicFilterRules);
    }
  });
}

export const getFilterListSyncMeta = (): FilterListSyncMeta => {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(DYNAMIC_META_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as FilterListSyncMeta;
    } catch {}
  }
  return {
    version: 'Built-in 2027',
    syncedAt: 'Not synced yet',
    extraRuleCount: 0,
  };
};

const GITHUB_RAW_FILTERS_URL = OMARVIO_FILTER_LISTS_JSON_URL;

export const refreshDynamicFilterLists = async (force = false): Promise<{
  success: boolean;
  meta: FilterListSyncMeta;
}> => {
  const existingMeta = getFilterListSyncMeta();
  if (!force && typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const lastSyncTs = Number(localStorage.getItem('omarvio_dynamic_filter_ts') || '0');
      if (lastSyncTs > 0 && Date.now() - lastSyncTs < 12 * 3600_000 && existingMeta.extraRuleCount > 0) {
        return { success: true, meta: existingMeta };
      }
    } catch {}
  }

  const nextLists: DynamicFilterRuleMap = { ...dynamicFilterRules };
  let syncedAny = false;
  let versionTag = existingMeta.version;

  // 1. Load bundled & curated static CDN JSON filter definitions (100% Zero-Server)
  const jsonEndpoints = [
    `./filter-lists.json?t=${Date.now()}`,
    `${GITHUB_RAW_FILTERS_URL}?t=${Date.now()}`,
  ];

  for (const endpoint of jsonEndpoints) {
    try {
      const resp = await fetch(endpoint, { cache: 'no-store' });
      if (!resp.ok) continue;
      const data = (await resp.json()) as {
        version?: string;
        lists?: DynamicFilterRuleMap;
      };
      if (data?.lists) {
        (
          [
            'easylist',
            'easyprivacy',
            'privacyBadger',
            'peterLowe',
            'malwarePhishing',
            'annoyances',
            'adguard',
            'regional',
          ] as DynamicFilterListKey[]
        ).forEach((k) => {
          const arr = data.lists?.[k];
          if (Array.isArray(arr) && arr.length > 0) {
            nextLists[k] = arr;
            syncedAny = true;
          }
        });
        if (data.version) versionTag = data.version;
        break;
      }
    } catch {}
  }

  // 2. Fetch real open-source community filter mirrors (zero cost CDNs) directly in browser
  const communitySources: Array<{ key: DynamicFilterListKey; urls: string[] }> = [
    {
      key: 'peterLowe',
      urls: [
        'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext',
        'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/light.txt',
      ],
    },
    {
      key: 'easylist',
      urls: [
        'https://cdn.jsdelivr.net/gh/easylist/easylist@master/easylist/easylist_adservers.txt',
      ],
    },
    {
      key: 'easyprivacy',
      urls: [
        'https://cdn.jsdelivr.net/gh/easylist/easylist@master/easyprivacy/easyprivacy_trackingservers.txt',
      ],
    },
    {
      key: 'adguard',
      urls: [
        'https://cdn.jsdelivr.net/gh/AdguardTeam/FiltersRegistry@master/filters/filter_3_Spyware/filter.txt',
      ],
    },
    {
      key: 'annoyances',
      urls: [
        'https://cdn.jsdelivr.net/gh/easylist/easylist@master/fanboy-addon/fanboy_annoyance_general_block.txt',
      ],
    },
    {
      key: 'malwarePhishing',
      urls: [
        'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/tif.mini.txt',
        'https://cdn.jsdelivr.net/gh/DandelionSprout/adfilt@master/Alternate%20versions%20Anti-Malware%20List/AntiMalwareHosts.txt',
      ],
    },
  ];

  await Promise.all(
    communitySources.map(async (src) => {
      for (const cdnUrl of src.urls) {
        try {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
          const r = await fetch(cdnUrl, { cache: 'no-store', signal: ctrl?.signal });
          if (timer) clearTimeout(timer);
          if (!r.ok) continue;
          const txt = await r.text();
          const parsed = parseCommunityFilterText(txt);
          if (parsed.length > 0) {
            const merged = new Set([...(nextLists[src.key] || []), ...parsed]);
            nextLists[src.key] = Array.from(merged);
            syncedAny = true;
            break;
          }
        } catch {}
      }
    })
  );

  const count = (Object.values(nextLists) as Array<string[] | undefined>).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );

  if (!syncedAny && count === 0) {
    return { success: false, meta: existingMeta };
  }

  dynamicFilterRules = nextLists;
  syncDynamicHostSets(dynamicFilterRules);
  await saveCommunityFiltersToIdb(nextLists);

  const meta: FilterListSyncMeta = {
    version: count > 500 ? `Community ${new Date().toISOString().slice(0, 10)}` : versionTag,
    syncedAt: new Date().toLocaleTimeString(),
    extraRuleCount: count,
  };

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      // Save compact subset in localStorage if small; full 20k+ sets persist cleanly in IndexedDB
      const compactSample: DynamicFilterRuleMap = {};
      (Object.keys(nextLists) as DynamicFilterListKey[]).forEach((k) => {
        if (nextLists[k]) compactSample[k] = nextLists[k]!.slice(0, 400);
      });
      localStorage.setItem(DYNAMIC_RULES_STORAGE_KEY, JSON.stringify(compactSample));
      localStorage.setItem(DYNAMIC_META_STORAGE_KEY, JSON.stringify(meta));
      localStorage.setItem('omarvio_dynamic_filter_ts', String(Date.now()));
    } catch {}
  }

  return { success: true, meta };
};

const ADBLOCK_EPOCH_STORAGE_KEY = 'omarvio_adblock_epoch';

const readStoredAdblockEpoch = (): number => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 1;
  try {
    const raw = Number(localStorage.getItem(ADBLOCK_EPOCH_STORAGE_KEY) || '1');
    return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
  } catch {
    return 1;
  }
};

let currentAdblockEpoch = readStoredAdblockEpoch();

export const getAdblockCacheEpoch = (): number => currentAdblockEpoch;

export interface AdblockCacheInvalidationResult {
  epoch: number;
  reFetched: boolean;
  meta: FilterListSyncMeta;
  timestamp: number;
}

/**
 * Forces immediate invalidation of cached Adblocker middleware rules, Service Worker
 * proxy/asset caches, server/edge proxy & search caches, and native Desktop/Android
 * HTTP caches, then optionally re-fetches & re-applies fresh filter lists.
 */
export const invalidateAdblockerMiddlewareCache = async (options?: {
  reFetchLists?: boolean;
}): Promise<AdblockCacheInvalidationResult> => {
  const reFetchLists = options?.reFetchLists !== false;
  currentAdblockEpoch = Math.max(currentAdblockEpoch + 1, Date.now());
  dynamicFilterRules = {};
  syncDynamicHostSets(dynamicFilterRules);
  void saveCommunityFiltersToIdb({});

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(DYNAMIC_RULES_STORAGE_KEY);
      localStorage.removeItem(DYNAMIC_META_STORAGE_KEY);
      localStorage.removeItem('omarvio_dynamic_filter_ts');
      localStorage.setItem(ADBLOCK_EPOCH_STORAGE_KEY, String(currentAdblockEpoch));
    } catch {}
  }

  // Invalidate browser Service Worker runtime/proxy caches
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.controller?.postMessage({
        type: 'ADBLOCK_CACHE_INVALIDATE',
        epoch: currentAdblockEpoch,
      });
      const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
      reg?.active?.postMessage({
        type: 'ADBLOCK_CACHE_INVALIDATE',
        epoch: currentAdblockEpoch,
      });
    } catch {}
  }

  // Notify Native Desktop & Android HTTP caches to drop stale filter cache (Zero-Server: no /api/adblock call)
  if (typeof window !== 'undefined') {
    try {
      (window as any).OmarvioDesktop?.invalidateAdblockCache?.();
    } catch {}

    try {
      (window as any).OmarvioAndroid?.invalidateAdblockCache?.();
    } catch {}
  }

  let reFetched = false;
  let meta: FilterListSyncMeta = getFilterListSyncMeta();
  if (reFetchLists) {
    const syncRes = await refreshDynamicFilterLists(true);
    reFetched = syncRes.success;
    meta = syncRes.meta;
  }

  const timestamp = Date.now();
  const currentPrivacy = getPrivacyFilterSettings();
  emitBrowserEvent('PRIVACY_SETTINGS_UPDATED', {
    ...currentPrivacy,
    enabledLists: { ...currentPrivacy.enabledLists },
  });
  emitBrowserEvent('ADBLOCK_CACHE_INVALIDATED', {
    epoch: currentAdblockEpoch,
    listsVersion: meta.version,
    extraRuleCount: meta.extraRuleCount,
    reFetched,
    timestamp,
  });

  return {
    epoch: currentAdblockEpoch,
    reFetched,
    meta,
    timestamp,
  };
};

const readBooleanStorage = (key: string, fallback: boolean): boolean => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return fallback;
  }
  try {
    const val = localStorage.getItem(key);
    if (val === null) return fallback;
    return val === 'true';
  } catch {
    return fallback;
  }
};

const readEnabledListsStorage = (): Record<AdblockListId, boolean> => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_ENABLED_LISTS };
  }
  try {
    const raw = localStorage.getItem(PRIVACY_STORAGE_KEYS.ENABLED_LISTS);
    if (!raw) return { ...DEFAULT_ENABLED_LISTS };
    const parsed = JSON.parse(raw);
    return {
      easylist: typeof parsed?.easylist === 'boolean' ? parsed.easylist : true,
      easyprivacy: typeof parsed?.easyprivacy === 'boolean' ? parsed.easyprivacy : true,
      privacyBadger: typeof parsed?.privacyBadger === 'boolean' ? parsed.privacyBadger : true,
      peterLowe: typeof parsed?.peterLowe === 'boolean' ? parsed.peterLowe : true,
      malwarePhishing: typeof parsed?.malwarePhishing === 'boolean' ? parsed.malwarePhishing : true,
      annoyances: typeof parsed?.annoyances === 'boolean' ? parsed.annoyances : true,
      adguard: typeof parsed?.adguard === 'boolean' ? parsed.adguard : true,
      regional: typeof parsed?.regional === 'boolean' ? parsed.regional : true,
    };
  } catch {
    return { ...DEFAULT_ENABLED_LISTS };
  }
};

export const getPrivacyFilterSettings = (): PrivacyFilterSettings => ({
  aggressiveTrackerBlocking: readBooleanStorage(PRIVACY_STORAGE_KEYS.AGGRESSIVE_TRACKER_BLOCKING, true),
  adsFiltering: readBooleanStorage(PRIVACY_STORAGE_KEYS.ADS_FILTERING, true),
  httpsOnlyMode: readBooleanStorage(PRIVACY_STORAGE_KEYS.HTTPS_ONLY_MODE, true),
  enabledLists: readEnabledListsStorage(),
});

export const setPrivacyFilterSettings = (
  patch: Partial<Omit<PrivacyFilterSettings, 'enabledLists'>> & {
    enabledLists?: Partial<Record<AdblockListId, boolean>>;
  }
): PrivacyFilterSettings => {
  const current = getPrivacyFilterSettings();
  const next: PrivacyFilterSettings = {
    aggressiveTrackerBlocking:
      typeof patch.aggressiveTrackerBlocking === 'boolean'
        ? patch.aggressiveTrackerBlocking
        : current.aggressiveTrackerBlocking,
    adsFiltering:
      typeof patch.adsFiltering === 'boolean' ? patch.adsFiltering : current.adsFiltering,
    httpsOnlyMode:
      typeof patch.httpsOnlyMode === 'boolean' ? patch.httpsOnlyMode : current.httpsOnlyMode,
    enabledLists: {
      ...current.enabledLists,
      ...(patch.enabledLists || {}),
    },
  };

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        PRIVACY_STORAGE_KEYS.AGGRESSIVE_TRACKER_BLOCKING,
        String(next.aggressiveTrackerBlocking)
      );
      localStorage.setItem(PRIVACY_STORAGE_KEYS.ADS_FILTERING, String(next.adsFiltering));
      localStorage.setItem(PRIVACY_STORAGE_KEYS.HTTPS_ONLY_MODE, String(next.httpsOnlyMode));
      localStorage.setItem(PRIVACY_STORAGE_KEYS.ENABLED_LISTS, JSON.stringify(next.enabledLists));
    } catch {}
  }

  privacyFilterListeners.forEach((fn) => {
    try {
      fn({ ...next, enabledLists: { ...next.enabledLists } });
    } catch {}
  });

  emitBrowserEvent('PRIVACY_SETTINGS_UPDATED', {
    ...next,
    enabledLists: { ...next.enabledLists },
  });

  return next;
};

export interface ExtendedPrivacyShields {
  linkClinic: boolean;
  cookieRejecter: boolean;
  webrtcShield: boolean;
  dntHeader: boolean;
  fingerprintShield: boolean;
  stripReferrer: boolean;
  localNetworkShield: boolean;
  cnameShield: boolean;
  sensorBatterySpoof: boolean;
  ultrasonicBlock: boolean;
  metadataStripper: boolean;
  promptSanitizer: boolean;
  brandPhishingGuard: boolean;
  activeDeception: boolean;
  behavioralJitter: boolean;
  decoyTraffic: boolean;
  antiAdblockDefuser: boolean;
  bounceTrackingEviction: boolean;
  offscreenWebglShield: boolean;
  hardwareScreenNorm: boolean;
}

export const EXTENDED_SHIELD_KEYS = {
  LINK_CLINIC: 'omarvio_link_clinic',
  COOKIE_REJECTER: 'omarvio_cookie_rejecter',
  WEBRTC_SHIELD: 'omarvio_webrtc_shield',
  DNT_HEADER: 'omarvio_dnt_header',
  FINGERPRINT_SHIELD: 'omarvio_fingerprint_shield',
  CHAMELEON: 'omarvio_chameleon_enabled_v1',
  STRIP_REFERRER: 'omarvio_strip_referrer',
  LOCAL_NETWORK_SHIELD: 'omarvio_local_network_shield',
  CNAME_SHIELD: 'omarvio_cname_shield',
  SENSOR_BATTERY_SPOOF: 'omarvio_sensor_battery_spoof',
  ULTRASONIC_BLOCK: 'omarvio_ultrasonic_block',
  METADATA_STRIPPER: 'omarvio_metadata_stripper',
  PROMPT_SANITIZER: 'omarvio_prompt_sanitizer',
  BRAND_PHISHING_GUARD: 'omarvio_brand_phishing_guard',
  ACTIVE_DECEPTION: 'omarvio_active_deception',
  BEHAVIORAL_JITTER: 'omarvio_behavioral_jitter',
  DECOY_TRAFFIC: 'omarvio_decoy_traffic',
  ANTI_ADBLOCK_DEFUSER: 'omarvio_anti_adblock_defuser',
  BOUNCE_TRACKING_EVICTION: 'omarvio_bounce_tracking_eviction',
  OFFSCREEN_WEBGL_SHIELD: 'omarvio_offscreen_webgl_shield',
  HARDWARE_SCREEN_NORM: 'omarvio_hardware_screen_norm',
} as const;

let extendedShieldListeners: Array<(shields: ExtendedPrivacyShields) => void> = [];

const readExtendedFingerprintFlag = (): boolean => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  try {
    const fpRaw = localStorage.getItem(EXTENDED_SHIELD_KEYS.FINGERPRINT_SHIELD);
    if (fpRaw !== null) return fpRaw === 'true';
    const chamRaw = localStorage.getItem(EXTENDED_SHIELD_KEYS.CHAMELEON);
    if (chamRaw !== null) return chamRaw === 'true';
  } catch {}
  return true;
};

export const getExtendedPrivacyShields = (): ExtendedPrivacyShields => ({
  linkClinic: readBooleanStorage(EXTENDED_SHIELD_KEYS.LINK_CLINIC, true),
  cookieRejecter: readBooleanStorage(EXTENDED_SHIELD_KEYS.COOKIE_REJECTER, true),
  webrtcShield: readBooleanStorage(EXTENDED_SHIELD_KEYS.WEBRTC_SHIELD, true),
  dntHeader: readBooleanStorage(EXTENDED_SHIELD_KEYS.DNT_HEADER, true),
  fingerprintShield: readExtendedFingerprintFlag(),
  stripReferrer: readBooleanStorage(EXTENDED_SHIELD_KEYS.STRIP_REFERRER, true),
  localNetworkShield: readBooleanStorage(EXTENDED_SHIELD_KEYS.LOCAL_NETWORK_SHIELD, true),
  cnameShield: readBooleanStorage(EXTENDED_SHIELD_KEYS.CNAME_SHIELD, true),
  sensorBatterySpoof: readBooleanStorage(EXTENDED_SHIELD_KEYS.SENSOR_BATTERY_SPOOF, true),
  ultrasonicBlock: readBooleanStorage(EXTENDED_SHIELD_KEYS.ULTRASONIC_BLOCK, true),
  metadataStripper: readBooleanStorage(EXTENDED_SHIELD_KEYS.METADATA_STRIPPER, true),
  promptSanitizer: readBooleanStorage(EXTENDED_SHIELD_KEYS.PROMPT_SANITIZER, true),
  brandPhishingGuard: readBooleanStorage(EXTENDED_SHIELD_KEYS.BRAND_PHISHING_GUARD, true),
  activeDeception: readBooleanStorage(EXTENDED_SHIELD_KEYS.ACTIVE_DECEPTION, true),
  behavioralJitter: readBooleanStorage(EXTENDED_SHIELD_KEYS.BEHAVIORAL_JITTER, true),
  decoyTraffic: readBooleanStorage(EXTENDED_SHIELD_KEYS.DECOY_TRAFFIC, false),
  antiAdblockDefuser: readBooleanStorage(EXTENDED_SHIELD_KEYS.ANTI_ADBLOCK_DEFUSER, true),
  bounceTrackingEviction: readBooleanStorage(EXTENDED_SHIELD_KEYS.BOUNCE_TRACKING_EVICTION, true),
  offscreenWebglShield: readBooleanStorage(EXTENDED_SHIELD_KEYS.OFFSCREEN_WEBGL_SHIELD, true),
  hardwareScreenNorm: readBooleanStorage(EXTENDED_SHIELD_KEYS.HARDWARE_SCREEN_NORM, true),
});

export const setExtendedPrivacyShields = (
  patch: Partial<ExtendedPrivacyShields>
): ExtendedPrivacyShields => {
  const current = getExtendedPrivacyShields();
  const next: ExtendedPrivacyShields = {
    linkClinic: typeof patch.linkClinic === 'boolean' ? patch.linkClinic : current.linkClinic,
    cookieRejecter:
      typeof patch.cookieRejecter === 'boolean' ? patch.cookieRejecter : current.cookieRejecter,
    webrtcShield:
      typeof patch.webrtcShield === 'boolean' ? patch.webrtcShield : current.webrtcShield,
    dntHeader: typeof patch.dntHeader === 'boolean' ? patch.dntHeader : current.dntHeader,
    fingerprintShield:
      typeof patch.fingerprintShield === 'boolean'
        ? patch.fingerprintShield
        : current.fingerprintShield,
    stripReferrer:
      typeof patch.stripReferrer === 'boolean' ? patch.stripReferrer : current.stripReferrer,
    localNetworkShield:
      typeof patch.localNetworkShield === 'boolean'
        ? patch.localNetworkShield
        : current.localNetworkShield,
    cnameShield: typeof patch.cnameShield === 'boolean' ? patch.cnameShield : current.cnameShield,
    sensorBatterySpoof:
      typeof patch.sensorBatterySpoof === 'boolean'
        ? patch.sensorBatterySpoof
        : current.sensorBatterySpoof,
    ultrasonicBlock:
      typeof patch.ultrasonicBlock === 'boolean'
        ? patch.ultrasonicBlock
        : current.ultrasonicBlock,
    metadataStripper:
      typeof patch.metadataStripper === 'boolean'
        ? patch.metadataStripper
        : current.metadataStripper,
    promptSanitizer:
      typeof patch.promptSanitizer === 'boolean'
        ? patch.promptSanitizer
        : current.promptSanitizer,
    brandPhishingGuard:
      typeof patch.brandPhishingGuard === 'boolean'
        ? patch.brandPhishingGuard
        : current.brandPhishingGuard,
    activeDeception:
      typeof patch.activeDeception === 'boolean'
        ? patch.activeDeception
        : current.activeDeception,
    behavioralJitter:
      typeof patch.behavioralJitter === 'boolean'
        ? patch.behavioralJitter
        : current.behavioralJitter,
    decoyTraffic:
      typeof patch.decoyTraffic === 'boolean' ? patch.decoyTraffic : current.decoyTraffic,
    antiAdblockDefuser:
      typeof patch.antiAdblockDefuser === 'boolean'
        ? patch.antiAdblockDefuser
        : current.antiAdblockDefuser,
    bounceTrackingEviction:
      typeof patch.bounceTrackingEviction === 'boolean'
        ? patch.bounceTrackingEviction
        : current.bounceTrackingEviction,
    offscreenWebglShield:
      typeof patch.offscreenWebglShield === 'boolean'
        ? patch.offscreenWebglShield
        : current.offscreenWebglShield,
    hardwareScreenNorm:
      typeof patch.hardwareScreenNorm === 'boolean'
        ? patch.hardwareScreenNorm
        : current.hardwareScreenNorm,
  };

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(EXTENDED_SHIELD_KEYS.LINK_CLINIC, String(next.linkClinic));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.COOKIE_REJECTER, String(next.cookieRejecter));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.WEBRTC_SHIELD, String(next.webrtcShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.DNT_HEADER, String(next.dntHeader));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.FINGERPRINT_SHIELD, String(next.fingerprintShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.CHAMELEON, String(next.fingerprintShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.STRIP_REFERRER, String(next.stripReferrer));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.LOCAL_NETWORK_SHIELD, String(next.localNetworkShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.CNAME_SHIELD, String(next.cnameShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.SENSOR_BATTERY_SPOOF, String(next.sensorBatterySpoof));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.ULTRASONIC_BLOCK, String(next.ultrasonicBlock));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.METADATA_STRIPPER, String(next.metadataStripper));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.PROMPT_SANITIZER, String(next.promptSanitizer));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.BRAND_PHISHING_GUARD, String(next.brandPhishingGuard));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.ACTIVE_DECEPTION, String(next.activeDeception));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.BEHAVIORAL_JITTER, String(next.behavioralJitter));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.DECOY_TRAFFIC, String(next.decoyTraffic));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.ANTI_ADBLOCK_DEFUSER, String(next.antiAdblockDefuser));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.BOUNCE_TRACKING_EVICTION, String(next.bounceTrackingEviction));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.OFFSCREEN_WEBGL_SHIELD, String(next.offscreenWebglShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.HARDWARE_SCREEN_NORM, String(next.hardwareScreenNorm));
    } catch {}
  }

  extendedShieldListeners.forEach((fn) => {
    try {
      fn({ ...next });
    } catch {}
  });
  emitBrowserEvent('EXTENDED_SHIELDS_UPDATED', { ...next });
  return next;
};

export const subscribeExtendedPrivacyShields = (
  fn: (shields: ExtendedPrivacyShields) => void
): (() => void) => {
  extendedShieldListeners.push(fn);
  return () => {
    extendedShieldListeners = extendedShieldListeners.filter((l) => l !== fn);
  };
};

export const subscribePrivacyFilterSettings = (
  fn: (settings: PrivacyFilterSettings) => void
): (() => void) => {
  privacyFilterListeners.push(fn);
  return () => {
    privacyFilterListeners = privacyFilterListeners.filter((l) => l !== fn);
  };
};

export const serializeEnabledListsParam = (
  enabledLists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS
): string => {
  return (Object.keys(DEFAULT_ENABLED_LISTS) as AdblockListId[])
    .filter((id) => enabledLists[id] !== false)
    .join(',');
};

export const parseEnabledListsParam = (
  rawLists?: string | null
): Record<AdblockListId, boolean> => {
  if (!rawLists && rawLists !== '') return { ...DEFAULT_ENABLED_LISTS };
  if (rawLists === 'none') {
    return {
      easylist: false,
      easyprivacy: false,
      privacyBadger: false,
      peterLowe: false,
      malwarePhishing: false,
      annoyances: false,
      adguard: false,
      regional: false,
    };
  }
  const active = new Set(
    rawLists
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  return {
    easylist: active.has('easylist'),
    easyprivacy: active.has('easyprivacy'),
    privacyBadger: active.has('privacyBadger'),
    peterLowe: active.has('peterLowe'),
    malwarePhishing: active.has('malwarePhishing'),
    annoyances: active.has('annoyances'),
    adguard: active.has('adguard'),
    regional: active.has('regional'),
  };
};

// Cleans URLs of secret tracking queries
export const cleanTrackingParameters = (rawUrl: string): string => {
  try {
    const urlObj = new URL(rawUrl);
    let changed = false;

    const toDelete: string[] = [];
    urlObj.searchParams.forEach((_, key) => {
      if (isTrackingQueryParam(key)) {
        toDelete.push(key);
      }
    });
    toDelete.forEach((param) => {
      urlObj.searchParams.delete(param);
      changed = true;
    });

    return changed ? urlObj.toString() : rawUrl;
  } catch {
    return rawUrl;
  }
};

/**
 * Milestone 13: Clean, surveillance-stripped search query URLs across engines.
 */
export const getSanitizedSearchUrl = (query: string, preferredEngine?: string): string => {
  const engine =
    preferredEngine ||
    (typeof window !== 'undefined' && typeof localStorage !== 'undefined'
      ? localStorage.getItem('omarvio_search_engine') || 'omarvio'
      : 'omarvio');
  const encodedQ = encodeURIComponent(query.trim());

  switch (engine) {
    case 'omarvio':
    case 'smart':
      return `search:omarvio:${encodedQ}`;
    case 'google':
      return `https://www.google.com/search?q=${encodedQ}`;
    case 'duckduckgo':
      return `https://duckduckgo.com/?q=${encodedQ}`;
    case 'brave':
      return `https://search.brave.com/search?q=${encodedQ}`;
    case 'bing':
      return `https://www.bing.com/search?q=${encodedQ}`;
    case 'startpage':
      return `https://www.startpage.com/sp/search?query=${encodedQ}`;
    case 'ecosia':
      return `https://www.ecosia.org/search?q=${encodedQ}`;
    case 'qwant':
      return `https://www.qwant.com/?q=${encodedQ}`;
    default:
      return `search:omarvio:${encodedQ}`;
  }
};

// Granular Block-List Domain Partitions
export const EASYPRIVACY_HOSTS = [
  'google-analytics.com',
  'googletagmanager.com',
  'connect.facebook.net',
  'analytics.facebook.com',
  'appsflyer.com',
  'adjust.com',
  'branch.io',
  'scorecardresearch.com',
  'quantserve.com',
  'hotjar.com',
  'clarity.ms',
  'mixpanel.com',
  'segment.io',
  'segment.com',
  'amplitude.com',
  'chartbeat.com',
  'omtrdc.net',
  'mc.yandex.ru',
  'fullstory.com',
  'smartlook.com',
  'newrelic.com',
  'mouseflow.com',
  'crazyegg.com',
  'heapanalytics.com',
];

export const PRIVACY_BADGER_HEURISTIC_HOSTS = [
  'demdex.net',
  'krxd.net',
  'bluekai.com',
  'exelator.com',
  'rlcdn.com',
  'liveramp.com',
  'tapad.com',
  'id5-sync.com',
  'crwdcntrl.net',
  'pippio.com',
  'adsymptotic.com',
  'bounceexchange.com',
];

export const PETER_LOWE_HOSTS = [
  'doubleclick.net',
  'adservice.google.com',
  'adroll.com',
  'adsrvr.org',
  'advertising.com',
  'moatads.com',
  '2mdn.net',
  'zedo.com',
  'openx.net',
  'casalemedia.com',
  'bidswitch.net',
  'pubmatic.com',
  'rubiconproject.com',
  'smartadserver.com',
];

export const EASYLIST_AD_HOSTS = [
  'googlesyndication.com',
  'googleadservices.com',
  'googletagservices.com',
  'pagead2.googlesyndication.com',
  'adnxs.com',
  'criteo.com',
  'criteo.net',
  'taboola.com',
  'outbrain.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'adsterra.com',
  'effectivegatecpm.com',
  'monetag.com',
  'onclickads.net',
  'hilltopads.net',
  'mgid.com',
  'exoclick.com',
  'juicyads.com',
  'trafficjunky.net',
  'admob.com',
  'applovin.com',
  'revcontent.com',
  'teads.tv',
  'sharethrough.com',
  'media.net',
  'an.yandex.ru',
  'adcash.com',
  'zemanta.com',
];

export const ADGUARD_HOSTS = [
  'appmetrica.yandex.com',
  'metrica.yandex.com',
  'yandexadexchange.net',
  'ads.yahoo.com',
  'ads.linkedin.com',
  'px.ads.linkedin.com',
  'ads-twitter.com',
  'analytics.twitter.com',
  'analytics.tiktok.com',
  'bat.bing.com',
  'pixel.wp.com',
  'stats.wp.com',
];

export const REGIONAL_AD_HOSTS = [
  'eskimi.com',
  'adgebra.co.in',
  'colombiaonline.com',
  'vcommission.com',
  'andbeyond.media',
  'forkmedia.in',
  'izooto.com',
  'inmobi.com',
  'pokkt.com',
  'purplepatch.online',
  'green-red.com',
];

export const BOUNCE_TRACKER_HOSTS = [
  'l.facebook.com',
  'lm.facebook.com',
  'l.instagram.com',
  'click.linksynergy.com',
  'ojrq.net',
  'anrdojez.com',
  'kqzyfj.com',
  'tkqlhce.com',
  'dpbolvw.net',
  'awltovhc.com',
  'go.skimresources.com',
  'go.redirectingat.com',
];

export const isBounceTrackerHost = (hostname: string): boolean => {
  const clean = (hostname || '').trim().toLowerCase().replace(/\.$/, '');
  return BOUNCE_TRACKER_HOSTS.some((d) => clean === d || clean.endsWith(`.${d}`));
};

export const MALWARE_PHISHING_HOSTS = [
  'coinhive.com',
  'coin-hive.com',
  'cryptoloot.pro',
  'jsecoin.com',
  'minero.cc',
  'adsco.re',
  'malware-traffic.net',
  'phishingsite-check.invalid',
];

// Dedicated Telemetry, Analytics, Fingerprinting & Attribution Tracker Hosts (Union)
export const TRACKER_ONLY_HOSTS = Array.from(
  new Set([...EASYPRIVACY_HOSTS, ...PRIVACY_BADGER_HEURISTIC_HOSTS, ...ADGUARD_HOSTS])
);

// Dedicated Advertising, Popunder, Native-Ad & Ad-Exchange Hosts (Union)
export const AD_ONLY_HOSTS = Array.from(
  new Set([...EASYLIST_AD_HOSTS, ...PETER_LOWE_HOSTS, ...REGIONAL_AD_HOSTS])
);

// Comprehensive Ad-Network, Telemetry & Tracker Host Blocklist
export const AD_TRACKER_HOSTS = Array.from(
  new Set([...AD_ONLY_HOSTS, ...TRACKER_ONLY_HOSTS, ...MALWARE_PHISHING_HOSTS])
);

const TRACKER_PATH_REGEX =
  /(analytics\.js|gtag\/js|fbevents\.js|pixel\.gif|\/tr\/?\?|\/collect\b|\/beacon\b)/i;

const PRIVACY_BADGER_PATH_REGEX =
  /(fingerprint2?|fpjs|cookie-?sync|usersync|id-sync)/i;

const AD_PATH_REGEX =
  /(\/ads\/|\/adserver\/|\/popunder\/|\/pagead\/|google_ad_|adsense|sponsored_ad)/i;

const matchesHostList = (hostname: string, list: string[] | Set<string>): boolean => {
  let host = hostname.toLowerCase();
  if (list instanceof Set) {
    while (host) {
      if (list.has(host)) return true;
      const dot = host.indexOf('.');
      if (dot === -1) break;
      host = host.slice(dot + 1);
    }
    return false;
  }
  for (const blocked of list) {
    if (host === blocked || host.endsWith(`.${blocked}`)) {
      return true;
    }
  }
  return false;
};

export interface AdblockRuleCounts {
  builtInCount: number;
  communityCount: number;
  total: number;
  byList: Record<AdblockListId, number>;
}

export const getAdblockRuleCounts = (): AdblockRuleCounts => {
  const byList: Record<AdblockListId, number> = {
    easylist: EASYLIST_AD_HOSTS.length + DYNAMIC_HOST_SETS.easylist.size,
    easyprivacy: EASYPRIVACY_HOSTS.length + DYNAMIC_HOST_SETS.easyprivacy.size,
    privacyBadger: PRIVACY_BADGER_HEURISTIC_HOSTS.length + TRACKING_PARAMS.length + DYNAMIC_HOST_SETS.privacyBadger.size,
    peterLowe: PETER_LOWE_HOSTS.length + DYNAMIC_HOST_SETS.peterLowe.size,
    adguard: ADGUARD_HOSTS.length + DYNAMIC_HOST_SETS.adguard.size,
    regional: REGIONAL_AD_HOSTS.length + DYNAMIC_HOST_SETS.regional.size,
    malwarePhishing: MALWARE_PHISHING_HOSTS.length + DYNAMIC_HOST_SETS.malwarePhishing.size,
    annoyances: DYNAMIC_HOST_SETS.annoyances.size + 4,
  };
  const builtInCount =
    EASYLIST_AD_HOSTS.length +
    EASYPRIVACY_HOSTS.length +
    PRIVACY_BADGER_HEURISTIC_HOSTS.length +
    TRACKING_PARAMS.length +
    PETER_LOWE_HOSTS.length +
    ADGUARD_HOSTS.length +
    REGIONAL_AD_HOSTS.length +
    MALWARE_PHISHING_HOSTS.length +
    4;
  const communityCount = (Object.values(DYNAMIC_HOST_SETS) as Set<string>[]).reduce((acc, s) => acc + s.size, 0);
  return {
    builtInCount,
    communityCount,
    total: builtInCount + communityCount,
    byList,
  };
};

export const isPrivateOrLocalNetworkHost = (hostname: string): boolean => {
  const clean = (hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return false;
  if (
    clean === 'localhost' ||
    clean === '0.0.0.0' ||
    clean === '::' ||
    clean === '::1' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal') ||
    clean.endsWith('.lan') ||
    clean.endsWith('.home') ||
    clean.endsWith('.arpa')
  ) {
    return true;
  }

  // IPv6 ULA (fc00::/7), link-local (fe80::/10), and IPv4-mapped (::ffff:...)
  if (clean.includes(':')) {
    if (clean.startsWith('fc') || clean.startsWith('fd') || /^fe[89ab][0-9a-f]:/i.test(clean)) {
      return true;
    }
    const mappedV4 = clean.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i);
    if (mappedV4) return isPrivateOrLocalNetworkHost(mappedV4[1]);
    return false;
  }

  // Single decimal or hex integer IP encoding (e.g. 2130706433 or 0x7f000001)
  if (/^\d+$/.test(clean) || /^0x[0-9a-f]+$/.test(clean)) {
    const num = Number(clean);
    if (Number.isFinite(num) && num >= 0 && num <= 0xffffffff) {
      const a = (num >>> 24) & 255;
      const b = (num >>> 16) & 255;
      return isPrivateOrLocalNetworkHost(`${a}.${b}.0.1`);
    }
  }

  const v4 = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!v4) return false;
  const a = Number(v4[1]);
  const b = Number(v4[2]);
  const c = Number(v4[3]);
  const d = Number(v4[4]);
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return false;

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64.0.0/10
    (a === 169 && b === 254) || // Link-local
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
    (a === 192 && b === 168) || // 192.168.0.0/16
    (a === 198 && (b === 18 || b === 19)) // Benchmarking
  );
};

const isPrivateOrLocalHost = isPrivateOrLocalNetworkHost;

export const shouldBypassChameleonForUrl = (rawUrl: string): boolean => {
  if (!rawUrl) return false;
  try {
    const host = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`).hostname.toLowerCase();
    if (/^(?:[a-z0-9-]+\.)*google\.[a-z.]{2,6}$/i.test(host)) return true;
    const bypassRoots = [
      'youtube.com',
      'youtu.be',
      'googlevideo.com',
      'ytimg.com',
      'ggpht.com',
      'googleapis.com',
      'gstatic.com',
      'googleusercontent.com',
      'microsoft.com',
      'microsoftonline.com',
      'live.com',
      'office.com',
      'office365.com',
      'outlook.com',
      'bing.com',
      'msn.com',
      'sharepoint.com',
      'onedrive.com',
      'azure.com',
      'github.com',
      'apple.com',
      'icloud.com',
      'facebook.com',
      'fb.com',
      'fbcdn.net',
      'fbsbx.com',
      'messenger.com',
      'instagram.com',
      'cdninstagram.com',
      'twitch.tv',
      'vimeo.com',
      'mistral.ai',
      'chatgpt.com',
      'openai.com',
      'oaistatic.com',
      'oaiusercontent.com',
      'claude.ai',
      'anthropic.com',
      'deepseek.com',
      'perplexity.ai',
      'grok.com',
      'x.ai',
      'qwen.ai',
      'huggingface.co',
      'hf.co',
      'duck.ai',
      'poe.com',
      'meta.ai',
      'character.ai',
      'challenges.cloudflare.com',
      'turnstile.com',
      'recaptcha.net',
      'hcaptcha.com',
      'arkoselabs.com',
    ];
    if (rawUrl.toLowerCase().includes('/cdn-cgi/challenge-platform/') || rawUrl.toLowerCase().includes('/cdn-cgi/bm/')) {
      return true;
    }
    return bypassRoots.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
};

interface CnameCacheEntry {
  target: string | null;
  cloaked: boolean;
  expiresAt: number;
}

const cnameCloakCache = new Map<string, CnameCacheEntry>();
const cnameInFlight = new Set<string>();
const CNAME_CACHE_TTL_MS = 15 * 60 * 1000;

export const checkKnownTrackerHostForCname = (
  targetHost: string,
  lists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS
): boolean => {
  const clean = (targetHost || '').trim().toLowerCase().replace(/\.$/, '');
  if (!clean) return false;
  return (
    matchesHostList(clean, EASYLIST_AD_HOSTS) ||
    matchesHostList(clean, EASYPRIVACY_HOSTS) ||
    matchesHostList(clean, PRIVACY_BADGER_HEURISTIC_HOSTS) ||
    matchesHostList(clean, PETER_LOWE_HOSTS) ||
    matchesHostList(clean, MALWARE_PHISHING_HOSTS) ||
    (lists.easyprivacy && dynamicFilterRules.easyprivacy ? matchesHostList(clean, dynamicFilterRules.easyprivacy) : false) ||
    (lists.easylist && dynamicFilterRules.easylist ? matchesHostList(clean, dynamicFilterRules.easylist) : false)
  );
};

const resolveSafeDoHCnameEndpoint = (overrideEndpoint?: string): string => {
  const candidate = (overrideEndpoint || '').trim();
  if (candidate) {
    try {
      const u = new URL(candidate);
      if (u.protocol === 'https:') {
        return candidate;
      }
    } catch {}
  }
  const { doh, dohUrl } = getDoHQueryParams();
  if (doh !== 'system' && dohUrl) {
    return dohUrl;
  }
  return 'https://cloudflare-dns.com/dns-query';
};

export const probeCnameCloaking = async (
  hostname: string,
  settings?: Partial<PrivacyFilterSettings>,
  customDohEndpoint?: string
): Promise<CnameCacheEntry> => {
  const cleanHost = (hostname || '').trim().toLowerCase().replace(/\.$/, '');
  const now = Date.now();
  const cached = cnameCloakCache.get(cleanHost);
  if (cached && cached.expiresAt > now) {
    return cached;
  }
  if (
    !cleanHost ||
    isPrivateOrLocalNetworkHost(cleanHost) ||
    shouldBypassChameleonForUrl(cleanHost) ||
    cnameInFlight.has(cleanHost) ||
    typeof fetch !== 'function'
  ) {
    return cached || { target: null, cloaked: false, expiresAt: now + 60_000 };
  }

  cnameInFlight.add(cleanHost);
  try {
    const dohEndpoint = resolveSafeDoHCnameEndpoint(customDohEndpoint);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3200) : null;
    const sep = dohEndpoint.includes('?') ? '&' : '?';
    const resp = await fetch(
      `${dohEndpoint}${sep}name=${encodeURIComponent(cleanHost)}&type=CNAME`,
      {
        headers: { Accept: 'application/dns-json' },
        signal: controller?.signal,
        cache: 'no-store',
      }
    );
    if (timer) clearTimeout(timer);
    let target: string | null = null;
    let cloaked = false;
    if (resp.ok) {
      const json = (await resp.json().catch(() => null)) as {
        Answer?: Array<{ type?: number; data?: string }>;
      } | null;
      const answers = Array.isArray(json?.Answer) ? json!.Answer : [];
      for (const ans of answers) {
        if (ans && (ans.type === 5 || typeof ans.data === 'string')) {
          const cnameHost = String(ans.data || '')
            .trim()
            .toLowerCase()
            .replace(/\.$/, '');
          if (cnameHost && cnameHost !== cleanHost) {
            target = cnameHost;
            if (checkKnownTrackerHostForCname(cnameHost, settings?.enabledLists)) {
              cloaked = true;
              break;
            }
          }
        }
      }
    }
    const entry: CnameCacheEntry = {
      target,
      cloaked,
      expiresAt: Date.now() + CNAME_CACHE_TTL_MS,
    };
    if (cnameCloakCache.size > 600) {
      const firstKey = cnameCloakCache.keys().next().value;
      if (firstKey) cnameCloakCache.delete(firstKey);
    }
    cnameCloakCache.set(cleanHost, entry);
    return entry;
  } catch {
    const entry: CnameCacheEntry = {
      target: null,
      cloaked: false,
      expiresAt: Date.now() + 120_000,
    };
    cnameCloakCache.set(cleanHost, entry);
    return entry;
  } finally {
    cnameInFlight.delete(cleanHost);
  }
};

export const isKnownCnameCloakedTracker = (
  rawUrl: string,
  settings?: Partial<PrivacyFilterSettings>,
  customDohEndpoint?: string
): boolean => {
  try {
    const ext = getExtendedPrivacyShields();
    if (!ext.cnameShield) return false;
    const host = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`).hostname
      .toLowerCase()
      .replace(/\.$/, '');
    if (!host || isPrivateOrLocalNetworkHost(host) || shouldBypassChameleonForUrl(host)) {
      return false;
    }
    const parts = host.split('.');
    // CNAME cloaking primarily abuses third/fourth-level first-party subdomains (e.g. metrics.example.com)
    if (parts.length < 3) return false;
    const cached = cnameCloakCache.get(host);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.cloaked;
    }
    // Non-blocking background DoH CNAME lookup so initial navigation never stalls
    void probeCnameCloaking(host, settings, customDohEndpoint);
    return false;
  } catch {
    return false;
  }
};

export const DECOY_CHAFF_ENDPOINTS = [
  'https://en.wikipedia.org/favicon.ico',
  'https://developer.mozilla.org/favicon-48x48.cbbd161b.png',
  'https://1.1.1.1/cdn-cgi/trace',
  'https://www.ietf.org/favicon.ico',
] as const;

export const emitDecoyChaffTick = async (): Promise<boolean> => {
  if (typeof fetch !== 'function') return false;
  if (typeof document !== 'undefined' && document.hidden) return false;
  try {
    const pick = DECOY_CHAFF_ENDPOINTS[Math.floor(Math.random() * DECOY_CHAFF_ENDPOINTS.length)];
    const sep = pick.includes('?') ? '&' : '?';
    const url = `${pick}${sep}_chaff=${Date.now().toString(36)}`;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller?.signal,
    }).catch(() => {});
    if (timer) clearTimeout(timer);
    return true;
  } catch {
    return false;
  }
};

export const isMalwareOrPhishingUrl = (
  rawUrl: string,
  lists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS
): boolean => {
  if (!rawUrl || lists.malwarePhishing === false) return false;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();
    if (matchesHostList(host, MALWARE_PHISHING_HOSTS)) return true;
    const dynMalware = dynamicFilterRules.malwarePhishing;
    return Boolean(dynMalware && matchesHostList(host, dynMalware));
  } catch {
    return false;
  }
};

export const isFirstPartySerpHost = (host: string): boolean => {
  const h = String(host || '').toLowerCase();
  if (!h) return false;
  return (
    h === 'bing.com' ||
    h.endsWith('.bing.com') ||
    h === 'duckduckgo.com' ||
    h.endsWith('.duckduckgo.com') ||
    h === 'search.brave.com' ||
    h === 'ecosia.org' ||
    h.endsWith('.ecosia.org') ||
    h === 'startpage.com' ||
    h.endsWith('.startpage.com') ||
    h === 'search.yahoo.com' ||
    /(?:^|\.)google\.[a-z.]{2,}$/i.test(h) ||
    /(?:^|\.)yandex\.[a-z.]{2,}$/i.test(h)
  );
};

export const isTrackerUrl = (
  rawUrl: string,
  lists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS,
  isDocumentNavigation = false
): boolean => {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    const allowPathHeuristics = !isDocumentNavigation && !isFirstPartySerpHost(host);

    if (lists.easyprivacy !== false) {
      if (matchesHostList(host, EASYPRIVACY_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.easyprivacy.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.easyprivacy)) {
        return true;
      }
      if (!isDocumentNavigation && (host === 'facebook.com' || host.endsWith('.facebook.com')) && parsed.pathname.startsWith('/tr')) return true;
      if (allowPathHeuristics && TRACKER_PATH_REGEX.test(pathAndQuery)) return true;
    }
    if (lists.privacyBadger !== false) {
      if (matchesHostList(host, PRIVACY_BADGER_HEURISTIC_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.privacyBadger.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.privacyBadger)) {
        return true;
      }
      if (allowPathHeuristics && PRIVACY_BADGER_PATH_REGEX.test(pathAndQuery)) return true;
    }
    if (lists.adguard !== false) {
      if (matchesHostList(host, ADGUARD_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.adguard.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.adguard)) {
        return true;
      }
    }
    if (lists.peterLowe !== false) {
      if (matchesHostList(host, PETER_LOWE_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.peterLowe.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.peterLowe)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
};

export const isAdUrl = (
  rawUrl: string,
  lists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS,
  isDocumentNavigation = false
): boolean => {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    const allowPathHeuristics = !isDocumentNavigation && !isFirstPartySerpHost(host);

    if (lists.easylist !== false) {
      if (matchesHostList(host, EASYLIST_AD_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.easylist.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.easylist)) {
        return true;
      }
      if (allowPathHeuristics && AD_PATH_REGEX.test(pathAndQuery)) return true;
    }
    if (lists.regional !== false) {
      if (matchesHostList(host, REGIONAL_AD_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.regional.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.regional)) {
        return true;
      }
    }
    if (lists.peterLowe !== false) {
      if (matchesHostList(host, PETER_LOWE_HOSTS)) return true;
      if (DYNAMIC_HOST_SETS.peterLowe.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.peterLowe)) {
        return true;
      }
    }
    if (lists.annoyances !== false && DYNAMIC_HOST_SETS.annoyances.size > 0 && matchesHostList(host, DYNAMIC_HOST_SETS.annoyances)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

export const isAdOrTrackerUrl = (
  rawUrl: string,
  options?: Partial<PrivacyFilterSettings> & { isDocumentNavigation?: boolean }
): boolean => {
  const aggressiveTrackerBlocking = options?.aggressiveTrackerBlocking ?? true;
  const adsFiltering = options?.adsFiltering ?? true;
  const lists = options?.enabledLists ?? DEFAULT_ENABLED_LISTS;
  const isDocNav = Boolean(options?.isDocumentNavigation);
  if (isMalwareOrPhishingUrl(rawUrl, lists)) return true;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const h = parsed.hostname.toLowerCase();
    const p = parsed.pathname.toLowerCase();
    const isDomain = (d: string) => h === d || h.endsWith(`.${d}`);
    if (
      isDomain('googlevideo.com') ||
      isDomain('ytimg.com') ||
      isDomain('jnn-pa.googleapis.com') ||
      isDomain('fbcdn.net') ||
      isDomain('fbsbx.com') ||
      isDomain('cdninstagram.com') ||
      ((isDomain('youtube.com') || isDomain('youtu.be')) &&
        (p.startsWith('/youtubei/') || p.startsWith('/s/player/') || p.startsWith('/api/stats/') || p.startsWith('/ptracking'))) ||
      ((isDomain('facebook.com') || isDomain('fb.com')) &&
        (p.startsWith('/ajax/') || p.startsWith('/api/graphql') || p.startsWith('/graphql') || p.startsWith('/rsrc.php')))
    ) {
      return false;
    }
  } catch {}
  if (aggressiveTrackerBlocking && isTrackerUrl(rawUrl, lists, isDocNav)) return true;
  if (adsFiltering && isAdUrl(rawUrl, lists, isDocNav)) return true;
  return false;
};

export interface NetworkRequestContext {
  url: string;
  originUrl?: string;
  resourceType?: 'document' | 'subframe' | 'script' | 'image' | 'xhr' | 'fetch' | 'media';
  settings?: Partial<PrivacyFilterSettings>;
  recordStats?: boolean;
  skipHttpsUpgrade?: boolean;
}

export interface AdblockerMiddlewareResult {
  allowed: boolean;
  blockedBy: 'tracker' | 'ad' | 'malware' | null;
  originalUrl: string;
  cleanedUrl: string;
  strippedParams: string[];
  unwrappedRedirect: boolean;
  upgradedHttps: boolean;
  originalHttpUrl?: string;
  reason?: string;
}

export const unwrapTrackingRedirects = (rawUrl: string): { url: string; unwrapped: boolean } => {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('google.') && parsed.pathname === '/url') {
      const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (target && /^https?:\/\//i.test(target)) {
        return { url: target, unwrapped: true };
      }
    }
    if (host.includes('duckduckgo.com') && (parsed.pathname.startsWith('/l/') || parsed.searchParams.has('uddg'))) {
      const uddg = parsed.searchParams.get('uddg');
      if (uddg && /^https?:\/\//i.test(uddg)) {
        return { url: uddg, unwrapped: true };
      }
    }
    if ((host === 'facebook.com' || host.endsWith('.facebook.com')) && (parsed.pathname.includes('/l.php') || parsed.pathname.includes('/flx/warn/'))) {
      const uParam = parsed.searchParams.get('u');
      if (uParam && /^https?:\/\//i.test(uParam)) {
        return { url: uParam, unwrapped: true };
      }
    }
    if (host.includes('instagram.com') && parsed.searchParams.has('u')) {
      const uParam = parsed.searchParams.get('u');
      if (uParam && /^https?:\/\//i.test(uParam)) {
        return { url: uParam, unwrapped: true };
      }
    }
    if (host.includes('youtube.com') && parsed.pathname === '/redirect') {
      const qParam = parsed.searchParams.get('q');
      if (qParam && /^https?:\/\//i.test(qParam)) {
        return { url: qParam, unwrapped: true };
      }
    }
  } catch {}
  return { url: rawUrl, unwrapped: false };
};

/**
 * Custom 28-Layer Adblocker, uBO Parser & HTTPS-Only Network Middleware:
 * Runs 100% locally in-client BEFORE requests load cleanly without proxy routing.
 */
export const runAdblockerMiddleware = (
  input: string | NetworkRequestContext
): AdblockerMiddlewareResult => {
  const ctx: NetworkRequestContext = typeof input === 'string' ? { url: input } : input;
  const rawUrl = (ctx.url || '').trim();
  const baseSettings = getPrivacyFilterSettings();
  const settings: PrivacyFilterSettings = {
    aggressiveTrackerBlocking:
      ctx.settings?.aggressiveTrackerBlocking ?? baseSettings.aggressiveTrackerBlocking,
    adsFiltering: ctx.settings?.adsFiltering ?? baseSettings.adsFiltering,
    httpsOnlyMode: ctx.settings?.httpsOnlyMode ?? baseSettings.httpsOnlyMode,
    enabledLists: {
      ...baseSettings.enabledLists,
      ...(ctx.settings?.enabledLists || {}),
    },
  };
  const shouldRecordStats = ctx.recordStats !== false && typeof window !== 'undefined';

  if (
    !rawUrl ||
    rawUrl === 'about:blank' ||
    rawUrl.startsWith('search:') ||
    rawUrl.startsWith('omarvio:') ||
    rawUrl.startsWith('about:') ||
    rawUrl.startsWith('data:') ||
    rawUrl.startsWith('blob:')
  ) {
    return {
      allowed: true,
      blockedBy: null,
      originalUrl: rawUrl,
      cleanedUrl: rawUrl,
      strippedParams: [],
      unwrappedRedirect: false,
      upgradedHttps: false,
    };
  }

  const workingUrl = rawUrl;
  const normalizedSchemeUrl =
    workingUrl.startsWith('http://') || workingUrl.startsWith('https://')
      ? workingUrl
      : `https://${workingUrl}`;

  let unwrappedRedirect = false;
  let cleanedUrl = normalizedSchemeUrl;
  let upgradedHttps = false;
  let originalHttpUrl: string | undefined;
  const strippedParams: string[] = [];

  // Custom uBO network rule evaluation (supports @@ exceptions, ||domain^, $third-party, $script, etc.)
  if (CUSTOM_UBO_RULES.length > 0 && (settings.adsFiltering || settings.aggressiveTrackerBlocking)) {
    try {
      const targetParsed = new URL(cleanedUrl);
      const tHost = targetParsed.hostname.toLowerCase();
      let isThirdParty = true;
      if (ctx.originUrl) {
        try {
          const origHost = new URL(ctx.originUrl).hostname.toLowerCase();
          isThirdParty = tHost !== origHost && !tHost.endsWith(`.${origHost}`) && !origHost.endsWith(`.${tHost}`);
        } catch {}
      }
      const hasException = CUSTOM_UBO_RULES.some(
        (r) => r.isException && matchesUboNetworkRule(r, cleanedUrl, tHost, ctx.resourceType, isThirdParty)
      );
      if (!hasException) {
        const blockHit = CUSTOM_UBO_RULES.find(
          (r) => !r.isException && matchesUboNetworkRule(r, cleanedUrl, tHost, ctx.resourceType, isThirdParty)
        );
        if (blockHit) {
          if (shouldRecordStats) incrementTrackerStat(18000, 'ad');
          return {
            allowed: false,
            blockedBy: 'ad',
            originalUrl: rawUrl,
            cleanedUrl,
            strippedParams,
            unwrappedRedirect: false,
            upgradedHttps: false,
            reason: `Blocked by uBO network rule (${blockHit.pattern})`,
          };
        }
      }
    } catch {}
  }

  // 0. Malware & Phishing domain shield (highest safety priority)
  if (isMalwareOrPhishingUrl(cleanedUrl, settings.enabledLists)) {
    if (shouldRecordStats) {
      incrementTrackerStat(18000, 'tracker');
    }
    return {
      allowed: false,
      blockedBy: 'malware',
      originalUrl: rawUrl,
      cleanedUrl,
      strippedParams,
      unwrappedRedirect: false,
      upgradedHttps: false,
      reason: 'Blocked by Malware, Scam & Phishing filter list',
    };
  }

  // 0.25 Local Network Port-Scan Shield (block public webpage subresources targeting LAN/loopback/CGNAT IPs)
  const ext = getExtendedPrivacyShields();
  if (ext.localNetworkShield && ctx.resourceType && ctx.resourceType !== 'document') {
    try {
      const targetHost = new URL(cleanedUrl).hostname.toLowerCase();
      if (isPrivateOrLocalNetworkHost(targetHost)) {
        if (shouldRecordStats) {
          incrementTrackerStat(8000, 'tracker');
        }
        return {
          allowed: false,
          blockedBy: 'tracker',
          originalUrl: rawUrl,
          cleanedUrl,
          strippedParams,
          unwrappedRedirect: false,
          upgradedHttps: false,
          reason: 'Blocked by Local Network Port-Scan Shield',
        };
      }
    } catch {}
  }

  // 0.5 Cached CNAME Cloaking Defense (non-blocking background DoH lookup)
  if (ext.cnameShield && settings.aggressiveTrackerBlocking && isKnownCnameCloakedTracker(cleanedUrl, settings)) {
    if (shouldRecordStats) {
      incrementTrackerStat(14000, 'tracker');
    }
    return {
      allowed: false,
      blockedBy: 'tracker',
      originalUrl: rawUrl,
      cleanedUrl,
      strippedParams,
      unwrappedRedirect: false,
      upgradedHttps: false,
      reason: 'Blocked by CNAME Cloaking Defense',
    };
  }

  // 1. Aggressive Tracker Blocking & Privacy Badger parameter/redirect sanitization
  const shouldCleanParams =
    settings.aggressiveTrackerBlocking &&
    (settings.enabledLists.privacyBadger || settings.enabledLists.easyprivacy);

  if (shouldCleanParams) {
    const unwrapRes = unwrapTrackingRedirects(cleanedUrl);
    cleanedUrl = unwrapRes.url;
    unwrappedRedirect = unwrapRes.unwrapped;

    if (settings.enabledLists.privacyBadger) {
      try {
        const parsed = new URL(cleanedUrl);
        let mutated = false;
        const pHost = parsed.hostname.toLowerCase();
        const keysToStrip: string[] = [];
        parsed.searchParams.forEach((_, key) => {
          if (isTrackingQueryParam(key)) {
            keysToStrip.push(key);
          }
        });
        keysToStrip.forEach((param) => {
          parsed.searchParams.delete(param);
          strippedParams.push(param);
          mutated = true;
        });
        if (
          parsed.searchParams.has('si') &&
          (/(^|\.)(youtube\.com|youtu\.be|spotify\.com)$/i.test(pHost))
        ) {
          parsed.searchParams.delete('si');
          strippedParams.push('si');
          mutated = true;
        }
        if (mutated) {
          cleanedUrl = parsed.toString();
        }
      } catch {}
    }

    if (isTrackerUrl(cleanedUrl, settings.enabledLists, ctx.resourceType === 'document')) {
      if (shouldRecordStats) {
        incrementTrackerStat(16500, 'tracker');
      }
      return {
        allowed: false,
        blockedBy: 'tracker',
        originalUrl: rawUrl,
        cleanedUrl,
        strippedParams,
        unwrappedRedirect,
        upgradedHttps: false,
        reason: 'Blocked by EasyPrivacy / Privacy Badger tracker filter list',
      };
    }
  } else if (settings.aggressiveTrackerBlocking && isTrackerUrl(cleanedUrl, settings.enabledLists, ctx.resourceType === 'document')) {
    if (shouldRecordStats) {
      incrementTrackerStat(16500, 'tracker');
    }
    return {
      allowed: false,
      blockedBy: 'tracker',
      originalUrl: rawUrl,
      cleanedUrl,
      strippedParams,
      unwrappedRedirect,
      upgradedHttps: false,
      reason: 'Blocked by Aggressive Tracker Blocking middleware',
    };
  }

  // 2. Ads Filtering (EasyList & Peter Lowe's list)
  if (settings.adsFiltering && isAdUrl(cleanedUrl, settings.enabledLists, ctx.resourceType === 'document')) {
    if (shouldRecordStats) {
      incrementTrackerStat(22000, 'ad');
    }
    return {
      allowed: false,
      blockedBy: 'ad',
      originalUrl: rawUrl,
      cleanedUrl,
      strippedParams,
      unwrappedRedirect,
      upgradedHttps: false,
      reason: "Blocked by EasyList / Peter Lowe's Ads Filtering middleware",
    };
  }

  // 3. HTTPS-Only Mode upgrade
  if (settings.httpsOnlyMode && !ctx.skipHttpsUpgrade && cleanedUrl.startsWith('http://')) {
    try {
      const parsedHttp = new URL(cleanedUrl);
      const host = parsedHttp.hostname.toLowerCase();
      if (!isPrivateOrLocalHost(host) && !isHttpAllowedForHost(host)) {
        originalHttpUrl = cleanedUrl;
        cleanedUrl = `https://${cleanedUrl.slice('http://'.length)}`;
        upgradedHttps = true;
      }
    } catch {}
  }

  if (shouldRecordStats && (strippedParams.length > 0 || unwrappedRedirect)) {
    incrementTrackerStat(12000, 'tracker');
  }

  return {
    allowed: true,
    blockedBy: null,
    originalUrl: rawUrl,
    cleanedUrl,
    strippedParams,
    unwrappedRedirect,
    upgradedHttps,
    originalHttpUrl,
  };
};

export const stripTrackingFromHtml = (
  html: string,
  options?: Partial<PrivacyFilterSettings> & { promptSanitizer?: boolean }
): { html: string; blockedCount: number } => {
  let blockedCount = 0;
  const aggressiveTrackerBlocking = options?.aggressiveTrackerBlocking ?? true;
  const adsFiltering = options?.adsFiltering ?? true;
  const enabledLists = options?.enabledLists ?? DEFAULT_ENABLED_LISTS;
  const sanitizePromptsAndPixels =
    typeof options?.promptSanitizer === 'boolean' ? options.promptSanitizer : true;

  if (!aggressiveTrackerBlocking && !adsFiltering && !enabledLists.malwarePhishing && !sanitizePromptsAndPixels) {
    return { html, blockedCount: 0 };
  }

  // Strip third-party ad/tracker external scripts
  let cleaned = html.replace(
    /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>[\s\S]*?<\/script>/gi,
    (match, src) => {
      if (isAdOrTrackerUrl(src, { aggressiveTrackerBlocking, adsFiltering, enabledLists })) {
        blockedCount += 1;
        return '';
      }
      return match;
    }
  );

  // Strip known ad/tracker iframes or 0x0 / 1x1 hidden tracking iframes
  cleaned = cleaned.replace(
    /<iframe\b([^>]*)\bsrc=["']([^"']+)["'][^>]*>[\s\S]*?<\/iframe>/gi,
    (match, attrs, src) => {
      const isTinyPixelFrame =
        sanitizePromptsAndPixels &&
        /\bwidth=["']?[01](?:px)?["']?/i.test(match) &&
        /\bheight=["']?[01](?:px)?["']?/i.test(match);
      if (isTinyPixelFrame || isAdOrTrackerUrl(src, { aggressiveTrackerBlocking, adsFiltering, enabledLists })) {
        blockedCount += 1;
        return '';
      }
      return match;
    }
  );

  // Strip 1x1 / 0x0 tracking pixels & ad beacon images
  cleaned = cleaned.replace(
    /<img\b([^>]*)\bsrc=["']([^"']+)["'][^>]*\/?>/gi,
    (match, _attrs, src) => {
      const isTinyPixel =
        sanitizePromptsAndPixels &&
        ((/\bwidth=["']?[01](?:px)?["']?/i.test(match) &&
          /\bheight=["']?[01](?:px)?["']?/i.test(match)) ||
          (/display\s*:\s*none/i.test(match) &&
            /(?:beacon|pixel|track|analytics|collect|telemetry|open\.gif)/i.test(src)));
      if (isTinyPixel || isAdOrTrackerUrl(src, { aggressiveTrackerBlocking, adsFiltering, enabledLists })) {
        blockedCount += 1;
        return '';
      }
      return match;
    }
  );

  // Strip hidden AI prompt-injection HTML comments
  if (sanitizePromptsAndPixels) {
    cleaned = cleaned.replace(
      /<!--[\s\S]*?(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s+prompt|you\s+are\s+now|jailbreak|disregard\s+earlier)[\s\S]*?-->/gi,
      () => {
        blockedCount += 1;
        return '';
      }
    );
  }

  // Clean inline utm_*/fbclid/gclid from anchor hrefs when Aggressive Tracker Blocking + Privacy Badger enabled
  if (aggressiveTrackerBlocking && enabledLists.privacyBadger !== false) {
    cleaned = cleaned.replace(
      /\bhref=(["'])(https?:\/\/[^"']+)\1/gi,
      (_m, q, href) => `href=${q}${cleanTrackingParameters(href)}${q}`
    );
  }

  return { html: cleaned, blockedCount };
};

// Cosmetic CSS for Ads Core (EasyList / Peter Lowe)
export const AD_SUPPRESSION_CORE_CSS = `
  .ytp-ad-module,
  .ytp-ad-player-overlay,
  .ytp-ad-text,
  .video-ads,
  .ad-container,
  .ad-interrupting,
  div[id*="google_ads"],
  div[id*="taboola"],
  div[id*="outbrain"],
  div.ad-box,
  div[class^="ad-box"],
  div[class*=" ad-box"],
  div.ad-slot,
  div[class^="ad-slot"],
  div[class*=" ad-slot"],
  div.ad-wrapper,
  div[class^="ad-wrapper"],
  div[class*=" ad-wrapper"],
  ins.adsbygoogle,
  iframe[src*="doubleclick"],
  iframe[src*="googlesyndication"],
  iframe[src*="adservice"],
  iframe[src*="taboola"],
  iframe[src*="outbrain"],
  .fb-ad,
  .sponsored_ad,
  .ad-banner,
  .interstitial-ad,
  .overlay-ad {
    display: none !important;
    visibility: hidden !important;
    height: 0 !important;
    width: 0 !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
`;

// Cosmetic CSS for Cookie Banners & Annoyances List
export const ANNOYANCES_SUPPRESSION_CSS = `
  div[class*="popup-banner"],
  div[id*="cookie-banner"],
  div[class*="cookie-consent"],
  div[id*="onetrust-consent-sdk"] {
    display: none !important;
    visibility: hidden !important;
    height: 0 !important;
    width: 0 !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
`;

// Combined default cosmetic suppression CSS
export const AD_SUPPRESSION_CSS = `${AD_SUPPRESSION_CORE_CSS}\n${ANNOYANCES_SUPPRESSION_CSS}`;

export const getCosmeticCssForSettings = (options?: {
  adsFiltering?: boolean;
  enabledLists?: Partial<Record<AdblockListId, boolean>>;
}): string => {
  const adsFiltering = options?.adsFiltering ?? true;
  const easylistOn = options?.enabledLists?.easylist ?? true;
  const annoyancesOn = options?.enabledLists?.annoyances ?? true;
  let css = '';
  if (adsFiltering && easylistOn) {
    css += AD_SUPPRESSION_CORE_CSS;
  }
  if (annoyancesOn) {
    css += ANNOYANCES_SUPPRESSION_CSS;
  }
  return css;
};

// Script injected to neutralize aggressive popups, auto-redirect traps and frame-busting
export const AGGRESSIVE_SHIELD_INJECTION_SCRIPT = `
  (function() {
    try {
      window.open = function(url) {
        if (!url || url === 'about:blank' || url.includes('javascript:')) return null;
        try {
          window.parent.postMessage({ type: 'OMARVIO_NAVIGATE', url: url }, '*');
        } catch(e) {}
        return null;
      };
    } catch(e) {}

    try {
      window.alert = function() {};
      window.confirm = function() { return true; };
    } catch(e) {}

    try {
      Object.defineProperty(window, 'top', { get: function() { return window.self; } });
    } catch(e) {}
  })();
`;

// Script injected to click visible video skip buttons safely (never mutates currentTime/playbackRate, avoiding SSAP stalls)
export const AD_FAST_SKIP_SCRIPT = `
  (function() {
    var timer = null;
    function checkAndSkip() {
      if (document.hidden) return;
      try {
        var player = document.querySelector('.html5-video-player');
        if (!player || !(player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) return;
        var skipBtn = player.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
        if (skipBtn && skipBtn.offsetParent !== null && typeof skipBtn.click === 'function') {
          skipBtn.click();
        }
      } catch(e) {}
    }

    function startTimer() {
      if (!timer) {
        timer = setInterval(checkAndSkip, 2500);
      }
    }

    function stopTimer() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    document.addEventListener('visibilitychange', function() {
      if (document.hidden) {
        stopTimer();
      } else {
        checkAndSkip();
        startTimer();
      }
    });

    startTimer();
  })();
`;

// Global reactive stats store (Zero-Mock Policy: starts at 0 and records real intercepted requests)
const REAL_STATS_STORAGE_KEY = 'omarvio_real_adblock_stats_v1';

interface AdblockRuntimeStats {
  trackersBlocked: number;
  adsDestroyed: number;
  dataSavedBytes: number;
  dataSavedMB: number;
}

const loadPersistedAdblockStats = (): AdblockRuntimeStats => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { trackersBlocked: 0, adsDestroyed: 0, dataSavedBytes: 0, dataSavedMB: 0 };
  }
  try {
    const raw = localStorage.getItem(REAL_STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const trackersBlocked = Math.max(0, Number(parsed?.trackersBlocked) || 0);
      const adsDestroyed = Math.max(0, Number(parsed?.adsDestroyed) || 0);
      const dataSavedBytes = Math.max(0, Number(parsed?.dataSavedBytes) || 0);
      return {
        trackersBlocked,
        adsDestroyed,
        dataSavedBytes,
        dataSavedMB: Number((dataSavedBytes / (1024 * 1024)).toFixed(2)),
      };
    }
  } catch {}
  return { trackersBlocked: 0, adsDestroyed: 0, dataSavedBytes: 0, dataSavedMB: 0 };
};

let stats: AdblockRuntimeStats = loadPersistedAdblockStats();

let listeners: ((s: AdblockRuntimeStats) => void)[] = [];

const persistAndEmitStats = () => {
  stats.dataSavedMB = Number((stats.dataSavedBytes / (1024 * 1024)).toFixed(2));
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(REAL_STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch {}
  }
  const snapshot = { ...stats };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {}
  });
  emitBrowserEvent('BLOCKED_STAT_UPDATED', snapshot);
};

export const getAdblockStats = () => ({ ...stats });

export const incrementTrackerStat = (
  bytes: number = 18000,
  kind: 'tracker' | 'ad' | 'both' = 'both'
) => {
  const safeBytes = Math.max(0, Number(bytes) || 0);
  if (kind === 'tracker' || kind === 'both') {
    stats.trackersBlocked += 1;
  }
  if (kind === 'ad' || kind === 'both') {
    stats.adsDestroyed += 1;
  }
  stats.dataSavedBytes += safeBytes;
  persistAndEmitStats();
};

export const syncNativeAdblockDelta = (nativeTotalBlocked: number, avgBytesPerReq = 16500) => {
  const safeTotal = Math.max(0, Math.floor(nativeTotalBlocked || 0));
  const currentTotal = stats.trackersBlocked + stats.adsDestroyed;
  if (safeTotal > currentTotal) {
    const delta = safeTotal - currentTotal;
    stats.trackersBlocked += delta;
    stats.dataSavedBytes += delta * avgBytesPerReq;
    persistAndEmitStats();
  }
};

export const resetAdblockStats = () => {
  stats = { trackersBlocked: 0, adsDestroyed: 0, dataSavedBytes: 0, dataSavedMB: 0 };
  persistAndEmitStats();
};

export const subscribeAdblockStats = (fn: (s: AdblockRuntimeStats) => void) => {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
};
