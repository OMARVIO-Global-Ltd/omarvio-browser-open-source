/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — On-Device Company-Level Tracker Radar & Privacy Score Engine
 * Maps intercepted tracker/ad hosts to corporate owners, tracks real per-tab
 * blocked requests & bytes saved, and computes deterministic A+..F privacy grades.
 */

import { emitBrowserEvent } from './eventBus';
import { incrementTrackerStat, getAdblockStats } from './adblocker';

export type TrackerCategory = 'Ads' | 'Analytics' | 'Social' | 'Fingerprinting' | 'Malware' | 'SessionReplay';

export interface BlockedTrackerRecord {
  id: string;
  host: string;
  company: string;
  category: TrackerCategory;
  bytesSaved: number;
  timestamp: number;
  blocked: boolean;
}

export interface TabTrackerReport {
  tabId: string;
  pageHost: string;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  score: number;
  blockedCount: number;
  totalBytesSaved: number;
  isHttps: boolean;
  thirdPartyCookieBlocked: boolean;
  records: BlockedTrackerRecord[];
  byCompany: Array<{ company: string; count: number; bytesSaved: number; category: TrackerCategory }>;
}

interface CompanyRule {
  suffix: string;
  company: string;
  category: TrackerCategory;
}

const COMPANY_ATTRIBUTION_RULES: CompanyRule[] = [
  { suffix: 'doubleclick.net', company: 'Google Ads', category: 'Ads' },
  { suffix: 'googlesyndication.com', company: 'Google Ads', category: 'Ads' },
  { suffix: 'googleadservices.com', company: 'Google Ads', category: 'Ads' },
  { suffix: 'googletagservices.com', company: 'Google Ads', category: 'Ads' },
  { suffix: 'adservice.google.com', company: 'Google Ads', category: 'Ads' },
  { suffix: '2mdn.net', company: 'Google Marketing', category: 'Ads' },
  { suffix: 'google-analytics.com', company: 'Google Analytics', category: 'Analytics' },
  { suffix: 'googletagmanager.com', company: 'Google Tag Manager', category: 'Analytics' },
  { suffix: 'admob.com', company: 'Google AdMob', category: 'Ads' },
  { suffix: 'connect.facebook.net', company: 'Meta / Facebook', category: 'Social' },
  { suffix: 'analytics.facebook.com', company: 'Meta / Facebook', category: 'Analytics' },
  { suffix: 'facebook.com', company: 'Meta Pixel', category: 'Social' },
  { suffix: 'clarity.ms', company: 'Microsoft Clarity', category: 'SessionReplay' },
  { suffix: 'msclkid', company: 'Microsoft Ads', category: 'Ads' },
  { suffix: 'bat.bing.com', company: 'Microsoft Ads', category: 'Ads' },
  { suffix: 'analytics.tiktok.com', company: 'ByteDance / TikTok', category: 'Analytics' },
  { suffix: 'bytedance.com', company: 'ByteDance / TikTok', category: 'Analytics' },
  { suffix: 'amazon-adsystem.com', company: 'Amazon Ads', category: 'Ads' },
  { suffix: 'criteo.com', company: 'Criteo', category: 'Ads' },
  { suffix: 'criteo.net', company: 'Criteo', category: 'Ads' },
  { suffix: 'taboola.com', company: 'Taboola', category: 'Ads' },
  { suffix: 'outbrain.com', company: 'Outbrain', category: 'Ads' },
  { suffix: 'hotjar.com', company: 'Hotjar', category: 'SessionReplay' },
  { suffix: 'fullstory.com', company: 'FullStory', category: 'SessionReplay' },
  { suffix: 'mouseflow.com', company: 'Mouseflow', category: 'SessionReplay' },
  { suffix: 'smartlook.com', company: 'Smartlook', category: 'SessionReplay' },
  { suffix: 'omtrdc.net', company: 'Adobe Experience', category: 'Analytics' },
  { suffix: 'demdex.net', company: 'Adobe Audience', category: 'Fingerprinting' },
  { suffix: 'mc.yandex.ru', company: 'Yandex Metrica', category: 'Analytics' },
  { suffix: 'an.yandex.ru', company: 'Yandex Ads', category: 'Ads' },
  { suffix: 'ads-twitter.com', company: 'X / Twitter Ads', category: 'Social' },
  { suffix: 'quantserve.com', company: 'Quantcast', category: 'Analytics' },
  { suffix: 'scorecardresearch.com', company: 'Comscore', category: 'Analytics' },
  { suffix: 'appsflyer.com', company: 'AppsFlyer', category: 'Analytics' },
  { suffix: 'adjust.com', company: 'Adjust', category: 'Analytics' },
  { suffix: 'branch.io', company: 'Branch Metrics', category: 'Analytics' },
  { suffix: 'fpjs.io', company: 'FingerprintJS', category: 'Fingerprinting' },
  { suffix: 'fingerprint.com', company: 'FingerprintJS', category: 'Fingerprinting' },
  { suffix: 'id5-sync.com', company: 'ID5 Identity', category: 'Fingerprinting' },
  { suffix: 'liveramp.com', company: 'LiveRamp', category: 'Fingerprinting' },
  { suffix: 'rlcdn.com', company: 'LiveRamp', category: 'Fingerprinting' },
  { suffix: 'bluekai.com', company: 'Oracle BlueKai', category: 'Fingerprinting' },
  { suffix: 'krxd.net', company: 'Salesforce DMP', category: 'Fingerprinting' },
  { suffix: 'mixpanel.com', company: 'Mixpanel', category: 'Analytics' },
  { suffix: 'segment.io', company: 'Twilio Segment', category: 'Analytics' },
  { suffix: 'segment.com', company: 'Twilio Segment', category: 'Analytics' },
  { suffix: 'amplitude.com', company: 'Amplitude', category: 'Analytics' },
  { suffix: 'adnxs.com', company: 'Xandr / AppNexus', category: 'Ads' },
  { suffix: 'pubmatic.com', company: 'PubMatic', category: 'Ads' },
  { suffix: 'openx.net', company: 'OpenX', category: 'Ads' },
  { suffix: 'rubiconproject.com', company: 'Magnite / Rubicon', category: 'Ads' },
  { suffix: 'popads.net', company: 'PopAds', category: 'Ads' },
  { suffix: 'propellerads.com', company: 'PropellerAds', category: 'Ads' },
  { suffix: 'adsterra.com', company: 'Adsterra', category: 'Ads' },
  { suffix: 'coinhive.com', company: 'Crypto Miner', category: 'Malware' },
  { suffix: 'coin-hive.com', company: 'Crypto Miner', category: 'Malware' },
  { suffix: 'cryptoloot.pro', company: 'Crypto Miner', category: 'Malware' },
];

const OVERRIDE_KEY = 'omarvio_tracker_overrides_v1';

interface TrackerHostOverrideMap {
  // host -> 'strict' | 'allow'
  [host: string]: 'strict' | 'allow';
}

const loadOverrides = (): TrackerHostOverrideMap => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    return raw ? (JSON.parse(raw) as TrackerHostOverrideMap) : {};
  } catch {
    return {};
  }
};

let hostOverrides: TrackerHostOverrideMap = loadOverrides();
const tabRecordsMap = new Map<string, BlockedTrackerRecord[]>();
const tabMetaMap = new Map<string, { pageHost: string; isHttps: boolean }>();

export function attributeTrackerHost(rawHostOrUrl: string): {
  host: string;
  company: string;
  category: TrackerCategory;
} {
  let host = rawHostOrUrl.trim().toLowerCase();
  try {
    if (host.includes('://')) {
      host = new URL(host).hostname.toLowerCase();
    } else if (host.includes('/')) {
      host = host.split('/')[0];
    }
  } catch {}

  for (const rule of COMPANY_ATTRIBUTION_RULES) {
    if (host === rule.suffix || host.endsWith(`.${rule.suffix}`)) {
      return { host, company: rule.company, category: rule.category };
    }
  }

  if (host.includes('ad') || host.includes('sponsor')) {
    return { host, company: host, category: 'Ads' };
  }
  if (host.includes('pixel') || host.includes('metric') || host.includes('telemetry') || host.includes('analytics')) {
    return { host, company: host, category: 'Analytics' };
  }
  if (host.includes('fingerprint')) {
    return { host, company: host, category: 'Fingerprinting' };
  }
  return { host: host || 'unknown-tracker', company: host || 'Third-Party Tracker', category: 'Analytics' };
}

export function setTabTrackerContext(tabId: string, pageUrl: string): void {
  if (!tabId) return;
  const trimmed = (pageUrl || '').trim();
  if (
    !trimmed ||
    trimmed === 'about:blank' ||
    trimmed.startsWith('search:') ||
    trimmed.startsWith('doc:')
  ) {
    tabMetaMap.delete(tabId);
    tabRecordsMap.delete(tabId);
    return;
  }

  let pageHost = 'local';
  let isHttps = true;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    pageHost = parsed.hostname.toLowerCase();
    isHttps = parsed.protocol === 'https:';
  } catch {}

  const prev = tabMetaMap.get(tabId);
  if (!prev || prev.pageHost !== pageHost) {
    tabMetaMap.set(tabId, { pageHost, isHttps });
    tabRecordsMap.set(tabId, []);
  } else {
    tabMetaMap.set(tabId, { pageHost, isHttps });
  }
}

export function clearTabTrackerRecords(tabId: string): void {
  if (!tabId) return;
  tabRecordsMap.delete(tabId);
  tabMetaMap.delete(tabId);
}

export function clearAllTabTrackerRecords(): void {
  tabRecordsMap.clear();
  tabMetaMap.clear();
}

export function recordTabTrackerBlocked(
  tabId: string,
  trackerHostOrUrl: string,
  bytesSaved = 16500,
  syncGlobalStats = false
): BlockedTrackerRecord | null {
  if (!tabId || !trackerHostOrUrl) return null;
  const info = attributeTrackerHost(trackerHostOrUrl);
  const override = hostOverrides[info.host];
  const blocked = override !== 'allow';

  const record: BlockedTrackerRecord = {
    id: `trk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    host: info.host,
    company: info.company,
    category: info.category,
    bytesSaved: blocked ? Math.max(0, bytesSaved) : 0,
    timestamp: Date.now(),
    blocked,
  };

  const list = tabRecordsMap.get(tabId) || [];
  list.unshift(record);
  if (list.length > 250) list.length = 250;
  tabRecordsMap.set(tabId, list);

  if (syncGlobalStats && blocked) {
    incrementTrackerStat(bytesSaved, info.category === 'Ads' ? 'ad' : 'tracker');
  }

  emitBrowserEvent('BLOCKED_STAT_UPDATED', getAdblockStats());
  return record;
}

export function mergeNativeTabTrackerReport(tabId: string, nativeJson: unknown): void {
  if (!tabId || !nativeJson) return;
  try {
    const parsed = typeof nativeJson === 'string' ? JSON.parse(nativeJson) : nativeJson;
    if (!parsed || typeof parsed !== 'object') return;
    const rawRecords = Array.isArray((parsed as any).records) ? (parsed as any).records : [];
    const existing = tabRecordsMap.get(tabId) || [];
    const seenIds = new Set(existing.map((r) => `${r.host}:${r.timestamp}`));
    let changed = false;

    for (const item of rawRecords) {
      const host = String(item?.host || '').toLowerCase().trim();
      const ts = Number(item?.timestamp || Date.now());
      if (!host) continue;
      const key = `${host}:${ts}`;
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      const attr = attributeTrackerHost(host);
      existing.push({
        id: `nat-${ts}-${Math.random().toString(36).slice(2, 5)}`,
        host,
        company: String(item?.company || attr.company),
        category: (item?.category as TrackerCategory) || attr.category,
        bytesSaved: Math.max(0, Number(item?.bytesSaved) || 14000),
        timestamp: ts,
        blocked: item?.blocked !== false,
      });
      changed = true;
    }

    if (changed) {
      existing.sort((a, b) => b.timestamp - a.timestamp);
      if (existing.length > 250) existing.length = 250;
      tabRecordsMap.set(tabId, existing);
    }
  } catch {}
}

export function getHostTrackerOverride(host: string): 'strict' | 'allow' | 'default' {
  const clean = host.toLowerCase().trim();
  return hostOverrides[clean] || 'default';
}

export function setHostTrackerOverride(host: string, mode: 'strict' | 'allow' | 'default'): void {
  const clean = host.toLowerCase().trim();
  if (!clean) return;
  if (mode === 'default') {
    delete hostOverrides[clean];
  } else {
    hostOverrides[clean] = mode;
  }
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(OVERRIDE_KEY, JSON.stringify(hostOverrides));
    } catch {}
  }
}

export function computePrivacyGrade(params: {
  isHttps: boolean;
  blockedCount: number;
  fingerprintingAttempted: boolean;
  malwareAttempted: boolean;
  thirdPartyCookiesBlocked: boolean;
}): { grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F'; score: number } {
  let score = 100;
  if (!params.isHttps) score -= 35;
  if (!params.thirdPartyCookiesBlocked) score -= 18;
  if (params.malwareAttempted) score -= 30;
  if (params.fingerprintingAttempted) score -= 8;
  if (params.blockedCount > 15) score -= 10;
  else if (params.blockedCount > 5) score -= 4;

  score = Math.max(0, Math.min(100, score));
  let grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F' = 'A+';
  if (score >= 95 && params.isHttps && params.thirdPartyCookiesBlocked) grade = 'A+';
  else if (score >= 85) grade = 'A';
  else if (score >= 72) grade = 'B';
  else if (score >= 55) grade = 'C';
  else if (score >= 38) grade = 'D';
  else grade = 'F';

  return { grade, score };
}

export function getTabTrackerReport(tabId: string, pageUrl = '', thirdPartyCookieBlocked = true): TabTrackerReport {
  if (pageUrl) {
    setTabTrackerContext(tabId, pageUrl);
  }
  const meta = tabMetaMap.get(tabId) || { pageHost: 'home', isHttps: true };
  const records = [...(tabRecordsMap.get(tabId) || [])];
  const blockedRecords = records.filter((r) => r.blocked);
  const totalBytesSaved = blockedRecords.reduce((acc, r) => acc + r.bytesSaved, 0);

  const companyAgg = new Map<string, { company: string; count: number; bytesSaved: number; category: TrackerCategory }>();
  let fingerprintingAttempted = false;
  let malwareAttempted = false;

  for (const r of blockedRecords) {
    if (r.category === 'Fingerprinting') fingerprintingAttempted = true;
    if (r.category === 'Malware') malwareAttempted = true;
    const prev = companyAgg.get(r.company);
    if (prev) {
      prev.count += 1;
      prev.bytesSaved += r.bytesSaved;
    } else {
      companyAgg.set(r.company, {
        company: r.company,
        count: 1,
        bytesSaved: r.bytesSaved,
        category: r.category,
      });
    }
  }

  const { grade, score } = computePrivacyGrade({
    isHttps: meta.isHttps,
    blockedCount: blockedRecords.length,
    fingerprintingAttempted,
    malwareAttempted,
    thirdPartyCookiesBlocked: thirdPartyCookieBlocked,
  });

  return {
    tabId,
    pageHost: meta.pageHost,
    grade,
    score,
    blockedCount: blockedRecords.length,
    totalBytesSaved,
    isHttps: meta.isHttps,
    thirdPartyCookieBlocked,
    records,
    byCompany: Array.from(companyAgg.values()).sort((a, b) => b.count - a.count),
  };
}
