package com.omarvio.browser

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader

/**
 * OMARVIO BROWSER - Native Chromium WebView Client
 * Delivers 0ms direct network loading, granular ad & tracker interception,
 * offline bundled UI asset serving via WebViewAssetLoader,
 * HTTPS-Only upgrade + explicit TLS warning screen, redirect unwrapping,
 * cosmetic ad suppression, Focus Mode CSS, Chameleon spoofing, and containment.
 */
class OmarVioWebViewClient(
    private val context: Context,
    private val onPageTitleChanged: (String) -> Unit,
    private val onUrlChanged: (String) -> Unit,
    private val onLoadingStateChanged: (Boolean) -> Unit,
    private val onBackNavigationChanged: ((canGoBack: Boolean, canGoForward: Boolean) -> Unit)? = null,
    private val onHttpsOnlyWarning: ((httpUrl: String, httpsUrl: String, reason: String) -> Unit)? = null,
    private val isDesktopModeProvider: () -> Boolean = { false },
    private val tabIdProvider: () -> String = { "active" },
    private val assetLoader: WebViewAssetLoader? = null,
    private val harmonizeWebPageProvider: () -> Boolean = { true },
    private val desktopZoomPercentProvider: () -> Int = { 100 },
    private val onRenderProcessCrashed: ((view: WebView?, didCrash: Boolean) -> Unit)? = null
) : WebViewClient() {

    companion object {
        private val HEAVY_ASSET_REGEX = Regex("\\.(png|jpe?g|gif|webp|avif|bmp|mp4|webm|m4v|mov|m3u8|mpd|mp3|ogg)(\\?|#|$)")

        fun injectLiveThemeAndShields(
            view: WebView?,
            url: String?,
            harmonizeWebPage: Boolean = true
        ) {
            if (view == null) return
            val lowerUrl = (url ?: view.url ?: "").lowercase()
            val isInternalHub = lowerUrl.contains("appassets.androidplatform.net") ||
                lowerUrl.contains("omarvio-browser.pages.dev")
            val activeTheme = AdBlockEngine.normalizeThemeMode(AdBlockEngine.themeMode)

            val pageHost = try {
                Uri.parse(url ?: view.url ?: "").host?.lowercase().orEmpty()
            } catch (_: Exception) { "" }
            val combinedAdAndFocusCss = buildString {
                append(AdBlockEngine.cosmeticSuppressionCss(pageHost))
                append(" ")
                append(AdBlockEngine.buildFocusCss())
                if (AdBlockEngine.nightFilterEnabled) {
                    val alpha = (AdBlockEngine.nightWarmth.coerceIn(10, 80) / 100f) * 0.45f
                    append(" html::after { content: ''; position: fixed; inset: 0; pointer-events: none; z-index: 2147483646; background: rgba(255, 162, 60, $alpha); mix-blend-mode: multiply; } ")
                }
            }.trim()

            val themeCss = if (isInternalHub || !AdBlockEngine.shouldAllowForceDarkForUrl(url ?: view.url)) {
                ""
            } else {
                AdBlockEngine.buildThemeCss(activeTheme, harmonizePage = harmonizeWebPage)
            }

            val escapedAdCss = org.json.JSONObject.quote(combinedAdAndFocusCss)
            val escapedThemeCss = org.json.JSONObject.quote(themeCss)
            val safeThemeModeJson = org.json.JSONObject.quote(activeTheme)
            val isHubLiteral = if (isInternalHub) "true" else "false"

            // Skip Canvas/hardware spoofing on streaming/auth sites or when disabled per-site
            val siteCtrl = AdBlockEngine.getSiteControlForHost(url ?: view.url ?: "")
            val fpEffective = AdBlockEngine.chameleonEnabled && siteCtrl.fingerprintResist && !AdBlockEngine.shouldBypassChameleon(url ?: view.url)
            val chameleonBlock = if (fpEffective) {
                AdBlockEngine.CHAMELEON_ANTI_FINGERPRINT_JS
            } else ""
            val runtimeShieldsBlock = AdBlockEngine.buildRuntimeShieldsJs(url ?: view.url ?: "")
            val fpOverrideFlag = if (fpEffective) "true" else "false"
            val isYouTube = (lowerUrl.contains("youtube.com") || lowerUrl.contains("youtu.be")) &&
                !lowerUrl.contains("studio.youtube.com")
            // Inject YouTube ad-slot JSON sanitizer + fast skip-button clicker + safe .ad-showing muter (never mutates video.currentTime, preserving SSAP playback stability)
            val autoSkipBlock = if (AdBlockEngine.adBlockEnabled && AdBlockEngine.easyListEnabled && siteCtrl.blockTrackers && isYouTube) {
                """
                ${AdBlockEngine.YOUTUBE_AD_SHIELD_JS}
                if (!window.__omarvioAdSkipInstalled) {
                    window.__omarvioAdSkipInstalled = true;
                    window.__omarvioSavedMuteState = null;
                    setInterval(function() {
                        if (window.__omarvioIsActuallyHidden ? window.__omarvioIsActuallyHidden() : document.hidden) return;
                        try {
                            var player = document.querySelector('.html5-video-player');
                            if (!player) return;
                            var adActive = player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting');
                            var video = player.querySelector('video.html5-main-video, video');
                            if (adActive) {
                                var skipSelectors = [
                                    '.ytp-ad-skip-button',
                                    '.ytp-ad-skip-button-modern',
                                    '.ytp-skip-ad-button',
                                    '.ytp-ad-skip-button-text',
                                    '.ytp-ad-skip-button-slot button',
                                    'button[id^="skip-button"]',
                                    'button[aria-label*="Skip ad" i]',
                                    '.ytp-ad-overlay-close-button'
                                ];
                                for (var i = 0; i < skipSelectors.length; i++) {
                                    var btn = player.querySelector(skipSelectors[i]) || document.querySelector(skipSelectors[i]);
                                    if (btn && btn.offsetParent !== null && typeof btn.click === 'function') {
                                        btn.click();
                                    }
                                }
                                if (video) {
                                    if (window.__omarvioSavedMuteState === null) {
                                        window.__omarvioSavedMuteState = Boolean(video.muted);
                                    }
                                    if (!video.muted) video.muted = true;
                                }
                            } else if (video && window.__omarvioSavedMuteState !== null) {
                                video.muted = Boolean(window.__omarvioSavedMuteState);
                                window.__omarvioSavedMuteState = null;
                            }
                        } catch(e) {}
                    }, 2000);
                }
                """.trimIndent()
            } else ""

            val shieldInject = """
                (function() {
                    try {
                        var themeMode = $safeThemeModeJson;
                        var isInternalHub = $isHubLiteral;
                        var themeCss = $escapedThemeCss;
                        var rootEl = document.documentElement;
                        if (rootEl) {
                            var isDark = (themeMode === 'dark' || themeMode === 'oled');
                            var prevTheme = rootEl.dataset.omarvioLastTheme || '';
                            if (prevTheme && prevTheme !== themeMode && !rootEl.classList.contains('omarvio-energy-saver')) {
                                rootEl.classList.add('omarvio-theme-transitioning');
                                clearTimeout(window.__omarvioThemeFadeTimer);
                                window.__omarvioThemeFadeTimer = setTimeout(function() {
                                    rootEl.classList.remove('omarvio-theme-transitioning');
                                }, 320);
                            }
                            rootEl.dataset.omarvioLastTheme = themeMode;
                            if (isInternalHub || themeCss) {
                                rootEl.style.colorScheme = isDark ? 'dark' : 'light';
                            } else {
                                rootEl.style.removeProperty('color-scheme');
                            }
                            if (isInternalHub) {
                                try {
                                    localStorage.setItem('omarvio_theme_mode', themeMode);
                                    localStorage.setItem('omarvio_oled_dark', String(themeMode === 'oled'));
                                } catch(e) {}
                                rootEl.classList.toggle('dark', isDark);
                                rootEl.classList.toggle('omarvio-oled', themeMode === 'oled');
                                rootEl.dataset.theme = themeMode;
                            }
                        }
                        var fadeRule = themeCss ? ' html.omarvio-theme-transitioning, html.omarvio-theme-transitioning body { transition: background-color 280ms cubic-bezier(0.4, 0, 0.2, 1), color 280ms cubic-bezier(0.4, 0, 0.2, 1) !important; }' : '';
                        var fullThemeCss = themeCss + fadeRule;
                        var themeStyle = document.getElementById('omarvio-theme-style');
                        if (!isInternalHub && document.head && fullThemeCss) {
                            if (!themeStyle) {
                                themeStyle = document.createElement('style');
                                themeStyle.id = 'omarvio-theme-style';
                                document.head.appendChild(themeStyle);
                            }
                            if (themeStyle.textContent !== fullThemeCss) {
                                themeStyle.textContent = fullThemeCss;
                            }
                        } else if (themeStyle && themeStyle.parentNode) {
                            themeStyle.parentNode.removeChild(themeStyle);
                        }

                        var adCss = $escapedAdCss;
                        var adStyle = document.getElementById('omarvio-adblock-css');
                        if (document.head && adCss) {
                            if (!adStyle) {
                                adStyle = document.createElement('style');
                                adStyle.id = 'omarvio-adblock-css';
                                document.head.appendChild(adStyle);
                            }
                            if (adStyle.textContent !== adCss) {
                                adStyle.textContent = adCss;
                            }
                        } else if (adStyle && adStyle.parentNode) {
                            adStyle.parentNode.removeChild(adStyle);
                        }

                        var darkPref = (themeMode === 'dark' || themeMode === 'oled');
                        var prevSchemeDark = window.__omarvioIsDarkTheme;
                        window.__omarvioIsDarkTheme = darkPref;
                        if (window.matchMedia && !window.__omarvioMatchMediaPatched) {
                            window.__omarvioMatchMediaPatched = true;
                            window.__omarvioColorSchemeListeners = [];
                            var origMatchMedia = window.matchMedia.bind(window);
                            var addUniqueSchemeListener = function(wantsDark, cb, mql) {
                                if (typeof cb !== 'function') return;
                                var arr = window.__omarvioColorSchemeListeners;
                                for (var idx = 0; idx < arr.length; idx++) {
                                    if (arr[idx].cb === cb && arr[idx].q === wantsDark) return;
                                }
                                if (arr.length > 64) arr.shift();
                                arr.push({ q: wantsDark, cb: cb, mql: mql });
                            };
                            window.matchMedia = function(q) {
                                var ql = (q || '').toLowerCase();
                                if (ql.indexOf('prefers-color-scheme') !== -1) {
                                    var wantsDark = ql.indexOf('dark') !== -1;
                                    var mql = {
                                        media: q,
                                        get matches() { return wantsDark ? !!window.__omarvioIsDarkTheme : !window.__omarvioIsDarkTheme; },
                                        onchange: null,
                                        addListener: function(cb) { addUniqueSchemeListener(wantsDark, cb, mql); },
                                        removeListener: function(cb) { window.__omarvioColorSchemeListeners = window.__omarvioColorSchemeListeners.filter(function(x){ return x.cb !== cb; }); },
                                        addEventListener: function(t, cb) { if (t === 'change') addUniqueSchemeListener(wantsDark, cb, mql); },
                                        removeEventListener: function(t, cb) { if (t === 'change') window.__omarvioColorSchemeListeners = window.__omarvioColorSchemeListeners.filter(function(x){ return x.cb !== cb; }); },
                                        dispatchEvent: function() { return true; }
                                    };
                                    return mql;
                                }
                                return origMatchMedia(q);
                            };
                        }
                        if (prevSchemeDark !== undefined && prevSchemeDark !== darkPref && Array.isArray(window.__omarvioColorSchemeListeners)) {
                            window.__omarvioColorSchemeListeners.forEach(function(item) {
                                try {
                                    var matched = item.q ? darkPref : !darkPref;
                                    var ev = { matches: matched, media: item.mql.media };
                                    if (typeof item.cb === 'function') item.cb(ev);
                                    if (typeof item.mql.onchange === 'function') item.mql.onchange(ev);
                                } catch(e) {}
                            });
                        }

                        if (!window.__omarvioBgMediaInstalled) {
                            window.__omarvioBgMediaInstalled = true;
                            window.__omarvioMediaPlaying = false;
                            window.__omarvioHadMedia = false;
                            window.__omarvioLastPlayingAt = 0;
                            window.__omarvioUserPaused = false;
                            window.__omarvioLastUserTouchAt = 0;
                            var isMediaSite = /(?:^|\.)(youtube\.com|youtu\.be|music\.youtube\.com|vimeo\.com|soundcloud\.com|twitch\.tv|facebook\.com|fb\.watch|spotify\.com)$/i.test(location.hostname || '');
                            var isInMediaGrace = function() {
                                return Boolean(window.__omarvioMediaPlaying) ||
                                    (isMediaSite && Boolean(window.__omarvioHadMedia) && !window.__omarvioUserPaused &&
                                        (Date.now() - (window.__omarvioLastPlayingAt || 0)) < 15000);
                            };
                            var origHiddenDesc = null;
                            var origVisDesc = null;
                            try {
                                origHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden') || Object.getOwnPropertyDescriptor(document, 'hidden');
                                origVisDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState') || Object.getOwnPropertyDescriptor(document, 'visibilityState');
                            } catch(e) {}
                            var isActuallyHidden = function() {
                                try {
                                    if (origHiddenDesc && origHiddenDesc.get) {
                                        return !!origHiddenDesc.get.call(document);
                                    }
                                    if (origVisDesc && origVisDesc.get) {
                                        return origVisDesc.get.call(document) !== 'visible';
                                    }
                                } catch(e) {}
                                return false;
                            };
                            window.__omarvioIsActuallyHidden = isActuallyHidden;

                            var markUserInteraction = function() {
                                window.__omarvioLastUserTouchAt = Date.now();
                            };
                            window.addEventListener('pointerdown', markUserInteraction, true);
                            window.addEventListener('touchstart', markUserInteraction, true);
                            window.addEventListener('keydown', markUserInteraction, true);

                            var installDocVisSpoof = function() {
                                if (window.__omarvioVisSpoofed) return;
                                window.__omarvioVisSpoofed = true;
                                try {
                                    Object.defineProperty(document, 'hidden', {
                                        configurable: true,
                                        get: function() {
                                            if (isInMediaGrace()) return false;
                                            return isActuallyHidden();
                                        }
                                    });
                                    Object.defineProperty(document, 'webkitHidden', {
                                        configurable: true,
                                        get: function() {
                                            if (isInMediaGrace()) return false;
                                            return isActuallyHidden();
                                        }
                                    });
                                    Object.defineProperty(document, 'visibilityState', {
                                        configurable: true,
                                        get: function() {
                                            if (isInMediaGrace()) return 'visible';
                                            return (origVisDesc && origVisDesc.get) ? origVisDesc.get.call(document) : 'visible';
                                        }
                                    });
                                    Object.defineProperty(document, 'webkitVisibilityState', {
                                        configurable: true,
                                        get: function() {
                                            if (isInMediaGrace()) return 'visible';
                                            return (origVisDesc && origVisDesc.get) ? origVisDesc.get.call(document) : 'visible';
                                        }
                                    });
                                    var origHasFocus = document.hasFocus ? document.hasFocus.bind(document) : null;
                                    document.hasFocus = function() {
                                        if (isInMediaGrace()) return true;
                                        return origHasFocus ? origHasFocus() : true;
                                    };
                                } catch(e) {}
                                ['visibilitychange', 'webkitvisibilitychange', 'pagehide', 'freeze', 'blur'].forEach(function(evtType) {
                                    document.addEventListener(evtType, function(ev) {
                                        if (isInMediaGrace()) {
                                            ev.stopImmediatePropagation();
                                        }
                                    }, true);
                                    window.addEventListener(evtType, function(ev) {
                                        if (isInMediaGrace()) {
                                            ev.stopImmediatePropagation();
                                        }
                                    }, true);
                                });
                            };
                            if (isMediaSite) {
                                installDocVisSpoof();
                            }
                            var pickActiveMediaEl = function() {
                                var list = Array.prototype.slice.call(document.querySelectorAll('video,audio'));
                                return list.find(function(x){ return !x.paused && !x.ended; })
                                    || list.find(function(x){ return (x.currentSrc || x.src || x.readyState > 0) && !x.ended; })
                                    || list[0]
                                    || null;
                            };
                            var clickFirstVisible = function(selectors) {
                                for (var si = 0; si < selectors.length; si++) {
                                    var list = document.querySelectorAll(selectors[si]);
                                    for (var j = 0; j < list.length; j++) {
                                        var el = list[j];
                                        if (el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && typeof el.click === 'function') {
                                            el.click();
                                            return true;
                                        }
                                    }
                                }
                                return false;
                            };
                            window.__omarvioMediaNext = function() {
                                try {
                                    var player = document.querySelector('#movie_player, .html5-video-player');
                                    if (player && typeof player.nextVideo === 'function') {
                                        player.nextVideo();
                                        return true;
                                    }
                                    if (clickFirstVisible([
                                        '.ytp-next-button',
                                        'button[aria-label*="Next video" i]',
                                        'button[aria-label*="Next track" i]',
                                        'button[aria-label*="Next" i]',
                                        '.icon-button[aria-label*="Next" i]',
                                        '[data-testid*="next" i]'
                                    ])) return true;
                                    var upNextLink = document.querySelector(
                                        'ytm-playlist-panel-video-renderer[selected] + ytm-playlist-panel-video-renderer a[href*="/watch"], ' +
                                        'ytm-compact-autoplay-renderer a[href*="/watch"], ' +
                                        '.ytm-autonav-bar a[href*="/watch"], ' +
                                        'ytd-compact-video-renderer a#thumbnail[href*="/watch"]'
                                    );
                                    if (upNextLink && typeof upNextLink.click === 'function') {
                                        upNextLink.click();
                                        return true;
                                    }
                                } catch(e) {}
                                return false;
                            };
                            window.__omarvioMediaPrev = function() {
                                try {
                                    var player = document.querySelector('#movie_player, .html5-video-player');
                                    if (player && typeof player.previousVideo === 'function') {
                                        player.previousVideo();
                                        return true;
                                    }
                                    var m = pickActiveMediaEl();
                                    if (m && m.currentTime > 4) {
                                        m.currentTime = 0;
                                        return true;
                                    }
                                    if (clickFirstVisible([
                                        '.ytp-prev-button',
                                        'button[aria-label*="Previous video" i]',
                                        'button[aria-label*="Previous track" i]',
                                        'button[aria-label*="Previous" i]',
                                        '.icon-button[aria-label*="Previous" i]',
                                        '[data-testid*="prev" i]'
                                    ])) return true;
                                    try { history.back(); } catch(e) {}
                                } catch(e) {}
                                return false;
                            };
                            window.__omarvioResumeTimers = window.__omarvioResumeTimers || [];
                            window.__omarvioClearResumeTimers = function() {
                                try {
                                    while (window.__omarvioResumeTimers.length) {
                                        clearTimeout(window.__omarvioResumeTimers.pop());
                                    }
                                } catch(e) {}
                            };
                            window.__omarvioCollectMediaEls = function() {
                                var found = [];
                                try {
                                    var mainList = document.querySelectorAll('video, audio');
                                    for (var i = 0; i < mainList.length; i++) found.push(mainList[i]);
                                    var frames = document.querySelectorAll('iframe');
                                    for (var fi = 0; fi < frames.length; fi++) {
                                        try {
                                            var fDoc = frames[fi].contentDocument;
                                            if (fDoc) {
                                                var sub = fDoc.querySelectorAll('video, audio');
                                                for (var si = 0; si < sub.length; si++) found.push(sub[si]);
                                            }
                                        } catch(e) {}
                                    }
                                } catch(e) {}
                                return found;
                            };
                            window.__omarvioForceStopAllMedia = function() {
                                try {
                                    if (window.__omarvioClearResumeTimers) window.__omarvioClearResumeTimers();
                                    var now = Date.now();
                                    window.__omarvioStoppedByCommandAt = now;
                                    window.__omarvioLastUserTouchAt = now;
                                    window.__omarvioUserPaused = true;
                                    window.__omarvioMediaPlaying = false;
                                    window.__omarvioHadMedia = false;
                                    window.__omarvioLastMediaKey = '';
                                    var yt = document.getElementById('movie_player');
                                    if (yt) {
                                        try { if (typeof yt.pauseVideo === 'function') yt.pauseVideo(); } catch(e) {}
                                        try { if (typeof yt.stopVideo === 'function') yt.stopVideo(); } catch(e) {}
                                    }
                                    var els = window.__omarvioCollectMediaEls ? window.__omarvioCollectMediaEls() : document.querySelectorAll('video, audio');
                                    for (var i = 0; i < els.length; i++) {
                                        try { els[i].pause(); } catch(e) {}
                                    }
                                    try {
                                        if (window.__omarvioGainCtx && window.__omarvioGainCtx.state === 'running') {
                                            window.__omarvioGainCtx.suspend().catch(function(){});
                                        }
                                    } catch(e) {}
                                    try {
                                        if (navigator.mediaSession) {
                                            navigator.mediaSession.playbackState = 'none';
                                            navigator.mediaSession.metadata = null;
                                        }
                                    } catch(e) {}
                                    if (window.OmarvioMedia && window.OmarvioMedia.onPlaybackState) {
                                        window.OmarvioMedia.onPlaybackState(false, '', '', false);
                                    }
                                } catch(e) {}
                            };
                            var bindMediaSessionControls = function() {
                                try {
                                    if (!navigator.mediaSession) return;
                                    navigator.mediaSession.setActionHandler('stop', function() {
                                        if (window.__omarvioForceStopAllMedia) window.__omarvioForceStopAllMedia();
                                    });
                                    if (window.__omarvioMediaSessionBound) return;
                                    window.__omarvioMediaSessionBound = true;
                                    navigator.mediaSession.setActionHandler('play', function() {
                                        window.__omarvioStoppedByCommandAt = 0;
                                        window.__omarvioUserPaused = false;
                                        var m = pickActiveMediaEl();
                                        if (m) m.play().catch(function(){});
                                    });
                                    navigator.mediaSession.setActionHandler('pause', function() {
                                        if (window.__omarvioClearResumeTimers) window.__omarvioClearResumeTimers();
                                        window.__omarvioLastUserTouchAt = Date.now();
                                        window.__omarvioUserPaused = true;
                                        window.__omarvioMediaPlaying = false;
                                        var m = pickActiveMediaEl();
                                        if (m) m.pause();
                                        var yt = document.getElementById('movie_player');
                                        if (yt && typeof yt.pauseVideo === 'function') { try { yt.pauseVideo(); } catch(e) {} }
                                        try { navigator.mediaSession.playbackState = 'paused'; } catch(e) {}
                                    });
                                    navigator.mediaSession.setActionHandler('nexttrack', function() {
                                        if (window.__omarvioMediaNext) window.__omarvioMediaNext();
                                    });
                                    navigator.mediaSession.setActionHandler('previoustrack', function() {
                                        if (window.__omarvioMediaPrev) window.__omarvioMediaPrev();
                                    });
                                    navigator.mediaSession.setActionHandler('seekto', function(details) {
                                        var m = pickActiveMediaEl();
                                        if (m && details && typeof details.seekTime === 'number' && isFinite(details.seekTime)) {
                                            m.currentTime = Math.max(0, details.seekTime);
                                        }
                                    });
                                } catch(e) {}
                            };
                            var mediaPollTimer = null;
                            var resumeHiddenMediaIfNeeded = function(el) {
                                try {
                                    if (!el || el.ended || window.__omarvioUserPaused) return;
                                    if (window.__omarvioStoppedByCommandAt && (Date.now() - window.__omarvioStoppedByCommandAt) < 2500) return;
                                    if (isActuallyHidden() && el.paused && typeof el.play === 'function') {
                                        el.play().catch(function(){});
                                    }
                                } catch(e) {}
                            };
                            var reportMediaState = function() {
                                try {
                                    var videos = document.getElementsByTagName('video');
                                    var audios = document.getElementsByTagName('audio');
                                    var totalMedia = videos.length + audios.length;
                                    if (totalMedia === 0) {
                                        if (window.__omarvioMediaPlaying) {
                                            window.__omarvioMediaPlaying = false;
                                            if (window.OmarvioMedia && window.OmarvioMedia.onPlaybackState) {
                                                window.OmarvioMedia.onPlaybackState(false, '', '', false);
                                            }
                                        }
                                        if (mediaPollTimer) {
                                            clearInterval(mediaPollTimer);
                                            mediaPollTimer = null;
                                        }
                                        return;
                                    }
                                    var playing = false;
                                    var hasVideo = false;
                                    var primaryMedia = null;
                                    for (var vi = 0; vi < videos.length; vi++) {
                                        var vEl = videos[vi];
                                        if (!primaryMedia && (vEl.currentSrc || vEl.src || vEl.readyState > 0)) primaryMedia = vEl;
                                        if (!vEl.paused && !vEl.ended) {
                                            playing = true;
                                            primaryMedia = vEl;
                                            if (vEl.videoWidth > 0 || vEl.videoHeight > 0 || vEl.readyState >= 1) hasVideo = true;
                                        }
                                    }
                                    if (!playing) {
                                        for (var ai = 0; ai < audios.length; ai++) {
                                            var aEl = audios[ai];
                                            if (!primaryMedia && (aEl.currentSrc || aEl.src || aEl.readyState > 0)) primaryMedia = aEl;
                                            if (!aEl.paused && !aEl.ended) {
                                                playing = true;
                                                primaryMedia = aEl;
                                                break;
                                            }
                                        }
                                    }
                                    var now = Date.now();
                                    if (playing) {
                                        window.__omarvioHadMedia = true;
                                        window.__omarvioLastPlayingAt = now;
                                        window.__omarvioUserPaused = false;
                                    } else if (!window.__omarvioUserPaused && !window.__omarvioStoppedByCommandAt && window.__omarvioHadMedia && primaryMedia && !primaryMedia.ended) {
                                        if (isActuallyHidden()) {
                                            resumeHiddenMediaIfNeeded(primaryMedia);
                                        }
                                        if ((now - (window.__omarvioLastPlayingAt || 0)) < 4000) {
                                            playing = true;
                                            if (primaryMedia.tagName === 'VIDEO') hasVideo = true;
                                        }
                                    }
                                    if (playing) {
                                        installDocVisSpoof();
                                        bindMediaSessionControls();
                                        try { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'playing'; } catch(e) {}
                                        if (!mediaPollTimer) {
                                            mediaPollTimer = setInterval(reportMediaState, 3000);
                                        }
                                    } else {
                                        try {
                                            if (navigator.mediaSession && window.__omarvioHadMedia) {
                                                navigator.mediaSession.playbackState = 'paused';
                                            }
                                        } catch(e) {}
                                        if (mediaPollTimer) {
                                            clearInterval(mediaPollTimer);
                                            mediaPollTimer = null;
                                        }
                                    }
                                    window.__omarvioMediaPlaying = playing;
                                    var meta = navigator.mediaSession && navigator.mediaSession.metadata;
                                    var rawMetaTitle = (meta && meta.title) ? String(meta.title).trim() : '';
                                    var cleanDocTitle = (document.title || '').replace(/\s*-\s*YouTube\s*$/i, '').trim();
                                    var mTitle = rawMetaTitle || cleanDocTitle || 'OMARVIO Media';
                                    var chanText = '';
                                    if (window.__omarvioCachedChanUrl === location.href && window.__omarvioCachedChanText) {
                                        chanText = window.__omarvioCachedChanText;
                                    } else if (!isActuallyHidden()) {
                                        var chanEl = document.querySelector('ytd-channel-name #text, ytm-slim-owner-renderer .slim-owner-channel-name, .ytm-channel-name, [itemprop="author"] [itemprop="name"]');
                                        chanText = chanEl ? String(chanEl.textContent || '').trim() : '';
                                        window.__omarvioCachedChanUrl = location.href;
                                        window.__omarvioCachedChanText = chanText;
                                    }
                                    var cleanHost = String(location.hostname || '').replace(/^(www\.|m\.)/i, '');
                                    var rawMetaArtist = (meta && meta.artist) ? String(meta.artist).trim() : '';
                                    var mArtist = rawMetaArtist || chanText || cleanHost;
                                    var durMs = (primaryMedia && isFinite(primaryMedia.duration) && primaryMedia.duration > 0) ? Math.round(primaryMedia.duration * 1000) : 0;
                                    var posMs = (primaryMedia && isFinite(primaryMedia.currentTime) && primaryMedia.currentTime >= 0) ? Math.round(primaryMedia.currentTime * 1000) : 0;
                                    var vidW = (primaryMedia && primaryMedia.videoWidth > 0) ? primaryMedia.videoWidth : 0;
                                    var vidH = (primaryMedia && primaryMedia.videoHeight > 0) ? primaryMedia.videoHeight : 0;
                                    if (playing && window.OmarvioMedia && window.OmarvioMedia.onMediaMetrics) {
                                        window.OmarvioMedia.onMediaMetrics(posMs, durMs, vidW, vidH);
                                    }
                                    var stateKey = playing + '|' + hasVideo + '|' + mTitle + '|' + mArtist;
                                    if (stateKey !== window.__omarvioLastMediaKey) {
                                        window.__omarvioLastMediaKey = stateKey;
                                        if (window.OmarvioMedia && window.OmarvioMedia.onPlaybackState) {
                                            window.OmarvioMedia.onPlaybackState(playing, String(mTitle || ''), String(mArtist || ''), hasVideo);
                                        }
                                        if (playing && window.OmarvioMedia && window.OmarvioMedia.onMediaMetrics) {
                                            window.OmarvioMedia.onMediaMetrics(posMs, durMs, vidW, vidH);
                                        }
                                    }
                                } catch(e) {}
                            };
                            ['play', 'playing', 'pause', 'waiting', 'stalled', 'ended', 'loadedmetadata', 'seeked'].forEach(function(evtName) {
                                document.addEventListener(evtName, function(ev) {
                                    var tgt = ev && ev.target;
                                    if (evtName === 'play' || evtName === 'playing') {
                                        var recentlyStoppedByCmd = window.__omarvioStoppedByCommandAt && (Date.now() - window.__omarvioStoppedByCommandAt) < 1200;
                                        if (recentlyStoppedByCmd && tgt && typeof tgt.pause === 'function') {
                                            try { tgt.pause(); } catch(e) {}
                                            return;
                                        }
                                        window.__omarvioStoppedByCommandAt = 0;
                                        window.__omarvioUserPaused = false;
                                        window.__omarvioHadMedia = true;
                                        window.__omarvioLastPlayingAt = Date.now();
                                    } else if (evtName === 'ended') {
                                        window.__omarvioHadMedia = false;
                                    } else if (evtName === 'pause') {
                                        var touchedRecently = (Date.now() - (window.__omarvioLastUserTouchAt || 0)) < 2000;
                                        if (touchedRecently || window.__omarvioUserPaused || window.__omarvioStoppedByCommandAt) {
                                            window.__omarvioUserPaused = true;
                                        } else if (tgt && !tgt.ended && isActuallyHidden() && window.__omarvioMediaPlaying) {
                                            if (typeof tgt.play === 'function') {
                                                [80, 260, 700].forEach(function(delayMs) {
                                                    var tid = setTimeout(function() {
                                                        try {
                                                            if (!window.__omarvioUserPaused && !window.__omarvioStoppedByCommandAt && tgt.paused && !tgt.ended && (isActuallyHidden() || window.__omarvioMediaPlaying)) {
                                                                tgt.play().catch(function(){});
                                                            }
                                                        } catch(e) {}
                                                    }, delayMs);
                                                    if (window.__omarvioResumeTimers) window.__omarvioResumeTimers.push(tid);
                                                });
                                            }
                                            return;
                                        }
                                    }
                                    setTimeout(reportMediaState, 80);
                                }, true);
                            });
                            setTimeout(reportMediaState, 300);
                        }

                        $runtimeShieldsBlock
                        if (window.__omarvioShieldCfg) { window.__omarvioShieldCfg.chameleon = $fpOverrideFlag; }
                        $chameleonBlock
                        $autoSkipBlock
                    } catch(e) {}
                })();
            """.trimIndent()
            view.evaluateJavascript(shieldInject, null)
        }

        fun enterPipCinema(view: WebView?) {
            if (view == null) return
            view.evaluateJavascript(
                """
                (function(){
                    try{
                        window.__omarvioPipActive = true;
                        if (typeof window.__omarvioPipScrollX !== 'number') {
                            window.__omarvioPipScrollX = window.scrollX || 0;
                            window.__omarvioPipScrollY = window.scrollY || 0;
                        }
                        var st = document.getElementById('omarvio-pip-style');
                        if (!st) {
                            st = document.createElement('style');
                            st.id = 'omarvio-pip-style';
                            (document.head || document.documentElement).appendChild(st);
                        }
                        st.textContent = [
                            'html,body{margin:0!important;padding:0!important;width:100vw!important;height:100vh!important;max-width:100vw!important;max-height:100vh!important;overflow:hidden!important;background:#000!important;}',
                            'body *:not(.omarvio-pip-ancestor):not(.omarvio-pip-target){visibility:hidden!important;opacity:0!important;pointer-events:none!important;}',
                            '.omarvio-pip-ancestor{position:static!important;inset:auto!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;width:auto!important;height:auto!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;transform:none!important;-webkit-transform:none!important;filter:none!important;-webkit-filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;clip-path:none!important;contain:none!important;will-change:auto!important;overflow:visible!important;background:transparent!important;border:none!important;box-shadow:none!important;opacity:1!important;visibility:visible!important;}',
                            '.omarvio-pip-ancestor::before,.omarvio-pip-ancestor::after{display:none!important;content:none!important;}',
                            '.omarvio-pip-target{position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;inset:0!important;width:100vw!important;height:100vh!important;min-width:100vw!important;min-height:100vh!important;max-width:100vw!important;max-height:100vh!important;margin:0!important;padding:0!important;transform:none!important;-webkit-transform:none!important;object-fit:contain!important;background:#000!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;}'
                        ].join(' ');
                        var applyPipLayout = function() {
                            if (!window.__omarvioPipActive) return;
                            var vids = Array.prototype.slice.call(document.querySelectorAll('video'));
                            var best = vids.find(function(v){ return !v.paused && !v.ended && v.videoWidth > 0; })
                                || vids.find(function(v){ return (v.currentSrc || v.src || v.readyState > 0) && !v.ended; })
                                || vids[0];
                            if (!best) {
                                var frames = Array.prototype.slice.call(document.querySelectorAll('iframe'));
                                best = frames.find(function(f){
                                    var s = (f.src || '').toLowerCase();
                                    return (s.indexOf('youtube') !== -1 || s.indexOf('vimeo') !== -1 || s.indexOf('dailymotion') !== -1 || s.indexOf('facebook') !== -1 || s.indexOf('player') !== -1) && f.offsetWidth > 80;
                                }) || frames.sort(function(a,b){ return (b.offsetWidth * b.offsetHeight) - (a.offsetWidth * a.offsetHeight); })[0];
                            }
                            document.querySelectorAll('.omarvio-pip-target').forEach(function(el){
                                if (el !== best) el.classList.remove('omarvio-pip-target');
                            });
                            document.querySelectorAll('.omarvio-pip-ancestor').forEach(function(el){
                                el.classList.remove('omarvio-pip-ancestor');
                            });
                            if (!best) return;
                            if (typeof best.dataset.omarvioPipOrigStyle === 'undefined') {
                                best.dataset.omarvioPipOrigStyle = best.getAttribute('style') || '';
                            }
                            best.classList.add('omarvio-pip-target');
                            best.style.setProperty('position', 'fixed', 'important');
                            best.style.setProperty('top', '0', 'important');
                            best.style.setProperty('left', '0', 'important');
                            best.style.setProperty('right', '0', 'important');
                            best.style.setProperty('bottom', '0', 'important');
                            best.style.setProperty('width', '100vw', 'important');
                            best.style.setProperty('height', '100vh', 'important');
                            best.style.setProperty('max-width', '100vw', 'important');
                            best.style.setProperty('max-height', '100vh', 'important');
                            best.style.setProperty('transform', 'none', 'important');
                            best.style.setProperty('margin', '0', 'important');
                            best.style.setProperty('object-fit', 'contain', 'important');
                            best.style.setProperty('background', '#000', 'important');
                            var p = best.parentElement;
                            while (p && p !== document.body && p !== document.documentElement) {
                                p.classList.add('omarvio-pip-ancestor');
                                p = p.parentElement;
                            }
                            try { window.scrollTo(0, 0); } catch(e) {}
                        };
                        window.__omarvioApplyPipLayout = applyPipLayout;
                        applyPipLayout();
                        if (!window.__omarvioPipResizeBound) {
                            window.__omarvioPipResizeBound = true;
                            window.addEventListener('resize', function() {
                                if (window.__omarvioPipActive && window.__omarvioApplyPipLayout) {
                                    window.__omarvioApplyPipLayout();
                                }
                            });
                        }
                        [120, 320, 650].forEach(function(ms) {
                            setTimeout(function() { if (window.__omarvioPipActive) applyPipLayout(); }, ms);
                        });
                    }catch(e){}
                })();
                """.trimIndent(),
                null
            )
        }

        fun exitPipCinema(view: WebView?) {
            if (view == null) return
            view.evaluateJavascript(
                """
                (function(){
                    try{
                        window.__omarvioPipActive = false;
                        var st = document.getElementById('omarvio-pip-style');
                        if (st) st.remove();
                        document.querySelectorAll('.omarvio-pip-target').forEach(function(el){
                            el.classList.remove('omarvio-pip-target');
                            if (typeof el.dataset.omarvioPipOrigStyle !== 'undefined') {
                                var orig = el.dataset.omarvioPipOrigStyle;
                                delete el.dataset.omarvioPipOrigStyle;
                                if (orig) el.setAttribute('style', orig);
                                else el.removeAttribute('style');
                            }
                        });
                        document.querySelectorAll('.omarvio-pip-ancestor').forEach(function(el){
                            el.classList.remove('omarvio-pip-ancestor');
                        });
                        if (typeof window.__omarvioPipScrollX === 'number' && typeof window.__omarvioPipScrollY === 'number') {
                            window.scrollTo(window.__omarvioPipScrollX, window.__omarvioPipScrollY);
                        }
                        delete window.__omarvioPipScrollX;
                        delete window.__omarvioPipScrollY;
                        try { window.dispatchEvent(new Event('resize')); } catch(e) {}
                    }catch(e){}
                })();
                """.trimIndent(),
                null
            )
        }

        fun injectViewportAndScaling(view: WebView?, isDesktop: Boolean, desktopZoomPercent: Int = 100) {
            if (view == null) return
            val clampedZoom = desktopZoomPercent.coerceIn(50, 250)
            val viewportScript = if (isDesktop) {
                """
                (function() {
                    try {
                        if (document.fullscreenElement || document.webkitFullscreenElement) return;
                        var zoomPct = $clampedZoom;
                        var targetW = Math.max(480, Math.min(2560, Math.round(1280 * 100 / zoomPct)));
                        var sw = Math.min(window.screen.width || 390, window.innerWidth || 390);
                        var scale = Math.max(0.18, Math.min(2.5, (sw > 0 ? sw : 390) / targetW)).toFixed(3);
                        var vpTag = 'desktop-' + zoomPct;
                        var content = 'width=' + targetW + ', initial-scale=' + scale + ', minimum-scale=0.1, maximum-scale=10.0, user-scalable=yes';
                        var metas = document.querySelectorAll('meta[name="viewport"], meta[name="VIEWPORT"]');
                        if (metas.length > 0) {
                            for (var i = 1; i < metas.length; i++) {
                                if (metas[i].parentNode) metas[i].parentNode.removeChild(metas[i]);
                            }
                            if (metas[0].getAttribute('data-omarvio-vp') !== vpTag) {
                                metas[0].setAttribute('content', content);
                                metas[0].setAttribute('data-omarvio-vp', vpTag);
                            }
                        } else {
                            var head = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
                            if (head) {
                                var m = document.createElement('meta');
                                m.setAttribute('name', 'viewport');
                                m.setAttribute('content', content);
                                m.setAttribute('data-omarvio-vp', vpTag);
                                head.insertBefore(m, head.firstChild);
                            }
                        }
                        var cssHost = document.head || document.documentElement;
                        if (cssHost) {
                            var st = document.getElementById('omarvio-viewport-css');
                            if (!st) {
                                st = document.createElement('style');
                                st.id = 'omarvio-viewport-css';
                                cssHost.appendChild(st);
                            }
                            var desktopCss = 'html, body { min-height: 100% !important; touch-action: manipulation !important; -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; } video:not(.omarvio-pip-target) { max-width: 100%; object-fit: contain; } a, a *, button, button *, input, select, textarea, [role="button"], [role="button"] * { touch-action: manipulation; } button, input[type="button"], input[type="submit"], input[type="reset"] { -webkit-user-select: none; user-select: none; } p, div, span, pre, code, h1, h2, h3, h4, h5, h6, li, blockquote, article, td, th, label, strong, em, input, textarea { -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default; }';
                            if (st.textContent !== desktopCss) st.textContent = desktopCss;
                        }
                    } catch(e) {}
                })();
                """.trimIndent()
            } else {
                """
                (function() {
                    try {
                        if (document.fullscreenElement || document.webkitFullscreenElement) return;
                        var mobileContent = 'width=device-width, initial-scale=1.0, user-scalable=yes';
                        var existingMeta = document.querySelector('meta[name="viewport"], meta[name="VIEWPORT"]');
                        if (!existingMeta) {
                            var head = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
                            if (head) {
                                var m = document.createElement('meta');
                                m.setAttribute('name', 'viewport');
                                m.setAttribute('content', mobileContent);
                                m.setAttribute('data-omarvio-vp', 'mobile');
                                head.insertBefore(m, head.firstChild);
                            }
                        } else if ((existingMeta.getAttribute('data-omarvio-vp') || '').indexOf('desktop') === 0) {
                            existingMeta.setAttribute('content', mobileContent);
                            existingMeta.setAttribute('data-omarvio-vp', 'mobile');
                        }
                        var cssHost = document.head || document.documentElement;
                        if (cssHost) {
                            var st = document.getElementById('omarvio-viewport-css');
                            if (!st) {
                                st = document.createElement('style');
                                st.id = 'omarvio-viewport-css';
                                cssHost.appendChild(st);
                            }
                            var mobileCss = 'html, body { touch-action: manipulation; -webkit-tap-highlight-color: transparent; } video:not(.omarvio-pip-target) { max-width: 100%; object-fit: contain; } a, a *, button, button *, input, select, textarea, [role="button"], [role="button"] * { touch-action: manipulation; } button, input[type="button"], input[type="submit"], input[type="reset"] { -webkit-user-select: none; user-select: none; } p, div, span, pre, code, h1, h2, h3, h4, h5, h6, li, blockquote, article, td, th, label, strong, em, input, textarea { -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default; }';
                            if (st.textContent !== mobileCss) st.textContent = mobileCss;
                        }
                    } catch(e) {}
                })();
                """.trimIndent()
            }
            view.evaluateJavascript(viewportScript, null)
        }
    }

    private val sharedPrefs by lazy {
        context.getSharedPreferences("omarvio_browser_prefs", Context.MODE_PRIVATE)
    }

    @Volatile
    private var lastVisitedUrl: String = ""
    @Volatile
    private var lastVisitedRouteKey: String = ""
    @Volatile
    private var lastVisitedInjectMs: Long = 0L
    @Volatile
    private var lastViewportKey: String = ""
    @Volatile
    private var lastCacheRetryUrl: String = ""
    @Volatile
    private var lastMainFramePageKey: String = ""
    @Volatile
    private var lastMainNavHost: String = ""
    @Volatile
    private var lastMainNavTimeMs: Long = 0L
    @Volatile
    private var currentPageIsHttps: Boolean = false
    @Volatile
    private var lastAutoUpgradedHttpHost: String = ""

    private fun syncPageContextAndCookies(view: WebView?, url: String?) {
        val u = url ?: return
        val host = try { Uri.parse(u).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
        if (host.isNotEmpty()) {
            AdBlockEngine.setTabPageHost(tabIdProvider(), host)
        }
        currentPageIsHttps = u.startsWith("https://", ignoreCase = true)
        if (view != null && (u.startsWith("http://", true) || u.startsWith("https://", true))) {
            val siteCtrl = AdBlockEngine.getSiteControlForHost(u, AdBlockEngine.cookieRejecterEnabled, true)
            val allowEcosystemCookies = !siteCtrl.blockThirdPartyCookies || AdBlockEngine.shouldAllowThirdPartyCookiesForPage(u)
            try {
                android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(view, allowEcosystemCookies)
            } catch (_: Exception) {}
            try {
                // Allow passive mixed media/images on legacy global news/gov/shopping portals while active mixed scripts are still blocked in shouldInterceptRequest
                view.settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            } catch (_: Exception) {}
            // Keep User-Agent aligned with m.* vs www.* hosts so Facebook never lands on m.facebook.com with a Desktop UA
            if (host == "m.facebook.com" || host == "mbasic.facebook.com" || host == "m.youtube.com") {
                val mobileUa = getEffectiveMobileUserAgent(context)
                if (view.settings.userAgentString != mobileUa) {
                    view.settings.userAgentString = mobileUa
                }
            }
        }
    }

    private fun inspectBounceNavigationChain(url: String) {
        val currHost = AdBlockEngine.extractHost(url)
        val currRoot = AdBlockEngine.extractRegistrableDomain(currHost)
        val nowMs = android.os.SystemClock.uptimeMillis()
        val prevHost = lastMainNavHost
        val prevRoot = AdBlockEngine.extractRegistrableDomain(prevHost)
        if (AdBlockEngine.bounceTrackingEvictionEnabled &&
            prevHost.isNotEmpty() &&
            currRoot.isNotEmpty() &&
            prevRoot.isNotEmpty() &&
            prevRoot != currRoot &&
            (nowMs - lastMainNavTimeMs) in 1L..2800L &&
            !AdBlockEngine.shouldAllowThirdPartyCookiesForPage(prevHost) &&
            !AdBlockEngine.isStreamingOrAuthHost(prevHost)
        ) {
            AdBlockEngine.evictBounceTrackerCookiesForHost(prevHost)
            AdBlockEngine.recordExternalBlocked(
                tabIdProvider(),
                prevHost,
                "bounce-redirect",
                "Evicted rapid intermediary bounce cookies ($prevHost -> $currHost)"
            )
        }
        if (currHost.isNotEmpty()) {
            lastMainNavHost = currHost
            lastMainNavTimeMs = nowMs
        }
    }

    override fun shouldInterceptRequest(
        view: WebView?,
        request: WebResourceRequest?
    ): WebResourceResponse? {
        val reqUri = request?.url
        if (reqUri != null && assetLoader != null && reqUri.host == "appassets.androidplatform.net") {
            assetLoader.shouldInterceptRequest(reqUri)?.let { return it }
        }
        val url = reqUri?.toString()
        if (request?.isForMainFrame == true && !url.isNullOrBlank()) {
            currentPageIsHttps = url.startsWith("https://", ignoreCase = true)
            AdBlockEngine.evictBounceTrackerCookiesIfNeeded(url)
            inspectBounceNavigationChain(url)
        }
        if (request?.isForMainFrame != true && !url.isNullOrBlank()) {
            val reqHost = AdBlockEngine.extractHost(url)

            // Block active insecure HTTP subresources (scripts/iframes/workers/objects) on HTTPS pages when HTTPS-Only is enabled
            if (AdBlockEngine.httpsOnlyEnabled &&
                currentPageIsHttps &&
                url.startsWith("http://", ignoreCase = true) &&
                !AdBlockEngine.isHttpAllowedForHost(reqHost) &&
                !AdBlockEngine.isPrivateOrLocalNetworkHost(reqHost) &&
                !AdBlockEngine.isCompatibilityModeEnabled(AdBlockEngine.getTabPageHost(tabIdProvider()))
            ) {
                val secDest = request?.requestHeaders?.get("Sec-Fetch-Dest")?.lowercase()
                    ?: request?.requestHeaders?.get("sec-fetch-dest")?.lowercase()
                    ?: ""
                val lowerPath = url.substringBefore('?').substringBefore('#').lowercase()
                val isActiveMixed = secDest == "script" || secDest == "iframe" || secDest == "worker" ||
                    secDest == "object" || secDest == "embed" || secDest == "style" ||
                    lowerPath.endsWith(".js") || lowerPath.endsWith(".mjs") || lowerPath.endsWith(".css")
                if (isActiveMixed) {
                    AdBlockEngine.recordExternalBlocked(
                        tabIdProvider(),
                        reqHost,
                        "mixed-content",
                        "Blocked insecure active HTTP subresource on HTTPS page"
                    )
                    return WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        403,
                        "Forbidden",
                        mapOf("Access-Control-Allow-Origin" to "*"),
                        java.io.ByteArrayInputStream("Blocked insecure mixed content by OMARVIO".toByteArray(Charsets.UTF_8))
                    )
                }
            }

            // Slow-Net Lite Data Saver: block heavy non-essential image/video/audio payloads
            if (AdBlockEngine.slowNetLiteEnabled) {
                val lowerUrl = url.lowercase()
                val acceptHeader = request?.requestHeaders?.get("Accept")?.lowercase().orEmpty()
                val looksHeavyAsset = acceptHeader.contains("image/") ||
                    acceptHeader.contains("video/") ||
                    acceptHeader.contains("audio/") ||
                    HEAVY_ASSET_REGEX.containsMatchIn(lowerUrl)
                val isEssential = lowerUrl.contains("favicon") ||
                    lowerUrl.contains("apple-touch-icon") ||
                    lowerUrl.contains("/icon") ||
                    lowerUrl.contains("logo") ||
                    lowerUrl.contains("captcha") ||
                    lowerUrl.contains("recaptcha") ||
                    lowerUrl.contains("hcaptcha") ||
                    lowerUrl.contains("turnstile") ||
                    lowerUrl.contains("challenges.cloudflare")
                if (looksHeavyAsset && !isEssential) {
                    return WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        200,
                        "OK",
                        emptyMap(),
                        java.io.ByteArrayInputStream(ByteArray(0))
                    )
                }
            }

            val currentTabId = tabIdProvider()
            val tabPageHost = AdBlockEngine.getTabPageHost(currentTabId)

            if (AdBlockEngine.localNetworkShieldEnabled) {
                if (AdBlockEngine.isPrivateOrLocalNetworkHost(reqHost) &&
                    !AdBlockEngine.isPrivateOrLocalNetworkHost(tabPageHost)
                ) {
                    AdBlockEngine.recordExternalBlocked(
                        currentTabId,
                        reqHost,
                        "local-network",
                        "Blocked local-network probe from public origin"
                    )
                    return WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        403,
                        "Forbidden",
                        mapOf("Access-Control-Allow-Origin" to "*"),
                        java.io.ByteArrayInputStream("Blocked by OMARVIO Local Network Shield".toByteArray(Charsets.UTF_8))
                    )
                }
            }

            val siteCtrl = AdBlockEngine.getSiteControlForHost(tabPageHost)
            val isEssentialEco = !AdBlockEngine.isExplicitAdOrTrackerHost(reqHost) &&
                (AdBlockEngine.isGoogleEcosystemHost(reqHost) ||
                    AdBlockEngine.isMicrosoftEcosystemHost(reqHost))
            if (siteCtrl.blockTrackers && !isEssentialEco && AdvancedPrivacyShields.isAiOrReplayHost(reqHost)) {
                AdBlockEngine.recordExternalBlocked(
                    currentTabId,
                    reqHost,
                    "session-replay",
                    "Blocked AI/LLM or session-replay SDK by OMARVIO"
                )
                return AdBlockEngine.createActiveDeceptionResponse(url, request)
            }
            if (siteCtrl.blockTrackers && AdBlockEngine.isAdOrTracker(url, currentTabId, tabPageHost)) {
                return AdBlockEngine.createActiveDeceptionResponse(url, request)
            }

            if (AdBlockEngine.shouldBlockThirdPartyScript(url, request, tabPageHost, siteCtrl)) {
                AdBlockEngine.recordExternalBlocked(
                    currentTabId,
                    reqHost,
                    "script",
                    "Blocked 3rd-party script: ${reqUri?.lastPathSegment.orEmpty().ifBlank { reqHost }}"
                )
                return AdBlockEngine.createEmptyResponse(url, request)
            }

            val acceptHdr = request?.requestHeaders?.get("Accept") ?: request?.requestHeaders?.get("accept") ?: ""
            val secDestHdr = request?.requestHeaders?.get("Sec-Fetch-Dest") ?: request?.requestHeaders?.get("sec-fetch-dest") ?: ""
            AdBlockEngine.observeThirdPartySubresource(
                urlStr = url,
                pageHost = tabPageHost,
                acceptHeader = acceptHdr,
                secFetchDest = secDestHdr,
                prefs = sharedPrefs,
                tabId = currentTabId
            )
        }
        return super.shouldInterceptRequest(view, request)
    }

    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
        val url = request?.url?.toString() ?: return false
        return handleUrlNavigation(view, url)
    }

    @Deprecated("Deprecated in Java")
    override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
        if (url == null) return false
        return handleUrlNavigation(view, url)
    }

    private fun handleUrlNavigation(view: WebView?, url: String): Boolean {
        // 1. Allow external app intents (non-browser apps) or unwrap browser_fallback_url cleanly
        if (url.startsWith("intent://")) {
            try {
                val intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                val targetPkg = intent.`package`?.lowercase().orEmpty()
                val isBlockedBrowser = targetPkg.contains("chrome") || targetPkg.contains("browser")
                if (!isBlockedBrowser) {
                    val pm = context.packageManager
                    if (intent.resolveActivity(pm) != null) {
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        context.startActivity(intent)
                        return true
                    }
                }
                val fallbackUrl = intent.getStringExtra("browser_fallback_url")
                if (!fallbackUrl.isNullOrEmpty() && (fallbackUrl.startsWith("http://") || fallbackUrl.startsWith("https://"))) {
                    val unwrapped = AdBlockEngine.unwrapRedirectUrl(fallbackUrl)
                    view?.loadUrl(unwrapped)
                    return true
                }
            } catch (_: Exception) {
            }
            return true
        }

        // 2. Block Chrome hijacks, but allow Play Store (market://) & external messaging/payment apps when installed
        if (url.startsWith("googlechrome://")) {
            return true
        }
        if (url.startsWith("market://") ||
            url.startsWith("whatsapp:") ||
            url.startsWith("tg:") ||
            url.startsWith("fb-messenger:") ||
            url.startsWith("tel:") ||
            url.startsWith("mailto:") ||
            url.startsWith("sms:")
        ) {
            try {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                context.startActivity(intent)
            } catch (_: Exception) {
            }
            return true
        }

        // 2b. Handle geo: and google.navigation: links cleanly (open native Maps app if installed, else Google Maps web)
        if (url.startsWith("geo:") || url.startsWith("google.navigation:")) {
            try {
                val mapIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                if (mapIntent.resolveActivity(context.packageManager) != null) {
                    context.startActivity(mapIntent)
                    return true
                }
            } catch (_: Exception) {
            }
            val q = if (url.startsWith("google.navigation:")) {
                url.substringAfter("q=").substringBefore("&")
            } else {
                val after = url.removePrefix("geo:")
                if (after.contains("q=")) after.substringAfter("q=").substringBefore("&") else after.substringBefore("?")
            }.trim()
            if (q.isNotEmpty() && view != null) {
                view.loadUrl("https://www.google.com/maps/search/?api=1&query=${Uri.encode(Uri.decode(q))}")
            }
            return true
        }

        // 3. Allow blob: and data: URLs (needed for web image viewers, downloads, and canvas saves)
        if (url.startsWith("blob:") || url.startsWith("data:")) {
            return false
        }

        // 4. Unwrap Facebook / WhatsApp / Google / DuckDuckGo / YouTube tracking redirect traps
        val unwrapped = AdBlockEngine.unwrapRedirectUrl(url)
        if (AdBlockEngine.isMalwareUrl(unwrapped)) {
            AdBlockEngine.recordExternalBlocked(
                tabIdProvider(),
                AdBlockEngine.extractHost(unwrapped),
                "malware",
                "Blocked malware/phishing navigation target"
            )
            return true
        }

        if (unwrapped != url && (unwrapped.startsWith("http://") || unwrapped.startsWith("https://"))) {
            val origHost = AdBlockEngine.extractHost(url)
            val newHost = AdBlockEngine.extractHost(unwrapped)
            if (origHost != newHost && origHost.isNotEmpty()) {
                AdBlockEngine.evictBounceTrackerCookiesForHost(origHost)
                AdBlockEngine.recordExternalBlocked(
                    tabIdProvider(),
                    origHost,
                    "bounce-redirect",
                    "Unwrapped redirect wrapper ($origHost -> $newHost)"
                )
            } else {
                AdBlockEngine.recordExternalBlocked(
                    tabIdProvider(),
                    newHost.ifBlank { origHost },
                    "tracking-param",
                    "Stripped tracking URL parameters"
                )
            }
            val finalUrl = maybeUpgradeHttps(unwrapped)
            view?.loadUrl(finalUrl)
            return true
        }

        // 5. HTTPS-Only Mode upgrade for insecure http:// links (unless explicitly allowed for this host)
        if (url.startsWith("http://") && AdBlockEngine.httpsOnlyEnabled && !AdBlockEngine.isHttpAllowedForHost(url)) {
            val upgraded = "https://" + url.removePrefix("http://")
            lastAutoUpgradedHttpHost = AdBlockEngine.extractHost(url)
            view?.loadUrl(upgraded)
            return true
        }

        if (url.startsWith("http://") || url.startsWith("https://")) {
            return false
        }

        // 6. Attempt safe external non-browser scheme if installed (e.g. UPI / banking / app deep links)
        return try {
            val extIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            if (extIntent.resolveActivity(context.packageManager) != null) {
                context.startActivity(extIntent)
            }
            true
        } catch (_: Exception) {
            true
        }
    }

    private fun maybeUpgradeHttps(target: String): String {
        return if (
            target.startsWith("http://") &&
            AdBlockEngine.httpsOnlyEnabled &&
            !AdBlockEngine.isHttpAllowedForHost(target)
        ) {
            "https://" + target.removePrefix("http://")
        } else {
            target
        }
    }

    override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
        super.doUpdateVisitedHistory(view, url, isReload)
        if (!url.isNullOrBlank() && url != lastVisitedUrl) {
            lastVisitedUrl = url
            onUrlChanged(url)
        }
        syncPageContextAndCookies(view, url)
        view?.let {
            val routeKey = (url ?: "").substringBefore('#').substringBefore('?')
            val now = android.os.SystemClock.uptimeMillis()
            val shouldReinject = routeKey != lastVisitedRouteKey || (now - lastVisitedInjectMs) >= 6500L
            if (shouldReinject) {
                lastVisitedRouteKey = routeKey
                lastVisitedInjectMs = now
                val vpKey = "${isDesktopModeProvider()}|${desktopZoomPercentProvider()}|$routeKey"
                if (isDesktopModeProvider() && vpKey != lastViewportKey) {
                    lastViewportKey = vpKey
                    injectViewportAndScaling(it, true, desktopZoomPercentProvider())
                }
                injectLiveThemeAndShields(it, url, harmonizeWebPageProvider())
            }
            onBackNavigationChanged?.invoke(
                WebBackNavigationManager.canNavigateBack(it),
                WebBackNavigationManager.canNavigateForward(it)
            )
        }
    }

    override fun onReceivedSslError(
        view: WebView?,
        handler: SslErrorHandler?,
        error: SslError?
    ) {
        handler?.cancel()
        val failedUrl = error?.url ?: return
        val currentPageUrl = view?.url.orEmpty()
        val failedHost = try { Uri.parse(failedUrl).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
        val pageHost = try { Uri.parse(currentPageUrl).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
        // Only stop loading & show warning if the SSL error is for the active main page host (not a 3rd-party tracker/image)
        if (pageHost.isNotEmpty() && failedHost.isNotEmpty() && failedHost != pageHost && !failedHost.endsWith(".$pageHost")) {
            return
        }
        onLoadingStateChanged(false)
        val httpsUrl = if (failedUrl.startsWith("https://")) failedUrl else "https://" + failedUrl.removePrefix("http://")
        val httpUrl = "http://" + httpsUrl.removePrefix("https://")
        view?.post {
            view.stopLoading()
            onHttpsOnlyWarning?.invoke(
                httpUrl,
                httpsUrl,
                "এই ওয়েবসাইটের SSL/TLS সার্টিফিকেট যাচাই করা যায়নি বা এনক্রিপশন নিরাপদ নয়।"
            )
        }
    }

    override fun onReceivedError(
        view: WebView?,
        request: WebResourceRequest?,
        error: WebResourceError?
    ) {
        super.onReceivedError(view, request, error)
        if (request?.isForMainFrame == true) {
            onLoadingStateChanged(false)
            val failedUrl = request.url?.toString() ?: return
            val code = error?.errorCode ?: 0
            val isTlsOrConnFailure = (code == ERROR_FAILED_SSL_HANDSHAKE)
            val isOfflineOrSlowTimeout = code == ERROR_HOST_LOOKUP ||
                code == ERROR_CONNECT ||
                code == ERROR_TIMEOUT
            // On slow/offline errors, attempt 1 automatic LOAD_CACHE_ELSE_NETWORK fallback before showing error
            if (isOfflineOrSlowTimeout && view != null && lastCacheRetryUrl != failedUrl &&
                failedUrl.startsWith("http", ignoreCase = true)
            ) {
                lastCacheRetryUrl = failedUrl
                view.post {
                    try {
                        view.settings.cacheMode = android.webkit.WebSettings.LOAD_CACHE_ELSE_NETWORK
                        view.loadUrl(failedUrl)
                    } catch (_: Exception) {}
                }
                return
            }
            if (view != null && isNetworkOnline(context)) {
                view.post {
                    try {
                        view.settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT
                    } catch (_: Exception) {}
                }
            }
            val failedHost = AdBlockEngine.extractHost(failedUrl)
            val wasAutoUpgraded = lastAutoUpgradedHttpHost.isNotEmpty() && failedHost == lastAutoUpgradedHttpHost
            if (AdBlockEngine.httpsOnlyEnabled &&
                failedUrl.startsWith("https://") &&
                (isTlsOrConnFailure || (wasAutoUpgraded && (code == ERROR_CONNECT || code == ERROR_TIMEOUT))) &&
                !AdBlockEngine.isHttpAllowedForHost(failedUrl)
            ) {
                lastAutoUpgradedHttpHost = ""
                val httpUrl = "http://" + failedUrl.removePrefix("https://")
                view?.post {
                    onHttpsOnlyWarning?.invoke(
                        httpUrl,
                        failedUrl,
                        "HTTPS সংযোগ ব্যর্থ হয়েছে (${error?.description ?: "TLS Unavailable"})। সাইটটি নিরাপদ HTTPS সমর্থন নাও করতে পারে।"
                    )
                }
            }
        }
    }

    override fun onReceivedHttpError(
        view: WebView?,
        request: WebResourceRequest?,
        errorResponse: WebResourceResponse?
    ) {
        super.onReceivedHttpError(view, request, errorResponse)
    }

    override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
        onLoadingStateChanged(true)
        if (!url.isNullOrBlank()) {
            currentPageIsHttps = url.startsWith("https://", ignoreCase = true)
            inspectBounceNavigationChain(url)
        }
        AdBlockEngine.evictBounceTrackerCookiesIfNeeded(url)
        syncPageContextAndCookies(view, url)
        if (!url.isNullOrBlank() && (url.startsWith("http://", true) || url.startsWith("https://", true))) {
            val pageKey = url.substringBefore('#')
            if (pageKey != lastMainFramePageKey) {
                lastMainFramePageKey = pageKey
                AdBlockEngine.clearTabTrackerLog(tabIdProvider())
            }
        }
        view?.evaluateJavascript("try{window.__omarvioFpReported={};}catch(e){}", null)
        view?.evaluateJavascript(AdvancedPrivacyShields.buildDocumentStartJs(), null)
        if (view != null && isNetworkOnline(context) && lastCacheRetryUrl != url) {
            try {
                if (view.settings.cacheMode != android.webkit.WebSettings.LOAD_DEFAULT) {
                    view.settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT
                }
            } catch (_: Exception) {}
        }
        // Escape Facebook's unsupportedbrowser redirect cleanly onto m.facebook.com with mobile UA
        if (view != null && url != null && url.contains("facebook.com/unsupportedbrowser", ignoreCase = true)) {
            view.settings.userAgentString = getEffectiveMobileUserAgent(context)
            view.post { view.loadUrl("https://m.facebook.com/") }
            return
        }
        url?.let {
            lastVisitedUrl = it
            onUrlChanged(it)
        }
        view?.let {
            onBackNavigationChanged?.invoke(
                WebBackNavigationManager.canNavigateBack(it),
                WebBackNavigationManager.canNavigateForward(it)
            )
        }
        if (isDesktopModeProvider()) {
            injectViewportAndScaling(view, true, desktopZoomPercentProvider())
        }
    }

    override fun onPageFinished(view: WebView?, url: String?) {
        super.onPageFinished(view, url)
        onLoadingStateChanged(false)
        syncPageContextAndCookies(view, url)
        AdBlockEngine.flushBlockedCountFlow()
        url?.let {
            lastVisitedUrl = it
            onUrlChanged(it)
            if (lastCacheRetryUrl == it) {
                lastCacheRetryUrl = ""
            }
        }
        if (view != null && isNetworkOnline(context)) {
            try {
                if (view.settings.cacheMode != android.webkit.WebSettings.LOAD_DEFAULT) {
                    view.settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT
                }
            } catch (_: Exception) {}
        }
        view?.title?.let { onPageTitleChanged(it) }
        view?.let {
            onBackNavigationChanged?.invoke(
                WebBackNavigationManager.canNavigateBack(it),
                WebBackNavigationManager.canNavigateForward(it)
            )
        }

        val routeKey = (url ?: "").substringBefore('#').substringBefore('?')
        lastVisitedRouteKey = routeKey
        lastVisitedInjectMs = android.os.SystemClock.uptimeMillis()
        lastViewportKey = "${isDesktopModeProvider()}|${desktopZoomPercentProvider()}|$routeKey"
        injectViewportAndScaling(view, isDesktopModeProvider(), desktopZoomPercentProvider())
        injectLiveThemeAndShields(view, url, harmonizeWebPageProvider())
        if (!url.isNullOrBlank() && url.startsWith("https://", ignoreCase = true) && AdvancedPrivacyShields.tlsChangeWarning) {
            try {
                val cert = view?.certificate
                if (cert != null) {
                    val host = AdBlockEngine.extractHost(url)
                    val certRaw = "${cert.issuedBy?.cName}|${cert.issuedBy?.oName}|${cert.issuedTo?.cName}|${cert.validNotBeforeDate?.time}|${cert.validNotAfterDate?.time}"
                    val digest = java.security.MessageDigest.getInstance("SHA-256").digest(certRaw.toByteArray(Charsets.UTF_8))
                    val certHash = digest.joinToString("") { "%02x".format(it) }
                    if (AdvancedPrivacyShields.checkTlsCertChange(host, certHash)) {
                        AdBlockEngine.recordExternalBlocked(
                            tabIdProvider(),
                            host,
                            "tls-change",
                            "TLS certificate changed unexpectedly for $host"
                        )
                        view?.post {
                            android.widget.Toast.makeText(
                                context,
                                "Warning: TLS certificate changed for $host",
                                android.widget.Toast.LENGTH_LONG
                            ).show()
                        }
                    }
                }
            } catch (_: Exception) {}
        }
        Thread {
            try {
                android.webkit.CookieManager.getInstance().flush()
            } catch (_: Exception) {}
        }.start()
    }

    override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
        onLoadingStateChanged(false)
        val didCrash = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            detail?.didCrash() ?: true
        } else {
            true
        }
        onRenderProcessCrashed?.invoke(view, didCrash)
        return true
    }
}
