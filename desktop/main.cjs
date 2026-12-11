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
const CURRENT_DESKTOP_VERSION = String(DESKTOP_BINDING.version || DESKTOP_PKG.version || DESKTOP_BINDING.desktopSemver || '2.0.32').trim();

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
let decoyTimerHandle = null;
let energySaverEnabled = false;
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
  if (/^(fc|fd|fe[89ab])/i.test(h)) return true;
  return false;
}

function shouldBypassChameleonDesktop(rawUrl) {
  const lower = String(rawUrl || '').toLowerCase();
  return /(?:youtube\.com|youtu\.be|googlevideo\.com|accounts\.google\.com|facebook\.com|fb\.com|messenger\.com|instagram\.com|twitch\.tv|vimeo\.com|recaptcha|hcaptcha|challenges\.cloudflare\.com|turnstile)/.test(lower);
}

function isCnameCloakedTrackerDesktop(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/\.+$/, '');
  if (!h) return false;
  if (/^(metrics|telemetry|pixel|track|clk|collector|smetrics)\./i.test(h)) {
    const cached = desktopCnameCache.get(h);
    if (cached && cached.expires > Date.now()) return cached.blocked;
    if (!desktopCnameInFlight.has(h) && desktopCnameCache.size < 600) {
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

const CHAMELEON_ANTI_FINGERPRINT_JS = `(() => {
  try {
    if (window.__omarvioChameleonActive) return;
    window.__omarvioChameleonActive = true;
    const hostKey = String((window.location && window.location.hostname) || 'omarvio');
    let hSeed = 17;
    for (let i = 0; i < hostKey.length; i++) hSeed = ((hSeed * 31) + hostKey.charCodeAt(i)) & 0x7fffffff;
    const seed = (hSeed % 977) + 17;
    const rectDelta = ((seed % 5) - 2) * 0.0004;
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      try {
        const ctx = this.getContext('2d');
        if (ctx && this.width > 0 && this.height > 0) {
          ctx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
          ctx.fillRect(0, 0, 1, 1);
        }
      } catch (_) {}
      return origToDataURL.apply(this, arguments);
    };
    const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function() {
      const img = origGetImageData.apply(this, arguments);
      try {
        if (img && img.data && img.data.length >= 4) {
          img.data[0] = img.data[0] ^ (seed & 1);
          img.data[1] = img.data[1] ^ ((seed >> 1) & 1);
        }
      } catch (_) {}
      return img;
    };
    if (CanvasRenderingContext2D.prototype.measureText) {
      const origMT = CanvasRenderingContext2D.prototype.measureText;
      CanvasRenderingContext2D.prototype.measureText = function() {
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
    const patchGL = (proto) => {
      if (!proto || !proto.getParameter) return;
      const origGet = proto.getParameter;
      proto.getParameter = function(p) {
        if (p === 37445) return 'Google Inc. (ARM)';
        if (p === 37446) return 'ANGLE (ARM, Mali-G78 OpenGL ES 3.2)';
        return origGet.apply(this, arguments);
      };
    };
    if (typeof WebGLRenderingContext !== 'undefined') patchGL(WebGLRenderingContext.prototype);
    if (typeof WebGL2RenderingContext !== 'undefined') patchGL(WebGL2RenderingContext.prototype);
    const origRect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function() {
      const r = origRect.apply(this, arguments);
      try {
        if (r && rectDelta !== 0) {
          return { x: r.x + rectDelta, y: r.y + rectDelta, width: r.width + rectDelta, height: r.height + rectDelta, top: r.top + rectDelta, right: r.right + rectDelta, bottom: r.bottom + rectDelta, left: r.left + rectDelta, toJSON() { return this; } };
        }
      } catch (_) {}
      return r;
    };
    if (typeof AudioBuffer !== 'undefined' && AudioBuffer.prototype.getChannelData) {
      const origGCD = AudioBuffer.prototype.getChannelData;
      AudioBuffer.prototype.getChannelData = function() {
        const arr = origGCD.apply(this, arguments);
        try { if (arr && arr.length > 0 && !arr.__omvNoise) { arr.__omvNoise = true; arr[0] += ((seed % 7) - 3) * 0.000001; } } catch (_) {}
        return arr;
      };
    }
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4, configurable: true });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
  } catch (_) {}
})();`;

function attributeTrackerHostDesktop(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (host.includes('doubleclick') || host.includes('googlesyndication') || host.includes('googleadservices') || host.includes('adservice.google')) {
    return { company: 'Google Ads', category: 'Ads' };
  }
  if (host.includes('google-analytics') || host.includes('googletagmanager')) {
    return { company: 'Google Analytics', category: 'Analytics' };
  }
  if (host.includes('facebook') || host.includes('fb')) {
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
  if (focusConfig.hideShorts) {
    rules.push('ytd-rich-section-renderer, ytd-reel-shelf-renderer, [aria-label*="Shorts" i], ytm-reel-shelf-renderer { display: none !important; }');
  }
  if (focusConfig.hideReels) {
    rules.push('[aria-label*="Reels" i], [data-pagelet*="Reels" i] { display: none !important; }');
  }
  if (focusConfig.hideCookieBanners) {
    rules.push('[id*="cookie" i][class*="banner" i], [id*="consent" i], .cc-window, #onetrust-consent-sdk, [aria-label*="cookie" i][role="dialog"] { display: none !important; }');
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
  const applyJitter = Boolean(behavioralJitter) && !shouldBypassChameleonDesktop(currentUrl);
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
          Object.defineProperty(document, 'referrer', { get: () => '', configurable: true });
          if (document.head && !document.querySelector('meta[name="referrer"]')) {
            const m = document.createElement('meta');
            m.name = 'referrer';
            m.content = 'no-referrer';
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
        const patchCtx = (Ctx) => {
          if (!Ctx || !Ctx.prototype || !Ctx.prototype.createOscillator || Ctx.prototype.__omvU) return;
          Ctx.prototype.__omvU = true;
          const origOsc = Ctx.prototype.createOscillator;
          Ctx.prototype.createOscillator = function() {
            const osc = origOsc.apply(this, arguments);
            try {
              const fp = osc.frequency;
              if (fp && fp.setValueAtTime) {
                const origSet = fp.setValueAtTime.bind(fp);
                fp.setValueAtTime = (val, t) => origSet((typeof val === 'number' && val >= 17500) ? 0 : val, t);
              }
            } catch (_) {}
            return osc;
          };
        };
        patchCtx(window.AudioContext);
        patchCtx(window.webkitAudioContext);
        patchCtx(window.OfflineAudioContext);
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
        const stripFile = (file) => new Promise((resolve) => {
          if (!file || !/^image\\/(jpeg|jpg|png|webp)$/i.test(file.type || '')) return resolve(file);
          const u = URL.createObjectURL(file), im = new Image();
          im.onload = () => {
            try {
              const c = document.createElement('canvas'); c.width = im.naturalWidth || 1; c.height = im.naturalHeight || 1;
              const cx = c.getContext('2d');
              if (!cx) { URL.revokeObjectURL(u); return resolve(file); }
              cx.drawImage(im, 0, 0);
              const m = /^image\\/png$/i.test(file.type) ? 'image/png' : (/^image\\/webp$/i.test(file.type) ? 'image/webp' : 'image/jpeg');
              c.toBlob((b) => { URL.revokeObjectURL(u); resolve(b ? new File([b], file.name, { type: m, lastModified: Date.now() }) : file); }, m, 0.92);
            } catch (_) { URL.revokeObjectURL(u); resolve(file); }
          };
          im.onerror = () => { URL.revokeObjectURL(u); resolve(file); };
          im.src = u;
        });
        document.addEventListener('change', (ev) => {
          const inp = ev && ev.target;
          if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return;
          if (inp.dataset && inp.dataset.omarvioCleanPass === '1') { delete inp.dataset.omarvioCleanPass; return; }
          if (!inp.files || !inp.files.length || typeof DataTransfer === 'undefined') return;
          if (!Array.from(inp.files).some((f) => /^image\\/(jpeg|jpg|png|webp)$/i.test(f.type || ''))) return;
          ev.stopImmediatePropagation(); ev.preventDefault();
          Promise.all(Array.from(inp.files).map(stripFile)).then((cf) => {
            try {
              const dt = new DataTransfer(); cf.forEach((f) => { if (f) dt.items.add(f); });
              inp.dataset.omarvioCleanPass = '1'; inp.files = dt.files;
              inp.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (_) {}
          });
        }, true);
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
          { brand: 'bKash', re: /\\b(?:bkash|বিকাশ)\\b/i, domains: ['bkash.com', 'bka.sh'] },
          { brand: 'Nagad', re: /\\b(?:nagad|নগদ)\\b/i, domains: ['nagad.com.bd', 'mynagad.com'] },
          { brand: 'PayPal', re: /\\bpaypal\\b/i, domains: ['paypal.com', 'paypalobjects.com'] },
          { brand: 'Google', re: /\\b(?:google\\s+account|sign\\s+in.*google)\\b/i, domains: ['google.com', 'googleapis.com', 'youtube.com'] },
          { brand: 'Facebook', re: /\\b(?:facebook|log\\s*in\\s*to\\s*facebook)\\b/i, domains: ['facebook.com', 'fb.com', 'messenger.com'] },
          { brand: 'Binance', re: /\\bbinance\\b/i, domains: ['binance.com', 'binance.us'] }
        ];
        setTimeout(() => {
          try {
            if (document.getElementById('omarvio-phishing-banner')) return;
            const host = String((window.location && window.location.hostname) || '').toLowerCase();
            if (!host || !document.querySelector('input[type="password"], input[autocomplete*="one-time-code"], input[name*="pin" i], input[name*="otp" i]')) return;
            const txt = (document.title || '') + ' ' + (document.body ? (document.body.innerText || '').slice(0, 3000) : '');
            for (const b of BRANDS) {
              if (!b.domains.some((d) => host === d || host.endsWith('.' + d)) && b.re.test(txt)) {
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
  wc.executeJavaScript(buildDesktopRuntimeShieldsScript(currentUrl), true).catch(() => {});
  if ((chameleonEnabled || fingerprintShield) && !shouldBypassChameleonDesktop(currentUrl)) {
    wc.executeJavaScript(CHAMELEON_ANTI_FINGERPRINT_JS, true).catch(() => {});
  }
  if (/youtube\.com|youtu\.be|music\.youtube\.com|vimeo\.com|soundcloud\.com|twitch\.tv|facebook\.com/.test(currentUrl)) {
    const mediaContinuityScript = `(() => {
      try {
        if (window.__omarvioMediaBgPatched) return;
        window.__omarvioMediaBgPatched = true;
        try { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); } catch(_) {}
        try { Object.defineProperty(document, 'webkitHidden', { configurable: true, get: () => false }); } catch(_) {}
        try { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); } catch(_) {}
        try { Object.defineProperty(document, 'webkitVisibilityState', { configurable: true, get: () => 'visible' }); } catch(_) {}
        try { document.hasFocus = () => true; } catch(_) {}
        const blockVis = (e) => { try { e.stopImmediatePropagation(); } catch(_) {} };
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
    if (typeof raw.energySaverEnabled === 'boolean') energySaverEnabled = raw.energySaverEnabled;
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
          energySaverEnabled,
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
    if ((host.includes('facebook.com') || host === 'l.instagram.com') && (parsed.pathname.includes('l.php') || parsed.pathname.includes('/flx/warn/') || host === 'l.instagram.com')) {
      const target = parsed.searchParams.get('u');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if (host.endsWith('youtube.com') && parsed.pathname.startsWith('/redirect')) {
      const target = parsed.searchParams.get('q');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
    if (host.includes('bing.com') && parsed.pathname.startsWith('/ck/a')) {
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
    themeMode,
    energySaverEnabled,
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
      : 'persist:omarvio-default';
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
    const cleanUa = String(app.userAgentFallback || wc.getUserAgent() || '')
      .replace(/Chrome\/\d+(?:\.\d+){1,3}/i, 'Chrome/133.0.0.0')
      .replace(/\s*Electron\/[^\s]+/gi, '')
      .replace(/\s*omarvio[^\s]*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleanUa) wc.setUserAgent(cleanUa);
  } catch (_) {}
  webContentsTabMap.set(wc.id, tab.id);
  attachNetworkShieldsToSession(wc.session);
  if (tab.isSandboxed) {
    try {
      wc.session.setPermissionRequestHandler((_wc, _perm, callback) => callback(false));
    } catch (_) {}
  }

  wc.on('page-title-updated', (_e, title) => {
    tab.title = title || tab.url || 'Webpage';
    broadcastState();
  });
  wc.on('did-navigate', (_e, navUrl) => {
    if (!String(navUrl || '').startsWith('data:text/html')) {
      tab.url = navUrl;
    }
    tabTrackerReports.delete(tab.id);
    broadcastState();
  });
  wc.on('did-navigate-in-page', (_e, navUrl) => {
    if (!String(navUrl || '').startsWith('data:text/html')) {
      tab.url = navUrl;
    }
    broadcastState();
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
  wc.setWindowOpenHandler(({ url }) => {
    if (url) openNewTab(unwrapRedirectUrl(url), tab.isIncognito, { isSandboxed: tab.isSandboxed });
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

function attachNetworkShieldsToSession(targetSession) {
  if (!targetSession || shieldedSessions.has(targetSession)) return;
  shieldedSessions.add(targetSession);

  targetSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    if (chromeShellView && !chromeShellView.webContents.isDestroyed() && details.webContentsId === chromeShellView.webContents.id) {
      return callback({ cancel: false });
    }
    if (!adBlockEnabled || !details.url.startsWith('http')) {
      return callback({ cancel: false });
    }
    try {
      const unwrapped = unwrapRedirectUrl(details.url);
      if (unwrapped !== details.url && details.resourceType === 'mainFrame') {
        return callback({ redirectURL: unwrapped });
      }
      const u = new URL(details.url);
      const hostLower = u.hostname.toLowerCase();
      if (localNetworkShield && details.resourceType !== 'mainFrame' && isPrivateOrLocalHostDesktop(hostLower)) {
        const initiatorUrl = details.referrer || '';
        let initiatorIsPrivate = false;
        try {
          if (initiatorUrl) initiatorIsPrivate = isPrivateOrLocalHostDesktop(new URL(initiatorUrl).hostname);
        } catch (_) {}
        if (!initiatorIsPrivate) {
          blockedCount += 1;
          return callback({ cancel: true });
        }
      }
      const blockedByCname = cnameShield && details.resourceType !== 'mainFrame' && isCnameCloakedTrackerDesktop(hostLower);
      if (blockedByCname || (details.resourceType !== 'mainFrame' && hostMatchesSet(hostLower, AD_AND_TRACKER_DOMAINS))) {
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
      let stripped = false;
      for (const param of TRACKING_QUERY_PARAMS) {
        if (u.searchParams.has(param)) {
          u.searchParams.delete(param);
          stripped = true;
        }
      }
      if ((hostLower.endsWith('youtube.com') || hostLower.endsWith('youtu.be') || hostLower.endsWith('spotify.com')) && u.searchParams.has('si')) {
        u.searchParams.delete('si');
        stripped = true;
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
        stripped = true;
      }
      if (stripped) {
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
    if (doNotTrackEnabled) {
      headers['DNT'] = '1';
      headers['Sec-GPC'] = '1';
    } else {
      delete headers['DNT'];
      delete headers['dnt'];
      delete headers['Sec-GPC'];
      delete headers['sec-gpc'];
    }
    if (stripReferrer) {
      const rawRef = headers['Referer'] || headers['referer'];
      if (rawRef) {
        try {
          const refOrigin = new URL(rawRef).origin;
          const reqOrigin = new URL(details.url).origin;
          if (refOrigin !== reqOrigin) {
            delete headers['Referer'];
            delete headers['referer'];
          }
        } catch (_) {
          delete headers['Referer'];
          delete headers['referer'];
        }
      }
    }
    callback({ requestHeaders: headers });
  });
}

function attachMediaPermissionsToSession(targetSession) {
  if (!targetSession || targetSession.__omarvioMediaPermsBound) return;
  targetSession.__omarvioMediaPermsBound = true;
  const ALLOWED_PERMS = new Set(['media', 'mediaKeySystem', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write']);
  const isTrustedMediaOrigin = (originUrl) => {
    const u = String(originUrl || '').trim();
    return /^https:\/\//i.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(u) || /^file:\/\//i.test(u);
  };
  try {
    targetSession.setPermissionRequestHandler((wc, permission, callback, details) => {
      const reqUrl = details?.requestingUrl || wc?.getURL?.() || '';
      if (ALLOWED_PERMS.has(permission) && isTrustedMediaOrigin(reqUrl)) {
        return callback(true);
      }
      callback(false);
    });
    targetSession.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
      const origin = requestingOrigin || wc?.getURL?.() || '';
      return ALLOWED_PERMS.has(permission) && isTrustedMediaOrigin(origin);
    });
  } catch (_) {}
}

function setupNetworkShields() {
  attachNetworkShieldsToSession(session.defaultSession);
  attachNetworkShieldsToSession(session.fromPartition('persist:omarvio-default'));
  attachMediaPermissionsToSession(session.defaultSession);
  attachMediaPermissionsToSession(session.fromPartition('persist:omarvio-default'));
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
    if (!raw) return '';
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      return `omv-ss:${safeStorage.encryptString(raw).toString('base64')}`;
    }
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', EPHEMERAL_FALLBACK_VAULT_KEY, iv);
    const enc = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `omv-aes:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
  } catch (_) {
    return '';
  }
});

ipcMain.handle('desktop:vault-unprotect', (_e, cipherText) => {
  try {
    const raw = String(cipherText || '');
    if (raw.startsWith('omv-ss:') && safeStorage && safeStorage.isEncryptionAvailable()) {
      const buf = Buffer.from(raw.slice(7), 'base64');
      return safeStorage.decryptString(buf);
    }
    if (raw.startsWith('omv-aes:')) {
      const parts = raw.slice(8).split(':');
      if (parts.length !== 3) return '';
      const decipher = crypto.createDecipheriv('aes-256-gcm', EPHEMERAL_FALLBACK_VAULT_KEY, Buffer.from(parts[0], 'base64'));
      decipher.setAuthTag(Buffer.from(parts[1], 'base64'));
      const dec = Buffer.concat([decipher.update(Buffer.from(parts[2], 'base64')), decipher.final()]);
      return dec.toString('utf8');
    }
    return raw;
  } catch (_) {
    return '';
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

ipcMain.handle('desktop:clear-browsing-data', async () => {
  try {
    await session.defaultSession.clearStorageData();
    await session.defaultSession.clearCache();
    const persistSess = session.fromPartition('persist:omarvio-default');
    await persistSess.clearStorageData();
    await persistSess.clearCache();
    tabTrackerReports.clear();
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
    const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Clean PDF',
      defaultPath: path.join(app.getPath('downloads'), `${safeTitle}.pdf`),
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return { ok: false };
    fs.writeFileSync(filePath, pdfBuf);
    return { ok: true, path: filePath };
  } catch (_) {
    return { ok: false };
  }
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

ipcMain.handle('desktop:launch-external', async (_e, { deepLink, fallbackWebUrl } = {}) => {
  try {
    if (deepLink && !/^javascript:/i.test(deepLink)) {
      await shell.openExternal(String(deepLink));
      return;
    }
  } catch (_) {}
  if (fallbackWebUrl) {
    openNewTab(normalizeNavigationInput(String(fallbackWebUrl)), false);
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
    return { title: '', url: '', text: '' };
  }
  try {
    const payload = await wc.executeJavaScript(`(() => {
      const root = document.querySelector('article, main, [role="main"]') || document.body;
      const title = (document.title || '').trim();
      const raw = (root && root.innerText ? root.innerText : (document.body ? document.body.innerText : '')) || '';
      const text = raw.replace(/\\n{3,}/g, '\\n\\n').trim().slice(0, 24000);
      return { title, url: location.href, text };
    })()`, true);
    return payload && typeof payload.text === 'string'
      ? payload
      : { title: activeTab.title || '', url: activeTab.url || '', text: '' };
  } catch (_) {
    return { title: activeTab.title || '', url: activeTab.url || '', text: '' };
  }
});

// Zero-Cloudflare-Load Native Node.js 7-Source Parallel Search Engine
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
    // 1. DuckDuckGo HTML + IA
    (async () => {
      const [hRes, iRes] = await Promise.allSettled([
        fetchTimedDesktop(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQ)}`, { headers: { 'User-Agent': UA } }),
        fetchTimedDesktop(`https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQ)}&format=json&no_html=1&skip_disambig=1`, { headers: { 'User-Agent': BOT } }),
      ]);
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
        }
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
        const res = await fetchTimedDesktop(`https://${h}/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=3&prop=pageimages|extracts|info&inprop=url&exintro=1&explaintext=1&exchars=240&pithumbsize=480`, { headers: { 'User-Agent': BOT } });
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
  ]);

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
      fallbackUsed: false,
      sourcesQueried: ['Bing', 'DuckDuckGo', 'Google', 'Wikipedia', 'GitHub'],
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
