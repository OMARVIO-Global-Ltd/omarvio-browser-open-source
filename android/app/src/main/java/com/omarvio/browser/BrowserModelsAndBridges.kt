package com.omarvio.browser

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.DownloadManager
import android.app.PendingIntent
import android.app.PictureInPictureParams
import android.content.BroadcastReceiver
import android.content.ComponentCallbacks2
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color as AndroidColor
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.Icon as AndroidIcon
import android.media.AudioAttributes
import android.media.ExifInterface
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Debug
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.Process
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Base64
import android.util.Rational
import android.view.ActionMode
import android.view.Gravity
import android.view.MenuItem
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.Keep
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import com.omarvio.browser.OmarvioIcons as Icons
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.zip.ZipInputStream
import kotlin.random.Random

internal const val WEB_HUB_URL = "${OmarvioBinding.WEB_DOMAIN}/"
internal const val OFFLINE_HUB_URL = "https://appassets.androidplatform.net/assets/ui/index.html"

internal fun resolvePreferredHubUrl(context: Context): String {
    return try {
        context.assets.open("ui/index.html").close()
        "$OFFLINE_HUB_URL?androidShell=1"
    } catch (_: Exception) {
        "${WEB_HUB_URL}?androidShell=1"
    }
}

internal const val DIRECT_POLLINATIONS_AI_URL = "https://text.pollinations.ai/"
internal const val STATIC_RELEASE_JSON_URL = "${OmarvioBinding.WEB_DOMAIN}/apk-release.json"
internal const val GITHUB_RAW_RELEASE_URL = OmarvioBinding.GITHUB_RAW_RELEASE_URL
internal const val GITHUB_RELEASES_API_URL = "https://api.github.com/repos/${OmarvioBinding.PUBLIC_APK_REPO}/releases/latest"
internal const val DEFAULT_GITHUB_APK_URL = OmarvioBinding.DEFAULT_GITHUB_APK_URL
internal const val PREFS_NAME = "omarvio_browser_prefs"
internal const val DOWNLOADS_PREFS_KEY = "downloads_json"
internal const val NATIVE_SHORTCUTS_PREFS_KEY = "native_shortcuts_v1_json"
internal const val INSTALLED_PWAS_PREFS_KEY = "omarvio_installed_pwas_v1"

internal fun formatOmniboxDisplayUrl(rawUrl: String): String {
    val clean = rawUrl.trim()
    if (clean.isEmpty()) return ""
    if (clean.startsWith("https://appassets.androidplatform.net", ignoreCase = true)) {
        return "omarvio.app"
    }
    val stripped = clean
        .removePrefix("https://")
        .removePrefix("http://")
        .removePrefix("www.")
    return if (stripped.endsWith("/") && stripped.count { it == '/' } == 1) {
        stripped.dropLast(1)
    } else {
        stripped
    }
}

internal fun isSearchResultsPageUrl(rawUrl: String): Boolean {
    val clean = rawUrl.trim()
    if (clean.isEmpty()) return false
    return try {
        val uri = Uri.parse(clean)
        val host = uri.host?.lowercase().orEmpty()
        val path = uri.path?.lowercase().orEmpty()
        val query = uri.encodedQuery?.lowercase().orEmpty()
        if (host.contains("google.") && (path.startsWith("/search") || path == "/webhp" || query.contains("q="))) return true
        if (host.endsWith("bing.com") && path.startsWith("/search")) return true
        if (host.endsWith("duckduckgo.com") && query.contains("q=")) return true
        if (host == "search.brave.com" && (path.startsWith("/search") || query.contains("q="))) return true
        if (host.endsWith("yahoo.com") && (host.startsWith("search.") || path.startsWith("/search"))) return true
        if (host.endsWith("ecosia.org") && path.startsWith("/search")) return true
        if (host.endsWith("startpage.com") && (path.contains("/search") || query.contains("query="))) return true
        if (host.endsWith("qwant.com") && query.contains("q=")) return true
        false
    } catch (_: Exception) {
        false
    }
}

internal fun effectiveWebViewTextZoom(context: Context, userZoomPercent: Int): Int {
    val sysFontScale = context.resources.configuration.fontScale.coerceIn(0.85f, 1.8f)
    return (userZoomPercent / sysFontScale).toInt().coerceIn(50, 200)
}


internal fun isNetworkOnline(context: Context): Boolean {
    return try {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return true
        val net = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(net) ?: return false
        caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    } catch (_: Exception) {
        true
    }
}

internal fun normalizeModeUrl(rawUrl: String, isDesktop: Boolean): String {
    if (rawUrl.isBlank()) return rawUrl
    return try {
        val uri = Uri.parse(rawUrl)
        val host = (uri.host ?: "").lowercase()
        val builder = uri.buildUpon()
        if (isDesktop) {
            when (host) {
                "m.youtube.com", "youtube.com", "m.m.youtube.com" -> {
                    builder.authority("www.youtube.com")
                    val existing = uri.queryParameterNames.filter { it != "persist_app" && it != "app" }
                    builder.clearQuery()
                    existing.forEach { k -> uri.getQueryParameters(k).forEach { v -> builder.appendQueryParameter(k, v) } }
                    builder.appendQueryParameter("app", "desktop")
                    builder.build().toString()
                }
                "m.facebook.com", "mbasic.facebook.com", "facebook.com", "m.m.facebook.com", "www.m.facebook.com" -> {
                    builder.authority("www.facebook.com").build().toString()
                }
                "m.wikipedia.org", "wikipedia.org", "m.m.wikipedia.org" -> {
                    builder.authority("www.wikipedia.org").build().toString()
                }
                else -> rawUrl
            }
        } else {
            when (host) {
                "www.youtube.com", "youtube.com", "m.m.youtube.com" -> {
                    builder.authority("m.youtube.com")
                    val existing = uri.queryParameterNames.filter { it != "app" || uri.getQueryParameter(it) != "desktop" }
                    builder.clearQuery()
                    existing.forEach { k -> uri.getQueryParameters(k).forEach { v -> builder.appendQueryParameter(k, v) } }
                    builder.build().toString()
                }
                "www.facebook.com", "facebook.com", "m.m.facebook.com", "www.m.facebook.com" -> {
                    builder.authority("m.facebook.com").build().toString()
                }
                "www.wikipedia.org", "wikipedia.org", "m.m.wikipedia.org" -> {
                    builder.authority("m.wikipedia.org").build().toString()
                }
                else -> rawUrl
            }
        }
    } catch (_: Exception) {
        rawUrl
    }
}


internal data class NativeShortcut(
    val name: String,
    val url: String,
    val badge: String,
    val bgColor: Color,
    val textColor: Color = Color.White
)

internal data class NativeSearchEngine(
    val id: String,
    val label: String,
    val subtitle: String,
    val badge: String,
    val badgeColor: Color,
    val searchBase: String
)

internal data class BrowserTabState(
    val id: String,
    val title: String = "New Tab",
    val url: String = "",
    val isIncognito: Boolean = false,
    val isSandboxed: Boolean = false,
    val isDesktopMode: Boolean = false,
    val isSleeping: Boolean = false,
    val savedWebViewState: Bundle? = null
)

internal data class SavedEntry(
    val title: String,
    val url: String
)

internal data class AppUpdateInfo(
    val version: String,
    val versionCode: Int,
    val downloadUrl: String,
    val isDownloading: Boolean = false
)

internal data class HttpsOnlyWarningState(
    val httpUrl: String,
    val httpsUrl: String,
    val reason: String
)

data class DownloadRecord(
    val id: String,
    val dmId: Long,
    val title: String,
    val url: String,
    val localPath: String,
    val mimeType: String,
    val category: String,
    val timestamp: Long,
    val status: String
)

internal fun loadDownloadRecords(prefs: SharedPreferences): List<DownloadRecord> {
    val raw = prefs.getString(DOWNLOADS_PREFS_KEY, "[]") ?: "[]"
    val list = mutableListOf<DownloadRecord>()
    try {
        val arr = JSONArray(raw)
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            list.add(
                DownloadRecord(
                    id = o.optString("id"),
                    dmId = o.optLong("dmId", -1L),
                    title = o.optString("title", "Downloaded File"),
                    url = o.optString("url"),
                    localPath = o.optString("localPath"),
                    mimeType = o.optString("mimeType", "*/*"),
                    category = o.optString("category", "doc"),
                    timestamp = o.optLong("timestamp", System.currentTimeMillis()),
                    status = o.optString("status", "completed")
                )
            )
        }
    } catch (_: Exception) {
    }
    return list
}

internal fun saveDownloadRecords(prefs: SharedPreferences, records: List<DownloadRecord>) {
    val arr = JSONArray()
    records.take(100).forEach { r ->
        arr.put(
            JSONObject().apply {
                put("id", r.id)
                put("dmId", r.dmId)
                put("title", r.title)
                put("url", r.url)
                put("localPath", r.localPath)
                put("mimeType", r.mimeType)
                put("category", r.category)
                put("timestamp", r.timestamp)
                put("status", r.status)
            }
        )
    }
    prefs.edit().putString(DOWNLOADS_PREFS_KEY, arr.toString()).apply()
}

internal class OmarvioJsBridge(
    private val appVersion: String,
    private val trustedHostChecker: () -> Boolean,
    private val onOpenExternalUrl: (String, Boolean) -> Unit,
    private val onSetEngine: (String) -> Unit,
    private val onSetDesktop: (Boolean) -> Unit,
    private val onClearData: () -> Unit,
    private val onSetAdBlock: (Boolean) -> Unit,
    private val onSetBlockCookies: (Boolean) -> Unit,
    private val onSetHttpsOnly: (Boolean) -> Unit,
    private val onSetEnergySaver: (Boolean) -> Unit,
    private val onSetPrivacyConfig: (String) -> Unit,
    private val onOpenDownloads: () -> Unit,
    private val onRegisterDownload: (String, String, String) -> Unit,
    private val onCheckAppUpdate: () -> Unit,
    private val onOpenSettingsModal: () -> Unit,
    private val onPinShortcut: (String, String) -> Boolean,
    private val onGoBack: () -> Boolean = { false },
    private val onGoForward: () -> Boolean = { false },
    private val onExportCleanPdf: (String) -> Boolean = { false },
    private val onSetSplitScreen: (Boolean, String) -> Unit = { _, _ -> },
    private val onOpenSandboxedTab: (String) -> Unit = {},
    private val onOpenFloatingMiniWindow: (String) -> Unit = {},
    private val onFindInPage: (String, Boolean) -> Unit = { _, _ -> },
    private val onLaunchExternal: (String, String) -> Unit = { _, _ -> },
    private val onSetThemeMode: (String) -> Unit = {},
    private val onSetChameleon: (Boolean) -> Unit = {},
    private val onInvalidateAdblockCache: () -> Unit = {},
    private val onSetDoHConfig: (String, String) -> Unit = { _, _ -> },
    private val onOpenNativeQrScanner: () -> Unit = {},
    private val onOpenNativePowerTools: () -> Unit = {},
    private val onOpenNativeLinkClinic: (String) -> Unit = {},
    private val onOpenNativeSiteControls: () -> Unit = {},
    private val onResetTrackerStats: () -> Unit = {},
    private val onStopFindInPage: () -> Unit = {},
    private val onSetSiteControls: (String) -> Unit = {},
    private val onSetSlowNetLite: (Boolean) -> Unit = {},
    private val onSetGpuAcceleration: (Boolean) -> Unit = {},
    private val onTranslatePage: (String, String) -> Unit = { _, _ -> },
    private val onSetAutoScrollSpeed: (Int) -> Unit = {},
    private val onGetNativeProcessMetricsJson: () -> String = { "{}" },
    private val onGetActivePageText: () -> String = { "" },
    private val onGetActiveMediaStreams: () -> String = { "[]" },
    private val onControlActiveMedia: (String) -> Unit = {},
    private val onAutofillGhostProfile: (String) -> Int = { 0 },
    private val onUpdateV247Shields: (String) -> Unit = {},
    private val onSetPersona: (String) -> Unit = {},
    private val onClearEphemeralSession: () -> Unit = {}
) {
    @JavascriptInterface
    fun openUrl(url: String) {
        if (!trustedHostChecker()) return
        if (url.isNotBlank()) onOpenExternalUrl(url, false)
    }

    @JavascriptInterface
    fun openUrl(url: String, isIncognito: Boolean) {
        if (!trustedHostChecker()) return
        if (url.isNotBlank()) onOpenExternalUrl(url, isIncognito)
    }

    @JavascriptInterface
    fun goBack(): Boolean = if (trustedHostChecker()) onGoBack() else false

    @JavascriptInterface
    fun goForward(): Boolean = if (trustedHostChecker()) onGoForward() else false

    @JavascriptInterface
    fun setSearchEngine(engineId: String) {
        if (!trustedHostChecker()) return
        if (engineId.isNotBlank()) onSetEngine(engineId)
    }

    @JavascriptInterface
    fun setDesktopMode(enabled: Boolean) {
        if (!trustedHostChecker()) return
        onSetDesktop(enabled)
    }

    @JavascriptInterface
    fun setAdBlockEnabled(enabled: Boolean) {
        if (!trustedHostChecker()) return
        onSetAdBlock(enabled)
    }

    @JavascriptInterface
    fun setBlockThirdPartyCookies(blocked: Boolean) {
        if (!trustedHostChecker()) return
        onSetBlockCookies(blocked)
    }

    @JavascriptInterface
    fun setHttpsOnly(enabled: Boolean) {
        if (!trustedHostChecker()) return
        onSetHttpsOnly(enabled)
    }

    @JavascriptInterface
    fun setEnergySaver(enabled: Boolean) {
        if (!trustedHostChecker()) return
        onSetEnergySaver(enabled)
    }

    @JavascriptInterface
    fun setPrivacyConfig(jsonConfig: String) {
        if (!trustedHostChecker()) return
        if (jsonConfig.isNotBlank()) onSetPrivacyConfig(jsonConfig)
    }

    @JavascriptInterface
    fun openDownloads() {
        if (!trustedHostChecker()) return
        onOpenDownloads()
    }

    @JavascriptInterface
    fun registerDownload(url: String, title: String, category: String) {
        if (!trustedHostChecker()) return
        if (url.isNotBlank()) onRegisterDownload(url, title, category)
    }

    @JavascriptInterface
    fun checkAppUpdate() {
        if (!trustedHostChecker()) return
        onCheckAppUpdate()
    }

    @JavascriptInterface
    fun openNativeSettings() {
        if (!trustedHostChecker()) return
        onOpenSettingsModal()
    }

    @JavascriptInterface
    fun clearAllData() {
        if (!trustedHostChecker()) return
        onClearData()
    }

    @JavascriptInterface
    fun getAppVersion(): String = appVersion

    @JavascriptInterface
    fun getBlockedCount(): Int = AdBlockEngine.blockedCount.get()

    @JavascriptInterface
    fun pinToHomeScreen(url: String, title: String): Boolean {
        if (!trustedHostChecker()) return false
        return onPinShortcut(url, title)
    }

    @JavascriptInterface
    fun getTabTrackerReport(tabId: String?): String {
        if (!trustedHostChecker()) return "{}"
        return AdBlockEngine.getTabTrackerReportJson(tabId?.takeIf { it.isNotBlank() } ?: "active")
    }

    @JavascriptInterface
    fun setFocusConfig(jsonConfig: String) {
        if (!trustedHostChecker()) return
        AdBlockEngine.setFocusConfigJson(jsonConfig)
    }

    @JavascriptInterface
    fun setChameleonEnabled(enabled: Boolean) {
        if (!trustedHostChecker()) return
        AdBlockEngine.chameleonEnabled = enabled
        onSetChameleon(enabled)
    }

    @JavascriptInterface
    fun setThemeMode(mode: String) {
        if (!trustedHostChecker()) return
        onSetThemeMode(AdBlockEngine.normalizeThemeMode(mode))
    }

    @JavascriptInterface
    fun getThemeMode(): String = AdBlockEngine.normalizeThemeMode(AdBlockEngine.themeMode)

    @JavascriptInterface
    fun setNightFilter(enabled: Boolean, warmth: Int) {
        if (!trustedHostChecker()) return
        AdBlockEngine.nightFilterEnabled = enabled
        AdBlockEngine.nightWarmth = warmth.coerceIn(10, 80)
    }

    @JavascriptInterface
    fun setDoHMode(provider: String) {
        if (!trustedHostChecker()) return
        val raw = provider.trim()
        if (raw.startsWith("custom|", ignoreCase = true)) {
            val customVal = raw.substringAfter('|').trim()
            AdBlockEngine.doHMode = "custom"
            AdBlockEngine.customDoHInput = customVal
            onSetDoHConfig("custom", customVal)
        } else {
            val mode = raw.ifBlank { "system" }
            AdBlockEngine.doHMode = mode
            onSetDoHConfig(mode, AdBlockEngine.customDoHInput)
        }
    }

    @JavascriptInterface
    fun setCustomDoH(provider: String, customInput: String) {
        if (!trustedHostChecker()) return
        val mode = provider.trim().ifBlank { if (customInput.isNotBlank()) "custom" else "system" }
        val customClean = customInput.trim()
        AdBlockEngine.doHMode = mode
        if (customClean.isNotEmpty() || mode == "custom") {
            AdBlockEngine.customDoHInput = customClean
        }
        onSetDoHConfig(mode, customClean)
    }

    @JavascriptInterface
    fun openNativeQrScanner() {
        if (!trustedHostChecker()) return
        onOpenNativeQrScanner()
    }

    @JavascriptInterface
    fun openNativePowerTools() {
        if (!trustedHostChecker()) return
        onOpenNativePowerTools()
    }

    @JavascriptInterface
    fun openNativeLinkClinic(url: String?) {
        if (!trustedHostChecker()) return
        onOpenNativeLinkClinic(url.orEmpty())
    }

    @JavascriptInterface
    fun openNativeSiteControls() {
        if (!trustedHostChecker()) return
        onOpenNativeSiteControls()
    }

    @JavascriptInterface
    fun setClipboardGuard(enabled: Boolean) {
        if (!trustedHostChecker()) return
        AdBlockEngine.clipboardGuardEnabled = enabled
    }

    @JavascriptInterface
    fun exportCleanPdf(title: String?): Boolean {
        if (!trustedHostChecker()) return false
        return onExportCleanPdf(title ?: "OMARVIO_Page")
    }

    @JavascriptInterface
    fun setSplitScreen(enabled: Boolean, secondUrl: String?) {
        if (!trustedHostChecker()) return
        onSetSplitScreen(enabled, secondUrl.orEmpty())
    }

    @JavascriptInterface
    fun openSandboxedTab(url: String) {
        if (!trustedHostChecker()) return
        onOpenSandboxedTab(url)
    }

    @JavascriptInterface
    fun openFloatingMiniWindow(url: String) {
        if (!trustedHostChecker()) return
        onOpenFloatingMiniWindow(url)
    }

    @JavascriptInterface
    fun findInPage(query: String, forward: Boolean) {
        if (!trustedHostChecker()) return
        onFindInPage(query, forward)
    }

    @JavascriptInterface
    fun stopFindInPage() {
        if (!trustedHostChecker()) return
        onStopFindInPage()
    }

    @JavascriptInterface
    fun setSiteControls(jsonMap: String) {
        if (!trustedHostChecker()) return
        onSetSiteControls(jsonMap)
    }

    @JavascriptInterface
    fun setSlowNetLite(enabled: Boolean) {
        if (!trustedHostChecker()) return
        onSetSlowNetLite(enabled)
    }

    @JavascriptInterface
    fun setGpuAcceleration(enabled: Boolean) {
        if (!trustedHostChecker()) return
        onSetGpuAcceleration(enabled)
    }

    @JavascriptInterface
    fun translatePage(targetLang: String, scriptCode: String) {
        if (!trustedHostChecker()) return
        onTranslatePage(targetLang, scriptCode)
    }

    @JavascriptInterface
    fun setAutoScrollSpeed(speed: Int) {
        if (!trustedHostChecker()) return
        onSetAutoScrollSpeed(speed)
    }

    @JavascriptInterface
    fun getNativeProcessMetricsJson(): String {
        if (!trustedHostChecker()) return "{}"
        return onGetNativeProcessMetricsJson()
    }

    @JavascriptInterface
    fun launchExternalAppOrStore(deepLink: String, fallbackWebUrl: String) {
        if (!trustedHostChecker()) return
        onLaunchExternal(deepLink, fallbackWebUrl)
    }

    @JavascriptInterface
    fun invalidateAdblockCache() {
        if (!trustedHostChecker()) return
        onInvalidateAdblockCache()
    }

    @JavascriptInterface
    fun resetTrackerStats() {
        if (!trustedHostChecker()) return
        onResetTrackerStats()
    }

    @JavascriptInterface
    fun vaultProtect(plainText: String): String {
        if (!trustedHostChecker()) return ""
        return HardwareKeyVault.protect(plainText)
    }

    @JavascriptInterface
    fun vaultUnprotect(cipherText: String): String {
        if (!trustedHostChecker()) return ""
        return HardwareKeyVault.unprotect(cipherText)
    }

    @JavascriptInterface
    fun getExtendedPrivacyConfigJson(): String {
        if (!trustedHostChecker()) return "{}"
        return AdBlockEngine.getExtendedConfigJson()
    }

    @JavascriptInterface
    fun getActivePageText(): String {
        if (!trustedHostChecker()) return ""
        return onGetActivePageText()
    }

    @JavascriptInterface
    fun getActiveMediaStreams(): String {
        if (!trustedHostChecker()) return "[]"
        return onGetActiveMediaStreams()
    }

    @JavascriptInterface
    fun controlActiveMedia(optionsJson: String) {
        if (!trustedHostChecker()) return
        onControlActiveMedia(optionsJson)
    }

    @JavascriptInterface
    fun autofillGhostProfile(scriptCode: String): Int {
        if (!trustedHostChecker()) return 0
        return onAutofillGhostProfile(scriptCode)
    }

    @JavascriptInterface
    fun updateV247Shields(json: String) {
        if (!trustedHostChecker()) return
        onUpdateV247Shields(json)
    }

    @JavascriptInterface
    fun setPersona(personaId: String) {
        if (!trustedHostChecker()) return
        onSetPersona(personaId)
    }

    @JavascriptInterface
    fun clearEphemeralSession() {
        if (!trustedHostChecker()) return
        onClearEphemeralSession()
    }
}

internal class OmarvioReaderBridge(
    private val expectedToken: String,
    private val onSpeakParagraph: (String) -> Unit
) {
    @JavascriptInterface
    fun speakParagraph(token: String, text: String) {
        if (token == expectedToken && text.isNotBlank()) {
            onSpeakParagraph(text)
        }
    }
}

internal class OmarvioDownloadBridge(
    private val expectedToken: String,
    private val cacheDir: File,
    private val onSaveDataUri: (String, String, String) -> Unit,
    private val onSaveTempFile: (File, String, String) -> Unit
) {
    private data class ChunkSession(
        val tempFile: File,
        val stream: FileOutputStream,
        val suggestedName: String,
        val mimeType: String
    )

    private val sessions = ConcurrentHashMap<String, ChunkSession>()

    @JavascriptInterface
    fun saveBase64Download(token: String, dataUri: String, suggestedName: String, mimeType: String) {
        if (token == expectedToken && dataUri.startsWith("data:")) {
            onSaveDataUri(dataUri, suggestedName, mimeType)
        }
    }

    @JavascriptInterface
    fun beginChunkedDownload(token: String, suggestedName: String, mimeType: String): String {
        if (token != expectedToken) return ""
        return try {
            val id = "dl_${System.currentTimeMillis()}_${Random.nextInt(1000, 9999)}"
            val tmpDir = File(cacheDir, "blob_chunks").apply { mkdirs() }
            val tmpFile = File(tmpDir, "$id.part")
            val fos = FileOutputStream(tmpFile)
            sessions[id] = ChunkSession(
                tempFile = tmpFile,
                stream = fos,
                suggestedName = suggestedName,
                mimeType = mimeType
            )
            id
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun appendDownloadChunk(token: String, transferId: String, base64Chunk: String): Boolean {
        if (token != expectedToken) return false
        val session = sessions[transferId] ?: return false
        return try {
            if (base64Chunk.isNotEmpty()) {
                val decoded = Base64.decode(base64Chunk, Base64.DEFAULT)
                synchronized(session) {
                    session.stream.write(decoded)
                }
            }
            true
        } catch (_: Exception) {
            cancelChunkedDownload(token, transferId)
            false
        }
    }

    @JavascriptInterface
    fun finishChunkedDownload(token: String, transferId: String) {
        if (token != expectedToken) return
        val session = sessions.remove(transferId) ?: return
        try {
            synchronized(session) {
                session.stream.flush()
                session.stream.close()
            }
            onSaveTempFile(session.tempFile, session.suggestedName, session.mimeType)
        } catch (_: Exception) {
            try { session.tempFile.delete() } catch (_: Exception) {}
        }
    }

    @JavascriptInterface
    fun cancelChunkedDownload(token: String, transferId: String) {
        if (token != expectedToken) return
        val session = sessions.remove(transferId) ?: return
        try { session.stream.close() } catch (_: Exception) {}
        try { session.tempFile.delete() } catch (_: Exception) {}
    }
}

@Keep
internal class OmarvioMediaBridge(
    private val onStateUpdate: (playing: Boolean, title: String, artist: String, hasVideo: Boolean) -> Unit,
    private val onMetrics: (posMs: Long, durMs: Long, vidW: Int, vidH: Int) -> Unit = { _, _, _, _ -> }
) {
    @Keep
    @JavascriptInterface
    fun onPlaybackState(playing: Boolean, title: String?, artist: String?, hasVideo: Boolean) {
        onStateUpdate(playing, title.orEmpty(), artist.orEmpty(), hasVideo)
    }

    @Keep
    @JavascriptInterface
    fun onMediaMetrics(posMs: Long, durMs: Long, vidW: Int, vidH: Int) {
        onMetrics(posMs, durMs, vidW, vidH)
    }
}

internal fun isNewerVersion(remote: String, local: String): Boolean {
    val rParts = remote.split(Regex("[^0-9]+")).filter { it.isNotEmpty() }.mapNotNull { it.toIntOrNull() }
    val lParts = local.split(Regex("[^0-9]+")).filter { it.isNotEmpty() }.mapNotNull { it.toIntOrNull() }
    val maxLen = maxOf(rParts.size, lParts.size)
    for (i in 0 until maxLen) {
        val r = rParts.getOrElse(i) { 0 }
        val l = lParts.getOrElse(i) { 0 }
        if (r > l) return true
        if (r < l) return false
    }
    return false
}
