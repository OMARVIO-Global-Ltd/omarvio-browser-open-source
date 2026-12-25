/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * OMARVIO BROWSER - Sandboxed Viewport & High-Speed Media Hub Engine
 * Copyright (c) OMARVIO GLOBAL LTD.
 * Slogan: "My Phone, My Data – Why Surrender It To Others!"
 * 
 * Delivers zero-flicker browsing, passive link interception,
 * full direct YouTube mobile web, and real Facebook mobile browsing.
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  RefreshCw,
  ShieldCheck,
  BookOpen,
  Zap,
  Lock,
  ArrowLeft,
  Share2,
  ChevronLeft,
  ChevronRight,
  Moon,
} from 'lucide-react';
import { tx as moduleTx, useLanguage } from '../engine/i18n';
import { SearchResultsView } from './SearchResultsView';
import { SmartReaderView } from './SmartReaderView';
import { downloadFileInApp } from '../engine/inAppDownloader';
import { attachPassiveLinkInterceptor } from '../engine/linkInterceptor';
import { enablePersistentStorage } from '../engine/swRegister';
import { putTabToSleep, wakeSleepingTab } from '../engine/tabManager';
import { extractReadableArticleFromDocument, extractReadableArticleFromHtml } from '../engine/readerExtractor';
import { BrowserHistory } from '../engine/browserHistory';
import {
  getPrivacyFilterSettings,
  subscribePrivacyFilterSettings,
  runAdblockerMiddleware,
  serializeEnabledListsParam,
  allowHttpHostOnce,
  isHttpAllowedForHost,
  PrivacyFilterSettings,
  getExtendedPrivacyShields,
  subscribeExtendedPrivacyShields,
  ExtendedPrivacyShields,
  getAdblockCacheEpoch,
  shouldBypassChameleonForUrl,
} from '../engine/adblocker';
import { subscribeBrowserEvent } from '../engine/eventBus';
import {
  getGpuAccelerationEnabled,
  subscribeGpuAcceleration,
} from '../engine/gpuAcceleration';
import { translateDocumentInPlace } from '../engine/translator';
import {
  isAndroidNativeShell,
  isDesktopNativeShell,
  navigateWebViewUrl,
} from '../engine/nativeBridge';
import { OMARVIO_PUBLIC_APK_URL } from '../engine/version';
import {
  getFocusConfig,
  getChameleonEnabled,
  getAutoScrollSpeed,
  buildFocusCss,
  buildChameleonFingerprintScript,
  buildTapWordLookupScript,
  buildAutoScrollScript,
  buildWebRtcShieldScript,
  buildDntAndReferrerScript,
  buildCookieAutoRejectScript,
  buildSensorBatterySpoofScript,
  buildUltrasonicBlockerScript,
  buildMetadataUploadStripperScript,
  buildPromptAndPixelSanitizerScript,
  buildBrandPhishingGuardScript,
  buildActiveDeceptionScript,
  buildBehavioralJitterScript,
  buildLocalNetworkDomGuardScript,
  buildAntiAdblockDefuserScript,
  type MediaControlOptions,
} from '../engine/contentScripts';
import { getThemeMode, useThemeMode } from '../engine/darkMode';
import {
  getSlowNetLiteEnabled,
  getDoHQueryParams,
  type GhostProfile,
} from '../engine/microTools';
import { inspectDomMediaStreams } from '../engine/mediaSaver';
import { setTabTrackerContext, recordTabTrackerBlocked } from '../engine/trackerRadar';
import { getSiteControlForHost, subscribeSiteControls } from '../engine/siteControls';

interface BrowserFrameProps {
  url: string;
  tabId: string;
  isDesktopMode?: boolean;
  isReadingMode?: boolean;
  isActive?: boolean;
  isSleeping?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  translateLang?: string;
  autoStartListen?: boolean;
  onLoadStart: () => void;
  onLoadEnd: () => void;
  onUrlChange: (newUrl: string) => void;
  onTitleChange?: (newTitle: string) => void;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onToggleReadingMode?: (next?: boolean) => void;
  onToast?: (msg: string) => void;
  onShare?: (title: string, url: string) => void;
  onWakeTab?: () => void;
  onOpenDocument?: (doc: { url: string; filename?: string; type: 'pdf' | 'doc' }) => void;
}

export function normalizeUrlKey(raw: string): string {
  return BrowserHistory.normalizeUrlKey(raw);
}

export const BrowserFrame: React.FC<BrowserFrameProps> = ({
  url,
  tabId,
  isDesktopMode = false,
  isReadingMode = false,
  isActive = true,
  isSleeping = false,
  canGoBack,
  canGoForward,
  translateLang = 'original',
  autoStartListen = false,
  onLoadStart,
  onLoadEnd,
  onUrlChange,
  onTitleChange,
  onGoBack,
  onGoForward,
  onToggleReadingMode,
  onToast,
  onShare,
  onWakeTab,
  onOpenDocument,
}) => {
  const { t, tx } = useLanguage();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportWrapperRef = useRef<HTMLDivElement>(null);
  const [hasError, setHasError] = useState(false);
  const [scale, setScale] = useState(1);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 390,
    height: 640,
  });
  const [desktopZoomFactor, setDesktopZoomFactor] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('omarvio_desktop_zoom'));
      return Number.isFinite(saved) && saved >= 0.4 && saved <= 3.0 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const desktopZoomRef = useRef(desktopZoomFactor);
  desktopZoomRef.current = desktopZoomFactor;
  const isDesktopModeRef = useRef(isDesktopMode);
  isDesktopModeRef.current = isDesktopMode;
  const pinchStateRef = useRef<{ initialDistance: number; initialZoom: number } | null>(null);
  const updateDesktopZoom = useCallback((nextFactor: number) => {
    const clamped = Math.round(Math.max(0.4, Math.min(3.0, nextFactor)) * 100) / 100;
    desktopZoomRef.current = clamped;
    setDesktopZoomFactor(clamped);
    try {
      localStorage.setItem('omarvio_desktop_zoom', String(clamped));
    } catch {}
  }, []);
  const updateDesktopZoomRef = useRef(updateDesktopZoom);
  updateDesktopZoomRef.current = updateDesktopZoom;
  const [isReaderModeActive, setIsReaderModeActive] = useState(false);
  const [isReaderLoading, setIsReaderLoading] = useState(false);
  const [readerArticle, setReaderArticle] = useState<{ title: string; url: string; content: string } | null>(null);
  const [privacySettings, setPrivacySettings] = useState<PrivacyFilterSettings>(getPrivacyFilterSettings);
  const [adblockEpoch, setAdblockEpoch] = useState<number>(() => getAdblockCacheEpoch());
  const [extendedShields, setExtendedShields] = useState<ExtendedPrivacyShields>(getExtendedPrivacyShields);
  const [siteControlsVersion, setSiteControlsVersion] = useState(0);
  const [slowNetLite, setSlowNetLite] = useState<boolean>(getSlowNetLiteEnabled);
  const [dohSig, setDohSig] = useState<string>(() => {
    const p = getDoHQueryParams();
    return `${p.doh}|${p.dohUrl}`;
  });
  const themeMode = useThemeMode();
  const [blockedNotice, setBlockedNotice] = useState<{
    url: string;
    blockedBy: 'tracker' | 'ad' | 'malware';
    reason: string;
  } | null>(null);
  const [httpsWarning, setHttpsWarning] = useState<{
    httpsUrl: string;
    httpUrl: string;
    host: string;
    reason: string;
  } | null>(null);

  // Optimistic navigation & progressive accessibility loading state
  const [isOptimisticNavigating, setIsOptimisticNavigating] = useState(false);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [gpuAccelerationEnabled, setGpuAccelerationEnabled] = useState<boolean>(
    getGpuAccelerationEnabled
  );
  const [resolvedPageTitle, setResolvedPageTitle] = useState<string>('');
  const [politeLiveMessage, setPoliteLiveMessage] = useState<string>('');
  const [assertiveAlertMessage, setAssertiveAlertMessage] = useState<string>('');
  const titleObserverRef = useRef<MutationObserver | null>(null);
  const completedNavKeyRef = useRef<string>('');
  const lastAnnouncedTitleRef = useRef<string>('');
  const currentUrlLabelRef = useRef<string>('');

  useEffect(() => {
    if (isActive && url) {
      setTabTrackerContext(tabId, url);
    }
  }, [isActive, tabId, url]);

  const applyContentScriptsToIframe = useCallback((doc: Document | null | undefined, win?: Window | null) => {
    if (!doc) return;
    try {
      const focusCfg = getFocusConfig();
      const slowNet = getSlowNetLiteEnabled();
      const activeTheme = getThemeMode();
      const shields = getExtendedPrivacyShields();

      // Website theme harmonization (never invert or dim media/images)
      const rootDocEl = doc.documentElement;
      if (rootDocEl) {
        const prevDocTheme = rootDocEl.dataset.omarvioLastTheme || '';
        if (
          prevDocTheme &&
          prevDocTheme !== activeTheme &&
          typeof document !== 'undefined' &&
          !document.documentElement.classList.contains('omarvio-energy-saver')
        ) {
          rootDocEl.classList.add('omarvio-theme-transitioning');
          setTimeout(() => {
            try {
              rootDocEl.classList.remove('omarvio-theme-transitioning');
            } catch {}
          }, 320);
        }
        rootDocEl.dataset.omarvioLastTheme = activeTheme;
      }
      let themeStyleEl = doc.getElementById('omarvio-theme-style') as HTMLStyleElement | null;
      if (!themeStyleEl) {
        themeStyleEl = doc.createElement('style');
        themeStyleEl.id = 'omarvio-theme-style';
        (doc.head || doc.documentElement)?.appendChild(themeStyleEl);
      }
      if (activeTheme !== 'light') {
        themeStyleEl.textContent = `
          :root { color-scheme: dark !important; }
          html.omarvio-theme-transitioning, html.omarvio-theme-transitioning body { transition: background-color 280ms cubic-bezier(0.4, 0, 0.2, 1), color 280ms cubic-bezier(0.4, 0, 0.2, 1) !important; }
          html, body { touch-action: manipulation !important; }
          img, video, picture, canvas, svg, [style*="background-image"] { filter: none !important; opacity: 1 !important; }
        `;
      } else {
        themeStyleEl.textContent = `
          :root { color-scheme: light !important; }
          html.omarvio-theme-transitioning, html.omarvio-theme-transitioning body { transition: background-color 280ms cubic-bezier(0.4, 0, 0.2, 1), color 280ms cubic-bezier(0.4, 0, 0.2, 1) !important; }
          html, body { touch-action: manipulation !important; }
          img, video, picture, canvas, svg, [style*="background-image"] { filter: none !important; opacity: 1 !important; }
        `;
      }
      if (win && doc.defaultView) {
        try {
          const targetScheme = activeTheme === 'light' ? 'light' : 'dark';
          const wAny = win as any;
          const prevScheme = wAny.__omarvioPreferredScheme;
          wAny.__omarvioPreferredScheme = targetScheme;
          if (!wAny.__omarvioMatchMediaPatched && typeof win.matchMedia === 'function') {
            wAny.__omarvioMatchMediaPatched = true;
            wAny.__omarvioThemeListeners = [];
            const origMM = win.matchMedia.bind(win);
            win.matchMedia = ((q: string) => {
              const res = origMM(q);
              if (/prefers-color-scheme\s*:\s*(dark|light)/i.test(q)) {
                const wantsDark = /dark/i.test(q);
                const isMatch = () =>
                  wantsDark ? wAny.__omarvioPreferredScheme !== 'light' : wAny.__omarvioPreferredScheme === 'light';
                const proxy: any = {
                  get matches() { return isMatch(); },
                  media: q,
                  onchange: null,
                  addListener(fn: any) { if (typeof fn === 'function') wAny.__omarvioThemeListeners.push({ q, fn, p: proxy }); },
                  removeListener(fn: any) { wAny.__omarvioThemeListeners = wAny.__omarvioThemeListeners.filter((x: any) => x.fn !== fn); },
                  addEventListener(t: string, fn: any) { if (t === 'change' && typeof fn === 'function') wAny.__omarvioThemeListeners.push({ q, fn, p: proxy }); },
                  removeEventListener(_t: string, fn: any) { wAny.__omarvioThemeListeners = wAny.__omarvioThemeListeners.filter((x: any) => x.fn !== fn); },
                  dispatchEvent: (ev: Event) => res.dispatchEvent(ev),
                };
                return proxy;
              }
              return res;
            }) as any;
          } else if (prevScheme && prevScheme !== targetScheme && Array.isArray(wAny.__omarvioThemeListeners)) {
            wAny.__omarvioThemeListeners.forEach((item: any) => {
              try {
                const wantsDark = /dark/i.test(item.q);
                const matches = wantsDark ? targetScheme !== 'light' : targetScheme === 'light';
                item.fn({ matches, media: item.q });
              } catch {}
            });
          }
        } catch {}
      }

      if (doc.documentElement && doc.documentElement.dataset.omarvioPinchBound !== '1') {
        doc.documentElement.dataset.omarvioPinchBound = '1';
        let docPinchStartDist = 0;
        let docPinchStartZoom = 1;
        doc.addEventListener(
          'touchstart',
          (ev: TouchEvent) => {
            if (!isDesktopModeRef.current || ev.touches.length !== 2) return;
            const dx = ev.touches[0].clientX - ev.touches[1].clientX;
            const dy = ev.touches[0].clientY - ev.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            if (dist > 10) {
              docPinchStartDist = dist;
              docPinchStartZoom = desktopZoomRef.current;
            }
          },
          { passive: true }
        );
        doc.addEventListener(
          'touchmove',
          (ev: TouchEvent) => {
            if (!isDesktopModeRef.current || ev.touches.length !== 2 || docPinchStartDist <= 10) return;
            const dx = ev.touches[0].clientX - ev.touches[1].clientX;
            const dy = ev.touches[0].clientY - ev.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            if (dist > 10) {
              if (ev.cancelable) ev.preventDefault();
              updateDesktopZoomRef.current(docPinchStartZoom * (dist / docPinchStartDist));
            }
          },
          { passive: false }
        );
        doc.addEventListener(
          'touchend',
          (ev: TouchEvent) => {
            if (ev.touches.length < 2) {
              docPinchStartDist = 0;
            }
          },
          { passive: true }
        );
        doc.addEventListener(
          'wheel',
          (ev: WheelEvent) => {
            if (!isDesktopModeRef.current || (!ev.ctrlKey && !ev.metaKey)) return;
            ev.preventDefault();
            const step = ev.deltaY < 0 ? 1.08 : 0.92;
            updateDesktopZoomRef.current(desktopZoomRef.current * step);
          },
          { passive: false }
        );
      }

      const focusCss =
        buildFocusCss(focusCfg) +
        (slowNet
          ? '\nimg,picture,video,source{opacity:0.06 !important;filter:blur(6px) !important;}\n'
          : '');
      let styleEl = doc.getElementById('omarvio-focus-style') as HTMLStyleElement | null;
      if (focusCss.trim()) {
        if (!styleEl) {
          styleEl = doc.createElement('style');
          styleEl.id = 'omarvio-focus-style';
          (doc.head || doc.documentElement)?.appendChild(styleEl);
        }
        styleEl.textContent = focusCss;
      } else if (styleEl) {
        styleEl.remove();
      }

      if (win && !doc.getElementById('omarvio-chameleon-script')) {
        const frameTargetUrl = (() => {
          try {
            return doc.baseURI || win.location?.href || '';
          } catch {
            return '';
          }
        })();
        const frameSiteCtrl = getSiteControlForHost(frameTargetUrl, {
          fingerprintResist: shields.fingerprintShield,
        });
        const bypassChameleon = shouldBypassChameleonForUrl(frameTargetUrl);
        const scripts: string[] = [];
        if (((shields.fingerprintShield && frameSiteCtrl.fingerprintResist) || getChameleonEnabled()) && !bypassChameleon) {
          scripts.push(buildChameleonFingerprintScript());
        }
        if (shields.webrtcShield) {
          scripts.push(buildWebRtcShieldScript());
        }
        if (shields.dntHeader || shields.stripReferrer) {
          scripts.push(buildDntAndReferrerScript(shields.stripReferrer, shields.dntHeader));
        }
        if (shields.cookieRejecter) {
          scripts.push(buildCookieAutoRejectScript());
        }
        if (shields.localNetworkShield) {
          scripts.push(buildLocalNetworkDomGuardScript());
        }
        if (shields.sensorBatterySpoof) {
          scripts.push(buildSensorBatterySpoofScript());
        }
        if (shields.ultrasonicBlock) {
          scripts.push(buildUltrasonicBlockerScript());
        }
        if (shields.metadataStripper) {
          scripts.push(buildMetadataUploadStripperScript());
        }
        if (shields.promptSanitizer) {
          scripts.push(buildPromptAndPixelSanitizerScript());
        }
        if (shields.brandPhishingGuard) {
          scripts.push(buildBrandPhishingGuardScript());
        }
        if (shields.activeDeception) {
          scripts.push(buildActiveDeceptionScript());
        }
        if (shields.antiAdblockDefuser !== false && !bypassChameleon) {
          scripts.push(buildAntiAdblockDefuserScript());
        }
        if (shields.behavioralJitter && frameSiteCtrl.fingerprintResist && !bypassChameleon) {
          scripts.push(buildBehavioralJitterScript());
        }
        scripts.push(buildTapWordLookupScript());
        const speed = getAutoScrollSpeed();
        if (speed > 0) scripts.push(buildAutoScrollScript(speed));
        if (scripts.length > 0) {
          const s = doc.createElement('script');
          s.id = 'omarvio-chameleon-script';
          s.textContent = scripts.join('\n');
          (doc.head || doc.documentElement)?.appendChild(s);
        }
      } else if (win) {
        const speed = getAutoScrollSpeed();
        const existingScroll = doc.getElementById('omarvio-autoscroll-script');
        existingScroll?.remove();
        if (speed > 0) {
          const s = doc.createElement('script');
          s.id = 'omarvio-autoscroll-script';
          s.textContent = buildAutoScrollScript(speed);
          (doc.head || doc.documentElement)?.appendChild(s);
        } else {
          try {
            (win as any).eval?.('if (window.__omarvioScrollStop) window.__omarvioScrollStop();');
          } catch {}
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onPowerToolsUpdated = () => {
      const p = getDoHQueryParams();
      setDohSig(`${p.doh}|${p.dohUrl}`);
      try {
        applyContentScriptsToIframe(
          iframeRef.current?.contentDocument,
          iframeRef.current?.contentWindow
        );
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'OMARVIO_CMD_AUTO_SCROLL', speed: getAutoScrollSpeed() },
          '*'
        );
      } catch {}
    };
    window.addEventListener('omarvio-powertools-updated', onPowerToolsUpdated);
    window.addEventListener('omarvio-doh-updated', onPowerToolsUpdated);
    return () => {
      window.removeEventListener('omarvio-powertools-updated', onPowerToolsUpdated);
      window.removeEventListener('omarvio-doh-updated', onPowerToolsUpdated);
    };
  }, [applyContentScriptsToIframe]);

  // Unified bridge listener for Page Text, Media Streams, Ghost Autofill, and Media Controls
  useEffect(() => {
    if (!isActive || isSleeping) return;
    const gainNodeMap = new WeakMap<HTMLMediaElement, { ctx: AudioContext; gain: GainNode }>();
    const prevVisualMap = new WeakMap<HTMLVideoElement, { opacity: string; filter: string }>();

    const applyMediaOptsToDoc = (doc: Document, opts: MediaControlOptions) => {
      const els = doc.querySelectorAll('video, audio');
      els.forEach((rawEl) => {
        const el = rawEl as HTMLMediaElement;
        if (typeof opts.rate === 'number' && opts.rate >= 0.25 && opts.rate <= 4) {
          try {
            el.playbackRate = opts.rate;
          } catch {}
        }
        if (typeof opts.gain === 'number' && opts.gain >= 1 && opts.gain <= 2.5) {
          try {
            let chain = gainNodeMap.get(el);
            if (!chain) {
              const AudioCtxCtor =
                (window as any).AudioContext || (window as any).webkitAudioContext;
              if (AudioCtxCtor) {
                const ctx: AudioContext = new AudioCtxCtor();
                const src = ctx.createMediaElementSource(el);
                const gain = ctx.createGain();
                src.connect(gain);
                gain.connect(ctx.destination);
                chain = { ctx, gain };
                gainNodeMap.set(el, chain);
              }
            }
            if (chain) {
              if (chain.ctx.state === 'suspended') void chain.ctx.resume();
              chain.gain.gain.value = opts.gain;
            }
          } catch {}
        }
        if (typeof opts.pureAudio === 'boolean' && el.tagName === 'VIDEO') {
          const vid = el as HTMLVideoElement;
          try {
            if (opts.pureAudio) {
              if (!prevVisualMap.has(vid)) {
                prevVisualMap.set(vid, {
                  opacity: vid.style.opacity || '',
                  filter: vid.style.filter || '',
                });
              }
              vid.style.setProperty('opacity', '0.02', 'important');
              vid.style.setProperty('filter', 'brightness(0)', 'important');
            } else {
              const saved = prevVisualMap.get(vid);
              vid.style.opacity = saved ? saved.opacity : '';
              vid.style.filter = saved ? saved.filter : '';
            }
          } catch {}
        }
        if (opts.action === 'play') {
          try {
            void el.play();
          } catch {}
        } else if (opts.action === 'pause') {
          try {
            el.pause();
          } catch {}
        } else if (opts.action === 'stop') {
          try {
            el.pause();
            const chain = gainNodeMap.get(el);
            if (chain && chain.ctx.state === 'running') {
              void chain.ctx.suspend();
            }
          } catch {}
        } else if (opts.action === 'toggle') {
          try {
            if (el.paused) void el.play();
            else el.pause();
          } catch {}
        } else if (opts.action === 'seek' && typeof opts.seekDeltaSec === 'number') {
          try {
            el.currentTime = Math.max(0, (el.currentTime || 0) + opts.seekDeltaSec);
          } catch {}
        }
      });
      if (opts.action === 'stop') {
        try {
          const docWin = doc.defaultView;
          if (docWin?.navigator && 'mediaSession' in docWin.navigator) {
            docWin.navigator.mediaSession.playbackState = 'none';
            docWin.navigator.mediaSession.metadata = null;
          }
        } catch {}
      }
    };

    const fillGhostFieldsInDoc = (doc: Document, profile: GhostProfile): number => {
      const win = doc.defaultView;
      const setter = win?.HTMLInputElement
        ? Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')?.set
        : undefined;
      const fullName = String(profile.fullName || '');
      const firstName = fullName.split(/\s+/)[0] || '';
      const lastName = fullName.split(/\s+/).slice(1).join(' ') || '';
      const inputs = doc.querySelectorAll(
        'input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="file"])'
      );
      let filled = 0;
      inputs.forEach((raw) => {
        const el = raw as HTMLInputElement;
        if (el.disabled || el.readOnly) return;
        const type = String(el.type || 'text').toLowerCase();
        const hint = `${el.getAttribute('autocomplete') || ''} ${el.name || ''} ${el.id || ''} ${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
        let targetVal = '';
        if (type === 'email' || /e-?mail/.test(hint)) targetVal = profile.email;
        else if (type === 'tel' || /(phone|mobile|tel|whatsapp|contact)/.test(hint)) targetVal = profile.phone;
        else if (/(first.?name|given.?name|fname)/.test(hint)) targetVal = firstName;
        else if (/(last.?name|family.?name|surname|lname)/.test(hint)) targetVal = lastName;
        else if (/(user.?name|handle|nick|login|alias)/.test(hint)) targetVal = profile.username;
        else if (/(city|town|locality|address.?level2)/.test(hint)) targetVal = profile.city;
        else if (/(full.?name|your.?name|\bname\b)/.test(hint)) targetVal = fullName;
        if (targetVal) {
          try {
            el.focus();
            if (setter) setter.call(el, targetVal);
            else el.value = targetVal;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new Event('blur', { bubbles: true }));
            filled++;
          } catch {}
        }
      });
      return filled;
    };

    const onBridgeRequest = async (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail as
        | { requestId?: string; cmd?: string; profile?: GhostProfile; scriptCode?: string }
        | undefined;
      if (!detail?.requestId || !detail.cmd) return;
      const { requestId, cmd } = detail;

      const reply = (payload: unknown) => {
        window.dispatchEvent(
          new CustomEvent('omarvio-bridge-response', { detail: { requestId, payload } })
        );
      };

      let doc: Document | null = null;
      try {
        doc = iframeRef.current?.contentDocument || null;
      } catch {
        doc = null;
      }

      if (doc && doc.body) {
        if (cmd === 'get_page_text') {
          const article = extractReadableArticleFromDocument(doc, url);
          const text =
            article?.content && article.content.length >= 60
              ? article.content
              : (doc.body.innerText || doc.body.textContent || '')
                  .replace(/\s+/g, ' ')
                  .trim()
                  .slice(0, 60000);
          reply(text);
          return;
        }
        if (cmd === 'get_media_streams') {
          reply(inspectDomMediaStreams(doc, url || doc.location?.href || ''));
          return;
        }
        if (cmd === 'ghost_autofill' && detail.profile) {
          reply(fillGhostFieldsInDoc(doc, detail.profile));
          return;
        }
      }

      // Cross-origin postMessage attempt, plus direct CORS fetch fallback (Zero-Server)
      const win = iframeRef.current?.contentWindow;
      if (win) {
        const msgResult = await new Promise<unknown>((resolve) => {
          let settled = false;
          const finish = (val: unknown) => {
            if (settled) return;
            settled = true;
            window.removeEventListener('message', onMsg);
            resolve(val);
          };
          const onMsg = (m: MessageEvent) => {
            if (m.data && m.data.type === 'OMARVIO_CMD_RESULT' && m.data.requestId === requestId) {
              finish(m.data.payload);
            }
          };
          window.addEventListener('message', onMsg);
          try {
            const msgType =
              cmd === 'get_page_text'
                ? 'OMARVIO_CMD_GET_TEXT'
                : cmd === 'get_media_streams'
                ? 'OMARVIO_CMD_GET_MEDIA'
                : 'OMARVIO_CMD_GHOST_AUTOFILL';
            win.postMessage(
              { type: msgType, requestId, profile: detail.profile, scriptCode: detail.scriptCode },
              '*'
            );
          } catch {}
          window.setTimeout(() => finish(undefined), 900);
        });
        if (msgResult !== undefined) {
          reply(msgResult);
          return;
        }
      }

      const lowerU = (url || '').trim().toLowerCase();
      const isSearchUrlHere =
        !lowerU.includes('&raw=1') &&
        !lowerU.includes('?raw=1') &&
        !lowerU.includes('&direct=1') &&
        (lowerU.startsWith('search:') ||
          lowerU.startsWith('omarvio:hub') ||
          lowerU.startsWith('about:hub') ||
          (lowerU.includes('omarvio-browser.pages.dev') &&
            (lowerU.includes('smartsearch=') || lowerU.includes('?q=') || lowerU.includes('&q='))));

      if (cmd === 'get_page_text' && url && !isSearchUrlHere) {
        try {
          const res = await fetch(url, { mode: 'cors' });
          if (res.ok) {
            const html = await res.text();
            const parsed = extractReadableArticleFromHtml(html, url);
            if (parsed?.content) {
              reply(parsed.content.slice(0, 60000));
              return;
            }
          }
        } catch {}
      }

      reply(cmd === 'get_media_streams' ? [] : cmd === 'ghost_autofill' ? 0 : '');
    };

    const onMediaControl = (ev: Event) => {
      const opts = (ev as CustomEvent)?.detail as MediaControlOptions | undefined;
      if (!opts) return;
      try {
        const doc = iframeRef.current?.contentDocument;
        if (doc) applyMediaOptsToDoc(doc, opts);
      } catch {}
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'OMARVIO_CMD_MEDIA_CONTROL', payload: opts },
          '*'
        );
      } catch {}
    };

    window.addEventListener('omarvio-bridge-request', onBridgeRequest as EventListener);
    window.addEventListener('omarvio-media-control', onMediaControl as EventListener);
    return () => {
      window.removeEventListener('omarvio-bridge-request', onBridgeRequest as EventListener);
      window.removeEventListener('omarvio-media-control', onMediaControl as EventListener);
    };
  }, [isActive, isSleeping, url]);

  useEffect(() => {
    try {
      applyContentScriptsToIframe(
        iframeRef.current?.contentDocument,
        iframeRef.current?.contentWindow
      );
    } catch {}
  }, [themeMode, extendedShields, applyContentScriptsToIframe]);

  useEffect(() => {
    const unsubPrivacy = subscribePrivacyFilterSettings((next) => {
      setPrivacySettings(next);
    });
    const unsubExt = subscribeExtendedPrivacyShields((next) => {
      setExtendedShields(next);
    });
    const unsubInvalidated = subscribeBrowserEvent('ADBLOCK_CACHE_INVALIDATED', (payload) => {
      setAdblockEpoch(payload.epoch);
    });
    const unsubSiteControls = subscribeSiteControls(() => {
      setSiteControlsVersion((v) => v + 1);
    });
    const onSlowNetUpdate = () => setSlowNetLite(getSlowNetLiteEnabled());
    window.addEventListener('omarvio-slownet-updated', onSlowNetUpdate);
    window.addEventListener('storage', onSlowNetUpdate);
    return () => {
      unsubPrivacy();
      unsubExt();
      unsubInvalidated();
      unsubSiteControls();
      window.removeEventListener('omarvio-slownet-updated', onSlowNetUpdate);
      window.removeEventListener('storage', onSlowNetUpdate);
    };
  }, []);

  useEffect(() => {
    return subscribeGpuAcceleration((enabled) => {
      setGpuAccelerationEnabled(enabled);
    });
  }, []);

  // Subscribe to unified BrowserHistory snapshot for synchronized Back/Forward state
  const [historySnapshot, setHistorySnapshot] = useState(() => BrowserHistory.getSnapshot());
  useEffect(() => {
    return BrowserHistory.subscribeSnapshot(setHistorySnapshot);
  }, []);

  BrowserHistory.useBackLayer(
    Boolean(httpsWarning) && isActive,
    () => {
      setHttpsWarning(null);
      BrowserHistory.triggerBack(onGoBackRef.current);
    },
    `frame-https-${tabId}`
  );
  BrowserHistory.useBackLayer(
    Boolean(blockedNotice) && isActive,
    () => {
      setBlockedNotice(null);
      BrowserHistory.triggerBack(onGoBackRef.current);
    },
    `frame-blocked-${tabId}`
  );

  // Prevent callback prop changes from re-triggering navigation effect
  const onLoadStartRef = useRef(onLoadStart);
  const onLoadEndRef = useRef(onLoadEnd);
  const onTitleChangeRef = useRef(onTitleChange);
  const onGoBackRef = useRef(onGoBack);
  const onGoForwardRef = useRef(onGoForward);
  useEffect(() => {
    onLoadStartRef.current = onLoadStart;
    onLoadEndRef.current = onLoadEnd;
    onTitleChangeRef.current = onTitleChange;
    onGoBackRef.current = onGoBack;
    onGoForwardRef.current = onGoForward;
  });

  // Normalize URL case-insensitively
  const normalizedUrl = (url || '').trim().toLowerCase();

  const extractYouTubeId = (targetUrl: string): string | null => {
    if (!targetUrl) return null;
    try {
      if (targetUrl.includes('youtube.com/watch?v=')) {
        return targetUrl.split('v=')[1]?.split('&')[0] || null;
      }
      if (targetUrl.includes('youtu.be/')) {
        return targetUrl.split('youtu.be/')[1]?.split('?')[0] || null;
      }
      if (targetUrl.includes('youtube.com/shorts/')) {
        return targetUrl.split('shorts/')[1]?.split('?')[0] || null;
      }
      if (targetUrl.includes('youtube.com/embed/')) {
        return targetUrl.split('embed/')[1]?.split('?')[0] || null;
      }
    } catch {
      return null;
    }
    return null;
  };



  const currentYtId = extractYouTubeId(url);
  const isYouTubeSite = normalizedUrl.includes('youtube.com') || normalizedUrl.includes('youtu.be');

  const isRawEngineWebPage =
    normalizedUrl.includes('&raw=1') ||
    normalizedUrl.includes('?raw=1') ||
    normalizedUrl.includes('&direct=1');

  const isSearchResultsUrl =
    !isRawEngineWebPage &&
    (normalizedUrl.startsWith('search:') ||
      normalizedUrl.startsWith('omarvio:hub') ||
      normalizedUrl.startsWith('about:hub') ||
      (normalizedUrl.includes('omarvio-browser.pages.dev') &&
        (normalizedUrl.includes('smartsearch=') ||
          normalizedUrl.includes('?q=') ||
          normalizedUrl.includes('&q='))));

  const extractSearchEngine = (targetUrl: string): string => {
    const lower = (targetUrl || '').toLowerCase();
    if (
      lower.startsWith('search:omarvio:') ||
      lower.startsWith('search:smart:') ||
      lower.includes('smartsearch=') ||
      lower.includes('omarvio-browser.pages.dev')
    ) {
      return 'omarvio';
    }
    if (lower.includes('duckduckgo.com')) return 'duckduckgo';
    if (lower.includes('brave.com')) return 'brave';
    if (lower.includes('bing.com')) return 'bing';
    if (lower.includes('startpage.com')) return 'startpage';
    if (lower.includes('ecosia.org')) return 'ecosia';
    if (lower.includes('qwant.com')) return 'qwant';
    if (lower.includes('google.')) return 'google';
    if (typeof window !== 'undefined') {
      return localStorage.getItem('omarvio_search_engine') || 'omarvio';
    }
    return 'omarvio';
  };

  const isFacebook =
    normalizedUrl.includes('facebook.com') || normalizedUrl.includes('fb.watch');

  const extractSearchQuery = (targetUrl: string): string => {
    try {
      if (targetUrl.startsWith('search:omarvio:')) return decodeURIComponent(targetUrl.replace('search:omarvio:', ''));
      if (targetUrl.startsWith('search:smart:')) return decodeURIComponent(targetUrl.replace('search:smart:', ''));
      if (targetUrl.startsWith('search:ai:')) return decodeURIComponent(targetUrl.replace('search:ai:', ''));
      if (targetUrl.startsWith('ai:search:')) return decodeURIComponent(targetUrl.replace('ai:search:', ''));
      if (targetUrl.startsWith('search:')) return decodeURIComponent(targetUrl.replace('search:', ''));
      const parsed = new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`);
      const q =
        parsed.searchParams.get('smartSearch') ||
        parsed.searchParams.get('q') ||
        parsed.searchParams.get('query') ||
        parsed.searchParams.get('p');
      if (q) return q;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length > 0 && parts[0] === 'search' && parts[1]) {
        return decodeURIComponent(parts[1]);
      }
      return targetUrl;
    } catch {
      return targetUrl;
    }
  };

  // Convert target URL to sanitized direct URL via custom Zero-Server adblocker middleware
  const getProcessedSrc = useCallback(
    (targetUrl: string, _forceBypass = false, allowInsecureHttp = false): string => {
      if (!targetUrl || targetUrl === 'about:blank') return 'about:blank';

      let cleanTarget = targetUrl;

      if (!cleanTarget.startsWith('http://') && !cleanTarget.startsWith('https://')) {
        cleanTarget = `https://${cleanTarget}`;
      }

      // Execute custom adblocker middleware BEFORE hitting the browser frame
      const mw = runAdblockerMiddleware({
        url: cleanTarget,
        resourceType: 'document',
        settings: privacySettings,
        recordStats: false,
        skipHttpsUpgrade: allowInsecureHttp,
      });

      if (!mw.allowed) {
        return 'about:blank';
      }

      cleanTarget = mw.cleanedUrl;

      // Direct YouTube video embed when watching a specific video
      const ytId = extractYouTubeId(cleanTarget);
      if (ytId) {
        return `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1`;
      }

      // Route YouTube/Facebook/Wikipedia based on active Mobile vs Desktop mode
      const resolvedNorm = normalizeUrlKey(frameResolvedUrlRef.current);
      const inputNorm = normalizeUrlKey(cleanTarget);
      const isResolvedRedirect = Boolean(resolvedNorm) && resolvedNorm === inputNorm;
      if (!isResolvedRedirect) {
        try {
          const u = new URL(cleanTarget);
          const host = u.hostname.toLowerCase();
          if (isDesktopMode) {
            if (host === 'm.youtube.com' || host === 'youtube.com' || host === 'm.m.youtube.com') {
              u.hostname = 'www.youtube.com';
              u.searchParams.delete('persist_app');
              u.searchParams.set('app', 'desktop');
              cleanTarget = u.toString();
            } else if (
              host === 'm.facebook.com' ||
              host === 'mbasic.facebook.com' ||
              host === 'facebook.com' ||
              host === 'm.m.facebook.com' ||
              host === 'www.m.facebook.com'
            ) {
              u.hostname = 'www.facebook.com';
              cleanTarget = u.toString();
            } else if (host === 'm.wikipedia.org' || host === 'wikipedia.org' || host === 'm.m.wikipedia.org') {
              u.hostname = 'www.wikipedia.org';
              cleanTarget = u.toString();
            }
          } else {
            if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.m.youtube.com') {
              u.hostname = 'm.youtube.com';
              if (u.searchParams.get('app') === 'desktop') u.searchParams.delete('app');
              cleanTarget = u.toString();
            } else if (host === 'facebook.com' || host === 'www.facebook.com' || host === 'm.m.facebook.com' || host === 'www.m.facebook.com') {
              u.hostname = 'm.facebook.com';
              cleanTarget = u.toString();
            } else if (host === 'wikipedia.org' || host === 'www.wikipedia.org' || host === 'm.m.wikipedia.org') {
              u.hostname = 'm.wikipedia.org';
              cleanTarget = u.toString();
            }
          }
        } catch {}
      }

      return cleanTarget;
    },
    [privacySettings, isDesktopMode]
  );

  const lastInternalNavUrlRef = useRef<string>('');
  const lastInternalNavTsRef = useRef<number>(0);
  const currentFrameLocationUrlRef = useRef<string>('');
  const frameResolvedUrlRef = useRef<string>('');
  const lastReloadConfigSigRef = useRef<string>('');
  const lastProcessedUrlRef = useRef<string>('');
  const proxyHandshakeRef = useRef<boolean>(false);

  // Compute initial src directly to eliminate frame-0 delay
  const [activeFrameSrc, setActiveFrameSrc] = useState<string>(() => getProcessedSrc(url));

  const announcePoliteStatus = useCallback((message: string) => {
    const clean = message.trim();
    if (!clean) return;
    setPoliteLiveMessage((prev) => (prev === clean ? `${clean} ` : clean));
  }, []);

  const announceAssertiveAlert = useCallback((message: string) => {
    const clean = message.trim();
    if (!clean) return;
    setAssertiveAlertMessage((prev) => (prev === clean ? `${clean} ` : clean));
  }, []);

  const syncDocumentTitle = useCallback(
    (rawTitle: string | undefined | null, fromCompletion = false) => {
      const cleanTitle = (rawTitle || '').trim();
      if (!cleanTitle) return '';
      setResolvedPageTitle(cleanTitle);
      onTitleChangeRef.current?.(cleanTitle);
      // Announce distinct title changes after initial load or when title differs meaningfully from URL fallback
      const fallbackLabel = currentUrlLabelRef.current;
      if (
        !fromCompletion &&
        cleanTitle !== lastAnnouncedTitleRef.current &&
        cleanTitle !== fallbackLabel
      ) {
        lastAnnouncedTitleRef.current = cleanTitle;
        announcePoliteStatus(`Page title updated: ${cleanTitle}`);
      }
      return cleanTitle;
    },
    [announcePoliteStatus]
  );

  const attachTitleObserver = useCallback(
    (doc: Document | null | undefined) => {
      titleObserverRef.current?.disconnect();
      titleObserverRef.current = null;
      if (!doc || typeof MutationObserver === 'undefined') return;
      try {
        const titleEl = doc.querySelector('title');
        const targetNode = titleEl || doc.head;
        if (!targetNode) return;
        const obs = new MutationObserver(() => {
          const nextTitle = doc.title?.trim();
          if (nextTitle) {
            syncDocumentTitle(nextTitle, false);
          }
        });
        obs.observe(targetNode, {
          childList: true,
          characterData: true,
          subtree: true,
        });
        titleObserverRef.current = obs;
      } catch {}
    },
    [syncDocumentTitle]
  );

  useEffect(() => {
    return () => {
      titleObserverRef.current?.disconnect();
      titleObserverRef.current = null;
    };
  }, []);

  // 1. Listen to navigation, HTTPS-Only warnings & download events from inside the sandboxed iframe
  useEffect(() => {
    const handleWindowMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'OMARVIO_PROXY_READY') {
        proxyHandshakeRef.current = true;
        if (typeof e.data.url === 'string' && e.data.url.trim()) {
          currentFrameLocationUrlRef.current = e.data.url.trim();
          frameResolvedUrlRef.current = e.data.url.trim();
        }
        setHasError(false);
        setHttpsWarning(null);
        setIsOptimisticNavigating(false);
        setLoadProgress(100);
        onLoadEndRef.current?.();

        let readyTitle = '';
        try {
          const doc = iframeRef.current?.contentDocument;
          if (doc?.title?.trim()) {
            readyTitle = syncDocumentTitle(doc.title.trim(), true);
          }
          attachTitleObserver(doc);
          applyContentScriptsToIframe(doc, iframeRef.current?.contentWindow);
        } catch {}

        const navKey = normalizeUrlKey(url);
        if (navKey && completedNavKeyRef.current !== navKey) {
          completedNavKeyRef.current = navKey;
          const displayTitle = readyTitle || currentUrlLabelRef.current || 'Webpage';
          lastAnnouncedTitleRef.current = displayTitle;
          announcePoliteStatus(`Navigation complete: ${displayTitle} loaded, 100%.`);
        }
      }
      if (e.data && e.data.type === 'OMARVIO_TITLE_CHANGE' && typeof e.data.title === 'string') {
        syncDocumentTitle(e.data.title, false);
      }
      if (e.data && e.data.type === 'OMARVIO_HTTPS_WARNING') {
        setIsOptimisticNavigating(false);
        setLoadProgress(0);
        onLoadEndRef.current?.();
        const warningHost = e.data.host || currentUrlLabelRef.current || url;
        announceAssertiveAlert(
          `Security alert: ${warningHost} does not support HTTPS encryption.`
        );
        setHttpsWarning({
          httpsUrl: e.data.httpsUrl || url,
          httpUrl: e.data.httpUrl || (url.startsWith('https://') ? `http://${url.slice(8)}` : url),
          host: e.data.host || '',
          reason:
            e.data.reason ||
            moduleTx(
              'This site does not support secure HTTPS encryption.',
              'এই সাইটটি নিরাপদ HTTPS এনক্রিপশন সাপোর্ট করে না।'
            ),
        });
      }
      if (e.data && e.data.type === 'OMARVIO_BACK') {
        setHttpsWarning(null);
        setIsOptimisticNavigating(false);
        BrowserHistory.triggerBack(onGoBackRef.current);
        return;
      }
      if (e.data && e.data.type === 'OMARVIO_FORWARD') {
        BrowserHistory.triggerForward(onGoForwardRef.current);
        return;
      }
      if (e.data && e.data.type === 'OMARVIO_NAVIGATE' && typeof e.data.url === 'string') {
        if (!e.data.url.trim()) {
          setHttpsWarning(null);
          setIsOptimisticNavigating(false);
          BrowserHistory.triggerBack(onGoBackRef.current);
          return;
        }
        const mw = runAdblockerMiddleware({
          url: e.data.url,
          resourceType: 'document',
          settings: privacySettings,
        });
        if (!mw.allowed) {
          announceAssertiveAlert('Blocked unsafe redirect by OMARVIO Privacy Shield.');
          if (onToast) {
            onToast(
              mw.blockedBy === 'malware'
                ? moduleTx(
                    'Malware & Phishing shield blocked a dangerous URL.',
                    'ম্যালওয়্যার ও ফিশিং শিল্ড একটি বিপজ্জনক লিংক ব্লক করেছে।'
                  )
                : mw.blockedBy === 'ad'
                ? moduleTx(
                    'Ads Filtering middleware blocked an ad redirect.',
                    'অ্যাড ফিল্টারিং মিডলওয়্যার একটি বিজ্ঞাপনের রিডাইরেক্ট ব্লক করেছে।'
                  )
                : moduleTx(
                    'Aggressive Tracker Blocking prevented a tracker redirect.',
                    'অ্যাগ্রেসিভ ট্র্যাকার ব্লকিং একটি ট্র্যাকার রিডাইরেক্ট আটকে দিয়েছে।'
                  )
            );
          }
          return;
        }
        const nextTarget = mw.cleanedUrl;
        if (BrowserHistory.isSkippableHistoryUrl(nextTarget)) {
          return;
        }
        lastInternalNavUrlRef.current = nextTarget;
        lastInternalNavTsRef.current = Date.now();
        lastProcessedUrlRef.current = nextTarget;
        if (e.data.isPushState) {
          currentFrameLocationUrlRef.current = nextTarget;
          frameResolvedUrlRef.current = nextTarget;
        }
        setHttpsWarning(null);
        setIsOptimisticNavigating(false);
        onUrlChange(nextTarget);
      }
      if (e.data && e.data.type === 'OMARVIO_OPEN_DOCUMENT' && typeof e.data.url === 'string') {
        if (onOpenDocument) {
          onOpenDocument({
            url: e.data.url,
            filename: typeof e.data.filename === 'string' ? e.data.filename : undefined,
            type: e.data.docType === 'pdf' ? 'pdf' : 'doc',
          });
        } else {
          downloadFileInApp(e.data.url, e.data.filename).then((res) => {
            if (onToast) onToast(res.message);
          });
        }
      }
      if (e.data && e.data.type === 'OMARVIO_DOWNLOAD' && typeof e.data.url === 'string') {
        downloadFileInApp(e.data.url, e.data.filename).then((res) => {
          if (onToast) onToast(res.message);
        });
      }
    };
    window.addEventListener('message', handleWindowMessage);
    return () => window.removeEventListener('message', handleWindowMessage);
  }, [onUrlChange, onToast, onOpenDocument, privacySettings, url, syncDocumentTitle, attachTitleObserver, announcePoliteStatus, announceAssertiveAlert]);

  // 2. Attach passive link interceptor for instantaneous 0ms transitions on touch/click
  useEffect(() => {
    if (!containerRef.current) return;
    const cleanup = attachPassiveLinkInterceptor(containerRef.current, {
      onImmediateTransition: (destinationUrl) => {
        const mw = runAdblockerMiddleware({
          url: destinationUrl,
          resourceType: 'document',
          settings: privacySettings,
        });
        if (!mw.allowed) {
          if (onToast) {
            onToast(
              moduleTx(
                'Privacy middleware blocked an ad/tracker destination before loading.',
                'প্রাইভেসি মিডলওয়্যার লোড হওয়ার আগেই একটি বিজ্ঞাপন বা ট্র্যাকার লিংক ব্লক করেছে।'
              )
            );
          }
          return;
        }
        setIsOptimisticNavigating(true);
        lastInternalNavUrlRef.current = mw.cleanedUrl;
        onUrlChange(mw.cleanedUrl);
      },
      onTrackerCleaned: (_cleanUrl, count) => {
        if (onToast && count > 0) {
          onToast(
            moduleTx(
              `Cleaned ${count} tracking parameters from link`,
              `${count}টি ট্র্যাকার প্যারামিটার সফলভাবে মুছে ফেলা হয়েছে`
            )
          );
        }
      },
    });
    return cleanup;
  }, [onUrlChange, onToast, privacySettings]);

  // 3. Desktop mode 1280px viewport scaling & frame ResizeObserver (supports manual pinch/zoom)
  useEffect(() => {
    const updateScale = () => {
      const targetEl = viewportWrapperRef.current || containerRef.current;
      const w = targetEl?.clientWidth || window.innerWidth || 390;
      const h = targetEl?.clientHeight || window.innerHeight || 640;
      setViewportSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      if (isDesktopMode) {
        const targetWidth = 1280;
        if (w > 0 && w < targetWidth) {
          setScale(Math.max(0.22, w / targetWidth));
        } else {
          setScale(1);
        }
      } else {
        setScale(1);
      }
    };

    updateScale();
    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(updateScale);
      if (viewportWrapperRef.current) resizeObs.observe(viewportWrapperRef.current);
      else if (containerRef.current) resizeObs.observe(containerRef.current);
    }
    window.addEventListener('resize', updateScale);
    return () => {
      window.removeEventListener('resize', updateScale);
      resizeObs?.disconnect();
    };
  }, [isDesktopMode]);

  const effectiveDesktopScale = isDesktopMode
    ? Math.max(0.15, Math.min(3.0, scale * desktopZoomFactor))
    : 1;

  // 3b. Request persistent local storage (without saturating mobile bandwidth with background site scraping)
  useEffect(() => {
    enablePersistentStorage().catch(() => {});
  }, []);

  // 3c. Save site visit to frequent sites registry
  useEffect(() => {
    if (!url) return;

    // Save site visit to frequent sites registry
    try {
      const stored = localStorage.getItem('omarvio_frequent_sites') || '{}';
      const parsed = JSON.parse(stored);
      const host = new URL(url.startsWith('http') ? url : `https://${url}`).hostname;
      parsed[host] = (parsed[host] || 0) + 1;
      localStorage.setItem('omarvio_frequent_sites', JSON.stringify(parsed));
    } catch {}
  }, [url]);


  const deriveUrlLabel = useCallback(
    (targetUrl: string): string => {
      if (!targetUrl || targetUrl === 'about:blank') return 'New Tab';
      if (targetUrl.startsWith('search:') || targetUrl.startsWith('ai:') || isSearchResultsUrl) {
        const q = extractSearchQuery(targetUrl);
        return q && q !== targetUrl ? `Search: ${q}` : 'Search Results';
      }
      try {
        const parsed = new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`);
        return parsed.hostname.replace(/^www\./i, '') || targetUrl;
      } catch {
        return targetUrl;
      }
    },
    [isSearchResultsUrl]
  );

  // 4. Handle URL change with pre-frame Adblocker Middleware + zero-flicker buffering
  useEffect(() => {
    if (!url) return;

    const fallbackTitle = deriveUrlLabel(url);
    currentUrlLabelRef.current = fallbackTitle;
    completedNavKeyRef.current = '';
    lastAnnouncedTitleRef.current = '';
    setResolvedPageTitle(fallbackTitle);
    onTitleChangeRef.current?.(fallbackTitle);
    setHasError(false);
    setBlockedNotice(null);
    setHttpsWarning(null);
    proxyHandshakeRef.current = false;

    // Instant local views complete in 0ms without network roundtrips
    if (isSearchResultsUrl) {
      onLoadEndRef.current?.();
      setIsOptimisticNavigating(false);
      setLoadProgress(100);
      const navKey = normalizeUrlKey(url);
      completedNavKeyRef.current = navKey;
      lastAnnouncedTitleRef.current = fallbackTitle;
      announcePoliteStatus(`Navigation complete: ${fallbackTitle} loaded, 100%.`);
      return;
    }

    // Intercept & clean request BEFORE it hits the iframe
    const mw = runAdblockerMiddleware({
      url,
      resourceType: 'document',
      settings: privacySettings,
    });

    if (!mw.allowed) {
      recordTabTrackerBlocked(tabId, mw.cleanedUrl, 48000, true);
      setBlockedNotice({
        url: mw.cleanedUrl,
        blockedBy: mw.blockedBy || 'tracker',
        reason: mw.reason || 'Blocked by Omarvio Privacy Middleware',
      });
      setActiveFrameSrc('about:blank');
      if (iframeRef.current) {
        iframeRef.current.src = 'about:blank';
      }
      setIsOptimisticNavigating(false);
      setLoadProgress(0);
      onLoadEndRef.current?.();
      announceAssertiveAlert(
        `Navigation blocked by ${
          mw.blockedBy === 'malware'
            ? 'Malware and Phishing Shield'
            : mw.blockedBy === 'ad'
            ? 'Ads Filtering'
            : 'Tracker Blocking'
        } for ${fallbackTitle}.`
      );
      return;
    }

    const activeSiteCtrl = getSiteControlForHost(mw.cleanedUrl, {
      blockTrackers: privacySettings.aggressiveTrackerBlocking,
      fingerprintResist: extendedShields.fingerprintShield,
    });
    const extSig = `${extendedShields.dntHeader ? '1' : '0'}${extendedShields.stripReferrer ? '1' : '0'}${extendedShields.webrtcShield ? '1' : '0'}${extendedShields.cookieRejecter ? '1' : '0'}${extendedShields.localNetworkShield ? '1' : '0'}${extendedShields.cnameShield ? '1' : '0'}${extendedShields.sensorBatterySpoof ? '1' : '0'}${extendedShields.ultrasonicBlock ? '1' : '0'}${extendedShields.metadataStripper ? '1' : '0'}${extendedShields.promptSanitizer ? '1' : '0'}${extendedShields.brandPhishingGuard ? '1' : '0'}${extendedShields.activeDeception ? '1' : '0'}${extendedShields.behavioralJitter ? '1' : '0'}`;
    const reloadConfigSig = `${isDesktopMode ? '1' : '0'}|${activeSiteCtrl.blockTrackers ? '1' : '0'}|${activeSiteCtrl.allowJavaScript ? '1' : '0'}|${activeSiteCtrl.blockPopups ? '1' : '0'}|${activeSiteCtrl.blockThirdPartyCookies ? '1' : '0'}|${activeSiteCtrl.fingerprintResist ? '1' : '0'}|lite=${slowNetLite ? '1' : '0'}|doh=${dohSig}|${privacySettings.adsFiltering ? '1' : '0'}|${privacySettings.httpsOnlyMode ? '1' : '0'}|ext=${extSig}|${serializeEnabledListsParam(privacySettings.enabledLists)}|e=${adblockEpoch}`;
    const configChanged = Boolean(lastReloadConfigSigRef.current && lastReloadConfigSigRef.current !== reloadConfigSig);
    if (configChanged) {
      frameResolvedUrlRef.current = '';
    }
    lastReloadConfigSigRef.current = reloadConfigSig;

    const targetSrc = getProcessedSrc(mw.cleanedUrl);
    const currentIframeSrc = iframeRef.current?.getAttribute('src') || iframeRef.current?.src || '';
    const currentNorm = normalizeUrlKey(mw.cleanedUrl);
    const lastInternalNorm = normalizeUrlKey(lastInternalNavUrlRef.current);
    const activeFrameNorm = normalizeUrlKey(currentFrameLocationUrlRef.current);
    const isFreshInternalNav =
      Boolean(lastInternalNorm) &&
      lastInternalNorm === currentNorm &&
      Date.now() - lastInternalNavTsRef.current < 2500;
    const isAlreadyShowingTarget =
      Boolean(activeFrameNorm) && activeFrameNorm === currentNorm && !configChanged;

    // If an in-frame click, SPA pushState, or server redirect already holds this URL, avoid reloading or ping-ponging
    const shouldSkipFrameReload = isFreshInternalNav || isAlreadyShowingTarget;

    if (!shouldSkipFrameReload) {
      onLoadStartRef.current?.();
      setIsOptimisticNavigating(true);
      setLoadProgress(20);
      announcePoliteStatus(`Loading ${fallbackTitle}, 20% complete.`);
      setActiveFrameSrc(targetSrc);
      if (iframeRef.current && currentIframeSrc !== targetSrc) {
        iframeRef.current.src = targetSrc;
      }
    }

    if (!isFreshInternalNav) {
      lastInternalNavUrlRef.current = '';
      lastInternalNavTsRef.current = 0;
    }
    lastProcessedUrlRef.current = mw.cleanedUrl;

    // Progressive loading milestones for visually impaired feedback during slower loads
    const progressMidTimer = setTimeout(() => {
      setLoadProgress((prev) => (prev > 0 && prev < 60 ? 60 : prev));
      if (!completedNavKeyRef.current) {
        announcePoliteStatus(`Loading ${fallbackTitle}, 60% complete.`);
      }
    }, 900);

    const progressHighTimer = setTimeout(() => {
      setLoadProgress((prev) => (prev > 0 && prev < 85 ? 85 : prev));
    }, 2400);

    // Failsafe timer: ensures optimistic navigating bar and loading spinner stop within 6s even if network stalls
    const timer = setTimeout(() => {
      setIsOptimisticNavigating(false);
      setLoadProgress(100);
      onLoadEndRef.current?.();
      const navKey = normalizeUrlKey(mw.cleanedUrl);
      if (navKey && completedNavKeyRef.current !== navKey) {
        completedNavKeyRef.current = navKey;
        announcePoliteStatus(`Finished loading ${fallbackTitle}.`);
      }
    }, 6000);

    return () => {
      clearTimeout(progressMidTimer);
      clearTimeout(progressHighTimer);
      clearTimeout(timer);
    };
  }, [url, isSearchResultsUrl, getProcessedSrc, privacySettings, deriveUrlLabel, announcePoliteStatus, announceAssertiveAlert]);

  // 4b. Reading Mode content extraction (0ms live-DOM extraction + native/CORS fallback)
  useEffect(() => {
    if (!isReadingMode) {
      setIsReaderLoading(false);
      return;
    }
    if (!url || isSearchResultsUrl || isSleeping) return;

    let cancelled = false;
    const controller = new AbortController();

    const safeTitle = (() => {
      try {
        return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./i, '');
      } catch {
        return 'Web Article';
      }
    })();

    // Attempt 0ms extraction directly from the accessible iframe document first
    let fallbackDomArticle: { title: string; url: string; content: string } | null = null;
    try {
      const doc = iframeRef.current?.contentDocument;
      if (doc && doc.body) {
        const extracted = extractReadableArticleFromDocument(doc, url);
        if (extracted && extracted.content.length >= 120) {
          setReaderArticle(extracted);
          setIsReaderLoading(false);
          return () => {
            cancelled = true;
            controller.abort();
          };
        }
        const rawInner = (doc.body.innerText || '')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
          .slice(0, 18000);
        if (extracted && extracted.content.trim().length >= 30) {
          fallbackDomArticle = extracted;
        } else if (rawInner.length >= 30) {
          fallbackDomArticle = {
            title: doc.title?.trim() || safeTitle,
            url,
            content: rawInner,
          };
        }
      }
    } catch {}

    // Fallback to Desktop WebContentsView live page text, then direct client CORS fetch (Zero-Server)
    const mwReader = runAdblockerMiddleware({
      url,
      resourceType: 'fetch',
      settings: privacySettings,
      recordStats: false,
    });
    if (!mwReader.allowed) {
      if (fallbackDomArticle) setReaderArticle(fallbackDomArticle);
      setIsReaderLoading(false);
      return;
    }

    setIsReaderLoading(true);
    announcePoliteStatus(`Loading Reader Mode for ${safeTitle}.`);
    setReaderArticle((prev) =>
      prev && prev.url === mwReader.cleanedUrl
        ? prev
        : fallbackDomArticle || { title: safeTitle, url: mwReader.cleanedUrl, content: '' }
    );

    const runReaderExtraction = async () => {
      if (isDesktopNativeShell() && window.OmarvioDesktop?.getActivePageText) {
        try {
          const nativeRes = await window.OmarvioDesktop.getActivePageText();
          const extractedText =
            typeof nativeRes === 'string'
              ? nativeRes
              : nativeRes && typeof nativeRes.text === 'string'
              ? nativeRes.text
              : '';
          const extractedTitle =
            nativeRes && typeof nativeRes === 'object' && typeof nativeRes.title === 'string' && nativeRes.title.trim()
              ? nativeRes.title.trim()
              : safeTitle;
          if (!cancelled && extractedText.trim().length >= 30) {
            setReaderArticle({
              title: extractedTitle,
              url: mwReader.cleanedUrl,
              content: extractedText.replace(/\n{3,}/g, '\n\n').trim().slice(0, 24000),
            });
            setIsReaderLoading(false);
            announcePoliteStatus(`Reader Mode ready: ${extractedTitle}`);
            return;
          }
        } catch {}
      }

      try {
        const res = await fetch(mwReader.cleanedUrl, {
          mode: 'cors',
          signal: controller.signal,
        });
        if (!cancelled && res.ok) {
          const html = await res.text();
          const parsed = extractReadableArticleFromHtml(html, mwReader.cleanedUrl);
          if (parsed && parsed.content.trim().length > 0) {
            const articleTitle = parsed.title || safeTitle;
            setReaderArticle({
              title: articleTitle,
              url: mwReader.cleanedUrl,
              content: parsed.content,
            });
            announcePoliteStatus(`Reader Mode ready: ${articleTitle}`);
            return;
          }
        }
      } catch {}

      if (!cancelled && fallbackDomArticle) {
        setReaderArticle(fallbackDomArticle);
      }
      if (!cancelled) setIsReaderLoading(false);
    };

    void runReaderExtraction();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isReadingMode, url, isSearchResultsUrl, isSleeping, privacySettings, announcePoliteStatus]);

  // 4c. Live in-place webpage translation for same-origin proxied frames
  useEffect(() => {
    if (!isActive || isSleeping || !url || isSearchResultsUrl) return;
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;
    let cancelled = false;
    translateDocumentInPlace(doc, translateLang)
      .then((count) => {
        if (!cancelled && count > 0 && onToast) {
          onToast(
            translateLang === 'original'
              ? moduleTx('Restored original page language', 'মূল ভাষায় ফিরিয়ে আনা হয়েছে')
              : moduleTx(
                  `Page translated to ${translateLang.toUpperCase()}`,
                  `পেজটি ${translateLang.toUpperCase()} ভাষায় অনুবাদ হয়েছে`
                )
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [translateLang, isActive, isSleeping, url, isSearchResultsUrl, onToast]);

  /**
   * Milestone 29: WebView Memory Optimization Strategy
   * Clears the back-forward cache (bfcache) when a tab transitions to sleep.
   * In WebKit and Chromium engines, dormant tabs keep full document trees, scripts,
   * stylesheets, and rendering buffers in memory. Clearing the bfcache and detaching
   * the DOM frees 40MB-120MB+ per tab, eliminating OutOfMemory (OOM) browser crashes
   * and ensuring 60fps UI responsiveness.
   */
  const clearBackForwardCache = useCallback(() => {
    try {
      // 1. Post message to embedded document to clear in-page caches and dispatch non-persisted pagehide
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          {
            type: 'OMARVIO_PURGE_BFCACHE',
            tabId,
            timestamp: Date.now(),
          },
          '*'
        );
      }
    } catch {
      // Cross-origin boundary safe
    }

    try {
      // 2. Clear navigation history & detach heavy document tree from rendering engine
      if (iframeRef.current) {
        iframeRef.current.src = 'about:blank';
      }
    } catch {}

    // 3. Purge reader mode state and optimistic buffers
    setReaderArticle(null);
    setIsReaderModeActive(false);
    setIsOptimisticNavigating(false);
  }, [tabId]);

  // 5. Handle Tab Sleep & Wake Lifecycle with Back-Forward Cache Purging
  const prevSleepingRef = useRef<boolean>(!!isSleeping);
  useEffect(() => {
    if (isSleeping && !prevSleepingRef.current) {
      // Tab is entering SLEEP mode:
      // A. Save restoration snapshot to Tab Manager
      try {
        const title = url ? new URL(url.startsWith('http') ? url : `https://${url}`).hostname : 'OmarVio Tab';
        putTabToSleep(tabId, url, title, 0, 0);
      } catch {}

      // B. Clear the back-forward cache to prevent OOM crashes
      clearBackForwardCache();
    } else if (!isSleeping && prevSleepingRef.current) {
      // Tab is WAKING from sleep:
      // A. Wake up from tab store
      wakeSleepingTab(tabId);

      // B. Restore active frame src seamlessly
      const targetSrc = getProcessedSrc(url);
      setActiveFrameSrc(targetSrc);
      onLoadStartRef.current?.();
      setIsOptimisticNavigating(true);

      if (iframeRef.current) {
        iframeRef.current.src = targetSrc;
      }
    }
    prevSleepingRef.current = !!isSleeping;
  }, [isSleeping, url, tabId, clearBackForwardCache, getProcessedSrc]);

  // 6. Purge back-forward cache on unmount (tab close / unmount)
  useEffect(() => {
    return () => {
      clearBackForwardCache();
    };
  }, [clearBackForwardCache]);

  // 7. Background / Visibility Memory Throttling
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && !isActive) {
        try {
          if (iframeRef.current?.contentWindow) {
            iframeRef.current.contentWindow.postMessage(
              {
                type: 'OMARVIO_PURGE_BFCACHE',
                tabId,
                timestamp: Date.now(),
              },
              '*'
            );
          }
        } catch {}
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isActive, tabId]);

  const handleIframeLoad = () => {
    setIsOptimisticNavigating(false);
    setLoadProgress(100);
    onLoadEndRef.current?.();

    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        const loc = iframeRef.current.contentWindow.location.href;
        if (loc && loc !== 'about:blank') {
          if (loc.startsWith('chrome-error://') || loc === 'about:neterror') {
            setHasError(true);
            setLoadProgress(0);
            announceAssertiveAlert(`Navigation failed: Could not load ${currentUrlLabelRef.current || url}.`);
            return;
          }
          let resolvedDocTitle = '';
          try {
            const doc = iframeRef.current.contentDocument;
            if (doc?.title?.trim()) {
              resolvedDocTitle = syncDocumentTitle(doc.title.trim(), true);
            }
            attachTitleObserver(doc);
            applyContentScriptsToIframe(doc, iframeRef.current.contentWindow);
          } catch {}

          let navigatedTarget = currentFrameLocationUrlRef.current || url;
          if (!loc.startsWith(window.location.origin) && !loc.includes('/api/') && !BrowserHistory.isSkippableHistoryUrl(loc)) {
            navigatedTarget = loc;
            currentFrameLocationUrlRef.current = loc;
            frameResolvedUrlRef.current = loc;
            const locNorm = normalizeUrlKey(loc);
            const currentNorm = normalizeUrlKey(url);
            const lastInternalNorm = normalizeUrlKey(lastInternalNavUrlRef.current);
            if (locNorm !== currentNorm && locNorm !== lastInternalNorm) {
              lastInternalNavUrlRef.current = loc;
              lastInternalNavTsRef.current = Date.now();
              lastProcessedUrlRef.current = loc;
              onUrlChange(loc);
            }
          }

          const navKey = normalizeUrlKey(navigatedTarget);
          const finalLabel = resolvedDocTitle || deriveUrlLabel(navigatedTarget);
          if (navKey && completedNavKeyRef.current !== navKey) {
            completedNavKeyRef.current = navKey;
            lastAnnouncedTitleRef.current = finalLabel;
            announcePoliteStatus(`Navigation complete: ${finalLabel} loaded, 100%.`);
          } else if (
            resolvedDocTitle &&
            resolvedDocTitle !== lastAnnouncedTitleRef.current
          ) {
            lastAnnouncedTitleRef.current = resolvedDocTitle;
            announcePoliteStatus(`Page title updated: ${resolvedDocTitle}`);
          }
        }
      }
    } catch {
      // Cross-origin frame loaded cleanly (e.g. direct embed or cross-origin redirect)
      const navKey = normalizeUrlKey(url);
      const fallbackLabel = currentUrlLabelRef.current || deriveUrlLabel(url);
      if (navKey && completedNavKeyRef.current !== navKey) {
        completedNavKeyRef.current = navKey;
        lastAnnouncedTitleRef.current = fallbackLabel;
        announcePoliteStatus(`Navigation complete: ${fallbackLabel} loaded, 100%.`);
      }
    }
  };

  const handleIframeError = () => {
    setIsOptimisticNavigating(false);
    setLoadProgress(0);
    onLoadEndRef.current?.();
    setHasError(true);
    announceAssertiveAlert(`Failed to load ${currentUrlLabelRef.current || url}.`);
  };

  const showReaderOverlay = Boolean(!isSleeping && (isReadingMode || (isReaderModeActive && readerArticle)));
  const activeAnnouncedTitle =
    (showReaderOverlay ? readerArticle?.title : '') ||
    resolvedPageTitle ||
    deriveUrlLabel(url);

  const shareablePageUrl = (() => {
    const raw = (url || '').trim();
    if (!raw || raw === 'about:blank') {
      return typeof window !== 'undefined' ? window.location.href : 'https://omarvio-browser.pages.dev/';
    }
    if (raw.startsWith('search:') || raw.startsWith('ai:')) {
      const q = extractSearchQuery(raw);
      const origin =
        typeof window !== 'undefined' ? window.location.origin : 'https://omarvio-browser.pages.dev';
      return `${origin}/?smartSearch=${encodeURIComponent(q)}`;
    }
    return raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
  })();

  const activeHostLabel = (() => {
    try {
      const parsed = new URL(shareablePageUrl);
      return parsed.hostname.replace(/^www\./i, '');
    } catch {
      return '';
    }
  })();

  const handleNativeWebShare = useCallback(async () => {
    const shareTitle = activeAnnouncedTitle || 'OMARVIO BROWSER';
    const shareText = `${shareTitle} — Shared via OMARVIO BROWSER`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareablePageUrl,
        });
        announcePoliteStatus(`Shared ${shareTitle}`);
        onToast?.(moduleTx('Link shared successfully', 'লিংক সফলভাবে শেয়ার করা হয়েছে'));
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Graceful fallback when native Web Share API is unavailable (desktop/embedded shells)
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareablePageUrl);
        onToast?.(
          moduleTx(
            'Link copied to clipboard · Opening Share options...',
            'লিংক ক্লিপবোর্ডে কপি হয়েছে · Share অপশন খুলছে...'
          )
        );
      } catch {}
    }
    onShare?.(shareTitle, shareablePageUrl);
  }, [activeAnnouncedTitle, shareablePageUrl, announcePoliteStatus, onToast, onShare]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={activeAnnouncedTitle ? `Browser viewport: ${activeAnnouncedTitle}` : 'Browser viewport'}
      aria-busy={isOptimisticNavigating || isReaderLoading}
      data-gpu-acceleration={gpuAccelerationEnabled ? 'enabled' : 'disabled'}
      className={`relative w-full h-full bg-white dark:bg-[#070913] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden touch-manipulation overscroll-contain select-none ${
        gpuAccelerationEnabled ? 'will-change-transform' : 'will-change-auto'
      }`}
    >
      {/* Screen reader polite live region for loading progress, navigation completion & title updates */}
      {isActive && (
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {isSleeping ? `Sleeping tab: ${activeAnnouncedTitle}` : politeLiveMessage}
        </div>
      )}

      {/* Screen reader assertive live alert region for blocked domains, HTTPS warnings & load errors */}
      {isActive && (
        <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
          {assertiveAlertMessage}
        </div>
      )}

      {/* Compact BrowserFrame Page Header (Hidden inside Native Android/Desktop shells and hidden on Web mobile unless Desktop Zoom HUD is active) */}
      {!showReaderOverlay && !isSleeping && url && !isAndroidNativeShell() && !isDesktopNativeShell() && (
        <div
          role="region"
          aria-label="Active webpage header"
          className={`w-full h-10 px-2.5 sm:px-3 bg-slate-50 dark:bg-[#0c1222] [.omarvio-oled_&]:bg-black border-b border-slate-200 dark:border-slate-800/80 [.omarvio-oled_&]:border-neutral-800 items-center justify-between gap-2 shrink-0 z-20 ${
            isDesktopMode ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Frame history navigation">
              <button
                type="button"
                onClick={() => BrowserHistory.triggerBack(onGoBackRef.current)}
                disabled={!(canGoBack ?? historySnapshot.canGoBack ?? Boolean(url))}
                aria-disabled={!(canGoBack ?? historySnapshot.canGoBack ?? Boolean(url))}
                aria-label={t('back')}
                title={t('back')}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors touch-manipulation ${
                  (canGoBack ?? historySnapshot.canGoBack ?? Boolean(url))
                    ? 'text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 active:scale-95 cursor-pointer'
                    : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => BrowserHistory.triggerForward(onGoForwardRef.current)}
                disabled={!(canGoForward ?? historySnapshot.canGoForward)}
                aria-disabled={!(canGoForward ?? historySnapshot.canGoForward)}
                aria-label={t('forward')}
                title={t('forward')}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors touch-manipulation ${
                  (canGoForward ?? historySnapshot.canGoForward)
                    ? 'text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 active:scale-95 cursor-pointer'
                    : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {shareablePageUrl.startsWith('https://') ? (
              <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
            )}
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeAnnouncedTitle}
            </span>
            {activeHostLabel && activeHostLabel !== activeAnnouncedTitle && (
              <span className="hidden sm:inline text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate shrink-0">
                · {activeHostLabel}
              </span>
            )}
            {isDesktopMode && (
              <div
                role="group"
                aria-label="Desktop zoom customization"
                className="flex items-center gap-0.5 px-1 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/90 border border-blue-200 dark:border-blue-400/35 text-[10px] font-bold text-blue-700 dark:text-blue-200 shrink-0"
              >
                <span className="hidden xs:inline pr-1">{tx('Desktop', 'ডেস্কটপ')}</span>
                <button
                  type="button"
                  onClick={() => updateDesktopZoom(desktopZoomFactor - 0.15)}
                  aria-label={tx('Zoom out desktop page', 'ডেস্কটপ পেজ ছোট করুন')}
                  title={tx('Zoom out', 'ছোট করুন')}
                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-blue-200/70 dark:hover:bg-blue-800/70 active:scale-95 cursor-pointer touch-manipulation"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => updateDesktopZoom(1)}
                  aria-label={tx('Reset desktop zoom to 100%', 'ডেস্কটপ জুম ১০০% রিসেট করুন')}
                  title={tx('Reset zoom (100%)', 'রিসেট (১০০%)')}
                  className="px-1 h-5 rounded font-mono hover:bg-blue-200/70 dark:hover:bg-blue-800/70 cursor-pointer touch-manipulation"
                >
                  {Math.round(desktopZoomFactor * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => updateDesktopZoom(desktopZoomFactor + 0.15)}
                  aria-label={tx('Zoom in desktop page', 'ডেস্কটপ পেজ বড় করুন')}
                  title={tx('Zoom in', 'বড় করুন')}
                  className="w-5 h-5 rounded flex items-center justify-center hover:bg-blue-200/70 dark:hover:bg-blue-800/70 active:scale-95 cursor-pointer touch-manipulation"
                >
                  +
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleNativeWebShare}
            title={t('shareQr')}
            aria-label={`Share ${activeAnnouncedTitle || 'current page'}`}
            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800/90 hover:bg-cyan-50 dark:hover:bg-cyan-500/20 border border-slate-200 dark:border-slate-700/80 hover:border-cyan-500/50 text-slate-700 dark:text-slate-100 hover:text-cyan-700 dark:hover:text-cyan-200 text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95 cursor-pointer shrink-0 touch-manipulation"
          >
            <Share2 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <span>{tx('Share', 'শেয়ার')}</span>
          </button>
        </div>
      )}

      {/* Top Nano Glowing Progress Bar during instant transitions */}
      {isOptimisticNavigating && !showReaderOverlay && (
        <div
          role="progressbar"
          aria-label={`Loading progress for ${activeAnnouncedTitle}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={loadProgress}
          aria-valuetext={`${loadProgress}% — Loading ${activeAnnouncedTitle}`}
          className="w-full h-1 z-30 bg-slate-200/80 dark:bg-slate-900/60 overflow-hidden shrink-0"
        >
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 animate-pulse shadow-[0_0_8px_rgba(6,182,212,0.9)] transition-all duration-300"
            style={{ width: `${Math.max(15, loadProgress)}%` }}
          />
        </div>
      )}

      {/* 0. DORMANT SLEEPING TAB */}
      {isSleeping ? (
        <div
          role="region"
          aria-label={`Sleeping tab: ${activeAnnouncedTitle}`}
          className="flex-1 w-full h-full flex flex-col items-center justify-center p-6 text-center max-w-sm mx-auto select-none bg-slate-50 dark:bg-[#070913] [.omarvio-oled_&]:bg-black animate-fadeIn"
        >
          <div className="w-14 h-14 rounded-3xl bg-white dark:bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-cyan-600 dark:text-cyan-400 mb-3.5 shadow-lg">
            <Zap className="w-7 h-7" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 truncate max-w-xs">
            {url
              ? new URL(url.startsWith('http') ? url : `https://${url}`).hostname
              : tx('Dormant Tab', 'ডরম্যান্ট ট্যাব')}
          </h3>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold mb-3">
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{tx('Sleeping Mode Active · 0MB RAM', 'স্লিপিং মোড সক্রিয় · ০MB র‍্যাম')}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
            {tx(
              'Back-forward cache (bfcache) has been cleared to save RAM and prevent crashes. Tap below to restore immediately.',
              'র‍্যাম বাঁচাতে এবং অ্যাপ ক্র্যাশ রোধ করতে ব্যাক-ফরোয়ার্ড ক্যাশ (bfcache) খালি করা হয়েছে। ট্যাপ করলেই তাৎক্ষণিকভাবে চালু হবে।'
            )}
          </p>
          <button
            type="button"
            aria-label={`Wake sleeping tab ${activeAnnouncedTitle}`}
            onClick={() => {
              onWakeTab?.();
              if (onToast) {
                onToast(moduleTx('Restoring tab memory...', 'ট্যাব মেমোরি রিস্টোর করা হচ্ছে...'));
              }
              setIsOptimisticNavigating(true);
              onLoadStartRef.current?.();
              setActiveFrameSrc(getProcessedSrc(url));
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
          >
            <span>{tx('Wake Tab', 'ট্যাব সক্রিয় করুন')}</span>
          </button>
        </div>
      ) : (
        <>
          {showReaderOverlay && (
            <div
              role="region"
              aria-label={`Smart Reader Mode: ${readerArticle?.title || activeAnnouncedTitle}`}
              className="flex-1 w-full h-full overflow-hidden"
            >
              <SmartReaderView
                title={readerArticle?.title || url}
                url={readerArticle?.url || url}
                content={readerArticle?.content || ''}
                isLoading={isReaderLoading}
                autoStartListen={autoStartListen}
                initialTranslateLang={translateLang}
                onBackToOriginal={() => {
                  setIsReaderModeActive(false);
                  if (isReadingMode) {
                    onToggleReadingMode?.(false);
                  }
                }}
                onShare={onShare}
                onToast={onToast || (() => {})}
              />
            </div>
          )}

          {!showReaderOverlay && isSearchResultsUrl && (
            <SearchResultsView
              query={extractSearchQuery(url)}
              initialEngine={extractSearchEngine(url)}
              onNavigate={(targetUrl) => {
                if (targetUrl.startsWith('search:omarvio:')) {
                  onUrlChange(targetUrl);
                  return;
                }
                if (isAndroidNativeShell()) {
                  if (navigateWebViewUrl(targetUrl, { replace: true })) return;
                }
                if (isDesktopNativeShell()) {
                  if (navigateWebViewUrl(targetUrl, { replace: true })) return;
                }
                onUrlChange(targetUrl);
              }}
              onOpenReaderMode={(title, u, content) => {
                setReaderArticle({ title, url: u, content });
                setIsReaderModeActive(true);
              }}
              onShare={onShare}
            />
          )}

          {!showReaderOverlay && !isSearchResultsUrl && blockedNotice && (
            <div
              role="alert"
              aria-label="Blocked unsafe URL notice"
              className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto select-none"
            >
              <div className="w-14 h-14 rounded-3xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4 shadow-lg">
                <ShieldCheck className="w-7 h-7" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">
                {blockedNotice.blockedBy === 'malware'
                  ? tx('Malware & Phishing Shield Active', 'ম্যালওয়্যার ও ফিশিং শিল্ড সক্রিয়')
                  : blockedNotice.blockedBy === 'ad'
                  ? tx('Ads Filtering Middleware Active', 'অ্যাডস ফিল্টারিং মিডলওয়্যার সক্রিয়')
                  : tx('Aggressive Tracker Blocking Active', 'অ্যাগ্রেসিভ ট্র্যাকার ব্লকিং সক্রিয়')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
                {blockedNotice.blockedBy === 'malware'
                  ? tx(
                      'OMARVIO security filter blocked this dangerous phishing or malware domain before it could open.',
                      'ওমারভিও সিকিউরিটি ফিল্টার এই ক্ষতিকর ফিশিং বা ম্যালওয়্যার ডোমেইনটি ওপেন হওয়ার আগেই ব্লক করেছে।'
                    )
                  : blockedNotice.blockedBy === 'ad'
                  ? tx(
                      'OMARVIO adblocker middleware blocked this advertising domain before it loaded in the frame.',
                      'ওমারভিও অ্যাডব্লকার মিডলওয়্যার এই বিজ্ঞাপনী ডোমেইনটি ব্রাউজার ফ্রেমে লোড হওয়ার আগেই ব্লক করেছে।'
                    )
                  : tx(
                      'OMARVIO privacy middleware intercepted this tracker and telemetry request before it reached the frame.',
                      'ওমারভিও প্রাইভেসি মিডলওয়্যার এই ট্র্যাকার ও টেলিমেট্রি রিকোয়েস্টটি ব্রাউজার ফ্রেমে পৌঁছানোর আগেই আটকে দিয়েছে।'
                    )}
              </p>
              <div className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-cyan-700 dark:text-cyan-300 break-all mb-4">
                {blockedNotice.url}
              </div>
              <button
                type="button"
                onClick={() => onUrlChange('')}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
              >
                <span>{tx('Return to Home Screen', 'হোম স্ক্রিনে ফিরে যান')}</span>
              </button>
            </div>
          )}

          {!showReaderOverlay && !isSearchResultsUrl && !blockedNotice && httpsWarning && (
            <div
              role="alertdialog"
              aria-label="HTTPS-Only mode security warning"
              className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto select-none animate-fadeIn"
            >
              <div className="w-14 h-14 rounded-3xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-500/50 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-4 shadow-lg">
                <Lock className="w-7 h-7" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-amber-900 dark:text-amber-100 mb-1">
                {tx('HTTPS-Only Mode Warning', 'HTTPS-Only মোড সতর্কবার্তা')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mb-3 leading-relaxed">
                {tx(
                  'This site does not support secure HTTPS encryption. Data sent over plain HTTP is unencrypted.',
                  'এই সাইটটি নিরাপদ HTTPS এনক্রিপশন সমর্থন করে না। সাধারণ HTTP সংযোগে ডেটা এনক্রিপ্টেড থাকে না।'
                )}
              </p>
              <div className="w-full px-3 py-2 rounded-xl bg-amber-50 dark:bg-slate-900 border border-amber-200 dark:border-amber-500/30 text-[11px] font-mono text-amber-800 dark:text-amber-300 break-all mb-4">
                {httpsWarning.httpUrl}
              </div>
              <div className="w-full flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setHttpsWarning(null);
                    onUrlChange('');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{tx('Go Back to Safety', 'নিরাপদে ফিরে যান')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetHttp = httpsWarning.httpUrl;
                    allowHttpHostOnce(httpsWarning.host || targetHttp);
                    setHttpsWarning(null);
                    setHasError(false);
                    setIsOptimisticNavigating(true);
                    onLoadStartRef.current?.();
                    const bypassSrc = getProcessedSrc(targetHttp, true, true);
                    setActiveFrameSrc(bypassSrc);
                    if (iframeRef.current) {
                      iframeRef.current.src = bypassSrc;
                    }
                    if (onToast) {
                      onToast(
                        moduleTx(
                          'Temporarily entering via insecure HTTP connection',
                          'সাময়িকভাবে HTTP সংযোগে প্রবেশ করা হচ্ছে'
                        )
                      );
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>{tx('Continue to HTTP Site Anyway', 'তবুও HTTP সাইটে প্রবেশ করুন')}</span>
                </button>
              </div>
            </div>
          )}

          {!showReaderOverlay && !isSearchResultsUrl && !blockedNotice && !httpsWarning && hasError && (
            <div
              role="region"
              aria-label="Connection shield and recovery options"
              className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto select-none"
            >
              <div className="w-14 h-14 rounded-3xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-500/40 flex items-center justify-center text-cyan-600 dark:text-cyan-400 mb-4 shadow-lg">
                <ShieldCheck className="w-7 h-7" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">
                {tx('OMARVIO Connection Shield', 'ওমারভিও কানেকশন শিল্ড')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
                {tx(
                  'This website restricts embedded web previews via X-Frame-Options. Open it directly in your browser tab or install our Native Android APK / Desktop App for full unblocked viewing with all 28 shields.',
                  'এই সাইটটি ওয়েব প্রিভিউ ফ্রেম (X-Frame-Options) সীমিত করেছে। সরাসরি নতুন ট্যাবে খুলুন অথবা ২৮টি শিল্ডসহ সম্পূর্ণ আনব্লকড ব্রাউজিংয়ের জন্য নেটিভ Android APK / Desktop অ্যাপ ব্যবহার করুন।'
                )}
              </p>

              <div className="w-full flex flex-col gap-2.5 mb-4">
                <a
                  href={url.startsWith('http') ? url : `https://${url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95 touch-manipulation"
                >
                  <Zap className="w-4 h-4" />
                  <span>{tx('Open Directly in Browser', 'সরাসরি ব্রাউজারে খুলুন')}</span>
                </a>

                <a
                  href={OMARVIO_PUBLIC_APK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95 touch-manipulation"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{tx('Get Native Android APK (No Frame Limits)', 'নেটিভ Android APK নিন (কোনো ফ্রেম লিমিট নেই)')}</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    if (onToggleReadingMode) {
                      onToggleReadingMode(true);
                    } else {
                      setIsReaderModeActive(true);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-cyan-300 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <BookOpen className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span>{tx('Read in OMARVIO Clean Reader', 'ওমারভিও ক্লিন রিডার মোডে পড়ুন')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHasError(false);
                    onLoadStartRef.current?.();
                    if (iframeRef.current) iframeRef.current.src = getProcessedSrc(url);
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('refresh')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Live Webpage Iframe kept mounted cleanly so toggling Reading Mode back is instant */}
          {!isSearchResultsUrl && !blockedNotice && !httpsWarning && !hasError && (
            <div
              className={`relative w-full h-full overflow-hidden bg-white dark:bg-[#070913] [.omarvio-oled_&]:bg-black flex-col ${
                showReaderOverlay ? 'hidden' : 'flex'
              }`}
            >
              <div
                ref={viewportWrapperRef}
                onTouchStart={(e) => {
                  if (!isDesktopMode || e.touches.length !== 2) return;
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const dist = Math.hypot(dx, dy);
                  if (dist > 10) {
                    pinchStateRef.current = { initialDistance: dist, initialZoom: desktopZoomFactor };
                  }
                }}
                onTouchMove={(e) => {
                  if (!isDesktopMode || e.touches.length !== 2 || !pinchStateRef.current) return;
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const dist = Math.hypot(dx, dy);
                  if (dist > 10) {
                    updateDesktopZoom(pinchStateRef.current.initialZoom * (dist / pinchStateRef.current.initialDistance));
                  }
                }}
                onTouchEnd={(e) => {
                  if (e.touches.length < 2) {
                    pinchStateRef.current = null;
                  }
                }}
                onWheel={(e) => {
                  if (!isDesktopMode || (!e.ctrlKey && !e.metaKey)) return;
                  e.preventDefault();
                  const step = e.deltaY < 0 ? 1.08 : 0.92;
                  updateDesktopZoom(desktopZoomFactor * step);
                }}
                className={`flex-1 w-full h-full relative bg-white dark:bg-[#070913] [.omarvio-oled_&]:bg-black overscroll-contain touch-manipulation ${
                  isDesktopMode ? 'overflow-auto' : 'overflow-hidden'
                }`}
                style={{
                  touchAction: 'manipulation',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                <div
                  style={
                    isDesktopMode
                      ? {
                          width: `${Math.round(1280 * effectiveDesktopScale)}px`,
                          height: `${Math.max(viewportSize.height, 320)}px`,
                          margin:
                            Math.round(1280 * effectiveDesktopScale) < viewportSize.width
                              ? '0 auto'
                              : undefined,
                          position: 'relative',
                        }
                      : { width: '100%', height: '100%' }
                  }
                >
                  <iframe
                    ref={iframeRef}
                    key={tabId}
                    src={activeFrameSrc}
                    title={activeAnnouncedTitle ? `${activeAnnouncedTitle} — Omarvio Sandboxed Viewport` : 'Omarvio Sandboxed Viewport'}
                    aria-label={activeAnnouncedTitle ? `Webpage content for ${activeAnnouncedTitle}` : 'Webpage content'}
                    referrerPolicy={extendedShields.stripReferrer ? 'no-referrer' : 'strict-origin-when-cross-origin'}
                    sandbox={[
                      ...(getSiteControlForHost(url, {
                        blockTrackers: privacySettings.aggressiveTrackerBlocking,
                        fingerprintResist: extendedShields.fingerprintShield,
                      }).allowJavaScript
                        ? ['allow-scripts']
                        : []),
                      'allow-same-origin',
                      'allow-forms',
                      ...(!getSiteControlForHost(url, {
                        blockTrackers: privacySettings.aggressiveTrackerBlocking,
                        fingerprintResist: extendedShields.fingerprintShield,
                      }).blockPopups
                        ? ['allow-popups']
                        : []),
                      'allow-modals',
                      'allow-presentation',
                      'allow-downloads',
                    ].join(' ')}
                    allow="fullscreen; autoplay; encrypted-media; picture-in-picture; camera; microphone; geolocation; clipboard-write"
                    onLoad={handleIframeLoad}
                    onError={handleIframeError}
                    style={
                      isDesktopMode
                        ? {
                            width: '1280px',
                            height: `${Math.max(320, Math.round(viewportSize.height / effectiveDesktopScale))}px`,
                            transform: `scale(${effectiveDesktopScale})`,
                            transformOrigin: 'top left',
                            touchAction: 'manipulation',
                            WebkitOverflowScrolling: 'touch',
                            backgroundColor: themeMode === 'light' ? '#ffffff' : themeMode === 'oled' ? '#000000' : '#070913',
                            colorScheme: themeMode === 'light' ? 'light' : 'dark',
                          }
                        : {
                            width: '100%',
                            height: '100%',
                            touchAction: 'manipulation',
                            WebkitOverflowScrolling: 'touch',
                            backgroundColor: themeMode === 'light' ? '#ffffff' : themeMode === 'oled' ? '#000000' : '#070913',
                            colorScheme: themeMode === 'light' ? 'light' : 'dark',
                          }
                    }
                    className="border-none w-full h-full block bg-white dark:bg-[#070913] [.omarvio-oled_&]:bg-black"
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
