/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — v2.0.47 Advanced Privacy Shields (Layers 29–38)
 * Unified toggles, honest Protects + When-to-turn-OFF explanations,
 * AI/LLM/Emotion/Session-Replay host list, dangerous download checker,
 * and clipboard auto-clear helper.
 */

import { emitBrowserEvent } from './eventBus.ts';

export interface V247ShieldSettings {
  storagePartitioning: boolean;   // Layer 29: Ephemeral Container & First-Party Storage Partitioning
  supercookieGuard: boolean;      // Layer 30: Favicon & Cache-Timing Supercookie Guard
  etagEviction: boolean;          // Layer 31: ETag / If-None-Match Tracking Eviction
  downloadOriginGuard: boolean;   // Layer 32: Download Origin & Dangerous File Guard
  clipboardAutoClear: boolean;    // Layer 33: Clipboard Auto-Clear (30s) & Silent Paste-Leak Shield
  permissionFirewall: boolean;    // Layer 34: Per-Site Permission Firewall (default-deny)
  tlsChangeWarning: boolean;      // Layer 35: TLS / Certificate Change & Downgrade Warning
  antiLlmEmotionShield: boolean;  // Layer 36: Anti-LLM Scraper & Emotion/Session-Replay SDK Blocker
  strictBlindMode: boolean;       // Layer 37: Strict Blind Mode (OS/GPU/UTC/screen masking)
  pqcHybridVault: boolean;        // Layer 38: Quantum-Resistant ML-KEM-768 + AES-GCM-256 Hybrid Vault
}

export type V247ShieldId = keyof V247ShieldSettings;

export interface V247ShieldMeta {
  id: V247ShieldId;
  layer: string;
  titleEn: string;
  titleBn: string;
  whyOnEn: string;
  whyOnBn: string;
  whenOffEn: string;
  whenOffBn: string;
  defaultEnabled: boolean;
  scope: 'all' | 'native-primary';
}

export const V247_SHIELD_CATALOG: V247ShieldMeta[] = [
  {
    id: 'storagePartitioning',
    layer: 'L29',
    titleEn: 'Ephemeral Container & Storage Partitioning',
    titleBn: 'ইফেমেরাল কন্টেইনার ও স্টোরেজ পার্টিশনিং',
    whyOnEn: 'Isolates cookies, localStorage, and IndexedDB per container/tab session.',
    whyOnBn: 'প্রতিটি ট্যাব/কন্টেইনারের কুকি, localStorage ও IndexedDB আলাদা রাখে।',
    whenOffEn: 'Turn off if you want tabs to stay signed in across shared browser sessions.',
    whenOffBn: 'একাধিক ট্যাবে একই লগইন সেশন ধরে রাখতে চাইলে বন্ধ করুন।',
    defaultEnabled: true,
    scope: 'native-primary',
  },
  {
    id: 'supercookieGuard',
    layer: 'L30',
    titleEn: 'Favicon & Cache-Timing Supercookie Guard',
    titleBn: 'ফ্যাভিকন ও ক্যাশ সুপারকুকি শিল্ড',
    whyOnEn: 'Blocks sneaky favicon cache probing and high-precision cache timing IDs.',
    whyOnBn: 'গোপন ফ্যাভিকন ক্যাশ ও টাইমিং-ভিত্তিক সুপারকুকি ট্র্যাকিং আটকায়।',
    whenOffEn: 'Safe to keep ON; pause only if custom site icons fail to refresh.',
    whenOffBn: 'সবসময় চালু রাখা নিরাপদ; সাইট আইকন লোড না হলে সাময়িক বন্ধ করুন।',
    defaultEnabled: true,
    scope: 'native-primary',
  },
  {
    id: 'etagEviction',
    layer: 'L31',
    titleEn: 'ETag & Cache-ID Tracking Eviction',
    titleBn: 'ETag ট্র্যাকিং আইডি ক্লিনার',
    whyOnEn: 'Strips ETag and If-None-Match headers on third-party requests to stop cookieless tracking.',
    whyOnBn: 'থার্ড-পার্টি রিকোয়েস্টে ETag / If-None-Match মুছে কুকি-লেস ট্র্যাকিং বন্ধ করে।',
    whenOffEn: 'Turn off if slow mobile data needs aggressive third-party cache reuse.',
    whenOffBn: 'কম মোবাইল ডেটায় থার্ড-পার্টি ক্যাশ দরকার হলে সাময়িক বন্ধ করুন।',
    defaultEnabled: true,
    scope: 'native-primary',
  },
  {
    id: 'downloadOriginGuard',
    layer: 'L32',
    titleEn: 'Dangerous Download & Double-Ext Guard',
    titleBn: 'বিপজ্জনক ডাউনলোড ও ডাবল-এক্সটেনশন গার্ড',
    whyOnEn: 'Flags disguised executables (.pdf.exe, .jpg.apk) and risky untrusted downloads.',
    whyOnBn: 'ছদ্মবেশী ফাইল (.pdf.exe, .jpg.apk) ও ঝুঁকিপূর্ণ ডাউনলোডে সতর্ক করে।',
    whenOffEn: 'Keep ON for safety; bypass only for verified developer builds.',
    whenOffBn: 'নিরাপত্তার জন্য চালু রাখুন; যাচাইকৃত ডেভেলপার ফাইলের ক্ষেত্রে এড়িয়ে যান।',
    defaultEnabled: true,
    scope: 'all',
  },
  {
    id: 'clipboardAutoClear',
    layer: 'L33',
    titleEn: 'Clipboard Auto-Clear & Paste-Leak Shield',
    titleBn: 'ক্লিপবোর্ড অটো-ক্লিয়ার ও রিড-ব্লক',
    whyOnEn: 'Blocks silent clipboard reads and clears copied vault/token values after 30s.',
    whyOnBn: 'ওয়েবসাইটের গোপন ক্লিপবোর্ড পড়া বন্ধ করে এবং ৩০ সেকেন্ড পর সংবেদনশীল কপি মুছে দেয়।',
    whenOffEn: 'Turn off if you frequently paste long text from clipboard-button web apps.',
    whenOffBn: 'ক্লিপবোর্ড বাটনযুক্ত ওয়েব অ্যাপে সমস্যা হলে সাময়িক বন্ধ করুন।',
    defaultEnabled: true,
    scope: 'all',
  },
  {
    id: 'permissionFirewall',
    layer: 'L34',
    titleEn: 'Per-Site Permission Firewall',
    titleBn: 'প্রতি সাইটে পারমিশন ফায়ারওয়াল',
    whyOnEn: 'Defaults Camera, Mic, Location, Notifications, and Autoplay to deny until approved.',
    whyOnBn: 'ক্যামেরা, মাইক, লোকেশন, নোটিফিকেশন ও অটোপ্লে ডিফল্টভাবে বন্ধ রাখে।',
    whenOffEn: 'Grant per-site temporarily for video calls, maps, or QR scanners.',
    whenOffBn: 'ভিডিও কল, ম্যাপ বা QR স্ক্যানের সময় শুধু সেই সাইটের জন্য অনুমতি দিন।',
    defaultEnabled: true,
    scope: 'native-primary',
  },
  {
    id: 'tlsChangeWarning',
    layer: 'L35',
    titleEn: 'TLS Certificate Change Warning',
    titleBn: 'TLS সার্টিফিকেট পরিবর্তন সতর্কতা',
    whyOnEn: 'Alerts if a previously visited site suddenly changes its TLS certificate unexpectedly.',
    whyOnBn: 'আগে ভিজিট করা সাইটের TLS সার্টিফিকেট হঠাৎ বদলে গেলে সতর্ক করে।',
    whenOffEn: 'Safe to keep ON; CDNs occasionally rotate certificates validly.',
    whenOffBn: 'সবসময় চালু রাখুন; তবে CDN সার্টিফিকেট রিনিউ করলেও সতর্কতা আসতে পারে।',
    defaultEnabled: true,
    scope: 'native-primary',
  },
  {
    id: 'antiLlmEmotionShield',
    layer: 'L36',
    titleEn: 'Anti-LLM & Emotion/Replay SDK Blocker',
    titleBn: 'অ্যান্টি-AI স্ক্র্যাপার ও সেশন-রিপ্লে ব্লকার',
    whyOnEn: 'Blocks Hotjar, Clarity, FullStory, Heap, LogRocket, and sends TDM-Reservation opt-out.',
    whyOnBn: 'Hotjar, Clarity, FullStory, Heap, LogRocket ব্লক করে ও TDM-Reservation সিগন্যাল পাঠায়।',
    whenOffEn: 'Turn off only if debugging a website with its own session-analytics tool.',
    whenOffBn: 'নিজের সাইটের অ্যানালিটিক্স ডিবাগ করার সময় কেবল বন্ধ করুন।',
    defaultEnabled: true,
    scope: 'native-primary',
  },
  {
    id: 'strictBlindMode',
    layer: 'L37',
    titleEn: 'Strict Blind Mode (UTC / Generic GPU & OS)',
    titleBn: 'স্ট্রিক্ট ব্লাইন্ড মোড (OS/GPU/টাইমজোন মাস্ক)',
    whyOnEn: 'Normalizes timezone to UTC, language to en-US, generic GPU, and standard screen buckets.',
    whyOnBn: 'টাইমজোন UTC, ভাষা en-US, সাধারণ GPU ও স্ট্যান্ডার্ড স্ক্রিন সাইজ দেখায়।',
    whenOffEn: 'Default OFF: turn OFF if CAPTCHAs, banking, or local-time sites misbehave.',
    whenOffBn: 'ডিফল্ট বন্ধ: CAPTCHA, ব্যাংকিং বা লোকাল টাইম সাইটে সমস্যা হলে বন্ধ রাখুন।',
    defaultEnabled: false,
    scope: 'native-primary',
  },
  {
    id: 'pqcHybridVault',
    layer: 'L38',
    titleEn: 'Quantum-Resistant Vault (ML-KEM-768 Hybrid)',
    titleBn: 'কোয়ান্টাম-প্রতিরোধী ভল্ট (ML-KEM-768 হাইব্রিড)',
    whyOnEn: 'Seals local Vault secrets with FIPS 203 ML-KEM-768 + AES-GCM-256 hybrid encryption.',
    whyOnBn: 'লোকাল ভল্ট ডেটা FIPS 203 ML-KEM-768 + AES-GCM-256 হাইব্রিড এনক্রিপশনে লক রাখে।',
    whenOffEn: 'Safe to keep ON always; zero internet required.',
    whenOffBn: 'সবসময় চালু রাখা নিরাপদ; কোনো ইন্টারনেট লাগে না।',
    defaultEnabled: true,
    scope: 'all',
  },
];

const STORAGE_KEY = 'omarvio_v247_shields_v1';

export const DEFAULT_V247_SHIELDS: V247ShieldSettings = {
  storagePartitioning: true,
  supercookieGuard: true,
  etagEviction: true,
  downloadOriginGuard: true,
  clipboardAutoClear: true,
  permissionFirewall: true,
  tlsChangeWarning: true,
  antiLlmEmotionShield: true,
  strictBlindMode: false,
  pqcHybridVault: true,
};

export const AI_EMOTION_REPLAY_HOSTS = [
  'hotjar.com',
  'static.hotjar.com',
  'script.hotjar.com',
  'clarity.ms',
  'fullstory.com',
  'rs.fullstory.com',
  'heapanalytics.com',
  'cdn.heapanalytics.com',
  'logrocket.com',
  'logrocket.io',
  'cdn.lr-in.com',
  'cdn.lr-ingest.io',
  'mouseflow.com',
  'smartlook.com',
  'crazyegg.com',
  'luckyorange.com',
  'inspectlet.com',
  'sessioncam.com',
  'quantummetric.com',
  'glassboxdigital.io',
  'decibelinsight.net',
  'contentsquare.net',
  't.contentsquare.net',
];

export function isAiOrSessionReplayHost(hostOrUrl: string): boolean {
  let clean = String(hostOrUrl || '').trim().toLowerCase();
  try {
    if (clean.includes('://')) clean = new URL(clean).hostname.toLowerCase();
  } catch {}
  return AI_EMOTION_REPLAY_HOSTS.some((h) => clean === h || clean.endsWith(`.${h}`));
}

export function getV247ShieldSettings(): V247ShieldSettings {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_V247_SHIELDS };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_V247_SHIELDS };
    const parsed = JSON.parse(raw);
    return {
      storagePartitioning: typeof parsed?.storagePartitioning === 'boolean' ? parsed.storagePartitioning : true,
      supercookieGuard: typeof parsed?.supercookieGuard === 'boolean' ? parsed.supercookieGuard : true,
      etagEviction: typeof parsed?.etagEviction === 'boolean' ? parsed.etagEviction : true,
      downloadOriginGuard: typeof parsed?.downloadOriginGuard === 'boolean' ? parsed.downloadOriginGuard : true,
      clipboardAutoClear: typeof parsed?.clipboardAutoClear === 'boolean' ? parsed.clipboardAutoClear : true,
      permissionFirewall: typeof parsed?.permissionFirewall === 'boolean' ? parsed.permissionFirewall : true,
      tlsChangeWarning: typeof parsed?.tlsChangeWarning === 'boolean' ? parsed.tlsChangeWarning : true,
      antiLlmEmotionShield: typeof parsed?.antiLlmEmotionShield === 'boolean' ? parsed.antiLlmEmotionShield : true,
      strictBlindMode: typeof parsed?.strictBlindMode === 'boolean' ? parsed.strictBlindMode : false,
      pqcHybridVault: typeof parsed?.pqcHybridVault === 'boolean' ? parsed.pqcHybridVault : true,
    };
  } catch {
    return { ...DEFAULT_V247_SHIELDS };
  }
}

export function setV247ShieldSettings(patch: Partial<V247ShieldSettings>): V247ShieldSettings {
  const next: V247ShieldSettings = {
    ...getV247ShieldSettings(),
    ...patch,
  };
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  emitBrowserEvent('EXTENDED_SHIELDS_UPDATED', next as any);
  try {
    (window as any)?.OmarvioDesktop?.updateV247Shields?.(next);
  } catch {}
  try {
    (window as any)?.OmarvioAndroid?.updateV247Shields?.(JSON.stringify(next));
  } catch {}
  return next;
}

const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'msi', 'bat', 'cmd', 'scr', 'ps1', 'vbs', 'js', 'jse', 'hta',
  'com', 'pif', 'apk', 'aab', 'dex', 'sh', 'run', 'appimage', 'deb', 'dmg', 'pkg',
]);
const DECOY_DOC_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'mp4', 'mp3', 'txt', 'zip']);

export interface DownloadSafetyAssessment {
  risky: boolean;
  doubleExtension: boolean;
  severity: 'safe' | 'warn' | 'high';
  reason: string;
}

export function inspectDownloadFilename(filename: string, mimeType = ''): DownloadSafetyAssessment {
  const clean = String(filename || '').trim().toLowerCase();
  const parts = clean.split('.').filter(Boolean);
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';
  const prevExt = parts.length > 2 ? parts[parts.length - 2] : '';

  if (ext && DANGEROUS_EXTENSIONS.has(ext) && prevExt && DECOY_DOC_EXTENSIONS.has(prevExt)) {
    return {
      risky: true,
      doubleExtension: true,
      severity: 'high',
      reason: `Disguised double extension (.${prevExt}.${ext}) detected.`,
    };
  }
  if (ext && (ext === 'scr' || ext === 'hta' || ext === 'vbs' || ext === 'pif' || ext === 'jse')) {
    return {
      risky: true,
      doubleExtension: false,
      severity: 'high',
      reason: `High-risk executable script format (.${ext}).`,
    };
  }
  const m = String(mimeType || '').toLowerCase();
  if ((ext === 'pdf' || ext === 'jpg' || ext === 'png') && (m.includes('executable') || m.includes('msdownload'))) {
    return {
      risky: true,
      doubleExtension: false,
      severity: 'high',
      reason: `MIME type mismatch: .${ext} file served as executable.`,
    };
  }
  if (ext && DANGEROUS_EXTENSIONS.has(ext)) {
    return {
      risky: false,
      doubleExtension: false,
      severity: 'warn',
      reason: `Installable/executable file (.${ext}). Verify publisher SHA-256 before opening.`,
    };
  }
  return { risky: false, doubleExtension: false, severity: 'safe', reason: 'Standard file format.' };
}

let clipboardClearTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleSensitiveClipboardClear(delayMs = 30000): void {
  if (!getV247ShieldSettings().clipboardAutoClear) return;
  if (clipboardClearTimer) clearTimeout(clipboardClearTimer);
  clipboardClearTimer = setTimeout(() => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText('').catch(() => {});
      }
    } catch {}
    clipboardClearTimer = null;
  }, Math.max(5000, delayMs));
}
