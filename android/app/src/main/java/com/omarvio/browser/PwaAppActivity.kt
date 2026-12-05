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
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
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

    private var pwaWebView: WebView? = null
    private var isMediaPlaying: Boolean = false
    private var isVideoPlaying: Boolean = false
    private var mediaTitle: String = "OMARVIO App"
    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingCameraOutputUri: Uri? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null

    private val mediaCommandReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val cmd = intent?.getStringExtra(MediaPlaybackService.EXTRA_CMD) ?: return
            val wv = pwaWebView ?: return
            when (cmd) {
                "toggle" -> wv.evaluateJavascript(
                    "(function(){var m=document.querySelector('video,audio');if(m){if(m.paused)m.play().catch(function(){});else m.pause();}})();",
                    null
                )
                "stop" -> wv.evaluateJavascript(
                    "(function(){document.querySelectorAll('video,audio').forEach(function(m){m.pause();});})();",
                    null
                )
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
            cb.onReceiveValue(uris)
        }

    @Keep
    private class PwaMediaBridge(
        private val onUpdate: (playing: Boolean, title: String, hasVideo: Boolean) -> Unit
    ) {
        @JavascriptInterface
        fun onPlaybackState(playing: Boolean, title: String?, artist: String?, hasVideo: Boolean) {
            onUpdate(playing, title.orEmpty().ifBlank { artist.orEmpty() }, hasVideo)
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

        val root = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(AndroidColor.parseColor(pal.androidPageBgHex))
        }
        val fullscreenFrame = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(AndroidColor.BLACK)
            visibility = View.GONE
        }

        val currentTitleState = mutableStateOf(appTitle)
        val mainHandler = Handler(Looper.getMainLooper())
        var customFullscreenView: View? = null
        var customFullscreenCallback: WebChromeClient.CustomViewCallback? = null

        val wv = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(AndroidColor.parseColor(pal.androidPageBgHex))
            setLayerType(View.LAYER_TYPE_NONE, null)
            AdBlockEngine.currentPageHost = try { Uri.parse(rawUrl).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                useWideViewPort = true
                loadWithOverviewMode = true
                layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
                textZoom = effectiveWebViewTextZoom(this@PwaAppActivity, prefs.getInt("text_zoom_percent", 100))
                setSupportZoom(true)
                builtInZoomControls = true
                displayZoomControls = false
                cacheMode = if (isNetworkOnline(this@PwaAppActivity)) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_CACHE_ELSE_NETWORK
                userAgentString = MOBILE_USER_AGENT
                val useDark = prefs.getBoolean("force_dark_web", true) && !pal.isLight && AdBlockEngine.shouldAllowForceDarkForUrl(rawUrl)
                if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                    WebSettingsCompat.setAlgorithmicDarkeningAllowed(this, useDark)
                }
            }
            CookieManager.getInstance().setAcceptCookie(true)
            val allowPwaCookies = !prefs.getBoolean("block_third_party_cookies", true) ||
                AdBlockEngine.shouldAllowThirdPartyCookiesForPage(rawUrl)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, allowPwaCookies)

            addJavascriptInterface(
                PwaMediaBridge { playing, title, hasVideo ->
                    mainHandler.post {
                        isMediaPlaying = playing
                        isVideoPlaying = hasVideo && playing
                        val resolved = title.ifBlank { currentTitleState.value }
                        mediaTitle = resolved
                        MediaPlaybackService.syncPlayback(this@PwaAppActivity, playing, resolved, rawUrl)
                    }
                },
                "OmarvioMedia"
            )

            webChromeClient = OmarVioWebChromeClient(
                onTitleReceived = { t ->
                    if (t.isNotBlank()) currentTitleState.value = t
                },
                onShowFilePicker = { callback, params ->
                    pendingFileCallback?.onReceiveValue(null)
                    pendingFileCallback = callback
                    try {
                        val acceptTypes = params?.acceptTypes?.joinToString(",").orEmpty()
                        val wantsCamera = params?.isCaptureEnabled == true || acceptTypes.contains("image", true) || acceptTypes.contains("video", true)
                        var camIntent: Intent? = null
                        if (wantsCamera && ContextCompat.checkSelfPermission(this@PwaAppActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            val capFile = File(cacheDir, "pwa_cam_${System.currentTimeMillis()}.jpg")
                            val capUri = FileProvider.getUriForFile(this@PwaAppActivity, "$packageName.fileprovider", capFile)
                            pendingCameraOutputUri = capUri
                            camIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                                putExtra(MediaStore.EXTRA_OUTPUT, capUri)
                                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            }
                        }
                        val contentIntent = params?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                        }
                        val finalIntent = if (camIntent != null && params?.isCaptureEnabled == true) {
                            camIntent
                        } else if (camIntent != null) {
                            Intent(Intent.ACTION_CHOOSER).apply {
                                putExtra(Intent.EXTRA_INTENT, contentIntent)
                                putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camIntent))
                            }
                        } else {
                            contentIntent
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
        val prefs = getSharedPreferences("omarvio_browser_prefs", Context.MODE_PRIVATE)
        val pipEnabled = prefs.getBoolean("background_media_pip_enabled", true)
        if (pipEnabled && isVideoPlaying && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                enterPictureInPictureMode(
                    PictureInPictureParams.Builder()
                        .setAspectRatio(Rational(16, 9))
                        .build()
                )
            } catch (_: Exception) {
            }
        }
    }

    override fun onPause() {
        super.onPause()
        if (!isMediaPlaying) {
            pwaWebView?.onPause()
        }
    }

    override fun onResume() {
        super.onResume()
        pwaWebView?.onResume()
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
