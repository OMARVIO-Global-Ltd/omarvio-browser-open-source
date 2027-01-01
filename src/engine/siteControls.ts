/**
 * OMARVIO Per-Site Controls Engine
 * Persists hostname-scoped privacy & runtime overrides cleanly without mutating global defaults.
 */

export interface SiteControlConfig {
  blockThirdPartyCookies: boolean;
  blockTrackers: boolean;
  allowJavaScript: boolean;
  blockPopups: boolean;
  fingerprintResist: boolean;
  updatedAt?: number;
}

export const SITE_CONTROLS_STORAGE_KEY = 'omarvio_site_controls_v1';
export const SITE_CONTROLS_EVENT = 'omarvio-site-controls-updated';

export const DEFAULT_SITE_CONTROL: SiteControlConfig = {
  blockThirdPartyCookies: true,
  blockTrackers: true,
  allowJavaScript: true,
  blockPopups: true,
  fingerprintResist: true,
};

export function normalizeSiteHost(rawUrlOrHost: string): string {
  if (!rawUrlOrHost) return '';
  const trimmed = rawUrlOrHost.trim();
  if (!trimmed || trimmed.startsWith('omarvio://') || trimmed.startsWith('about:') || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return '';
  }
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(withProto).hostname.toLowerCase().replace(/^www\./, '');
    return /^[a-z0-9.-]+$/.test(host) ? host : '';
  } catch {
    return '';
  }
}

export function getSiteControlsMap(): Record<string, SiteControlConfig> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SITE_CONTROLS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, SiteControlConfig> = {};
    for (const [key, val] of Object.entries(parsed)) {
      const host = normalizeSiteHost(key);
      if (!host || !val || typeof val !== 'object') continue;
      const v = val as Partial<SiteControlConfig>;
      out[host] = {
        blockThirdPartyCookies: typeof v.blockThirdPartyCookies === 'boolean' ? v.blockThirdPartyCookies : true,
        blockTrackers: typeof v.blockTrackers === 'boolean' ? v.blockTrackers : true,
        allowJavaScript: typeof v.allowJavaScript === 'boolean' ? v.allowJavaScript : true,
        blockPopups: typeof v.blockPopups === 'boolean' ? v.blockPopups : true,
        fingerprintResist: typeof v.fingerprintResist === 'boolean' ? v.fingerprintResist : true,
        updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : undefined,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function getSiteControlForHost(rawUrlOrHost: string, defaults?: Partial<SiteControlConfig>): SiteControlConfig {
  const base: SiteControlConfig = {
    ...DEFAULT_SITE_CONTROL,
    ...(defaults || {}),
  };
  const host = normalizeSiteHost(rawUrlOrHost);
  if (!host) return base;
  const map = getSiteControlsMap();
  if (map[host]) {
    return {
      ...base,
      ...map[host],
    };
  }
  return base;
}

export function hasCustomSiteControl(rawUrlOrHost: string): boolean {
  const host = normalizeSiteHost(rawUrlOrHost);
  if (!host) return false;
  const map = getSiteControlsMap();
  return Boolean(map[host]);
}

function saveSiteControlsMap(map: Record<string, SiteControlConfig>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_CONTROLS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(SITE_CONTROLS_EVENT, { detail: map }));
  } catch {
    // ignore storage quota errors
  }
}

export function setSiteControlForHost(rawUrlOrHost: string, next: Partial<SiteControlConfig>): Record<string, SiteControlConfig> {
  const host = normalizeSiteHost(rawUrlOrHost);
  const map = getSiteControlsMap();
  if (!host) return map;
  const prev = map[host] || { ...DEFAULT_SITE_CONTROL };
  map[host] = {
    blockThirdPartyCookies: typeof next.blockThirdPartyCookies === 'boolean' ? next.blockThirdPartyCookies : prev.blockThirdPartyCookies,
    blockTrackers: typeof next.blockTrackers === 'boolean' ? next.blockTrackers : prev.blockTrackers,
    allowJavaScript: typeof next.allowJavaScript === 'boolean' ? next.allowJavaScript : prev.allowJavaScript,
    blockPopups: typeof next.blockPopups === 'boolean' ? next.blockPopups : prev.blockPopups,
    fingerprintResist: typeof next.fingerprintResist === 'boolean' ? next.fingerprintResist : prev.fingerprintResist,
    updatedAt: Date.now(),
  };
  saveSiteControlsMap(map);
  return map;
}

export function resetSiteControlForHost(rawUrlOrHost: string): Record<string, SiteControlConfig> {
  const host = normalizeSiteHost(rawUrlOrHost);
  const map = getSiteControlsMap();
  if (!host) return map;
  delete map[host];
  saveSiteControlsMap(map);
  return map;
}

export function isCompatibilityModeEnabled(rawUrlOrHost: string): boolean {
  const host = normalizeSiteHost(rawUrlOrHost);
  if (!host) return false;
  const map = getSiteControlsMap();
  const cfg = map[host];
  if (!cfg) return false;
  return !cfg.blockTrackers && !cfg.blockThirdPartyCookies && !cfg.fingerprintResist;
}

export function setCompatibilityMode(rawUrlOrHost: string, enabled: boolean): Record<string, SiteControlConfig> {
  if (!enabled) {
    return resetSiteControlForHost(rawUrlOrHost);
  }
  return setSiteControlForHost(rawUrlOrHost, {
    blockThirdPartyCookies: false,
    blockTrackers: false,
    allowJavaScript: true,
    blockPopups: false,
    fingerprintResist: false,
  });
}

export function subscribeSiteControls(cb: (map: Record<string, SiteControlConfig>) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb(getSiteControlsMap());
  window.addEventListener(SITE_CONTROLS_EVENT, handler);
  return () => window.removeEventListener(SITE_CONTROLS_EVENT, handler);
}
