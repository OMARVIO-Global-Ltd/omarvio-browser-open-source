/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Zero-Cost Power Micro-Tools, Privacy Preferences & Ecosystem Hub
 * - Page-Diff Watcher (Real line-level diff)
 * - Listen-Later Audio Queue (Web Speech TTS)
 * - Smart Form Image Compressor (< 100 KB / 300x300) & Multi-Image PDF Converter
 * - Ghost Form-Fill (Temp disposable profile generator)
 * - Outgoing Clipboard Sanitizer + 45s Auto-Wipe
 * - DNS-over-HTTPS (DoH) & Slow-Net Image-Light Preferences
 * - OMARVIO Official Store & Update Policy (OMARVIO App Store only)
 */

import { OMARVIO_PUBLIC_APK_REPO, OMARVIO_PUBLIC_DESKTOP_REPO } from './version.ts';

export interface EcosystemAppEntry {
  id: string;
  name: string;
  nameBn: string;
  tagline: string;
  taglineBn: string;
  deepLink: string;
  webUrl: string;
  accent: 'blue' | 'emerald' | 'amber' | 'violet';
  badge: string;
}

export const OMARVIO_ECOSYSTEM_APPS: EcosystemAppEntry[] = [
  {
    id: 'omarvio-app-store',
    name: 'OMARVIO App Store',
    nameBn: 'ওমারভিও অ্যাপ স্টোর',
    tagline: '100,000+ Direct APK, Windows & Linux Verified Apps',
    taglineBn: '১,০০,০০০+ যাচাইকৃত APK, Windows ও Linux অ্যাপ স্টোর',
    deepLink: 'omarvio://appstore',
    webUrl: 'https://omarvio-app.pages.dev',
    accent: 'blue',
    badge: 'Official Store',
  },
];

export interface UpdatePolicyRule {
  id: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
}

export const OMARVIO_UPDATE_POLICY: {
  officialStoreUrl: string;
  androidRepoUrl: string;
  desktopRepoUrl: string;
  rules: UpdatePolicyRule[];
} = {
  officialStoreUrl: 'https://omarvio-app.pages.dev',
  androidRepoUrl: `https://github.com/${OMARVIO_PUBLIC_APK_REPO}/releases/latest`,
  desktopRepoUrl: `https://github.com/${OMARVIO_PUBLIC_DESKTOP_REPO}/releases/latest`,
  rules: [
    {
      id: 'verified-channels',
      titleEn: 'Verified Official Channels Only',
      titleBn: 'শুধুমাত্র অফিসিয়াল ভেরিফায়েড চ্যানেল',
      descEn: 'Updates ship exclusively via OMARVIO App Store (omarvio-app.pages.dev) and official GitHub releases.',
      descBn: 'সকল আপডেট শুধুমাত্র OMARVIO App Store (omarvio-app.pages.dev) ও অফিসিয়াল GitHub রিলিজ থেকেই প্রকাশিত হয়।',
    },
    {
      id: 'signature-sha256',
      titleEn: 'SHA-256 & Release Signing Lock',
      titleBn: 'SHA-256 ও রিলিজ সাইনিং লক',
      descEn: 'Every APK, EXE, and AppImage package is locked to our official release certificate and SHA-256 digest.',
      descBn: 'প্রতিটি APK, EXE ও AppImage প্যাকেজ আমাদের অফিসিয়াল সাইনিং সার্টিফিকেট ও SHA-256 দিয়ে যাচাইকৃত।',
    },
    {
      id: 'no-silent-install',
      titleEn: 'Zero Silent Background Sideloads',
      titleBn: 'গোপনে কোনো ব্যাকগ্রাউন্ড ইনস্টল নয়',
      descEn: 'Updates never install silently behind your back. You always inspect the version and tap Confirm.',
      descBn: 'আপনার অনুমতি ছাড়া ব্যাকগ্রাউন্ডে কোনো ফাইল বা আপডেট ইনস্টল হয় না।',
    },
    {
      id: 'rollback-safe',
      titleEn: 'User Data Preserved Across Updates',
      titleBn: 'আপডেটে আপনার সব ডেটা নিরাপদ থাকে',
      descEn: 'Bookmarks Vault, search preferences, and shields stay intact across every Android, Windows, and Linux upgrade.',
      descBn: 'Android, Windows ও Linux আপডেটের সময় বুকমার্ক ভল্ট, সেটিংস ও প্রাইভেসি শিল্ড অক্ষুণ্ণ থাকে।',
    },
  ],
};

// ================= 1. Page-Diff Watcher =================
const DIFF_WATCHER_KEY = 'omarvio_page_diff_baselines_v1';

export interface DiffBaseline {
  url: string;
  title: string;
  lines: string[];
  savedAt: number;
}

export interface DiffLineResult {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export function getSavedDiffBaselines(): Record<string, DiffBaseline> {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DIFF_WATCHER_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DiffBaseline>) : {};
  } catch {
    return {};
  }
}

export function saveDiffBaseline(url: string, title: string, rawText: string): DiffBaseline {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 400);
  const entry: DiffBaseline = { url, title, lines, savedAt: Date.now() };
  const all = getSavedDiffBaselines();
  all[url] = entry;
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(DIFF_WATCHER_KEY, JSON.stringify(all));
    } catch {}
  }
  return entry;
}

export function computeLineDiff(oldLines: string[], newText: string): DiffLineResult[] {
  const newLines = newText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 400);

  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  const diff: DiffLineResult[] = [];

  for (const line of oldLines) {
    if (!newSet.has(line)) {
      diff.push({ type: 'removed', text: line });
    }
  }
  for (const line of newLines) {
    if (!oldSet.has(line)) {
      diff.push({ type: 'added', text: line });
    } else {
      diff.push({ type: 'same', text: line });
    }
  }
  return diff;
}

// ================= 2. Listen-Later Audio Queue =================
const AUDIO_QUEUE_KEY = 'omarvio_audio_queue_v1';

export interface ListenQueueItem {
  id: string;
  title: string;
  url: string;
  text: string;
  addedAt: number;
}

export function getListenQueue(): ListenQueueItem[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AUDIO_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addToListenQueue(item: Omit<ListenQueueItem, 'id' | 'addedAt'>): ListenQueueItem[] {
  const current = getListenQueue().filter((x) => x.url !== item.url);
  const next: ListenQueueItem[] = [
    { ...item, id: `lq-${Date.now()}`, addedAt: Date.now() },
    ...current,
  ].slice(0, 40);
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(AUDIO_QUEUE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function removeFromListenQueue(id: string): ListenQueueItem[] {
  const next = getListenQueue().filter((x) => x.id !== id);
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(AUDIO_QUEUE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

// ================= 3. Form Image Compressor (300x300 / <100KB) =================
export async function compressImageOnDevice(
  file: File,
  options: { targetWidth?: number; targetHeight?: number; maxSizeKb?: number } = {}
): Promise<{ dataUrl: string; sizeKb: number; width: number; height: number }> {
  const targetWidth = options.targetWidth || 300;
  const targetHeight = options.targetHeight || 300;
  const maxBytes = (options.maxSizeKb || 100) * 1024;

  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    const scale = Math.min(targetWidth / img.width, targetHeight / img.height);
    const drawW = Math.round(img.width * scale);
    const drawH = Math.round(img.height * scale);
    const offsetX = Math.round((targetWidth - drawW) / 2);
    const offsetY = Math.round((targetHeight - drawH) / 2);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    let quality = 0.88;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length * 0.75 > maxBytes && quality > 0.25) {
      quality -= 0.08;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    return {
      dataUrl,
      sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

// ================= 4. Ghost Form-Fill Disposable Profile =================
export interface GhostProfile {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  city: string;
}

export type GhostRelayPresetId = 'duck.com' | 'addy.io' | 'simplelogin.com' | 'custom';

const GHOST_RELAY_PRESET_KEY = 'omarvio_ghost_relay_preset_v1';
const GHOST_RELAY_CUSTOM_KEY = 'omarvio_ghost_relay_custom_v1';

export function getGhostRelayPreset(): GhostRelayPresetId {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'duck.com';
  const v = localStorage.getItem(GHOST_RELAY_PRESET_KEY) as GhostRelayPresetId | null;
  return v && ['duck.com', 'addy.io', 'simplelogin.com', 'custom'].includes(v) ? v : 'duck.com';
}

export function setGhostRelayPreset(preset: GhostRelayPresetId): GhostRelayPresetId {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(GHOST_RELAY_PRESET_KEY, preset);
    } catch {}
  }
  return preset;
}

export function getCustomGhostRelayDomain(): string {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return '';
  return localStorage.getItem(GHOST_RELAY_CUSTOM_KEY) || '';
}

export function setCustomGhostRelayDomain(domain: string): string {
  const clean = (domain || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/^https?:\/\//, '')
    .split('/')[0];
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(GHOST_RELAY_CUSTOM_KEY, clean);
    } catch {}
  }
  return clean;
}

export function resolveGhostRelayDomain(
  preset?: GhostRelayPresetId,
  customDomain?: string
): string {
  const activePreset = preset || getGhostRelayPreset();
  if (activePreset === 'custom') {
    const cleanCustom = (customDomain ?? getCustomGhostRelayDomain())
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/^https?:\/\//, '')
      .split('/')[0];
    if (cleanCustom && cleanCustom.includes('.') && !cleanCustom.endsWith('.invalid')) {
      return cleanCustom;
    }
    return 'duck.com';
  }
  return activePreset;
}

const FIRST_NAMES = ['Arafat', 'Nadia', 'Tariq', 'Samira', 'Rafi', 'Farhana', 'Zayd', 'Meher'];
const LAST_NAMES = ['Rahman', 'Hasan', 'Karim', 'Chowdhury', 'Ahmed', 'Islam', 'Khan', 'Hossain'];

export function generateGhostFormProfile(
  locale: 'bn' | 'en' = 'en',
  relayPreset?: GhostRelayPresetId,
  customDomain?: string
): GhostProfile {
  const f = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const l = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  const tag = Math.floor(1000 + Math.random() * 8999);
  const username = `${f.toLowerCase()}.${l.toLowerCase()}${tag}`;
  const relayDomain = resolveGhostRelayDomain(relayPreset, customDomain);
  return {
    fullName: `${f} ${l}`,
    username,
    email: `${username}@${relayDomain}`,
    phone: locale === 'bn' ? `+880 1700-${tag}12` : `+1 (555) 019-${tag}`,
    city: locale === 'bn' ? 'Dhaka' : 'Zurich',
  };
}

export function buildGhostAutofillScript(profile: GhostProfile): string {
  const safeProfile = JSON.stringify({
    fullName: String(profile.fullName || ''),
    firstName: String((profile.fullName || '').split(/\s+/)[0] || ''),
    lastName: String((profile.fullName || '').split(/\s+/).slice(1).join(' ') || ''),
    username: String(profile.username || ''),
    email: String(profile.email || ''),
    phone: String(profile.phone || ''),
    city: String(profile.city || ''),
  });
  return `
  (function(){
    var p = ${safeProfile};
    var setter = null;
    try {
      var desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      setter = desc && desc.set ? desc.set : null;
    } catch(e) {}
    function setVal(el, val) {
      if (!el || !val || el.disabled || el.readOnly) return false;
      try {
        el.focus();
        if (setter) setter.call(el, val);
        else el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('blur', { bubbles: true }));
        return true;
      } catch(e) { return false; }
    }
    var inputs = document.querySelectorAll('input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="file"])');
    var filled = 0;
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i];
      var type = String(el.type || 'text').toLowerCase();
      var hint = (
        String(el.getAttribute('autocomplete') || '') + ' ' +
        String(el.name || '') + ' ' +
        String(el.id || '') + ' ' +
        String(el.placeholder || '') + ' ' +
        String(el.getAttribute('aria-label') || '')
      ).toLowerCase();
      var targetVal = '';
      if (type === 'email' || /e-?mail/.test(hint)) targetVal = p.email;
      else if (type === 'tel' || /(phone|mobile|tel|whatsapp|contact)/.test(hint)) targetVal = p.phone;
      else if (/(first.?name|given.?name|fname)/.test(hint)) targetVal = p.firstName;
      else if (/(last.?name|family.?name|surname|lname)/.test(hint)) targetVal = p.lastName;
      else if (/(user.?name|handle|nick|login|alias)/.test(hint)) targetVal = p.username;
      else if (/(city|town|locality|address.?level2)/.test(hint)) targetVal = p.city;
      else if (/(full.?name|your.?name|\bname\b)/.test(hint)) targetVal = p.fullName;
      if (targetVal && setVal(el, targetVal)) filled++;
    }
    return filled;
  })();
  `;
}

// ================= 5. DoH, Clipboard Guard, UI Mode & Slow-Net Prefs =================
export type DoHProviderId = 'system' | 'cloudflare' | 'quad9' | 'adguard' | 'custom';
export type UiComplexityMode = 'simple' | 'pro';

const DOH_KEY = 'omarvio_doh_provider_v1';
const CUSTOM_DOH_KEY = 'omarvio_custom_doh_url_v1';
const CLIPBOARD_GUARD_KEY = 'omarvio_clipboard_guard_v1';
const UI_MODE_KEY = 'omarvio_ui_mode_v1';
const SLOW_NET_KEY = 'omarvio_slow_net_lite_v1';

export function getDoHProvider(): DoHProviderId {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'cloudflare';
  const v = localStorage.getItem(DOH_KEY) as DoHProviderId | null;
  return v && ['system', 'cloudflare', 'quad9', 'adguard', 'custom'].includes(v) ? v : 'cloudflare';
}

export function setDoHProvider(provider: DoHProviderId): DoHProviderId {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(DOH_KEY, provider);
    } catch {}
  }
  return provider;
}

export function getCustomDoHUrl(): string {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return '';
  return localStorage.getItem(CUSTOM_DOH_KEY) || '';
}

export function setCustomDoHUrl(rawUrl: string): string {
  const clean = (rawUrl || '').trim();
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CUSTOM_DOH_KEY, clean);
    } catch {}
  }
  return clean;
}

export function normalizeDoHEndpoint(provider: DoHProviderId, customInput = ''): string {
  if (provider === 'cloudflare') return 'https://cloudflare-dns.com/dns-query';
  if (provider === 'quad9') return 'https://dns.quad9.net/dns-query';
  if (provider === 'adguard') return 'https://dns.adguard-dns.com/dns-query';
  if (provider === 'custom') {
    const clean = customInput.trim().replace(/\/+$/, '');
    if (!clean) return '';
    const lower = clean.toLowerCase();
    if (lower === 'one.one.one.one' || lower === '1.1.1.1') return 'https://cloudflare-dns.com/dns-query';
    if (lower === 'security.cloudflare-dns.com') return 'https://security.cloudflare-dns.com/dns-query';
    if (lower === 'family.cloudflare-dns.com') return 'https://family.cloudflare-dns.com/dns-query';
    if (lower === 'dns.adguard-dns.com') return 'https://dns.adguard-dns.com/dns-query';
    if (lower === 'dns.quad9.net') return 'https://dns.quad9.net/dns-query';
    if (/^https:\/\//i.test(clean)) return clean.includes('/dns-query') ? clean : `${clean}/dns-query`;
    if (/^http:\/\//i.test(clean)) {
      const hostPart = clean.replace(/^http:\/\//i, '').replace(/\/+$/, '');
      return `https://${hostPart}/dns-query`;
    }
    return `https://${clean}/dns-query`;
  }
  return '';
}

export function getDoHQueryParams(): { doh: DoHProviderId; dohUrl: string } {
  const doh = getDoHProvider();
  const custom = doh === 'custom' ? normalizeDoHEndpoint('custom', getCustomDoHUrl()) : normalizeDoHEndpoint(doh);
  return { doh, dohUrl: custom };
}

export async function probeDoHEndpoint(
  provider: DoHProviderId,
  customInput = ''
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  if (provider === 'system') {
    return { ok: true, latencyMs: 0, message: 'Using device system DNS' };
  }
  const endpoint = normalizeDoHEndpoint(provider, customInput);
  if (!endpoint) {
    return { ok: false, latencyMs: 0, message: 'Enter a valid DNS hostname or https:// DoH URL' };
  }
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = ctrl ? window.setTimeout(() => ctrl.abort(), 5000) : null;
  try {
    const url = `${endpoint}${endpoint.includes('?') ? '&' : '?'}name=example.com&type=A`;
    const res = await fetch(url, {
      headers: { Accept: 'application/dns-json' },
      signal: ctrl?.signal,
    });
    const latencyMs = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started));
    if (!res.ok) {
      return { ok: false, latencyMs, message: `HTTP ${res.status}` };
    }
    const data = await res.json();
    const hostLabel = new URL(endpoint).hostname;
    if (data && (Array.isArray(data.Answer) || typeof data.Status === 'number')) {
      return { ok: true, latencyMs, message: `Verified · ${latencyMs}ms · ${hostLabel}` };
    }
    return { ok: false, latencyMs, message: `Invalid DNS JSON response` };
  } catch (err: any) {
    const latencyMs = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - started));
    return { ok: false, latencyMs, message: err?.name === 'AbortError' ? 'Timed out (5s)' : 'Connection failed' };
  } finally {
    if (timeout !== null) window.clearTimeout(timeout);
  }
}

export function getClipboardGuardEnabled(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  const v = localStorage.getItem(CLIPBOARD_GUARD_KEY);
  return v === null ? true : v === 'true';
}

export function setClipboardGuardEnabled(enabled: boolean): boolean {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CLIPBOARD_GUARD_KEY, String(enabled));
    } catch {}
  }
  return enabled;
}

export type UiPresetMode = UiComplexityMode;

export function getUiComplexityMode(): UiComplexityMode {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'simple';
  return localStorage.getItem(UI_MODE_KEY) === 'pro' ? 'pro' : 'simple';
}

export function setUiComplexityMode(mode: UiComplexityMode): UiComplexityMode {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(UI_MODE_KEY, mode);
    } catch {}
  }
  return mode;
}

export const getUiMode = getUiComplexityMode;
export const setUiMode = setUiComplexityMode;

export function getSlowNetLiteEnabled(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  return localStorage.getItem(SLOW_NET_KEY) === 'true';
}

export function setSlowNetLiteEnabled(enabled: boolean): boolean {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SLOW_NET_KEY, String(enabled));
    } catch {}
  }
  try {
    void (window as any).OmarvioDesktop?.setSlowNetLite?.(Boolean(enabled));
  } catch {}
  try {
    (window as any).OmarvioAndroid?.setSlowNetLite?.(Boolean(enabled));
  } catch {}
  return enabled;
}

let clipboardWipeTimer: number | null = null;

export function scheduleClipboardAutoWipe(delayMs = 45_000): void {
  if (typeof window === 'undefined' || !getClipboardGuardEnabled()) return;
  if (clipboardWipeTimer) {
    window.clearTimeout(clipboardWipeTimer);
  }
  clipboardWipeTimer = window.setTimeout(async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText('');
      }
    } catch {}
  }, delayMs);
}
