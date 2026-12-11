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
    return { hideShorts: true, hideReels: true, hideCookieBanners: true, hideLoginWalls: true };
  }
  try {
    const raw = localStorage.getItem(FOCUS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FocusModeConfig;
  } catch {}
  return { hideShorts: true, hideReels: true, hideCookieBanners: true, hideLoginWalls: true };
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
      iframe[src*="accounts.google.com/gsi"],
      .signin-wall,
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
    var hostKey = String((window.location && window.location.hostname) || 'omarvio');
    var hSeed = 17;
    for (var hi = 0; hi < hostKey.length; hi++) {
      hSeed = ((hSeed * 31) + hostKey.charCodeAt(hi)) & 0x7fffffff;
    }
    var seed = (hSeed % 977) + 17;
    var rectDelta = ((seed % 5) - 2) * 0.0004; // max +/- 0.0008px (imperceptible layout, breaks rect fingerprint)
    try {
      var origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function() {
        var data = origGetImageData.apply(this, arguments);
        try {
          if (data && data.data && data.data.length >= 4) {
            data.data[0] = (data.data[0] ^ (seed & 1));
            data.data[1] = (data.data[1] ^ ((seed >> 1) & 1));
          }
        } catch(e) {}
        return data;
      };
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
    } catch(e) {}
    try {
      if (typeof CanvasRenderingContext2D !== 'undefined' && CanvasRenderingContext2D.prototype.measureText) {
        var origMeasureText = CanvasRenderingContext2D.prototype.measureText;
        CanvasRenderingContext2D.prototype.measureText = function(txt) {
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
    } catch(e) {}
    try {
      var patchWebGL = function(proto) {
        if (!proto || !proto.getParameter) return;
        var origGetParam = proto.getParameter;
        proto.getParameter = function(param) {
          if (param === 37445) return 'Google Inc. (ARM)';
          if (param === 37446) return 'ANGLE (ARM, Mali-G78 OpenGL ES 3.2)';
          return origGetParam.apply(this, arguments);
        };
      };
      if (typeof WebGLRenderingContext !== 'undefined') patchWebGL(WebGLRenderingContext.prototype);
      if (typeof WebGL2RenderingContext !== 'undefined') patchWebGL(WebGL2RenderingContext.prototype);
    } catch(e) {}
    try {
      var origGetRect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function() {
        var r = origGetRect.apply(this, arguments);
        try {
          if (r && rectDelta !== 0) {
            return {
              x: r.x + rectDelta,
              y: r.y + rectDelta,
              width: r.width + rectDelta,
              height: r.height + rectDelta,
              top: r.top + rectDelta,
              right: r.right + rectDelta,
              bottom: r.bottom + rectDelta,
              left: r.left + rectDelta,
              toJSON: function() { return this; }
            };
          }
        } catch(e) {}
        return r;
      };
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
    } catch(e) {}
    try {
      Object.defineProperty(navigator, 'deviceMemory', { get: function() { return 8; }, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: function() { return 4; }, configurable: true });
    } catch(e) {}
  })();
  `;
}

export function buildMediaBoostScript(): string {
  return `
  (function(){
    if (window.__omarvioMediaEngineReady) return;
    window.__omarvioMediaEngineReady = true;
    var activeGain = null;
    window.__omarvioSetMediaControls = function(rate, gainLevel) {
      var videos = document.querySelectorAll('video, audio');
      videos.forEach(function(v) {
        if (typeof rate === 'number' && rate >= 0.25 && rate <= 4) {
          v.playbackRate = rate;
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
              if (v.__omarvioAudioCtx && v.__omarvioAudioCtx.state === 'suspended') {
                v.__omarvioAudioCtx.resume();
              }
              v.__omarvioGainNode.gain.value = gainLevel;
            }
          } catch(e) {}
        }
      });
    };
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
        if (rawRef && rawRef.indexOf(window.location.origin) !== 0) {
          Object.defineProperty(document, 'referrer', { get: function(){ return ''; }, configurable: true });
        }
        if (document.head && !document.querySelector('meta[name="referrer"]')) {
          var m = document.createElement('meta');
          m.name = 'referrer';
          m.content = 'same-origin';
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
      var patchAudioCtx = function(Ctx) {
        if (!Ctx || !Ctx.prototype || !Ctx.prototype.createOscillator || Ctx.prototype.__omarvioUltrasonicPatched) return;
        Ctx.prototype.__omarvioUltrasonicPatched = true;
        var origCreateOsc = Ctx.prototype.createOscillator;
        Ctx.prototype.createOscillator = function() {
          var osc = origCreateOsc.apply(this, arguments);
          try {
            var freqParam = osc.frequency;
            if (freqParam && typeof freqParam.setValueAtTime === 'function') {
              var origSet = freqParam.setValueAtTime.bind(freqParam);
              freqParam.setValueAtTime = function(val, t) {
                var safeVal = (typeof val === 'number' && val >= 17500) ? 0 : val;
                return origSet(safeVal, t);
              };
              var desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(freqParam), 'value');
              if (desc && desc.set && desc.get) {
                Object.defineProperty(freqParam, 'value', {
                  get: function() { return desc.get.call(freqParam); },
                  set: function(v) { desc.set.call(freqParam, (typeof v === 'number' && v >= 17500) ? 0 : v); },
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
  return `
  (function(){
    if (window.__omarvioMetadataStripperActive) return;
    window.__omarvioMetadataStripperActive = true;
    var stripImageFile = function(file) {
      return new Promise(function(resolve) {
        try {
          if (!file || !/^image\\/(jpeg|jpg|png|webp)$/i.test(file.type || '')) {
            resolve(file);
            return;
          }
          var url = URL.createObjectURL(file);
          var img = new Image();
          img.onload = function() {
            try {
              var canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth || img.width || 1;
              canvas.height = img.naturalHeight || img.height || 1;
              var ctx = canvas.getContext('2d');
              if (!ctx) { URL.revokeObjectURL(url); resolve(file); return; }
              ctx.drawImage(img, 0, 0);
              var outMime = /^image\\/png$/i.test(file.type) ? 'image/png' : (/^image\\/webp$/i.test(file.type) ? 'image/webp' : 'image/jpeg');
              canvas.toBlob(function(blob) {
                URL.revokeObjectURL(url);
                if (!blob) { resolve(file); return; }
                try {
                  resolve(new File([blob], file.name, { type: outMime, lastModified: Date.now() }));
                } catch(e) { resolve(file); }
              }, outMime, 0.92);
            } catch(e) { URL.revokeObjectURL(url); resolve(file); }
          };
          img.onerror = function() { URL.revokeObjectURL(url); resolve(file); };
          img.src = url;
        } catch(e) { resolve(file); }
      });
    };
    document.addEventListener('change', function(ev) {
      var input = ev && ev.target;
      if (!input || input.tagName !== 'INPUT' || input.type !== 'file') return;
      if (input.dataset && input.dataset.omarvioCleanPass === '1') {
        delete input.dataset.omarvioCleanPass;
        return;
      }
      var files = input.files;
      if (!files || files.length === 0 || typeof DataTransfer === 'undefined') return;
      var hasStrippable = false;
      for (var i = 0; i < files.length; i++) {
        if (/^image\\/(jpeg|jpg|png|webp)$/i.test(files[i].type || '')) {
          hasStrippable = true;
          break;
        }
      }
      if (!hasStrippable) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      var origList = Array.prototype.slice.call(files);
      Promise.all(origList.map(stripImageFile)).then(function(cleanFiles) {
        try {
          var dt = new DataTransfer();
          cleanFiles.forEach(function(f) { if (f) dt.items.add(f); });
          input.dataset.omarvioCleanPass = '1';
          input.files = dt.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          input.dispatchEvent(new Event('input', { bubbles: true }));
        } catch(e) {}
      });
    }, true);
  })();
  `;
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
      { brand: 'bKash', re: /\\b(?:bkash|বিকাশ)\\b/i, domains: ['bkash.com', 'bka.sh'] },
      { brand: 'Nagad', re: /\\b(?:nagad|নগদ)\\b/i, domains: ['nagad.com.bd', 'mynagad.com'] },
      { brand: 'PayPal', re: /\\bpaypal\\b/i, domains: ['paypal.com', 'paypalobjects.com'] },
      { brand: 'Google', re: /\\b(?:google\\s+account|sign\\s+in.*google)\\b/i, domains: ['google.com', 'googleapis.com', 'gstatic.com', 'youtube.com'] },
      { brand: 'Facebook', re: /\\b(?:facebook|log\\s*in\\s*to\\s*facebook)\\b/i, domains: ['facebook.com', 'fb.com', 'messenger.com'] },
      { brand: 'Apple', re: /\\b(?:apple\\s*id|icloud\\s*sign\\s*in)\\b/i, domains: ['apple.com', 'icloud.com'] },
      { brand: 'Microsoft', re: /\\b(?:microsoft\\s*(?:account|365)|outlook\\s*sign\\s*in)\\b/i, domains: ['microsoft.com', 'live.com', 'office.com', 'outlook.com', 'microsoftonline.com'] },
      { brand: 'Binance', re: /\\bbinance\\b/i, domains: ['binance.com', 'binance.us'] }
    ];
    var checkPage = function() {
      try {
        if (document.getElementById('omarvio-phishing-banner')) return;
        var host = String((window.location && window.location.hostname) || '').toLowerCase();
        if (!host || host === 'localhost' || host.endsWith('.local')) return;
        var pw = document.querySelector('input[type="password"], input[autocomplete*="one-time-code"], input[name*="pin" i], input[name*="otp" i]');
        if (!pw) return;
        var sample = ((document.title || '') + ' ' + (document.body ? (document.body.innerText || '').slice(0, 3500) : ''));
        for (var i = 0; i < BRANDS.length; i++) {
          var b = BRANDS[i];
          var isOfficial = b.domains.some(function(d) { return host === d || host.endsWith('.' + d); });
          if (!isOfficial && b.re.test(sample)) {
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


