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
    var seed = Math.floor(Math.random() * 997) + 17;
    try {
      var origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function(sx, sy, sw, sh) {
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
      Object.defineProperty(navigator, 'deviceMemory', { get: function() { return 8; } });
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: function() { return 4; } });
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

