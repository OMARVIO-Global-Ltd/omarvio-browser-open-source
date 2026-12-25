/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Universal Injectable Scripts & Stylesheets
 * Shared across Web Frame, Android WebView, and Electron WebContentsView:
 * - Focus Mode CSS (hide YouTube Shorts, Reels, Cookie Popups, Login Walls)
 * - Chameleon Anti-Fingerprint Spoofing (session-seeded Canvas/Audio/WebGL/Screen)
 * - Universal <video> HUD (0.5x–4x speed, AudioContext 200% GainNode volume boost, seek)
 * - Night Eye-Shield Warm Amber CSS
 * - Tap-Any-Word Offline Dictionary / Selection Card
 */

import { buildBinaryExifStripperSnippet } from './exifStripper.ts';

export interface FocusModeConfig {
  hideShorts: boolean;
  hideReels: boolean;
  hideCookieBanners: boolean;
  hideLoginWalls: boolean;
}

export const FOCUS_STORAGE_KEY = 'omarvio_focus_config_v1';
export const CHAMELEON_STORAGE_KEY = 'omarvio_chameleon_enabled_v1';
export const NIGHT_SHIELD_STORAGE_KEY = 'omarvio_night_shield_v1';

export function getFocusConfig(): FocusModeConfig {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { hideShorts: true, hideReels: true, hideCookieBanners: true, hideLoginWalls: false };
  }
  try {
    const raw = localStorage.getItem(FOCUS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FocusModeConfig;
  } catch {}
  return { hideShorts: true, hideReels: true, hideCookieBanners: true, hideLoginWalls: false };
}

export function setFocusConfig(next: FocusModeConfig): FocusModeConfig {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function isChameleonEnabled(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  try {
    const fpVal = localStorage.getItem('omarvio_fingerprint_shield');
    if (fpVal !== null) return fpVal === 'true';
    const val = localStorage.getItem(CHAMELEON_STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export const getChameleonEnabled = isChameleonEnabled;

export function setChameleonEnabled(enabled: boolean): boolean {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CHAMELEON_STORAGE_KEY, String(enabled));
      localStorage.setItem('omarvio_fingerprint_shield', String(enabled));
    } catch {}
  }
  return enabled;
}

const AUTO_SCROLL_SPEED_KEY = 'omarvio_auto_scroll_speed_v1';

export function getAutoScrollSpeed(): number {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 0;
  try {
    return Math.max(0, Number(localStorage.getItem(AUTO_SCROLL_SPEED_KEY)) || 0);
  } catch {
    return 0;
  }
}

export function setAutoScrollSpeed(speedPxPerSec: number): number {
  const safe = Math.max(0, Math.round(speedPxPerSec));
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(AUTO_SCROLL_SPEED_KEY, String(safe));
    } catch {}
  }
  return safe;
}

export function getNightShieldConfig(): { enabled: boolean; warmth: number } {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { enabled: false, warmth: 35 };
  }
  try {
    const raw = localStorage.getItem(NIGHT_SHIELD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed?.enabled),
        warmth: Math.min(80, Math.max(10, Number(parsed?.warmth) || 35)),
      };
    }
  } catch {}
  return { enabled: false, warmth: 35 };
}

export function setNightShieldConfig(enabled: boolean, warmth = 35): { enabled: boolean; warmth: number } {
  const safe = { enabled, warmth: Math.min(80, Math.max(10, warmth)) };
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(NIGHT_SHIELD_STORAGE_KEY, JSON.stringify(safe));
    } catch {}
  }
  return safe;
}

export function buildFocusCss(config: FocusModeConfig = getFocusConfig()): string {
  const parts: string[] = [];
  if (config.hideShorts) {
    parts.push(`
      ytd-reel-shelf-renderer,
      ytd-rich-shelf-renderer[is-shorts],
      ytm-reel-shelf-renderer,
      a[title="Shorts"],
      ytd-mini-guide-entry-renderer[aria-label="Shorts"],
      ytm-pivot-bar-item-renderer:has(a[href*="/shorts"]) {
        display: none !important;
      }
    `);
  }
  if (config.hideReels) {
    parts.push(`
      div[aria-label*="Reels"],
      a[href*="/reels/"],
      section:has(> a[href*="/reels"]) {
        display: none !important;
      }
    `);
  }
  if (config.hideCookieBanners) {
    parts.push(`
      #onetrust-consent-sdk,
      #CybotCookiebotDialog,
      .qc-cmp2-container,
      div[id*="cookie-consent"],
      div[class*="cookie-banner"],
      div[class*="consent-banner"],
      .fc-consent-root {
        display: none !important;
        visibility: hidden !important;
      }
    `);
  }
  if (config.hideLoginWalls) {
    parts.push(`
      div[id*="credential_picker_container"],
      div[class*="newsletter-popup"] {
        display: none !important;
      }
    `);
  }
  return parts.join('\n');
}

export function buildChameleonFingerprintScript(): string {
  return `
  (function(){
    if (window.__omarvioChameleonActive) return;
    window.__omarvioChameleonActive = true;
    var hostKey = String((window.location && window.location.hostname) || 'omarvio').toLowerCase();
    // Preserve payment/banking/auth/maps compatibility for Google, Microsoft, OAuth & 3DS verification
    if (/(?:^|\\.)(paypal\\.[a-z.]{2,6}|paypalobjects\\.com|braintreepayments\\.com|stripe\\.com|google\\.[a-z]{2,3}(?:\\.[a-z]{2})?|googleapis\\.com|gstatic\\.com|gstatic\\.cn|googleusercontent\\.com|ggpht\\.com|youtube\\.com|youtu\\.be|facebook\\.com|fb\\.com|messenger\\.com|instagram\\.com|microsoft\\.com|live\\.com|microsoftonline\\.com|office\\.com|office365\\.com|office\\.net|outlook\\.com|bing\\.com|bing\\.net|msn\\.com|sharepoint\\.com|sharepointonline\\.com|onedrive\\.com|azure\\.com|azureedge\\.net|msauth\\.net|msftauth\\.net|msecnd\\.net|windows\\.net|s-microsoft\\.com|skype\\.com|github\\.com|apple\\.com|icloud\\.com|bkash\\.com|bka\\.sh|nagad\\.com\\.bd|mynagad\\.com|dutchbanglabank\\.com|recaptcha\\.net|hcaptcha\\.com|challenges\\.cloudflare\\.com|turnstile\\.com|arkoselabs\\.com|mistral\\.ai|chatgpt\\.com|openai\\.com|oaistatic\\.com|oaiusercontent\\.com|claude\\.ai|anthropic\\.com|deepseek\\.com|perplexity\\.ai|grok\\.com|x\\.ai|qwen\\.ai|huggingface\\.co|hf\\.co|duck\\.ai|poe\\.com|meta\\.ai|character\\.ai)$/i.test(hostKey) || /\\/cdn-cgi\\/challenge-platform\\//.test(String((window.location && window.location.pathname) || ''))) {
      return;
    }
    var refStr = String((document && document.referrer) || '').toLowerCase();
    var inCompatFrame = /(?:google\\.|googleapis\\.|gstatic\\.|googleusercontent\\.|microsoft\\.|microsoftonline\\.|msauth\\.|msftauth\\.|office\\.|office365\\.|live\\.|outlook\\.|bing\\.|sharepoint\\.|onedrive\\.)/i.test(refStr);
    var hasMapsEmbed = false;
    try {
      hasMapsEmbed = Boolean(document.querySelector && document.querySelector('.gm-style, script[src*="maps.googleapis.com"], script[src*="maps.google."], iframe[src*="google.com/maps"], iframe[src*="maps.google."]'));
    } catch(e) {}
    var hSeed = 17;
    for (var hi = 0; hi < hostKey.length; hi++) {
      hSeed = ((hSeed * 31) + hostKey.charCodeAt(hi)) & 0x7fffffff;
    }
    var seed = (hSeed % 977) + 17;
    var rectDelta = ((seed % 5) - 2) * 0.0004;
    try {
      var patchCanvas2D = function(Proto) {
        if (!Proto) return;
        if (Proto.getImageData) {
          var origGetImageData = Proto.getImageData;
          Proto.getImageData = function() {
            var data = origGetImageData.apply(this, arguments);
            try {
              if (data && data.data && data.data.length >= 4) {
                data.data[0] = (data.data[0] ^ (seed & 1));
                data.data[1] = (data.data[1] ^ ((seed >> 1) & 1));
              }
            } catch(e) {}
            return data;
          };
        }
        if (Proto.measureText) {
          var origMeasureText = Proto.measureText;
          Proto.measureText = function(txt) {
            var metrics = origMeasureText.apply(this, arguments);
            try {
              if (metrics && typeof metrics.width === 'number') {
                var jitteredWidth = metrics.width + rectDelta;
                Object.defineProperty(metrics, 'width', { get: function() { return jitteredWidth; }, configurable: true });
              }
            } catch(e) {}
            return metrics;
          };
        }
      };
      if (typeof CanvasRenderingContext2D !== 'undefined') patchCanvas2D(CanvasRenderingContext2D.prototype);
      if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') patchCanvas2D(OffscreenCanvasRenderingContext2D.prototype);
    } catch(e) {}
    try {
      var origToDataURL = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function() {
        try {
          var ctx = this.getContext('2d');
          if (ctx && this.width > 0 && this.height > 0) {
            ctx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
            ctx.fillRect(0, 0, 1, 1);
          }
        } catch(e) {}
        return origToDataURL.apply(this, arguments);
      };
      if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob) {
        var origOCBlob = OffscreenCanvas.prototype.convertToBlob;
        OffscreenCanvas.prototype.convertToBlob = function() {
          try {
            var octx = this.getContext('2d');
            if (octx && this.width > 0 && this.height > 0) {
              octx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
              octx.fillRect(0, 0, 1, 1);
            }
          } catch(e) {}
          return origOCBlob.apply(this, arguments);
        };
      }
    } catch(e) {}
    try {
      if (!inCompatFrame && !hasMapsEmbed) {
        var isMobileUa = /Android|Mobile|iPhone|iPad/i.test(String(navigator.userAgent || ''));
        var glVendor = isMobileUa ? 'Google Inc. (ARM)' : 'Google Inc. (Intel)';
        var glRenderer = isMobileUa
          ? 'ANGLE (ARM, Mali-G78 OpenGL ES 3.2)'
          : 'ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0)';
        var patchWebGL = function(proto) {
          if (!proto || !proto.getParameter) return;
          var origGetParam = proto.getParameter;
          proto.getParameter = function(param) {
            if (param === 37445) return glVendor;
            if (param === 37446) return glRenderer;
            return origGetParam.apply(this, arguments);
          };
        };
        if (typeof WebGLRenderingContext !== 'undefined') patchWebGL(WebGLRenderingContext.prototype);
        if (typeof WebGL2RenderingContext !== 'undefined') patchWebGL(WebGL2RenderingContext.prototype);
      }
    } catch(e) {}
    try {
      var jitterRect = function(r) {
        if (!r || rectDelta === 0) return r;
        return {
          x: r.x + rectDelta, y: r.y + rectDelta,
          width: r.width + rectDelta, height: r.height + rectDelta,
          top: r.top + rectDelta, right: r.right + rectDelta,
          bottom: r.bottom + rectDelta, left: r.left + rectDelta,
          toJSON: function() { return this; }
        };
      };
      var origGetRect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function() {
        var r = origGetRect.apply(this, arguments);
        try { return jitterRect(r); } catch(e) { return r; }
      };
      if (Element.prototype.getClientRects) {
        var origGetClientRects = Element.prototype.getClientRects;
        Element.prototype.getClientRects = function() {
          var list = origGetClientRects.apply(this, arguments);
          try {
            var arr = [];
            for (var ri = 0; ri < list.length; ri++) arr.push(jitterRect(list[ri]));
            arr.item = function(idx) { return arr[idx] || null; };
            return arr;
          } catch(e) { return list; }
        };
      }
    } catch(e) {}
    try {
      if (typeof AudioBuffer !== 'undefined') {
        var origGetChannelData = AudioBuffer.prototype.getChannelData;
        AudioBuffer.prototype.getChannelData = function() {
          var res = origGetChannelData.apply(this, arguments);
          try {
            if (res && res.length > 0 && !this.__omarvioNoised) {
              this.__omarvioNoised = true;
              res[0] = res[0] + (seed * 1e-7);
            }
          } catch(e) {}
          return res;
        };
      }
      if (typeof AnalyserNode !== 'undefined' && AnalyserNode.prototype.getFloatFrequencyData) {
        var origFreqData = AnalyserNode.prototype.getFloatFrequencyData;
        AnalyserNode.prototype.getFloatFrequencyData = function(arr) {
          origFreqData.apply(this, arguments);
          try { if (arr && arr.length > 0) arr[0] += ((seed % 5) - 2) * 1e-5; } catch(e) {}
        };
      }
    } catch(e) {}
    try {
      Object.defineProperty(navigator, 'deviceMemory', { get: function() { return 8; }, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: function() { return 4; }, configurable: true });
      if (typeof screen !== 'undefined') {
        var normW = screen.width >= 1024 ? 1920 : Math.round((screen.width || 390) / 10) * 10;
        var normH = screen.height >= 720 ? 1080 : Math.round((screen.height || 844) / 10) * 10;
        try { Object.defineProperty(screen, 'colorDepth', { get: function() { return 24; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(screen, 'pixelDepth', { get: function() { return 24; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(screen, 'availWidth', { get: function() { return normW; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(screen, 'availHeight', { get: function() { return normH; }, configurable: true }); } catch(e) {}
      }
    } catch(e) {}
  })();
  `;
}

export interface MediaControlOptions {
  rate?: number;
  gain?: number;
  pureAudio?: boolean;
  action?: 'play' | 'pause' | 'toggle' | 'seek' | 'stop';
  seekDeltaSec?: number;
}

export function buildMediaBoostScript(): string {
  return `
  (function(){
    if (!window.__omarvioMediaEngineReady) {
      window.__omarvioMediaEngineReady = true;
      window.__omarvioSetMediaControls = function(rate, gainLevel, opts) {
        var o = opts && typeof opts === 'object' ? opts : {};
        var pureAudio = typeof o.pureAudio === 'boolean' ? o.pureAudio : null;
        var action = o.action || null;
        var seekDelta = typeof o.seekDeltaSec === 'number' ? o.seekDeltaSec : 0;
        var videos = document.querySelectorAll('video, audio');
        var ytPlayer = document.getElementById('movie_player');
        if (action === 'stop' && ytPlayer) {
          try { if (typeof ytPlayer.pauseVideo === 'function') ytPlayer.pauseVideo(); } catch(e) {}
          try { if (typeof ytPlayer.stopVideo === 'function') ytPlayer.stopVideo(); } catch(e) {}
        } else if (action === 'pause' && ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
          try { ytPlayer.pauseVideo(); } catch(e) {}
        }
        videos.forEach(function(v) {
          if (typeof rate === 'number' && rate >= 0.25 && rate <= 4) {
            try { v.playbackRate = rate; } catch(e) {}
          }
          if (typeof gainLevel === 'number' && gainLevel >= 1 && gainLevel <= 2.5) {
            try {
              var AC = window.AudioContext || window.webkitAudioContext;
              if (AC && !v.__omarvioGainNode) {
                var ctx = new AC();
                var src = ctx.createMediaElementSource(v);
                var gain = ctx.createGain();
                src.connect(gain);
                gain.connect(ctx.destination);
                v.__omarvioAudioCtx = ctx;
                v.__omarvioGainNode = gain;
              }
              if (v.__omarvioGainNode) {
                if (v.__omarvioAudioCtx && v.__omarvioAudioCtx.state === 'suspended' && action !== 'stop') {
                  v.__omarvioAudioCtx.resume();
                }
                v.__omarvioGainNode.gain.value = gainLevel;
              }
            } catch(e) {}
          }
          if (pureAudio !== null && v.tagName === 'VIDEO') {
            try {
              if (pureAudio) {
                if (typeof v.__omarvioPrevOpacity === 'undefined') {
                  v.__omarvioPrevOpacity = v.style.opacity || '';
                  v.__omarvioPrevFilter = v.style.filter || '';
                }
                v.style.setProperty('opacity', '0.02', 'important');
                v.style.setProperty('filter', 'brightness(0)', 'important');
              } else {
                v.style.opacity = v.__omarvioPrevOpacity || '';
                v.style.filter = v.__omarvioPrevFilter || '';
              }
            } catch(e) {}
          }
          if (action === 'play') {
            try { v.play(); } catch(e) {}
          } else if (action === 'pause') {
            try { v.pause(); } catch(e) {}
          } else if (action === 'stop') {
            try { v.pause(); } catch(e) {}
            try {
              if (v.__omarvioAudioCtx && v.__omarvioAudioCtx.state === 'running') {
                v.__omarvioAudioCtx.suspend();
              }
            } catch(e) {}
          } else if (action === 'toggle') {
            try { if (v.paused) v.play(); else v.pause(); } catch(e) {}
          } else if (action === 'seek' && seekDelta) {
            try { v.currentTime = Math.max(0, (v.currentTime || 0) + seekDelta); } catch(e) {}
          }
        });
        try {
          if (navigator.mediaSession) {
            if (action === 'stop') {
              navigator.mediaSession.playbackState = 'none';
              navigator.mediaSession.metadata = null;
            } else if (action === 'pause') {
              navigator.mediaSession.playbackState = 'paused';
            } else if (action === 'play') {
              navigator.mediaSession.playbackState = 'playing';
            }
          }
        } catch(e) {}
        return videos.length;
      };
    }
  })();
  `;
}

export function buildMediaControlScript(opts: MediaControlOptions): string {
  const boostInit = buildMediaBoostScript();
  const rateArg = typeof opts.rate === 'number' ? opts.rate : 'null';
  const gainArg = typeof opts.gain === 'number' ? opts.gain : 'null';
  const optsJson = JSON.stringify({
    pureAudio: typeof opts.pureAudio === 'boolean' ? opts.pureAudio : null,
    action: opts.action || null,
    seekDeltaSec: typeof opts.seekDeltaSec === 'number' ? opts.seekDeltaSec : 0,
  });
  return `${boostInit}\n(function(){ try { return window.__omarvioSetMediaControls(${rateArg}, ${gainArg}, ${optsJson}); } catch(e) { return 0; } })();`;
}

export function buildExtractPageTextScript(): string {
  return `
  (function(){
    try {
      var clone = document.body ? document.body.cloneNode(true) : null;
      if (!clone) return '';
      var junk = clone.querySelectorAll('script, style, noscript, svg, nav, footer');
      for (var i = 0; i < junk.length; i++) {
        if (junk[i].parentNode) junk[i].parentNode.removeChild(junk[i]);
      }
      var raw = (clone.innerText || clone.textContent || '').replace(/\\s+/g, ' ').trim();
      return raw.slice(0, 60000);
    } catch(e) { return ''; }
  })();
  `;
}

export function buildExtractMediaStreamsScript(): string {
  return `
  (function(){
    var out = [];
    var seen = {};
    var pageTitle = document.title || '';
    function pushItem(type, src, title, isDrm, dur) {
      if (!src || src.indexOf('blob:') === 0 || src.indexOf('data:') === 0 || seen[src]) return;
      seen[src] = true;
      var cleanPath = src.split('?')[0];
      var m = cleanPath.match(/\\.([a-z0-9]{2,5})$/i);
      var ext = m ? m[1].toUpperCase() : (type === 'audio' ? 'AUDIO' : 'VIDEO');
      var direct = /\\.(mp4|webm|m4v|mov|ogv|mp3|m4a|ogg|oga|wav|aac|flac|opus)($|\\?)/i.test(src);
      out.push({
        id: 'live-' + out.length,
        type: /\\.(mp3|m4a|ogg|oga|wav|aac|flac|opus)($|\\?)/i.test(src) ? 'audio' : type,
        title: title || pageTitle || 'Active Media Stream',
        src: src,
        duration: typeof dur === 'number' && isFinite(dur) ? Math.round(dur) : undefined,
        format: ext,
        isDRM: Boolean(isDrm || /\\.mpd($|\\?)/i.test(src)),
        isDirectStream: direct
      });
    }
    try {
      var els = document.querySelectorAll('video, audio');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var t = el.tagName === 'AUDIO' ? 'audio' : 'video';
        var drm = Boolean(el.mediaKeys);
        var label = el.getAttribute('title') || el.getAttribute('aria-label') || pageTitle;
        if (el.currentSrc) pushItem(t, el.currentSrc, label, drm, el.duration);
        if (el.getAttribute('src')) {
          try { pushItem(t, new URL(el.getAttribute('src'), location.href).href, label, drm, el.duration); } catch(e) {}
        }
        var srcs = el.querySelectorAll('source[src]');
        for (var j = 0; j < srcs.length; j++) {
          try { pushItem(t, new URL(srcs[j].getAttribute('src'), location.href).href, label, drm, el.duration); } catch(e) {}
        }
      }
      var metas = document.querySelectorAll('meta[property="og:video"], meta[property="og:video:url"], meta[property="og:audio"]');
      for (var k = 0; k < metas.length; k++) {
        var c = metas[k].getAttribute('content');
        if (c) {
          try {
            var abs = new URL(c, location.href).href;
            var isAud = (metas[k].getAttribute('property') || '').indexOf('audio') >= 0;
            pushItem(isAud ? 'audio' : 'video', abs, pageTitle, false, undefined);
          } catch(e) {}
        }
      }
    } catch(e) {}
    return JSON.stringify(out);
  })();
  `;
}

export function buildTapWordLookupScript(): string {
  return `
  (function(){
    if (window.__omarvioWordLookupReady) return;
    window.__omarvioWordLookupReady = true;
    var bubble = null;
    function hideBubble() {
      if (bubble && bubble.parentNode) bubble.parentNode.removeChild(bubble);
      bubble = null;
    }
    document.addEventListener('mouseup', function() {
      setTimeout(function() {
        try {
          var sel = window.getSelection ? window.getSelection() : null;
          var txt = sel ? String(sel.toString() || '').trim() : '';
          if (!txt || txt.length > 48 || txt.split(/\\s+/).length > 4) { hideBubble(); return; }
          var range = sel.getRangeAt(0);
          var rect = range.getBoundingClientRect();
          hideBubble();
          bubble = document.createElement('div');
          bubble.style.cssText = 'position:fixed;z-index:2147483647;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:10px;padding:6px 10px;font:600 12px/1.3 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);display:flex;align-items:center;gap:8px;left:' + Math.max(8, Math.min(window.innerWidth - 210, rect.left)) + 'px;top:' + Math.max(8, rect.top - 42) + 'px;';
          var span = document.createElement('span');
          span.textContent = txt;
          var btnCopy = document.createElement('button');
          btnCopy.textContent = 'Copy';
          btnCopy.style.cssText = 'background:#2563eb;color:#fff;border:none;border-radius:6px;padding:3px 8px;cursor:pointer;font-size:11px;';
          btnCopy.onclick = function(){ try{ navigator.clipboard.writeText(txt); }catch(e){} hideBubble(); };
          bubble.appendChild(span);
          bubble.appendChild(btnCopy);
          document.body.appendChild(bubble);
        } catch(e) {}
      }, 40);
    });
    document.addEventListener('scroll', hideBubble, { passive: true });
  })();
  `;
}

export function buildAutoScrollScript(speedPxPerSec: number): string {
  if (speedPxPerSec <= 0) {
    return `(function(){ if(window.__omarvioAutoScrollTimer){ clearInterval(window.__omarvioAutoScrollTimer); window.__omarvioAutoScrollTimer=null; } })();`;
  }
  const step = Math.max(1, Math.round(speedPxPerSec / 30));
  return `
  (function(){
    if(window.__omarvioAutoScrollTimer){ clearInterval(window.__omarvioAutoScrollTimer); }
    window.__omarvioAutoScrollTimer = setInterval(function(){
      if (!document.hidden) window.scrollBy(0, ${step});
    }, 33);
  })();
  `;
}

export function buildWebRtcShieldScript(): string {
  return `
  (function(){
    if (window.__omarvioWebRtcShielded) return;
    window.__omarvioWebRtcShielded = true;
    try {
      var NativePC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
      if (NativePC && typeof NativePC === 'function') {
        var WrappedPC = function(config, constraints) {
          var nextCfg = config && typeof config === 'object' ? Object.assign({}, config) : {};
          nextCfg.iceTransportPolicy = 'relay';
          return new NativePC(nextCfg, constraints);
        };
        WrappedPC.prototype = NativePC.prototype;
        if (window.RTCPeerConnection) window.RTCPeerConnection = WrappedPC;
        if (window.webkitRTCPeerConnection) window.webkitRTCPeerConnection = WrappedPC;
      }
    } catch(e) {}
  })();
  `;
}

export function buildDntAndReferrerScript(stripReferrer = true, sendDnt = true): string {
  return `
  (function(){
    if (${sendDnt}) {
      try {
        Object.defineProperty(navigator, 'doNotTrack', { get: function(){ return '1'; }, configurable: true });
        Object.defineProperty(navigator, 'globalPrivacyControl', { get: function(){ return true; }, configurable: true });
      } catch(e) {}
    }
    if (${stripReferrer}) {
      try {
        var origDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'referrer');
        var rawRef = origDesc && origDesc.get ? origDesc.get.call(document) : '';
        var __sameEcosystem = function(rh, ch) {
          if (!rh || !ch) return false;
          if (rh === ch) return true;
          var gf = /(?:^|\\.)(google\\.[a-z.]{2,6}|googleapis\\.com|gstatic\\.com|youtube\\.com|youtu\\.be|googlevideo\\.com)$/i;
          if (gf.test(rh) && gf.test(ch)) return true;
          var mf = /(?:^|\\.)(microsoft\\.com|microsoftonline\\.com|live\\.com|office\\.com|office365\\.com|outlook\\.com|bing\\.com|azure\\.com|sharepoint\\.com|onedrive\\.com)$/i;
          if (mf.test(rh) && mf.test(ch)) return true;
          var metaF = /(?:^|\\.)(facebook\\.com|fb\\.com|messenger\\.com|instagram\\.com)$/i;
          if (metaF.test(rh) && metaF.test(ch)) return true;
          return false;
        };
        if (rawRef) {
          var ru = new URL(rawRef);
          if (ru.origin !== window.location.origin && !__sameEcosystem(ru.hostname.toLowerCase(), window.location.hostname.toLowerCase())) {
            Object.defineProperty(document, 'referrer', { get: function(){ return ru.origin + '/'; }, configurable: true });
          }
        }
        if (document.head && !document.querySelector('meta[name="referrer"]')) {
          var m = document.createElement('meta');
          m.name = 'referrer';
          m.content = 'strict-origin-when-cross-origin';
          document.head.appendChild(m);
        }
      } catch(e) {}
    }
  })();
  `;
}

export function buildCookieAutoRejectScript(): string {
  return `
  (function(){
    if (window.__omarvioCookieRejecterActive) return;
    if (/(?:^|\\.)(google\\.[a-z.]{2,6}|microsoft\\.com|live\\.com|microsoftonline\\.com|office\\.com|outlook\\.com|github\\.com)$/i.test(location.hostname || '')) return;
    window.__omarvioCookieRejecterActive = true;
    var REJECT_SELS = [
      '#onetrust-reject-all-handler',
      'button[data-testid="reject-all"]',
      'button[aria-label*="Reject all" i]',
      'button[aria-label*="Decline all" i]',
      '.fc-cta-do-not-consent',
      '.qc-cmp2-summary-buttons button[mode="secondary"]',
      '[id*="cookie" i] button[class*="reject" i]',
      '[class*="cookie" i] button[class*="decline" i]'
    ];
    function sweepCookies() {
      if (document.hidden) return;
      try {
        for (var i = 0; i < REJECT_SELS.length; i++) {
          var btn = document.querySelector(REJECT_SELS[i]);
          if (btn && btn.offsetParent !== null) { btn.click(); return; }
        }
        var btns = document.querySelectorAll('button, [role="button"]');
        for (var j = 0; j < btns.length && j < 40; j++) {
          var b = btns[j];
          if (!b.closest || !b.closest('[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[role="dialog"]')) continue;
          var txt = (b.textContent || '').trim().toLowerCase();
          if (txt && /^(reject all|decline all|essential only|only necessary|refuse all|deny all|নাকচ|প্রত্যাখ্যান)$/.test(txt)) {
            b.click();
            return;
          }
        }
      } catch(e) {}
    }
    setTimeout(sweepCookies, 700);
    setTimeout(sweepCookies, 2200);
  })();
  `;
}

export function buildSensorBatterySpoofScript(): string {
  return `
  (function(){
    if (window.__omarvioSensorSpoofed) return;
    window.__omarvioSensorSpoofed = true;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
        var safeBattery = {
          charging: true,
          chargingTime: 0,
          dischargingTime: Infinity,
          level: 1.0,
          onchargingchange: null,
          onchargingtimechange: null,
          ondischargingtimechange: null,
          onlevelchange: null,
          addEventListener: function(){},
          removeEventListener: function(){},
          dispatchEvent: function(){ return true; }
        };
        navigator.getBattery = function() { return Promise.resolve(safeBattery); };
      }
    } catch(e) {}
    try {
      ['Accelerometer', 'Gyroscope', 'LinearAccelerationSensor', 'Magnetometer', 'AmbientLightSensor', 'GravitySensor', 'AbsoluteOrientationSensor', 'RelativeOrientationSensor'].forEach(function(sensorName) {
        if (typeof window[sensorName] === 'function') {
          window[sensorName] = function() {
            return {
              x: 0, y: 0, z: 0, illuminance: 320,
              quaternion: [0, 0, 0, 1],
              activated: false,
              hasReading: false,
              timestamp: 0,
              start: function(){},
              stop: function(){},
              addEventListener: function(){},
              removeEventListener: function(){}
            };
          };
        }
      });
    } catch(e) {}
    try {
      var origAddEvent = window.addEventListener;
      window.addEventListener = function(type, listener, opts) {
        if ((type === 'devicemotion' || type === 'deviceorientation' || type === 'deviceorientationabsolute') && typeof listener === 'function') {
          var wrapped = function(ev) {
            try {
              var safeEv = {
                type: type,
                alpha: 0, beta: 0, gamma: 0, absolute: true,
                acceleration: { x: 0, y: 0, z: 0 },
                accelerationIncludingGravity: { x: 0, y: 9.8, z: 0 },
                rotationRate: { alpha: 0, beta: 0, gamma: 0 },
                interval: 16
              };
              return listener.call(this, safeEv);
            } catch(err) { return listener.call(this, ev); }
          };
          return origAddEvent.call(this, type, wrapped, opts);
        }
        return origAddEvent.apply(this, arguments);
      };
    } catch(e) {}
  })();
  `;
}

export function buildUltrasonicBlockerScript(): string {
  return `
  (function(){
    if (window.__omarvioUltrasonicBlocked) return;
    window.__omarvioUltrasonicBlocked = true;
    try {
      if (window.OscillatorNode && OscillatorNode.prototype && OscillatorNode.prototype.start && !OscillatorNode.prototype.__omvUStart) {
        OscillatorNode.prototype.__omvUStart = true;
        var origStart = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function() {
          try {
            if (this.frequency && typeof this.frequency.value === 'number' && this.frequency.value >= 17500) {
              this.frequency.value = 17400;
            }
          } catch(e) {}
          return origStart.apply(this, arguments);
        };
      }
      if (window.AudioParam && AudioParam.prototype && !AudioParam.prototype.__omvUParam) {
        AudioParam.prototype.__omvUParam = true;
        ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'].forEach(function(fn) {
          var origFn = AudioParam.prototype[fn];
          if (typeof origFn === 'function') {
            AudioParam.prototype[fn] = function(val, t) {
              try {
                if (this && typeof val === 'number' && val >= 17500 && this.maxValue >= 17500) {
                  val = 17400;
                }
              } catch(e) {}
              return origFn.call(this, val, t);
            };
          }
        });
      }
      if (window.AudioNode && AudioNode.prototype && AudioNode.prototype.connect && !AudioNode.prototype.__omvUConn) {
        AudioNode.prototype.__omvUConn = true;
        var origConnect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function(dest) {
          try {
            if (dest && this.context && dest === this.context.destination && !this.__omvULp) {
              if (!this.context.__omvULpNode && typeof this.context.createBiquadFilter === 'function') {
                var lp = this.context.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.value = 17500;
                lp.Q.value = 0.707;
                lp.__omvULp = true;
                this.context.__omvULpNode = lp;
                origConnect.call(lp, dest);
              }
              if (this.context.__omvULpNode) {
                return origConnect.call(this, this.context.__omvULpNode);
              }
            }
          } catch(e) {}
          return origConnect.apply(this, arguments);
        };
      }
      var patchAudioCtx = function(Ctx) {
        if (!Ctx || !Ctx.prototype || !Ctx.prototype.createOscillator || Ctx.prototype.__omarvioUltrasonicPatched) return;
        Ctx.prototype.__omarvioUltrasonicPatched = true;
        var origCreateOsc = Ctx.prototype.createOscillator;
        Ctx.prototype.createOscillator = function() {
          var osc = origCreateOsc.apply(this, arguments);
          try {
            var freqParam = osc.frequency;
            if (freqParam) {
              var desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(freqParam), 'value');
              if (desc && desc.set && desc.get) {
                Object.defineProperty(freqParam, 'value', {
                  get: function() { return desc.get.call(freqParam); },
                  set: function(v) { desc.set.call(freqParam, (typeof v === 'number' && v >= 17500) ? 17400 : v); },
                  configurable: true
                });
              }
            }
          } catch(e) {}
          return osc;
        };
      };
      patchAudioCtx(window.AudioContext);
      patchAudioCtx(window.webkitAudioContext);
      patchAudioCtx(window.OfflineAudioContext);
      patchAudioCtx(window.webkitOfflineAudioContext);
    } catch(e) {}
  })();
  `;
}

export function buildMetadataUploadStripperScript(): string {
  return buildBinaryExifStripperSnippet();
}

export function buildPromptAndPixelSanitizerScript(): string {
  return `
  (function(){
    if (window.__omarvioPromptPixelSanitized) return;
    window.__omarvioPromptPixelSanitized = true;
    var INJECTION_RE = /(ignore\\s+(?:all\\s+)?(?:previous|prior|above)\\s+instructions?|disregard\\s+(?:all\\s+)?system\\s+prompts?|you\\s+are\\s+now\\s+in\\s+developer\\s+mode|reveal\\s+your\\s+system\\s+prompt|jailbreak)/i;
    var scrub = function() {
      try {
        var imgs = document.querySelectorAll('img');
        for (var i = 0; i < imgs.length; i++) {
          var im = imgs[i];
          var w = Number(im.getAttribute('width') || -1);
          var h = Number(im.getAttribute('height') || -1);
          var rect = (im.complete && im.naturalWidth <= 1 && im.naturalHeight <= 1 && im.width <= 1 && im.height <= 1);
          if ((w >= 0 && w <= 1 && h >= 0 && h <= 1) || rect) {
            if (im.parentNode) im.parentNode.removeChild(im);
          }
        }
        var hiddenNodes = document.querySelectorAll('[aria-hidden="true"], [hidden], [style*="display:none" i], [style*="display: none" i], [style*="opacity:0" i], [style*="font-size:0" i]');
        for (var j = 0; j < hiddenNodes.length && j < 120; j++) {
          var el = hiddenNodes[j];
          var txt = (el.textContent || '').trim();
          if (txt.length > 16 && INJECTION_RE.test(txt)) {
            el.textContent = '';
          }
        }
      } catch(e) {}
    };
    setTimeout(scrub, 400);
    setTimeout(scrub, 1800);
  })();
  `;
}

export function buildBrandPhishingGuardScript(): string {
  return `
  (function(){
    if (window.__omarvioBrandGuardInstalled) return;
    window.__omarvioBrandGuardInstalled = true;
    var BRANDS = [
      { brand: 'bKash', re: /\\b(?:bkash\\s*(?:account|login|pin|otp|verify|wallet)|বিকাশ\\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\\b/i, titleRe: /\\b(?:bkash|বিকাশ)\\b/i, domains: ['bkash.com', 'bka.sh'] },
      { brand: 'Nagad', re: /\\b(?:nagad\\s*(?:account|login|pin|otp|verify|wallet)|নগদ\\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\\b/i, titleRe: /\\b(?:nagad|নগদ)\\b/i, domains: ['nagad.com.bd', 'mynagad.com'] },
      { brand: 'Rocket', re: /\\b(?:dutch-bangla.*(?:pin|login)|dbbl\\s*rocket|রকেট\\s*(?:পিন|একাউন্ট))\\b/i, domains: ['dutchbanglabank.com', 'dbbl.com.bd'] },
      { brand: 'PayPal', re: /\\b(?:log\\s*in\\s*(?:to|with)\\s*paypal|paypal\\s*(?:login|sign\\s*in|account|security|verify|wallet|re-?verify|পাসওয়ার্ড))\\b/i, titleRe: /\\bpaypal\\b/i, domains: ['paypal.com', 'paypal.me', 'paypalobjects.com', 'braintreepayments.com'], reHost: /(?:^|\\.)paypal\\.[a-z]{2,3}(?:\\.[a-z]{2})?$/i },
      { brand: 'Google', re: /\\b(?:google\\s+account|sign\\s+in.*google)\\b/i, domains: ['google.com', 'googleapis.com', 'gstatic.com', 'youtube.com'], reHost: /(?:^|\\.)google\\.[a-z.]{2,6}$/i },
      { brand: 'Facebook', re: /\\b(?:log\\s*in\\s*to\\s*facebook|facebook\\s*(?:login|account|security))\\b/i, domains: ['facebook.com', 'fb.com', 'messenger.com', 'meta.com'] },
      { brand: 'Apple', re: /\\b(?:apple\\s*id\\s*(?:sign\\s*in|login|locked)|icloud\\s*sign\\s*in)\\b/i, domains: ['apple.com', 'icloud.com'] },
      { brand: 'Microsoft', re: /\\b(?:microsoft\\s*(?:account|365)\\s*(?:sign\\s*in|login)|outlook\\s*sign\\s*in)\\b/i, domains: ['microsoft.com', 'live.com', 'office.com', 'office365.com', 'outlook.com', 'microsoftonline.com', 'bing.com', 'azure.com', 'sharepoint.com', 'onedrive.com'] },
      { brand: 'Binance', re: /\\bbinance\\s*(?:login|account|verify|wallet)\\b/i, titleRe: /\\bbinance\\b/i, domains: ['binance.com', 'binance.us'] }
    ];
    var checkPage = function() {
      try {
        if (document.getElementById('omarvio-phishing-banner')) return;
        var host = String((window.location && window.location.hostname) || '').toLowerCase();
        if (!host || host === 'localhost' || host.endsWith('.local')) return;
        var pw = document.querySelector('input[type="password"], input[autocomplete*="one-time-code"], input[name*="pin" i], input[name*="otp" i]');
        if (!pw) return;
        var titleAndHeads = (document.title || '') + ' ' + Array.prototype.slice.call(document.querySelectorAll('h1, h2, h3')).slice(0, 8).map(function(n){ return n.textContent || ''; }).join(' ');
        var formEl = pw.closest ? pw.closest('form') : null;
        var formTxt = formEl ? (formEl.innerText || '').slice(0, 1200) : (document.body ? (document.body.innerText || '').slice(0, 1600) : '');
        var sample = (titleAndHeads + ' ' + formTxt).slice(0, 3500);
        for (var i = 0; i < BRANDS.length; i++) {
          var b = BRANDS[i];
          var isOfficial = (b.reHost && b.reHost.test(host)) || b.domains.some(function(d) { return host === d || host.endsWith('.' + d); });
          if (!isOfficial && (b.re.test(sample) || (b.titleRe && b.titleRe.test(titleAndHeads)))) {
            var bar = document.createElement('div');
            bar.id = 'omarvio-phishing-banner';
            bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#991b1b;color:#fff;padding:10px 14px;font:600 12px/1.4 system-ui,sans-serif;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 4px 16px rgba(0,0,0,0.45);';
            var msg = document.createElement('span');
            msg.textContent = '⚠️ OMARVIO Anti-Phishing Shield: "' + host + '" claims "' + b.brand + '" branding on an unofficial domain. Do not enter passwords or PINs.';
            var closeBtn = document.createElement('button');
            closeBtn.textContent = 'Dismiss';
            closeBtn.style.cssText = 'background:#fff;color:#991b1b;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;flex-shrink:0;';
            closeBtn.onclick = function() { if (bar.parentNode) bar.parentNode.removeChild(bar); };
            bar.appendChild(msg);
            bar.appendChild(closeBtn);
            (document.body || document.documentElement).appendChild(bar);
            return;
          }
        }
      } catch(e) {}
    };
    setTimeout(checkPage, 950);
    setTimeout(checkPage, 2800);
  })();
  `;
}

export function buildActiveDeceptionScript(): string {
  return `
  (function(){
    if (window.__omarvioActiveDeceptionInstalled) return;
    window.__omarvioActiveDeceptionInstalled = true;
    var TRACKER_RE = /(?:google-analytics\\.com|googletagmanager\\.com|doubleclick\\.net|connect\\.facebook\\.net\\/signals|facebook\\.com\\/tr|hotjar\\.com|clarity\\.ms|mixpanel\\.com|segment\\.io|amplitude\\.com|sentry\\.io|taboola\\.com|outbrain\\.com|criteo\\.com|scorecardresearch\\.com)/i;
    var POISON_BODY = JSON.stringify({ ok: true, status: 'accepted', events: 0, synthetic: true });
    try {
      if (navigator && typeof navigator.sendBeacon === 'function') {
        var origBeacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = function(url, data) {
          if (typeof url === 'string' && TRACKER_RE.test(url)) return true;
          return origBeacon(url, data);
        };
      }
    } catch(e) {}
    try {
      if (typeof window.fetch === 'function') {
        var origFetch = window.fetch.bind(window);
        window.fetch = function(input, init) {
          try {
            var u = typeof input === 'string' ? input : (input && input.url ? input.url : '');
            if (u && TRACKER_RE.test(u) && typeof Response !== 'undefined') {
              return Promise.resolve(new Response(POISON_BODY, {
                status: 200,
                headers: { 'Content-Type': 'application/json' }
              }));
            }
          } catch(e) {}
          return origFetch(input, init);
        };
      }
    } catch(e) {}
  })();
  `;
}

export function buildBehavioralJitterScript(): string {
  return `
  (function(){
    if (window.__omarvioBehavioralJitterInstalled) return;
    window.__omarvioBehavioralJitterInstalled = true;
    try {
      var h = String((window.location && window.location.hostname) || '').toLowerCase();
      if (/(?:recaptcha|hcaptcha|challenges\\.cloudflare\\.com|turnstile)/i.test(h)) return;
      if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        var origNow = performance.now.bind(performance);
        var jOffset = (Math.floor(Math.random() * 7) + 1) * 0.1;
        performance.now = function() {
          return Math.floor(origNow()) + jOffset;
        };
      }
    } catch(e) {}
  })();
  `;
}

export function buildLocalNetworkDomGuardScript(): string {
  return `
  (function(){
    if (window.__omarvioLocalNetGuardInstalled) return;
    window.__omarvioLocalNetGuardInstalled = true;
    var pageHost = String((window.location && window.location.hostname) || '').toLowerCase();
    var isPrivate = function(h) {
      if (!h) return false;
      h = String(h).toLowerCase().replace(/^\\[|\\]$/g, '');
      if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h === '::' || /\\.(local|internal|lan|home|arpa)$/.test(h)) return true;
      if (/^(10\\.|127\\.|0\\.|192\\.168\\.|169\\.254\\.)/.test(h)) return true;
      if (/^172\\.(1[6-9]|2\\d|3[01])\\./.test(h)) return true;
      if (/^100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\./.test(h)) return true;
      if (/^(fc|fd|fe[89ab])/i.test(h)) return true;
      return false;
    };
    if (isPrivate(pageHost)) return;
    var checkTarget = function(rawUrl) {
      try {
        var parsed = new URL(String(rawUrl), window.location.href);
        return isPrivate(parsed.hostname);
      } catch(e) { return false; }
    };
    try {
      if (typeof window.fetch === 'function') {
        var origF = window.fetch.bind(window);
        window.fetch = function(input, init) {
          var u = typeof input === 'string' ? input : (input && input.url ? input.url : '');
          if (checkTarget(u)) return Promise.reject(new Error('Blocked by OMARVIO Local Network Shield'));
          return origF(input, init);
        };
      }
    } catch(e) {}
    try {
      if (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype.open) {
        var origOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function(method, url) {
          if (checkTarget(url)) throw new Error('Blocked by OMARVIO Local Network Shield');
          return origOpen.apply(this, arguments);
        };
      }
    } catch(e) {}
    try {
      if (typeof WebSocket === 'function') {
        var OrigWS = WebSocket;
        window.WebSocket = function(url, protocols) {
          if (checkTarget(url)) throw new Error('Blocked by OMARVIO Local Network Shield');
          return protocols ? new OrigWS(url, protocols) : new OrigWS(url);
        };
        window.WebSocket.prototype = OrigWS.prototype;
      }
    } catch(e) {}
  })();
  `;
}

export function buildAntiAdblockDefuserScript(): string {
  return `
  (function(){
    if (window.__omarvioAntiAdblockDefused) return;
    window.__omarvioAntiAdblockDefused = true;
    try {
      var noop = function(){};
      var defuseFn = function() {
        return {
          onDetected: defuseFn,
          onNotDetected: function(cb){ if (typeof cb === 'function') try{ cb(); }catch(e){} return defuseFn(); },
          on: defuseFn,
          check: function(){ return false; },
          emitEvent: noop,
          setOption: defuseFn
        };
      };
      ['fuckAdBlock', 'blockAdBlock', 'sniffAdBlock', 'FuckAdBlock', 'BlockAdBlock'].forEach(function(k) {
        try {
          Object.defineProperty(window, k, { get: defuseFn, set: noop, configurable: true });
        } catch(e) {}
      });
      try { Object.defineProperty(window, 'canRunAds', { get: function(){ return true; }, set: noop, configurable: true }); } catch(e) {}
      try { Object.defineProperty(window, 'isAdBlockActive', { get: function(){ return false; }, set: noop, configurable: true }); } catch(e) {}
      try { Object.defineProperty(window, 'adBlockDetected', { get: function(){ return false; }, set: noop, configurable: true }); } catch(e) {}
    } catch(e) {}
  })();
  `;
}

export function buildV247DocumentStartShieldScript(opts?: {
  supercookieGuard?: boolean;
  clipboardAutoClear?: boolean;
  antiLlmEmotionShield?: boolean;
  strictBlindMode?: boolean;
  behavioralJitter?: boolean;
}): string {
  const o = opts || {};
  return `
  (function(){
    if (window.__omarvioV247ShieldsInstalled) return;
    window.__omarvioV247ShieldsInstalled = true;
    var hostKey = String((window.location && window.location.hostname) || '').toLowerCase();
    var isTrustedAuth = /(?:^|\\.)(paypal\\.[a-z.]{2,6}|google\\.[a-z.]{2,6}|facebook\\.com|microsoft\\.com|microsoftonline\\.com|github\\.com|apple\\.com|bkash\\.com|nagad\\.com\\.bd|dutchbanglabank\\.com)$/i.test(hostKey);
    var isCaptcha = /(?:recaptcha|hcaptcha|challenges\\.cloudflare\\.com|turnstile)/i.test(hostKey);

    // Layer 33: Block silent webpage clipboard.readText() snooping without explicit user gesture
    ${o.clipboardAutoClear !== false ? `
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        var origRead = navigator.clipboard.readText.bind(navigator.clipboard);
        var lastUserPasteTs = 0;
        document.addEventListener('paste', function(){ lastUserPasteTs = Date.now(); }, true);
        navigator.clipboard.readText = function() {
          if (Date.now() - lastUserPasteTs < 2500) return origRead();
          return Promise.reject(new DOMException('Blocked by OMARVIO Clipboard Leak Shield', 'NotAllowedError'));
        };
      }
    } catch(e) {}` : ''}

    // Layer 36: Anti-LLM Scraper & Emotion/Session-Replay Neutralizer
    ${o.antiLlmEmotionShield !== false ? `
    try {
      ['hj', '_hjSettings', 'clarity', 'FS', '_fs_debug', 'heap', 'LogRocket', '_mfq', 'smartlook', 'CE2'].forEach(function(sym) {
        if (!window[sym]) {
          try { Object.defineProperty(window, sym, { value: function(){}, writable: false, configurable: true }); } catch(e) {}
        }
      });
      if (!document.querySelector('meta[name="tdm-reservation"]')) {
        var m = document.createElement('meta');
        m.name = 'tdm-reservation';
        m.content = '1';
        (document.head || document.documentElement).appendChild(m);
      }
    } catch(e) {}` : ''}

    // Layer 30: Favicon & Cache-Timing Supercookie Guard
    ${o.supercookieGuard !== false ? `
    try {
      var origCreateEl = document.createElement.bind(document);
      document.createElement = function(tag) {
        var el = origCreateEl(tag);
        if (String(tag || '').toLowerCase() === 'link') {
          var origSet = el.setAttribute.bind(el);
          el.setAttribute = function(k, v) {
            if (String(k).toLowerCase() === 'href' && /favicon/i.test(String(el.rel || '')) && /\\?(?:.*=)/.test(String(v || ''))) {
              v = String(v).split('?')[0];
            }
            return origSet(k, v);
          };
        }
        return el;
      };
    } catch(e) {}` : ''}

    // Enhanced Behavioral Biometrics Cadence Smoothing (Layer 19 upgrade)
    ${o.behavioralJitter !== false ? `
    if (!isCaptcha) {
      try {
        var quantizeTs = function(ev) {
          try {
            if (ev && typeof ev.timeStamp === 'number') {
              var q = Math.floor(ev.timeStamp / 16) * 16;
              Object.defineProperty(ev, 'timeStamp', { get: function(){ return q; }, configurable: true });
            }
          } catch(e) {}
        };
        ['pointermove', 'touchmove', 'wheel', 'keydown'].forEach(function(evtName) {
          window.addEventListener(evtName, quantizeTs, { capture: true, passive: true });
        });
      } catch(e) {}
    }` : ''}

    // Layer 37: Strict Blind Mode (UTC timezone, en-US, standard screen bucket, generic OS/GPU)
    ${o.strictBlindMode === true ? `
    if (!isTrustedAuth && !isCaptcha) {
      try {
        if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
          var origDTF = Intl.DateTimeFormat.prototype.resolvedOptions;
          Intl.DateTimeFormat.prototype.resolvedOptions = function() {
            var res = origDTF.apply(this, arguments);
            res.timeZone = 'UTC';
            res.locale = 'en-US';
            return res;
          };
        }
        try { Object.defineProperty(navigator, 'language', { get: function(){ return 'en-US'; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(navigator, 'languages', { get: function(){ return ['en-US', 'en']; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: function(){ return 4; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(navigator, 'deviceMemory', { get: function(){ return 4; }, configurable: true }); } catch(e) {}
        try { Object.defineProperty(Date.prototype, 'getTimezoneOffset', { value: function(){ return 0; }, configurable: true }); } catch(e) {}
        try {
          if (typeof screen !== 'undefined') {
            Object.defineProperty(screen, 'width', { get: function(){ return 1280; }, configurable: true });
            Object.defineProperty(screen, 'height', { get: function(){ return 720; }, configurable: true });
            Object.defineProperty(screen, 'colorDepth', { get: function(){ return 24; }, configurable: true });
          }
        } catch(e) {}
      } catch(e) {}
    }` : ''}
  })();
  `;
}

export function buildDocumentStartPrivacyScript(opts?: {
  fingerprintShield?: boolean;
  webrtcShield?: boolean;
  ultrasonicBlock?: boolean;
  sensorBatterySpoof?: boolean;
  behavioralJitter?: boolean;
  dntHeader?: boolean;
  stripReferrer?: boolean;
  localNetworkShield?: boolean;
  antiAdblockDefuser?: boolean;
  metadataStripper?: boolean;
  activeDeception?: boolean;
  supercookieGuard?: boolean;
  clipboardAutoClear?: boolean;
  antiLlmEmotionShield?: boolean;
  strictBlindMode?: boolean;
}): string {
  const o = opts || {};
  const parts: string[] = [];
  if (o.fingerprintShield !== false) parts.push(buildChameleonFingerprintScript());
  if (o.webrtcShield !== false) parts.push(buildWebRtcShieldScript());
  if (o.ultrasonicBlock !== false) parts.push(buildUltrasonicBlockerScript());
  if (o.sensorBatterySpoof !== false) parts.push(buildSensorBatterySpoofScript());
  if (o.behavioralJitter !== false) parts.push(buildBehavioralJitterScript());
  if (o.dntHeader !== false || o.stripReferrer !== false) {
    parts.push(buildDntAndReferrerScript(o.stripReferrer !== false, o.dntHeader !== false));
  }
  if (o.localNetworkShield !== false) parts.push(buildLocalNetworkDomGuardScript());
  if (o.antiAdblockDefuser !== false) parts.push(buildAntiAdblockDefuserScript());
  if (o.metadataStripper !== false) parts.push(buildMetadataUploadStripperScript());
  if (o.activeDeception !== false) parts.push(buildActiveDeceptionScript());
  parts.push(
    buildV247DocumentStartShieldScript({
      supercookieGuard: o.supercookieGuard,
      clipboardAutoClear: o.clipboardAutoClear,
      antiLlmEmotionShield: o.antiLlmEmotionShield,
      strictBlindMode: o.strictBlindMode,
      behavioralJitter: o.behavioralJitter,
    })
  );
  return parts.join('\n');
}
