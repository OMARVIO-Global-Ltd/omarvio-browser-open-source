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

internal data class PwaManifestMetadata(
    val title: String,
    val startUrl: String,
    val themeColor: String,
    val displayMode: String,
    val iconUrl: String
)

internal fun loadInstalledPwas(prefs: SharedPreferences): List<InstalledPwaEntry> {
    val raw = prefs.getString(INSTALLED_PWAS_PREFS_KEY, "[]") ?: "[]"
    val list = mutableListOf<InstalledPwaEntry>()
    try {
        val arr = JSONArray(raw)
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            val sUrl = o.optString("startUrl", "").trim()
            if (sUrl.isNotEmpty()) {
                list.add(
                    InstalledPwaEntry(
                        id = o.optString("id", "pwa_${sUrl.hashCode()}"),
                        title = o.optString("title", "OMARVIO Web App"),
                        startUrl = sUrl,
                        themeColor = o.optString("themeColor", ""),
                        displayMode = o.optString("displayMode", "standalone"),
                        installedAt = o.optLong("installedAt", System.currentTimeMillis())
                    )
                )
            }
        }
    } catch (_: Exception) {
    }
    return list
}

internal fun saveInstalledPwas(prefs: SharedPreferences, entries: List<InstalledPwaEntry>) {
    val arr = JSONArray()
    entries.take(40).forEach { e ->
        arr.put(
            JSONObject().apply {
                put("id", e.id)
                put("title", e.title)
                put("startUrl", e.startUrl)
                put("themeColor", e.themeColor)
                put("displayMode", e.displayMode)
                put("installedAt", e.installedAt)
            }
        )
    }
    prefs.edit().putString(INSTALLED_PWAS_PREFS_KEY, arr.toString()).apply()
}

internal fun launchInstalledPwaActivity(
    context: Context,
    startUrl: String,
    title: String,
    themeColor: String = "",
    displayMode: String = "standalone"
) {
    val intent = Intent(context, PwaAppActivity::class.java).apply {
        action = Intent.ACTION_VIEW
        data = Uri.parse(startUrl)
        putExtra(PwaAppActivity.EXTRA_START_URL, startUrl)
        putExtra(PwaAppActivity.EXTRA_APP_TITLE, title)
        putExtra(PwaAppActivity.EXTRA_THEME_COLOR, themeColor)
        putExtra(PwaAppActivity.EXTRA_DISPLAY_MODE, displayMode)
        addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_NEW_DOCUMENT or
                Intent.FLAG_ACTIVITY_MULTIPLE_TASK
        )
    }
    context.startActivity(intent)
}

internal fun fetchPwaManifestMetadata(
    pageUrl: String,
    manifestUrl: String,
    fallbackTitle: String
): Pair<PwaManifestMetadata, Bitmap?> {
    var title = fallbackTitle
    var startUrl = pageUrl
    var themeColor = ""
    var displayMode = "standalone"
    var iconUrl = ""
    var iconBmp: Bitmap? = null

    if (manifestUrl.startsWith("http://") || manifestUrl.startsWith("https://")) {
        try {
            val conn = (URL(manifestUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 5000
                readTimeout = 5000
                setRequestProperty("User-Agent", MOBILE_USER_AGENT)
            }
            if (conn.responseCode in 200..299) {
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(body)
                val shortName = json.optString("short_name", "").trim()
                val fullName = json.optString("name", "").trim()
                if (shortName.isNotEmpty() || fullName.isNotEmpty()) {
                    title = (shortName.ifBlank { fullName }).take(28)
                }
                val rawStart = json.optString("start_url", "").trim()
                if (rawStart.isNotEmpty()) {
                    startUrl = try {
                        URL(URL(manifestUrl), rawStart).toString()
                    } catch (_: Exception) {
                        pageUrl
                    }
                }
                themeColor = json.optString("theme_color", "").trim()
                val rawDisplay = json.optString("display", "standalone").trim().lowercase()
                if (rawDisplay in setOf("standalone", "fullscreen", "minimal-ui")) {
                    displayMode = rawDisplay
                }
                val icons = json.optJSONArray("icons")
                if (icons != null && icons.length() > 0) {
                    var bestScore = -1
                    for (i in 0 until icons.length()) {
                        val iconObj = icons.optJSONObject(i) ?: continue
                        val src = iconObj.optString("src", "").trim()
                        if (src.isEmpty() || src.endsWith(".svg", true)) continue
                        val sizesStr = iconObj.optString("sizes", "0x0")
                        val sizeScore = sizesStr.split(" ").maxOfOrNull { part ->
                            part.substringBefore("x").toIntOrNull() ?: 0
                        } ?: 0
                        if (sizeScore >= bestScore) {
                            bestScore = sizeScore
                            iconUrl = try {
                                URL(URL(manifestUrl), src).toString()
                            } catch (_: Exception) {
                                ""
                            }
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    if (iconUrl.startsWith("http://") || iconUrl.startsWith("https://")) {
        try {
            val iconConn = (URL(iconUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 4500
                readTimeout = 4500
                setRequestProperty("User-Agent", MOBILE_USER_AGENT)
            }
            if (iconConn.responseCode in 200..299) {
                iconBmp = iconConn.inputStream.use { BitmapFactory.decodeStream(it) }
            }
        } catch (_: Exception) {
        }
    }
    return PwaManifestMetadata(title, startUrl, themeColor, displayMode, iconUrl) to iconBmp
}

internal const val MOBILE_USER_AGENT =
    "Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36"
internal const val DESKTOP_USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36"

@Volatile
private var cachedDynamicMobileUa: String = ""
@Volatile
private var cachedDynamicDesktopUa: String = ""
private val CHROME_VERSION_REGEX = Regex("""Chrome/(\d+(?:\.\d+){0,3})""")

internal fun getEffectiveMobileUserAgent(context: Context): String {
    val cached = cachedDynamicMobileUa
    if (cached.isNotEmpty()) return cached
    return try {
        val raw = android.webkit.WebSettings.getDefaultUserAgent(context).orEmpty().trim()
        if (raw.isNotEmpty()) {
            // Strip only the "; wv" WebView marker so Google/Microsoft/OAuth treat it as standard Chromium while matching Sec-CH-UA
            val cleaned = raw
                .replace("; wv)", ")")
                .replace("; wv;", ";")
                .replace(Regex("""\s{2,}"""), " ")
                .trim()
            val resolved = if (cleaned.contains("Chrome/")) cleaned else MOBILE_USER_AGENT
            cachedDynamicMobileUa = resolved
            resolved
        } else {
            MOBILE_USER_AGENT
        }
    } catch (_: Exception) {
        MOBILE_USER_AGENT
    }
}

internal fun getEffectiveDesktopUserAgent(context: Context): String {
    val cached = cachedDynamicDesktopUa
    if (cached.isNotEmpty()) return cached
    return try {
        val mobile = getEffectiveMobileUserAgent(context)
        val ver = CHROME_VERSION_REGEX.find(mobile)?.groupValues?.getOrNull(1) ?: "133.0.0.0"
        val major = ver.substringBefore('.')
        val normalizedVer = if (ver.contains('.')) ver else "$major.0.0.0"
        val resolved = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$normalizedVer Safari/537.36"
        cachedDynamicDesktopUa = resolved
        resolved
    } catch (_: Exception) {
        DESKTOP_USER_AGENT
    }
}


internal fun createWebsiteLauncherBitmap(
    context: Context,
    label: String,
    url: String,
    favicon: Bitmap? = null
): Bitmap {
    val size = 192
    val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    val lower = url.lowercase()
    bgPaint.color = when {
        lower.contains("youtube.com") || lower.contains("youtu.be") -> AndroidColor.parseColor("#DC2626")
        lower.contains("facebook.com") -> AndroidColor.parseColor("#1877F2")
        lower.contains("google.") -> AndroidColor.parseColor("#2563EB")
        else -> AndroidColor.parseColor("#0F172A")
    }
    canvas.drawRoundRect(RectF(6f, 6f, (size - 6).toFloat(), (size - 6).toFloat()), 44f, 44f, bgPaint)

    val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 6f
        color = AndroidColor.parseColor("#38BDF8")
    }
    canvas.drawRoundRect(RectF(8f, 8f, (size - 8).toFloat(), (size - 8).toFloat()), 42f, 42f, ringPaint)

    if (favicon != null && !favicon.isRecycled && favicon.width > 0 && favicon.height > 0) {
        val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = AndroidColor.WHITE
        }
        canvas.drawRoundRect(RectF(26f, 26f, (size - 26).toFloat(), (size - 26).toFloat()), 30f, 30f, cardPaint)
        val iconDest = android.graphics.Rect(34, 34, size - 34, size - 34)
        canvas.drawBitmap(favicon, null, iconDest, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG))
        return bmp
    }

    val logoRes = brandLogoResId(url) ?: brandLogoResId(label)
    if (logoRes != null) {
        val drawable = ContextCompat.getDrawable(context, logoRes)
        if (drawable != null) {
            val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = AndroidColor.parseColor("#F8FAFC")
            }
            canvas.drawRoundRect(RectF(24f, 24f, (size - 24).toFloat(), (size - 24).toFloat()), 32f, 32f, cardPaint)
            drawable.setBounds(34, 34, size - 34, size - 34)
            drawable.draw(canvas)
            return bmp
        }
    }

    val letter = label.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "O"
    val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = AndroidColor.WHITE
        textSize = 92f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        textAlign = Paint.Align.CENTER
    }
    val textY = (size / 2f) - ((textPaint.descent() + textPaint.ascent()) / 2f)
    canvas.drawText(letter, size / 2f, textY, textPaint)
    return bmp
}

internal fun isLauncherPinningSupported(context: Context): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        try {
            context.getSystemService(ShortcutManager::class.java)?.isRequestPinShortcutSupported == true
        } catch (_: Exception) {
            false
        }
    } else {
        true
    }
}

internal fun openAppShortcutPermissionSettings(context: Context) {
    val pkg = context.packageName
    val candidates = listOf(
        Intent("miui.intent.action.APP_PERM_EDITOR").apply {
            setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
            putExtra("extra_pkgname", pkg)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        },
        Intent("miui.intent.action.APP_PERM_EDITOR").apply {
            putExtra("extra_pkgname", pkg)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        },
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", pkg, null)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    )
    for (intent in candidates) {
        try {
            context.startActivity(intent)
            Toast.makeText(
                context,
                "Permissions -> Other permissions -> 'Home screen shortcuts' -> Always allow চালু করুন",
                Toast.LENGTH_LONG
            ).show()
            return
        } catch (_: Exception) {
        }
    }
}

@Suppress("DEPRECATION")
internal fun pinWebsiteToAndroidLauncher(
    context: Context,
    rawUrl: String,
    rawTitle: String,
    favicon: Bitmap? = null,
    themeColor: String = "",
    displayMode: String = "standalone",
    isPwaApp: Boolean = true
): Boolean {
    return try {
        val targetUrl = if (rawUrl.isBlank()) WEB_HUB_URL else rawUrl.trim()
        val hostLabel = try {
            Uri.parse(targetUrl).host?.removePrefix("www.") ?: "Website"
        } catch (_: Exception) {
            "Website"
        }
        val cleanLabel = rawTitle.ifBlank { hostLabel }.take(24)
        val launchIntent = if (isPwaApp) {
            Intent(context, PwaAppActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse(targetUrl)
                putExtra(PwaAppActivity.EXTRA_START_URL, targetUrl)
                putExtra(PwaAppActivity.EXTRA_APP_TITLE, cleanLabel)
                putExtra(PwaAppActivity.EXTRA_THEME_COLOR, themeColor)
                putExtra(PwaAppActivity.EXTRA_DISPLAY_MODE, displayMode)
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_NEW_DOCUMENT or
                        Intent.FLAG_ACTIVITY_MULTIPLE_TASK
                )
            }
        } else {
            Intent(context, MainActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse(targetUrl)
                putExtra("extra_pwa_standalone", true)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
        }
        val iconBmp = createWebsiteLauncherBitmap(context, cleanLabel, targetUrl, favicon)
        val shortcutId = "omarvio_pin_${targetUrl.lowercase().hashCode()}"

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val shortcutManager = context.getSystemService(ShortcutManager::class.java)
            if (shortcutManager != null) {
                val info = ShortcutInfo.Builder(context, shortcutId)
                    .setShortLabel(cleanLabel)
                    .setLongLabel(cleanLabel)
                    .setIcon(AndroidIcon.createWithBitmap(iconBmp))
                    .setIntent(launchIntent)
                    .build()

                // Keep long-press dynamic app shortcuts updated too
                try {
                    val maxDyn = shortcutManager.maxShortcutCountPerActivity.coerceIn(1, 5)
                    val existingDyn = shortcutManager.dynamicShortcuts
                        .filterNot { it.id == shortcutId }
                        .take((maxDyn - 1).coerceAtLeast(0))
                    shortcutManager.dynamicShortcuts = listOf(info) + existingDyn
                } catch (_: Exception) {
                }

                try {
                    if (shortcutManager.pinnedShortcuts.any { it.id == shortcutId }) {
                        shortcutManager.updateShortcuts(listOf(info))
                    }
                } catch (_: Exception) {
                }

                if (shortcutManager.isRequestPinShortcutSupported) {
                    val callbackIntent = Intent("com.omarvio.browser.ACTION_SHORTCUT_PINNED").apply {
                        setPackage(context.packageName)
                        putExtra("shortcut_title", cleanLabel)
                    }
                    val pinCallback = PendingIntent.getBroadcast(
                        context,
                        shortcutId.hashCode(),
                        callbackIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    if (shortcutManager.requestPinShortcut(info, pinCallback.intentSender)) {
                        return true
                    }
                }
            }
        }

        // Legacy OEM launcher fallback broadcast (for pre-Oreo or third-party launchers)
        val legacyIntent = Intent("com.android.launcher.action.INSTALL_SHORTCUT").apply {
            putExtra(Intent.EXTRA_SHORTCUT_INTENT, launchIntent)
            putExtra(Intent.EXTRA_SHORTCUT_NAME, cleanLabel)
            putExtra(Intent.EXTRA_SHORTCUT_ICON, iconBmp)
            putExtra("duplicate", false)
        }
        context.sendBroadcast(legacyIntent)
        true
    } catch (_: Exception) {
        false
    }
}
