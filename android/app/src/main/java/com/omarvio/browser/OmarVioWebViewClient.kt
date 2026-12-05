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

            // Skip Canvas/hardware spoofing on streaming/auth sites (YouTube BotGuard / Facebook integrity)
            val chameleonBlock = if (AdBlockEngine.chameleonEnabled && !AdBlockEngine.shouldBypassChameleon(url ?: view.url)) {
                AdBlockEngine.CHAMELEON_ANTI_FINGERPRINT_JS
            } else ""
            val runtimeShieldsBlock = AdBlockEngine.buildRuntimeShieldsJs()
            val isYouTube = lowerUrl.contains("youtube.com") || lowerUrl.contains("youtu.be")
            // Safe YouTube skip-button clicker ONLY (never mutate video.currentTime / playbackRate, which crashes SSAP after 1-2s)
            val autoSkipBlock = if (AdBlockEngine.adBlockEnabled && AdBlockEngine.easyListEnabled && isYouTube) {
                """
                if (!window.__omarvioAdSkipInstalled) {
                    window.__omarvioAdSkipInstalled = true;
                    setInterval(function() {
                        if (document.hidden) return;
                        try {
                            var skip = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
                            if (skip && skip.offsetParent !== null && typeof skip.click === 'function') {
                                skip.click();
                            }
                        } catch(e) {}
                    }, 1800);
                }
                """.trimIndent()
            } else ""

            val shieldInject = """
                (function() {
                    try {
                        var themeMode = $safeThemeModeJson;
                        var isInternalHub = $isHubLiteral;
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
                            rootEl.style.colorScheme = isDark ? 'dark' : 'light';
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
                        var themeCss = $escapedThemeCss;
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
                            window.__omarvioLastExplicitPauseAt = 0;
                            var isMediaSite = /youtube\.com|youtu\.be|music\.youtube\.com|vimeo\.com|soundcloud\.com|twitch\.tv|facebook\.com/i.test(location.hostname || '');
                            var installDocVisSpoof = function() {
                                if (window.__omarvioVisSpoofed) return;
                                window.__omarvioVisSpoofed = true;
                                try {
                                    var origHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden') || Object.getOwnPropertyDescriptor(document, 'hidden');
                                    var origVisDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState') || Object.getOwnPropertyDescriptor(document, 'visibilityState');
                                    Object.defineProperty(document, 'hidden', {
                                        configurable: true,
                                        get: function() {
                                            if (window.__omarvioMediaPlaying || isMediaSite) return false;
                                            return origHiddenDesc && origHiddenDesc.get ? origHiddenDesc.get.call(document) : false;
                                        }
                                    });
                                    Object.defineProperty(document, 'visibilityState', {
                                        configurable: true,
                                        get: function() {
                                            if (window.__omarvioMediaPlaying || isMediaSite) return 'visible';
                                            return origVisDesc && origVisDesc.get ? origVisDesc.get.call(document) : 'visible';
                                        }
                                    });
                                    var origHasFocus = document.hasFocus ? document.hasFocus.bind(document) : null;
                                    document.hasFocus = function() {
                                        if (window.__omarvioMediaPlaying) return true;
                                        return origHasFocus ? origHasFocus() : true;
                                    };
                                } catch(e) {}
                                ['visibilitychange', 'webkitvisibilitychange', 'pagehide', 'freeze'].forEach(function(evtType) {
                                    document.addEventListener(evtType, function(ev) {
                                        if (window.__omarvioMediaPlaying) {
                                            ev.stopImmediatePropagation();
                                        }
                                    }, true);
                                    window.addEventListener(evtType, function(ev) {
                                        if (window.__omarvioMediaPlaying) {
                                            ev.stopImmediatePropagation();
                                        }
                                    }, true);
                                });
                                window.addEventListener('pointerdown', function() {
                                    window.__omarvioLastUserTouchAt = Date.now();
                                }, true);
                            };
                            if (isMediaSite) {
                                installDocVisSpoof();
                            }
                            var bindMediaSessionControls = function() {
                                try {
                                    if (!navigator.mediaSession || window.__omarvioMediaSessionBound) return;
                                    window.__omarvioMediaSessionBound = true;
                                    navigator.mediaSession.setActionHandler('play', function() {
                                        var m = document.querySelector('video,audio');
                                        if (m) m.play().catch(function(){});
                                    });
                                    navigator.mediaSession.setActionHandler('pause', function() {
                                        window.__omarvioLastUserTouchAt = Date.now();
                                        var m = document.querySelector('video,audio');
                                        if (m) m.pause();
                                    });
                                } catch(e) {}
                            };
                            var mediaPollTimer = null;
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
                                    for (var vi = 0; vi < videos.length; vi++) {
                                        var vEl = videos[vi];
                                        if (!vEl.paused && !vEl.ended && vEl.readyState >= 2) {
                                            playing = true;
                                            if (vEl.videoWidth > 0 || vEl.videoHeight > 0) hasVideo = true;
                                        }
                                    }
                                    if (!playing) {
                                        for (var ai = 0; ai < audios.length; ai++) {
                                            var aEl = audios[ai];
                                            if (!aEl.paused && !aEl.ended && aEl.readyState >= 2) {
                                                playing = true;
                                                break;
                                            }
                                        }
                                    }
                                    if (playing) {
                                        installDocVisSpoof();
                                        bindMediaSessionControls();
                                        if (!mediaPollTimer) {
                                            mediaPollTimer = setInterval(reportMediaState, 1600);
                                        }
                                    } else if (mediaPollTimer) {
                                        clearInterval(mediaPollTimer);
                                        mediaPollTimer = null;
                                    }
                                    window.__omarvioMediaPlaying = playing;
                                    var meta = navigator.mediaSession && navigator.mediaSession.metadata;
                                    var mTitle = (meta && meta.title) ? meta.title : (document.title || 'OMARVIO Media');
                                    var mArtist = (meta && meta.artist) ? meta.artist : '';
                                    var stateKey = playing + '|' + hasVideo + '|' + mTitle;
                                    if (stateKey !== window.__omarvioLastMediaKey) {
                                        window.__omarvioLastMediaKey = stateKey;
                                        if (window.OmarvioMedia && window.OmarvioMedia.onPlaybackState) {
                                            window.OmarvioMedia.onPlaybackState(playing, String(mTitle || ''), String(mArtist || ''), hasVideo);
                                        }
                                    }
                                } catch(e) {}
                            };
                            ['play', 'playing', 'pause', 'ended'].forEach(function(evtName) {
                                document.addEventListener(evtName, function(ev) {
                                    if (evtName === 'pause' && window.__omarvioMediaPlaying && document.hidden) {
                                        var touchedRecently = (Date.now() - (window.__omarvioLastUserTouchAt || 0)) < 1200;
                                        var tgt = ev && ev.target;
                                        if (!touchedRecently && tgt && typeof tgt.play === 'function' && !tgt.ended) {
                                            setTimeout(function() { try { tgt.play().catch(function(){}); } catch(e) {} }, 120);
                                            return;
                                        }
                                    }
                                    setTimeout(reportMediaState, 90);
                                }, true);
                            });
                            setTimeout(reportMediaState, 350);
                        }

                        $chameleonBlock
                        $runtimeShieldsBlock
                        $autoSkipBlock
                    } catch(e) {}
                })();
            """.trimIndent()
            view.evaluateJavascript(shieldInject, null)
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
                            var desktopCss = 'html, body { min-height: 100% !important; touch-action: manipulation !important; -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; } a, a *, button, button *, input, select, textarea, [role="button"], [role="button"] * { touch-action: manipulation; } a, a *, button, button *, [role="button"], [role="button"] * { -webkit-user-select: none; user-select: none; } p, h1, h2, h3, h4, h5, h6, li, blockquote, article, td, th, input, textarea { -webkit-user-select: text; user-select: text; }';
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
                            var mobileCss = 'html, body { touch-action: manipulation; -webkit-tap-highlight-color: transparent; } a, a *, button, button *, input, select, textarea, [role="button"], [role="button"] * { touch-action: manipulation; }';
                            if (st.textContent !== mobileCss) st.textContent = mobileCss;
                        }
                    } catch(e) {}
                })();
                """.trimIndent()
            }
            view.evaluateJavascript(viewportScript, null)
        }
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

    private fun syncPageContextAndCookies(view: WebView?, url: String?) {
        val u = url ?: return
        val host = try { Uri.parse(u).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
        if (host.isNotEmpty()) {
            AdBlockEngine.currentPageHost = host
        }
        if (view != null && (u.startsWith("http://", true) || u.startsWith("https://", true))) {
            // Ensure same-party ecosystem cookies work on YouTube/Facebook even when global 3P cookie blocking is on
            val allowEcosystemCookies = AdBlockEngine.shouldAllowThirdPartyCookiesForPage(u)
            if (allowEcosystemCookies) {
                try {
                    android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(view, true)
                } catch (_: Exception) {}
            }
            // Keep User-Agent aligned with m.* vs www.* hosts so Facebook never lands on m.facebook.com with a Desktop UA
            if (host == "m.facebook.com" || host == "mbasic.facebook.com" || host == "m.youtube.com") {
                if (view.settings.userAgentString != MOBILE_USER_AGENT) {
                    view.settings.userAgentString = MOBILE_USER_AGENT
                }
            }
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
        if (AdBlockEngine.isAdOrTracker(url, tabIdProvider(), AdBlockEngine.currentPageHost)) {
            return AdBlockEngine.createEmptyResponse(url, request)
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

        // 3. Allow blob: and data: URLs (needed for web image viewers, downloads, and canvas saves)
        if (url.startsWith("blob:") || url.startsWith("data:")) {
            return false
        }

        // 4. Unwrap Facebook / WhatsApp / Google / DuckDuckGo / YouTube tracking redirect traps
        val unwrapped = AdBlockEngine.unwrapRedirectUrl(url)
        if (AdBlockEngine.isMalwareUrl(unwrapped)) {
            return true
        }

        if (unwrapped != url && (unwrapped.startsWith("http://") || unwrapped.startsWith("https://"))) {
            val finalUrl = maybeUpgradeHttps(unwrapped)
            view?.loadUrl(finalUrl)
            return true
        }

        // 5. HTTPS-Only Mode upgrade for insecure http:// links (unless explicitly allowed for this host)
        if (url.startsWith("http://") && AdBlockEngine.httpsOnlyEnabled && !AdBlockEngine.isHttpAllowedForHost(url)) {
            val upgraded = "https://" + url.removePrefix("http://")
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
            val isTlsOrConnFailure = code == ERROR_FAILED_SSL_HANDSHAKE ||
                code == ERROR_CONNECT ||
                code == ERROR_TIMEOUT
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
            if (AdBlockEngine.httpsOnlyEnabled &&
                failedUrl.startsWith("https://") &&
                isTlsOrConnFailure &&
                !AdBlockEngine.isHttpAllowedForHost(failedUrl)
            ) {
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
        syncPageContextAndCookies(view, url)
        // Escape Facebook's unsupportedbrowser redirect cleanly onto m.facebook.com with mobile UA
        if (view != null && url != null && url.contains("facebook.com/unsupportedbrowser", ignoreCase = true)) {
            view.settings.userAgentString = MOBILE_USER_AGENT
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
        try {
            android.webkit.CookieManager.getInstance().flush()
        } catch (_: Exception) {}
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
