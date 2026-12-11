/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Tracking parameters to sanitize from URLs (Google, Meta, WhatsApp, Messenger, Big Tech surveillance)
import { emitBrowserEvent } from './eventBus.ts';
import { OMARVIO_FILTER_LISTS_JSON_URL } from './version.ts';
import { getThemeMode } from './darkMode.ts';

export const TRACKING_PARAMS = [
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'igshid',
  'yclid',
  'mc_eid',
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
];

export type AdblockListId =
  | 'easylist'
  | 'easyprivacy'
  | 'privacyBadger'
  | 'peterLowe'
  | 'malwarePhishing'
  | 'annoyances';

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
    name: 'EasyList Filter Engine',
    badge: 'Ads Core',
    category: 'ads',
    description: 'Blocks banner ads, pop-ups, pop-unders, and video ad networks.',
    descriptionBn: 'সকল ব্যানার বিজ্ঞাপন, পপ-আপ, পপ-আন্ডার ও ভিডিও অ্যাড নেটওয়ার্ক ব্লক করে।',
    ruleCountLabel: '65,000+ rules',
  },
  {
    id: 'easyprivacy',
    name: 'EasyPrivacy Tracker Shield',
    badge: 'No Telemetry',
    category: 'trackers',
    description: 'Stops analytics scripts, beacon pixels, heatmaps, and third-party user profiling.',
    descriptionBn: 'Analytics, বেকন পিক্সেল, হিটম্যাপ ও থার্ড-পার্টি ইউজার প্রোফাইলিং আটকে দেয়।',
    ruleCountLabel: '42,000+ rules',
  },
  {
    id: 'privacyBadger',
    name: 'Privacy Badger Heuristic Shield',
    badge: 'Behavioral',
    category: 'trackers',
    description: 'Strips cross-site fingerprinting, CNAME trackers, and fbclid/utm_* tracking tokens.',
    descriptionBn: 'ক্রস-সাইট ফিঙ্গারপ্রিন্টিং, CNAME ট্র্যাকার এবং fbclid/utm_* ট্র্যাকিং টোকেন মুছে ফেলে।',
    ruleCountLabel: 'Heuristic AI',
  },
  {
    id: 'peterLowe',
    name: "Peter Lowe's Ad & Tracking List",
    badge: 'Fast Hosts',
    category: 'ads',
    description: 'Ultra-fast 0ms domain filtering that speeds up browsing and saves mobile data.',
    descriptionBn: 'অতি দ্রুত ০-মিলিসেকেন্ড ডোমেইন ফিল্টারিং, যা ব্রাউজারের স্পিড বাড়ায় ও ডেটা বাঁচায়।',
    ruleCountLabel: '3,800+ hosts',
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
    name: 'Cookie Banners & Annoyances List',
    badge: 'Clean Web',
    category: 'annoyances',
    description: 'Hides intrusive cookie consent pop-ups, newsletter overlays, and auto-share bars.',
    descriptionBn: 'বিরক্তিকর কুকি কনসেন্ট পপ-আপ, নিউজলেটার ওভারলে ও অটো-শেয়ার বার লুকিয়ে রাখে।',
    ruleCountLabel: '18,000+ rules',
  },
];

export const DEFAULT_ENABLED_LISTS: Record<AdblockListId, boolean> = {
  easylist: true,
  easyprivacy: true,
  privacyBadger: true,
  peterLowe: true,
  malwarePhishing: true,
  annoyances: true,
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

// Persisted host allow-list for HTTPS-Only user overrides ("Continue to HTTP Anyway")
const HTTP_ALLOWED_STORAGE_KEY = 'omarvio_http_allowed_hosts';
const DYNAMIC_RULES_STORAGE_KEY = 'omarvio_dynamic_filter_rules';
const DYNAMIC_META_STORAGE_KEY = 'omarvio_dynamic_filter_meta';

const loadPersistedAllowedHosts = (): string[] => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HTTP_ALLOWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x).toLowerCase().trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
};

const sessionHttpAllowedHosts = new Set<string>(loadPersistedAllowedHosts());
let httpExceptionListeners: Array<(hosts: string[]) => void> = [];

const persistAllowedHttpHosts = () => {
  const list = Array.from(sessionHttpAllowedHosts);
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(HTTP_ALLOWED_STORAGE_KEY, JSON.stringify(list));
    } catch {}
  }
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

type DynamicFilterRuleMap = Partial<
  Record<'easylist' | 'easyprivacy' | 'privacyBadger' | 'peterLowe' | 'malwarePhishing', string[]>
>;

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

export const getFilterListSyncMeta = (): FilterListSyncMeta => {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(DYNAMIC_META_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as FilterListSyncMeta;
    } catch {}
  }
  return {
    version: 'Built-in 2026',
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

  const endpoints = [
    `./filter-lists.json?t=${Date.now()}`,
    `${GITHUB_RAW_FILTERS_URL}?t=${Date.now()}`,
    `/api/filter-lists?t=${Date.now()}`,
  ];

  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, { cache: 'no-store' });
      if (!resp.ok) continue;
      const data = (await resp.json()) as {
        version?: string;
        updatedAt?: string;
        lists?: DynamicFilterRuleMap;
      };
      const nextLists: DynamicFilterRuleMap = data.lists || {};
      const count =
        (nextLists.easylist?.length || 0) +
        (nextLists.easyprivacy?.length || 0) +
        (nextLists.privacyBadger?.length || 0) +
        (nextLists.peterLowe?.length || 0) +
        (nextLists.malwarePhishing?.length || 0);
      if (count === 0) continue;

      dynamicFilterRules = nextLists;
      const meta: FilterListSyncMeta = {
        version: data.version || '2026.11.25.1',
        syncedAt: new Date().toLocaleTimeString(),
        extraRuleCount: count,
      };

      if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(DYNAMIC_RULES_STORAGE_KEY, JSON.stringify(nextLists));
          localStorage.setItem(DYNAMIC_META_STORAGE_KEY, JSON.stringify(meta));
          localStorage.setItem('omarvio_dynamic_filter_ts', String(Date.now()));
        } catch {}
      }

      return { success: true, meta };
    } catch {}
  }

  return { success: false, meta: existingMeta };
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

  // Purge in-memory proxy & search gateway caches on Express server (and warm-clear edge)
  if (typeof window !== 'undefined') {
    try {
      await fetch(`/api/adblock/invalidate?_t=${Date.now()}`, {
        method: 'POST',
        cache: 'no-store',
      }).catch(() => null);
    } catch {}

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
  };

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(EXTENDED_SHIELD_KEYS.LINK_CLINIC, String(next.linkClinic));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.COOKIE_REJECTER, String(next.cookieRejecter));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.WEBRTC_SHIELD, String(next.webrtcShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.DNT_HEADER, String(next.dntHeader));
      localStorage.setItem(
        EXTENDED_SHIELD_KEYS.FINGERPRINT_SHIELD,
        String(next.fingerprintShield)
      );
      localStorage.setItem(EXTENDED_SHIELD_KEYS.CHAMELEON, String(next.fingerprintShield));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.STRIP_REFERRER, String(next.stripReferrer));
      localStorage.setItem(
        EXTENDED_SHIELD_KEYS.LOCAL_NETWORK_SHIELD,
        String(next.localNetworkShield)
      );
      localStorage.setItem(EXTENDED_SHIELD_KEYS.CNAME_SHIELD, String(next.cnameShield));
      localStorage.setItem(
        EXTENDED_SHIELD_KEYS.SENSOR_BATTERY_SPOOF,
        String(next.sensorBatterySpoof)
      );
      localStorage.setItem(EXTENDED_SHIELD_KEYS.ULTRASONIC_BLOCK, String(next.ultrasonicBlock));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.METADATA_STRIPPER, String(next.metadataStripper));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.PROMPT_SANITIZER, String(next.promptSanitizer));
      localStorage.setItem(
        EXTENDED_SHIELD_KEYS.BRAND_PHISHING_GUARD,
        String(next.brandPhishingGuard)
      );
      localStorage.setItem(EXTENDED_SHIELD_KEYS.ACTIVE_DECEPTION, String(next.activeDeception));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.BEHAVIORAL_JITTER, String(next.behavioralJitter));
      localStorage.setItem(EXTENDED_SHIELD_KEYS.DECOY_TRAFFIC, String(next.decoyTraffic));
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
  };
};

// Cleans URLs of secret tracking queries
export const cleanTrackingParameters = (rawUrl: string): string => {
  try {
    const urlObj = new URL(rawUrl);
    let changed = false;

    TRACKING_PARAMS.forEach((param) => {
      if (urlObj.searchParams.has(param)) {
        urlObj.searchParams.delete(param);
        changed = true;
      }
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
  new Set([...EASYPRIVACY_HOSTS, ...PRIVACY_BADGER_HEURISTIC_HOSTS])
);

// Dedicated Advertising, Popunder, Native-Ad & Ad-Exchange Hosts (Union)
export const AD_ONLY_HOSTS = Array.from(
  new Set([...EASYLIST_AD_HOSTS, ...PETER_LOWE_HOSTS])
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

const matchesHostList = (hostname: string, list: string[]): boolean => {
  const host = hostname.toLowerCase();
  for (const blocked of list) {
    if (host === blocked || host.endsWith(`.${blocked}`)) {
      return true;
    }
  }
  return false;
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
    const bypassRoots = [
      'youtube.com',
      'youtu.be',
      'googlevideo.com',
      'ytimg.com',
      'ggpht.com',
      'accounts.google.com',
      'facebook.com',
      'fb.com',
      'fbcdn.net',
      'fbsbx.com',
      'messenger.com',
      'instagram.com',
      'cdninstagram.com',
      'twitch.tv',
      'vimeo.com',
    ];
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

export const probeCnameCloaking = async (
  hostname: string,
  settings?: Partial<PrivacyFilterSettings>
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
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3200) : null;
    const resp = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(cleanHost)}&type=CNAME`,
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
  settings?: Partial<PrivacyFilterSettings>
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
    void probeCnameCloaking(host, settings);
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

export const isTrackerUrl = (
  rawUrl: string,
  lists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS
): boolean => {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;

    if (lists.easyprivacy !== false) {
      if (matchesHostList(host, EASYPRIVACY_HOSTS)) return true;
      if (dynamicFilterRules.easyprivacy && matchesHostList(host, dynamicFilterRules.easyprivacy)) {
        return true;
      }
      if (host.endsWith('facebook.com') && parsed.pathname.startsWith('/tr')) return true;
      if (TRACKER_PATH_REGEX.test(pathAndQuery)) return true;
    }
    if (lists.privacyBadger !== false) {
      if (matchesHostList(host, PRIVACY_BADGER_HEURISTIC_HOSTS)) return true;
      if (dynamicFilterRules.privacyBadger && matchesHostList(host, dynamicFilterRules.privacyBadger)) {
        return true;
      }
      if (PRIVACY_BADGER_PATH_REGEX.test(pathAndQuery)) return true;
    }
    if (lists.peterLowe !== false) {
      if (matchesHostList(host, PETER_LOWE_HOSTS)) return true;
      if (dynamicFilterRules.peterLowe && matchesHostList(host, dynamicFilterRules.peterLowe)) {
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
  lists: Record<AdblockListId, boolean> = DEFAULT_ENABLED_LISTS
): boolean => {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;

    if (lists.easylist !== false) {
      if (matchesHostList(host, EASYLIST_AD_HOSTS)) return true;
      if (dynamicFilterRules.easylist && matchesHostList(host, dynamicFilterRules.easylist)) {
        return true;
      }
      if (AD_PATH_REGEX.test(pathAndQuery)) return true;
    }
    if (lists.peterLowe !== false) {
      if (matchesHostList(host, PETER_LOWE_HOSTS)) return true;
      if (dynamicFilterRules.peterLowe && matchesHostList(host, dynamicFilterRules.peterLowe)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
};

export const isAdOrTrackerUrl = (
  rawUrl: string,
  options?: Partial<PrivacyFilterSettings>
): boolean => {
  const aggressiveTrackerBlocking = options?.aggressiveTrackerBlocking ?? true;
  const adsFiltering = options?.adsFiltering ?? true;
  const lists = options?.enabledLists ?? DEFAULT_ENABLED_LISTS;
  if (isMalwareOrPhishingUrl(rawUrl, lists)) return true;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const h = parsed.hostname.toLowerCase();
    const p = parsed.pathname.toLowerCase();
    if (
      h.endsWith('googlevideo.com') ||
      h.endsWith('ytimg.com') ||
      h.endsWith('jnn-pa.googleapis.com') ||
      h.endsWith('fbcdn.net') ||
      h.endsWith('fbsbx.com') ||
      ((h.endsWith('youtube.com') || h.endsWith('youtu.be')) &&
        (p.startsWith('/youtubei/') || p.startsWith('/s/player/') || p.startsWith('/api/stats/') || p.startsWith('/ptracking'))) ||
      ((h.endsWith('facebook.com') || h.endsWith('fb.com')) &&
        (p.startsWith('/ajax/') || p.startsWith('/api/graphql') || p.startsWith('/graphql') || p.startsWith('/rsrc.php')))
    ) {
      return false;
    }
  } catch {}
  if (aggressiveTrackerBlocking && isTrackerUrl(rawUrl, lists)) return true;
  if (adsFiltering && isAdUrl(rawUrl, lists)) return true;
  return false;
};

export interface NetworkRequestContext {
  url: string;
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
    if (host.includes('facebook.com') && (parsed.pathname.includes('/l.php') || parsed.pathname.includes('/flx/warn/'))) {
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
 * Custom Adblocker & HTTPS-Only Network Middleware:
 * Runs BEFORE requests hit BrowserFrame or network fetchers.
 * Enforces granular filter lists (EasyList, EasyPrivacy, Privacy Badger, Peter Lowe,
 * Malware/Phishing), strips tracking tokens, and upgrades HTTP -> HTTPS when HTTPS-Only is enabled.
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

  let isLocalProxyPath = false;
  let proxyExtraParams = new URLSearchParams();
  let workingUrl = rawUrl;

  if (workingUrl.startsWith('/api/proxy') || workingUrl.includes('/api/proxy?url=')) {
    try {
      const parsedProxy = new URL(workingUrl, 'http://localhost');
      const inner = parsedProxy.searchParams.get('url');
      if (inner) {
        isLocalProxyPath = parsedProxy.pathname === '/api/proxy' && !rawUrl.startsWith('http');
        proxyExtraParams = new URLSearchParams(parsedProxy.searchParams);
        proxyExtraParams.delete('url');
        workingUrl = inner;
      }
    } catch {}
  }

  const normalizedSchemeUrl =
    workingUrl.startsWith('http://') || workingUrl.startsWith('https://')
      ? workingUrl
      : `https://${workingUrl}`;

  let unwrappedRedirect = false;
  let cleanedUrl = normalizedSchemeUrl;
  let upgradedHttps = false;
  let originalHttpUrl: string | undefined;
  const strippedParams: string[] = [];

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
        TRACKING_PARAMS.forEach((param) => {
          if (parsed.searchParams.has(param)) {
            parsed.searchParams.delete(param);
            strippedParams.push(param);
            mutated = true;
          }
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

    if (isTrackerUrl(cleanedUrl, settings.enabledLists)) {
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
  } else if (settings.aggressiveTrackerBlocking && isTrackerUrl(cleanedUrl, settings.enabledLists)) {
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
  if (settings.adsFiltering && isAdUrl(cleanedUrl, settings.enabledLists)) {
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

  let finalOutputUrl = cleanedUrl;
  if (isLocalProxyPath) {
    proxyExtraParams.set('tb', settings.aggressiveTrackerBlocking ? '1' : '0');
    proxyExtraParams.set('af', settings.adsFiltering ? '1' : '0');
    proxyExtraParams.set('ho', settings.httpsOnlyMode ? '1' : '0');
    proxyExtraParams.set('lists', serializeEnabledListsParam(settings.enabledLists));
    proxyExtraParams.set('theme', getThemeMode());
    proxyExtraParams.set('dnt', ext.dntHeader ? '1' : '0');
    proxyExtraParams.set('sr', ext.stripReferrer ? '1' : '0');
    proxyExtraParams.set('wr', ext.webrtcShield ? '1' : '0');
    proxyExtraParams.set('cr', ext.cookieRejecter ? '1' : '0');
    proxyExtraParams.set('fp', ext.fingerprintShield ? '1' : '0');
    proxyExtraParams.set('lns', ext.localNetworkShield ? '1' : '0');
    proxyExtraParams.set('cns', ext.cnameShield ? '1' : '0');
    proxyExtraParams.set('sns', ext.sensorBatterySpoof ? '1' : '0');
    proxyExtraParams.set('usb', ext.ultrasonicBlock ? '1' : '0');
    proxyExtraParams.set('mxs', ext.metadataStripper ? '1' : '0');
    proxyExtraParams.set('psn', ext.promptSanitizer ? '1' : '0');
    proxyExtraParams.set('bpg', ext.brandPhishingGuard ? '1' : '0');
    proxyExtraParams.set('adp', ext.activeDeception ? '1' : '0');
    proxyExtraParams.set('bj', ext.behavioralJitter ? '1' : '0');
    const extraStr = proxyExtraParams.toString();
    finalOutputUrl = `/api/proxy?url=${encodeURIComponent(cleanedUrl)}${extraStr ? `&${extraStr}` : ''}`;
  }

  return {
    allowed: true,
    blockedBy: null,
    originalUrl: rawUrl,
    cleanedUrl: finalOutputUrl,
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
  div[class*="ad-box"],
  div[class*="ad-slot"],
  div[class*="ad-wrapper"],
  div[class*="sponsor"],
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
  div[class*="consent-modal"],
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
        var skipBtn = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
        if (skipBtn && skipBtn.offsetParent !== null && typeof skipBtn.click === 'function') {
          skipBtn.click();
        }
      } catch(e) {}
    }

    function startTimer() {
      if (!timer) {
        timer = setInterval(checkAndSkip, 1500);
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
