package com.omarvio.browser

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.PictureInPictureParams
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Rational
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.Keep
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.Lifecycle
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.File

/**
 * OMARVIO BROWSER - True Chrome-Style Standalone Installed PWA Activity
 * Launches installed web apps in their own dedicated window & Android Recents task
 * with zero browser omnibox/toolbar chrome, full camera/QR permissions, and background playback.
 */
class PwaAppActivity : ComponentActivity() {

    companion object {
        const val EXTRA_START_URL = "extra_pwa_start_url"
        const val EXTRA_APP_TITLE = "extra_pwa_title"
        const val EXTRA_THEME_COLOR = "extra_pwa_theme_color"
        const val EXTRA_DISPLAY_MODE = "extra_pwa_display"
    }

    private var pwaWebView: OmarvioWebView? = null
    private var chromeOverlayView: ComposeView? = null
    private var rootLayoutRef: FrameLayout? = null
    private var fullscreenFrameRef: FrameLayout? = null
    private var lastPageBgColor: Int = AndroidColor.BLACK
    private var isMediaPlaying: Boolean = false
    private var isVideoPlaying: Boolean = false
    private var mediaTitle: String = "OMARVIO App"
    private var lastPipAspectW: Int = 16
    private var lastPipAspectH: Int = 9
    private var lastDurationMs: Long = -1L
    private var lastPositionMs: Long = -1L
    private var lastProgressSyncElapsedMs: Long = 0L
    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingCameraOutputUri: Uri? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null

    private fun buildPipParams(): PictureInPictureParams? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
        val w = lastPipAspectW.coerceAtLeast(1)
        val h = lastPipAspectH.coerceAtLeast(1)
        val rawRatio = w.toDouble() / h.toDouble()
        val safeRational = when {
            rawRatio < 0.42 -> Rational(42, 100)
            rawRatio > 2.38 -> Rational(238, 100)
            else -> Rational(w, h)
        }
        val builder = PictureInPictureParams.Builder().setAspectRatio(safeRational)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setSeamlessResizeEnabled(true)
        }
        return builder.build()
    }

    private fun resolveBackgroundPlayMode(): String {
        val prefs = getSharedPreferences("omarvio_browser_prefs", Context.MODE_PRIVATE)
        return prefs.getString("background_play_mode", null)
            ?: if (prefs.getBoolean("background_media_pip_enabled", true)) "pip" else "audio"
    }

    private val activityHandler = Handler(Looper.getMainLooper())
    private var pendingStopMediaRunnable: Runnable? = null

    private fun wakePwaWebView(wv: WebView, keepAlive: Boolean) {
        try {
            (wv as? OmarvioWebView)?.let { owv ->
                owv.keepAliveInBackground = keepAlive
                owv.syncKeepAliveVisibility()
            }
            wv.onResume()
            wv.resumeTimers()
        } catch (_: Exception) {}
    }

    private val mediaCommandReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val cmd = intent?.getStringExtra(MediaPlaybackService.EXTRA_CMD) ?: return
            val wv = pwaWebView
            if (wv == null) {
                if (cmd == "stop") {
                    isMediaPlaying = false
                    isVideoPlaying = false
                    pendingStopMediaRunnable?.let { activityHandler.removeCallbacks(it) }
                    pendingStopMediaRunnable = null
                    MediaPlaybackService.abandonSystemAudioFocus(this@PwaAppActivity)
                }
                return
            }
            val pickMediaJs = "var list=(window.__omarvioCollectMediaEls?window.__omarvioCollectMediaEls():Array.prototype.slice.call(document.querySelectorAll('video,audio')));var m=list.find(function(x){return !x.paused&&!x.ended;})||list.find(function(x){return (x.currentSrc||x.src||x.readyState>0)&&!x.ended;})||list[0];"
            val nextJs = "(function(){if(window.__omarvioMediaNext&&window.__omarvioMediaNext())return;var b=document.querySelector('.ytp-next-button,[aria-label*=\"Next video\" i],[aria-label*=\"Next\" i],[data-testid*=\"next\" i]');if(b&&typeof b.click==='function'){b.click();}else{var ln=document.querySelector('ytm-compact-autoplay-renderer a[href*=\"/watch\"],.ytm-autonav-bar a[href*=\"/watch\"]');if(ln&&typeof ln.click==='function')ln.click();}})();"
            val prevJs = "(function(){if(window.__omarvioMediaPrev&&window.__omarvioMediaPrev())return;var b=document.querySelector('.ytp-prev-button,[aria-label*=\"Previous video\" i],[aria-label*=\"Previous\" i],[data-testid*=\"prev\" i]');if(b&&typeof b.click==='function'){b.click();}else{try{history.back();}catch(e){}}})();"
            val allowBg = resolveBackgroundPlayMode() != "off"
            when (cmd) {
                "play" -> {
                    wakePwaWebView(wv, allowBg)
                    wv.evaluateJavascript(
                        "(function(){${pickMediaJs}window.__omarvioStoppedByCommandAt=0;window.__omarvioUserPaused=false;if(m&&m.paused){try{m.play().catch(function(){});}catch(e){}return 'playing';}return (m&&!m.paused&&!m.ended)?'playing':'paused';})();"
                    ) { raw ->
                        val playingNow = raw?.contains("playing") == true
                        isMediaPlaying = playingNow
                        MediaPlaybackService.syncPausedState(this@PwaAppActivity, !playingNow)
                    }
                }
                "pause" -> {
                    wakePwaWebView(wv, true)
                    wv.evaluateJavascript(
                        "(function(){if(window.__omarvioClearResumeTimers)window.__omarvioClearResumeTimers();${pickMediaJs}window.__omarvioLastUserTouchAt=Date.now();window.__omarvioUserPaused=true;window.__omarvioMediaPlaying=false;var yt=document.getElementById('movie_player');if(yt&&typeof yt.pauseVideo==='function'){try{yt.pauseVideo();}catch(e){}}for(var i=0;i<list.length;i++){try{list[i].pause();}catch(e){}}if(navigator.mediaSession){try{navigator.mediaSession.playbackState='paused';}catch(e){}}return 'paused';})();"
                    ) {
                        isMediaPlaying = false
                        isVideoPlaying = false
                        MediaPlaybackService.syncPausedState(this@PwaAppActivity, true)
                    }
                }
                "toggle" -> {
                    wakePwaWebView(wv, true)
                    wv.evaluateJavascript(
                        "(function(){${pickMediaJs}if(!m)return 'paused';if(m.paused){window.__omarvioStoppedByCommandAt=0;window.__omarvioUserPaused=false;try{m.play().catch(function(){});}catch(e){}return 'playing';}if(window.__omarvioClearResumeTimers)window.__omarvioClearResumeTimers();window.__omarvioLastUserTouchAt=Date.now();window.__omarvioUserPaused=true;window.__omarvioMediaPlaying=false;var yt=document.getElementById('movie_player');if(yt&&typeof yt.pauseVideo==='function'){try{yt.pauseVideo();}catch(e){}}for(var i=0;i<list.length;i++){try{list[i].pause();}catch(e){}}if(navigator.mediaSession){try{navigator.mediaSession.playbackState='paused';}catch(e){}}return 'paused';})();"
                    ) { raw ->
                        val playingNow = raw?.contains("playing") == true
                        isMediaPlaying = playingNow
                        MediaPlaybackService.syncPausedState(this@PwaAppActivity, !playingNow)
                    }
                }
                "next" -> {
                    wakePwaWebView(wv, allowBg)
                    wv.evaluateJavascript(nextJs, null)
                }
                "prev" -> {
                    wakePwaWebView(wv, allowBg)
                    wv.evaluateJavascript(prevJs, null)
                }
                "seek" -> {
                    val seekMs = intent.getLongExtra(MediaPlaybackService.EXTRA_SEEK_MS, -1L)
                    if (seekMs >= 0L) {
                        wakePwaWebView(wv, allowBg)
                        val sec = seekMs / 1000.0
                        wv.evaluateJavascript(
                            "(function(){${pickMediaJs}if(m&&isFinite($sec)){m.currentTime=$sec;}})();",
                            null
                        )
                    }
                }
                "stop" -> {
                    isMediaPlaying = false
                    isVideoPlaying = false
                    pendingStopMediaRunnable?.let { activityHandler.removeCallbacks(it) }
                    pendingStopMediaRunnable = null
                    val stopJs = """
                        (function(){
                            if(window.__omarvioForceStopAllMedia){
                                window.__omarvioForceStopAllMedia();
                                return 'stopped';
                            }
                            window.__omarvioStoppedByCommandAt=Date.now();
                            window.__omarvioLastUserTouchAt=Date.now();
                            window.__omarvioUserPaused=true;
                            window.__omarvioMediaPlaying=false;
                            window.__omarvioHadMedia=false;
                            window.__omarvioLastMediaKey='';
                            var yt=document.getElementById('movie_player');
                            if(yt){
                                try{if(typeof yt.pauseVideo==='function')yt.pauseVideo();}catch(e){}
                                try{if(typeof yt.stopVideo==='function')yt.stopVideo();}catch(e){}
                            }
                            document.querySelectorAll('video,audio').forEach(function(m){try{m.pause();}catch(e){}});
                            try{if(navigator.mediaSession){navigator.mediaSession.playbackState='none';navigator.mediaSession.metadata=null;}}catch(e){}
                            return 'stopped';
                        })();
                    """.trimIndent()
                    val sleepPwaAfterStop: () -> Unit = {
                        try {
                            if (!isMediaPlaying) {
                                wv.keepAliveInBackground = false
                                wv.syncKeepAliveVisibility()
                                if (!lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
                                    wv.onPause()
                                }
                            }
                        } catch (_: Exception) {}
                    }
                    wakePwaWebView(wv, true)
                    try {
                        wv.evaluateJavascript(stopJs) {
                            sleepPwaAfterStop()
                        }
                    } catch (_: Exception) {
                        sleepPwaAfterStop()
                    }
                    activityHandler.postDelayed({ sleepPwaAfterStop() }, 240L)
                    activityHandler.postDelayed({
                        if (!isMediaPlaying) {
                            MediaPlaybackService.abandonSystemAudioFocus(this@PwaAppActivity)
                        }
                    }, 180L)
                }
            }
        }
    }

    private val runtimePermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
            val pending = pendingPermissionRequest
            pendingPermissionRequest = null
            if (pending != null) {
                val grantedRes = pending.resources.filter { res ->
                    when (res) {
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                            results[Manifest.permission.CAMERA] == true ||
                                ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                            results[Manifest.permission.RECORD_AUDIO] == true ||
                                ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                        PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID -> true
                        else -> false
                    }
                }.toTypedArray()
                if (grantedRes.isNotEmpty()) pending.grant(grantedRes) else pending.deny()
            }
        }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val cb = pendingFileCallback
            val camUri = pendingCameraOutputUri
            pendingFileCallback = null
            pendingCameraOutputUri = null
            if (cb == null) return@registerForActivityResult
            val uris: Array<Uri>? = if (result.resultCode == Activity.RESULT_OK) {
                val clip = result.data?.clipData
                val dataUri = result.data?.data
                when {
                    clip != null && clip.itemCount > 0 -> Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                    dataUri != null -> arrayOf(dataUri)
                    camUri != null -> arrayOf(camUri)
                    else -> null
                }
            } else {
                null
            }
            if (uris != null && AdBlockEngine.metadataStripperEnabled) {
                Thread {
                    val cleaned = sanitizePickedUrisForUpload(this@PwaAppActivity, uris)
                    runOnUiThread { cb.onReceiveValue(cleaned) }
                }.start()
            } else {
                cb.onReceiveValue(uris)
            }
        }

    @Keep
    private class PwaMediaBridge(
        private val onUpdate: (playing: Boolean, title: String, artist: String, hasVideo: Boolean) -> Unit,
        private val onMetrics: (posMs: Long, durMs: Long, vidW: Int, vidH: Int) -> Unit
    ) {
        @Keep
        @JavascriptInterface
        fun onPlaybackState(playing: Boolean, title: String?, artist: String?, hasVideo: Boolean) {
            onUpdate(playing, title.orEmpty(), artist.orEmpty(), hasVideo)
        }

        @Keep
        @JavascriptInterface
        fun onMediaMetrics(posMs: Long, durMs: Long, vidW: Int, vidH: Int) {
            onMetrics(posMs, durMs, vidW, vidH)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        val prefs = getSharedPreferences("omarvio_browser_prefs", Context.MODE_PRIVATE)
        AdBlockEngine.loadFromPrefs(prefs)
        val rawUrl = intent.getStringExtra(EXTRA_START_URL)?.takeIf { it.isNotBlank() }
            ?: intent.dataString?.takeIf { it.isNotBlank() }
            ?: resolvePreferredHubUrl(this)
        val appTitle = intent.getStringExtra(EXTRA_APP_TITLE)?.takeIf { it.isNotBlank() }
            ?: try { Uri.parse(rawUrl).host?.removePrefix("www.") ?: "OMARVIO App" } catch (_: Exception) { "OMARVIO App" }
        val rawThemeHex = intent.getStringExtra(EXTRA_THEME_COLOR)?.trim().orEmpty()
        val displayMode = intent.getStringExtra(EXTRA_DISPLAY_MODE)?.trim()?.lowercase() ?: "standalone"
        mediaTitle = appTitle

        val parsedColor = try {
            if (rawThemeHex.startsWith("#")) AndroidColor.parseColor(rawThemeHex) else null
        } catch (_: Exception) {
            null
        }
        val activeThemeMode = AdBlockEngine.normalizeThemeMode(prefs.getString("app_theme_mode", "dark"))
        val pal = omarvioPalette(activeThemeMode)
        val barColor = parsedColor ?: AndroidColor.parseColor(pal.androidTopBarHex)
        val isBarLight = ((AndroidColor.red(barColor) * 0.299 + AndroidColor.green(barColor) * 0.587 + AndroidColor.blue(barColor) * 0.114) > 165)

        enableEdgeToEdge(
            statusBarStyle = if (isBarLight) SystemBarStyle.light(barColor, AndroidColor.argb(0x40, 0, 0, 0)) else SystemBarStyle.dark(barColor),
            navigationBarStyle = if (pal.isLight) SystemBarStyle.light(AndroidColor.parseColor(pal.androidBottomBarHex), AndroidColor.argb(0x40, 0, 0, 0)) else SystemBarStyle.dark(AndroidColor.parseColor(pal.androidBottomBarHex))
        )
        super.onCreate(savedInstanceState)

        window.setFlags(
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
        )

        try {
            @Suppress("DEPRECATION")
            setTaskDescription(ActivityManager.TaskDescription(appTitle, null, barColor))
        } catch (_: Exception) {
        }

        ContextCompat.registerReceiver(
            this,
            mediaCommandReceiver,
            IntentFilter(MediaPlaybackService.ACTION_MEDIA_COMMAND),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        lastPageBgColor = AndroidColor.parseColor(pal.androidPageBgHex)
        val root = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(lastPageBgColor)
        }
        rootLayoutRef = root
        val fullscreenFrame = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(AndroidColor.BLACK)
            visibility = View.GONE
        }
        fullscreenFrameRef = fullscreenFrame

        val currentTitleState = mutableStateOf(appTitle)
        val mainHandler = Handler(Looper.getMainLooper())
        var customFullscreenView: View? = null
        var customFullscreenCallback: WebChromeClient.CustomViewCallback? = null

        val wv = OmarvioWebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(lastPageBgColor)
            setLayerType(View.LAYER_TYPE_NONE, null)
            AdBlockEngine.currentPageHost = try { Uri.parse(rawUrl).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = if (AdBlockEngine.httpsOnlyEnabled) {
                    WebSettings.MIXED_CONTENT_NEVER_ALLOW
                } else {
                    WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                }
                if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
                    WebSettingsCompat.setSafeBrowsingEnabled(this, true)
                }
                useWideViewPort = true
                loadWithOverviewMode = true
                layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
                textZoom = effectiveWebViewTextZoom(this@PwaAppActivity, prefs.getInt("text_zoom_percent", 100))
                setSupportZoom(true)
                builtInZoomControls = true
                displayZoomControls = false
                cacheMode = if (isNetworkOnline(this@PwaAppActivity)) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_CACHE_ELSE_NETWORK
                userAgentString = getEffectiveMobileUserAgent(this@PwaAppActivity)
                val useDark = prefs.getBoolean("force_dark_web", true) && !pal.isLight && AdBlockEngine.shouldAllowForceDarkForUrl(rawUrl)
                if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                    WebSettingsCompat.setAlgorithmicDarkeningAllowed(this, useDark)
                }
            }
            CookieManager.getInstance().setAcceptCookie(true)
            val allowPwaCookies = !prefs.getBoolean("block_third_party_cookies", false) ||
                AdBlockEngine.shouldAllowThirdPartyCookiesForPage(rawUrl)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, allowPwaCookies)
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                try {
                    WebViewCompat.addDocumentStartJavaScript(
                        this,
                        AdBlockEngine.buildDocumentStartShieldsJs(rawUrl),
                        setOf("*")
                    )
                } catch (_: Exception) {}
            }

            addJavascriptInterface(
                PwaMediaBridge(
                    onUpdate = { playing, title, artist, hasVideo ->
                        mainHandler.post {
                            isMediaPlaying = playing
                            isVideoPlaying = hasVideo && playing
                            val allowBg = resolveBackgroundPlayMode() != "off"
                            this.keepAliveInBackground = playing && allowBg
                            this.syncKeepAliveVisibility()
                            val resolved = title.ifBlank { currentTitleState.value }
                            val liveUrl = this.url?.takeIf { it.isNotBlank() } ?: rawUrl
                            val cleanHost = try {
                                Uri.parse(liveUrl).host?.removePrefix("www.")?.removePrefix("m.").orEmpty()
                            } catch (_: Exception) {
                                ""
                            }
                            val resolvedSub = artist.ifBlank { cleanHost.ifBlank { appTitle } }
                            mediaTitle = resolved
                            if (playing && allowBg) {
                                pendingStopMediaRunnable?.let { mainHandler.removeCallbacks(it) }
                                pendingStopMediaRunnable = null
                                MediaPlaybackService.syncPlayback(
                                    this@PwaAppActivity,
                                    true,
                                    resolved,
                                    resolvedSub,
                                    lastPositionMs,
                                    lastDurationMs
                                )
                            } else if (!allowBg) {
                                pendingStopMediaRunnable?.let { mainHandler.removeCallbacks(it) }
                                pendingStopMediaRunnable = null
                                MediaPlaybackService.syncPlayback(this@PwaAppActivity, false)
                            } else if (!MediaPlaybackService.isServiceRunning) {
                                pendingStopMediaRunnable?.let { mainHandler.removeCallbacks(it) }
                                pendingStopMediaRunnable = null
                            } else {
                                val hasLiveMediaMeta = title.isNotBlank() || artist.isNotBlank()
                                MediaPlaybackService.syncPausedState(this@PwaAppActivity, true)
                                pendingStopMediaRunnable?.let { mainHandler.removeCallbacks(it) }
                                val stopTask = Runnable {
                                    pendingStopMediaRunnable = null
                                    if (!isMediaPlaying && !hasLiveMediaMeta) {
                                        MediaPlaybackService.syncPlayback(this@PwaAppActivity, false)
                                    }
                                }
                                pendingStopMediaRunnable = stopTask
                                mainHandler.postDelayed(stopTask, 3500L)
                            }
                        }
                    },
                    onMetrics = { posMs, durMs, vidW, vidH ->
                        mainHandler.post {
                            val now = android.os.SystemClock.elapsedRealtime()
                            val durChanged = durMs > 0L && kotlin.math.abs(durMs - lastDurationMs) > 1000L
                            val seeked = posMs >= 0L && (lastPositionMs < 0L || kotlin.math.abs(posMs - lastPositionMs) > 3500L)
                            lastPositionMs = posMs
                            if (durMs > 0L) lastDurationMs = durMs
                            if (vidW > 0 && vidH > 0 && (vidW != lastPipAspectW || vidH != lastPipAspectH)) {
                                lastPipAspectW = vidW
                                lastPipAspectH = vidH
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && isVideoPlaying) {
                                    buildPipParams()?.let { params ->
                                        try { setPictureInPictureParams(params) } catch (_: Exception) {}
                                    }
                                }
                            }
                            if (isMediaPlaying && resolveBackgroundPlayMode() != "off" &&
                                (durChanged || seeked || (now - lastProgressSyncElapsedMs) >= 4500L)
                            ) {
                                lastProgressSyncElapsedMs = now
                                MediaPlaybackService.syncProgress(this@PwaAppActivity, posMs, durMs)
                            }
                        }
                    }
                ),
                "OmarvioMedia"
            )
            addJavascriptInterface(
                OmarvioShieldTelemetryBridge { "pwa" },
                "OmarvioShieldTelemetry"
            )

            webChromeClient = OmarVioWebChromeClient(
                onTitleReceived = { t ->
                    if (t.isNotBlank()) currentTitleState.value = t
                },
                onShowFilePicker = { callback, params ->
                    pendingFileCallback?.onReceiveValue(null)
                    pendingFileCallback = callback
                    try {
                        pendingCameraOutputUri = null
                        val finalIntent = buildReliableUploadChooserIntent(this@PwaAppActivity, params) { camUri ->
                            pendingCameraOutputUri = camUri
                        }
                        fileChooserLauncher.launch(finalIntent)
                        true
                    } catch (_: Exception) {
                        pendingFileCallback = null
                        pendingCameraOutputUri = null
                        false
                    }
                },
                onEnterFullscreen = { view, cb ->
                    fullscreenFrame.removeAllViews()
                    (view.parent as? ViewGroup)?.removeView(view)
                    fullscreenFrame.addView(view)
                    fullscreenFrame.visibility = View.VISIBLE
                    customFullscreenView = view
                    customFullscreenCallback = cb
                },
                onExitFullscreen = {
                    fullscreenFrame.removeAllViews()
                    fullscreenFrame.visibility = View.GONE
                    customFullscreenView = null
                    customFullscreenCallback = null
                },
                onOpenNewTabUrl = { nextUrl ->
                    startActivity(
                        Intent(this@PwaAppActivity, MainActivity::class.java).apply {
                            action = Intent.ACTION_VIEW
                            data = Uri.parse(nextUrl)
                        }
                    )
                },
                onPermissionRequestCallback = { req ->
                    val needed = mutableListOf<String>()
                    if (req.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                        ContextCompat.checkSelfPermission(this@PwaAppActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                    ) {
                        needed.add(Manifest.permission.CAMERA)
                    }
                    if (req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                        ContextCompat.checkSelfPermission(this@PwaAppActivity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
                    ) {
                        needed.add(Manifest.permission.RECORD_AUDIO)
                    }
                    if (needed.isEmpty()) {
                        val grantable = req.resources.filter {
                            it == PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID ||
                                it == PermissionRequest.RESOURCE_VIDEO_CAPTURE ||
                                it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                        }.toTypedArray()
                        if (grantable.isNotEmpty()) req.grant(grantable) else req.deny()
                    } else {
                        pendingPermissionRequest?.deny()
                        pendingPermissionRequest = req
                        runtimePermissionLauncher.launch(needed.toTypedArray())
                    }
                }
            )

            webViewClient = OmarVioWebViewClient(
                context = this@PwaAppActivity,
                onPageTitleChanged = { t -> if (t.isNotBlank()) currentTitleState.value = t },
                onUrlChanged = {},
                onLoadingStateChanged = {},
                assetLoader = assetLoader,
                harmonizeWebPageProvider = { prefs.getBoolean("force_dark_web", true) }
            )
            loadUrl(rawUrl)
        }
        pwaWebView = wv

        val chromeOverlay = ComposeView(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setContent {
                val p = rememberAnimatedOmarvioPalette(activeThemeMode)
                val titleText by currentTitleState
                Box(modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.systemBars)) {
                    if (displayMode == "minimal-ui") {
                        Row(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(10.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(p.sheetBg.copy(alpha = 0.88f))
                                .border(1.dp, p.border, RoundedCornerShape(16.dp))
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = titleText,
                                color = p.textPrimary,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.widthIn(max = 140.dp)
                            )
                            Icon(
                                OmarvioIcons.Default.Refresh,
                                contentDescription = "Reload",
                                tint = p.accentCyan,
                                modifier = Modifier.size(16.dp).clickable { wv.reload() }
                            )
                            Icon(
                                OmarvioIcons.Default.Close,
                                contentDescription = "Close",
                                tint = p.textMuted,
                                modifier = Modifier.size(16.dp).clickable { finish() }
                            )
                        }
                    }
                }
                BackHandler {
                    when {
                        customFullscreenView != null -> {
                            customFullscreenCallback?.onCustomViewHidden()
                            fullscreenFrame.visibility = View.GONE
                            customFullscreenView = null
                        }
                        wv.canGoBack() -> wv.goBack()
                        else -> finish()
                    }
                }
            }
        }

        chromeOverlayView = chromeOverlay

        val paddedHost = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            fitsSystemWindows = true
            addView(wv)
        }
        root.addView(paddedHost)
        root.addView(chromeOverlay)
        root.addView(fullscreenFrame)
        setContentView(root)
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        val mode = resolveBackgroundPlayMode()
        if (mode == "pip" && isVideoPlaying && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                buildPipParams()?.let { enterPictureInPictureMode(it) }
            } catch (_: Exception) {
            }
        }
    }

    override fun onPictureInPictureModeChanged(
        isInPictureInPictureMode: Boolean,
        newConfig: Configuration
    ) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        chromeOverlayView?.visibility = if (isInPictureInPictureMode) View.GONE else View.VISIBLE
        val wv = pwaWebView ?: return
        if (isInPictureInPictureMode) {
            rootLayoutRef?.setBackgroundColor(AndroidColor.BLACK)
            wv.setBackgroundColor(AndroidColor.BLACK)
            val hasNativeFullscreen = fullscreenFrameRef?.visibility == View.VISIBLE && (fullscreenFrameRef?.childCount ?: 0) > 0
            if (!hasNativeFullscreen) {
                OmarVioWebViewClient.enterPipCinema(wv)
            }
        } else {
            rootLayoutRef?.setBackgroundColor(lastPageBgColor)
            wv.setBackgroundColor(lastPageBgColor)
            OmarVioWebViewClient.exitPipCinema(wv)
        }
    }

    override fun onPause() {
        super.onPause()
        val allowBg = resolveBackgroundPlayMode() != "off"
        pwaWebView?.let { owv ->
            owv.keepAliveInBackground = isMediaPlaying && allowBg
            owv.syncKeepAliveVisibility()
        }
        if (!isMediaPlaying || !allowBg) {
            pwaWebView?.onPause()
        } else {
            try {
                pwaWebView?.onResume()
                pwaWebView?.resumeTimers()
            } catch (_: Exception) {}
        }
    }

    override fun onStop() {
        super.onStop()
        val allowBg = resolveBackgroundPlayMode() != "off"
        if (isMediaPlaying && allowBg) {
            pwaWebView?.let { owv ->
                owv.keepAliveInBackground = true
                owv.syncKeepAliveVisibility()
            }
            try {
                pwaWebView?.onResume()
                pwaWebView?.resumeTimers()
            } catch (_: Exception) {}
        }
    }

    override fun onResume() {
        super.onResume()
        pwaWebView?.onResume()
        try {
            pwaWebView?.resumeTimers()
        } catch (_: Exception) {}
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(mediaCommandReceiver)
        } catch (_: Exception) {
        }
        if (isMediaPlaying) {
            MediaPlaybackService.syncPlayback(this, false)
        }
        try {
            pwaWebView?.destroy()
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
