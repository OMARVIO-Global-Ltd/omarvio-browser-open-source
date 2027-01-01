/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Desktop Main Process (Windows & Linux)
 * Architecture: Direct Chromium WebContentsView Tabs + Native Zero-Proxy Ad/Tracker Shields.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('dns');
const { app, BaseWindow, WebContentsView, ipcMain, session, shell, dialog, nativeTheme, safeStorage } = require('electron');

const TOOLBAR_HEIGHT = 92;
const UNIFIED_TOOLBAR_HEIGHT = 108;
const UPDATE_BAR_HEIGHT = 40;
let measuredToolbarHeight = 0;
const MAX_ACTIVE_VIEWS = 6;
const UNIFIED_UI_ENTRY = path.join(__dirname, 'app-ui', 'index.html');
const hasUnifiedUi = () => fs.existsSync(UNIFIED_UI_ENTRY);

const DESKTOP_BINDING = (() => {
  const candidates = [
    path.join(__dirname, 'binding.json'),
    path.join(__dirname, '..', 'omarvio.binding.json'),
  ];
  for (const fp of candidates) {
    try {
      if (fs.existsSync(fp)) {
        return JSON.parse(fs.readFileSync(fp, 'utf8'));
      }
    } catch (_) {}
  }
  return {};
})();

const DESKTOP_PKG = (() => {
  try {
    return require('./package.json');
  } catch (_) {
    return {};
  }
})();

const WEB_DOMAIN = String(DESKTOP_BINDING.webDomain || DESKTOP_PKG.homepage || 'https://omarvio-browser.pages.dev').replace(/\/+$/, '');
const PUBLIC_DESKTOP_REPO = String(DESKTOP_BINDING.publicDesktopReleaseRepo || 'omarvio-live/omarvio.browser.desktop').trim();
const DESKTOP_RELEASE_MANIFEST_URL = `https://raw.githubusercontent.com/${PUBLIC_DESKTOP_REPO}/main/public/desktop-release.json`;
const DESKTOP_RELEASE_FALLBACK_URL = `${WEB_DOMAIN}/desktop-release.json`;
const CURRENT_DESKTOP_VERSION = String(DESKTOP_BINDING.version || DESKTOP_PKG.version || DESKTOP_BINDING.desktopSemver || '2.0.58').trim();

const AD_AND_TRACKER_DOMAINS = new Set([
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'adservice.google.com',
  'facebook.net',
  'connect.facebook.net',
  'ads.twitter.com',
  'analytics.twitter.com',
  'ads-api.twitter.com',
  'scorecardresearch.com',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'adnxs.com',
  'moatads.com',
  'quantserve.com',
  'hotjar.com',
  'clarity.ms',
  'mixpanel.com',
  'segment.io',
  'segment.com',
  'amplitude.com',
  'sentry.io',
  'demdex.net',
  'krxd.net',
  'bluekai.com',
  'omtrdc.net',
  'mc.yandex.ru',
  // AdGuard & Social Conversion Pixels
  'analytics.tiktok.com',
  'px.ads.linkedin.com',
  'bat.bing.com',
  'adform.net',
  'adroll.com',
  'appsflyer.com',
  'adjust.com',
  'branch.io',
  'fpjs.io',
  'fingerprintjs.com',
  'fullstory.com',
  // Regional BD / IN / Global Pop-Under & Ad Brokers
  'popads.net',
  'propellerads.com',
  'adsterra.com',
  'effectivegatecpm.com',
  'monetag.com',
  'onclickads.net',
  'hilltopads.net',
  'mgid.com',
  'exoclick.com',
]);

// Load bundled 8-list public/filter-lists.json directly into zero-ms Set at startup
(() => {
  const candidates = [
    path.join(__dirname, 'app-ui', 'filter-lists.json'),
    path.join(__dirname, '..', 'public', 'filter-lists.json'),
  ];
  for (const fp of candidates) {
    try {
      if (!fs.existsSync(fp)) continue;
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const lists = parsed?.lists && typeof parsed.lists === 'object' ? parsed.lists : {};
      for (const key of ['easylist', 'easyprivacy', 'privacyBadger', 'peterLowe', 'malwarePhishing', 'adguard', 'regional']) {
        const arr = lists[key];
        if (Array.isArray(arr)) {
          for (const h of arr) {
            const clean = String(h || '').toLowerCase().trim();
            if (clean && !clean.startsWith('#')) AD_AND_TRACKER_DOMAINS.add(clean);
          }
        }
      }
      break;
    } catch (_) {}
  }
})();

const BOUNCE_TRACKER_HOSTS = new Set([
  'doubleclick.net',
  'googleadservices.com',
  'clickserve.dartsearch.net',
  'criteo.com',
  'taboola.com',
  'outbrain.com',
  'lnkd.in',
  't.co',
  'bit.ly',
  'tinyurl.com',
  'ow.ly',
  'rebrand.ly',
  'l.facebook.com',
  'lm.facebook.com',
  'l.instagram.com',
  'out.reddit.com',
  'app.link',
  'adjust.com',
]);

const TRACKING_QUERY_PARAMS = [
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'yclid',
  'ttclid',
  'twclid',
  'wa_click_id',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
  'ref_src',
  'ref_url',
  'mibextid',
  'oly_enc_id',
  '__s',
  'hsCtaTracking',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
];

const OMARVIO_SMART_SEARCH_BASE = `${WEB_DOMAIN}/?desktopShell=1&smartSearch=`;

app.commandLine.appendSwitch('force-webrtc-ip-handling-policy', 'disable_non_proxied_udp');

// Early GPU preference check MUST run before app.whenReady()
let initialGpuAccelerationEnabled = true;
try {
  const earlySettingsPath = path.join(app.getPath('userData'), 'omarvio-settings.json');
  if (fs.existsSync(earlySettingsPath)) {
    const earlyRaw = JSON.parse(fs.readFileSync(earlySettingsPath, 'utf8'));
    if (earlyRaw && typeof earlyRaw.gpuAccelerationEnabled === 'boolean') {
      initialGpuAccelerationEnabled = earlyRaw.gpuAccelerationEnabled;
    }
  }
} catch (_) {}
if (!initialGpuAccelerationEnabled) {
  app.disableHardwareAcceleration();
}

let mainWindow = null;
let chromeShellView = null;
let adBlockEnabled = true;
let httpsOnlyEnabled = true;
let doNotTrackEnabled = true;
let stripReferrer = true;
let webrtcShield = true;
let cookieRejecter = true;
let fingerprintShield = true;
let localNetworkShield = true;
let cnameShield = true;
let sensorBatterySpoof = true;
let ultrasonicBlock = true;
let metadataStripper = true;
let promptSanitizer = true;
let brandPhishingGuard = true;
let activeDeception = true;
let behavioralJitter = true;
let decoyTraffic = false;
let antiAdblockDefuser = true;
let bounceTrackingEviction = true;
let offscreenWebglShield = true;
let hardwareScreenNorm = true;
// v2.0.47 Advanced Shields (Layers 29–38)
let v247StoragePartitioning = true;
let v247SupercookieGuard = true;
let v247EtagEviction = true;
let v247DownloadOriginGuard = true;
let v247ClipboardAutoClear = true;
let v247PermissionFirewall = true;
let v247TlsChangeWarning = true;
let v247AntiLlmEmotionShield = true;
let v247StrictBlindMode = false;
let activeDesktopPersona = 'default';
const V247_PERSONA_PARTITIONS = {
  default: 'persist:omarvio-default',
  work: 'persist:omarvio-persona-work',
  research: 'persist:omarvio-persona-research',
  ephemeral: 'omarvio-ephemeral-session',
};
const V247_DANGEROUS_EXTS = new Set(['exe', 'msi', 'bat', 'cmd', 'scr', 'ps1', 'vbs', 'js', 'jse', 'hta', 'com', 'pif', 'apk', 'aab', 'dex', 'sh', 'run', 'appimage', 'deb']);
const V247_DECOY_EXTS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'mp4', 'mp3', 'txt', 'zip']);
const V247_AI_REPLAY_HOSTS = new Set([
  'hotjar.com', 'clarity.ms', 'fullstory.com', 'heapanalytics.com',
  'logrocket.com', 'logrocket.io', 'mouseflow.com', 'smartlook.com',
  'crazyegg.com', 'luckyorange.com', 'inspectlet.com', 'sessioncam.com',
  'quantummetric.com', 'glassboxdigital.io', 'decibelinsight.net', 'contentsquare.net',
]);
let decoyTimerHandle = null;
let energySaverEnabled = false;
let slowNetLiteEnabled = false;
let gpuAccelerationEnabled = initialGpuAccelerationEnabled;
let siteControlsMap = {};
let themeMode = 'dark';
let blockedCount = 0;
let dismissedDesktopUpdateVersion = '';
let availableDesktopUpdate = null;

// Extended Power-Tools & Privacy State
let focusConfig = {
  hideShorts: true,
  hideReels: true,
  hideCookieBanners: true,
  hideLoginPrompts: false,
};
let chameleonEnabled = true;
let nightFilterEnabled = false;
let nightWarmth = 35;
let doHProvider = 'system';
let splitScreenUrl = '';
let splitView = null;
let miniWindow = null;

function normalizeSiteHostDesktop(rawUrlOrHost) {
  const s = String(rawUrlOrHost || '').trim();
  if (!s) return '';
  try {
    const u = /^https?:\/\//i.test(s) ? new URL(s) : new URL(`https://${s}`);
    return u.hostname.toLowerCase().replace(/^www\./, '').replace(/\.+$/, '');
  } catch (_) {
    return '';
  }
}

function getSiteControlForUrlDesktop(rawUrlOrHost) {
  const defaults = {
    blockThirdPartyCookies: cookieRejecter,
    blockTrackers: adBlockEnabled,
    allowJavaScript: true,
    blockPopups: true,
    fingerprintResist: Boolean(chameleonEnabled || fingerprintShield),
  };
  const host = normalizeSiteHostDesktop(rawUrlOrHost);
  if (!host || !siteControlsMap || typeof siteControlsMap !== 'object') return defaults;
  let match = siteControlsMap[host];
  if (!match) {
    let dot = host.indexOf('.');
    while (dot !== -1) {
      const parent = host.slice(dot + 1);
      if (siteControlsMap[parent]) {
        match = siteControlsMap[parent];
        break;
      }
      dot = host.indexOf('.', dot + 1);
    }
  }
  if (!match || typeof match !== 'object') return defaults;
  return {
    blockThirdPartyCookies:
      typeof match.blockThirdPartyCookies === 'boolean' ? match.blockThirdPartyCookies : defaults.blockThirdPartyCookies,
    blockTrackers: typeof match.blockTrackers === 'boolean' ? match.blockTrackers : defaults.blockTrackers,
    allowJavaScript: typeof match.allowJavaScript === 'boolean' ? match.allowJavaScript : defaults.allowJavaScript,
    blockPopups: typeof match.blockPopups === 'boolean' ? match.blockPopups : defaults.blockPopups,
    fingerprintResist:
      typeof match.fingerprintResist === 'boolean' ? match.fingerprintResist : defaults.fingerprintResist,
  };
}

const SUPPORTED_LOCAL_DOC_EXTS = new Set(['.pdf', '.txt', '.md', '.csv', '.json']);
let pendingLocalFilePayload = null;
let queuedStartupFilePath = '';
let chromeUiReady = false;

/** @type {Array<{id:string, title:string, url:string, isSleeping:boolean, isIncognito:boolean, isSandboxed?:boolean, view:WebContentsView|null}>} */
const tabs = [];
let activeTabId = null;
let isChromeExpanded = false;

/** @type {Map<string, Map<string, { host:string, company:string, category:string, count:number, bytesSaved:number, timestamp:number }>>} */
const tabTrackerReports = new Map();
/** @type {Map<number, string>} */
const webContentsTabMap = new Map();
const shieldedSessions = new WeakSet();
const allowedHttpHosts = new Set();
/** @type {Map<number, { httpUrl: string, httpsUrl: string, host: string }>} */
const pendingHttpsUpgrades = new Map();
const desktopCnameCache = new Map();
const desktopCnameInFlight = new Set();
const EPHEMERAL_FALLBACK_VAULT_KEY = crypto.randomBytes(32);

function isPrivateOrLocalHostDesktop(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!h) return false;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '::' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.lan') ||
    h.endsWith('.home') ||
    h.endsWith('.arpa')
  ) {
    return true;
  }
  if (/^(10\.|127\.|0\.|192\.168\.|169\.254\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)) return true;
  if (h.includes(':') && /^(fc|fd|fe[89ab])/i.test(h)) return true;
  return false;
}

const MULTI_PART_TLDS_DESKTOP = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'com.bd', 'org.bd', 'gov.bd', 'edu.bd',
  'com.au', 'net.au', 'co.in', 'com.br', 'co.jp', 'ne.jp', 'com.sg', 'co.nz', 'co.za',
]);

function extractRegistrableDomainDesktop(rawHost) {
  const h = String(rawHost || '').toLowerCase().trim().replace(/^www\./, '').replace(/\.+$/, '');
  if (!h || /^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return h;
  const parts = h.split('.').filter(Boolean);
  if (parts.length <= 2) return h;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (MULTI_PART_TLDS_DESKTOP.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
}

const EXPLICIT_AD_OR_TRACKER_DESKTOP_HOSTS = new Set([
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'googletagservices.com',
  'google-analytics.com', 'googletagmanager.com', 'adservice.google.com', 'adservice.google.com.bd',
  'analytics.google.com', 'pagead2.googlesyndication.com', '2mdn.net', 'admob.com',
  'bat.bing.com', 'c.bing.com', 'clarity.ms', 'c.clarity.ms', 'ads.microsoft.com',
  'connect.facebook.net', 'analytics.facebook.com', 'pixel.facebook.com', 'an.facebook.com',
  'analytics.tiktok.com', 'ads.tiktok.com', 'business-api.tiktok.com',
  'ads-twitter.com', 'analytics.twitter.com', 'ads.linkedin.com', 'px.ads.linkedin.com',
  'amazon-adsystem.com', 'fls-na.amazon.com', 'fls-eu.amazon.com',
]);

function isExplicitAdOrTrackerHostDesktop(host) {
  const h = String(host || '').toLowerCase().trim().replace(/^www\./, '').replace(/\.+$/, '');
  if (!h) return false;
  return hostMatchesSet(h, EXPLICIT_AD_OR_TRACKER_DESKTOP_HOSTS);
}

const GOOGLE_ECO_DESKTOP_RE = /(?:^|\.)(google(?:\.[a-z]{2,4}(?:\.[a-z]{2})?)?|googleapis\.com|googleapis\.cn|gstatic\.com|gstatic\.cn|googleusercontent\.com|ggpht\.com|google\.dev|google\.ai|goo\.gl|firebaseapp\.com|firebaseio\.com|web\.app|cloudfunctions\.net|run\.app|appspot\.com|android\.com|chromium\.org|tensorflow\.org|kaggle\.com|youtube\.com|youtu\.be|withyoutube\.com|youtube-nocookie\.com|googlevideo\.com|ytimg\.com|gvt1\.com|gvt2\.com|ampproject\.org|withgoogle\.com|googlezip\.net|googledomains\.com)$/i;
const MS_ECO_DESKTOP_RE = /(?:^|\.)(microsoft\.com|microsoftonline\.com|live\.com|office\.com|office365\.com|office\.net|outlook\.com|bing\.com|bing\.net|msn\.com|sharepoint\.com|sharepointonline\.com|onedrive\.com|azure\.com|azureedge\.net|msauth\.net|msftauth\.net|msecnd\.net|windows\.net|s-microsoft\.com|skype\.com|microsoftazuread-sso\.com|trafficmanager\.net|akadns\.net)$/i;
const ESSENTIAL_COMPAT_DESKTOP_RE = /(?:^|\.)(github\.com|githubassets\.com|githubusercontent\.com|apple\.com|icloud\.com|paypal\.[a-z]{2,3}(?:\.[a-z]{2})?|paypal\.me|paypalobjects\.com|braintreepayments\.com|stripe\.com|stripe\.network|bkash\.com|bka\.sh|nagad\.com\.bd|mynagad\.com|dutchbanglabank\.com|razorpay\.com|sslcommerz\.com|payoneer\.com|wise\.com|recaptcha\.net|hcaptcha\.com|challenges\.cloudflare\.com|turnstile\.com|arkoselabs\.com|cloudflare\.com|cloudflare\.net|cdnjs\.cloudflare\.com|jsdelivr\.net|unpkg\.com|cloudfront\.net|amazonaws\.com|akamaized\.net|akamaihd\.net|fastly\.net|typekit\.net|fonts\.bunny\.net|auth0\.com|okta\.com|oktacdn\.com|twitch\.tv|twitchcdn\.net|jtvnw\.net|vimeo\.com|vimeocdn\.com|facebook\.com|fb\.com|fb\.watch|fbcdn\.net|fbsbx\.com|messenger\.com|instagram\.com|cdninstagram\.com|x\.com|twitter\.com|twimg\.com|tiktok\.com|tiktokcdn\.com|reddit\.com|redditstatic\.com|redd\.it|linkedin\.com|licdn\.com|spotify\.com|scdn\.co|soundcloud\.com|sndcdn\.com|discord\.com|discordapp\.com|discordapp\.net|telegram\.org|t\.me|whatsapp\.com|whatsapp\.net|zoom\.us|canva\.com|figma\.com|notion\.so|dropbox\.com|dropboxstatic\.com|adobe\.com|adobelogin\.com|stackoverflow\.com|sstatic\.net|wikipedia\.org|wikimedia\.org|amazon\.com|netflix\.com|nflxext\.com|nflximg\.net|nflxvideo\.net|mistral\.ai|chatgpt\.com|openai\.com|oaistatic\.com|oaiusercontent\.com|claude\.ai|anthropic\.com|deepseek\.com|perplexity\.ai|grok\.com|x\.ai|qwen\.ai|huggingface\.co|hf\.co|duck\.ai|poe\.com|meta\.ai|character\.ai)$/i;

function isGoogleEcoHostDesktop(host) {
  const h = String(host || '').toLowerCase().trim();
  return Boolean(h) && !isExplicitAdOrTrackerHostDesktop(h) && GOOGLE_ECO_DESKTOP_RE.test(h);
}

function isMicrosoftEcoHostDesktop(host) {
  const h = String(host || '').toLowerCase().trim();
  return Boolean(h) && !isExplicitAdOrTrackerHostDesktop(h) && MS_ECO_DESKTOP_RE.test(h);
}

function isEssentialCompatHostDesktop(host) {
  const h = String(host || '').toLowerCase().trim();
  if (!h || isExplicitAdOrTrackerHostDesktop(h)) return false;
  return isGoogleEcoHostDesktop(h) || isMicrosoftEcoHostDesktop(h) || ESSENTIAL_COMPAT_DESKTOP_RE.test(h);
}

function shouldBypassChameleonDesktop(rawUrl) {
  try {
    const s = String(rawUrl || '').trim();
    if (!s) return false;
    const low = s.toLowerCase();
    if (low.includes('/cdn-cgi/challenge-platform/') || low.includes('/cdn-cgi/bm/') || low.includes('/recaptcha/')) {
      return true;
    }
    const u = /^https?:\/\//i.test(s) ? new URL(s) : new URL(`https://${s}`);
    return isEssentialCompatHostDesktop(u.hostname);
  } catch (_) {
    return false;
  }
}

function isCnameCloakedTrackerDesktop(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/\.+$/, '');
  if (!h) return false;
  if (/^(metrics|telemetry|pixel|track|clk|collector|smetrics)\./i.test(h)) {
    const cached = desktopCnameCache.get(h);
    if (cached && cached.expires > Date.now()) return cached.blocked;
    if (!desktopCnameInFlight.has(h)) {
      if (desktopCnameCache.size >= 600) {
        const oldestKey = desktopCnameCache.keys().next().value;
        if (oldestKey) desktopCnameCache.delete(oldestKey);
      }
      desktopCnameInFlight.add(h);
      dns.promises.resolveCname(h).then((records) => {
        const isTrackerTarget = Array.isArray(records) && records.some((cname) => hostMatchesSet(String(cname).toLowerCase().replace(/\.+$/, ''), AD_AND_TRACKER_DOMAINS));
        desktopCnameCache.set(h, { blocked: isTrackerTarget, expires: Date.now() + 30 * 60 * 1000 });
      }).catch(() => {
        desktopCnameCache.set(h, { blocked: false, expires: Date.now() + 10 * 60 * 1000 });
      }).finally(() => {
        desktopCnameInFlight.delete(h);
      });
    }
    return Boolean(cached && cached.blocked);
  }
  const cached = desktopCnameCache.get(h);
  return Boolean(cached && cached.expires > Date.now() && cached.blocked);
}

function buildChameleonFingerprintJsDesktop() {
  const maskWebGl = Boolean(offscreenWebglShield);
  const normHw = Boolean(hardwareScreenNorm);
  return `(() => {
  try {
    if (window.__omarvioChameleonActive) return;
    window.__omarvioChameleonActive = true;
    const hostKey = String((window.location && window.location.hostname) || 'omarvio').toLowerCase();
    const refStr = String((document && document.referrer) || '').toLowerCase();
    if (/(?:^|\\.)(paypal\\.[a-z.]{2,6}|paypalobjects\\.com|braintreepayments\\.com|stripe\\.com|google(?:\\.[a-z]{2,4}(?:\\.[a-z]{2})?)?|googleapis\\.com|googleapis\\.cn|gstatic\\.com|gstatic\\.cn|googleusercontent\\.com|ggpht\\.com|google\\.dev|google\\.ai|goo\\.gl|firebaseapp\\.com|firebaseio\\.com|web\\.app|cloudfunctions\\.net|run\\.app|appspot\\.com|android\\.com|chromium\\.org|tensorflow\\.org|kaggle\\.com|youtube\\.com|youtu\\.be|withyoutube\\.com|youtube-nocookie\\.com|facebook\\.com|fb\\.com|fb\\.watch|messenger\\.com|instagram\\.com|microsoft\\.com|live\\.com|microsoftonline\\.com|office\\.com|office365\\.com|office\\.net|outlook\\.com|bing\\.com|bing\\.net|msn\\.com|sharepoint\\.com|sharepointonline\\.com|onedrive\\.com|azure\\.com|azureedge\\.net|msauth\\.net|msftauth\\.net|msecnd\\.net|windows\\.net|s-microsoft\\.com|skype\\.com|github\\.com|apple\\.com|icloud\\.com|bkash\\.com|bka\\.sh|nagad\\.com\\.bd|mynagad\\.com|dutchbanglabank\\.com|recaptcha\\.net|hcaptcha\\.com|challenges\\.cloudflare\\.com|turnstile\\.com|arkoselabs\\.com|mistral\\.ai|chatgpt\\.com|openai\\.com|oaistatic\\.com|oaiusercontent\\.com|claude\\.ai|anthropic\\.com|deepseek\\.com|perplexity\\.ai|grok\\.com|x\\.ai|qwen\\.ai|huggingface\\.co|hf\\.co|duck\\.ai|poe\\.com|meta\\.ai|character\\.ai)$/i.test(hostKey) || /\\/cdn-cgi\\/challenge-platform\\//.test(String((window.location && window.location.pathname) || ''))) {
      return;
    }
    const inCompatFrame = /(?:google\\.|googleapis\\.|gstatic\\.|googleusercontent\\.|microsoft\\.|microsoftonline\\.|msauth\\.|msftauth\\.|office\\.|office365\\.|live\\.|outlook\\.|bing\\.|sharepoint\\.|onedrive\\.)/i.test(refStr);
    let hasMapsEmbed = false;
    try {
      hasMapsEmbed = Boolean(document.querySelector && document.querySelector('.gm-style, script[src*="maps.googleapis.com"], script[src*="maps.google."], iframe[src*="google.com/maps"], iframe[src*="maps.google."]'));
    } catch (_) {}
    const allowWebGlMask = ${maskWebGl} && !inCompatFrame && !hasMapsEmbed;
    let hSeed = 17;
    for (let i = 0; i < hostKey.length; i++) hSeed = ((hSeed * 31) + hostKey.charCodeAt(i)) & 0x7fffffff;
    const seed = (hSeed % 977) + 17;
    const rectDelta = ((seed % 5) - 2) * 0.0004;
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      try {
        const ctx = this.getContext('2d');
        if (ctx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
          ctx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
          ctx.fillRect(0, 0, 1, 1);
        }
      } catch (_) {}
      return origToDataURL.apply(this, arguments);
    };
    if (allowWebGlMask && typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob) {
      const origOCBlob = OffscreenCanvas.prototype.convertToBlob;
      OffscreenCanvas.prototype.convertToBlob = function() {
        try {
          const octx = this.getContext('2d');
          if (octx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
            octx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
            octx.fillRect(0, 0, 1, 1);
          }
        } catch (_) {}
        return origOCBlob.apply(this, arguments);
      };
    }
    const patchCtx2D = (Proto) => {
      if (!Proto) return;
      if (Proto.getImageData) {
        const origGetImageData = Proto.getImageData;
        Proto.getImageData = function() {
          const img = origGetImageData.apply(this, arguments);
          try {
            if (img && img.data && img.data.length >= 4) {
              img.data[0] = img.data[0] ^ (seed & 1);
              img.data[1] = img.data[1] ^ ((seed >> 1) & 1);
            }
          } catch (_) {}
          return img;
        };
      }
      if (Proto.measureText) {
        const origMT = Proto.measureText;
        Proto.measureText = function() {
          const m = origMT.apply(this, arguments);
          try {
            if (m && typeof m.width === 'number') {
              const w = m.width + rectDelta;
              Object.defineProperty(m, 'width', { get: () => w, configurable: true });
            }
          } catch (_) {}
          return m;
        };
      }
    };
    if (typeof CanvasRenderingContext2D !== 'undefined') patchCtx2D(CanvasRenderingContext2D.prototype);
    if (allowWebGlMask && typeof OffscreenCanvasRenderingContext2D !== 'undefined') patchCtx2D(OffscreenCanvasRenderingContext2D.prototype);
    if (Element.prototype.getBoundingClientRect && allowWebGlMask) {
      const origRect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function() {
        const r = origRect.apply(this, arguments);
        try {
          return {
            x: r.x + rectDelta, y: r.y + rectDelta,
            top: r.top + rectDelta, left: r.left + rectDelta,
            right: r.right + rectDelta, bottom: r.bottom + rectDelta,
            width: r.width, height: r.height,
            toJSON() { return { x: this.x, y: this.y, top: this.top, left: this.left, right: this.right, bottom: this.bottom, width: this.width, height: this.height }; }
          };
        } catch (_) { return r; }
      };
    }
    if (allowWebGlMask) {
      const patchGL = (Proto) => {
        if (!Proto || !Proto.getParameter || Proto.__omvGLPatched) return;
        Proto.__omvGLPatched = true;
        const origGP = Proto.getParameter;
        Proto.getParameter = function(p) {
          // Use realistic desktop ANGLE GPU strings (never mobile ARM Mali on Windows/Linux desktops)
          if (p === 37445) return 'Google Inc. (Intel)';
          if (p === 37446) return 'ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0)';
          return origGP.apply(this, arguments);
        };
      };
      if (typeof WebGLRenderingContext !== 'undefined') patchGL(WebGLRenderingContext.prototype);
      if (typeof WebGL2RenderingContext !== 'undefined') patchGL(WebGL2RenderingContext.prototype);
    }
    if (typeof AudioBuffer !== 'undefined' && AudioBuffer.prototype.getChannelData) {
      const origGCD = AudioBuffer.prototype.getChannelData;
      AudioBuffer.prototype.getChannelData = function() {
        const arr = origGCD.apply(this, arguments);
        try { if (arr && arr.length > 0 && !arr.__omvNoise) { arr.__omvNoise = true; arr[0] += ((seed % 7) - 3) * 0.000001; } } catch (_) {}
        return arr;
      };
    }
    if (typeof AnalyserNode !== 'undefined' && AnalyserNode.prototype.getFloatFrequencyData) {
      const origGFD = AnalyserNode.prototype.getFloatFrequencyData;
      AnalyserNode.prototype.getFloatFrequencyData = function(arr) {
        origGFD.apply(this, arguments);
        try { if (arr && arr.length > 0) arr[0] += ((seed % 5) - 2) * 0.0001; } catch (_) {}
      };
    }
    if (${normHw}) {
      try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4, configurable: true }); } catch (_) {}
      try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true }); } catch (_) {}
      try { if (window.screen) { Object.defineProperty(window.screen, 'colorDepth', { get: () => 24, configurable: true }); Object.defineProperty(window.screen, 'pixelDepth', { get: () => 24, configurable: true }); } } catch (_) {}
    }
  } catch (_) {}
})();`;
}

function attributeTrackerHostDesktop(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (host.includes('doubleclick') || host.includes('googlesyndication') || host.includes('googleadservices') || host.includes('adservice.google')) {
    return { company: 'Google Ads', category: 'Ads' };
  }
  if (host.includes('google-analytics') || host.includes('googletagmanager')) {
    return { company: 'Google Analytics', category: 'Analytics' };
  }
  if (/(?:^|\.)(facebook\.com|facebook\.net|fb\.com|fb\.watch|fbcdn\.net|fbsbx\.com|messenger\.com|instagram\.com|cdninstagram\.com)$/i.test(host)) {
    return { company: 'Meta / Facebook', category: 'Social' };
  }
  if (host.includes('twitter')) {
    return { company: 'X / Twitter Ads', category: 'Social' };
  }
  if (host.includes('hotjar') || host.includes('clarity')) {
    return { company: 'Session Replay', category: 'SessionReplay' };
  }
  if (host.includes('criteo') || host.includes('taboola') || host.includes('outbrain') || host.includes('pubmatic') || host.includes('adnxs') || host.includes('openx') || host.includes('rubicon')) {
    return { company: host, category: 'Ads' };
  }
  return { company: host || 'Third-Party Tracker', category: 'Analytics' };
}

function recordDesktopTrackerHit(tabId, hostname, bytesSaved = 16500) {
  const keyTab = tabId || activeTabId || 'active';
  let hostMap = tabTrackerReports.get(keyTab);
  if (!hostMap) {
    hostMap = new Map();
    tabTrackerReports.set(keyTab, hostMap);
  }
  const attr = attributeTrackerHostDesktop(hostname);
  const existing = hostMap.get(hostname);
  if (existing) {
    existing.count += 1;
    existing.bytesSaved += bytesSaved;
    existing.timestamp = Date.now();
  } else {
    hostMap.set(hostname, {
      host: hostname,
      company: attr.company,
      category: attr.category,
      count: 1,
      bytesSaved,
      timestamp: Date.now(),
    });
  }
}

function buildDesktopFocusCss() {
  const rules = [];
  if (adBlockEnabled) {
    rules.push('.ytp-ad-overlay-container, .ytp-ad-text-overlay, .ytp-ad-image-overlay, .ytp-ad-visit-advertiser-button, .ytp-ad-player-overlay-instream-info, .ytp-ad-player-overlay-flyout-cta, ytd-banner-promo-renderer, ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-promoted-video-renderer, ytd-companion-slot-renderer, ytd-display-ad-renderer, ytd-statement-banner-renderer, ytd-action-companion-ad-renderer, ytd-player-legacy-desktop-watch-ads-renderer, ytm-promoted-sparkles-web-renderer, ytm-promoted-video-renderer, ytm-companion-ad-renderer, ytm-in-feed-ad-layout-renderer, ytm-statement-banner-renderer, ad-slot-renderer { display: none !important; }');
  }
  if (focusConfig.hideShorts) {
    rules.push('ytd-rich-section-renderer, ytd-reel-shelf-renderer, [aria-label*="Shorts" i], ytm-reel-shelf-renderer { display: none !important; }');
  }
  if (focusConfig.hideReels) {
    rules.push('[aria-label*="Reels" i], [data-pagelet*="Reels" i] { display: none !important; }');
  }
  if (focusConfig.hideCookieBanners) {
    rules.push('[id*="cookie" i][class*="banner" i], [id*="cookie-consent" i], [class*="cookie-consent" i], .cc-window, #onetrust-consent-sdk, [aria-label*="cookie" i][role="dialog"] { display: none !important; }');
  }
  if (focusConfig.hideLoginPrompts) {
    rules.push('[aria-modal="true"][role="dialog"]:has(input[type="password"]), #credential_picker_container { display: none !important; }');
  }
  if (nightFilterEnabled) {
    const sepia = Math.min(0.75, Math.max(0.1, (Number(nightWarmth) || 35) / 100 * 0.7)).toFixed(2);
    rules.push(`html { filter: sepia(${sepia}) brightness(0.92) !important; }`);
  }
  return rules.join('\n');
}

function buildDesktopThemeCss() {
  const scheme = themeMode === 'light' ? 'light' : 'dark';
  return `
    :root { color-scheme: ${scheme} !important; }
    img, video, picture, canvas, svg, [style*="background-image"] {
      filter: none !important;
    }
  `;
}

function buildDesktopRuntimeShieldsScript(currentUrl = '') {
  const applyWebRtc = Boolean(webrtcShield);
  const applyDnt = Boolean(doNotTrackEnabled);
  const applyReferrer = Boolean(stripReferrer);
  const applyCookieRejecter = Boolean(cookieRejecter);
  const applyLocalNet = Boolean(localNetworkShield);
  const applySensorBattery = Boolean(sensorBatterySpoof);
  const applyUltrasonic = Boolean(ultrasonicBlock);
  const applyMetadata = Boolean(metadataStripper);
  const applyPromptSanitizer = Boolean(promptSanitizer);
  const applyPhishing = Boolean(brandPhishingGuard);
  const applyDeception = Boolean(activeDeception);
  const applyAntiAdblock = Boolean(antiAdblockDefuser);
  const applyJitter = Boolean(behavioralJitter) && !shouldBypassChameleonDesktop(currentUrl);
  const applySupercookie = Boolean(v247SupercookieGuard);
  const applyClipboardGuard = Boolean(v247ClipboardAutoClear);
  const applyAiEmotion = Boolean(v247AntiLlmEmotionShield) && !shouldBypassChameleonDesktop(currentUrl);
  const applyStrictBlind = Boolean(v247StrictBlindMode) && !shouldBypassChameleonDesktop(currentUrl);
  return `(() => {
    try {
      if (${applyWebRtc} && !window.__omarvioWebRtcShielded) {
        window.__omarvioWebRtcShielded = true;
        const NativePC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
        if (NativePC && typeof NativePC === 'function') {
          const WrappedPC = function(cfg, constraints) {
            const nextCfg = cfg && typeof cfg === 'object' ? Object.assign({}, cfg) : {};
            nextCfg.iceTransportPolicy = 'relay';
            return new NativePC(nextCfg, constraints);
          };
          WrappedPC.prototype = NativePC.prototype;
          if (window.RTCPeerConnection) window.RTCPeerConnection = WrappedPC;
          if (window.webkitRTCPeerConnection) window.webkitRTCPeerConnection = WrappedPC;
        }
      }
      if (${applyDnt}) {
        try {
          Object.defineProperty(navigator, 'doNotTrack', { get: () => '1', configurable: true });
          Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true, configurable: true });
        } catch (_) {}
      }
      if (${applyReferrer}) {
        try {
          const origRefDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'referrer');
          const rawRef = origRefDesc && origRefDesc.get ? origRefDesc.get.call(document) : '';
          const sameEcoDesktop = (rh, ch) => {
            if (!rh || !ch) return false;
            if (rh === ch) return true;
            const gf = /(?:^|\\.)(google\\.[a-z.]{2,6}|googleapis\\.com|gstatic\\.com|youtube\\.com|youtu\\.be|googlevideo\\.com)$/i;
            if (gf.test(rh) && gf.test(ch)) return true;
            const mf = /(?:^|\\.)(microsoft\\.com|microsoftonline\\.com|live\\.com|office\\.com|office365\\.com|outlook\\.com|bing\\.com|azure\\.com|sharepoint\\.com|onedrive\\.com)$/i;
            if (mf.test(rh) && mf.test(ch)) return true;
            const metaF = /(?:^|\\.)(facebook\\.com|fb\\.com|fb\\.watch|fbcdn\\.net|fbsbx\\.com|messenger\\.com|instagram\\.com|cdninstagram\\.com)$/i;
            if (metaF.test(rh) && metaF.test(ch)) return true;
            return false;
          };
          if (rawRef) {
            const ru = new URL(rawRef);
            if (ru.origin !== window.location.origin && !sameEcoDesktop(ru.hostname.toLowerCase(), window.location.hostname.toLowerCase())) {
              Object.defineProperty(document, 'referrer', { get: () => ru.origin + '/', configurable: true });
            }
          }
          if (document.head && !document.querySelector('meta[name="referrer"]')) {
            const m = document.createElement('meta');
            m.name = 'referrer';
            m.content = 'strict-origin-when-cross-origin';
            document.head.appendChild(m);
          }
        } catch (_) {}
      }
      if (${applySensorBattery} && !window.__omarvioSensorBatterySpoofed) {
        window.__omarvioSensorBatterySpoofed = true;
        try {
          if (navigator && typeof navigator.getBattery === 'function') {
            navigator.getBattery = () => Promise.resolve({
              charging: true, chargingTime: 0, dischargingTime: Infinity, level: 0.87,
              addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; }
            });
          }
        } catch (_) {}
        ['Accelerometer','Gyroscope','LinearAccelerationSensor','Magnetometer','AmbientLightSensor','GravitySensor','AbsoluteOrientationSensor','RelativeOrientationSensor'].forEach((sn) => {
          try { if (window[sn]) { window[sn] = function() { throw new DOMException('Blocked by OMARVIO Sensor Shield', 'SecurityError'); }; } } catch (_) {}
        });
      }
      if (${applyUltrasonic} && !window.__omarvioUltrasonicBlocked) {
        window.__omarvioUltrasonicBlocked = true;
        try {
          if (window.OscillatorNode && OscillatorNode.prototype && OscillatorNode.prototype.start && !OscillatorNode.prototype.__omvUStart) {
            OscillatorNode.prototype.__omvUStart = true;
            const origUStart = OscillatorNode.prototype.start;
            OscillatorNode.prototype.start = function() {
              try {
                if (this.frequency && typeof this.frequency.value === 'number' && this.frequency.value >= 17500) {
                  this.frequency.value = 17400;
                }
              } catch (_) {}
              return origUStart.apply(this, arguments);
            };
          }
          if (window.AudioParam && AudioParam.prototype && !AudioParam.prototype.__omvUParam) {
            AudioParam.prototype.__omvUParam = true;
            ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'].forEach((fn) => {
              const origFn = AudioParam.prototype[fn];
              if (typeof origFn === 'function') {
                AudioParam.prototype[fn] = function(val, t) {
                  try {
                    if (this && typeof val === 'number' && val >= 17500 && this.maxValue >= 17500) {
                      val = 17400;
                    }
                  } catch (_) {}
                  return origFn.call(this, val, t);
                };
              }
            });
          }
          if (window.AudioNode && AudioNode.prototype && AudioNode.prototype.connect && !AudioNode.prototype.__omvUConn) {
            AudioNode.prototype.__omvUConn = true;
            const origUConn = AudioNode.prototype.connect;
            AudioNode.prototype.connect = function(dest) {
              try {
                if (dest && this.context && dest === this.context.destination && !this.__omvULp) {
                  if (!this.context.__omvULpNode && typeof this.context.createBiquadFilter === 'function') {
                    const lp = this.context.createBiquadFilter();
                    lp.type = 'lowpass';
                    lp.frequency.value = 17500;
                    lp.Q.value = 0.707;
                    lp.__omvULp = true;
                    this.context.__omvULpNode = lp;
                    origUConn.call(lp, dest);
                  }
                  if (this.context.__omvULpNode) {
                    return origUConn.call(this, this.context.__omvULpNode);
                  }
                }
              } catch (_) {}
              return origUConn.apply(this, arguments);
            };
          }
          const patchCtx = (Ctx) => {
            if (!Ctx || !Ctx.prototype || !Ctx.prototype.createOscillator || Ctx.prototype.__omvU) return;
            Ctx.prototype.__omvU = true;
            const origOsc = Ctx.prototype.createOscillator;
            Ctx.prototype.createOscillator = function() {
              const osc = origOsc.apply(this, arguments);
              try {
                const fp = osc.frequency;
                if (fp) {
                  const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(fp), 'value');
                  if (desc && desc.set && desc.get) {
                    Object.defineProperty(fp, 'value', {
                      get() { return desc.get.call(fp); },
                      set(v) { desc.set.call(fp, (typeof v === 'number' && v >= 17500) ? 17400 : v); },
                      configurable: true,
                    });
                  }
                }
              } catch (_) {}
              return osc;
            };
          };
          patchCtx(window.AudioContext);
          patchCtx(window.webkitAudioContext);
          patchCtx(window.OfflineAudioContext);
          patchCtx(window.webkitOfflineAudioContext);
        } catch (_) {}
      }
      if (${applyLocalNet} && !window.__omarvioLocalNetGuardInstalled) {
        window.__omarvioLocalNetGuardInstalled = true;
        const pageH = String((window.location && window.location.hostname) || '').toLowerCase();
        const isPriv = (h) => /^(localhost|0\\.0\\.0\\.0|::1|::)$|\\.(local|internal|lan|home|arpa)$|^(10\\.|127\\.|0\\.|192\\.168\\.|169\\.254\\.|172\\.(1[6-9]|2\\d|3[01])\\.|100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.)/i.test(String(h || '').replace(/^\\[|\\]$/g, ''));
        if (!isPriv(pageH)) {
          if (typeof window.fetch === 'function') {
            const origF = window.fetch.bind(window);
            window.fetch = (input, init) => {
              try {
                const u = typeof input === 'string' ? input : (input && input.url ? input.url : '');
                if (isPriv(new URL(u, window.location.href).hostname)) return Promise.reject(new Error('Blocked by OMARVIO Local Network Shield'));
              } catch (_) {}
              return origF(input, init);
            };
          }
          if (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype.open) {
            const origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function(m, u) {
              try { if (isPriv(new URL(String(u), window.location.href).hostname)) throw new Error('Blocked by OMARVIO Local Network Shield'); } catch (e) { if (e && e.message && e.message.includes('OMARVIO')) throw e; }
              return origOpen.apply(this, arguments);
            };
          }
          if (typeof window.WebSocket === 'function') {
            const NativeWS = window.WebSocket;
            const GuardedWS = function(url, protocols) {
              try {
                if (isPriv(new URL(String(url), window.location.href).hostname)) {
                  throw new DOMException('Blocked by OMARVIO Local Network Shield', 'SecurityError');
                }
              } catch (e) {
                if (e && e.message && e.message.includes('OMARVIO')) throw e;
              }
              return protocols !== undefined ? new NativeWS(url, protocols) : new NativeWS(url);
            };
            GuardedWS.prototype = NativeWS.prototype;
            GuardedWS.CONNECTING = NativeWS.CONNECTING;
            GuardedWS.OPEN = NativeWS.OPEN;
            GuardedWS.CLOSING = NativeWS.CLOSING;
            GuardedWS.CLOSED = NativeWS.CLOSED;
            window.WebSocket = GuardedWS;
          }
        }
      }
      if (${applyDeception} && !window.__omarvioActiveDeceptionInstalled) {
        window.__omarvioActiveDeceptionInstalled = true;
        const DECEPT_RE = /(?:google-analytics\\.com|googletagmanager\\.com|doubleclick\\.net|connect\\.facebook\\.net\\/signals|facebook\\.com\\/tr|hotjar\\.com|clarity\\.ms|mixpanel\\.com|segment\\.io|amplitude\\.com|sentry\\.io|taboola\\.com|outbrain\\.com|criteo\\.com|scorecardresearch\\.com)/i;
        const POISON = JSON.stringify({ ok: true, status: 'accepted', events: 0, synthetic: true });
        if (navigator && navigator.sendBeacon) {
          const origB = navigator.sendBeacon.bind(navigator);
          navigator.sendBeacon = (u, d) => (typeof u === 'string' && DECEPT_RE.test(u)) ? true : origB(u, d);
        }
        if (window.fetch) {
          const origDF = window.fetch.bind(window);
          window.fetch = (inp, init) => {
            try {
              const u = typeof inp === 'string' ? inp : (inp && inp.url ? inp.url : '');
              if (u && DECEPT_RE.test(u) && typeof Response !== 'undefined') {
                return Promise.resolve(new Response(POISON, { status: 200, headers: { 'Content-Type': 'application/json' } }));
              }
            } catch (_) {}
            return origDF(inp, init);
          };
        }
      }
      if (${applyJitter} && !window.__omarvioBehavioralJitterInstalled) {
        window.__omarvioBehavioralJitterInstalled = true;
        const h = String((window.location && window.location.hostname) || '').toLowerCase();
        if (!/(?:recaptcha|hcaptcha|challenges\\.cloudflare\\.com|turnstile)/i.test(h) && performance && performance.now) {
          const origPN = performance.now.bind(performance);
          const off = (Math.floor(Math.random() * 7) + 1) * 0.1;
          performance.now = () => Math.floor(origPN()) + off;
        }
      }
      if (${applyMetadata} && !window.__omarvioMetadataStripperActive) {
        window.__omarvioMetadataStripperActive = true;
        const readAscii = (u8, s, l) => {
          let out = '', e = Math.min(u8.length, s + l);
          for (let i = s; i < e; i++) out += String.fromCharCode(u8[i]);
          return out;
        };
        const stripJpegU8 = (input) => {
          if (!input || input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return { bytes: input, modified: false };
          const chunks = [input.subarray(0, 2)];
          let stripped = 0, offset = 2;
          while (offset < input.length) {
            while (offset < input.length && input[offset] !== 0xff) offset++;
            if (offset >= input.length) break;
            let mp = offset;
            while (mp < input.length && input[mp] === 0xff) mp++;
            if (mp >= input.length) { chunks.push(input.subarray(offset)); break; }
            const mk = input[mp], segStart = mp - 1;
            if (mk === 0xda || mk === 0xd9) { chunks.push(input.subarray(segStart)); break; }
            if ((mk >= 0xd0 && mk <= 0xd7) || mk === 0x01 || mk === 0x00) {
              chunks.push(input.subarray(segStart, mp + 1));
              offset = mp + 1;
              continue;
            }
            if (mp + 2 >= input.length) { chunks.push(input.subarray(segStart)); break; }
            const segLen = (input[mp + 1] << 8) | input[mp + 2];
            const segEnd = mp + 1 + segLen;
            if (segLen < 2 || segEnd > input.length) { chunks.push(input.subarray(segStart)); break; }
            const isIcc = mk === 0xe2 && segLen > 14 && readAscii(input, mp + 3, 11) === 'ICC_PROFILE';
            const kill = mk === 0xe1 || mk === 0xec || mk === 0xed || mk === 0xfe ||
              (mk >= 0xe3 && mk <= 0xef && mk !== 0xee) || (mk === 0xe2 && !isIcc);
            if (kill) stripped++;
            else chunks.push(input.subarray(segStart, segEnd));
            offset = segEnd;
          }
          if (!stripped) return { bytes: input, modified: false };
          let total = 0; for (const c of chunks) total += c.length;
          const out = new Uint8Array(total); let cur = 0;
          for (const c of chunks) { out.set(c, cur); cur += c.length; }
          return { bytes: out, modified: true };
        };
        const stripPngU8 = (input) => {
          if (!input || input.length < 16) return { bytes: input, modified: false };
          const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
          for (let s = 0; s < 8; s++) if (input[s] !== sig[s]) return { bytes: input, modified: false };
          const chunks = [input.subarray(0, 8)];
          let stripped = 0, off = 8;
          while (off + 12 <= input.length) {
            const len = (((input[off] << 24) >>> 0) + (input[off + 1] << 16) + (input[off + 2] << 8) + input[off + 3]);
            const t = readAscii(input, off + 4, 4);
            const tot = 12 + len;
            if (off + tot > input.length) { chunks.push(input.subarray(off)); break; }
            if (t === 'eXIf' || t === 'tEXt' || t === 'zTXt' || t === 'iTXt' || t === 'tIME' || t === 'caNv') stripped++;
            else chunks.push(input.subarray(off, off + tot));
            off += tot;
            if (t === 'IEND') break;
          }
          if (!stripped) return { bytes: input, modified: false };
          let total = 0; for (const c of chunks) total += c.length;
          const out = new Uint8Array(total); let cur = 0;
          for (const c of chunks) { out.set(c, cur); cur += c.length; }
          return { bytes: out, modified: true };
        };
        const stripFile = (file) => {
          if (!file || file.__omarvioExifStripped) return Promise.resolve(file);
          const mime = String(file.type || '').toLowerCase();
          const name = String(file.name || '').toLowerCase();
          const isJpg = mime === 'image/jpeg' || mime === 'image/jpg' || /\\.jpe?g$/i.test(name);
          const isPng = mime === 'image/png' || /\\.png$/i.test(name);
          const isWebp = mime === 'image/webp' || /\\.webp$/i.test(name);
          if ((isJpg || isPng) && typeof file.arrayBuffer === 'function') {
            return file.arrayBuffer().then((ab) => {
              const u8 = new Uint8Array(ab);
              const res = isJpg ? stripJpegU8(u8) : stripPngU8(u8);
              const out = new File([res.modified ? res.bytes : u8], file.name || 'image', {
                type: file.type || (isJpg ? 'image/jpeg' : 'image/png'),
                lastModified: 0,
              });
              try { Object.defineProperty(out, '__omarvioExifStripped', { value: true }); } catch (_) {}
              return out;
            }).catch(() => file);
          }
          if (!isWebp) return Promise.resolve(file);
          return new Promise((resolve) => {
            const u = URL.createObjectURL(file), im = new Image();
            im.onload = () => {
              try {
                const c = document.createElement('canvas'); c.width = im.naturalWidth || 1; c.height = im.naturalHeight || 1;
                const cx = c.getContext('2d');
                if (!cx) { URL.revokeObjectURL(u); return resolve(file); }
                cx.drawImage(im, 0, 0);
                c.toBlob((b) => {
                  URL.revokeObjectURL(u);
                  if (!b) return resolve(file);
                  const cf = new File([b], file.name, { type: 'image/webp', lastModified: 0 });
                  try { Object.defineProperty(cf, '__omarvioExifStripped', { value: true }); } catch (_) {}
                  resolve(cf);
                }, 'image/webp', 0.94);
              } catch (_) { URL.revokeObjectURL(u); resolve(file); }
            };
            im.onerror = () => { URL.revokeObjectURL(u); resolve(file); };
            im.src = u;
          });
        };
        document.addEventListener('change', (ev) => {
          const inp = ev && ev.target;
          if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return;
          if (inp.dataset && inp.dataset.omarvioCleanPass === '1') { delete inp.dataset.omarvioCleanPass; return; }
          if (!inp.files || !inp.files.length || typeof DataTransfer === 'undefined') return;
          if (!Array.from(inp.files).some((f) => /^image\\/(jpeg|jpg|png|webp)$/i.test(f.type || '') || /\\.(jpe?g|png|webp)$/i.test(f.name || ''))) return;
          ev.stopImmediatePropagation(); ev.preventDefault();
          Promise.all(Array.from(inp.files).map(stripFile)).then((cf) => {
            try {
              const dt = new DataTransfer(); cf.forEach((f) => { if (f) dt.items.add(f); });
              inp.dataset.omarvioCleanPass = '1'; inp.files = dt.files;
              inp.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (_) {}
          });
        }, true);
        if (typeof FileReader !== 'undefined' && FileReader.prototype) {
          ['readAsArrayBuffer', 'readAsDataURL'].forEach((m) => {
            const origR = FileReader.prototype[m];
            if (typeof origR !== 'function') return;
            FileReader.prototype[m] = function(blob) {
              if (blob && !blob.__omarvioExifStripped && (/^image\\/(jpeg|jpg|png)$/i.test(blob.type || '') || /\\.(jpe?g|png)$/i.test(blob.name || ''))) {
                stripFile(blob).then((c) => origR.call(this, c)).catch(() => origR.call(this, blob));
                return;
              }
              return origR.apply(this, arguments);
            };
          });
        }
      }
      if (${applyAntiAdblock} && !window.__omarvioAntiAdblockDefused) {
        window.__omarvioAntiAdblockDefused = true;
        try {
          const noop = () => {};
          const defuse = () => ({ onDetected: defuse, onNotDetected: (cb) => { if (typeof cb === 'function') try { cb(); } catch (_) {} return defuse(); }, on: defuse, check: () => false, emitEvent: noop, setOption: defuse });
          ['fuckAdBlock', 'blockAdBlock', 'sniffAdBlock', 'FuckAdBlock', 'BlockAdBlock'].forEach((k) => {
            try { Object.defineProperty(window, k, { get: defuse, set: noop, configurable: true }); } catch (_) {}
          });
          try { Object.defineProperty(window, 'canRunAds', { get: () => true, set: noop, configurable: true }); } catch (_) {}
          try { Object.defineProperty(window, 'isAdBlockActive', { get: () => false, set: noop, configurable: true }); } catch (_) {}
          try { Object.defineProperty(window, 'adBlockDetected', { get: () => false, set: noop, configurable: true }); } catch (_) {}
        } catch (_) {}
      }
      if (${applyPromptSanitizer} && !window.__omarvioPromptPixelSanitized) {
        window.__omarvioPromptPixelSanitized = true;
        setTimeout(() => {
          try {
            document.querySelectorAll('img').forEach((im) => {
              const w = Number(im.getAttribute('width') || -1), h = Number(im.getAttribute('height') || -1);
              if ((w >= 0 && w <= 1 && h >= 0 && h <= 1) || (im.complete && im.naturalWidth <= 1 && im.naturalHeight <= 1 && im.width <= 1 && im.height <= 1)) {
                im.parentNode && im.parentNode.removeChild(im);
              }
            });
            const injRe = /(ignore\\s+(?:all\\s+)?previous\\s+instructions|system\\s+prompt|jailbreak)/i;
            document.querySelectorAll('[hidden], [aria-hidden="true"]').forEach((el) => {
              if ((el.textContent || '').length > 16 && injRe.test(el.textContent || '')) el.textContent = '';
            });
          } catch (_) {}
        }, 450);
      }
      if (${applyPhishing} && !window.__omarvioBrandGuardInstalled) {
        window.__omarvioBrandGuardInstalled = true;
        const BRANDS = [
          { brand: 'bKash', re: /\\b(?:bkash\\s*(?:account|login|pin|otp|verify|wallet)|বিকাশ\\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\\b/i, titleRe: /\\b(?:bkash|বিকাশ)\\b/i, domains: ['bkash.com', 'bka.sh'] },
          { brand: 'Nagad', re: /\\b(?:nagad\\s*(?:account|login|pin|otp|verify|wallet)|নগদ\\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\\b/i, titleRe: /\\b(?:nagad|নগদ)\\b/i, domains: ['nagad.com.bd', 'mynagad.com'] },
          { brand: 'Rocket', re: /\\b(?:dutch-bangla.*(?:pin|login)|dbbl\\s*rocket|রকেট\\s*(?:পিন|একাউন্ট))\\b/i, domains: ['dutchbanglabank.com', 'dbbl.com.bd'] },
          { brand: 'PayPal', re: /\\b(?:log\\s*in\\s*(?:to|with)\\s*paypal|paypal\\s*(?:login|sign\\s*in|account|security|verify|wallet|re-?verify|পাসওয়ার্ড))\\b/i, titleRe: /\\bpaypal\\b/i, domains: ['paypal.com', 'paypal.me', 'paypalobjects.com', 'braintreepayments.com'], reHost: /(?:^|\\.)paypal\\.[a-z]{2,3}(?:\\.[a-z]{2})?$/i },
          { brand: 'Google', re: /\\b(?:google\\s+account|sign\\s+in.*google)\\b/i, domains: ['google.com', 'googleapis.com', 'gstatic.com', 'youtube.com'], reHost: /(?:^|\\.)google\\.[a-z.]{2,6}$/i },
          { brand: 'Microsoft', re: /\\b(?:microsoft\\s*(?:account|365)\\s*(?:sign\\s*in|login)|outlook\\s*sign\\s*in)\\b/i, domains: ['microsoft.com', 'live.com', 'office.com', 'office365.com', 'outlook.com', 'microsoftonline.com', 'bing.com', 'azure.com', 'sharepoint.com', 'onedrive.com'] },
          { brand: 'Facebook', re: /\\b(?:log\\s*in\\s*to\\s*facebook|facebook\\s*(?:login|account|security))\\b/i, domains: ['facebook.com', 'fb.com', 'messenger.com', 'meta.com'] },
          { brand: 'Apple', re: /\\b(?:apple\\s*id\\s*(?:sign\\s*in|login|locked)|icloud\\s*sign\\s*in)\\b/i, domains: ['apple.com', 'icloud.com'] },
          { brand: 'Binance', re: /\\bbinance\\s*(?:login|account|verify|wallet)\\b/i, titleRe: /\\bbinance\\b/i, domains: ['binance.com', 'binance.us'] }
        ];
        setTimeout(() => {
          try {
            if (document.getElementById('omarvio-phishing-banner')) return;
            const host = String((window.location && window.location.hostname) || '').toLowerCase();
            const pw = document.querySelector('input[type="password"], input[autocomplete*="one-time-code"], input[name*="pin" i], input[name*="otp" i]');
            if (!host || !pw) return;
            const titleAndHeads = (document.title || '') + ' ' + Array.prototype.slice.call(document.querySelectorAll('h1, h2, h3')).slice(0, 8).map((n) => n.textContent || '').join(' ');
            const formEl = pw.closest ? pw.closest('form') : null;
            const formTxt = formEl ? (formEl.innerText || '').slice(0, 1200) : (document.body ? (document.body.innerText || '').slice(0, 1600) : '');
            const txt = (titleAndHeads + ' ' + formTxt).slice(0, 3500);
            for (const b of BRANDS) {
              const isOfficial = (b.reHost && b.reHost.test(host)) || b.domains.some((d) => host === d || host.endsWith('.' + d));
              if (!isOfficial && (b.re.test(txt) || (b.titleRe && b.titleRe.test(titleAndHeads)))) {
                const bar = document.createElement('div');
                bar.id = 'omarvio-phishing-banner';
                bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#991b1b;color:#fff;padding:10px 14px;font:600 12px/1.4 system-ui,sans-serif;display:flex;align-items:center;justify-content:space-between;gap:10px;';
                const sp = document.createElement('span');
                sp.textContent = '⚠️ OMARVIO Anti-Phishing Shield: "' + host + '" uses "' + b.brand + '" branding on an unofficial domain.';
                const cb = document.createElement('button');
                cb.textContent = 'Dismiss';
                cb.style.cssText = 'background:#fff;color:#991b1b;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;';
                cb.onclick = () => bar.parentNode && bar.parentNode.removeChild(bar);
                bar.appendChild(sp); bar.appendChild(cb);
                (document.body || document.documentElement).appendChild(bar);
                return;
              }
            }
          } catch (_) {}
        }, 950);
      }
      if (${applyCookieRejecter} && !window.__omarvioCookieRejecterActive) {
        if (!/(?:^|\\.)(google\\.[a-z.]{2,6}|microsoft\\.com|live\\.com|microsoftonline\\.com|office\\.com|outlook\\.com|github\\.com)$/i.test((window.location && window.location.hostname) || '')) {
        window.__omarvioCookieRejecterActive = true;
        const SELS = [
          '#onetrust-reject-all-handler',
          'button[data-testid="reject-all"]',
          'button[aria-label*="Reject all" i]',
          'button[aria-label*="Decline all" i]',
          '.fc-cta-do-not-consent',
          '.qc-cmp2-summary-buttons button[mode="secondary"]',
          '[id*="cookie" i] button[class*="reject" i]',
          '[class*="cookie" i] button[class*="decline" i]'
        ];
        const sweep = () => {
          if (document.hidden) return;
          try {
            for (const s of SELS) {
              const btn = document.querySelector(s);
              if (btn && btn.offsetParent !== null) { btn.click(); return; }
            }
          } catch (_) {}
        };
        setTimeout(sweep, 700);
        setTimeout(sweep, 2200);
        }
      }
      if (${applyClipboardGuard} && !window.__omarvioClipboardGuardInstalled) {
        window.__omarvioClipboardGuardInstalled = true;
        try {
          if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
            const origRead = navigator.clipboard.readText.bind(navigator.clipboard);
            let lastPasteAt = 0;
            document.addEventListener('paste', () => { lastPasteAt = Date.now(); }, true);
            navigator.clipboard.readText = function() {
              if (Date.now() - lastPasteAt < 2500) return origRead();
              return Promise.reject(new DOMException('Blocked by OMARVIO Clipboard Shield', 'NotAllowedError'));
            };
          }
        } catch (_) {}
      }
      if (${applyAiEmotion} && !window.__omarvioAiEmotionShieldInstalled) {
        window.__omarvioAiEmotionShieldInstalled = true;
        try {
          ['hj','_hjSettings','clarity','FS','_fs_debug','heap','LogRocket','_mfq','smartlook','CE2'].forEach((k) => {
            if (!window[k]) try { Object.defineProperty(window, k, { value: function(){}, writable: false, configurable: true }); } catch (_) {}
          });
          if (!document.querySelector('meta[name="tdm-reservation"]')) {
            const target = document.head || document.documentElement;
            if (target) {
              const m = document.createElement('meta');
              m.name = 'tdm-reservation';
              m.content = '1';
              target.appendChild(m);
            }
          }
        } catch (_) {}
      }
      if (${applySupercookie} && !window.__omarvioSupercookieGuardInstalled) {
        window.__omarvioSupercookieGuardInstalled = true;
        try {
          const origCE = document.createElement.bind(document);
          document.createElement = function(t) {
            const el = origCE(t);
            if (String(t || '').toLowerCase() === 'link') {
              const oSet = el.setAttribute.bind(el);
              el.setAttribute = function(k, v) {
                if (String(k).toLowerCase() === 'href' && /favicon/i.test(String(el.rel || '')) && /\\?/.test(String(v || ''))) {
                  v = String(v).split('?')[0];
                }
                return oSet(k, v);
              };
            }
            return el;
          };
        } catch (_) {}
      }
      if (${applyStrictBlind} && !window.__omarvioStrictBlindInstalled) {
        window.__omarvioStrictBlindInstalled = true;
        try {
          const q = (v) => Math.round(v / 16) * 16;
          if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
            const origNow = performance.now.bind(performance);
            performance.now = () => q(origNow());
          }
          if (window.DeviceMotionEvent) {
            try { Object.defineProperty(window, 'DeviceMotionEvent', { get: () => undefined, configurable: true }); } catch (_) {}
          }
          if (window.DeviceOrientationEvent) {
            try { Object.defineProperty(window, 'DeviceOrientationEvent', { get: () => undefined, configurable: true }); } catch (_) {}
          }
        } catch (_) {}
      }
    } catch (_) {}
  })();`;
}

function getWindowBgHexDesktop() {
  if (themeMode === 'light') return '#f8fafc';
  if (themeMode === 'oled') return '#000000';
  return '#070913';
}

function applyThemeToShellAndViews() {
  try {
    nativeTheme.themeSource = themeMode === 'light' ? 'light' : 'dark';
  } catch (_) {}
  const bgHex = getWindowBgHexDesktop();
  if (mainWindow && !mainWindow.isDestroyed()) {
    try { mainWindow.setBackgroundColor(bgHex); } catch (_) {}
  }
  if (miniWindow && !miniWindow.isDestroyed()) {
    try { miniWindow.setBackgroundColor(bgHex); } catch (_) {}
  }
  for (const t of tabs) {
    if (t.view && !t.view.webContents.isDestroyed()) {
      applyLivePageScripts(t.view.webContents);
    }
  }
  if (splitView && !splitView.webContents.isDestroyed()) {
    applyLivePageScripts(splitView.webContents);
  }
}

function applyLivePageScripts(wc) {
  if (!wc || wc.isDestroyed()) return;
  const currentUrl = String(wc.getURL() || '').toLowerCase();
  const focusCss = buildDesktopFocusCss();
  const themeCss = buildDesktopThemeCss();
  const targetScheme = themeMode === 'light' ? 'light' : 'dark';
  const styleScript = `(() => {
    try {
      const targetScheme = ${JSON.stringify(targetScheme)};
      const prevScheme = window.__omarvioPreferredScheme;
      window.__omarvioPreferredScheme = targetScheme;
      if (!window.__omarvioMatchMediaPatched && typeof window.matchMedia === 'function') {
        window.__omarvioMatchMediaPatched = true;
        window.__omarvioThemeListeners = [];
        const origMM = window.matchMedia.bind(window);
        window.matchMedia = function(q) {
          const res = origMM(q);
          if (/prefers-color-scheme\\s*:\\s*(dark|light)/i.test(String(q || ''))) {
            const wantsDark = /dark/i.test(String(q));
            const proxy = {
              get matches() { return wantsDark ? window.__omarvioPreferredScheme !== 'light' : window.__omarvioPreferredScheme === 'light'; },
              media: String(q),
              onchange: null,
              addListener: function(fn) { if (typeof fn === 'function') window.__omarvioThemeListeners.push({ q: String(q), fn }); },
              removeListener: function(fn) { window.__omarvioThemeListeners = window.__omarvioThemeListeners.filter((x) => x.fn !== fn); },
              addEventListener: function(t, fn) { if (t === 'change' && typeof fn === 'function') window.__omarvioThemeListeners.push({ q: String(q), fn }); },
              removeEventListener: function(_t, fn) { window.__omarvioThemeListeners = window.__omarvioThemeListeners.filter((x) => x.fn !== fn); },
              dispatchEvent: function(ev) { return res.dispatchEvent(ev); },
            };
            return proxy;
          }
          return res;
        };
      } else if (prevScheme && prevScheme !== targetScheme && Array.isArray(window.__omarvioThemeListeners)) {
        window.__omarvioThemeListeners.forEach((item) => {
          try {
            const wantsDark = /dark/i.test(item.q);
            const matches = wantsDark ? targetScheme !== 'light' : targetScheme === 'light';
            item.fn({ matches, media: item.q });
          } catch (_) {}
        });
      }
      const host = document.head || document.documentElement;
      if (!host) return;
      let fEl = document.getElementById('omarvio-focus-night-css');
      const fCss = ${JSON.stringify(focusCss)};
      if (fCss) {
        if (!fEl) { fEl = document.createElement('style'); fEl.id = 'omarvio-focus-night-css'; host.appendChild(fEl); }
        if (fEl.textContent !== fCss) fEl.textContent = fCss;
      } else if (fEl && fEl.parentNode) {
        fEl.parentNode.removeChild(fEl);
      }
      let tEl = document.getElementById('omarvio-theme-style');
      const tCss = ${JSON.stringify(themeCss)};
      if (tCss) {
        if (!tEl) { tEl = document.createElement('style'); tEl.id = 'omarvio-theme-style'; host.appendChild(tEl); }
        if (tEl.textContent !== tCss) tEl.textContent = tCss;
      } else if (tEl && tEl.parentNode) {
        tEl.parentNode.removeChild(tEl);
      }
    } catch (_) {}
  })();`;
  wc.executeJavaScript(styleScript, true).catch(() => {});
  const runtimeJs = buildDesktopRuntimeShieldsScript(currentUrl);
  const siteCtrl = getSiteControlForUrlDesktop(currentUrl);
  const useCham = Boolean((chameleonEnabled || fingerprintShield) && siteCtrl.fingerprintResist && !shouldBypassChameleonDesktop(currentUrl));
  const chamJs = useCham ? buildChameleonFingerprintJsDesktop() : '';
  const frames = wc.mainFrame?.framesInSubtree;
  if (Array.isArray(frames) && frames.length > 0) {
    for (const frame of frames) {
      const fUrl = String(frame.url || '').toLowerCase();
      if (!fUrl || fUrl === 'about:blank' || fUrl.startsWith('http')) {
        frame.executeJavaScript(runtimeJs, true).catch(() => {});
        if (useCham && !shouldBypassChameleonDesktop(fUrl)) {
          frame.executeJavaScript(chamJs, true).catch(() => {});
        }
      }
    }
  } else {
    wc.executeJavaScript(runtimeJs, true).catch(() => {});
    if (useCham) {
      wc.executeJavaScript(chamJs, true).catch(() => {});
    }
  }
  if (adBlockEnabled && siteCtrl.blockTrackers && /youtube\.com|youtu\.be/i.test(currentUrl) && !/studio\.youtube\.com/i.test(currentUrl)) {
    const ytAdShieldDesktop = `(() => {
      try {
        if (!window.__omarvioYtAdShieldInstalled) {
          window.__omarvioYtAdShieldInstalled = true;
          const AD_KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
          const stripAdsObj = (obj) => {
            if (!obj || typeof obj !== 'object') return obj;
            try {
              for (const k of AD_KEYS) { if (Object.prototype.hasOwnProperty.call(obj, k)) delete obj[k]; }
              if (obj.playerResponse && typeof obj.playerResponse === 'object') stripAdsObj(obj.playerResponse);
            } catch (_) {}
            return obj;
          };
          try {
            let cachedPr = window.ytInitialPlayerResponse;
            if (cachedPr && typeof cachedPr === 'object') stripAdsObj(cachedPr);
            Object.defineProperty(window, 'ytInitialPlayerResponse', {
              configurable: true, enumerable: true,
              get: () => cachedPr,
              set: (val) => { if (val && typeof val === 'object') stripAdsObj(val); cachedPr = val; }
            });
          } catch (_) {}
          try {
            const origParse = JSON.parse;
            JSON.parse = function(text) {
              const res = origParse.apply(this, arguments);
              if (typeof text === 'string' && text.length > 40 && (text.includes('"adPlacements"') || text.includes('"playerAds"') || text.includes('"adSlots"'))) {
                stripAdsObj(res);
              }
              return res;
            };
          } catch (_) {}
          try {
            const origFetch = window.fetch;
            if (typeof origFetch === 'function') {
              window.fetch = function(input) {
                let reqUrl = '';
                try { reqUrl = typeof input === 'string' ? input : (input && input.url ? input.url : ''); } catch (_) {}
                if (!/\\/youtubei\\/v1\\/(?:player|next|browse|search)/i.test(reqUrl)) return origFetch.apply(this, arguments);
                return origFetch.apply(this, arguments).then((resp) => {
                  try {
                    if (!resp || !resp.ok || typeof resp.clone !== 'function') return resp;
                    const ct = String(resp.headers?.get?.('content-type') || '').toLowerCase();
                    if (!ct.includes('json')) return resp;
                    return resp.clone().json().then((data) => {
                      stripAdsObj(data);
                      const cleanHeaders = new Headers(resp.headers);
                      try { cleanHeaders.delete('content-length'); } catch (_) {}
                      try { cleanHeaders.delete('content-encoding'); } catch (_) {}
                      return new Response(JSON.stringify(data), { status: resp.status, statusText: resp.statusText, headers: cleanHeaders });
                    }).catch(() => resp);
                  } catch (_) { return resp; }
                });
              };
            }
          } catch (_) {}
        }
        if (!window.__omarvioAdSkipInstalled) {
          window.__omarvioAdSkipInstalled = true;
          window.__omarvioSavedMuteState = null;
          setInterval(() => {
            if (document.hidden) return;
            try {
              const player = document.querySelector('.html5-video-player');
              if (!player) return;
              const adActive = player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting');
              const video = player.querySelector('video.html5-main-video, video');
              if (adActive) {
                const sels = ['.ytp-ad-skip-button', '.ytp-ad-skip-button-modern', '.ytp-skip-ad-button', '.ytp-ad-skip-button-slot button', 'button[id^="skip-button"]', 'button[aria-label*="Skip ad" i]', '.ytp-ad-overlay-close-button'];
                for (const s of sels) {
                  const btn = player.querySelector(s) || document.querySelector(s);
                  if (btn && btn.offsetParent !== null && typeof btn.click === 'function') btn.click();
                }
                if (video) {
                  if (window.__omarvioSavedMuteState === null) window.__omarvioSavedMuteState = Boolean(video.muted);
                  if (!video.muted) video.muted = true;
                }
              } else if (video && window.__omarvioSavedMuteState !== null) {
                video.muted = Boolean(window.__omarvioSavedMuteState);
                window.__omarvioSavedMuteState = null;
              }
            } catch (_) {}
          }, 2000);
        }
      } catch (_) {}
    })();`;
    wc.executeJavaScript(ytAdShieldDesktop, true).catch(() => {});
  }
  if (/youtube\.com|youtu\.be|music\.youtube\.com|vimeo\.com|soundcloud\.com|twitch\.tv|facebook\.com|fb\.watch|spotify\.com/i.test(currentUrl)) {
    const mediaContinuityScript = `(() => {
      try {
        if (window.__omarvioMediaBgPatched) return;
        window.__omarvioMediaBgPatched = true;
        window.__omarvioLastPlayingMs = 0;
        window.__omarvioHadMediaDesktop = false;
        window.__omarvioUserPausedDesktop = false;
        const bindMediaFlags = (el) => {
          if (!el || el.__omBound) return;
          el.__omBound = true;
          el.addEventListener('playing', () => {
            window.__omarvioHadMediaDesktop = true;
            window.__omarvioUserPausedDesktop = false;
            window.__omarvioLastPlayingMs = Date.now();
          }, true);
          el.addEventListener('pause', () => {
            if (!el.ended) window.__omarvioUserPausedDesktop = true;
          }, true);
        };
        const origHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
        const origVis = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
        const origHasFocus = document.hasFocus ? document.hasFocus.bind(document) : () => true;
        const isMediaActive = () => {
          const els = document.querySelectorAll('video, audio');
          for (let i = 0; i < els.length; i++) {
            bindMediaFlags(els[i]);
            if (!els[i].paused && !els[i].ended) {
              window.__omarvioHadMediaDesktop = true;
              window.__omarvioUserPausedDesktop = false;
              window.__omarvioLastPlayingMs = Date.now();
              return true;
            }
          }
          // 15s grace window so YouTube Music / playlist track transitions never stutter in background
          if (window.__omarvioHadMediaDesktop && !window.__omarvioUserPausedDesktop && (Date.now() - (window.__omarvioLastPlayingMs || 0)) < 15000) {
            return true;
          }
          return false;
        };
        try { Object.defineProperty(document, 'hidden', { configurable: true, get: () => isMediaActive() ? false : (origHidden && origHidden.get ? origHidden.get.call(document) : false) }); } catch(_) {}
        try { Object.defineProperty(document, 'webkitHidden', { configurable: true, get: () => isMediaActive() ? false : (origHidden && origHidden.get ? origHidden.get.call(document) : false) }); } catch(_) {}
        try { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => isMediaActive() ? 'visible' : (origVis && origVis.get ? origVis.get.call(document) : 'visible') }); } catch(_) {}
        try { Object.defineProperty(document, 'webkitVisibilityState', { configurable: true, get: () => isMediaActive() ? 'visible' : (origVis && origVis.get ? origVis.get.call(document) : 'visible') }); } catch(_) {}
        try { document.hasFocus = () => isMediaActive() ? true : origHasFocus(); } catch(_) {}
        const blockVis = (e) => { if (isMediaActive()) { try { e.stopImmediatePropagation(); } catch(_) {} } };
        document.addEventListener('visibilitychange', blockVis, true);
        document.addEventListener('webkitvisibilitychange', blockVis, true);
        window.addEventListener('pagehide', blockVis, true);
      } catch (_) {}
    })();`;
    wc.executeJavaScript(mediaContinuityScript, true).catch(() => {});
  }
}

function normalizeDesktopDoHEndpoint(rawInput) {
  const cleaned = String(rawInput || '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('https://')) return cleaned;
  if (cleaned.startsWith('http://')) return '';
  const hostOnly = cleaned.replace(/^tls:\/\//i, '').replace(/\/+$/, '');
  const lower = hostOnly.toLowerCase();
  if (lower === 'one.one.one.one' || lower === '1.1.1.1') return 'https://cloudflare-dns.com/dns-query';
  if (lower === 'security.cloudflare-dns.com') return 'https://security.cloudflare-dns.com/dns-query';
  if (lower === 'family.cloudflare-dns.com') return 'https://family.cloudflare-dns.com/dns-query';
  if (lower === 'dns.adguard-dns.com' || lower === 'dns.adguard.com') return 'https://dns.adguard-dns.com/dns-query';
  if (lower === 'family.adguard-dns.com') return 'https://family.adguard-dns.com/dns-query';
  if (lower === 'dns.quad9.net') return 'https://dns.quad9.net/dns-query';
  return hostOnly.includes('/') ? `https://${hostOnly}` : `https://${hostOnly}/dns-query`;
}

function applyDoHConfig(provider) {
  const rawStr = String(provider || 'system').trim();
  const lower = rawStr.toLowerCase();
  doHProvider = rawStr || 'system';
  try {
    if (lower.startsWith('custom|')) {
      const customTarget = normalizeDesktopDoHEndpoint(rawStr.slice(7));
      if (customTarget) {
        app.configureHostResolver({
          secureDnsMode: 'secure',
          secureDnsServers: [customTarget],
        });
      } else {
        app.configureHostResolver({ secureDnsMode: 'off', secureDnsServers: [] });
      }
    } else if (lower === 'cloudflare') {
      app.configureHostResolver({
        secureDnsMode: 'secure',
        secureDnsServers: ['https://cloudflare-dns.com/dns-query'],
      });
    } else if (lower === 'quad9') {
      app.configureHostResolver({
        secureDnsMode: 'secure',
        secureDnsServers: ['https://dns.quad9.net/dns-query'],
      });
    } else if (lower === 'adguard') {
      app.configureHostResolver({
        secureDnsMode: 'secure',
        secureDnsServers: ['https://dns.adguard-dns.com/dns-query'],
      });
    } else if (lower.startsWith('https://')) {
      app.configureHostResolver({
        secureDnsMode: 'secure',
        secureDnsServers: [rawStr],
      });
    } else {
      app.configureHostResolver({ secureDnsMode: 'off', secureDnsServers: [] });
    }
  } catch (_) {}
}

function hostMatchesSet(hostname, set) {
  let current = (hostname || '').toLowerCase();
  while (current) {
    if (set.has(current)) return true;
    const dot = current.indexOf('.');
    if (dot === -1) break;
    current = current.slice(dot + 1);
  }
  return false;
}

function getSettingsFilePath() {
  return path.join(app.getPath('userData'), 'omarvio-settings.json');
}

function loadDesktopSettings() {
  try {
    const p = getSettingsFilePath();
    if (!fs.existsSync(p)) {
      nativeTheme.themeSource = themeMode === 'light' ? 'light' : 'dark';
      return;
    }
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (typeof raw.adBlockEnabled === 'boolean') adBlockEnabled = raw.adBlockEnabled;
    if (typeof raw.httpsOnlyEnabled === 'boolean') httpsOnlyEnabled = raw.httpsOnlyEnabled;
    if (typeof raw.doNotTrackEnabled === 'boolean') doNotTrackEnabled = raw.doNotTrackEnabled;
    if (typeof raw.stripReferrer === 'boolean') stripReferrer = raw.stripReferrer;
    if (typeof raw.webrtcShield === 'boolean') webrtcShield = raw.webrtcShield;
    if (typeof raw.cookieRejecter === 'boolean') cookieRejecter = raw.cookieRejecter;
    if (typeof raw.fingerprintShield === 'boolean') fingerprintShield = raw.fingerprintShield;
    if (typeof raw.localNetworkShield === 'boolean') localNetworkShield = raw.localNetworkShield;
    if (typeof raw.cnameShield === 'boolean') cnameShield = raw.cnameShield;
    if (typeof raw.sensorBatterySpoof === 'boolean') sensorBatterySpoof = raw.sensorBatterySpoof;
    if (typeof raw.ultrasonicBlock === 'boolean') ultrasonicBlock = raw.ultrasonicBlock;
    if (typeof raw.metadataStripper === 'boolean') metadataStripper = raw.metadataStripper;
    if (typeof raw.promptSanitizer === 'boolean') promptSanitizer = raw.promptSanitizer;
    if (typeof raw.brandPhishingGuard === 'boolean') brandPhishingGuard = raw.brandPhishingGuard;
    if (typeof raw.activeDeception === 'boolean') activeDeception = raw.activeDeception;
    if (typeof raw.behavioralJitter === 'boolean') behavioralJitter = raw.behavioralJitter;
    if (typeof raw.decoyTraffic === 'boolean') decoyTraffic = raw.decoyTraffic;
    if (typeof raw.antiAdblockDefuser === 'boolean') antiAdblockDefuser = raw.antiAdblockDefuser;
    if (typeof raw.bounceTrackingEviction === 'boolean') bounceTrackingEviction = raw.bounceTrackingEviction;
    if (typeof raw.offscreenWebglShield === 'boolean') offscreenWebglShield = raw.offscreenWebglShield;
    if (typeof raw.hardwareScreenNorm === 'boolean') hardwareScreenNorm = raw.hardwareScreenNorm;
    if (typeof raw.v247StoragePartitioning === 'boolean') v247StoragePartitioning = raw.v247StoragePartitioning;
    if (typeof raw.v247SupercookieGuard === 'boolean') v247SupercookieGuard = raw.v247SupercookieGuard;
    if (typeof raw.v247EtagEviction === 'boolean') v247EtagEviction = raw.v247EtagEviction;
    if (typeof raw.v247DownloadOriginGuard === 'boolean') v247DownloadOriginGuard = raw.v247DownloadOriginGuard;
    if (typeof raw.v247ClipboardAutoClear === 'boolean') v247ClipboardAutoClear = raw.v247ClipboardAutoClear;
    if (typeof raw.v247PermissionFirewall === 'boolean') v247PermissionFirewall = raw.v247PermissionFirewall;
    if (typeof raw.v247TlsChangeWarning === 'boolean') v247TlsChangeWarning = raw.v247TlsChangeWarning;
    if (typeof raw.v247AntiLlmEmotionShield === 'boolean') v247AntiLlmEmotionShield = raw.v247AntiLlmEmotionShield;
    if (typeof raw.v247StrictBlindMode === 'boolean') v247StrictBlindMode = raw.v247StrictBlindMode;
    if (typeof raw.activeDesktopPersona === 'string' && Object.prototype.hasOwnProperty.call(V247_PERSONA_PARTITIONS, raw.activeDesktopPersona)) {
      activeDesktopPersona = raw.activeDesktopPersona;
    }
    if (typeof raw.energySaverEnabled === 'boolean') energySaverEnabled = raw.energySaverEnabled;
    if (typeof raw.slowNetLiteEnabled === 'boolean') slowNetLiteEnabled = raw.slowNetLiteEnabled;
    if (typeof raw.gpuAccelerationEnabled === 'boolean') gpuAccelerationEnabled = raw.gpuAccelerationEnabled;
    if (raw.siteControlsMap && typeof raw.siteControlsMap === 'object' && !Array.isArray(raw.siteControlsMap)) {
      siteControlsMap = raw.siteControlsMap;
    }
    if (typeof raw.chameleonEnabled === 'boolean') chameleonEnabled = raw.chameleonEnabled;
    if (raw.themeMode === 'light' || raw.themeMode === 'dark' || raw.themeMode === 'oled') {
      themeMode = raw.themeMode;
    }
    if (typeof raw.nightFilterEnabled === 'boolean') nightFilterEnabled = raw.nightFilterEnabled;
    if (typeof raw.nightWarmth === 'number') nightWarmth = raw.nightWarmth;
    if (typeof raw.doHProvider === 'string') {
      doHProvider = raw.doHProvider;
      applyDoHConfig(doHProvider);
    }
    if (raw.focusConfig && typeof raw.focusConfig === 'object') {
      focusConfig = { ...focusConfig, ...raw.focusConfig };
    }
    if (typeof raw.dismissedDesktopUpdateVersion === 'string') {
      dismissedDesktopUpdateVersion = raw.dismissedDesktopUpdateVersion;
    }
    nativeTheme.themeSource = themeMode === 'light' ? 'light' : 'dark';
    syncDesktopDecoyScheduler();
  } catch (_) {}
}

function saveDesktopSettings() {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(
      getSettingsFilePath(),
      JSON.stringify(
        {
          adBlockEnabled,
          httpsOnlyEnabled,
          doNotTrackEnabled,
          stripReferrer,
          webrtcShield,
          cookieRejecter,
          fingerprintShield,
          localNetworkShield,
          cnameShield,
          sensorBatterySpoof,
          ultrasonicBlock,
          metadataStripper,
          promptSanitizer,
          brandPhishingGuard,
          activeDeception,
          behavioralJitter,
          decoyTraffic,
          antiAdblockDefuser,
          bounceTrackingEviction,
          offscreenWebglShield,
          hardwareScreenNorm,
          v247StoragePartitioning,
          v247SupercookieGuard,
          v247EtagEviction,
          v247DownloadOriginGuard,
          v247ClipboardAutoClear,
          v247PermissionFirewall,
          v247TlsChangeWarning,
          v247AntiLlmEmotionShield,
          v247StrictBlindMode,
          activeDesktopPersona,
          energySaverEnabled,
          slowNetLiteEnabled,
          gpuAccelerationEnabled,
          siteControlsMap,
          chameleonEnabled,
          themeMode,
          nightFilterEnabled,
          nightWarmth,
          doHProvider,
          focusConfig,
          dismissedDesktopUpdateVersion,
        },
        null,
        2
      )
    );
  } catch (_) {}
}

function syncDesktopDecoyScheduler() {
  if (decoyTimerHandle) {
    clearTimeout(decoyTimerHandle);
    decoyTimerHandle = null;
  }
  if (!decoyTraffic || energySaverEnabled) return;
  const DECOY_URLS = [
    'https://www.wikipedia.org/favicon.ico',
    'https://www.iana.org/favicon.ico',
    'https://example.com/',
    'https://www.rfc-editor.org/favicon.ico',
  ];
  const schedule = () => {
    const delayMs = 28000 + Math.floor(Math.random() * 52000);
    decoyTimerHandle = setTimeout(() => {
      if (!decoyTraffic || energySaverEnabled) return;
      const target = DECOY_URLS[Math.floor(Math.random() * DECOY_URLS.length)];
      fetch(target, { method: 'HEAD' }).catch(() => {});
      schedule();
    }, delayMs);
    if (decoyTimerHandle.unref) decoyTimerHandle.unref();
  };
  schedule();
}

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va !== vb) return va > vb ? 1 : -1;
  }
  return 0;
}

function hasVisibleUpdateBanner() {
  return Boolean(
    availableDesktopUpdate &&
      compareSemver(availableDesktopUpdate.version, CURRENT_DESKTOP_VERSION) > 0 &&
      availableDesktopUpdate.version !== dismissedDesktopUpdateVersion
  );
}

function getEffectiveToolbarHeight() {
  if (measuredToolbarHeight > 0) {
    return measuredToolbarHeight;
  }
  const base = hasUnifiedUi() ? UNIFIED_TOOLBAR_HEIGHT : TOOLBAR_HEIGHT;
  return base + (hasVisibleUpdateBanner() ? UPDATE_BAR_HEIGHT : 0);
}

async function checkDesktopUpdate() {
  const urls = [`${DESKTOP_RELEASE_MANIFEST_URL}?t=${Date.now()}`, `${DESKTOP_RELEASE_FALLBACK_URL}?t=${Date.now()}`];
  for (const endpoint of urls) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch(endpoint, { signal: ctrl.signal, headers: { 'Cache-Control': 'no-cache' } });
      clearTimeout(t);
      if (!res.ok) continue;
      const manifest = await res.json();
      const remoteVer = String(manifest?.version || '').trim();
      if (!remoteVer) continue;

      if (compareSemver(remoteVer, CURRENT_DESKTOP_VERSION) > 0) {
        let downloadUrl = String(manifest.releaseUrl || '');
        if (process.platform === 'win32' && manifest.windowsUrl) downloadUrl = String(manifest.windowsUrl);
        else if (process.platform === 'linux' && manifest.linuxAppImageUrl) downloadUrl = String(manifest.linuxAppImageUrl);
        availableDesktopUpdate = {
          version: remoteVer,
          currentVersion: CURRENT_DESKTOP_VERSION,
          downloadUrl: downloadUrl || `https://github.com/${PUBLIC_DESKTOP_REPO}/releases/latest`,
          releaseUrl: String(manifest.releaseUrl || `https://github.com/${PUBLIC_DESKTOP_REPO}/releases/latest`),
        };
      } else {
        // Already on latest or newer version -> auto-dismiss any old update banner
        availableDesktopUpdate = null;
        if (dismissedDesktopUpdateVersion && compareSemver(remoteVer, dismissedDesktopUpdateVersion) >= 0) {
          dismissedDesktopUpdateVersion = '';
          saveDesktopSettings();
        }
      }
      layoutViews();
      broadcastState();
      return availableDesktopUpdate;
    } catch (_) {}
  }
  return null;
}

function isSkippableHistoryUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return true;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (lower === 'about:blank' || lower.startsWith('data:text/html') || lower.startsWith('javascript:')) {
    return true;
  }
  if (lower.includes('/url?q=') || lower.includes('/url?url=')) return true;
  if (lower.includes('duckduckgo.com/l/?') || lower.includes('duckduckgo.com/y.js') || lower.includes('uddg=')) {
    return true;
  }
  if (lower.includes('bing.com/ck/a') || lower.includes('bing.com/aclick')) return true;
  if (lower.includes('facebook.com/l.php') || lower.includes('facebook.com/flx/warn')) return true;
  if (lower.includes('google.com/httpservice/retry')) return true;
  return false;
}

function canWcGoForward(wc) {
  if (!wc || wc.isDestroyed()) return false;
  const nh = wc.navigationHistory;
  if (!nh) return false;
  try {
    const entries = nh.getAllEntries();
    const idx = nh.getActiveIndex();
    if (Array.isArray(entries)) {
      for (let i = idx + 1; i < entries.length; i++) {
        if (!isSkippableHistoryUrl(entries[i]?.url)) return true;
      }
      return false;
    }
  } catch (_) {}
  return nh.canGoForward();
}

function navigateWcBack(wc) {
  if (!wc || wc.isDestroyed()) return false;
  const nh = wc.navigationHistory;
  if (!nh) return false;
  try {
    const entries = nh.getAllEntries();
    const idx = nh.getActiveIndex();
    if (Array.isArray(entries) && idx > 0) {
      let targetIdx = idx - 1;
      while (targetIdx >= 0) {
        if (!isSkippableHistoryUrl(entries[targetIdx]?.url)) {
          nh.goToIndex(targetIdx);
          return true;
        }
        targetIdx--;
      }
      return false;
    }
  } catch (_) {}
  if (nh.canGoBack()) {
    nh.goBack();
    return true;
  }
  return false;
}

function navigateWcForward(wc) {
  if (!wc || wc.isDestroyed()) return false;
  const nh = wc.navigationHistory;
  if (!nh) return false;
  try {
    const entries = nh.getAllEntries();
    const idx = nh.getActiveIndex();
    if (Array.isArray(entries) && idx >= 0 && idx < entries.length - 1) {
      let targetIdx = idx + 1;
      while (targetIdx < entries.length) {
        if (!isSkippableHistoryUrl(entries[targetIdx]?.url)) {
          nh.goToIndex(targetIdx);
          return true;
        }
        targetIdx++;
      }
      return false;
    }
  } catch (_) {}
  if (nh.canGoForward()) {
    nh.goForward();
    return true;
  }
  return false;
}

function unwrapRedirectUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('google.') && parsed.pathname === '/url') {
      const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if (host.includes('duckduckgo.com') && parsed.searchParams.has('uddg')) {
      const target = parsed.searchParams.get('uddg');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if ((host === 'facebook.com' || host.endsWith('.facebook.com') || host === 'l.instagram.com') && (parsed.pathname.includes('l.php') || parsed.pathname.includes('/flx/warn/') || host === 'l.instagram.com')) {
      const target = parsed.searchParams.get('u');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if ((host === 'youtube.com' || host.endsWith('.youtube.com')) && parsed.pathname.startsWith('/redirect')) {
      const target = parsed.searchParams.get('q');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if ((host === 'bing.com' || host.endsWith('.bing.com')) && parsed.pathname.startsWith('/ck/a')) {
      const uVal = parsed.searchParams.get('u');
      if (uVal && uVal.startsWith('a1')) {
        const b64 = uVal.slice(2).replace(/-/g, '+').replace(/_/g, '/');
        const decoded = Buffer.from(b64, 'base64').toString('utf8');
        if (/^https?:\/\//i.test(decoded)) return decoded;
      }
    }
  } catch (_) {}
  return rawUrl;
}

function normalizeNavigationInput(rawInput, engineBase = OMARVIO_SMART_SEARCH_BASE) {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';
  if (/^search:omarvio:/i.test(trimmed)) {
    const q = decodeURIComponent(trimmed.slice('search:omarvio:'.length));
    return `${OMARVIO_SMART_SEARCH_BASE}${encodeURIComponent(q)}`;
  }
  if (/^https?:\/\//i.test(trimmed)) return unwrapRedirectUrl(trimmed);
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `${engineBase}${encodeURIComponent(trimmed)}`;
}

function broadcastState() {
  if (!chromeShellView || chromeShellView.webContents.isDestroyed()) return;
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  const activeHasUrl = Boolean(activeTab?.url);

  chromeShellView.webContents.send('desktop:state', {
    tabs: tabs.map((t) => ({
      id: t.id,
      title: t.title || 'New Tab',
      url: t.url || '',
      isSleeping: t.isSleeping,
      isIncognito: t.isIncognito,
      isSandboxed: Boolean(t.isSandboxed),
    })),
    activeTabId,
    activeUrl: activeTab?.url || '',
    canGoBack: wc ? (wc.navigationHistory.canGoBack() || activeHasUrl) : activeHasUrl,
    canGoForward: wc ? canWcGoForward(wc) : false,
    adBlockEnabled,
    httpsOnlyEnabled,
    doNotTrackEnabled,
    stripReferrer,
    webrtcShield,
    cookieRejecter,
    fingerprintShield,
    localNetworkShield,
    cnameShield,
    sensorBatterySpoof,
    ultrasonicBlock,
    metadataStripper,
    promptSanitizer,
    brandPhishingGuard,
    activeDeception,
    behavioralJitter,
    decoyTraffic,
    antiAdblockDefuser,
    bounceTrackingEviction,
    offscreenWebglShield,
    hardwareScreenNorm,
    themeMode,
    energySaverEnabled,
    slowNetLiteEnabled,
    gpuAccelerationEnabled,
    blockedCount,
    splitScreenUrl: splitScreenUrl || '',
    currentDesktopVersion: CURRENT_DESKTOP_VERSION,
    desktopUpdate: hasVisibleUpdateBanner() ? availableDesktopUpdate : null,
  });
}

function layoutViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [width, height] = mainWindow.getContentSize();
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const showWeb = Boolean(activeTab && activeTab.url);
  const expandChrome = !showWeb || isChromeExpanded;
  const barHeight = getEffectiveToolbarHeight();
  const hasSplit = Boolean(showWeb && !isChromeExpanded && splitScreenUrl && splitView);
  const primaryWidth = hasSplit ? Math.floor(width / 2) : width;

  if (chromeShellView) {
    chromeShellView.setBounds({
      x: 0,
      y: 0,
      width,
      height: expandChrome ? height : barHeight,
    });
  }

  for (const t of tabs) {
    if (!t.view) continue;
    const isVisible = showWeb && !isChromeExpanded && t.id === activeTabId;
    t.view.setVisible(isVisible);
    if (isVisible) {
      t.view.setBounds({
        x: 0,
        y: barHeight,
        width: primaryWidth,
        height: Math.max(0, height - barHeight),
      });
    }
  }

  if (splitView) {
    splitView.setVisible(hasSplit);
    if (hasSplit) {
      splitView.setBounds({
        x: primaryWidth,
        y: barHeight,
        width: Math.max(0, width - primaryWidth),
        height: Math.max(0, height - barHeight),
      });
    }
  }
}

function destroyViewForTab(tab) {
  if (tab.view && mainWindow && !mainWindow.isDestroyed()) {
    try {
      webContentsTabMap.delete(tab.view.webContents.id);
      mainWindow.contentView.removeChildView(tab.view);
      tab.view.webContents.close({ waitForBeforeUnload: false });
    } catch (_) {}
  }
  tab.view = null;
}

function enforcePoolBudget() {
  const limit = energySaverEnabled ? 1 : MAX_ACTIVE_VIEWS;
  const liveTabs = tabs.filter((t) => t.view && t.id !== activeTabId);
  while (liveTabs.length + (tabs.find((t) => t.id === activeTabId)?.view ? 1 : 0) > limit) {
    const victim = liveTabs.shift();
    if (!victim) break;
    destroyViewForTab(victim);
    if (energySaverEnabled && victim.url) {
      victim.isSleeping = true;
    }
  }
}

function ensureViewForTab(tab) {
  if (tab.view && !tab.view.webContents.isDestroyed()) return tab.view;
  const partition = tab.isSandboxed
    ? `sandbox-${tab.id}`
    : tab.isIncognito
      ? `incognito-${tab.id}`
      : (v247StoragePartitioning
          ? (V247_PERSONA_PARTITIONS[activeDesktopPersona] || 'persist:omarvio-default')
          : 'persist:omarvio-default');
  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      partition,
    },
  });

  mainWindow.contentView.addChildView(view);
  tab.view = view;
  tab.isSleeping = false;

  const wc = view.webContents;
  try {
    const chromeVer = (process.versions && process.versions.chrome) ? String(process.versions.chrome) : '134.0.0.0';
    const cleanUa = String(app.userAgentFallback || wc.getUserAgent() || '')
      .replace(/Chrome\/\d+(?:\.\d+){1,3}/i, `Chrome/${chromeVer}`)
      .replace(/\s*Electron\/[^\s]+/gi, '')
      .replace(/\s*omarvio[^\s]*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleanUa) wc.setUserAgent(cleanUa);
  } catch (_) {}
  webContentsTabMap.set(wc.id, tab.id);
  attachNetworkShieldsToSession(wc.session);
  attachDownloadGuardToSession(wc.session);
  if (tab.isSandboxed) {
    try {
      wc.session.setPermissionRequestHandler((_wc, _perm, callback) => callback(false));
      wc.session.setPermissionCheckHandler(() => false);
    } catch (_) {}
  } else {
    attachMediaPermissionsToSession(wc.session);
  }

  wc.on('page-title-updated', (_e, title) => {
    tab.title = title || tab.url || 'Webpage';
    broadcastState();
  });
  wc.on('did-start-navigation', (_e, navUrl, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace && String(navUrl || '').startsWith('http')) {
      tabTrackerReports.delete(tab.id);
    }
  });
  wc.on('did-navigate', (_e, navUrl) => {
    if (!String(navUrl || '').startsWith('data:text/html')) {
      tab.url = navUrl;
    }
    broadcastState();
  });
  wc.on('did-navigate-in-page', (_e, navUrl) => {
    if (!String(navUrl || '').startsWith('data:text/html')) {
      tab.url = navUrl;
    }
    broadcastState();
  });
  wc.on('dom-ready', () => {
    applyLivePageScripts(wc);
  });
  wc.on('did-frame-navigate', () => {
    applyLivePageScripts(wc);
  });
  wc.on('did-finish-load', () => {
    pendingHttpsUpgrades.delete(wc.id);
    applyLivePageScripts(wc);
  });
  wc.on('did-fail-load', async (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3 || String(validatedURL || '').startsWith('data:')) return;
    const upgrade = pendingHttpsUpgrades.get(wc.id);
    if (
      upgrade &&
      upgrade.httpsUrl === validatedURL &&
      errorCode <= -100 &&
      errorCode >= -299 &&
      mainWindow &&
      !mainWindow.isDestroyed()
    ) {
      pendingHttpsUpgrades.delete(wc.id);
      try {
        const res = await dialog.showMessageBox(mainWindow, {
          type: 'warning',
          title: 'HTTPS-Only Shield',
          message: `${upgrade.host} does not support secure HTTPS (${errorDescription || errorCode}).`,
          detail: 'Continue loading this site over unencrypted HTTP?',
          buttons: ['Continue via HTTP', 'Go Back'],
          defaultId: 1,
          cancelId: 1,
        });
        if (res.response === 0 && !wc.isDestroyed()) {
          allowedHttpHosts.add(upgrade.host);
          wc.loadURL(upgrade.httpUrl);
          return;
        }
      } catch (_) {}
    }

    if (!wc.isDestroyed()) {
      const safeTarget = String(validatedURL || tab.url || '').trim();
      const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
      const isDark = themeMode !== 'light';
      const bg = themeMode === 'oled' ? '#000000' : isDark ? '#070b16' : '#f8fafc';
      const card = isDark ? '#0f172a' : '#ffffff';
      const text = isDark ? '#e2e8f0' : '#0f172a';
      const muted = isDark ? '#94a3b8' : '#475569';
      const border = isDark ? '#1e293b' : '#cbd5e1';
      const retryUrlLiteral = JSON.stringify(safeTarget);
      const errHtml = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connection Recovery</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:${bg};color:${text};font-family:system-ui,-apple-system,sans-serif;text-align:center}.card{max-width:460px;width:100%;background:${card};border:1px solid ${border};border-radius:20px;padding:26px}h2{margin:0 0 8px;font-size:18px}p{margin:0 0 14px;font-size:13px;color:${muted};line-height:1.55}.url{font-family:monospace;font-size:11px;color:#38bdf8;word-break:break-all;background:rgba(56,189,248,0.08);border:1px solid ${border};padding:8px 12px;border-radius:10px;margin-bottom:16px}.btn{display:inline-block;padding:10px 18px;border-radius:10px;border:none;font-weight:700;font-size:13px;cursor:pointer;background:#06b6d4;color:#04101e}</style></head><body><div class="card"><h2>পেজ লোড হতে পারেনি</h2><p>${esc(errorDescription || 'Network error')} (${errorCode})</p><div class="url">${esc(safeTarget)}</div><button class="btn" onclick="location.replace(${esc(retryUrlLiteral)})">পুনরায় চেষ্টা করুন</button></div></body></html>`;
      wc.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(errHtml)}`).catch(() => {});
    }
  });
  wc.on('found-in-page', (_event, result) => {
    if (chromeShellView && !chromeShellView.webContents.isDestroyed()) {
      chromeShellView.webContents.send('desktop:find-result', {
        activeMatchOrdinal: Number(result?.activeMatchOrdinal || 0),
        matches: Number(result?.matches || 0),
        finalUpdate: Boolean(result?.finalUpdate),
      });
    }
  });
  wc.on('before-input-event', (_event, input) => {
    if (input.type !== 'keyDown') return;
    if ((input.alt && input.key === 'ArrowLeft') || input.key === 'BrowserBack') {
      if (!navigateWcBack(wc)) goActiveTabHome();
      else broadcastState();
    } else if ((input.alt && input.key === 'ArrowRight') || input.key === 'BrowserForward') {
      if (navigateWcForward(wc)) broadcastState();
    } else if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
      wc.reload();
    }
  });
  wc.setWindowOpenHandler(({ url, disposition }) => {
    const cleanTarget = unwrapRedirectUrl(url || '');
    const isOAuthPopup = (() => {
      if (!cleanTarget || !/^https:\/\//i.test(cleanTarget)) return false;
      try {
        const u = new URL(cleanTarget);
        const h = u.hostname.toLowerCase();
        const p = u.pathname.toLowerCase();
        return h === 'accounts.google.com' ||
          h === 'accounts.youtube.com' ||
          h.endsWith('.firebaseapp.com') ||
          h.endsWith('.web.app') ||
          h === 'login.microsoftonline.com' ||
          h === 'login.live.com' ||
          h === 'appleid.apple.com' ||
          (h === 'github.com' && p.startsWith('/login')) ||
          ((h === 'facebook.com' || h.endsWith('.facebook.com')) && p.includes('/dialog/')) ||
          p.includes('/oauth') ||
          p.includes('/signin') ||
          (disposition === 'new-window' && isGoogleEcoHostDesktop(h));
      } catch (_) {
        return false;
      }
    })();
    if (isOAuthPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          webPreferences: {
            partition: tab.isIncognito ? 'incognito' : 'persist:omarvio',
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
          },
        },
      };
    }
    const siteCtrl = getSiteControlForUrlDesktop(tab.url || url);
    if (siteCtrl.blockPopups && (!url || url === 'about:blank' || disposition === 'new-window')) {
      return { action: 'deny' };
    }
    if (url) openNewTab(cleanTarget, tab.isIncognito, { isSandboxed: tab.isSandboxed });
    return { action: 'deny' };
  });

  wc.on('render-process-gone', (_event, details) => {
    const reason = String(details?.reason || 'crashed');
    if (reason === 'clean-exit') return;
    const savedUrl = String(tab.url || '').trim();
    destroyViewForTab(tab);
    if (savedUrl && !savedUrl.startsWith('data:') && mainWindow && !mainWindow.isDestroyed()) {
      const now = Date.now();
      const recentRetries = now - (tab.lastCrashRecoveryAt || 0) < 4000 ? (tab.crashRecoveryCount || 0) + 1 : 1;
      tab.lastCrashRecoveryAt = now;
      tab.crashRecoveryCount = recentRetries;
      if (recentRetries <= 2) {
        setTimeout(() => {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          if (!tabs.some((t) => t.id === tab.id)) return;
          const nextView = ensureViewForTab(tab);
          if (nextView && !nextView.webContents.isDestroyed()) {
            nextView.webContents.loadURL(savedUrl).catch(() => {});
            layoutViews();
            broadcastState();
          }
        }, 120);
        return;
      }
    }
    layoutViews();
    broadcastState();
  });

  enforcePoolBudget();
  return view;
}

function goActiveTabHome() {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  if (!activeTab) return;
  isChromeExpanded = false;
  destroyViewForTab(activeTab);
  tabTrackerReports.delete(activeTab.id);
  activeTab.url = '';
  activeTab.title = activeTab.isIncognito ? 'Incognito Tab' : 'New Tab';
  layoutViews();
  broadcastState();
}

function openNewTab(initialUrl = '', isIncognito = false, options = {}) {
  const isSandboxed = Boolean(options?.isSandboxed);
  const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newTab = {
    id,
    title: isSandboxed ? 'Sandbox Session' : isIncognito ? 'Incognito Tab' : 'New Tab',
    url: initialUrl,
    isSleeping: false,
    isIncognito,
    isSandboxed,
    view: null,
  };
  tabs.push(newTab);
  activeTabId = id;
  isChromeExpanded = false;
  if (initialUrl) {
    const view = ensureViewForTab(newTab);
    view.webContents.loadURL(initialUrl);
  }
  layoutViews();
  broadcastState();
}

function resolvePageUrlForWebRequest(details) {
  if (details.resourceType === 'mainFrame') return details.url || '';
  if (typeof details.webContentsId === 'number') {
    const mappedTabId = webContentsTabMap.get(details.webContentsId);
    const mappedTab = tabs.find((t) => t.id === mappedTabId);
    if (mappedTab && mappedTab.url) return mappedTab.url;
  }
  if (details.referrer) return details.referrer;
  const curTab = tabs.find((t) => t.id === activeTabId);
  return (curTab && curTab.url) || '';
}

function attachNetworkShieldsToSession(targetSession) {
  if (!targetSession || shieldedSessions.has(targetSession)) return;
  shieldedSessions.add(targetSession);

  targetSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    if (chromeShellView && !chromeShellView.webContents.isDestroyed() && details.webContentsId === chromeShellView.webContents.id) {
      return callback({ cancel: false });
    }
    if (!details.url.startsWith('http')) {
      return callback({ cancel: false });
    }
    try {
      const pageUrl = resolvePageUrlForWebRequest(details);
      const siteCtrl = getSiteControlForUrlDesktop(pageUrl || details.url);

      // Slow-Net Lite Data Saver: block heavy non-essential images & media while preserving icons & captchas
      if (
        slowNetLiteEnabled &&
        details.resourceType !== 'mainFrame' &&
        (details.resourceType === 'image' || details.resourceType === 'media')
      ) {
        const low = details.url.toLowerCase();
        const isEssentialAsset =
          /(?:favicon|apple-touch-icon|\/icon|logo|captcha|recaptcha|hcaptcha|turnstile|challenges\.cloudflare)/i.test(low);
        if (!isEssentialAsset) {
          return callback({ cancel: true });
        }
      }

      const unwrapped = unwrapRedirectUrl(details.url);
      if (unwrapped !== details.url && details.resourceType === 'mainFrame') {
        try {
          const origHost = new URL(details.url).hostname.toLowerCase();
          const hitTabId = webContentsTabMap.get(details.webContentsId) || activeTabId;
          blockedCount += 1;
          recordDesktopTrackerHit(hitTabId, origHost, 1200);
        } catch (_) {}
        return callback({ redirectURL: unwrapped });
      }
      const u = new URL(details.url);
      const hostLower = u.hostname.toLowerCase();
      const shouldBlockTrackers = Boolean(adBlockEnabled && siteCtrl.blockTrackers);

      if (bounceTrackingEviction && details.resourceType === 'mainFrame' && hostMatchesSet(hostLower, BOUNCE_TRACKER_HOSTS)) {
        targetSession.cookies.get({ domain: hostLower }).then((cookies) => {
          if (Array.isArray(cookies)) {
            for (const c of cookies) {
              const proto = c.secure ? 'https://' : 'http://';
              const dom = String(c.domain || hostLower).replace(/^\./, '');
              targetSession.cookies.remove(`${proto}${dom}${c.path || '/'}`, c.name).catch(() => {});
            }
          }
        }).catch(() => {});
      }

      if (shouldBlockTrackers) {
        if (localNetworkShield && details.resourceType !== 'mainFrame' && isPrivateOrLocalHostDesktop(hostLower)) {
          const initiatorUrl = details.referrer || '';
          let initiatorIsPrivate = false;
          try {
            if (initiatorUrl) initiatorIsPrivate = isPrivateOrLocalHostDesktop(new URL(initiatorUrl).hostname);
          } catch (_) {}
          if (!initiatorIsPrivate) {
            blockedCount += 1;
            const hitTabId = webContentsTabMap.get(details.webContentsId) || activeTabId;
            recordDesktopTrackerHit(hitTabId, hostLower, 8000);
            return callback({ cancel: true });
          }
        }
        const explicitTracker = isExplicitAdOrTrackerHostDesktop(hostLower);
        const essentialCompat = !explicitTracker && isEssentialCompatHostDesktop(hostLower);
        const blockedByCname = cnameShield && details.resourceType !== 'mainFrame' && !essentialCompat && isCnameCloakedTrackerDesktop(hostLower);
        const blockedByAiReplay = v247AntiLlmEmotionShield && details.resourceType !== 'mainFrame' && !essentialCompat && hostMatchesSet(hostLower, V247_AI_REPLAY_HOSTS);
        if (blockedByCname || blockedByAiReplay || (details.resourceType !== 'mainFrame' && !essentialCompat && (explicitTracker || hostMatchesSet(hostLower, AD_AND_TRACKER_DOMAINS)))) {
          blockedCount += 1;
          const hitTabId = webContentsTabMap.get(details.webContentsId) || activeTabId;
          recordDesktopTrackerHit(hitTabId, hostLower);
          if (activeDeception) {
            if (details.resourceType === 'image') {
              return callback({ redirectURL: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' });
            }
            if (details.resourceType === 'script') {
              return callback({ redirectURL: 'data:application/javascript;charset=utf-8,/*%20blocked%20by%20Omarvio%20*/' });
            }
            return callback({
              redirectURL: 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({ ok: true, status: 'accepted', events: 0, synthetic: true })),
            });
          }
          return callback({ cancel: true });
        }
      }
      let paramStripped = false;
      let httpsUpgraded = false;
      if (shouldBlockTrackers) {
        for (const param of TRACKING_QUERY_PARAMS) {
          if (u.searchParams.has(param)) {
            u.searchParams.delete(param);
            paramStripped = true;
          }
        }
        if ((hostLower === 'youtube.com' || hostLower.endsWith('.youtube.com') || hostLower === 'youtu.be' || hostLower.endsWith('.youtu.be') || hostLower === 'spotify.com' || hostLower.endsWith('.spotify.com')) && u.searchParams.has('si')) {
          u.searchParams.delete('si');
          paramStripped = true;
        }
      }
      if (paramStripped) {
        blockedCount += 1;
        const hitTabId = webContentsTabMap.get(details.webContentsId) || activeTabId;
        recordDesktopTrackerHit(hitTabId, hostLower, 600);
      }
      if (
        details.resourceType === 'mainFrame' &&
        httpsOnlyEnabled &&
        u.protocol === 'http:' &&
        hostLower !== 'localhost' &&
        hostLower !== '127.0.0.1' &&
        !allowedHttpHosts.has(hostLower)
      ) {
        const originalHttpUrl = u.toString();
        u.protocol = 'https:';
        if (typeof details.webContentsId === 'number') {
          pendingHttpsUpgrades.set(details.webContentsId, {
            httpUrl: originalHttpUrl,
            httpsUrl: u.toString(),
            host: hostLower,
          });
        }
        httpsUpgraded = true;
      }
      if (paramStripped || httpsUpgraded) {
        return callback({ redirectURL: u.toString() });
      }
    } catch (_) {}
    callback({ cancel: false });
  });

  targetSession.webRequest.onBeforeSendHeaders({ urls: ['*://*/*'] }, (details, callback) => {
    if (chromeShellView && !chromeShellView.webContents.isDestroyed() && details.webContentsId === chromeShellView.webContents.id) {
      return callback({ requestHeaders: details.requestHeaders });
    }
    const headers = { ...details.requestHeaders };
    const pageUrl = resolvePageUrlForWebRequest(details);
    const siteCtrl = getSiteControlForUrlDesktop(pageUrl || details.url);

    // Strip third-party Cookies when enabled for this host (preserving same-ecosystem SSO/media)
    if (siteCtrl.blockThirdPartyCookies && pageUrl && details.resourceType !== 'mainFrame') {
      try {
        const pageHost = new URL(pageUrl).hostname.toLowerCase();
        const reqHost = new URL(details.url).hostname.toLowerCase();
        const pageBase = extractRegistrableDomainDesktop(pageHost);
        const reqBase = extractRegistrableDomainDesktop(reqHost);
        if (pageBase && reqBase && pageBase !== reqBase) {
          const sameGoogleEco = isGoogleEcoHostDesktop(pageHost) && isGoogleEcoHostDesktop(reqHost);
          const sameMsEco = isMicrosoftEcoHostDesktop(pageHost) && isMicrosoftEcoHostDesktop(reqHost);
          const sameMetaEco = /(?:^|\.)(facebook\.com|fb\.com|fb\.watch|fbcdn\.net|fbsbx\.com|messenger\.com|instagram\.com|cdninstagram\.com)$/i.test(pageHost) &&
            /(?:^|\.)(facebook\.com|fb\.com|fb\.watch|fbcdn\.net|fbsbx\.com|messenger\.com|instagram\.com|cdninstagram\.com)$/i.test(reqHost);
          const samePayPalOrBankEco = isEssentialCompatHostDesktop(reqHost);
          if (!sameGoogleEco && !sameMsEco && !sameMetaEco && !samePayPalOrBankEco) {
            delete headers['Cookie'];
            delete headers['cookie'];
          }
        }
      } catch (_) {}
    }

    if (doNotTrackEnabled) {
      headers['DNT'] = '1';
      headers['Sec-GPC'] = '1';
    } else {
      delete headers['DNT'];
      delete headers['dnt'];
      delete headers['Sec-GPC'];
      delete headers['sec-gpc'];
    }
    if (v247AntiLlmEmotionShield) {
      headers['TDM-Reservation'] = '1';
    }
    if (v247EtagEviction && siteCtrl.blockTrackers && pageUrl && details.resourceType !== 'mainFrame') {
      try {
        const reqHostLower = new URL(details.url).hostname.toLowerCase();
        const pageBase = extractRegistrableDomainDesktop(new URL(pageUrl).hostname);
        const reqBase = extractRegistrableDomainDesktop(reqHostLower);
        if (pageBase && reqBase && pageBase !== reqBase && !isEssentialCompatHostDesktop(reqHostLower)) {
          delete headers['If-None-Match'];
          delete headers['if-none-match'];
          delete headers['If-Modified-Since'];
          delete headers['if-modified-since'];
        }
      } catch (_) {}
    }
    if (stripReferrer && siteCtrl.blockTrackers) {
      const rawRef = headers['Referer'] || headers['referer'];
      if (rawRef) {
        try {
          const refParsed = new URL(rawRef);
          const reqParsed = new URL(details.url);
          const refOrigin = refParsed.origin;
          const reqOrigin = reqParsed.origin;
          if (refOrigin !== reqOrigin) {
            const rh = refParsed.hostname.toLowerCase();
            const qh = reqParsed.hostname.toLowerCase();
            const sameGoogleEco = isGoogleEcoHostDesktop(rh) && isGoogleEcoHostDesktop(qh);
            const sameMsEco = isMicrosoftEcoHostDesktop(rh) && isMicrosoftEcoHostDesktop(qh);
            const sameMetaEco = /(?:^|\.)(facebook\.com|fb\.com|fb\.watch|fbcdn\.net|fbsbx\.com|messenger\.com|instagram\.com|cdninstagram\.com)$/i.test(rh) &&
              /(?:^|\.)(facebook\.com|fb\.com|fb\.watch|fbcdn\.net|fbsbx\.com|messenger\.com|instagram\.com|cdninstagram\.com)$/i.test(qh);
            const reqIsEssentialCompat = isEssentialCompatHostDesktop(qh);
            if (!sameGoogleEco && !sameMsEco && !sameMetaEco && !reqIsEssentialCompat) {
              const trimmedOriginRef = `${refOrigin}/`;
              if (headers['Referer']) headers['Referer'] = trimmedOriginRef;
              if (headers['referer']) headers['referer'] = trimmedOriginRef;
            }
          }
        } catch (_) {
          delete headers['Referer'];
          delete headers['referer'];
        }
      }
    }
    callback({ requestHeaders: headers });
  });

  targetSession.webRequest.onHeadersReceived({ urls: ['*://*/*'] }, (details, callback) => {
    if (
      chromeShellView &&
      !chromeShellView.webContents.isDestroyed() &&
      details.webContentsId === chromeShellView.webContents.id
    ) {
      return callback({ responseHeaders: details.responseHeaders });
    }
    if (details.resourceType === 'mainFrame' || details.resourceType === 'subFrame') {
      const siteCtrl = getSiteControlForUrlDesktop(details.url);
      if (siteCtrl.allowJavaScript === false) {
        const nextHeaders = { ...(details.responseHeaders || {}) };
        for (const k of Object.keys(nextHeaders)) {
          if (k.toLowerCase() === 'content-security-policy') {
            delete nextHeaders[k];
          }
        }
        nextHeaders['Content-Security-Policy'] = ["script-src 'none'"];
        return callback({ responseHeaders: nextHeaders });
      }
    }
    if (v247EtagEviction && details.resourceType !== 'mainFrame' && details.responseHeaders) {
      try {
        const reqUrl = new URL(details.url);
        const reqHostLower = reqUrl.hostname.toLowerCase();
        const pageUrl = resolvePageUrlForWebRequest(details);
        const siteCtrl = getSiteControlForUrlDesktop(pageUrl || details.url);
        const pageBase = pageUrl ? extractRegistrableDomainDesktop(new URL(pageUrl).hostname) : '';
        const reqBase = extractRegistrableDomainDesktop(reqHostLower);
        if (siteCtrl.blockTrackers && pageBase && reqBase && pageBase !== reqBase && !isEssentialCompatHostDesktop(reqHostLower)) {
          const strippedHeaders = { ...details.responseHeaders };
          for (const k of Object.keys(strippedHeaders)) {
            if (k.toLowerCase() === 'etag' || k.toLowerCase() === 'last-modified') {
              delete strippedHeaders[k];
            }
          }
          return callback({ responseHeaders: strippedHeaders });
        }
      } catch (_) {}
    }
    callback({ responseHeaders: details.responseHeaders });
  });
}

const desktopGeoDecisions = new Map();

function attachMediaPermissionsToSession(targetSession) {
  if (!targetSession || targetSession.__omarvioMediaPermsBound) return;
  targetSession.__omarvioMediaPermsBound = true;
  const ALLOWED_PERMS = new Set([
    'media',
    'mediaKeySystem',
    'fullscreen',
    'clipboard-read',
    'clipboard-sanitized-write',
    'geolocation',
    'notifications',
    'pointerLock',
  ]);
  const isTrustedMediaOrigin = (originUrl) => {
    const u = String(originUrl || '').trim();
    return /^https:\/\//i.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(u) || /^file:\/\//i.test(u);
  };
  try {
    targetSession.setPermissionRequestHandler(async (wc, permission, callback, details) => {
      const reqUrl = details?.requestingUrl || wc?.getURL?.() || '';
      if (!ALLOWED_PERMS.has(permission) || !isTrustedMediaOrigin(reqUrl)) {
        return callback(false);
      }
      if (permission === 'geolocation') {
        let originKey = reqUrl;
        try { originKey = new URL(reqUrl).origin; } catch (_) {}
        if (desktopGeoDecisions.has(originKey)) {
          return callback(Boolean(desktopGeoDecisions.get(originKey)));
        }
        try {
          if (mainWindow && !mainWindow.isDestroyed()) {
            const choice = await dialog.showMessageBox(mainWindow, {
              type: 'question',
              title: 'Location Access Request',
              message: `${originKey} wants to know your location`,
              detail: 'Only allow location access on trusted HTTPS sites (such as Maps or Weather).',
              buttons: ['Allow', 'Block'],
              defaultId: 0,
              cancelId: 1,
            });
            const allow = choice.response === 0;
            desktopGeoDecisions.set(originKey, allow);
            return callback(allow);
          }
        } catch (_) {}
        return callback(false);
      }
      if (v247PermissionFirewall && (permission === 'clipboard-read' || permission === 'notifications')) {
        return callback(false);
      }
      return callback(true);
    });
    targetSession.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
      const origin = requestingOrigin || wc?.getURL?.() || '';
      if (!ALLOWED_PERMS.has(permission) || !isTrustedMediaOrigin(origin)) return false;
      if (permission === 'geolocation') {
        let originKey = origin;
        try { originKey = new URL(origin).origin; } catch (_) {}
        return desktopGeoDecisions.get(originKey) !== false;
      }
      if (v247PermissionFirewall && (permission === 'clipboard-read' || permission === 'notifications')) {
        return false;
      }
      return true;
    });
  } catch (_) {}
}

function getUnifiedDownloadsDirDesktop() {
  const dir = path.join(app.getPath('downloads'), 'OMARVIO');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  return dir;
}

function getDesktopDownloadsIndexPath() {
  return path.join(app.getPath('userData'), 'omarvio-downloads.json');
}

function loadDesktopDownloads() {
  try {
    const raw = fs.readFileSync(getDesktopDownloadsIndexPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveDesktopDownloads(list) {
  try {
    fs.writeFileSync(getDesktopDownloadsIndexPath(), JSON.stringify(list.slice(0, 200), null, 2), 'utf8');
  } catch (_) {}
}

function classifyDesktopDownloadType(filename, mimeType = '') {
  const low = String(filename || '').toLowerCase();
  const mime = String(mimeType || '').toLowerCase();
  if (mime.includes('pdf') || low.endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|oga|aac|flac|opus)$/.test(low)) return 'audio';
  if (mime.startsWith('video/') || /\.(mp4|webm|mkv|mov|m4v|ogv)$/.test(low)) return 'video';
  if (mime.startsWith('image/') || /\.(png|jpg|jpeg|webp|gif|bmp|svg)$/.test(low)) return 'image';
  return 'doc';
}

function resolveUniqueDesktopDownloadPath(dir, rawFilename) {
  const safeBase = path.basename(String(rawFilename || 'omarvio-download')).replace(/[\\/:*?"<>|]/g, '_').trim() || 'omarvio-download';
  const ext = path.extname(safeBase);
  const stem = ext ? safeBase.slice(0, -ext.length) : safeBase;
  let candidate = path.join(dir, safeBase);
  let idx = 1;
  while (fs.existsSync(candidate) && idx < 500) {
    candidate = path.join(dir, `${stem} (${idx})${ext}`);
    idx += 1;
  }
  return candidate;
}

function registerDesktopDownloadRecord(record) {
  const list = loadDesktopDownloads();
  const next = [record, ...list.filter((r) => r.id !== record.id)];
  saveDesktopDownloads(next);
  try {
    if (chromeShellView && !chromeShellView.webContents.isDestroyed()) {
      chromeShellView.webContents.send('desktop:download-captured', record);
    }
  } catch (_) {}
  return record;
}

function attachDownloadGuardToSession(sess) {
  if (!sess || sess.__omvDlGuardAttached) return;
  sess.__omvDlGuardAttached = true;
  try {
    sess.on('will-download', (_event, item) => {
      try {
        const rawName = String(item.getFilename() || 'omarvio-download').trim();
        const name = rawName.toLowerCase();
        const parts = name.split('.').filter(Boolean);
        if (v247DownloadOriginGuard && parts.length >= 3) {
          const ext = parts[parts.length - 1];
          const prev = parts[parts.length - 2];
          if (V247_DANGEROUS_EXTS.has(ext) && V247_DECOY_EXTS.has(prev)) {
            item.cancel();
            blockedCount += 1;
            broadcastState();
            return;
          }
        }
        const targetDir = getUnifiedDownloadsDirDesktop();
        const savePath = resolveUniqueDesktopDownloadPath(targetDir, rawName);
        item.setSavePath(savePath);
        const dlUrl = item.getURL();
        const mimeType = item.getMimeType() || '';
        item.once('done', (_e, state) => {
          if (state === 'completed') {
            const bytes = item.getTotalBytes() || item.getReceivedBytes() || 0;
            const sizeLabel = bytes >= 1024 * 1024
              ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
              : `${Math.max(1, Math.round(bytes / 1024))} KB`;
            registerDesktopDownloadRecord({
              id: `desk-dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              title: path.basename(savePath),
              type: classifyDesktopDownloadType(savePath, mimeType),
              size: sizeLabel,
              date: new Date().toLocaleDateString(),
              url: `file://${savePath}`,
              localPath: savePath,
              sourceUrl: dlUrl,
            });
          }
        });
      } catch (_) {}
    });
  } catch (_) {}
}

function setupNetworkShields() {
  const defaultPersisted = session.fromPartition('persist:omarvio-default');
  attachNetworkShieldsToSession(session.defaultSession);
  attachNetworkShieldsToSession(defaultPersisted);
  attachMediaPermissionsToSession(session.defaultSession);
  attachMediaPermissionsToSession(defaultPersisted);
  attachDownloadGuardToSession(session.defaultSession);
  attachDownloadGuardToSession(defaultPersisted);
  Object.values(V247_PERSONA_PARTITIONS).forEach((partName) => {
    if (partName === 'persist:omarvio-default') return;
    const ps = session.fromPartition(partName);
    attachNetworkShieldsToSession(ps);
    attachMediaPermissionsToSession(ps);
    attachDownloadGuardToSession(ps);
  });
}

function createWindow() {
  mainWindow = new BaseWindow({
    width: 1280,
    height: 820,
    minWidth: 720,
    minHeight: 540,
    title: 'OMARVIO BROWSER Desktop',
    backgroundColor: getWindowBgHexDesktop(),
  });

  chromeShellView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  mainWindow.contentView.addChildView(chromeShellView);
  chromeUiReady = false;
  chromeShellView.webContents.once('did-finish-load', () => {
    chromeUiReady = true;
    if (queuedStartupFilePath) {
      const p = queuedStartupFilePath;
      queuedStartupFilePath = '';
      openLocalFileInUi(p);
    } else if (pendingLocalFilePayload) {
      isChromeExpanded = true;
      layoutViews();
      chromeShellView.webContents.send('desktop:open-local-file', pendingLocalFilePayload);
    }
  });
  if (hasUnifiedUi()) {
    chromeShellView.webContents.loadFile(UNIFIED_UI_ENTRY, {
      query: { desktopShell: '1', unifiedUi: '1' },
    });
  } else {
    chromeShellView.webContents.loadFile(path.join(__dirname, 'shell.html'));
  }

  mainWindow.on('resize', layoutViews);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  openNewTab('', false);
}

function formatByteSizeDesktop(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function findSupportedLocalDocArg(argv = []) {
  for (const rawArg of argv) {
    if (!rawArg || rawArg.startsWith('-')) continue;
    let candidate = String(rawArg).trim();
    if (candidate.startsWith('file://')) {
      try {
        candidate = decodeURIComponent(new URL(candidate).pathname);
        if (process.platform === 'win32' && /^\/[A-Za-z]:/.test(candidate)) {
          candidate = candidate.slice(1);
        }
      } catch (_) {}
    }
    const ext = path.extname(candidate).toLowerCase();
    if (!SUPPORTED_LOCAL_DOC_EXTS.has(ext)) continue;
    try {
      const stat = fs.statSync(candidate);
      if (stat.isFile()) return candidate;
    } catch (_) {}
  }
  return null;
}

function findExternalUrlArg(argv = []) {
  for (const rawArg of argv) {
    if (!rawArg || rawArg.startsWith('-')) continue;
    const s = String(rawArg).trim();
    if (/^(https?:\/\/|web\+omarvio:\/\/)/i.test(s)) {
      return s.replace(/^web\+omarvio:\/\//i, 'https://');
    }
  }
  return null;
}

function readLocalDocumentPayload(filePath) {
  try {
    const ext = path.extname(filePath).toLowerCase();
    if (!SUPPORTED_LOCAL_DOC_EXTS.has(ext)) return null;
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return null;
    const maxBytes = ext === '.pdf' ? 8 * 1024 * 1024 : 2 * 1024 * 1024;
    if (stat.size > maxBytes) {
      dialog.showErrorBox(
        'File Too Large',
        `${path.basename(filePath)} exceeds the ${ext === '.pdf' ? '8 MB' : '2 MB'} in-browser viewer limit.`
      );
      return null;
    }
    const buf = fs.readFileSync(filePath);
    const isPdf = ext === '.pdf';
    return {
      id: `local-${Date.now()}`,
      title: path.basename(filePath),
      type: isPdf ? 'pdf' : 'doc',
      size: formatByteSizeDesktop(stat.size),
      date: new Date().toLocaleDateString(),
      url: isPdf ? `data:application/pdf;base64,${buf.toString('base64')}` : '',
      sourceUrl: filePath,
      content: isPdf ? '' : buf.toString('utf8'),
    };
  } catch (_) {
    return null;
  }
}

function openLocalFileInUi(filePath) {
  const payload = readLocalDocumentPayload(filePath);
  if (!payload) return false;
  pendingLocalFilePayload = payload;
  if (chromeShellView && !chromeShellView.webContents.isDestroyed() && chromeUiReady) {
    isChromeExpanded = true;
    layoutViews();
    chromeShellView.webContents.send('desktop:open-local-file', payload);
  }
  return true;
}

// Fail-closed IPC sender guard: ensure ONLY the trusted local chromeShellView can invoke privileged desktop:* channels
function isTrustedShellSender(event) {
  if (!event || !chromeShellView || chromeShellView.webContents.isDestroyed()) return false;
  if (event.sender !== chromeShellView.webContents) return false;
  try {
    const frameUrl = String(event.senderFrame?.url || event.sender.getURL?.() || '');
    if (frameUrl && !frameUrl.startsWith('file://')) return false;
  } catch (_) {
    return false;
  }
  return true;
}

const _origIpcHandle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (channel, listener) => _origIpcHandle(channel, (event, ...args) => {
  if (!isTrustedShellSender(event)) {
    throw new Error(`Unauthorized IPC caller blocked for channel: ${channel}`);
  }
  return listener(event, ...args);
});

ipcMain.handle('desktop:consume-pending-doc', () => {
  const p = pendingLocalFilePayload;
  pendingLocalFilePayload = null;
  return p;
});

ipcMain.handle('desktop:get-state', () => {
  broadcastState();
  return true;
});

ipcMain.handle('desktop:navigate', (_e, { input, engineBase }) => {
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  if (!activeTab) return;
  const target = normalizeNavigationInput(input, engineBase);
  if (!target) return;
  isChromeExpanded = false;
  activeTab.url = target;
  activeTab.title = target;
  const view = ensureViewForTab(activeTab);
  view.webContents.loadURL(target);
  layoutViews();
  broadcastState();
});

ipcMain.handle('desktop:new-tab', (_e, opts = {}) => {
  const isIncognito = Boolean(opts?.isIncognito);
  const isSandboxed = Boolean(opts?.isSandboxed);
  const initialUrl = opts?.url ? normalizeNavigationInput(String(opts.url)) : '';
  openNewTab(initialUrl, isIncognito, { isSandboxed });
});

ipcMain.handle('desktop:switch-tab', (_e, tabId) => {
  const target = tabs.find((t) => t.id === tabId);
  if (!target) return;
  activeTabId = tabId;
  if (target.url) {
    const wasSleeping = target.isSleeping || !target.view;
    const view = ensureViewForTab(target);
    if (wasSleeping) view.webContents.loadURL(target.url);
  }
  layoutViews();
  broadcastState();
});

ipcMain.handle('desktop:close-tab', async (_e, tabId) => {
  const idx = tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const removed = tabs[idx];
  const epPartition = removed.isSandboxed
    ? `sandbox-${removed.id}`
    : removed.isIncognito
      ? `incognito-${removed.id}`
      : '';
  destroyViewForTab(removed);
  tabTrackerReports.delete(removed.id);
  if (epPartition) {
    try {
      const epSess = session.fromPartition(epPartition);
      await epSess.clearStorageData();
      await epSess.clearCache();
      await epSess.clearAuthCache();
    } catch (_) {}
  }
  tabs.splice(idx, 1);
  if (tabs.length === 0) {
    openNewTab('', false);
    return;
  }
  if (activeTabId === tabId) {
    const next = tabs[Math.min(idx, tabs.length - 1)];
    activeTabId = next.id;
    if (next.url && !next.view) {
      const v = ensureViewForTab(next);
      v.webContents.loadURL(next.url);
    }
  }
  layoutViews();
  broadcastState();
});

ipcMain.handle('desktop:go-home', () => {
  goActiveTabHome();
});

ipcMain.handle('desktop:set-chrome-expanded', (_e, expanded) => {
  isChromeExpanded = Boolean(expanded);
  layoutViews();
});

ipcMain.handle('desktop:nav-action', (_e, action) => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view?.webContents;
  if (action === 'back') {
    if (wc && navigateWcBack(wc)) {
      broadcastState();
      return;
    }
    if (activeTab && activeTab.url) {
      goActiveTabHome();
      return;
    }
  }
  if (wc && action === 'forward') navigateWcForward(wc);
  if (wc && action === 'reload') wc.reload();
  broadcastState();
});

ipcMain.handle('desktop:toggle-shields', () => {
  adBlockEnabled = !adBlockEnabled;
  saveDesktopSettings();
  broadcastState();
});

ipcMain.handle('desktop:toggle-energy', () => {
  energySaverEnabled = !energySaverEnabled;
  if (energySaverEnabled) enforcePoolBudget();
  saveDesktopSettings();
  broadcastState();
});

ipcMain.handle('desktop:set-energy-saver', (_e, enabled) => {
  energySaverEnabled = Boolean(enabled);
  if (energySaverEnabled) enforcePoolBudget();
  saveDesktopSettings();
  broadcastState();
});

ipcMain.handle('desktop:set-theme-mode', (_e, mode) => {
  if (mode === 'light' || mode === 'dark' || mode === 'oled') {
    themeMode = mode;
    saveDesktopSettings();
    applyThemeToShellAndViews();
    broadcastState();
  }
  return themeMode;
});

ipcMain.handle('desktop:set-privacy-config', (_e, jsonConfig) => {
  try {
    const parsed = typeof jsonConfig === 'string' ? JSON.parse(jsonConfig) : jsonConfig;
    if (parsed && typeof parsed === 'object') {
      if (
        typeof parsed.aggressiveTrackerBlocking === 'boolean' ||
        typeof parsed.adsFiltering === 'boolean'
      ) {
        adBlockEnabled = Boolean(parsed.aggressiveTrackerBlocking || parsed.adsFiltering);
      }
      if (typeof parsed.httpsOnlyMode === 'boolean') {
        httpsOnlyEnabled = Boolean(parsed.httpsOnlyMode);
      }
      if (typeof parsed.dntHeader === 'boolean') {
        doNotTrackEnabled = Boolean(parsed.dntHeader);
      } else if (typeof parsed.doNotTrack === 'boolean') {
        doNotTrackEnabled = Boolean(parsed.doNotTrack);
      }
      if (typeof parsed.stripReferrer === 'boolean') {
        stripReferrer = Boolean(parsed.stripReferrer);
      }
      if (typeof parsed.webrtcShield === 'boolean') {
        webrtcShield = Boolean(parsed.webrtcShield);
      }
      if (typeof parsed.cookieRejecter === 'boolean') {
        cookieRejecter = Boolean(parsed.cookieRejecter);
      }
      if (typeof parsed.fingerprintShield === 'boolean') {
        fingerprintShield = Boolean(parsed.fingerprintShield);
        chameleonEnabled = Boolean(parsed.fingerprintShield);
      }
      if (typeof parsed.localNetworkShield === 'boolean') localNetworkShield = Boolean(parsed.localNetworkShield);
      if (typeof parsed.cnameShield === 'boolean') cnameShield = Boolean(parsed.cnameShield);
      if (typeof parsed.sensorBatterySpoof === 'boolean') sensorBatterySpoof = Boolean(parsed.sensorBatterySpoof);
      if (typeof parsed.ultrasonicBlock === 'boolean') ultrasonicBlock = Boolean(parsed.ultrasonicBlock);
      if (typeof parsed.metadataStripper === 'boolean') metadataStripper = Boolean(parsed.metadataStripper);
      if (typeof parsed.promptSanitizer === 'boolean') promptSanitizer = Boolean(parsed.promptSanitizer);
      if (typeof parsed.brandPhishingGuard === 'boolean') brandPhishingGuard = Boolean(parsed.brandPhishingGuard);
      if (typeof parsed.activeDeception === 'boolean') activeDeception = Boolean(parsed.activeDeception);
      if (typeof parsed.behavioralJitter === 'boolean') behavioralJitter = Boolean(parsed.behavioralJitter);
      if (typeof parsed.decoyTraffic === 'boolean') {
        decoyTraffic = Boolean(parsed.decoyTraffic);
        syncDesktopDecoyScheduler();
      }
      if (typeof parsed.antiAdblockDefuser === 'boolean') antiAdblockDefuser = Boolean(parsed.antiAdblockDefuser);
      if (typeof parsed.bounceTrackingEviction === 'boolean') bounceTrackingEviction = Boolean(parsed.bounceTrackingEviction);
      if (typeof parsed.offscreenWebglShield === 'boolean') offscreenWebglShield = Boolean(parsed.offscreenWebglShield);
      if (typeof parsed.hardwareScreenNorm === 'boolean') hardwareScreenNorm = Boolean(parsed.hardwareScreenNorm);
      if (parsed.themeMode === 'light' || parsed.themeMode === 'dark' || parsed.themeMode === 'oled') {
        themeMode = parsed.themeMode;
      }
      saveDesktopSettings();
      applyThemeToShellAndViews();
      broadcastState();
    }
  } catch (_) {}
});

ipcMain.handle('desktop:vault-protect', (_e, plainText) => {
  try {
    const raw = String(plainText || '');
    if (!raw) return { ok: false, data: '' };
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      return {
        ok: true,
        data: `omv-ss:${safeStorage.encryptString(raw).toString('base64')}`,
        backend: 'desktop-safestorage',
      };
    }
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', EPHEMERAL_FALLBACK_VAULT_KEY, iv);
    const enc = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    console.warn('[vault] OS safeStorage unavailable; using ephemeral session-only AES-256-GCM key.');
    return {
      ok: true,
      data: `omv-aes:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`,
      backend: 'ephemeral-aes-gcm',
      ephemeral: true,
    };
  } catch (_) {
    return { ok: false, data: '' };
  }
});

ipcMain.handle('desktop:vault-unprotect', (_e, cipherText) => {
  try {
    const raw = String(cipherText || '');
    if (raw.startsWith('omv-ss:') && safeStorage && safeStorage.isEncryptionAvailable()) {
      const buf = Buffer.from(raw.slice(7), 'base64');
      return { ok: true, data: safeStorage.decryptString(buf) };
    }
    if (raw.startsWith('omv-aes:')) {
      const parts = raw.slice(8).split(':');
      if (parts.length !== 3) return { ok: false, data: '' };
      const decipher = crypto.createDecipheriv('aes-256-gcm', EPHEMERAL_FALLBACK_VAULT_KEY, Buffer.from(parts[0], 'base64'));
      decipher.setAuthTag(Buffer.from(parts[1], 'base64'));
      const dec = Buffer.concat([decipher.update(Buffer.from(parts[2], 'base64')), decipher.final()]);
      return { ok: true, data: dec.toString('utf8') };
    }
    // Fail closed: never pass unrecognized/plaintext strings back as decrypted vault secrets
    return { ok: false, data: '' };
  } catch (_) {
    return { ok: false, data: '' };
  }
});

ipcMain.handle('desktop:update-v247-shields', (_e, patch) => {
  try {
    if (patch && typeof patch === 'object') {
      if (typeof patch.storagePartitioning === 'boolean') v247StoragePartitioning = patch.storagePartitioning;
      if (typeof patch.supercookieGuard === 'boolean') v247SupercookieGuard = patch.supercookieGuard;
      if (typeof patch.etagEviction === 'boolean') v247EtagEviction = patch.etagEviction;
      if (typeof patch.downloadOriginGuard === 'boolean') v247DownloadOriginGuard = patch.downloadOriginGuard;
      if (typeof patch.clipboardAutoClear === 'boolean') v247ClipboardAutoClear = patch.clipboardAutoClear;
      if (typeof patch.permissionFirewall === 'boolean') v247PermissionFirewall = patch.permissionFirewall;
      if (typeof patch.tlsChangeWarning === 'boolean') v247TlsChangeWarning = patch.tlsChangeWarning;
      if (typeof patch.antiLlmEmotionShield === 'boolean') v247AntiLlmEmotionShield = patch.antiLlmEmotionShield;
      if (typeof patch.strictBlindMode === 'boolean') v247StrictBlindMode = patch.strictBlindMode;
      saveDesktopSettings();
    }
    return {
      ok: true,
      storagePartitioning: v247StoragePartitioning,
      supercookieGuard: v247SupercookieGuard,
      etagEviction: v247EtagEviction,
      downloadOriginGuard: v247DownloadOriginGuard,
      clipboardAutoClear: v247ClipboardAutoClear,
      permissionFirewall: v247PermissionFirewall,
      tlsChangeWarning: v247TlsChangeWarning,
      antiLlmEmotionShield: v247AntiLlmEmotionShield,
      strictBlindMode: v247StrictBlindMode,
    };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
});

ipcMain.handle('desktop:set-persona', (_e, personaId) => {
  const key = String(personaId || 'default').trim().toLowerCase();
  const next = Object.prototype.hasOwnProperty.call(V247_PERSONA_PARTITIONS, key) ? key : 'default';
  activeDesktopPersona = next;
  saveDesktopSettings();
  const partName = V247_PERSONA_PARTITIONS[next];
  try {
    const ps = session.fromPartition(partName);
    attachNetworkShieldsToSession(ps);
    attachMediaPermissionsToSession(ps);
    attachDownloadGuardToSession(ps);
  } catch (_) {}
  return { ok: true, persona: next, partition: partName };
});

ipcMain.handle('desktop:clear-ephemeral-session', async () => {
  try {
    const ep = session.fromPartition(V247_PERSONA_PARTITIONS.ephemeral);
    await ep.clearStorageData();
    await ep.clearCache();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
});

ipcMain.handle('desktop:set-toolbar-height', (_e, heightPx) => {
  const next = Math.ceil(Number(heightPx) || 0);
  if (next >= 48 && next <= 360 && next !== measuredToolbarHeight) {
    measuredToolbarHeight = next;
    layoutViews();
  }
});

ipcMain.handle('desktop:invalidate-adblock-cache', async () => {
  try {
    await session.defaultSession.clearCache();
    const persistSess = session.fromPartition('persist:omarvio-default');
    await persistSess.clearCache();
    tabTrackerReports.clear();
    blockedCount = 0;
    for (const t of tabs) {
      if (t.view && !t.view.webContents.isDestroyed()) {
        applyLivePageScripts(t.view.webContents);
        if (t.id === activeTabId && t.url) {
          t.view.webContents.reloadIgnoringCache();
        }
      }
    }
  } catch (_) {
    return { ok: false };
  }
  broadcastState();
  return { ok: true };
});

ipcMain.handle('desktop:reset-tracker-stats', () => {
  tabTrackerReports.clear();
  blockedCount = 0;
  broadcastState();
  return { ok: true };
});

ipcMain.handle('desktop:clear-browsing-data', async () => {
  try {
    await session.defaultSession.clearStorageData();
    await session.defaultSession.clearCache();
    const persistSess = session.fromPartition('persist:omarvio-default');
    await persistSess.clearStorageData();
    await persistSess.clearCache();
    tabTrackerReports.clear();
    desktopGeoDecisions.clear();
    blockedCount = 0;
  } catch (_) {}
  broadcastState();
});

ipcMain.handle('desktop:get-tab-tracker-report', (_e, tabId) => {
  const id = tabId || activeTabId || 'active';
  const entries = Array.from((tabTrackerReports.get(id) || new Map()).values());
  const records = entries.map((e) => ({
    host: e.host,
    company: e.company,
    category: e.category,
    bytesSaved: e.bytesSaved,
    timestamp: e.timestamp,
    blocked: true,
  }));
  return {
    tabId: id,
    records,
    totalBlocked: entries.reduce((acc, item) => acc + item.count, 0),
    totalBytesSaved: entries.reduce((acc, item) => acc + item.bytesSaved, 0),
  };
});

ipcMain.handle('desktop:sleep-tab', (_e, tabId) => {
  const target = tabs.find((t) => t.id === (tabId || activeTabId));
  if (!target) return;
  destroyViewForTab(target);
  target.isSleeping = true;
  layoutViews();
  broadcastState();
});

ipcMain.handle('desktop:sleep-all-background-tabs', () => {
  for (const t of tabs) {
    if (t.id !== activeTabId && t.view) {
      destroyViewForTab(t);
      if (t.url) t.isSleeping = true;
    }
  }
  layoutViews();
  broadcastState();
});

ipcMain.handle('desktop:export-clean-pdf', async (_e, title) => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc) return { ok: false };
  try {
    const pdfBuf = await wc.printToPDF({ printBackground: false, pageSize: 'A4' });
    const safeTitle = String(title || activeTab?.title || 'omarvio-page')
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'omarvio-page';
    const unifiedDir = getUnifiedDownloadsDirDesktop();
    const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Clean PDF',
      defaultPath: path.join(unifiedDir, `${safeTitle}.pdf`),
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return { ok: false };
    fs.writeFileSync(filePath, pdfBuf);
    const sizeLabel = pdfBuf.length >= 1024 * 1024
      ? `${(pdfBuf.length / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(pdfBuf.length / 1024))} KB`;
    registerDesktopDownloadRecord({
      id: `desk-pdf-${Date.now()}`,
      title: path.basename(filePath),
      type: 'pdf',
      size: sizeLabel,
      date: new Date().toLocaleDateString(),
      url: `file://${filePath}`,
      localPath: filePath,
      sourceUrl: activeTab?.url || '',
    });
    return { ok: true, path: filePath };
  } catch (_) {
    return { ok: false };
  }
});

ipcMain.handle('desktop:get-downloads', () => ({
  folder: getUnifiedDownloadsDirDesktop(),
  items: loadDesktopDownloads(),
}));
ipcMain.handle('desktop:reveal-downloads-folder', async () => {
  try {
    await shell.openPath(getUnifiedDownloadsDirDesktop());
    return true;
  } catch (_) {
    return false;
  }
});
ipcMain.handle('desktop:open-download', async (_e, filePath) => {
  try {
    if (!filePath || typeof filePath !== 'string') return false;
    const baseDir = path.resolve(getUnifiedDownloadsDirDesktop());
    const resolved = path.resolve(filePath);
    // Strict directory confinement: prevent opening arbitrary files outside Downloads/OMARVIO
    if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
      return false;
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) return false;
    await shell.openPath(resolved);
    return true;
  } catch (_) {}
  return false;
});
ipcMain.handle('desktop:delete-download', (_e, id) => {
  const list = loadDesktopDownloads();
  const target = list.find((r) => r.id === id);
  if (target?.localPath && fs.existsSync(target.localPath)) {
    try { fs.unlinkSync(target.localPath); } catch (_) {}
  }
  saveDesktopDownloads(list.filter((r) => r.id !== id));
  return true;
});

ipcMain.handle('desktop:set-split-screen', (_e, { enabled, secondUrl = '' } = {}) => {
  const shouldEnable = Boolean(enabled && secondUrl);
  splitScreenUrl = shouldEnable ? normalizeNavigationInput(secondUrl) : '';
  if (!shouldEnable) {
    if (splitView && mainWindow && !mainWindow.isDestroyed()) {
      try {
        mainWindow.contentView.removeChildView(splitView);
        splitView.webContents.close({ waitForBeforeUnload: false });
      } catch (_) {}
    }
    splitView = null;
  } else {
    if (!splitView || splitView.webContents.isDestroyed()) {
      splitView = new WebContentsView({
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          backgroundThrottling: false,
          partition: 'persist:omarvio-default',
        },
      });
      mainWindow.contentView.addChildView(splitView);
      attachNetworkShieldsToSession(splitView.webContents.session);
      attachMediaPermissionsToSession(splitView.webContents.session);
      splitView.webContents.on('did-finish-load', () => applyLivePageScripts(splitView.webContents));
      splitView.webContents.on('render-process-gone', (_ev, details) => {
        if (String(details?.reason || '') === 'clean-exit') return;
        const reloadTarget = splitScreenUrl;
        if (mainWindow && !mainWindow.isDestroyed() && splitView) {
          try { mainWindow.contentView.removeChildView(splitView); } catch (_) {}
        }
        splitView = null;
        if (reloadTarget && mainWindow && !mainWindow.isDestroyed()) {
          setTimeout(() => {
            if (!splitScreenUrl) return;
            splitView = new WebContentsView({
              webPreferences: {
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
                backgroundThrottling: false,
                partition: 'persist:omarvio-default',
              },
            });
            mainWindow.contentView.addChildView(splitView);
            attachNetworkShieldsToSession(splitView.webContents.session);
            attachMediaPermissionsToSession(splitView.webContents.session);
            splitView.webContents.on('did-finish-load', () => applyLivePageScripts(splitView.webContents));
            splitView.webContents.loadURL(splitScreenUrl).catch(() => {});
            layoutViews();
          }, 150);
        }
      });
    }
    splitView.webContents.loadURL(splitScreenUrl);
  }
  layoutViews();
  broadcastState();
});

ipcMain.handle('desktop:open-mini-window', (_e, rawUrl) => {
  const target = normalizeNavigationInput(rawUrl);
  if (!target) return;
  if (miniWindow && !miniWindow.isDestroyed()) {
    try { miniWindow.close(); } catch (_) {}
  }
  miniWindow = new BaseWindow({
    width: 440,
    height: 360,
    alwaysOnTop: true,
    title: 'OMARVIO Mini Window',
    backgroundColor: getWindowBgHexDesktop(),
  });
  const miniView = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      partition: 'persist:omarvio-default',
    },
  });
  miniWindow.contentView.addChildView(miniView);
  attachNetworkShieldsToSession(miniView.webContents.session);
  attachMediaPermissionsToSession(miniView.webContents.session);
  miniView.webContents.on('did-finish-load', () => applyLivePageScripts(miniView.webContents));
  const updateMiniBounds = () => {
    if (!miniWindow || miniWindow.isDestroyed()) return;
    const [w, h] = miniWindow.getContentSize();
    miniView.setBounds({ x: 0, y: 0, width: w, height: h });
  };
  miniWindow.on('resize', updateMiniBounds);
  miniWindow.on('closed', () => { miniWindow = null; });
  updateMiniBounds();
  miniView.webContents.loadURL(target);
});

ipcMain.handle('desktop:install-pwa-window', (_e, { url, title } = {}) => {
  const target = normalizeNavigationInput(url);
  if (!target) return false;
  const appWin = new BaseWindow({
    width: 1120,
    height: 760,
    minWidth: 420,
    minHeight: 520,
    autoHideMenuBar: true,
    title: String(title || '').trim() || 'OMARVIO App',
    backgroundColor: getWindowBgHexDesktop(),
  });
  const appView = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      partition: 'persist:omarvio-default',
    },
  });
  appWin.contentView.addChildView(appView);
  attachNetworkShieldsToSession(appView.webContents.session);
  attachMediaPermissionsToSession(appView.webContents.session);
  appView.webContents.on('did-finish-load', () => applyLivePageScripts(appView.webContents));
  appView.webContents.on('page-title-updated', (_ev, nextTitle) => {
    if (nextTitle && !appWin.isDestroyed()) {
      try { appWin.setTitle(nextTitle); } catch (_) {}
    }
  });
  const syncBounds = () => {
    if (appWin.isDestroyed()) return;
    const [w, h] = appWin.getContentSize();
    appView.setBounds({ x: 0, y: 0, width: w, height: h });
  };
  appWin.on('resize', syncBounds);
  syncBounds();
  appView.webContents.loadURL(target);
  return true;
});

ipcMain.handle('desktop:set-doh-provider', (_e, provider) => {
  applyDoHConfig(provider);
  saveDesktopSettings();
});

ipcMain.handle('desktop:set-focus-config', (_e, jsonConfig) => {
  try {
    const parsed = typeof jsonConfig === 'string' ? JSON.parse(jsonConfig) : jsonConfig;
    if (parsed && typeof parsed === 'object') {
      focusConfig = { ...focusConfig, ...parsed };
      saveDesktopSettings();
      const activeTab = tabs.find((t) => t.id === activeTabId);
      if (activeTab?.view && !activeTab.view.webContents.isDestroyed()) {
        applyLivePageScripts(activeTab.view.webContents);
      }
    }
  } catch (_) {}
});

ipcMain.handle('desktop:set-chameleon-enabled', (_e, enabled) => {
  chameleonEnabled = Boolean(enabled);
  fingerprintShield = chameleonEnabled;
  saveDesktopSettings();
  const activeTab = tabs.find((t) => t.id === activeTabId);
  if (chameleonEnabled && activeTab?.view && !activeTab.view.webContents.isDestroyed()) {
    applyLivePageScripts(activeTab.view.webContents);
  }
  broadcastState();
});

ipcMain.handle('desktop:set-night-filter', (_e, { enabled, warmth = 35 } = {}) => {
  nightFilterEnabled = Boolean(enabled);
  nightWarmth = Number(warmth) || 35;
  saveDesktopSettings();
  const activeTab = tabs.find((t) => t.id === activeTabId);
  if (activeTab?.view && !activeTab.view.webContents.isDestroyed()) {
    applyLivePageScripts(activeTab.view.webContents);
  }
});

ipcMain.handle('desktop:find-in-page', (_e, { query, forward = true } = {}) => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc) return;
  const q = String(query || '').trim();
  if (!q) {
    wc.stopFindInPage('clearSelection');
  } else {
    wc.findInPage(q, { forward: Boolean(forward) });
  }
});

ipcMain.handle('desktop:stop-find-in-page', () => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (wc) {
    wc.stopFindInPage('clearSelection');
  }
});

ipcMain.handle('desktop:set-site-controls', (_e, jsonMap) => {
  try {
    const parsed = typeof jsonMap === 'string' ? JSON.parse(jsonMap) : jsonMap;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      siteControlsMap = parsed;
      saveDesktopSettings();
      const activeTab = tabs.find((t) => t.id === activeTabId);
      if (activeTab?.view && !activeTab.view.webContents.isDestroyed()) {
        applyLivePageScripts(activeTab.view.webContents);
      }
      broadcastState();
    }
  } catch (_) {}
});

ipcMain.handle('desktop:set-slow-net-lite', (_e, enabled) => {
  slowNetLiteEnabled = Boolean(enabled);
  saveDesktopSettings();
  broadcastState();
});

ipcMain.handle('desktop:set-gpu-acceleration', (_e, enabled) => {
  gpuAccelerationEnabled = Boolean(enabled);
  saveDesktopSettings();
  broadcastState();
});

ipcMain.handle('desktop:translate-page', async (_e, { targetLang = 'original', scriptCode = '' } = {}) => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc) return { ok: false };
  const lang = String(targetLang || 'original').trim().toLowerCase();

  try {
    if (lang === 'original') {
      await wc.executeJavaScript(`(() => {
        try {
          if (Array.isArray(window.__omarvioNodeOrigs)) {
            for (const item of window.__omarvioNodeOrigs) {
              if (item && item.n) item.n.nodeValue = item.o;
            }
          }
          if (window.__omarvioOrigTextMap && typeof window.__omarvioOrigTextMap.get === 'function') {
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let n;
            while ((n = w.nextNode())) {
              const o = window.__omarvioOrigTextMap.get(n);
              if (o !== undefined) n.nodeValue = o;
            }
          }
        } catch (_) {}
      })()`, true);
      return { ok: true };
    }

    // CSP-immune Node-process batch translation via Google GTX
    const nodesJson = await wc.executeJavaScript(`(() => {
      try {
        if (!window.__omarvioNodeOrigs) {
          const list = [];
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
              const p = node.parentElement;
              if (!p) return NodeFilter.FILTER_REJECT;
              const t = p.tagName;
              if (t === 'SCRIPT' || t === 'STYLE' || t === 'NOSCRIPT' || t === 'CODE' || t === 'PRE' || t === 'TEXTAREA' || t === 'INPUT' || t === 'SVG') {
                return NodeFilter.FILTER_REJECT;
              }
              return (node.nodeValue || '').trim().length >= 2 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
            }
          });
          let cur;
          while ((cur = w.nextNode()) && list.length < 240) {
            list.push({ n: cur, o: cur.nodeValue || '' });
          }
          window.__omarvioNodeOrigs = list;
        }
        return JSON.stringify(window.__omarvioNodeOrigs.map((it, i) => ({ i, t: it.o })));
      } catch (_) {
        return '[]';
      }
    })()`, true);

    const srcArr = JSON.parse(String(nodesJson || '[]'));
    if (Array.isArray(srcArr) && srcArr.length > 0) {
      const sep = '\n[[OMV]]\n';
      const patches = [];
      let idx = 0;
      while (idx < srcArr.length) {
        const batch = [];
        let len = 0;
        while (idx < srcArr.length && batch.length < 10 && len < 2200) {
          batch.push(srcArr[idx]);
          len += String(srcArr[idx].t || '').length + sep.length;
          idx += 1;
        }
        const joined = batch.map((b) => b.t).join(sep);
        try {
          const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(joined.slice(0, 4500))}`;
          const res = await fetchTimedDesktop(gtxUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }, 4500);
          if (res.ok) {
            const data = await res.json();
            const tr = Array.isArray(data?.[0]) ? data[0].map((s) => (Array.isArray(s) && typeof s[0] === 'string' ? s[0] : '')).join('') : '';
            const parts = tr.split(/\s*\[\[OMV\]\]\s*/);
            if (parts.length === batch.length) {
              batch.forEach((b, k) => {
                if (parts[k] && parts[k].trim()) patches.push({ i: b.i, t: parts[k].trim() });
              });
            }
          }
        } catch (_) {}
      }
      if (patches.length > 0) {
        await wc.executeJavaScript(`(() => {
          try {
            const map = window.__omarvioNodeOrigs;
            const patches = ${JSON.stringify(patches)};
            if (Array.isArray(map)) {
              for (const p of patches) {
                if (map[p.i] && map[p.i].n) map[p.i].n.nodeValue = p.t;
              }
            }
          } catch (_) {}
        })()`, true);
        return { ok: true };
      }
    }

    if (scriptCode && typeof scriptCode === 'string' && scriptCode.length <= 24000 && /^https?:\/\//i.test(String(activeTab?.url || ''))) {
      await wc.executeJavaScript(scriptCode, true);
      return { ok: true };
    }
    return { ok: false };
  } catch (_) {
    if (scriptCode && typeof scriptCode === 'string' && scriptCode.length <= 24000 && /^https?:\/\//i.test(String(activeTab?.url || ''))) {
      try {
        await wc.executeJavaScript(scriptCode, true);
        return { ok: true };
      } catch (_) {}
    }
    return { ok: false };
  }
});

ipcMain.handle('desktop:set-auto-scroll', async (_e, speed) => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc) return;
  const cleanSpeed = Math.max(0, Math.min(300, Math.round(Number(speed) || 0)));
  try {
    await wc.executeJavaScript(`(() => {
      try {
        if (window.__omarvioAutoScrollTimer) {
          cancelAnimationFrame(window.__omarvioAutoScrollTimer);
          window.__omarvioAutoScrollTimer = 0;
        }
        window.__omarvioAutoScrollSpeed = ${cleanSpeed};
        if (${cleanSpeed} <= 0) return;
        let lastTs = performance.now();
        let carry = 0;
        const step = (now) => {
          if (!window.__omarvioAutoScrollSpeed) return;
          const dt = Math.min(100, Math.max(0, now - lastTs));
          lastTs = now;
          carry += (window.__omarvioAutoScrollSpeed * dt) / 1000;
          if (carry >= 1) {
            const px = Math.floor(carry);
            carry -= px;
            window.scrollBy(0, px);
          }
          window.__omarvioAutoScrollTimer = requestAnimationFrame(step);
        };
        window.__omarvioAutoScrollTimer = requestAnimationFrame(step);
      } catch (_) {}
    })()`, true);
  } catch (_) {}
});

ipcMain.handle('desktop:get-process-metrics', () => {
  try {
    const metricsList = app.getAppMetrics();
    let totalKB = 0;
    let rendererKB = 0;
    let totalCpu = 0;
    for (const m of metricsList) {
      const ws = Number(m?.memory?.workingSetSize || 0);
      totalKB += ws;
      if (m?.type === 'Tab' || m?.type === 'Renderer') {
        rendererKB += ws;
      }
      totalCpu += Number(m?.cpu?.percentCPUUsage || 0);
    }
    return {
      totalWorkingSetMB: Math.round((totalKB / 1024) * 10) / 10,
      rendererMB: Math.round((rendererKB / 1024) * 10) / 10,
      cpuPercent: Math.round(totalCpu * 10) / 10,
      processCount: metricsList.length,
    };
  } catch (_) {
    return null;
  }
});

ipcMain.handle('desktop:launch-external', async (_e, { deepLink, fallbackWebUrl } = {}) => {
  const ALLOWED_EXTERNAL_SCHEMES = new Set(['https:', 'http:', 'mailto:', 'tel:', 'sms:', 'tg:', 'whatsapp:', 'market:']);
  try {
    if (deepLink && typeof deepLink === 'string') {
      const parsed = new URL(deepLink.trim());
      if (ALLOWED_EXTERNAL_SCHEMES.has(parsed.protocol.toLowerCase())) {
        await shell.openExternal(parsed.toString());
        return;
      }
    }
  } catch (_) {}
  if (fallbackWebUrl && typeof fallbackWebUrl === 'string') {
    const normalized = normalizeNavigationInput(fallbackWebUrl);
    if (/^https?:\/\//i.test(normalized)) {
      openNewTab(normalized, false);
    }
  }
});

ipcMain.handle('desktop:check-updates', async () => {
  return await checkDesktopUpdate();
});

ipcMain.handle('desktop:download-update', async (_e, downloadUrl) => {
  const target = downloadUrl || availableDesktopUpdate?.downloadUrl;
  if (availableDesktopUpdate?.version) {
    dismissedDesktopUpdateVersion = availableDesktopUpdate.version;
    availableDesktopUpdate = null;
    saveDesktopSettings();
  }
  layoutViews();
  broadcastState();
  if (target && /^https?:\/\//i.test(target)) {
    try {
      await shell.openExternal(target);
    } catch (_) {}
  }
  return true;
});

ipcMain.handle('desktop:dismiss-update', () => {
  if (availableDesktopUpdate?.version) {
    dismissedDesktopUpdateVersion = availableDesktopUpdate.version;
    saveDesktopSettings();
  }
  layoutViews();
  broadcastState();
  return true;
});

ipcMain.handle('desktop:get-active-page-text', async () => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc || !activeTab?.url) {
    return { title: '', url: '', text: '', selectedText: '' };
  }
  try {
    const payload = await wc.executeJavaScript(`(() => {
      const sel = (window.getSelection ? String(window.getSelection() || '') : '').replace(/\\s+/g, ' ').trim().slice(0, 8000);
      const root = document.querySelector('article, main, [role="main"]') || document.body;
      const title = (document.title || '').trim();
      const raw = (root && root.innerText ? root.innerText : (document.body ? document.body.innerText : '')) || '';
      const text = raw.replace(/\\n{3,}/g, '\\n\\n').trim().slice(0, 24000);
      return { title, url: location.href, text, selectedText: sel };
    })()`, true);
    return payload && typeof payload.text === 'string'
      ? payload
      : { title: activeTab.title || '', url: activeTab.url || '', text: '', selectedText: '' };
  } catch (_) {
    return { title: activeTab.title || '', url: activeTab.url || '', text: '', selectedText: '' };
  }
});

ipcMain.handle('desktop:set-tap-to-read', async (event, enabled) => {
  if (!isTrustedShellSender(event)) return { ok: false, enabled: false };
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc || !activeTab?.url) return { ok: false, enabled: false };
  const on = Boolean(enabled);
  const script = on ? `(() => {
    try {
      window.__omarvioTapReadActive = true;
      const speakSnippet = (txt) => {
        if (!('speechSynthesis' in window)) return;
        try { window.speechSynthesis.cancel(); } catch (_) {}
        const clean = String(txt || '').replace(/\\s+/g, ' ').trim().slice(0, 1800);
        if (!clean) return;
        const utter = new SpeechSynthesisUtterance(clean);
        const hasBn = /[\\u0980-\\u09FF]/.test(clean);
        utter.lang = hasBn ? 'bn-BD' : 'en-US';
        const voices = window.speechSynthesis.getVoices() || [];
        const base = utter.lang.split('-')[0].toLowerCase();
        const match = voices.find((v) => v.lang.toLowerCase() === utter.lang.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(base));
        if (match) utter.voice = match;
        utter.onend = () => { const st = document.getElementById('__omvTapStatus'); if (st) st.textContent = 'Tap ON'; };
        utter.onerror = () => { const st = document.getElementById('__omvTapStatus'); if (st) st.textContent = 'Tap ON'; };
        const st = document.getElementById('__omvTapStatus'); if (st) st.textContent = 'Speaking…';
        window.speechSynthesis.speak(utter);
      };
      const cleanup = () => {
        window.__omarvioTapReadActive = false;
        if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
        if (window.__omarvioLastTapEl) {
          window.__omarvioLastTapEl.style.outline = '';
          window.__omarvioLastTapEl.style.backgroundColor = '';
          window.__omarvioLastTapEl = null;
        }
        const bar = document.getElementById('__omvTapPill');
        if (bar) bar.remove();
      };
      window.__omarvioTapCleanup = cleanup;
      let pill = document.getElementById('__omvTapPill');
      if (!pill) {
        pill = document.createElement('div');
        pill.id = '__omvTapPill';
        pill.style.cssText = 'position:fixed;right:16px;bottom:18px;z-index:2147483647;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;background:rgba(15,23,42,0.96);color:#f8fafc;border:1.5px solid #22d3ee;box-shadow:0 10px 28px rgba(0,0,0,0.45);font:600 12px system-ui,-apple-system,sans-serif;cursor:grab;user-select:none;';
        const playBtn = document.createElement('button');
        playBtn.textContent = '⏸';
        playBtn.title = 'Stop / Clear speech';
        playBtn.style.cssText = 'width:28px;height:28px;border:none;border-radius:999px;background:#22d3ee;color:#0f172a;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;';
        playBtn.onclick = (ev) => {
          ev.stopPropagation();
          if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
          const st = document.getElementById('__omvTapStatus'); if (st) st.textContent = 'Tap ON';
        };
        const statusSpan = document.createElement('span');
        statusSpan.id = '__omvTapStatus';
        statusSpan.textContent = 'Tap ON';
        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕';
        closeBtn.title = 'Turn off Tap-to-Read';
        closeBtn.style.cssText = 'width:24px;height:24px;border:none;border-radius:999px;background:#7f1d1d;color:#fecaca;font-size:12px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;';
        closeBtn.onclick = (ev) => { ev.stopPropagation(); cleanup(); };
        pill.appendChild(playBtn);
        pill.appendChild(statusSpan);
        pill.appendChild(closeBtn);
        let dragging = false, sx = 0, sy = 0, startLeft = 0, startTop = 0;
        pill.addEventListener('pointerdown', (ev) => {
          if (ev.target === playBtn || ev.target === closeBtn) return;
          dragging = true;
          sx = ev.clientX; sy = ev.clientY;
          const r = pill.getBoundingClientRect();
          startLeft = r.left; startTop = r.top;
          pill.style.right = 'auto'; pill.style.bottom = 'auto';
          pill.style.left = startLeft + 'px'; pill.style.top = startTop + 'px';
          pill.style.cursor = 'grabbing';
          try { pill.setPointerCapture(ev.pointerId); } catch (_) {}
        });
        pill.addEventListener('pointermove', (ev) => {
          if (!dragging) return;
          const maxL = Math.max(8, window.innerWidth - pill.offsetWidth - 8);
          const maxT = Math.max(8, window.innerHeight - pill.offsetHeight - 8);
          pill.style.left = Math.min(maxL, Math.max(8, startLeft + (ev.clientX - sx))) + 'px';
          pill.style.top = Math.min(maxT, Math.max(8, startTop + (ev.clientY - sy))) + 'px';
        });
        const stopDrag = () => { dragging = false; pill.style.cursor = 'grab'; };
        pill.addEventListener('pointerup', stopDrag);
        pill.addEventListener('pointercancel', stopDrag);
        document.documentElement.appendChild(pill);
      }
      if (!window.__omarvioTapBound) {
        window.__omarvioTapBound = true;
        document.addEventListener('click', (ev) => {
          if (!window.__omarvioTapReadActive) return;
          const p = document.getElementById('__omvTapPill');
          if (p && p.contains(ev.target)) return;
          const el = ev.target && ev.target.closest ? (ev.target.closest('p,h1,h2,h3,h4,h5,h6,li,blockquote,[role="heading"]') || ev.target) : ev.target;
          if (!el) return;
          const txt = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
          if (txt.length < 2) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (window.__omarvioLastTapEl) {
            window.__omarvioLastTapEl.style.outline = '';
            window.__omarvioLastTapEl.style.backgroundColor = '';
          }
          el.style.outline = '2px solid #22d3ee';
          el.style.backgroundColor = 'rgba(34,211,238,0.14)';
          window.__omarvioLastTapEl = el;
          speakSnippet(txt);
        }, true);
      }
      return true;
    } catch (_) { return false; }
  })()` : `(() => { try { if (window.__omarvioTapCleanup) window.__omarvioTapCleanup(); else { window.__omarvioTapReadActive = false; const bar = document.getElementById('__omvTapPill'); if (bar) bar.remove(); } return true; } catch (_) { return false; } })()`;
  try {
    const ok = await wc.executeJavaScript(script, true);
    return { ok: Boolean(ok), enabled: on };
  } catch (_) {
    return { ok: false, enabled: false };
  }
});

ipcMain.handle('desktop:get-tap-to-read-state', async (event) => {
  if (!isTrustedShellSender(event)) return { active: false };
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc || !activeTab?.url) return { active: false };
  try {
    const active = await wc.executeJavaScript('Boolean(window.__omarvioTapReadActive && document.getElementById("__omvTapPill"))', true);
    return { active: Boolean(active) };
  } catch (_) {
    return { active: false };
  }
});

ipcMain.handle('desktop:get-active-media-streams', async () => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc || !activeTab?.url) return [];
  try {
    const streams = await wc.executeJavaScript(`(() => {
      const seen = new Set();
      const out = [];
      const pageTitle = (document.title || 'Active Media').trim();
      const add = (src, kind, duration) => {
        if (!src || src.startsWith('blob:') || src.startsWith('data:') || seen.has(src)) return;
        seen.add(src);
        const low = src.toLowerCase();
        const isHls = low.includes('.m3u8') || low.includes('.mpd');
        const extMatch = low.match(/\\.(mp4|webm|m4v|mov|mp3|m4a|ogg|oga|wav|aac|flac|opus|m3u8|mpd)(?:$|\\?)/i);
        const fmt = extMatch ? extMatch[1].toUpperCase() : (isHls ? 'HLS' : (kind === 'audio' ? 'AUDIO' : 'VIDEO'));
        out.push({
          id: 'dom_' + out.length + '_' + Date.now(),
          type: kind === 'audio' ? 'audio' : 'video',
          title: pageTitle.slice(0, 90),
          src: src,
          duration: (typeof duration === 'number' && Number.isFinite(duration)) ? Math.round(duration) : undefined,
          format: fmt,
          isDirectStream: /\\.(mp4|webm|m4v|mov|mp3|m4a|ogg|oga|wav|aac|flac|opus)($|\\?)/i.test(low),
          isDRM: isHls
        });
      };
      document.querySelectorAll('video, audio').forEach((el) => {
        const kind = el.tagName === 'AUDIO' ? 'audio' : 'video';
        const src = el.currentSrc || el.getAttribute('src') || '';
        if (src) add(src, kind, el.duration);
        el.querySelectorAll('source[src]').forEach((s) => add(s.getAttribute('src') || '', kind, el.duration));
      });
      const ogVid = document.querySelector('meta[property="og:video"], meta[property="og:video:secure_url"]');
      if (ogVid) add(ogVid.getAttribute('content') || '', 'video', undefined);
      const ogAud = document.querySelector('meta[property="og:audio"], meta[property="og:audio:secure_url"]');
      if (ogAud) add(ogAud.getAttribute('content') || '', 'audio', undefined);
      return out.slice(0, 16);
    })()`, true);
    return Array.isArray(streams) ? streams : [];
  } catch (_) {
    return [];
  }
});

ipcMain.handle('desktop:control-active-media', async (_e, opts = {}) => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc) return false;
  const payload = JSON.stringify({
    rate: typeof opts?.rate === 'number' ? Math.max(0.25, Math.min(3, opts.rate)) : undefined,
    gain: typeof opts?.gain === 'number' ? Math.max(1, Math.min(2.5, opts.gain)) : undefined,
    pureAudio: typeof opts?.pureAudio === 'boolean' ? opts.pureAudio : undefined,
    action:
      opts?.action === 'play' ||
      opts?.action === 'pause' ||
      opts?.action === 'toggle' ||
      opts?.action === 'seek' ||
      opts?.action === 'stop'
        ? opts.action
        : undefined,
    seekDeltaSec: typeof opts?.seekDeltaSec === 'number' ? opts.seekDeltaSec : undefined,
  });
  try {
    await wc.executeJavaScript(`((opts) => {
      if (opts.action === 'stop' || opts.action === 'pause') {
        try {
          const yt = document.getElementById('movie_player');
          if (yt) {
            if (typeof yt.pauseVideo === 'function') yt.pauseVideo();
            if (opts.action === 'stop' && typeof yt.stopVideo === 'function') yt.stopVideo();
          }
        } catch(_) {}
      }
      const els = Array.from(document.querySelectorAll('video, audio'));
      els.forEach((el) => {
        try {
          if (typeof opts.rate === 'number') el.playbackRate = opts.rate;
          if (opts.action === 'play') el.play && el.play().catch(()=>{});
          else if (opts.action === 'pause' || opts.action === 'stop') el.pause && el.pause();
          else if (opts.action === 'toggle') {
            if (el.paused) el.play && el.play().catch(()=>{});
            else el.pause && el.pause();
          } else if (opts.action === 'seek' && typeof opts.seekDeltaSec === 'number') {
            el.currentTime = Math.max(0, (el.currentTime || 0) + opts.seekDeltaSec);
          }
          if (typeof opts.pureAudio === 'boolean' && el.tagName === 'VIDEO') {
            el.style.opacity = opts.pureAudio ? '0.02' : '';
            el.style.filter = opts.pureAudio ? 'brightness(0)' : '';
          }
          if (opts.action === 'stop' && window.__omarvioGainCtx && window.__omarvioGainCtx.state === 'running') {
            window.__omarvioGainCtx.suspend().catch(()=>{});
          } else if (typeof opts.gain === 'number') {
            if (!window.__omarvioGainCtx && (window.AudioContext || window.webkitAudioContext)) {
              const AC = window.AudioContext || window.webkitAudioContext;
              window.__omarvioGainCtx = new AC();
            }
            if (window.__omarvioGainCtx && !el.__omarvioGainNode) {
              try {
                const src = window.__omarvioGainCtx.createMediaElementSource(el);
                const g = window.__omarvioGainCtx.createGain();
                src.connect(g);
                g.connect(window.__omarvioGainCtx.destination);
                el.__omarvioGainNode = g;
              } catch(_) {}
            }
            if (el.__omarvioGainNode) {
              if (window.__omarvioGainCtx && window.__omarvioGainCtx.state === 'suspended') {
                window.__omarvioGainCtx.resume().catch(()=>{});
              }
              el.__omarvioGainNode.gain.value = opts.gain;
            }
          }
        } catch(_) {}
      });
      try {
        if (navigator.mediaSession) {
          if (opts.action === 'stop') {
            navigator.mediaSession.playbackState = 'none';
            navigator.mediaSession.metadata = null;
          } else if (opts.action === 'pause') {
            navigator.mediaSession.playbackState = 'paused';
          } else if (opts.action === 'play') {
            navigator.mediaSession.playbackState = 'playing';
          }
        }
      } catch(_) {}
      return els.length > 0;
    })(${payload})`, true);
    return true;
  } catch (_) {
    return false;
  }
});

ipcMain.handle('desktop:autofill-ghost-profile', async (_e, scriptCode = '') => {
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const wc = activeTab?.view && !activeTab.view.webContents.isDestroyed() ? activeTab.view.webContents : null;
  if (!wc || typeof scriptCode !== 'string' || !scriptCode || scriptCode.length > 24000) return 0;
  // Restrict execution strictly to http(s) web pages, never local/file/internal pages
  if (!/^https?:\/\//i.test(String(activeTab?.url || ''))) return 0;
  try {
    const count = await wc.executeJavaScript(scriptCode, true);
    return Number(count || 0);
  } catch (_) {
    return 0;
  }
});

// Zero-Proxy Native Node.js 7-Source Parallel Search Engine
async function fetchTimedDesktop(url, opts = {}, ms = 2500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlDesktop(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

ipcMain.handle('desktop:parallel-search', async (_e, { query, engine = 'omarvio', lang = 'bn' }) => {
  const cleanQ = String(query || '').trim();
  const startMs = Date.now();
  if (!cleanQ) return { engine, query: '', results: [], knowledge: null, meta: { page: 1, tookMs: 0 } };

  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
  const BOT = 'OmarvioBrowserDesktop/2.0';
  const merged = new Map();
  const sourcesResponded = new Set();
  let knowledge = null;

  function addHit(sourceName, rank, item) {
    const cleanUrl = unwrapRedirectUrl(item.url);
    if (!cleanUrl || !cleanUrl.startsWith('http') || !item.title) return;
    sourcesResponded.add(sourceName);
    let key = cleanUrl.toLowerCase();
    try {
      const u = new URL(cleanUrl);
      key = `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '') || '/'}${u.searchParams.get('v') || ''}`;
    } catch (_) {}
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, {
        item: { ...item, url: cleanUrl, sources: [sourceName], source: sourceName },
        sources: new Set([sourceName]),
        minRank: rank,
      });
    } else {
      existing.sources.add(sourceName);
      existing.minRank = Math.min(existing.minRank, rank);
      if (item.snippet && item.snippet.length > (existing.item.snippet || '').length + 12) {
        existing.item.snippet = item.snippet;
      }
      if (!existing.item.thumbnail && item.thumbnail) existing.item.thumbnail = item.thumbnail;
    }
  }

  await Promise.allSettled([
    // 1. DuckDuckGo HTML + Lite fallback + IA
    (async () => {
      const [hRes, iRes] = await Promise.allSettled([
        fetchTimedDesktop(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQ)}`, { headers: { 'User-Agent': UA } }),
        fetchTimedDesktop(`https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQ)}&format=json&no_html=1&skip_disambig=1`, { headers: { 'User-Agent': BOT } }),
      ]);
      let ddgHits = 0;
      if (hRes.status === 'fulfilled' && hRes.value.ok) {
        const html = await hRes.value.text();
        const blocks = html.split(/class="result\s+results_links/);
        for (let i = 1; i < Math.min(blocks.length, 11); i++) {
          const b = blocks[i];
          const tM = b.match(/<a[^>]*class="result__a"[^>]*>([\s\S]*?)<\/a>/);
          const sM = b.match(/<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
          const uM = b.match(/class="result__snippet"[^>]*href="([^"]+)"/) || b.match(/<a[^>]*class="result__a"[^>]*href="([^"]+)"/);
          if (!uM || !tM) continue;
          const url = unwrapRedirectUrl(decodeHtmlDesktop(uM[1]));
          let host = '';
          try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
          addHit('DuckDuckGo', i - 1, {
            title: decodeHtmlDesktop(tM[1].replace(/<[^>]+>/g, '')),
            url,
            displayUrl: host,
            snippet: sM ? decodeHtmlDesktop(sM[1].replace(/<[^>]+>/g, '')) : '',
            category: 'all',
          });
          ddgHits++;
        }
      }
      if (ddgHits === 0) {
        try {
          const liteRes = await fetchTimedDesktop(`https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(cleanQ)}`, { headers: { 'User-Agent': UA } });
          if (liteRes.ok) {
            const lHtml = await liteRes.text();
            const linkRe = /<a[^>]*class=['"]result-link['"][^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi;
            const snipRe = /<td[^>]*class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/gi;
            const snips = Array.from(lHtml.matchAll(snipRe)).map((m) => decodeHtmlDesktop(m[1].replace(/<[^>]+>/g, '')));
            let lIdx = 0;
            for (const m of lHtml.matchAll(linkRe)) {
              if (lIdx >= 8) break;
              const url = unwrapRedirectUrl(decodeHtmlDesktop(m[1]));
              const title = decodeHtmlDesktop(m[2].replace(/<[^>]+>/g, ''));
              if (!url.startsWith('http') || !title) continue;
              let host = '';
              try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
              addHit('DuckDuckGo', lIdx, { title, url, displayUrl: host, snippet: snips[lIdx] || '', category: 'all' });
              lIdx++;
            }
          }
        } catch (_) {}
      }
      if (iRes.status === 'fulfilled' && iRes.value.ok) {
        const d = await iRes.value.json();
        if (d?.AbstractText && d?.AbstractURL && !knowledge) {
          knowledge = { title: d.Heading || cleanQ, summary: d.AbstractText, url: d.AbstractURL, source: d.AbstractSource || 'DuckDuckGo' };
        }
      }
    })(),
    // 2. Bing
    (async () => {
      const res = await fetchTimedDesktop(`https://www.bing.com/search?q=${encodeURIComponent(cleanQ)}`, { headers: { 'User-Agent': UA } });
      if (!res.ok) return;
      const html = await res.text();
      const blocks = html.split('<li class="b_algo"');
      for (let i = 1; i < Math.min(blocks.length, 11); i++) {
        const b = blocks[i];
        const tM = b.match(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h2>/);
        if (!tM) continue;
        const url = unwrapRedirectUrl(decodeHtmlDesktop(tM[1]));
        const sM = b.match(/<p[^>]*>([\s\S]*?)<\/p>/);
        let host = '';
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
        addHit('Bing', i - 1, {
          title: decodeHtmlDesktop(tM[2].replace(/<[^>]+>/g, '')),
          url,
          displayUrl: host,
          snippet: sM ? decodeHtmlDesktop(sM[1].replace(/<[^>]+>/g, '')) : '',
          category: 'all',
        });
      }
    })(),
    // 3. Wikipedia (bn + en)
    (async () => {
      const hosts = lang === 'bn' ? ['bn.wikipedia.org', 'en.wikipedia.org'] : ['en.wikipedia.org'];
      for (const h of hosts) {
        const res = await fetchTimedDesktop(`https://${h}/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=5&prop=pageimages|extracts|info&inprop=url&exintro=1&explaintext=1&exchars=320&pithumbsize=480`, { headers: { 'User-Agent': BOT } });
        if (!res.ok) continue;
        const data = await res.json();
        const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
        pages.forEach((p, idx) => {
          const url = p.fullurl || `https://${h}/?curid=${p.pageid}`;
          if (!knowledge && p.extract && p.extract.length > 40) {
            knowledge = { title: p.title, summary: p.extract, url, source: h === 'bn.wikipedia.org' ? 'বাংলা উইকিপিডিয়া' : 'Wikipedia', thumbnail: p.thumbnail?.source };
          }
          addHit('Wikipedia', idx, {
            title: `${p.title} — Wikipedia`,
            url,
            displayUrl: h,
            snippet: p.extract || '',
            category: 'wiki',
            thumbnail: p.thumbnail?.source,
          });
        });
      }
    })(),
    // 4. Google News RSS
    (async () => {
      const gn = lang === 'bn' ? 'hl=bn&gl=BD&ceid=BD:bn' : 'hl=en-US&gl=US&ceid=US:en';
      const res = await fetchTimedDesktop(`https://news.google.com/rss/search?q=${encodeURIComponent(cleanQ)}&${gn}`, { headers: { 'User-Agent': UA } });
      if (!res.ok) return;
      const xml = await res.text();
      const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
      blocks.slice(0, 5).forEach((b, idx) => {
        const title = decodeHtmlDesktop((b.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, ''));
        const link = (b.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '').trim();
        addHit('Google', idx + 2, { title, url: link, displayUrl: 'news.google.com', snippet: 'Google News', category: 'news' });
      });
    })(),
    // 5. GitHub + StackOverflow
    (async () => {
      const [gh, so] = await Promise.allSettled([
        fetchTimedDesktop(`https://api.github.com/search/repositories?q=${encodeURIComponent(cleanQ)}&per_page=3`, { headers: { 'User-Agent': BOT } }),
        fetchTimedDesktop(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=stackoverflow&q=${encodeURIComponent(cleanQ)}&pagesize=3`, { headers: { 'User-Agent': BOT } }),
      ]);
      if (gh.status === 'fulfilled' && gh.value.ok) {
        const d = await gh.value.json();
        (d?.items || []).slice(0, 3).forEach((r, idx) => addHit('GitHub', idx + 3, { title: `${r.full_name} — GitHub`, url: r.html_url, displayUrl: `github.com/${r.full_name}`, snippet: r.description || '', category: 'tech' }));
      }
      if (so.status === 'fulfilled' && so.value.ok) {
        const d = await so.value.json();
        (d?.items || []).slice(0, 3).forEach((qItem, idx) => addHit('GitHub', idx + 4, { title: decodeHtmlDesktop(qItem.title), url: qItem.link, displayUrl: 'stackoverflow.com', snippet: `StackOverflow · ${qItem.answer_count || 0} answers`, category: 'tech' }));
      }
    })(),
    // 6. Qwant Open API (keyless)
    (async () => {
      const res = await fetchTimedDesktop(`https://api.qwant.com/v3/search/web?q=${encodeURIComponent(cleanQ)}&count=8&locale=en_US&offset=0&safesearch=1`, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (!res.ok) return;
      const d = await res.json();
      const items = d?.data?.result?.items?.mainline?.flatMap((m) => m?.items || []) || d?.data?.result?.items || [];
      items.slice(0, 8).forEach((it, idx) => {
        if (!it?.url || !it?.title) return;
        let host = '';
        try { host = new URL(it.url).hostname.replace(/^www\./, ''); } catch (_) {}
        addHit('Qwant', idx + 1, { title: decodeHtmlDesktop(it.title), url: it.url, displayUrl: host, snippet: decodeHtmlDesktop(it.desc || it.snippet || ''), category: 'all' });
      });
    })(),
    // 7. Mojeek Web HTML (keyless)
    (async () => {
      const res = await fetchTimedDesktop(`https://www.mojeek.com/search?q=${encodeURIComponent(cleanQ)}`, { headers: { 'User-Agent': UA } });
      if (!res.ok) return;
      const html = await res.text();
      const blocks = html.split(/<li[^>]*class="[^"]*\bresults-standard\b[^"]*"/);
      for (let i = 1; i < Math.min(blocks.length, 8); i++) {
        const b = blocks[i];
        const tM = b.match(/<a[^>]*class="title"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
        if (!tM) continue;
        const url = unwrapRedirectUrl(decodeHtmlDesktop(tM[1]));
        const sM = b.match(/<p[^>]*class="s"[^>]*>([\s\S]*?)<\/p>/);
        let host = '';
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
        addHit('Mojeek', i, { title: decodeHtmlDesktop(tM[2].replace(/<[^>]+>/g, '')), url, displayUrl: host, snippet: sM ? decodeHtmlDesktop(sM[1].replace(/<[^>]+>/g, '')) : '', category: 'all' });
      }
    })(),
    // 8. Wikidata + Hacker News + OpenAlex (keyless open knowledge & research)
    (async () => {
      const lCode = lang === 'bn' ? 'bn' : 'en';
      const [wd, hn, oa] = await Promise.allSettled([
        fetchTimedDesktop(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(cleanQ)}&language=${lCode}&uselang=${lCode}&format=json&origin=*&limit=4`, { headers: { 'User-Agent': BOT } }),
        fetchTimedDesktop(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cleanQ)}&hitsPerPage=5`, { headers: { 'User-Agent': BOT } }),
        fetchTimedDesktop(`https://api.openalex.org/works?search=${encodeURIComponent(cleanQ)}&per-page=4`, { headers: { 'User-Agent': BOT } }),
      ]);
      if (wd.status === 'fulfilled' && wd.value.ok) {
        const d = await wd.value.json();
        (d?.search || []).slice(0, 4).forEach((it, idx) => {
          const rawUrl = String(it.concepturi || it.url || '');
          const url = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
          if (!url || !it.label) return;
          addHit('Wikidata', idx + 3, { title: String(it.label), url, displayUrl: 'wikidata.org', snippet: String(it.description || 'Wikidata entity'), category: 'wiki' });
        });
      }
      if (hn.status === 'fulfilled' && hn.value.ok) {
        const d = await hn.value.json();
        (d?.hits || []).slice(0, 5).forEach((it, idx) => {
          const url = it.url || (it.objectID ? `https://news.ycombinator.com/item?id=${it.objectID}` : '');
          if (!url || !it.title) return;
          let host = 'news.ycombinator.com';
          try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
          addHit('Hacker News', idx + 2, { title: String(it.title), url, displayUrl: host, snippet: `Hacker News · ${it.points || 0} points · ${it.num_comments || 0} comments`, category: 'tech' });
        });
      }
      if (oa.status === 'fulfilled' && oa.value.ok) {
        const d = await oa.value.json();
        (d?.results || []).slice(0, 4).forEach((it, idx) => {
          const url = it.doi || it.id || '';
          const title = String(it.title || '').trim();
          if (!url || !title) return;
          let host = 'openalex.org';
          try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
          addHit('OpenAlex', idx + 3, { title, url, displayUrl: host, snippet: `Research paper · ${it.publication_year || ''} · ${it.cited_by_count || 0} citations`, category: 'doc' });
        });
      }
    })(),
  ]);

  let fallbackUsed = false;
  if (merged.size < 6) {
    fallbackUsed = true;
    const searxMirrors = [
      `https://searx.be/search?q=${encodeURIComponent(cleanQ)}&format=json&language=${lang === 'bn' ? 'bn' : 'en'}`,
      `https://searx.tiekoetter.com/search?q=${encodeURIComponent(cleanQ)}&format=json&language=${lang === 'bn' ? 'bn' : 'en'}`,
    ];
    for (const sUrl of searxMirrors) {
      try {
        const sr = await fetchTimedDesktop(sUrl, { headers: { 'User-Agent': BOT, Accept: 'application/json' } }, 2400);
        if (!sr.ok) continue;
        const sd = await sr.json();
        (sd?.results || []).slice(0, 10).forEach((r, idx) => {
          if (!r?.url || !r?.title) return;
          let host = '';
          try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch (_) {}
          addHit('SearXNG', idx + 1, { title: decodeHtmlDesktop(r.title), url: r.url, displayUrl: host, snippet: decodeHtmlDesktop(r.content || ''), category: 'all' });
        });
        if (merged.size >= 8) break;
      } catch (_) {}
    }
  }

  const lowerQ = cleanQ.toLowerCase();
  const tokens = lowerQ.split(/\s+/).filter((t) => t.length >= 2);
  const scored = Array.from(merged.values()).map((entry) => {
    const srcs = Array.from(entry.sources);
    let score = (srcs.length - 1) * 40 + Math.max(0, 14 - entry.minRank) * 3;
    const lt = entry.item.title.toLowerCase();
    const ls = (entry.item.snippet || '').toLowerCase();
    if (lt.includes(lowerQ)) score += 28;
    else if (ls.includes(lowerQ)) score += 14;
    if (tokens.length > 0) {
      let tm = 0;
      for (const tok of tokens) if (lt.includes(tok) || ls.includes(tok)) tm++;
      score += (tm / tokens.length) * 26;
      if (tm === 0 && srcs.length === 1) score -= 18;
    }
    return { ...entry.item, sources: srcs, source: srcs[0], score: Math.round(score * 10) / 10 };
  });
  scored.sort((a, b) => (b.score || 0) - (a.score || 0));

  return {
    engine: engine || 'omarvio',
    query: cleanQ,
    results: scored.slice(0, 32),
    knowledge,
    meta: {
      page: 1,
      tookMs: Date.now() - startMs,
      cached: false,
      fallbackUsed,
      sourcesQueried: ['Bing', 'DuckDuckGo', 'Qwant', 'Mojeek', 'Google', 'Wikipedia', 'Wikidata', 'Hacker News', 'OpenAlex', 'GitHub', ...(fallbackUsed ? ['SearXNG'] : [])],
      sourcesResponded: Array.from(sourcesResponded),
    },
  };
});

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    const localDoc = findSupportedLocalDocArg(commandLine);
    if (localDoc) {
      openLocalFileInUi(localDoc);
      return;
    }
    const extUrl = findExternalUrlArg(commandLine);
    if (extUrl) {
      openNewTab(normalizeNavigationInput(extUrl), false);
    }
  });

  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (app.isReady() && chromeUiReady) {
      openLocalFileInUi(filePath);
    } else {
      queuedStartupFilePath = filePath;
    }
  });

  app.whenReady().then(() => {
    try {
      const cleanFallbackUa = String(app.userAgentFallback || '')
        .replace(/Chrome\/\d+(?:\.\d+){1,3}/i, 'Chrome/133.0.0.0')
        .replace(/\s*Electron\/[^\s]+/gi, '')
        .replace(/\s*omarvio[^\s]*/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (cleanFallbackUa) app.userAgentFallback = cleanFallbackUa;
    } catch (_) {}
    loadDesktopSettings();
    setupNetworkShields();
    const startupDoc = findSupportedLocalDocArg(process.argv.slice(1));
    if (startupDoc && !queuedStartupFilePath) {
      queuedStartupFilePath = startupDoc;
    }
    createWindow();
    const startupUrl = findExternalUrlArg(process.argv.slice(1));
    if (startupUrl) {
      openNewTab(normalizeNavigationInput(startupUrl), false);
    }
    setTimeout(() => { checkDesktopUpdate().catch(() => {}); }, 2200);
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
