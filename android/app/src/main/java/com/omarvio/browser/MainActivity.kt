package com.omarvio.browser

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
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
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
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
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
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

internal const val AI_CHAT_API_URL = "${OmarvioBinding.WEB_DOMAIN}/api/ai/chat"
internal const val DIRECT_POLLINATIONS_AI_URL = "https://text.pollinations.ai/"
private const val APK_STATUS_API_URL = "${OmarvioBinding.WEB_DOMAIN}/api/apk-status"
private const val STATIC_RELEASE_JSON_URL = "${OmarvioBinding.WEB_DOMAIN}/apk-release.json"
private const val GITHUB_RAW_RELEASE_URL = OmarvioBinding.GITHUB_RAW_RELEASE_URL
private const val DEFAULT_GITHUB_APK_URL = OmarvioBinding.DEFAULT_GITHUB_APK_URL
private const val PREFS_NAME = "omarvio_browser_prefs"
private const val DOWNLOADS_PREFS_KEY = "downloads_json"
private const val NATIVE_SHORTCUTS_PREFS_KEY = "native_shortcuts_v1_json"
private const val INSTALLED_PWAS_PREFS_KEY = "omarvio_installed_pwas_v1"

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

internal fun effectiveWebViewTextZoom(context: Context, userZoomPercent: Int): Int {
    val sysFontScale = context.resources.configuration.fontScale.coerceIn(0.85f, 1.8f)
    return (userZoomPercent / sysFontScale).toInt().coerceIn(50, 200)
}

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
private const val DESKTOP_USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36"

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

private fun normalizeModeUrl(rawUrl: String, isDesktop: Boolean): String {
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

private fun clearCleanUploadCache(context: Context) {
    try {
        val dir = File(context.cacheDir, "clean_uploads")
        if (dir.exists()) {
            dir.listFiles()?.forEach { it.delete() }
        }
    } catch (_: Exception) {}
}

private fun sanitizeSingleImageUri(context: Context, uri: Uri, index: Int): Uri {
    return try {
        val mime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
        if (!mime.startsWith("image/") || mime.contains("gif") || mime.contains("svg")) {
            return uri
        }
        val orientation = try {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                ExifInterface(stream).getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
            } ?: ExifInterface.ORIENTATION_NORMAL
        } catch (_: Exception) {
            ExifInterface.ORIENTATION_NORMAL
        }

        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, bounds)
        }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return uri

        var sampleSize = 1
        val maxSide = 3840
        while ((bounds.outWidth / sampleSize) > maxSide || (bounds.outHeight / sampleSize) > maxSide) {
            sampleSize *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val decoded = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOpts)
        } ?: return uri

        val matrix = Matrix()
        var needsTransform = true
        when (orientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> {
                matrix.postRotate(90f)
                matrix.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_TRANSVERSE -> {
                matrix.postRotate(270f)
                matrix.postScale(-1f, 1f)
            }
            else -> needsTransform = false
        }

        val finalBmp = if (needsTransform) {
            try {
                Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true).also {
                    if (it !== decoded) decoded.recycle()
                }
            } catch (_: Exception) {
                decoded
            }
        } else {
            decoded
        }

        val dir = File(context.cacheDir, "clean_uploads").apply { mkdirs() }
        val usePng = mime.contains("png")
        val ext = if (usePng) "png" else "jpg"
        val outFile = File(dir, "omarvio_clean_${System.currentTimeMillis()}_$index.$ext")
        FileOutputStream(outFile).use { fos ->
            val fmt = if (usePng) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG
            finalBmp.compress(fmt, if (usePng) 100 else 92, fos)
            fos.flush()
        }
        finalBmp.recycle()
        Uri.fromFile(outFile)
    } catch (_: Throwable) {
        uri
    }
}

private fun sanitizePickedUrisForUpload(context: Context, uris: Array<Uri>): Array<Uri> {
    clearCleanUploadCache(context)
    return Array(uris.size) { idx -> sanitizeSingleImageUri(context, uris[idx], idx) }
}

private fun createWebsiteLauncherBitmap(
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

private fun isLauncherPinningSupported(context: Context): Boolean {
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

private fun openAppShortcutPermissionSettings(context: Context) {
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
private fun pinWebsiteToAndroidLauncher(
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

private data class NativeShortcut(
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

private data class AppUpdateInfo(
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

private fun loadDownloadRecords(prefs: SharedPreferences): List<DownloadRecord> {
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

private fun saveDownloadRecords(prefs: SharedPreferences, records: List<DownloadRecord>) {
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

private class OmarvioJsBridge(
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
    private val onOpenNativeSiteControls: () -> Unit = {}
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
}

private class OmarvioReaderBridge(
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

private class OmarvioDownloadBridge(
    private val expectedToken: String,
    private val onSaveDataUri: (String, String, String) -> Unit
) {
    @JavascriptInterface
    fun saveBase64Download(token: String, dataUri: String, suggestedName: String, mimeType: String) {
        if (token == expectedToken && dataUri.startsWith("data:")) {
            onSaveDataUri(dataUri, suggestedName, mimeType)
        }
    }
}

@Keep
private class OmarvioMediaBridge(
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

private fun isNewerVersion(remote: String, local: String): Boolean {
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

class MainActivity : ComponentActivity() {
    companion object {
        private const val MENU_ID_SPEAK_SELECTION = 9101
        private const val MENU_ID_TRANSLATE_SELECTION = 9102
    }

    private var webView: WebView? = null
    private var isCurrentlyHome: Boolean = true
    private var isSplitActiveFlag: Boolean = false
    private var isAnyMediaPlaying: Boolean = false
    private var isVideoPlaying: Boolean = false
    private var backgroundPlayMode: String = "pip"
    private var backgroundMediaPipEnabled: Boolean = true
    private var rootLayoutRef: FrameLayout? = null
    private var mainColumnRef: LinearLayout? = null
    private var splitContainerRef: LinearLayout? = null
    private var fullscreenHostFrameRef: FrameLayout? = null
    private var topBarRef: ComposeView? = null
    private var bottomBarRef: ComposeView? = null
    private var homeComposeRef: ComposeView? = null
    private var floatingComposeRef: ComposeView? = null
    private var omniboxOverlayRef: ComposeView? = null
    private var splitPaneRef: LinearLayout? = null
    private var isInPipMode: Boolean = false
    private var lastPageBgColor: Int = AndroidColor.BLACK
    private var lastPipAspectW: Int = 16
    private var lastPipAspectH: Int = 9
    private var backToHomeCallback: (() -> Unit)? = null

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
    private var externalIntentUrlState = mutableStateOf<String?>(null)
    private var externalDocumentState = mutableStateOf<LocalDocumentState?>(null)
    private var onDownloadsChangedCallback: (() -> Unit)? = null
    private var onApkUpdateCompletedCallback: (() -> Unit)? = null
    private var onSpeakSelectedTextCallback: ((String) -> Unit)? = null
    private var onTranslateSelectedTextCallback: ((String) -> Unit)? = null
    private var onPreviewImageCallback: ((source: String, localPath: String, title: String) -> Unit)? = null
    private var onOpenLocalDocCallback: ((LocalDocumentState) -> Unit)? = null
    private var onTrimMemoryCallback: ((Int) -> Unit)? = null

    private val mediaCommandReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val cmd = intent?.getStringExtra(MediaPlaybackService.EXTRA_CMD) ?: return
            val wv = webView ?: return
            val pickMediaJs = "var list=Array.prototype.slice.call(document.querySelectorAll('video,audio'));var m=list.find(function(x){return !x.paused&&!x.ended;})||list.find(function(x){return (x.currentSrc||x.src||x.readyState>0)&&!x.ended;})||list[0];"
            when (cmd) {
                "play" -> wv.evaluateJavascript(
                    "(function(){${pickMediaJs}if(m&&m.paused){window.__omarvioUserPaused=false;m.play().catch(function(){});}})();",
                    null
                )
                "pause" -> wv.evaluateJavascript(
                    "(function(){${pickMediaJs}if(m){window.__omarvioUserPaused=true;m.pause();}})();",
                    null
                )
                "toggle" -> wv.evaluateJavascript(
                    "(function(){${pickMediaJs}if(m){if(m.paused){window.__omarvioUserPaused=false;m.play().catch(function(){});}else{window.__omarvioUserPaused=true;m.pause();}}})();",
                    null
                )
                "next" -> wv.evaluateJavascript(
                    "(function(){var b=document.querySelector('.ytp-next-button,[aria-label*=\"Next\" i],[data-testid*=\"next\" i]');if(b&&typeof b.click==='function')b.click();})();",
                    null
                )
                "prev" -> wv.evaluateJavascript(
                    "(function(){var b=document.querySelector('.ytp-prev-button,[aria-label*=\"Previous\" i],[data-testid*=\"prev\" i]');if(b&&typeof b.click==='function'){b.click();}else{try{history.back();}catch(e){}}})();",
                    null
                )
                "seek" -> {
                    val seekMs = intent.getLongExtra(MediaPlaybackService.EXTRA_SEEK_MS, -1L)
                    if (seekMs >= 0L) {
                        val sec = seekMs / 1000.0
                        wv.evaluateJavascript(
                            "(function(){var m=document.querySelector('video,audio');if(m&&isFinite($sec)){m.currentTime=$sec;}})();",
                            null
                        )
                    }
                }
                "stop" -> wv.evaluateJavascript(
                    "(function(){window.__omarvioUserPaused=true;document.querySelectorAll('video,audio').forEach(function(m){m.pause();});})();",
                    null
                )
            }
        }
    }

    @Volatile
    private var pendingApkDownloadId: Long = -1L
    @Volatile
    private var pendingDocumentDownloadId: Long = -1L
    private var pendingInstallTarget: Pair<Long, String>? = null

    private val unknownSourcesLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            val target = pendingInstallTarget ?: return@registerForActivityResult
            pendingInstallTarget = null
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || packageManager.canRequestPackageInstalls()) {
                installApkFile(target.first, target.second)
            } else {
                Toast.makeText(
                    this,
                    "ইনস্টলেশনের অনুমতি না দেওয়ায় Downloads হাব থেকে পরে ইনস্টল করতে পারবেন",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

    private val downloadCompleteReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val id = intent?.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L) ?: -1L
            if (id == -1L) return

            val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            var statusLabel = "completed"
            var resolvedLocalPath = ""
            try {
                val query = DownloadManager.Query().setFilterById(id)
                dm.query(query)?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val statusCol = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS)
                        if (statusCol >= 0 && cursor.getInt(statusCol) == DownloadManager.STATUS_FAILED) {
                            statusLabel = "failed"
                        }
                        val localUriCol = cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
                        if (localUriCol >= 0) {
                            val rawUri = cursor.getString(localUriCol).orEmpty()
                            if (rawUri.startsWith("file://")) {
                                resolvedLocalPath = Uri.parse(rawUri).path.orEmpty()
                            }
                        }
                    }
                }
            } catch (_: Exception) {
            }

            val current = loadDownloadRecords(prefs).toMutableList()
            var completedRecord: DownloadRecord? = null
            for (i in current.indices) {
                if (current[i].dmId == id) {
                    val finalPath = current[i].localPath.ifBlank { resolvedLocalPath }
                    val updated = current[i].copy(status = statusLabel, localPath = finalPath)
                    current[i] = updated
                    completedRecord = updated
                    break
                }
            }
            saveDownloadRecords(prefs, current)
            onDownloadsChangedCallback?.invoke()

            if (statusLabel == "completed" &&
                (id == pendingApkDownloadId || completedRecord?.category == "apk" ||
                    completedRecord?.title?.endsWith(".apk", true) == true)
            ) {
                if (id == pendingApkDownloadId) pendingApkDownloadId = -1L
                val localPath = completedRecord?.localPath.orEmpty()
                Toast.makeText(
                    this@MainActivity,
                    "APK ডাউনলোড সম্পন্ন! ইনস্টলার চালু হচ্ছে...",
                    Toast.LENGTH_SHORT
                ).show()
                runOnUiThread { onApkUpdateCompletedCallback?.invoke() }
                installApkFile(id, localPath)
            } else if (statusLabel == "completed" && completedRecord != null) {
                val isInlineDoc = id == pendingDocumentDownloadId ||
                    completedRecord.mimeType == "application/pdf" ||
                    completedRecord.mimeType == "application/json" ||
                    completedRecord.mimeType.startsWith("text/") ||
                    completedRecord.title.matches(Regex(".*\\.(pdf|txt|md|csv|json)$", RegexOption.IGNORE_CASE))
                if (id == pendingDocumentDownloadId) pendingDocumentDownloadId = -1L
                if (isInlineDoc) {
                    Toast.makeText(
                        this@MainActivity,
                        "ডকুমেন্ট ডাউনলোড সম্পন্ন! ভিউয়ারে খুলছে...",
                        Toast.LENGTH_SHORT
                    ).show()
                    runOnUiThread { openDownloadEntry(completedRecord) }
                }
            }
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onCreate(savedInstanceState: Bundle?) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val initialThemeMode = AdBlockEngine.normalizeThemeMode(prefs.getString("app_theme_mode", "dark"))
        val initialPalette = omarvioPalette(initialThemeMode)
        val initTopColor = AndroidColor.parseColor(initialPalette.androidTopBarHex)
        val initBottomColor = AndroidColor.parseColor(initialPalette.androidBottomBarHex)
        val lightNavScrim = AndroidColor.argb(0x40, 0x0F, 0x17, 0x2A)
        enableEdgeToEdge(
            statusBarStyle = if (initialPalette.isLight) SystemBarStyle.light(initTopColor, lightNavScrim) else SystemBarStyle.dark(initTopColor),
            navigationBarStyle = if (initialPalette.isLight) SystemBarStyle.light(initBottomColor, lightNavScrim) else SystemBarStyle.dark(initBottomColor)
        )
        super.onCreate(savedInstanceState)

        window.setFlags(
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
        )

        ContextCompat.registerReceiver(
            this,
            downloadCompleteReceiver,
            IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        ContextCompat.registerReceiver(
            this,
            mediaCommandReceiver,
            IntentFilter(MediaPlaybackService.ACTION_MEDIA_COMMAND),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        val launchUrl = extractIntentUrl(intent)
        if (launchUrl != null) {
            externalIntentUrlState.value = launchUrl
            isCurrentlyHome = false
        } else {
            handleIncomingDocumentIntent(intent)
        }

        lastPageBgColor = AndroidColor.parseColor(initialPalette.androidPageBgHex)
        val rootLayout = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(lastPageBgColor)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }

        val topBarCompose = ComposeView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }

        val webViewHostFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            visibility = if (launchUrl != null) View.VISIBLE else View.GONE
        }

        val splitHeaderComposeView = ComposeView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        val splitWebHostFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }

        val splitPaneContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            setBackgroundColor(AndroidColor.parseColor(initialPalette.androidPageBgHex))
            visibility = View.GONE
            addView(splitHeaderComposeView)
            addView(splitWebHostFrame)
        }

        val splitContainerLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            visibility = if (launchUrl != null) View.VISIBLE else View.GONE
            addView(webViewHostFrame)
            addView(splitPaneContainer)
        }

        val homeCompose = ComposeView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            visibility = if (launchUrl != null) View.GONE else View.VISIBLE
        }

        val floatingCompose = ComposeView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            visibility = View.GONE
        }

        val omniboxOverlayCompose = ComposeView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            visibility = View.GONE
        }

        val middleFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            addView(splitContainerLayout)
            addView(homeCompose)
            addView(floatingCompose)
            addView(omniboxOverlayCompose)
        }

        val bottomBarCompose = ComposeView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }

        val mainColumn = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            addView(topBarCompose)
            addView(middleFrame)
            addView(bottomBarCompose)
        }

        val dialogsCompose = ComposeView(this).apply {
            layoutParams = FrameLayout.LayoutParams(1, 1, Gravity.TOP or Gravity.START)
            isFocusable = false
            isClickable = false
            setOnTouchListener { _, _ -> false }
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        }

        val fullscreenHostFrame = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(AndroidColor.BLACK)
            isClickable = true
            isFocusable = true
            visibility = View.GONE
        }

        rootLayout.addView(mainColumn)
        rootLayout.addView(dialogsCompose)
        rootLayout.addView(fullscreenHostFrame)
        setContentView(rootLayout)

        // Prevent unconsumed statusBar / displayCutout insets from shifting WebView pages upward,
        // while still pushing WebView above the soft keyboard when IME opens (adjustNothing window).
        ViewCompat.setOnApplyWindowInsetsListener(splitContainerLayout) { view, windowInsets ->
            if (isInPipMode) {
                if (view.paddingLeft != 0 || view.paddingTop != 0 || view.paddingRight != 0 || view.paddingBottom != 0) {
                    view.setPadding(0, 0, 0, 0)
                }
                return@setOnApplyWindowInsetsListener WindowInsetsCompat.CONSUMED
            }
            val imeBottom = windowInsets.getInsets(WindowInsetsCompat.Type.ime()).bottom
            val bottomBarHeight = bottomBarCompose.height.coerceAtLeast(0)
            val imeExtraBottom = (imeBottom - bottomBarHeight).coerceAtLeast(0)
            if (view.paddingLeft != 0 || view.paddingTop != 0 || view.paddingRight != 0 || view.paddingBottom != imeExtraBottom) {
                view.setPadding(0, 0, 0, imeExtraBottom)
            }
            WindowInsetsCompat.CONSUMED
        }

        rootLayoutRef = rootLayout
        mainColumnRef = mainColumn
        splitContainerRef = splitContainerLayout
        fullscreenHostFrameRef = fullscreenHostFrame
        topBarRef = topBarCompose
        bottomBarRef = bottomBarCompose
        homeComposeRef = homeCompose
        floatingComposeRef = floatingCompose
        omniboxOverlayRef = omniboxOverlayCompose
        splitPaneRef = splitPaneContainer

        dialogsCompose.setContent {
            val externalUrl by externalIntentUrlState
            val externalDoc by externalDocumentState
            OmarVioBrowserApp(
                externalLaunchUrl = externalUrl,
                onExternalUrlConsumed = { externalIntentUrlState.value = null },
                externalLaunchDoc = externalDoc,
                onExternalDocConsumed = { externalDocumentState.value = null },
                onHomeVisibilityChanged = { homeVisible -> isCurrentlyHome = homeVisible },
                onRegisterSplitActive = { active -> isSplitActiveFlag = active },
                onRegisterReturnHome = { cb -> backToHomeCallback = cb },
                onRegisterDownloadsChanged = { cb -> onDownloadsChangedCallback = cb },
                onRegisterApkUpdateCompleted = { cb -> onApkUpdateCompletedCallback = cb },
                onRegisterSpeakSelection = { cb -> onSpeakSelectedTextCallback = cb },
                onRegisterTranslateSelection = { cb -> onTranslateSelectedTextCallback = cb },
                onRegisterPreviewImage = { cb -> onPreviewImageCallback = cb },
                onRegisterOpenLocalDoc = { cb -> onOpenLocalDocCallback = cb },
                onRegisterTrimMemory = { cb -> onTrimMemoryCallback = cb },
                onLoadDocumentUri = { uri, cb ->
                    Thread {
                        val doc = openUriAsLocalDocument(uri)
                        runOnUiThread { cb(doc) }
                    }.start()
                },
                onInitWebView = { wv -> webView = wv },
                onMediaPlaybackSync = { playing, hasVideo, playMode ->
                    isAnyMediaPlaying = playing
                    isVideoPlaying = hasVideo && playing
                    backgroundPlayMode = playMode
                    backgroundMediaPipEnabled = playMode == "pip"
                },
                onVideoAspectChanged = { vidW, vidH ->
                    if (vidW > 0 && vidH > 0 && (vidW != lastPipAspectW || vidH != lastPipAspectH)) {
                        lastPipAspectW = vidW
                        lastPipAspectH = vidH
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && isVideoPlaying && !isCurrentlyHome) {
                            buildPipParams()?.let { params ->
                                try { setPictureInPictureParams(params) } catch (_: Exception) {}
                            }
                        }
                    }
                },
                onDownloadFile = { url, userAgent, contentDisposition, mimeType, isAppUpdate ->
                    handleDownload(url, userAgent, contentDisposition, mimeType, isAppUpdate)
                },
                onSaveDataUriDownload = { dataUri, suggestedName, mimeType ->
                    saveDataUriDownload(dataUri, suggestedName, mimeType)
                },
                onOpenDownloadRecord = { rec -> openDownloadEntry(rec) },
                onShareDownloadRecord = { rec -> shareDownloadEntry(rec) },
                onDeleteDownloadRecord = { rec -> deleteDownloadEntry(rec) },
                onRequestBiometricUnlock = { onSuccess, onFallbackPin ->
                    promptBiometricUnlock(onSuccess, onFallbackPin)
                },
                webViewHostFrame = webViewHostFrame,
                splitContainerLayout = splitContainerLayout,
                splitPaneContainer = splitPaneContainer,
                splitHeaderComposeView = splitHeaderComposeView,
                splitWebHostFrame = splitWebHostFrame,
                homeComposeView = homeCompose,
                floatingComposeView = floatingCompose,
                omniboxOverlayComposeView = omniboxOverlayCompose,
                topBarComposeView = topBarCompose,
                bottomBarComposeView = bottomBarCompose,
                fullscreenHostFrame = fullscreenHostFrame,
                onApplyShellTheme = { mode ->
                    val pal = omarvioPalette(mode)
                    val topC = AndroidColor.parseColor(pal.androidTopBarHex)
                    val botC = AndroidColor.parseColor(pal.androidBottomBarHex)
                    val pageC = AndroidColor.parseColor(pal.androidPageBgHex)
                    lastPageBgColor = pageC
                    @Suppress("DEPRECATION")
                    run {
                        window.statusBarColor = topC
                        window.navigationBarColor = botC
                    }
                    WindowCompat.getInsetsController(window, window.decorView).apply {
                        isAppearanceLightStatusBars = pal.isLight
                        isAppearanceLightNavigationBars = pal.isLight
                    }
                    if (!isInPipMode) {
                        rootLayout.setBackgroundColor(pageC)
                    }
                    splitPaneContainer.setBackgroundColor(pageC)
                }
            )
        }
    }

    override fun onActionModeStarted(mode: ActionMode?) {
        super.onActionModeStarted(mode)
        val wv = webView
        if (mode != null && !isCurrentlyHome && wv != null) {
            val menu = mode.menu
            if (menu.findItem(MENU_ID_SPEAK_SELECTION) == null) {
                menu.add(0, MENU_ID_SPEAK_SELECTION, 0, "🔊 শুনুন")
                    .setShowAsActionFlags(MenuItem.SHOW_AS_ACTION_ALWAYS)
                    .setOnMenuItemClickListener {
                        wv.evaluateJavascript("(function(){return (window.getSelection?window.getSelection().toString():'').trim();})();") { raw ->
                            val clean = try {
                                if (raw != null && raw.startsWith("\"")) JSONObject("{\"v\":$raw}").optString("v", "").trim() else (raw ?: "").trim()
                            } catch (_: Exception) {
                                (raw ?: "").trim()
                            }
                            if (clean.isNotEmpty()) {
                                onSpeakSelectedTextCallback?.invoke(clean)
                            }
                        }
                        mode.finish()
                        true
                    }
            }
            if (menu.findItem(MENU_ID_TRANSLATE_SELECTION) == null) {
                menu.add(0, MENU_ID_TRANSLATE_SELECTION, 1, "🌐 অনুবাদ")
                    .setShowAsActionFlags(MenuItem.SHOW_AS_ACTION_IF_ROOM)
                    .setOnMenuItemClickListener {
                        wv.evaluateJavascript("(function(){return (window.getSelection?window.getSelection().toString():'').trim();})();") { raw ->
                            val clean = try {
                                if (raw != null && raw.startsWith("\"")) JSONObject("{\"v\":$raw}").optString("v", "").trim() else (raw ?: "").trim()
                            } catch (_: Exception) {
                                (raw ?: "").trim()
                            }
                            if (clean.isNotEmpty()) {
                                onTranslateSelectedTextCallback?.invoke(clean)
                            }
                        }
                        mode.finish()
                        true
                    }
            }
        }
    }

    private fun promptBiometricUnlock(onSuccess: () -> Unit, onFallbackPin: () -> Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                val prompt = android.hardware.biometrics.BiometricPrompt.Builder(this)
                    .setTitle("OMARVIO Privacy Lock")
                    .setSubtitle("ভল্ট, বুকমার্ক ও ডাউনলোড দেখতে আনলক করুন")
                    .setNegativeButton(
                        "PIN ব্যবহার করুন",
                        ContextCompat.getMainExecutor(this)
                    ) { _, _ -> onFallbackPin() }
                    .build()
                prompt.authenticate(
                    android.os.CancellationSignal(),
                    ContextCompat.getMainExecutor(this),
                    object : android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(
                            result: android.hardware.biometrics.BiometricPrompt.AuthenticationResult?
                        ) {
                            runOnUiThread { onSuccess() }
                        }

                        override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                            runOnUiThread { onFallbackPin() }
                        }
                    }
                )
            } catch (_: Exception) {
                onFallbackPin()
            }
        } else {
            onFallbackPin()
        }
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (backgroundPlayMode == "pip" && isVideoPlaying && !isCurrentlyHome && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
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
        isInPipMode = isInPictureInPictureMode
        if (isInPictureInPictureMode) {
            topBarRef?.visibility = View.GONE
            bottomBarRef?.visibility = View.GONE
            homeComposeRef?.visibility = View.GONE
            floatingComposeRef?.visibility = View.GONE
            omniboxOverlayRef?.visibility = View.GONE
            splitPaneRef?.visibility = View.GONE
            splitContainerRef?.setPadding(0, 0, 0, 0)
            rootLayoutRef?.setBackgroundColor(AndroidColor.BLACK)
            webView?.setBackgroundColor(AndroidColor.BLACK)
            val hasNativeFullscreen = fullscreenHostFrameRef?.visibility == View.VISIBLE &&
                (fullscreenHostFrameRef?.childCount ?: 0) > 0
            if (hasNativeFullscreen) {
                mainColumnRef?.visibility = View.GONE
            } else {
                mainColumnRef?.visibility = View.VISIBLE
                OmarVioWebViewClient.enterPipCinema(webView)
            }
        } else {
            mainColumnRef?.visibility = View.VISIBLE
            topBarRef?.visibility = View.VISIBLE
            bottomBarRef?.visibility = View.VISIBLE
            homeComposeRef?.visibility = if (isCurrentlyHome) View.VISIBLE else View.GONE
            splitPaneRef?.visibility = if (isSplitActiveFlag && !isCurrentlyHome) View.VISIBLE else View.GONE
            rootLayoutRef?.setBackgroundColor(lastPageBgColor)
            webView?.setBackgroundColor(lastPageBgColor)
            OmarVioWebViewClient.exitPipCinema(webView)
            splitContainerRef?.let { ViewCompat.requestApplyInsets(it) }
        }
    }

    override fun onPause() {
        super.onPause()
        try {
            CookieManager.getInstance().flush()
        } catch (_: Exception) {}
        val allowBg = backgroundPlayMode != "off"
        (webView as? OmarvioWebView)?.let { owv ->
            owv.keepAliveInBackground = isAnyMediaPlaying && allowBg
            owv.syncKeepAliveVisibility()
        }
        if (!isAnyMediaPlaying || !allowBg) {
            webView?.onPause()
        } else {
            try {
                webView?.onResume()
                webView?.resumeTimers()
            } catch (_: Exception) {}
        }
    }

    override fun onStop() {
        super.onStop()
        val allowBg = backgroundPlayMode != "off"
        if (isAnyMediaPlaying && allowBg) {
            (webView as? OmarvioWebView)?.let { owv ->
                owv.keepAliveInBackground = true
                owv.syncKeepAliveVisibility()
            }
            try {
                webView?.onResume()
                webView?.resumeTimers()
            } catch (_: Exception) {}
        }
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        try {
            webView?.resumeTimers()
        } catch (_: Exception) {}
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN) {
            onTrimMemoryCallback?.invoke(level)
        }
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(downloadCompleteReceiver)
        } catch (_: Exception) {
        }
        try {
            unregisterReceiver(mediaCommandReceiver)
        } catch (_: Exception) {
        }
        if (isAnyMediaPlaying) {
            MediaPlaybackService.syncPlayback(this, false)
        }
        super.onDestroy()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val url = extractIntentUrl(intent)
        if (url != null) {
            externalIntentUrlState.value = url
        } else {
            handleIncomingDocumentIntent(intent)
        }
    }

    private fun extractIntentUrl(intent: Intent?): String? {
        if (intent == null) return null
        if (intent.action == Intent.ACTION_WEB_SEARCH) {
            val webQuery = intent.getStringExtra(android.app.SearchManager.QUERY)?.trim().orEmpty()
            if (webQuery.isNotEmpty()) {
                return "${OmarvioBinding.WEB_DOMAIN}/?smartSearch=${Uri.encode(webQuery)}&androidShell=1"
            }
        }
        val rawCandidates = listOfNotNull(
            intent.dataString,
            intent.getStringExtra(Intent.EXTRA_TEXT),
            intent.getStringExtra(Intent.EXTRA_SUBJECT)
        )
        val urlRegex = Regex("https?://[^\\s<>\"')\\]]+")
        val bareDomainRegex = Regex("(?i)\\b([a-z0-9-]+\\.)+[a-z]{2,}(/[^\\s<>\"')\\]]*)?")
        for (raw in rawCandidates) {
            val trimmed = raw.trim()
            if (trimmed.isEmpty()) continue
            val extracted = when {
                trimmed.startsWith("web+omarvio://") -> {
                    val inner = trimmed.removePrefix("web+omarvio://")
                    if (inner.startsWith("http://") || inner.startsWith("https://")) inner else "https://$inner"
                }
                else -> urlRegex.find(trimmed)?.value ?: bareDomainRegex.find(trimmed)?.value?.let { "https://$it" }
            }
            if (!extracted.isNullOrBlank()) {
                return AdBlockEngine.unwrapRedirectUrl(extracted)
            }
        }
        return null
    }

    private fun formatDocSizeLabel(bytes: Long): String {
        return when {
            bytes <= 0L -> "Local File"
            bytes >= 1024L * 1024L -> String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0))
            bytes >= 1024L -> "${bytes / 1024L} KB"
            else -> "$bytes B"
        }
    }

    private fun openUriAsLocalDocument(
        uri: Uri,
        explicitMime: String? = null,
        explicitTitle: String? = null
    ): LocalDocumentState? {
        var displayName = explicitTitle.orEmpty()
        var reportedSize = -1L
        try {
            contentResolver.query(
                uri,
                arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                    if (nameIdx >= 0) {
                        val queriedName = cursor.getString(nameIdx).orEmpty().trim()
                        if (queriedName.isNotEmpty()) displayName = queriedName
                    }
                    if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                        reportedSize = cursor.getLong(sizeIdx)
                    }
                }
            }
        } catch (_: Exception) {}

        if (displayName.isBlank()) {
            displayName = uri.lastPathSegment?.substringAfterLast('/')?.ifBlank { "Document" } ?: "Document"
        }
        val detectedMime = (contentResolver.getType(uri) ?: explicitMime ?: "").lowercase(Locale.US)
        val lowerName = displayName.lowercase(Locale.US)
        val isPdf = detectedMime == "application/pdf" || lowerName.endsWith(".pdf")
        val isSupportedText = detectedMime.startsWith("text/") ||
            detectedMime == "application/json" ||
            lowerName.endsWith(".txt") ||
            lowerName.endsWith(".md") ||
            lowerName.endsWith(".csv") ||
            lowerName.endsWith(".json")

        if (!isPdf && !isSupportedText) return null

        return try {
            if (isPdf) {
                if (reportedSize > 12L * 1024L * 1024L) {
                    runOnUiThread {
                        Toast.makeText(this, "PDF ফাইলটি 12 MB এর চেয়ে বড় হওয়ায় এক্সটার্নাল ভিউয়ারে খুলুন", Toast.LENGTH_LONG).show()
                    }
                    return null
                }
                cacheDir.listFiles()?.forEach { oldFile ->
                    if (oldFile.name.startsWith("omarvio_doc_") &&
                        System.currentTimeMillis() - oldFile.lastModified() > 3600_000L
                    ) {
                        try { oldFile.delete() } catch (_: Exception) {}
                    }
                }
                val cacheFile = File(cacheDir, "omarvio_doc_${System.currentTimeMillis()}.pdf")
                var totalBytes = 0L
                val maxPdfBytes = 12L * 1024L * 1024L
                contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(cacheFile).use { output ->
                        val buf = ByteArray(16384)
                        while (true) {
                            val read = input.read(buf)
                            if (read <= 0) break
                            totalBytes += read
                            if (totalBytes > maxPdfBytes) {
                                cacheFile.delete()
                                runOnUiThread {
                                    Toast.makeText(this, "PDF ফাইলটি 12 MB লিমিটের চেয়ে বড়", Toast.LENGTH_LONG).show()
                                }
                                return null
                            }
                            output.write(buf, 0, read)
                        }
                    }
                } ?: return null
                LocalDocumentState(
                    title = displayName,
                    mimeType = "application/pdf",
                    isPdf = true,
                    uriString = uri.toString(),
                    cachedFilePath = cacheFile.absolutePath,
                    textContent = "",
                    sizeLabel = formatDocSizeLabel(if (reportedSize > 0L) reportedSize else totalBytes)
                )
            } else {
                val maxTextBytes = 2 * 1024 * 1024
                var totalRead = 0
                val rawBytes = java.io.ByteArrayOutputStream()
                contentResolver.openInputStream(uri)?.use { input ->
                    val buf = ByteArray(8192)
                    while (totalRead < maxTextBytes) {
                        val toRead = minOf(buf.size, maxTextBytes - totalRead)
                        val read = input.read(buf, 0, toRead)
                        if (read <= 0) break
                        rawBytes.write(buf, 0, read)
                        totalRead += read
                    }
                } ?: return null
                val content = rawBytes.toByteArray().toString(Charsets.UTF_8)
                LocalDocumentState(
                    title = displayName,
                    mimeType = detectedMime.ifBlank { "text/plain" },
                    isPdf = false,
                    uriString = uri.toString(),
                    cachedFilePath = "",
                    textContent = content,
                    sizeLabel = formatDocSizeLabel(if (reportedSize > 0L) reportedSize else totalRead.toLong())
                )
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun handleIncomingDocumentIntent(intent: Intent?) {
        if (intent == null) return
        val uri: Uri? = intent.data ?: run {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }
        }
        val scheme = uri?.scheme?.lowercase(Locale.US)
        if (uri == null || (scheme != "content" && scheme != "file")) return
        val mimeHint = intent.type
        Thread {
            val doc = openUriAsLocalDocument(uri, explicitMime = mimeHint)
            if (doc != null) {
                runOnUiThread {
                    externalDocumentState.value = doc
                }
            }
        }.start()
    }

    private fun resolveMimeType(fileName: String, rawMime: String?): String {
        if (fileName.endsWith(".apk", true) || rawMime == "application/vnd.android.package-archive") {
            return "application/vnd.android.package-archive"
        }
        if (!rawMime.isNullOrBlank() && rawMime != "application/octet-stream") {
            return rawMime
        }
        val ext = fileName.substringAfterLast('.', "").lowercase()
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
    }

    private fun saveDataUriDownload(
        dataUri: String,
        suggestedName: String?,
        mimeType: String?
    ) {
        try {
            val header = dataUri.substringBefore(",", "")
            val payload = dataUri.substringAfter(",", "")
            if (payload.isEmpty()) return

            val headerMime = header.removePrefix("data:").substringBefore(";").trim().ifBlank { mimeType ?: "image/png" }
            val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(headerMime) ?: "png"
            val rawTitle = suggestedName?.takeIf { it.isNotBlank() } ?: "omarvio_${System.currentTimeMillis()}.$ext"
            val fileName = if (rawTitle.contains('.')) rawTitle else "$rawTitle.$ext"
            val bytes = if (header.contains(";base64", ignoreCase = true)) {
                Base64.decode(payload, Base64.DEFAULT)
            } else {
                Uri.decode(payload).toByteArray(Charsets.UTF_8)
            }
            val finalMime = resolveMimeType(fileName, headerMime)
            val isApk = finalMime == "application/vnd.android.package-archive" || fileName.endsWith(".apk", true)

            var savedPath = ""
            if (!isApk && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, finalMime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                if (uri != null) {
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                }
            }
            val appDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
            appDir.mkdirs()
            val outFile = File(appDir, fileName)
            outFile.writeBytes(bytes)
            savedPath = outFile.absolutePath

            val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val existing = loadDownloadRecords(prefs).toMutableList()
            val category = when {
                isApk -> "apk"
                finalMime.startsWith("image/") -> "image"
                finalMime.startsWith("video/") -> "video"
                finalMime.startsWith("audio/") -> "audio"
                else -> "doc"
            }
            existing.add(
                0,
                DownloadRecord(
                    id = "dl-${System.currentTimeMillis()}",
                    dmId = -1L,
                    title = fileName,
                    url = "data:$finalMime",
                    localPath = savedPath,
                    mimeType = finalMime,
                    category = category,
                    timestamp = System.currentTimeMillis(),
                    status = "completed"
                )
            )
            saveDownloadRecords(prefs, existing)
            onDownloadsChangedCallback?.invoke()
            runOnUiThread {
                Toast.makeText(this, "অ্যাপেই ডাউনলোড সম্পন্ন: $fileName", Toast.LENGTH_SHORT).show()
                if (isApk) installApkFile(-1L, savedPath)
            }
        } catch (e: Exception) {
            runOnUiThread {
                Toast.makeText(this, "সেভ ব্যর্থ: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun handleDownload(
        url: String,
        userAgent: String,
        contentDisposition: String?,
        mimeType: String?,
        isAppUpdate: Boolean = false
    ) {
        if (url.startsWith("data:")) {
            saveDataUriDownload(url, null, mimeType)
            return
        }
        try {
            val guessed = URLUtil.guessFileName(url, contentDisposition, mimeType)
            val cleanUrlPath = url.substringBefore('?').substringBefore('#')
            val isApk = isAppUpdate ||
                guessed.endsWith(".apk", true) ||
                cleanUrlPath.endsWith(".apk", true) ||
                (contentDisposition?.contains(".apk", true) == true) ||
                mimeType == "application/vnd.android.package-archive"
            val fileName = if (isApk && !guessed.endsWith(".apk", true)) {
                "omarvio-download-${System.currentTimeMillis()}.apk"
            } else {
                guessed
            }
            val finalMime = resolveMimeType(fileName, mimeType)
            val isInAppDoc = !isApk && (
                finalMime == "application/pdf" ||
                    finalMime == "application/json" ||
                    finalMime.startsWith("text/") ||
                    fileName.matches(Regex(".*\\.(pdf|txt|md|csv|json)$", RegexOption.IGNORE_CASE)) ||
                    cleanUrlPath.matches(Regex(".*\\.(pdf|txt|md|csv|json)$", RegexOption.IGNORE_CASE))
                )

            var localFilePath = ""
            val activeReferer = webView?.url.orEmpty()
            val cookies = try { CookieManager.getInstance().getCookie(url) } catch (_: Exception) { null }
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setMimeType(finalMime)
                addRequestHeader("User-Agent", userAgent.ifBlank { MOBILE_USER_AGENT })
                if (!cookies.isNullOrBlank()) {
                    addRequestHeader("Cookie", cookies)
                }
                if (activeReferer.startsWith("http://") || activeReferer.startsWith("https://")) {
                    addRequestHeader("Referer", activeReferer)
                }
                setDescription("OMARVIO Browser Download")
                setTitle(fileName)
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                if (isApk || isInAppDoc) {
                    val appDownloadsDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
                    if (appDownloadsDir != null) {
                        appDownloadsDir.mkdirs()
                        val targetFile = File(appDownloadsDir, fileName)
                        if (targetFile.exists()) targetFile.delete()
                        localFilePath = targetFile.absolutePath
                        setDestinationInExternalFilesDir(
                            this@MainActivity,
                            Environment.DIRECTORY_DOWNLOADS,
                            fileName
                        )
                    } else {
                        setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                    }
                } else {
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                }
            }
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            val dmId = dm.enqueue(request)
            if (isApk) {
                pendingApkDownloadId = dmId
            } else if (isInAppDoc) {
                pendingDocumentDownloadId = dmId
            }

            val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val existing = loadDownloadRecords(prefs).toMutableList()
            val category = when {
                isApk -> "apk"
                finalMime.startsWith("image/") -> "image"
                finalMime.startsWith("video/") -> "video"
                finalMime.startsWith("audio/") -> "audio"
                else -> "doc"
            }
            existing.add(
                0,
                DownloadRecord(
                    id = "dl-${System.currentTimeMillis()}-$dmId",
                    dmId = dmId,
                    title = fileName,
                    url = url,
                    localPath = localFilePath,
                    mimeType = finalMime,
                    category = category,
                    timestamp = System.currentTimeMillis(),
                    status = "downloading"
                )
            )
            saveDownloadRecords(prefs, existing)
            onDownloadsChangedCallback?.invoke()

            Toast.makeText(this, "ওমারভিও ডাউনলোড শুরু হয়েছে: $fileName", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            Toast.makeText(this, "ডাউনলোড ব্যর্থ: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    private fun resolveRecordContentUri(dmId: Long, localPath: String): Uri? {
        if (localPath.isNotBlank()) {
            val file = File(localPath)
            if (file.exists()) {
                return try {
                    FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
                } catch (_: Exception) {
                    null
                }
            }
        }
        if (dmId > 0L) {
            return try {
                val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.getUriForDownloadedFile(dmId)
            } catch (_: Exception) {
                null
            }
        }
        return null
    }

    private fun installApkFile(dmId: Long, localPath: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
            pendingInstallTarget = dmId to localPath
            Toast.makeText(
                this,
                "অ্যাপ আপডেট ইনস্টল করতে 'Allow from this source' চালু করুন",
                Toast.LENGTH_LONG
            ).show()
            try {
                unknownSourcesLauncher.launch(
                    Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:$packageName")
                    )
                )
            } catch (_: Exception) {
            }
            return
        }

        val uri = resolveRecordContentUri(dmId, localPath)
        if (uri == null) {
            Toast.makeText(this, "APK ফাইলটি এখনো পাওয়া যায়নি বা ডাউনলোড চলছে", Toast.LENGTH_SHORT).show()
            return
        }

        val installIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        try {
            startActivity(installIntent)
        } catch (e: Exception) {
            Toast.makeText(this, "ইনস্টলার খোলা যায়নি: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openDownloadEntry(record: DownloadRecord) {
        if (record.category == "apk" || record.title.endsWith(".apk", true)) {
            installApkFile(record.dmId, record.localPath)
            return
        }
        val uri = resolveRecordContentUri(record.dmId, record.localPath)
        val isImage = record.category == "image" ||
            record.mimeType.startsWith("image/") ||
            record.title.matches(Regex(".*\\.(png|jpg|jpeg|webp|gif|bmp)$", RegexOption.IGNORE_CASE))
        if (isImage) {
            val previewSource = uri?.toString() ?: record.url
            onPreviewImageCallback?.invoke(previewSource, record.localPath, record.title)
            return
        }
        if (uri == null) {
            Toast.makeText(this, "ফাইলটি এখনো ডাউনলোড হচ্ছে বা পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
            return
        }
        val isInAppDoc = record.mimeType == "application/pdf" ||
            record.mimeType.startsWith("text/") ||
            record.mimeType == "application/json" ||
            record.title.matches(Regex(".*\\.(pdf|txt|md|csv|json)$", RegexOption.IGNORE_CASE))
        if (isInAppDoc && onOpenLocalDocCallback != null) {
            Thread {
                val doc = openUriAsLocalDocument(uri, record.mimeType, record.title)
                runOnUiThread {
                    if (doc != null) {
                        onOpenLocalDocCallback?.invoke(doc)
                    } else {
                        launchExternalViewIntent(uri, record.mimeType)
                    }
                }
            }.start()
            return
        }
        launchExternalViewIntent(uri, record.mimeType)
    }

    private fun launchExternalViewIntent(uri: Uri, mimeType: String) {
        val viewIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, mimeType.ifBlank { "*/*" })
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        try {
            startActivity(viewIntent)
        } catch (_: Exception) {
            Toast.makeText(this, "ফাইলটি ওপেন করার অ্যাপ পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
        }
    }

    private fun shareDownloadEntry(record: DownloadRecord) {
        val uri = resolveRecordContentUri(record.dmId, record.localPath)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            if (uri != null) {
                type = record.mimeType.ifBlank { "*/*" }
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } else {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, record.url)
            }
        }
        try {
            startActivity(Intent.createChooser(shareIntent, "Share via OMARVIO"))
        } catch (_: Exception) {
        }
    }

    private fun deleteDownloadEntry(record: DownloadRecord) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (record.localPath.isNotBlank()) {
            try {
                File(record.localPath).delete()
            } catch (_: Exception) {
            }
        }
        if (record.dmId > 0L) {
            try {
                val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.remove(record.dmId)
            } catch (_: Exception) {
            }
        }
        val remaining = loadDownloadRecords(prefs).filterNot { it.id == record.id }
        saveDownloadRecords(prefs, remaining)
        onDownloadsChangedCallback?.invoke()
    }
}

@Composable
private fun ToolbarShieldBadge(
    adBlockEnabled: Boolean,
    themeMode: String = AdBlockEngine.themeMode,
    onClick: () -> Unit
) {
    val blockedCount by AdBlockEngine.blockedCountFlow.collectAsState()
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Row(
        modifier = Modifier
            .height(36.dp)
            .widthIn(min = 48.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(if (adBlockEnabled) p.activeBg else p.cardBg)
            .border(
                1.dp,
                if (adBlockEnabled) p.activeBorder.copy(alpha = 0.6f) else p.border,
                RoundedCornerShape(10.dp)
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center
    ) {
        Icon(
            imageVector = Icons.Default.Shield,
            contentDescription = "Privacy Shields",
            tint = if (adBlockEnabled) p.accentCyan else p.textMuted,
            modifier = Modifier.size(14.dp)
        )
        if (blockedCount > 0) {
            val badgeLabel = if (blockedCount >= 1000) "${blockedCount / 1000}k+" else "$blockedCount"
            Text(
                text = badgeLabel,
                color = if (adBlockEnabled) p.accentCyan else p.textMuted,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                softWrap = false
            )
        }
    }
}

@Composable
private fun HomeShieldBadge(
    adBlockEnabled: Boolean,
    themeMode: String = AdBlockEngine.themeMode,
    onClick: () -> Unit
) {
    val blockedCount by AdBlockEngine.blockedCountFlow.collectAsState()
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(p.cardBg)
            .border(1.dp, p.border, RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 7.dp)
    ) {
        Icon(
            Icons.Default.Shield,
            contentDescription = "Shields",
            tint = if (adBlockEnabled) p.accentCyan else p.textMuted,
            modifier = Modifier.size(15.dp)
        )
        Text(
            text = if (adBlockEnabled) "$blockedCount ব্লকড" else "Shields পজড",
            color = if (adBlockEnabled) p.textPrimary else p.textMuted,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
@Composable
fun OmarVioBrowserApp(
    externalLaunchUrl: String?,
    onExternalUrlConsumed: () -> Unit,
    externalLaunchDoc: LocalDocumentState?,
    onExternalDocConsumed: () -> Unit,
    onHomeVisibilityChanged: (Boolean) -> Unit,
    onRegisterSplitActive: (Boolean) -> Unit = {},
    onRegisterReturnHome: (() -> Unit) -> Unit,
    onRegisterDownloadsChanged: (() -> Unit) -> Unit,
    onRegisterApkUpdateCompleted: (() -> Unit) -> Unit,
    onRegisterSpeakSelection: ((String) -> Unit) -> Unit,
    onRegisterTranslateSelection: ((String) -> Unit) -> Unit,
    onRegisterPreviewImage: ((String, String, String) -> Unit) -> Unit,
    onRegisterOpenLocalDoc: ((LocalDocumentState) -> Unit) -> Unit,
    onRegisterTrimMemory: ((Int) -> Unit) -> Unit = {},
    onLoadDocumentUri: (Uri, (LocalDocumentState?) -> Unit) -> Unit = { _, cb -> cb(null) },
    onInitWebView: (WebView) -> Unit,
    onMediaPlaybackSync: (playing: Boolean, hasVideo: Boolean, playMode: String) -> Unit = { _, _, _ -> },
    onVideoAspectChanged: (Int, Int) -> Unit = { _, _ -> },
    onDownloadFile: (String, String, String?, String?, Boolean) -> Unit,
    onSaveDataUriDownload: (String, String?, String?) -> Unit,
    onOpenDownloadRecord: (DownloadRecord) -> Unit,
    onShareDownloadRecord: (DownloadRecord) -> Unit,
    onDeleteDownloadRecord: (DownloadRecord) -> Unit,
    onRequestBiometricUnlock: (() -> Unit, () -> Unit) -> Unit,
    webViewHostFrame: FrameLayout,
    splitContainerLayout: LinearLayout,
    splitPaneContainer: LinearLayout,
    splitHeaderComposeView: ComposeView,
    splitWebHostFrame: FrameLayout,
    homeComposeView: ComposeView,
    floatingComposeView: ComposeView,
    omniboxOverlayComposeView: ComposeView,
    topBarComposeView: ComposeView,
    bottomBarComposeView: ComposeView,
    fullscreenHostFrame: FrameLayout,
    onApplyShellTheme: (String) -> Unit = {}
) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE) }
    val coroutineScope = rememberCoroutineScope()

    val (installedVersion, installedVersionCode) = remember {
        try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            val vName = info.versionName ?: OmarvioBinding.APP_VERSION
            val vCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.longVersionCode.toInt()
            } else {
                @Suppress("DEPRECATION")
                info.versionCode
            }
            vName to vCode
        } catch (_: Exception) {
            OmarvioBinding.APP_VERSION to OmarvioBinding.VERSION_CODE
        }
    }

    val assetLoader = remember {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .build()
    }
    val preferredHubUrl = remember { resolvePreferredHubUrl(context) }

    val engines = remember {
        listOf(
            NativeSearchEngine("omarvio", "OMARVIO Search", "Smart · ট্র্যাকারমুক্ত গোপনীয় সার্চ", "Smart", Color(0xFF0284C7), "${preferredHubUrl}&smartSearch="),
            NativeSearchEngine("brave", "Brave", "ট্র্যাকারমুক্ত গোপনীয় সার্চ", "Privacy Default", Color(0xFFFB542B), "https://search.brave.com/search?q="),
            NativeSearchEngine("google", "Google", "দ্রুত গতির রেজাল্ট", "Popular", Color(0xFF4285F4), "https://www.google.com/search?q="),
            NativeSearchEngine("duckduckgo", "DuckDuckGo", "ট্র্যাকারমুক্ত গোপনীয় সার্চ", "Zero Tracking", Color(0xFFDE5833), "https://duckduckgo.com/?q="),
            NativeSearchEngine("bing", "Bing", "দ্রুত গতির রেজাল্ট", "Microsoft", Color(0xFF008373), "https://www.bing.com/search?q="),
            NativeSearchEngine("startpage", "Startpage", "ট্র্যাকারমুক্ত গোপনীয় সার্চ", "Private Google", Color(0xFF2563EB), "https://www.startpage.com/sp/search?q="),
            NativeSearchEngine("ecosia", "Ecosia", "পরিবেশবান্ধব গ্রিন সার্চ", "Trees", Color(0xFF10B981), "https://www.ecosia.org/search?q=")
        )
    }

    val defaultShortcuts = remember {
        listOf(
            NativeShortcut("Google", "https://www.google.com", "G", Color.White, Color(0xFF4285F4)),
            NativeShortcut("YouTube", "https://m.youtube.com", "▶", Color(0xFFFF0000)),
            NativeShortcut("Facebook", "https://m.facebook.com", "f", Color(0xFF1877F2)),
            NativeShortcut("Wikipedia", "https://bn.m.wikipedia.org", "W", Color.White, Color(0xFF0F172A)),
            NativeShortcut("DuckDuckGo", "https://duckduckgo.com", "D", Color(0xFFDE5833)),
            NativeShortcut("Bing", "https://www.bing.com", "B", Color.White, Color(0xFF008373)),
            NativeShortcut("GitHub", "https://github.com/${OmarvioBinding.PUBLIC_APK_REPO}", "GH", Color(0xFF1E293B)),
            NativeShortcut("প্রথম আলো", "https://www.prothomalo.com", "PA", Color(0xFF0A192F), Color(0xFFFB7185))
        )
    }

    fun normalizeShortcutKey(rawUrl: String): String {
        return try {
            val u = Uri.parse(rawUrl.trim())
            val h = u.host.orEmpty().lowercase().removePrefix("www.").removePrefix("m.")
            val path = u.encodedPath.orEmpty().trimEnd('/')
            if (h.isNotEmpty()) "$h$path" else rawUrl.trim().lowercase()
        } catch (_: Exception) {
            rawUrl.trim().lowercase()
        }
    }

    val shortcuts = remember {
        mutableStateListOf<NativeShortcut>().apply {
            val seen = HashSet<String>()
            val raw = prefs.getString(NATIVE_SHORTCUTS_PREFS_KEY, null)
            if (!raw.isNullOrBlank()) {
                try {
                    val arr = JSONArray(raw)
                    for (i in 0 until arr.length()) {
                        val o = arr.getJSONObject(i)
                        val sUrl = o.optString("url", WEB_HUB_URL).trim()
                        val key = normalizeShortcutKey(sUrl)
                        if (sUrl.isNotEmpty() && seen.add(key)) {
                            add(
                                NativeShortcut(
                                    name = o.optString("name", "Site"),
                                    url = sUrl,
                                    badge = o.optString("badge", "W"),
                                    bgColor = Color(0xFF0284C7),
                                    textColor = Color.White
                                )
                            )
                        }
                    }
                } catch (_: Exception) {}
            }
            if (isEmpty()) {
                addAll(defaultShortcuts)
            }
        }
    }

    fun persistShortcuts() {
        try {
            val arr = JSONArray()
            shortcuts.take(16).forEach { s ->
                arr.put(JSONObject().apply {
                    put("name", s.name)
                    put("url", s.url)
                    put("badge", s.badge)
                })
            }
            prefs.edit().putString(NATIVE_SHORTCUTS_PREFS_KEY, arr.toString()).apply()
        } catch (_: Exception) {}
    }

    // Multi-Tab State
    val tabs = remember {
        mutableStateListOf(
            BrowserTabState(
                id = "tab-1",
                url = externalLaunchUrl ?: "",
                title = if (externalLaunchUrl != null) externalLaunchUrl else "New Tab"
            )
        )
    }
    var activeTabIndex by remember { mutableIntStateOf(0) }
    val activeTab = tabs.getOrNull(activeTabIndex) ?: tabs.first()

    var isHomeVisible by remember { mutableStateOf(externalLaunchUrl == null) }
    var currentUrl by remember { mutableStateOf(externalLaunchUrl ?: "") }
    var inputUrl by remember { mutableStateOf(externalLaunchUrl ?: "") }
    var homeSearchText by remember { mutableStateOf("") }
    var pageTitle by remember { mutableStateOf("OMARVIO BROWSER") }
    var isLoading by remember { mutableStateOf(false) }
    var loadingProgress by remember { mutableIntStateOf(0) }
    var canGoBack by remember { mutableStateOf(false) }
    var canGoForward by remember { mutableStateOf(false) }
    var isDesktopMode by remember { mutableStateOf(false) }
    var selectedEngineId by remember {
        val raw = prefs.getString("selected_engine", "omarvio") ?: "omarvio"
        val clean = if (raw.equals("firefox", ignoreCase = true)) {
            prefs.edit().putString("selected_engine", "omarvio").apply()
            "omarvio"
        } else {
            raw
        }
        mutableStateOf(clean)
    }
    var adBlockEnabled by remember { mutableStateOf(prefs.getBoolean("ad_block_enabled", true)) }
    var easyListEnabled by remember { mutableStateOf(prefs.getBoolean("list_easylist", true)) }
    var easyPrivacyEnabled by remember { mutableStateOf(prefs.getBoolean("list_easyprivacy", true)) }
    var privacyBadgerEnabled by remember { mutableStateOf(prefs.getBoolean("list_privacy_badger", true)) }
    var peterLoweEnabled by remember { mutableStateOf(prefs.getBoolean("list_peter_lowe", true)) }
    var malwarePhishingEnabled by remember { mutableStateOf(prefs.getBoolean("list_malware_phishing", true)) }
    var annoyancesEnabled by remember { mutableStateOf(prefs.getBoolean("list_annoyances", true)) }
    var blockThirdPartyCookies by remember { mutableStateOf(prefs.getBoolean("block_third_party_cookies", false)) }
    var doNotTrackEnabled by remember { mutableStateOf(prefs.getBoolean("do_not_track_enabled", true)) }
    var stripReferrerEnabled by remember { mutableStateOf(prefs.getBoolean("strip_referrer_enabled", true)) }
    var webrtcShieldEnabled by remember { mutableStateOf(prefs.getBoolean("webrtc_shield_enabled", true)) }
    var cookieRejecterEnabled by remember { mutableStateOf(prefs.getBoolean("cookie_rejecter_enabled", true)) }
    var chameleonEnabled by remember { mutableStateOf(prefs.getBoolean("chameleon_enabled", true)) }
    var localNetworkShieldEnabled by remember { mutableStateOf(prefs.getBoolean("local_network_shield", true)) }
    var cnameShieldEnabled by remember { mutableStateOf(prefs.getBoolean("cname_shield", true)) }
    var sensorBatterySpoofEnabled by remember { mutableStateOf(prefs.getBoolean("sensor_battery_spoof", true)) }
    var ultrasonicBlockEnabled by remember { mutableStateOf(prefs.getBoolean("ultrasonic_block", true)) }
    var metadataStripperEnabled by remember { mutableStateOf(prefs.getBoolean("metadata_stripper", true)) }
    var promptSanitizerEnabled by remember { mutableStateOf(prefs.getBoolean("prompt_sanitizer", true)) }
    var brandPhishingGuardEnabled by remember { mutableStateOf(prefs.getBoolean("brand_phishing_guard", true)) }
    var activeDeceptionEnabled by remember { mutableStateOf(prefs.getBoolean("active_deception", true)) }
    var behavioralJitterEnabled by remember { mutableStateOf(prefs.getBoolean("behavioral_jitter", true)) }
    var decoyTrafficEnabled by remember { mutableStateOf(prefs.getBoolean("decoy_traffic", false)) }
    var appThemeMode by remember {
        mutableStateOf(AdBlockEngine.normalizeThemeMode(prefs.getString("app_theme_mode", "dark")))
    }
    var httpsOnlyMode by remember { mutableStateOf(prefs.getBoolean("https_only_enabled", true)) }
    var isJsEnabled by remember { mutableStateOf(prefs.getBoolean("javascript_enabled", true)) }
    var forceDarkWeb by remember { mutableStateOf(prefs.getBoolean("force_dark_web", true)) }
    var saveHistory by remember { mutableStateOf(prefs.getBoolean("save_history_enabled", true)) }
    var energySaverEnabled by remember { mutableStateOf(prefs.getBoolean("energy_saver_enabled", false)) }
    var textZoomPercent by remember { mutableIntStateOf(prefs.getInt("text_zoom_percent", 100)) }
    var desktopZoomPercent by remember { mutableIntStateOf(prefs.getInt("desktop_zoom_percent", 100).coerceIn(50, 250)) }
    var backgroundPlayMode by remember {
        mutableStateOf(
            prefs.getString("background_play_mode", null)
                ?: if (prefs.getBoolean("background_media_pip_enabled", true)) "pip" else "audio"
        )
    }
    var backgroundMediaPipEnabled by remember { mutableStateOf(backgroundPlayMode == "pip") }
    var doHModeState by remember { mutableStateOf(prefs.getString("doh_mode", "system") ?: "system") }
    var customDoHState by remember { mutableStateOf(prefs.getString("custom_doh_input", "") ?: "") }
    val playingMediaTabIds = remember { mutableStateMapOf<String, Boolean>() }
    val videoMediaTabIds = remember { mutableStateMapOf<String, Boolean>() }
    val pendingMediaStopRef = remember { mutableStateOf<Runnable?>(null) }
    var detectedManifestUrl by remember { mutableStateOf<String?>(null) }
    var showInstalledPwasModal by remember { mutableStateOf(false) }
    val installedPwas = remember { mutableStateListOf<InstalledPwaEntry>().apply { addAll(loadInstalledPwas(prefs)) } }
    var hasRequestedMediaNotifPerm by remember { mutableStateOf(false) }
    val onOpenNativeQrScannerRef = remember { mutableStateOf<(() -> Unit)?>(null) }

    // Multi-Tab Chromium WebView Pool (up to 4 live tabs normally, 1 in Energy Saver for 0ms switching)
    val webViewPool = remember { mutableStateMapOf<String, WebView>() }
    val tabAccessOrder = remember { mutableStateListOf<String>() }
    var poolHostFrame: FrameLayout? by remember { mutableStateOf<FrameLayout?>(webViewHostFrame) }
    var internalWebView: WebView? by remember { mutableStateOf(null) }
    var splitWebViewInstance by remember { mutableStateOf<WebView?>(null) }

    fun markTabRecentlyUsed(tabId: String) {
        tabAccessOrder.removeAll { it == tabId }
        tabAccessOrder.add(tabId)
    }

    fun applyThemeModeSelection(mode: String) {
        val clean = AdBlockEngine.normalizeThemeMode(mode)
        appThemeMode = clean
        AdBlockEngine.themeMode = clean
        prefs.edit().putString("app_theme_mode", clean).apply()
        onApplyShellTheme(clean)
    }

    var lastSyncedShellTheme by remember { mutableStateOf("") }

    fun applySettingsToWebView(wv: WebView, desktopModeForTab: Boolean, themeModeForWeb: String = appThemeMode) {
        val pal = omarvioPalette(themeModeForWeb)
        wv.setBackgroundColor(AndroidColor.parseColor(pal.androidPageBgHex))
        wv.settings.javaScriptEnabled = isJsEnabled
        wv.settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
        wv.settings.textZoom = effectiveWebViewTextZoom(wv.context, textZoomPercent)
        wv.settings.cacheMode = if (isNetworkOnline(wv.context)) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_CACHE_ELSE_NETWORK
        val activeUrl = wv.url ?: currentUrl
        val useDarkening = forceDarkWeb && !pal.isLight && AdBlockEngine.shouldAllowForceDarkForUrl(activeUrl)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(wv.settings, useDarkening)
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            @Suppress("DEPRECATION")
            wv.settings.forceDark = if (useDarkening) WebSettings.FORCE_DARK_ON else WebSettings.FORCE_DARK_OFF
        }
        val allowCookies = !blockThirdPartyCookies || AdBlockEngine.shouldAllowThirdPartyCookiesForPage(activeUrl)
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, allowCookies)
    }

    fun syncPrivacyAndWebSettings() {
        val cleanTheme = AdBlockEngine.normalizeThemeMode(appThemeMode)
        AdBlockEngine.themeMode = cleanTheme
        AdBlockEngine.adBlockEnabled = adBlockEnabled
        AdBlockEngine.easyListEnabled = easyListEnabled
        AdBlockEngine.easyPrivacyEnabled = easyPrivacyEnabled
        AdBlockEngine.privacyBadgerEnabled = privacyBadgerEnabled
        AdBlockEngine.peterLoweEnabled = peterLoweEnabled
        AdBlockEngine.malwarePhishingEnabled = malwarePhishingEnabled
        AdBlockEngine.annoyancesEnabled = annoyancesEnabled
        AdBlockEngine.stripReferrerEnabled = stripReferrerEnabled
        AdBlockEngine.webrtcShieldEnabled = webrtcShieldEnabled
        AdBlockEngine.cookieRejecterEnabled = cookieRejecterEnabled
        AdBlockEngine.chameleonEnabled = chameleonEnabled
        AdBlockEngine.localNetworkShieldEnabled = localNetworkShieldEnabled
        AdBlockEngine.cnameShieldEnabled = cnameShieldEnabled
        AdBlockEngine.sensorBatterySpoofEnabled = sensorBatterySpoofEnabled
        AdBlockEngine.ultrasonicBlockEnabled = ultrasonicBlockEnabled
        AdBlockEngine.metadataStripperEnabled = metadataStripperEnabled
        AdBlockEngine.promptSanitizerEnabled = promptSanitizerEnabled
        AdBlockEngine.brandPhishingGuardEnabled = brandPhishingGuardEnabled
        AdBlockEngine.activeDeceptionEnabled = activeDeceptionEnabled
        AdBlockEngine.behavioralJitterEnabled = behavioralJitterEnabled
        AdBlockEngine.decoyTrafficEnabled = decoyTrafficEnabled
        AdBlockEngine.stripTrackingParamsEnabled = stripReferrerEnabled || (adBlockEnabled && (privacyBadgerEnabled || easyPrivacyEnabled))
        AdBlockEngine.httpsOnlyEnabled = httpsOnlyMode
        AdBlockEngine.doNotTrackEnabled = doNotTrackEnabled
        AdBlockEngine.saveToPrefs(prefs)
        if (cleanTheme != lastSyncedShellTheme) {
            lastSyncedShellTheme = cleanTheme
            onApplyShellTheme(cleanTheme)
        }
        webViewPool.forEach { (tabId, wv) ->
            val tabItem = tabs.firstOrNull { it.id == tabId }
            applySettingsToWebView(wv, tabItem?.isDesktopMode ?: isDesktopMode, cleanTheme)
            OmarVioWebViewClient.injectLiveThemeAndShields(wv, wv.url, forceDarkWeb)
        }
        splitWebViewInstance?.let { splitWv ->
            applySettingsToWebView(splitWv, isDesktopMode, cleanTheme)
            OmarVioWebViewClient.injectLiveThemeAndShields(splitWv, splitWv.url, forceDarkWeb)
        }
    }

    LaunchedEffect(
        appThemeMode,
        adBlockEnabled,
        easyListEnabled,
        easyPrivacyEnabled,
        privacyBadgerEnabled,
        peterLoweEnabled,
        malwarePhishingEnabled,
        annoyancesEnabled,
        blockThirdPartyCookies,
        doNotTrackEnabled,
        stripReferrerEnabled,
        webrtcShieldEnabled,
        cookieRejecterEnabled,
        chameleonEnabled,
        localNetworkShieldEnabled,
        cnameShieldEnabled,
        sensorBatterySpoofEnabled,
        ultrasonicBlockEnabled,
        metadataStripperEnabled,
        promptSanitizerEnabled,
        brandPhishingGuardEnabled,
        activeDeceptionEnabled,
        behavioralJitterEnabled,
        decoyTrafficEnabled,
        httpsOnlyMode,
        isJsEnabled,
        forceDarkWeb,
        textZoomPercent
    ) {
        syncPrivacyAndWebSettings()
    }

    LaunchedEffect(decoyTrafficEnabled, energySaverEnabled) {
        if (!decoyTrafficEnabled || energySaverEnabled) return@LaunchedEffect
        val decoyTargets = listOf(
            "https://en.wikipedia.org/favicon.ico",
            "https://www.cloudflare.com/favicon.ico",
            "https://duckduckgo.com/favicon.ico",
            "https://www.mozilla.org/favicon.ico"
        )
        withContext(Dispatchers.IO) {
            while (isActive && decoyTrafficEnabled && !energySaverEnabled) {
                delay(Random.nextLong(35_000L, 75_000L))
                if (!isActive || !decoyTrafficEnabled || energySaverEnabled) break
                var conn: HttpURLConnection? = null
                try {
                    val target = decoyTargets[Random.nextInt(decoyTargets.size)]
                    conn = (URL(target).openConnection() as HttpURLConnection).apply {
                        requestMethod = "HEAD"
                        connectTimeout = 3000
                        readTimeout = 3000
                        useCaches = false
                    }
                    conn.responseCode
                } catch (_: Exception) {
                } finally {
                    try { conn?.disconnect() } catch (_: Exception) {}
                }
            }
        }
    }

    // Persisted Bookmarks, History & In-App Owned Downloads
    val bookmarks = remember {
        mutableStateListOf<SavedEntry>().apply {
            val raw = prefs.getString("bookmarks_json", "[]") ?: "[]"
            try {
                val arr = JSONArray(raw)
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    add(SavedEntry(obj.optString("title"), obj.optString("url")))
                }
            } catch (_: Exception) {}
        }
    }
    val historyList = remember {
        mutableStateListOf<SavedEntry>().apply {
            val raw = prefs.getString("history_json", "[]") ?: "[]"
            try {
                val arr = JSONArray(raw)
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    add(SavedEntry(obj.optString("title"), obj.optString("url")))
                }
            } catch (_: Exception) {}
        }
    }
    val downloadsRecords = remember {
        mutableStateListOf<DownloadRecord>().apply {
            addAll(loadDownloadRecords(prefs))
        }
    }

    fun refreshDownloadsList() {
        downloadsRecords.clear()
        downloadsRecords.addAll(loadDownloadRecords(prefs))
    }

    fun persistBookmarks() {
        val snapshot = bookmarks.toList()
        coroutineScope.launch(Dispatchers.IO) {
            val arr = JSONArray()
            snapshot.forEach { b ->
                arr.put(JSONObject().apply { put("title", b.title); put("url", b.url) })
            }
            prefs.edit().putString("bookmarks_json", arr.toString()).apply()
        }
    }

    fun persistHistory() {
        val snapshot = historyList.take(80).toList()
        coroutineScope.launch(Dispatchers.IO) {
            val arr = JSONArray()
            snapshot.forEach { h ->
                arr.put(JSONObject().apply { put("title", h.title); put("url", h.url) })
            }
            prefs.edit().putString("history_json", arr.toString()).apply()
        }
    }

    var lastHistorySavedAtMs by remember { mutableLongStateOf(0L) }

    fun addHistoryEntry(title: String, url: String) {
        if (!saveHistory || activeTab.isIncognito || url.isBlank() ||
            url.startsWith(OmarvioBinding.WEB_DOMAIN, ignoreCase = true) ||
            url.startsWith("https://appassets.androidplatform.net", ignoreCase = true)
        ) return
        val prev = historyList.firstOrNull()?.url.orEmpty()
        if (prev == url) return
        val now = android.os.SystemClock.uptimeMillis()
        if (prev.substringBefore('#').substringBefore('?') == url.substringBefore('#').substringBefore('?') &&
            (now - lastHistorySavedAtMs) < 1800L
        ) return
        lastHistorySavedAtMs = now
        historyList.removeAll { it.url == url }
        historyList.add(0, SavedEntry(title.ifBlank { url }, url))
        if (historyList.size > 80) historyList.removeAt(historyList.lastIndex)
        persistHistory()
    }

    // Chrome-style Modals & Overlays when browsing
    var showChromeMenu by remember { mutableStateOf(false) }
    var showEngineModal by remember { mutableStateOf(false) }
    var showTabsModal by remember { mutableStateOf(false) }
    var showBookmarksModal by remember { mutableStateOf(false) }
    var showHistoryModal by remember { mutableStateOf(false) }
    var showDownloadsModal by remember { mutableStateOf(false) }
    var showFindBar by remember { mutableStateOf(false) }
    var findQuery by remember { mutableStateOf("") }
    var showNativeSettingsModal by remember { mutableStateOf(false) }
    var showReaderModal by remember { mutableStateOf(false) }
    var readerTitle by remember { mutableStateOf("") }
    var readerContent by remember { mutableStateOf("") }
    var readerTheme by remember { mutableIntStateOf(0) } // 0 = Dark, 1 = Sepia, 2 = Light
    var readerFontSize by remember { mutableIntStateOf(16) }
    var httpsWarningState by remember { mutableStateOf<HttpsOnlyWarningState?>(null) }
    var allowedHttpHostsList by remember { mutableStateOf(AdBlockEngine.getAllowedHttpHostsList()) }
    var dynamicFilterStatus by remember { mutableStateOf(AdBlockEngine.dynamicFilterVersion) }
    var isSyncingFilterLists by remember { mutableStateOf(false) }
    var webContextMenuTarget by remember { mutableStateOf<Pair<String, Boolean>?>(null) }
    var imageViewerState by remember { mutableStateOf<Triple<String, String, String>?>(null) }
    var addToHomeDialogState by remember { mutableStateOf<Triple<String, String, Boolean>?>(null) }
    var addToHomeFavicon by remember { mutableStateOf<Bitmap?>(null) }
    var showTrackerRadarModal by remember { mutableStateOf(false) }
    var showAppSuiteModal by remember { mutableStateOf(false) }
    var showNativeLensModal by remember { mutableStateOf(false) }
    var showPowerToolsModal by remember { mutableStateOf(false) }
    var linkClinicInitialUrl by remember { mutableStateOf<String?>(null) }
    var showSiteControlsModal by remember { mutableStateOf(false) }
    var docsModalInitialTab by remember { mutableStateOf<String?>(null) }
    var isEditingShortcuts by remember { mutableStateOf(false) }
    var showAddShortcutDialog by remember { mutableStateOf(false) }
    var newShortcutNameDraft by remember { mutableStateOf("") }
    var newShortcutUrlDraft by remember { mutableStateOf("") }
    var splitSecondUrl by remember { mutableStateOf<String?>(null) }
    var splitCurrentUrl by remember { mutableStateOf("") }
    var splitPageTitle by remember { mutableStateOf("Split View") }
    var miniWindowUrl by remember { mutableStateOf<String?>(null) }
    var activeLocalDoc by remember { mutableStateOf<LocalDocumentState?>(null) }
    var lastBridgeFindQuery by remember { mutableStateOf("") }

    val openLocalDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            onLoadDocumentUri(uri) { doc ->
                if (doc != null) {
                    activeLocalDoc = doc
                } else {
                    Toast.makeText(context, "এই ফাইল ফরম্যাট সমর্থিত নয় (PDF / TXT / MD / CSV / JSON খুলুন)", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    val omniboxFocusRequester = remember { FocusRequester() }
    val homeSearchFocusRequester = remember { FocusRequester() }
    val findBarFocusRequester = remember { FocusRequester() }
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val onOpenNewTabUrlRef = remember { mutableStateOf<((String) -> Unit)?>(null) }
    val onNavigateToUrlRef = remember { mutableStateOf<((String, Boolean?) -> Unit)?>(null) }

    var isHomeSearchFocused by remember { mutableStateOf(false) }
    var isOmniboxFocused by remember { mutableStateOf(false) }
    var homeSuggestions by remember { mutableStateOf<List<NativeSuggestionItem>>(emptyList()) }
    var omniboxSuggestions by remember { mutableStateOf<List<NativeSuggestionItem>>(emptyList()) }

    LaunchedEffect(isHomeVisible, isHomeSearchFocused, homeSearchText) {
        if (!isHomeVisible || !isHomeSearchFocused) {
            if (homeSuggestions.isNotEmpty()) homeSuggestions = emptyList()
            return@LaunchedEffect
        }
        val clean = homeSearchText.trim()
        // Debounce slightly off-main-thread so rapid typing has 0ms keyboard lag
        delay(55)
        val localList = withContext(Dispatchers.Default) {
            buildLocalSuggestions(homeSearchText, bookmarks, historyList, maxItems = 7)
        }
        homeSuggestions = localList
        if (clean.length >= 2) {
            delay(130)
            homeSuggestions = fetchAndroidSearchSuggestions(clean, bookmarks, historyList, maxItems = 7)
        }
    }

    LaunchedEffect(isHomeVisible, isOmniboxFocused, inputUrl, currentUrl) {
        if (isHomeVisible || !isOmniboxFocused) {
            if (omniboxSuggestions.isNotEmpty()) omniboxSuggestions = emptyList()
            return@LaunchedEffect
        }
        val clean = inputUrl.trim()
        if (clean.isEmpty() || clean == currentUrl) {
            omniboxSuggestions = withContext(Dispatchers.Default) {
                buildLocalSuggestions("", bookmarks, historyList, maxItems = 6)
            }
            return@LaunchedEffect
        }
        delay(55)
        val localList = withContext(Dispatchers.Default) {
            buildLocalSuggestions(clean, bookmarks, historyList, maxItems = 7)
        }
        omniboxSuggestions = localList
        if (clean.length >= 2) {
            delay(130)
            omniboxSuggestions = fetchAndroidSearchSuggestions(clean, bookmarks, historyList, maxItems = 7)
        }
    }

    LaunchedEffect(isLoading, currentUrl) {
        if (isLoading) {
            delay(8500)
            if (loadingProgress >= 75) {
                isLoading = false
                loadingProgress = 100
            }
        }
    }

    // Biometric & PIN Privacy Vault Lock State
    var vaultLockEnabled by remember { mutableStateOf(prefs.getBoolean("vault_lock_enabled", false)) }
    var vaultPinCode by remember { mutableStateOf(prefs.getString("vault_pin_code", "") ?: "") }
    var isVaultSessionUnlocked by remember { mutableStateOf(false) }
    var pendingLockedAction by remember { mutableStateOf<(() -> Unit)?>(null) }
    var showPinUnlockDialog by remember { mutableStateOf(false) }
    var showSetPinDialog by remember { mutableStateOf(false) }
    var pinEntryInput by remember { mutableStateOf("") }
    var newPinInput by remember { mutableStateOf("") }

    // Native AI Assistant Modal State + Voice/TTS + Auto-Update State
    var showAiAssistantModal by remember { mutableStateOf(false) }
    var aiPromptInput by remember { mutableStateOf("") }
    var aiResponseText by remember { mutableStateOf("") }
    var aiSelectedModel by remember { mutableStateOf("gemini-4-hydrogen") }
    var aiUseDirectEngine by remember { mutableStateOf(prefs.getBoolean("ai_direct_engine", true)) }
    var aiEngineLabel by remember { mutableStateOf("") }
    var isAiLoading by remember { mutableStateOf(false) }
    var aiErrorText by remember { mutableStateOf<String?>(null) }

    var isTtsSpeaking by remember { mutableStateOf(false) }
    var ttsController by remember { mutableStateOf<TextToSpeech?>(null) }
    var ttsReady by remember { mutableStateOf(false) }
    var ttsSpeechRate by remember { mutableFloatStateOf(1.0f) }

    // Page Translate, Read Aloud Mini-Player, Tap-to-Read & Selection Translate states
    val tapReadToken = remember { java.util.UUID.randomUUID().toString() }
    val downloadBridgeToken = remember { java.util.UUID.randomUUID().toString() }
    var showTranslateBar by remember { mutableStateOf(false) }
    var currentTranslateLang by remember { mutableStateOf("original") }
    var isTranslatingPage by remember { mutableStateOf(false) }
    var showReadAloudBar by remember { mutableStateOf(false) }
    var tapToReadEnabled by remember { mutableStateOf(false) }
    val readAloudParagraphs = remember { mutableStateListOf<String>() }
    var readAloudIndex by remember { mutableIntStateOf(0) }
    var isAutoAdvancingSpeech by remember { mutableStateOf(false) }
    var selectionTranslationResult by remember { mutableStateOf<Pair<String, String>?>(null) }
    val onSpeechUtteranceDoneRef = remember { mutableStateOf<(() -> Unit)?>(null) }
    val mainHandler = remember { Handler(Looper.getMainLooper()) }

    DisposableEffect(context) {
        var activeTts: TextToSpeech? = null
        val progressListener = object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                mainHandler.post { isTtsSpeaking = true }
            }

            override fun onDone(utteranceId: String?) {
                mainHandler.post {
                    isTtsSpeaking = false
                    onSpeechUtteranceDoneRef.value?.invoke()
                }
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                mainHandler.post {
                    isTtsSpeaking = false
                    isAutoAdvancingSpeech = false
                }
            }
        }
        fun configureReadyEngine(engine: TextToSpeech?) {
            engine ?: return
            try {
                engine.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
            } catch (_: Exception) {}
            engine.setOnUtteranceProgressListener(progressListener)
            ttsController = engine
            ttsReady = true
        }
        val hasGoogleTts = try {
            context.packageManager.getPackageInfo("com.google.android.tts", 0)
            true
        } catch (_: Exception) {
            false
        }
        if (hasGoogleTts) {
            var googleTts: TextToSpeech? = null
            googleTts = TextToSpeech(context, { status ->
                if (status == TextToSpeech.SUCCESS) {
                    configureReadyEngine(googleTts)
                } else {
                    try { googleTts?.shutdown() } catch (_: Exception) {}
                    var fallbackTts: TextToSpeech? = null
                    fallbackTts = TextToSpeech(context) { fbStatus ->
                        if (fbStatus == TextToSpeech.SUCCESS) {
                            configureReadyEngine(fallbackTts)
                        }
                    }
                    activeTts = fallbackTts
                    ttsController = fallbackTts
                }
            }, "com.google.android.tts")
            activeTts = googleTts
            ttsController = googleTts
        } else {
            var defaultTts: TextToSpeech? = null
            defaultTts = TextToSpeech(context) { status ->
                if (status == TextToSpeech.SUCCESS) {
                    configureReadyEngine(defaultTts)
                }
            }
            activeTts = defaultTts
            ttsController = defaultTts
        }
        onDispose {
            try {
                ttsController?.stop()
                ttsController?.shutdown()
                activeTts?.stop()
                activeTts?.shutdown()
            } catch (_: Exception) {}
            ttsController = null
            ttsReady = false
            isTtsSpeaking = false
        }
    }

    fun stopSpeakingOutLoud(cancelAutoAdvance: Boolean = true) {
        if (cancelAutoAdvance) {
            isAutoAdvancingSpeech = false
        }
        try {
            ttsController?.stop()
        } catch (_: Exception) {
        }
        isTtsSpeaking = false
    }

    fun speakOutLoud(rawText: String, keepAutoAdvance: Boolean = false) {
        val clean = rawText.trim().take(1800)
        if (clean.isEmpty()) return
        if (!keepAutoAdvance) {
            isAutoAdvancingSpeech = false
        }
        val engine = ttsController
        if (engine == null || !ttsReady) {
            Toast.makeText(context, "ভয়েস আউটপুট প্রস্তুত হচ্ছে...", Toast.LENGTH_SHORT).show()
            return
        }
        val hasBengali = clean.any { it in '\u0980'..'\u09FF' }
        val candidates = if (hasBengali) {
            listOf(Locale("bn", "BD"), Locale("bn", "IN"), Locale("bn"), Locale.getDefault())
        } else {
            listOf(Locale.US, Locale("en", "GB"), Locale.getDefault())
        }
        for (loc in candidates) {
            val langRes = engine.setLanguage(loc)
            if (langRes != TextToSpeech.LANG_MISSING_DATA && langRes != TextToSpeech.LANG_NOT_SUPPORTED) {
                break
            }
        }
        engine.setSpeechRate(ttsSpeechRate)
        isTtsSpeaking = true
        val speakStatus = engine.speak(clean, TextToSpeech.QUEUE_FLUSH, null, "omarvio_tts_${System.currentTimeMillis()}")
        if (speakStatus == TextToSpeech.ERROR) {
            isTtsSpeaking = false
            isAutoAdvancingSpeech = false
            Toast.makeText(context, "ভয়েস আউটপুট শুরু করা যায়নি", Toast.LENGTH_SHORT).show()
        }
    }

    LaunchedEffect(Unit) {
        onSpeechUtteranceDoneRef.value = {
            if (isAutoAdvancingSpeech && showReadAloudBar) {
                val nextIdx = readAloudIndex + 1
                if (nextIdx < readAloudParagraphs.size) {
                    readAloudIndex = nextIdx
                    speakOutLoud(readAloudParagraphs[nextIdx], keepAutoAdvance = true)
                } else {
                    isAutoAdvancingSpeech = false
                    isTtsSpeaking = false
                }
            }
        }
    }

    fun translateSelectedSnippet(snippet: String) {
        val clean = snippet.trim().take(1200)
        if (clean.isEmpty()) return
        coroutineScope.launch {
            Toast.makeText(context, "🌐 নির্বাচিত অংশ অনুবাদ হচ্ছে...", Toast.LENGTH_SHORT).show()
            val translated = withContext(Dispatchers.IO) {
                translateTextViaGtx(clean, "bn")
            }
            if (!translated.isNullOrBlank()) {
                selectionTranslationResult = clean to translated
            } else {
                Toast.makeText(context, "অনুবাদ করা যায়নি", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun translateActiveWebPage(targetLang: String) {
        val wv = internalWebView ?: return
        currentTranslateLang = targetLang
        if (targetLang == "original") {
            val restoreJs = """
                (function(){
                    try {
                        var map = window.__omarvioOrigNodes;
                        if (map && Array.isArray(map)) {
                            for (var i = 0; i < map.length; i++) {
                                if (map[i] && map[i].n) map[i].n.nodeValue = map[i].o;
                            }
                        }
                    } catch(e) {}
                })();
            """.trimIndent()
            wv.evaluateJavascript(restoreJs, null)
            Toast.makeText(context, "🌐 মূল ভাষায় ফিরিয়ে আনা হয়েছে", Toast.LENGTH_SHORT).show()
            return
        }
        if (isTranslatingPage) return
        isTranslatingPage = true
        val extractJs = """
            (function(){
                try {
                    if (!window.__omarvioOrigNodes) {
                        var list = [];
                        var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
                            acceptNode: function(node) {
                                var p = node.parentElement;
                                if (!p) return NodeFilter.FILTER_REJECT;
                                var tag = p.tagName;
                                if (tag==='SCRIPT'||tag==='STYLE'||tag==='NOSCRIPT'||tag==='CODE'||tag==='PRE'||tag==='TEXTAREA'||tag==='INPUT'||tag==='SVG') return NodeFilter.FILTER_REJECT;
                                var v = (node.nodeValue||'').trim();
                                if (v.length < 2) return NodeFilter.FILTER_SKIP;
                                return NodeFilter.FILTER_ACCEPT;
                            }
                        });
                        var n;
                        while ((n = w.nextNode()) && list.length < 220) {
                            list.push({ n: n, o: n.nodeValue });
                        }
                        window.__omarvioOrigNodes = list;
                    }
                    var out = [];
                    for (var i = 0; i < window.__omarvioOrigNodes.length; i++) {
                        out.push({ i: i, t: window.__omarvioOrigNodes[i].o });
                    }
                    return JSON.stringify(out);
                } catch(e) { return "[]"; }
            })();
        """.trimIndent()
        wv.evaluateJavascript(extractJs) { raw ->
            coroutineScope.launch {
                val decoded = try {
                    if (raw != null && raw.startsWith("\"")) JSONObject("{\"v\":$raw}").optString("v", "[]") else raw ?: "[]"
                } catch (_: Exception) {
                    "[]"
                }
                val patches = withContext(Dispatchers.IO) {
                    val outArr = JSONArray()
                    try {
                        val srcArr = JSONArray(decoded)
                        val sep = "\n[[OMV]]\n"
                        var idx = 0
                        while (idx < srcArr.length()) {
                            val batchIds = mutableListOf<Int>()
                            val batchTexts = mutableListOf<String>()
                            var charCount = 0
                            while (idx < srcArr.length() && batchIds.size < 10 && charCount < 2200) {
                                val item = srcArr.getJSONObject(idx)
                                val id = item.getInt("i")
                                val txt = item.optString("t", "")
                                batchIds.add(id)
                                batchTexts.add(txt)
                                charCount += txt.length + sep.length
                                idx++
                            }
                            val combined = batchTexts.joinToString(sep)
                            val tr = translateTextViaGtx(combined, targetLang)
                            if (!tr.isNullOrBlank()) {
                                val parts = tr.split(Regex("\\s*\\[\\[OMV]]\\s*"))
                                if (parts.size == batchIds.size) {
                                    for (p in batchIds.indices) {
                                        outArr.put(JSONObject().put("i", batchIds[p]).put("t", parts[p]))
                                    }
                                } else {
                                    for (p in batchIds.indices) {
                                        val single = translateTextViaGtx(batchTexts[p], targetLang)
                                        if (!single.isNullOrBlank()) {
                                            outArr.put(JSONObject().put("i", batchIds[p]).put("t", single))
                                        }
                                    }
                                }
                            }
                        }
                    } catch (_: Exception) {
                    }
                    outArr.toString()
                }
                val applyJs = """
                    (function(){
                        try {
                            var map = window.__omarvioOrigNodes;
                            var patches = $patches;
                            if (!map || !Array.isArray(patches)) return;
                            for (var k = 0; k < patches.length; k++) {
                                var p = patches[k];
                                if (map[p.i] && map[p.i].n) {
                                    map[p.i].n.nodeValue = p.t;
                                }
                            }
                        } catch(e) {}
                    })();
                """.trimIndent()
                wv.evaluateJavascript(applyJs, null)
                isTranslatingPage = false
                Toast.makeText(context, "🌐 পেজটি ${targetLang.uppercase()} ভাষায় অনুবাদ সম্পন্ন", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun setWebViewTapToRead(enabled: Boolean) {
        tapToReadEnabled = enabled
        val wv = internalWebView ?: return
        val js = if (enabled) {
            """
            (function(){
                try {
                    window.__omarvioTapReadActive = true;
                    window.__omarvioTapToken = "$tapReadToken";
                    if (!window.__omarvioTapBound) {
                        window.__omarvioTapBound = true;
                        document.addEventListener('click', function(ev) {
                            if (!window.__omarvioTapReadActive) return;
                            var rawTarget = ev.target;
                            var el = rawTarget && rawTarget.closest ? (rawTarget.closest('p, h1, h2, h3, h4, h5, h6, li, blockquote, [data-attrid], .wDYxhc, .VwiC3b, .hgKElc, [role="heading"]') || rawTarget) : rawTarget;
                            if (!el) return;
                            var txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
                            if (txt.length < 2) return;
                            txt = txt.slice(0, 1500);
                            ev.preventDefault();
                            ev.stopPropagation();
                            if (window.__omarvioLastHighlightEl) {
                                window.__omarvioLastHighlightEl.style.outline = '';
                                window.__omarvioLastHighlightEl.style.backgroundColor = '';
                            }
                            el.style.outline = '2px solid #22d3ee';
                            el.style.backgroundColor = 'rgba(34,211,238,0.14)';
                            window.__omarvioLastHighlightEl = el;
                            if (window.OmarvioReader && window.OmarvioReader.speakParagraph) {
                                window.OmarvioReader.speakParagraph(window.__omarvioTapToken, txt);
                            }
                        }, true);
                    }
                } catch(e) {}
            })();
            """.trimIndent()
        } else {
            """
            (function(){
                try {
                    window.__omarvioTapReadActive = false;
                    if (window.__omarvioLastHighlightEl) {
                        window.__omarvioLastHighlightEl.style.outline = '';
                        window.__omarvioLastHighlightEl.style.backgroundColor = '';
                        window.__omarvioLastHighlightEl = null;
                    }
                } catch(e) {}
            })();
            """.trimIndent()
        }
        wv.evaluateJavascript(js, null)
        Toast.makeText(
            context,
            if (enabled) "👆 এখন যেকোনো লেখার উপর টাচ করলেই শুধু ওই অংশটুকু পড়ে শোনাবে" else "👆 টাচ-টু-রিড বন্ধ করা হয়েছে",
            Toast.LENGTH_SHORT
        ).show()
    }

    fun startReadAloudPage() {
        val wv = internalWebView
        if (wv == null || isHomeVisible) {
            Toast.makeText(context, "শোনার জন্য আগে একটি পেজ বা আর্টিকেল খুলুন", Toast.LENGTH_SHORT).show()
            return
        }
        val script = """
            (function(){
                try {
                    var root = document.querySelector('article') || document.querySelector('main') || document.querySelector('#search') || document.body;
                    var els = root ? root.querySelectorAll('h1, h2, h3, p, blockquote, li, [role="heading"], [data-attrid], .VwiC3b, .hgKElc, .wDYxhc, .ILfuVd') : [];
                    var out = [];
                    var seen = {};
                    for (var i = 0; i < els.length; i++) {
                        var t = (els[i].innerText || '').replace(/\s+/g, ' ').trim();
                        if (!t || t.length < 12 || seen[t]) continue;
                        seen[t] = true;
                        out.push(t.slice(0, 1200));
                        if (out.length >= 60) break;
                    }
                    if (out.length === 0 && root && root.innerText) {
                        var lines = root.innerText.split(/\n+/);
                        for (var k = 0; k < lines.length; k++) {
                            var ln = lines[k].replace(/\s+/g, ' ').trim();
                            if (ln.length >= 12 && !seen[ln]) {
                                seen[ln] = true;
                                out.push(ln.slice(0, 1200));
                                if (out.length >= 60) break;
                            }
                        }
                    }
                    return JSON.stringify(out);
                } catch(e) { return "[]"; }
            })();
        """.trimIndent()
        wv.evaluateJavascript(script) { raw ->
            val cleanJson = try {
                if (raw != null && raw.startsWith("\"")) JSONObject("{\"v\":$raw}").optString("v", "[]") else raw ?: "[]"
            } catch (_: Exception) {
                "[]"
            }
            try {
                val arr = JSONArray(cleanJson)
                readAloudParagraphs.clear()
                for (i in 0 until arr.length()) {
                    val item = arr.optString(i).trim()
                    if (item.isNotEmpty()) readAloudParagraphs.add(item)
                }
                if (readAloudParagraphs.isEmpty()) {
                    Toast.makeText(context, "এই পেজে পড়ার মতো টেক্সট পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
                    return@evaluateJavascript
                }
                readAloudIndex = 0
                showReadAloudBar = true
                isAutoAdvancingSpeech = true
                speakOutLoud(readAloudParagraphs[0], keepAutoAdvance = true)
            } catch (_: Exception) {
                Toast.makeText(context, "ভয়েস রিডার চালু করা যায়নি", Toast.LENGTH_SHORT).show()
            }
        }
    }

    var availableUpdate by remember { mutableStateOf<AppUpdateInfo?>(null) }
    var dismissedUpdateVersion by remember {
        mutableStateOf<String?>(prefs.getString("dismissed_update_version", null))
    }
    var lastUpdateCheckMs by remember { mutableLongStateOf(0L) }
    var isCheckingUpdate by remember { mutableStateOf(false) }

    // Fullscreen HTML5 video state
    var fullscreenView by remember { mutableStateOf<View?>(null) }
    var fullscreenCallback by remember { mutableStateOf<WebChromeClient.CustomViewCallback?>(null) }

    // File upload chooser state + Camera capture + Runtime Permission launcher
    var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var pendingCameraCaptureUri by remember { mutableStateOf<Uri?>(null) }
    var pendingWebPermissionRequest by remember { mutableStateOf<PermissionRequest?>(null) }
    var pendingQrScanAfterPerm by remember { mutableStateOf(false) }

    val webRuntimePermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val pendingReq = pendingWebPermissionRequest
        pendingWebPermissionRequest = null
        if (pendingReq != null) {
            val grantedRes = pendingReq.resources.filter { res ->
                when (res) {
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                        results[Manifest.permission.CAMERA] == true ||
                            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                        results[Manifest.permission.RECORD_AUDIO] == true ||
                            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                    PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID -> true
                    else -> false
                }
            }.toTypedArray()
            if (grantedRes.isNotEmpty()) pendingReq.grant(grantedRes) else pendingReq.deny()
        }
        if (pendingQrScanAfterPerm) {
            pendingQrScanAfterPerm = false
            val camGranted = results[Manifest.permission.CAMERA] == true ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
            if (camGranted) {
                onOpenNativeQrScannerRef.value?.invoke()
            } else {
                Toast.makeText(context, "QR ও ক্যামেরা স্ক্যানার ব্যবহার করতে ক্যামেরা পারমিশন দিন", Toast.LENGTH_SHORT).show()
            }
        }
    }

    val fileChooserLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFileCallback
        val camUri = pendingCameraCaptureUri
        pendingFileCallback = null
        pendingCameraCaptureUri = null
        if (callback == null) return@rememberLauncherForActivityResult

        val uris: Array<Uri>? = if (result.resultCode == Activity.RESULT_OK) {
            val clipData = result.data?.clipData
            val dataUri = result.data?.data
            when {
                clipData != null && clipData.itemCount > 0 -> {
                    Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
                }
                dataUri != null -> arrayOf(dataUri)
                camUri != null -> arrayOf(camUri)
                else -> null
            }
        } else {
            null
        }
        if (uris != null && AdBlockEngine.metadataStripperEnabled) {
            coroutineScope.launch {
                val cleaned = withContext(Dispatchers.IO) {
                    sanitizePickedUrisForUpload(context, uris)
                }
                callback.onReceiveValue(cleaned)
            }
        } else {
            callback.onReceiveValue(uris)
        }
    }

    fun disposeWebViewForTab(tabId: String, saveStateFirst: Boolean = true) {
        val wv = webViewPool.remove(tabId) ?: return
        tabAccessOrder.removeAll { it == tabId }
        if (saveStateFirst) {
            val idx = tabs.indexOfFirst { it.id == tabId }
            if (idx >= 0 && tabs[idx].url.isNotBlank()) {
                val bundle = Bundle()
                try {
                    wv.saveState(bundle)
                    tabs[idx] = tabs[idx].copy(savedWebViewState = bundle)
                } catch (_: Exception) {}
            }
        }
        try {
            wv.stopLoading()
            (wv.parent as? ViewGroup)?.removeView(wv)
            wv.destroy()
        } catch (_: Exception) {}
        if (internalWebView == wv) {
            internalWebView = null
        }
    }

    fun trimWebViewPool(keepTabId: String) {
        val maxPoolSize = if (energySaverEnabled) 1 else 4
        while (webViewPool.size > maxPoolSize) {
            val candidateId = tabAccessOrder.firstOrNull {
                it != keepTabId && webViewPool.containsKey(it) && !playingMediaTabIds.getOrDefault(it, false)
            } ?: webViewPool.keys.firstOrNull {
                it != keepTabId && !playingMediaTabIds.getOrDefault(it, false)
            } ?: break
            val idx = tabs.indexOfFirst { it.id == candidateId }
            disposeWebViewForTab(candidateId, saveStateFirst = true)
            if (idx >= 0 && energySaverEnabled && tabs[idx].url.isNotBlank()) {
                tabs[idx] = tabs[idx].copy(isSleeping = true)
            }
        }
    }

    fun applyEnergySaverState(enabled: Boolean) {
        energySaverEnabled = enabled
        prefs.edit().putBoolean("energy_saver_enabled", enabled).apply()
        val activeId = tabs.getOrNull(activeTabIndex)?.id ?: ""
        if (enabled) {
            for (i in tabs.indices) {
                if (i != activeTabIndex && tabs[i].url.isNotBlank() && !tabs[i].isSleeping &&
                    !playingMediaTabIds.getOrDefault(tabs[i].id, false)
                ) {
                    disposeWebViewForTab(tabs[i].id, saveStateFirst = true)
                    tabs[i] = tabs[i].copy(isSleeping = true, savedWebViewState = null)
                }
            }
        }
        trimWebViewPool(activeId)
        webViewPool.values.forEach { wv ->
            @Suppress("DEPRECATION")
            wv.settings.setRenderPriority(
                if (enabled) WebSettings.RenderPriority.LOW else WebSettings.RenderPriority.HIGH
            )
        }
    }

    fun sleepTabAt(idx: Int) {
        if (idx !in tabs.indices) return
        val t = tabs[idx]
        if (t.url.isBlank()) return
        playingMediaTabIds.remove(t.id)
        videoMediaTabIds.remove(t.id)
        disposeWebViewForTab(t.id, saveStateFirst = false)
        tabs[idx] = t.copy(isSleeping = true, savedWebViewState = null)
        if (idx == activeTabIndex) {
            isHomeVisible = true
            onHomeVisibilityChanged(true)
            currentUrl = ""
            inputUrl = ""
        }
        Toast.makeText(context, "💤 '${t.title}' স্লিপ করা হয়েছে (RAM ফ্রি)", Toast.LENGTH_SHORT).show()
    }

    fun sleepAllBackgroundTabs() {
        var slept = 0
        for (i in tabs.indices) {
            if (i != activeTabIndex && tabs[i].url.isNotBlank() && !tabs[i].isSleeping &&
                !playingMediaTabIds.getOrDefault(tabs[i].id, false)
            ) {
                disposeWebViewForTab(tabs[i].id, saveStateFirst = false)
                tabs[i] = tabs[i].copy(isSleeping = true, savedWebViewState = null)
                slept++
            }
        }
        Toast.makeText(
            context,
            if (slept > 0) "💤 ${slept}টি ব্যাকগ্রাউন্ড ট্যাব স্লিপ করা হয়েছে" else "সব ব্যাকগ্রাউন্ড ট্যাব ইতিমধ্যেই স্লিপ অবস্থায় আছে",
            Toast.LENGTH_SHORT
        ).show()
    }

    fun runWithVaultGuard(action: () -> Unit) {
        if (!vaultLockEnabled || vaultPinCode.isEmpty() || isVaultSessionUnlocked) {
            action()
            return
        }
        pendingLockedAction = action
        onRequestBiometricUnlock(
            {
                isVaultSessionUnlocked = true
                pendingLockedAction?.invoke()
                pendingLockedAction = null
            },
            {
                pinEntryInput = ""
                showPinUnlockDialog = true
            }
        )
    }

    fun saveCurrentPageOfflineMht() {
        val wv = internalWebView
        if (wv == null || isHomeVisible || currentUrl.isBlank()) {
            Toast.makeText(context, "অফলাইনে সেভ করার জন্য আগে একটি সাইট খুলুন", Toast.LENGTH_SHORT).show()
            return
        }
        val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
        dir.mkdirs()
        val safeTitle = pageTitle.replace(Regex("[^a-zA-Z0-9_\\u0980-\\u09FF]+"), "_").trim('_').ifBlank { "omarvio_page" }
        val targetFile = File(dir, "${safeTitle}_${System.currentTimeMillis()}.mht")
        wv.saveWebArchive(targetFile.absolutePath, false) { savedPath ->
            if (!savedPath.isNullOrBlank()) {
                val existing = loadDownloadRecords(prefs).toMutableList()
                existing.add(
                    0,
                    DownloadRecord(
                        id = "mht-${System.currentTimeMillis()}",
                        dmId = -1L,
                        title = File(savedPath).name,
                        url = currentUrl,
                        localPath = savedPath,
                        mimeType = "multipart/related",
                        category = "doc",
                        timestamp = System.currentTimeMillis(),
                        status = "completed"
                    )
                )
                saveDownloadRecords(prefs, existing)
                refreshDownloadsList()
                Toast.makeText(context, "📄 সম্পূর্ণ পেজ অফলাইন (.mht) হিসেবে সেভ হয়েছে!", Toast.LENGTH_LONG).show()
            } else {
                Toast.makeText(context, "পেজটি অফলাইন আর্কাইভ হিসেবে সেভ করা যায়নি", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun selectSearchEngine(engineId: String) {
        selectedEngineId = engineId
        prefs.edit().putString("selected_engine", engineId).apply()
    }

    fun saveOutgoingTabState() {
        val currentIdx = activeTabIndex.coerceIn(0, tabs.lastIndex)
        val cur = tabs[currentIdx]
        val wv = webViewPool[cur.id] ?: internalWebView
        if (wv != null && !isHomeVisible && cur.url.isNotBlank()) {
            val stateBundle = Bundle()
            try {
                wv.saveState(stateBundle)
                tabs[currentIdx] = cur.copy(savedWebViewState = stateBundle)
            } catch (_: Exception) {}
        }
    }

    fun goToHome() {
        val currentIdx = activeTabIndex.coerceIn(0, tabs.lastIndex)
        val curId = tabs[currentIdx].id
        disposeWebViewForTab(curId, saveStateFirst = false)
        tabs[currentIdx] = tabs[currentIdx].copy(url = "", title = "New Tab", savedWebViewState = null)
        isHomeVisible = true
        onHomeVisibilityChanged(true)
        inputUrl = ""
        currentUrl = ""
        canGoBack = false
        canGoForward = false
        showFindBar = false
        showTranslateBar = false
        currentTranslateLang = "original"
        isTranslatingPage = false
        selectionTranslationResult = null
        tapToReadEnabled = false
        showReadAloudBar = false
        stopSpeakingOutLoud(cancelAutoAdvance = true)
    }

    fun createNewTab(incognito: Boolean = false, sandboxed: Boolean = false) {
        saveOutgoingTabState()
        val newTab = BrowserTabState(
            id = "tab-${System.currentTimeMillis()}",
            title = when {
                sandboxed -> "Sandbox Tab"
                incognito -> "Incognito Tab"
                else -> "New Tab"
            },
            url = "",
            isIncognito = incognito || sandboxed,
            isSandboxed = sandboxed,
            isDesktopMode = isDesktopMode
        )
        tabs.add(newTab)
        activeTabIndex = tabs.lastIndex
        webViewPool.values.forEach { it.visibility = View.GONE }
        internalWebView = null
        isHomeVisible = true
        onHomeVisibilityChanged(true)
        inputUrl = ""
        currentUrl = ""
        canGoBack = false
        canGoForward = false
        showFindBar = false
    }

    fun toggleDesktopMode(forceState: Boolean? = null) {
        val next = forceState ?: !isDesktopMode
        isDesktopMode = next
        val currentIdx = activeTabIndex.coerceIn(0, tabs.lastIndex)
        val active = tabs[currentIdx]
        val switchedUrl = if (active.url.isNotBlank()) normalizeModeUrl(active.url, next) else ""
        tabs[currentIdx] = active.copy(
            isDesktopMode = next,
            url = if (switchedUrl.isNotBlank()) switchedUrl else active.url
        )
        internalWebView?.let { wv ->
            wv.settings.userAgentString = if (next) DESKTOP_USER_AGENT else MOBILE_USER_AGENT
            wv.settings.useWideViewPort = true
            wv.settings.loadWithOverviewMode = true
            wv.settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
            wv.settings.textZoom = effectiveWebViewTextZoom(context, textZoomPercent)
            wv.setInitialScale(0)
            if (!isHomeVisible) {
                val targetToLoad = switchedUrl.ifBlank { currentUrl }
                if (targetToLoad.isNotBlank() && targetToLoad != currentUrl) {
                    currentUrl = targetToLoad
                    inputUrl = targetToLoad
                    wv.loadUrl(targetToLoad)
                } else {
                    wv.reload()
                }
            }
        }
        Toast.makeText(
            context,
            if (next) "🖥️ ডেস্কটপ সাইট চালু হয়েছে (হাত দিয়ে জুম করুন)" else "📱 মোবাইল ভিউ চালু হয়েছে",
            Toast.LENGTH_SHORT
        ).show()
    }

    fun addCurrentSiteToHomeAndLauncher(
        customUrl: String = currentUrl,
        customTitle: String = pageTitle,
        favicon: Bitmap? = internalWebView?.favicon
    ): Boolean {
        val targetUrl = customUrl.trim().ifBlank { WEB_HUB_URL }
        val hostLabel = try {
            Uri.parse(targetUrl).host?.removePrefix("www.") ?: "Website"
        } catch (_: Exception) {
            "Website"
        }
        val cleanTitle = customTitle.trim().ifBlank { hostLabel }.take(24)

        if (shortcuts.none { it.url.equals(targetUrl, ignoreCase = true) }) {
            val badgeChar = cleanTitle.firstOrNull()?.uppercaseChar()?.toString() ?: "W"
            shortcuts.add(
                0,
                NativeShortcut(
                    name = cleanTitle.take(14),
                    url = targetUrl,
                    badge = badgeChar,
                    bgColor = Color(0xFF0284C7),
                    textColor = Color.White
                )
            )
            persistShortcuts()
        }

        val manifestSnapshot = detectedManifestUrl.orEmpty()
        coroutineScope.launch {
            val (meta, fetchedIcon) = withContext(Dispatchers.IO) {
                if (manifestSnapshot.isNotBlank()) {
                    fetchPwaManifestMetadata(targetUrl, manifestSnapshot, cleanTitle)
                } else {
                    PwaManifestMetadata(cleanTitle, targetUrl, "", "standalone", "") to null
                }
            }
            val finalTitle = customTitle.trim().ifBlank { meta.title }.ifBlank { cleanTitle }.take(24)
            val entry = InstalledPwaEntry(
                id = "pwa_${meta.startUrl.lowercase().hashCode()}",
                title = finalTitle,
                startUrl = meta.startUrl,
                themeColor = meta.themeColor,
                displayMode = meta.displayMode
            )
            installedPwas.removeAll { it.id == entry.id || it.startUrl.equals(entry.startUrl, ignoreCase = true) }
            installedPwas.add(0, entry)
            saveInstalledPwas(prefs, installedPwas)

            val pinned = pinWebsiteToAndroidLauncher(
                context = context,
                rawUrl = meta.startUrl,
                rawTitle = finalTitle,
                favicon = fetchedIcon ?: favicon,
                themeColor = meta.themeColor,
                displayMode = meta.displayMode,
                isPwaApp = true
            )
            Toast.makeText(
                context,
                if (pinned) "📲 \"$finalTitle\" স্ট্যান্ডঅ্যালোন PWA অ্যাপ হিসেবে ইনস্টল হচ্ছে!"
                else "📲 \"$finalTitle\" ইনস্টল করা PWA লিস্টে যুক্ত হয়েছে!",
                Toast.LENGTH_SHORT
            ).show()
        }
        return true
    }

    fun openAddToHomePwaDialog() {
        if (isHomeVisible || currentUrl.isBlank()) {
            addToHomeFavicon = null
            addToHomeDialogState = Triple("OMARVIO BROWSER", WEB_HUB_URL, true)
            return
        }
        val targetUrl = currentUrl
        val wv = internalWebView
        val snapshotFavicon = try { wv?.favicon } catch (_: Exception) { null }
        val hostFallback = try {
            Uri.parse(targetUrl).host?.removePrefix("www.") ?: "Web App"
        } catch (_: Exception) {
            "Web App"
        }
        val fallbackTitle = pageTitle.ifBlank { hostFallback }.take(28)
        if (wv == null) {
            addToHomeFavicon = null
            addToHomeDialogState = Triple(fallbackTitle, targetUrl, false)
            return
        }
        val metaJs = """
            (function(){
                try {
                    var hasManifest = !!document.querySelector('link[rel~="manifest"]');
                    var appMeta = document.querySelector('meta[name="application-name"], meta[name="apple-mobile-web-app-title"]');
                    var appTitle = (appMeta && appMeta.getAttribute('content') || document.title || '').trim();
                    return JSON.stringify({ isPwa: hasManifest, title: appTitle });
                } catch(e) {
                    return JSON.stringify({ isPwa: false, title: '' });
                }
            })();
        """.trimIndent()
        wv.evaluateJavascript(metaJs) { rawJson ->
            val decoded = try {
                val inner = if (rawJson != null && rawJson.startsWith("\"")) {
                    JSONObject("{\"v\":$rawJson}").optString("v", "{}")
                } else {
                    rawJson ?: "{}"
                }
                JSONObject(inner)
            } catch (_: Exception) {
                JSONObject()
            }
            val detectedPwa = decoded.optBoolean("isPwa", false)
            val resolvedTitle = decoded.optString("title", "").trim().ifBlank { fallbackTitle }.take(28)
            addToHomeFavicon = snapshotFavicon
            addToHomeDialogState = Triple(resolvedTitle, targetUrl, detectedPwa)
        }
    }

    fun clearAllBrowserData() {
        historyList.clear()
        persistHistory()
        try {
            webViewPool.values.forEach { wv ->
                wv.clearCache(true)
                wv.clearHistory()
                wv.clearFormData()
            }
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
        } catch (_: Exception) {}
        Toast.makeText(context, "🗑️ ব্রাউজিং হিস্ট্রি, কুকি ও ক্যাশ মুছে ফেলা হয়েছে", Toast.LENGTH_SHORT).show()
    }

    fun invalidateAdblockMiddlewareCache(
        refreshFilterLists: Boolean = false,
        reloadCurrentPage: Boolean = true
    ) {
        try {
            webViewPool.values.forEach { wv ->
                wv.clearCache(false)
            }
            splitWebViewInstance?.clearCache(false)
            AdBlockEngine.clearAllTrackerLogs()
        } catch (_: Exception) {}

        val applyAndReload = {
            if (!isHomeVisible && reloadCurrentPage) {
                val targetWv = internalWebView
                if (targetWv != null) {
                    targetWv.evaluateJavascript(AdBlockEngine.buildRuntimeShieldsJs(), null)
                    targetWv.reload()
                }
            }
        }

        if (refreshFilterLists) {
            isSyncingFilterLists = true
            coroutineScope.launch {
                val (ok, status) = AdBlockEngine.invalidateMiddlewareCacheAndRefresh(prefs)
                isSyncingFilterLists = false
                if (status.isNotBlank()) dynamicFilterStatus = status
                applyAndReload()
                if (ok) {
                    Toast.makeText(
                        context,
                        "⚡ Adblocker Middleware ক্যাশ রিসেট সম্পন্ন ($status)",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        } else {
            applyAndReload()
        }
    }

    fun toggleBookmarkCurrent() {
        val targetUrl = currentUrl.trim()
        if (targetUrl.isBlank()) return
        val existingIdx = bookmarks.indexOfFirst { it.url == targetUrl }
        if (existingIdx >= 0) {
            bookmarks.removeAt(existingIdx)
            Toast.makeText(context, "বুকমার্ক সরানো হয়েছে", Toast.LENGTH_SHORT).show()
        } else {
            bookmarks.add(0, SavedEntry(pageTitle.ifBlank { targetUrl }, targetUrl))
            Toast.makeText(context, "★ বুকমার্ক সেভ করা হয়েছে", Toast.LENGTH_SHORT).show()
        }
        persistBookmarks()
    }

    fun checkRemoteUpdate(manualTrigger: Boolean) {
        if (isCheckingUpdate) return
        isCheckingUpdate = true
        lastUpdateCheckMs = System.currentTimeMillis()
        coroutineScope.launch {
            val foundUpdate = withContext(Dispatchers.IO) {
                val ts = System.currentTimeMillis()
                val candidateEndpoints = listOf(
                    "$GITHUB_RAW_RELEASE_URL?t=$ts",
                    "$STATIC_RELEASE_JSON_URL?t=$ts",
                    "$APK_STATUS_API_URL?t=$ts"
                )
                var result: AppUpdateInfo? = null
                for (endpoint in candidateEndpoints) {
                    try {
                        val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                            connectTimeout = 5000
                            readTimeout = 5000
                            requestMethod = "GET"
                            useCaches = false
                            setRequestProperty("Cache-Control", "no-cache")
                        }
                        if (conn.responseCode == 200) {
                            val body = conn.inputStream.bufferedReader().use { it.readText() }
                            val json = JSONObject(body)
                            val remoteVer = json.optString("version", "").trim()
                            val remoteCode = json.optInt("versionCode", 0)
                            val apkUrl = json.optString("directApkUrl", json.optString("apkUrl", DEFAULT_GITHUB_APK_URL)).trim()
                            val hasNewer = (remoteCode > installedVersionCode) || isNewerVersion(remoteVer, installedVersion)
                            if (remoteVer.isNotEmpty() && apkUrl.isNotEmpty() && hasNewer) {
                                result = AppUpdateInfo(remoteVer, remoteCode, apkUrl)
                                break
                            }
                        }
                    } catch (_: Exception) {
                        // Try next fallback endpoint
                    }
                }
                result
            }
            isCheckingUpdate = false
            if (foundUpdate != null) {
                val savedDismissed = prefs.getString("dismissed_update_version", null)
                if (foundUpdate.version != savedDismissed) {
                    dismissedUpdateVersion = null
                    prefs.edit().remove("dismissed_update_version").apply()
                } else {
                    dismissedUpdateVersion = savedDismissed
                }
                availableUpdate = foundUpdate
                if (manualTrigger) {
                    dismissedUpdateVersion = null
                    prefs.edit().remove("dismissed_update_version").apply()
                    Toast.makeText(
                        context,
                        "নতুন আপডেট v${foundUpdate.version} পাওয়া গেছে! উপরের 'আপডেট' বাটনে ট্যাপ করুন।",
                        Toast.LENGTH_LONG
                    ).show()
                }
            } else {
                availableUpdate = null
                dismissedUpdateVersion = null
                prefs.edit().remove("dismissed_update_version").apply()
                if (manualTrigger) {
                    Toast.makeText(
                        context,
                        "আপনার অ্যাপটি সর্বশেষ সংস্করণে (v$installedVersion) আপডেট আছে",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }

    fun dismissComposeInputFocusForWebTouch() {
        var hadComposeFocus = false
        if (isOmniboxFocused) {
            isOmniboxFocused = false
            omniboxSuggestions = emptyList()
            hadComposeFocus = true
        }
        if (isHomeSearchFocused) {
            isHomeSearchFocused = false
            homeSuggestions = emptyList()
            hadComposeFocus = true
        }
        if (hadComposeFocus) {
            focusManager.clearFocus(force = true)
            keyboardController?.hide()
        }
    }

    fun obtainOrCreateWebViewForTab(ctx: Context, tab: BrowserTabState): WebView {
        markTabRecentlyUsed(tab.id)
        webViewPool[tab.id]?.let { existing ->
            applySettingsToWebView(existing, tab.isDesktopMode)
            existing.visibility = View.VISIBLE
            existing.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
            existing.requestFocus()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    existing.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
                } catch (_: Exception) {}
            }
            webViewPool.forEach { (id, other) ->
                if (id != tab.id) {
                    other.visibility = View.GONE
                    other.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !playingMediaTabIds.getOrDefault(id, false)) {
                        try {
                            other.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_WAIVED, true)
                        } catch (_: Exception) {}
                    }
                }
            }
            internalWebView = existing
            onInitWebView(existing)
            return existing
        }

        val created = OmarvioWebView(ctx).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            isFocusable = true
            isFocusableInTouchMode = true
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
            descendantFocusability = ViewGroup.FOCUS_AFTER_DESCENDANTS
            setBackgroundColor(AndroidColor.parseColor(omarvioPalette(appThemeMode).androidPageBgHex))
            // Let Chromium composite hardware GPU tiles directly without extra View offscreen FBO overhead
            setLayerType(View.LAYER_TYPE_NONE, null)
            scrollBarStyle = View.SCROLLBARS_INSIDE_OVERLAY
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
            setOnTouchListener { view, event ->
                if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                    dismissComposeInputFocusForWebTouch()
                    if (!view.hasFocus()) {
                        view.requestFocus()
                    }
                }
                false
            }
            addJavascriptInterface(
                OmarvioReaderBridge(tapReadToken) { text ->
                    mainHandler.post { speakOutLoud(text) }
                },
                "OmarvioReader"
            )
            addJavascriptInterface(
                OmarvioDownloadBridge(downloadBridgeToken) { dataUri, name, mime ->
                    mainHandler.post { onSaveDataUriDownload(dataUri, name, mime) }
                },
                "OmarvioDownloader"
            )
            var lastTabDurationMs = -1L
            var lastTabPositionMs = -1L
            var lastTabProgressSyncMs = 0L
            addJavascriptInterface(
                OmarvioMediaBridge(
                    onStateUpdate = { playing, mediaTitleArg, artistArg, hasVideo ->
                        mainHandler.post {
                            playingMediaTabIds[tab.id] = playing
                            videoMediaTabIds[tab.id] = playing && hasVideo
                            val anyPlaying = playingMediaTabIds.values.any { it }
                            val anyVideo = videoMediaTabIds.values.any { it }
                            val allowBg = backgroundPlayMode != "off"
                            (webViewPool[tab.id] as? OmarvioWebView)?.let { owv ->
                                owv.keepAliveInBackground = playing && allowBg
                                owv.syncKeepAliveVisibility()
                            }
                            if (anyPlaying && allowBg) {
                                pendingMediaStopRef.value?.let { mainHandler.removeCallbacks(it) }
                                pendingMediaStopRef.value = null
                                onMediaPlaybackSync(true, anyVideo, backgroundPlayMode)
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                                    !hasRequestedMediaNotifPerm &&
                                    ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                                ) {
                                    hasRequestedMediaNotifPerm = true
                                    webRuntimePermLauncher.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
                                }
                                val liveTab = tabs.firstOrNull { it.id == tab.id }
                                val liveUrl = liveTab?.url?.takeIf { it.isNotBlank() }
                                    ?: (webViewPool[tab.id]?.url.orEmpty())
                                val livePageTitle = liveTab?.title?.takeIf { it.isNotBlank() }
                                    ?: (webViewPool[tab.id]?.title.orEmpty())
                                val liveHost = try {
                                    Uri.parse(liveUrl).host?.removePrefix("www.")?.removePrefix("m.").orEmpty()
                                } catch (_: Exception) {
                                    ""
                                }
                                val titleLabel = mediaTitleArg.ifBlank { livePageTitle.ifBlank { "OMARVIO Media" } }
                                val subLabel = artistArg.ifBlank { liveHost.ifBlank { "Background playback active" } }
                                MediaPlaybackService.syncPlayback(
                                    context,
                                    true,
                                    titleLabel,
                                    subLabel,
                                    lastTabPositionMs,
                                    lastTabDurationMs
                                )
                            } else if (!allowBg) {
                                pendingMediaStopRef.value?.let { mainHandler.removeCallbacks(it) }
                                pendingMediaStopRef.value = null
                                onMediaPlaybackSync(false, false, backgroundPlayMode)
                                MediaPlaybackService.syncPlayback(context, false)
                            } else {
                                // Grace window prevents YouTube buffering / ad-switch / resolution changes from killing screen-off service
                                pendingMediaStopRef.value?.let { mainHandler.removeCallbacks(it) }
                                val stopTask = Runnable {
                                    pendingMediaStopRef.value = null
                                    val stillPlaying = playingMediaTabIds.values.any { it }
                                    if (!stillPlaying) {
                                        onMediaPlaybackSync(false, false, backgroundPlayMode)
                                        MediaPlaybackService.syncPlayback(context, false)
                                    }
                                }
                                pendingMediaStopRef.value = stopTask
                                mainHandler.postDelayed(stopTask, 3500L)
                            }
                        }
                    },
                    onMetrics = { posMs, durMs, vidW, vidH ->
                        mainHandler.post {
                            val now = android.os.SystemClock.elapsedRealtime()
                            val durChanged = durMs > 0L && kotlin.math.abs(durMs - lastTabDurationMs) > 1000L
                            val seeked = posMs >= 0L && (lastTabPositionMs < 0L || kotlin.math.abs(posMs - lastTabPositionMs) > 3500L)
                            lastTabPositionMs = posMs
                            if (durMs > 0L) lastTabDurationMs = durMs
                            if (vidW > 0 && vidH > 0) {
                                onVideoAspectChanged(vidW, vidH)
                            }
                            if (playingMediaTabIds.getOrDefault(tab.id, false) && backgroundPlayMode != "off" &&
                                (durChanged || seeked || (now - lastTabProgressSyncMs) >= 4500L)
                            ) {
                                lastTabProgressSyncMs = now
                                MediaPlaybackService.syncProgress(context, posMs, durMs)
                            }
                        }
                    }
                ),
                "OmarvioMedia"
            )
            val searchHostWebView = this
            addJavascriptInterface(
                OmarvioNativeSearchBridge { searchHostWebView },
                "OmarvioNativeSearch"
            )
            addJavascriptInterface(
                OmarvioJsBridge(
                    appVersion = installedVersion,
                    trustedHostChecker = {
                        val h = try { Uri.parse(tabs.firstOrNull { it.id == tab.id }?.url.orEmpty()).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
                        val hubHost = try { Uri.parse(OmarvioBinding.WEB_DOMAIN).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
                        h == "appassets.androidplatform.net" || (hubHost.isNotEmpty() && h == hubHost)
                    },
                    onOpenExternalUrl = { url, isIncog ->
                        mainHandler.post { onNavigateToUrlRef.value?.invoke(url, isIncog) }
                    },
                    onSetEngine = { engineId ->
                        mainHandler.post { selectSearchEngine(engineId) }
                    },
                    onSetDesktop = { enabled ->
                        mainHandler.post { toggleDesktopMode(enabled) }
                    },
                    onClearData = {
                        mainHandler.post { clearAllBrowserData() }
                    },
                    onSetAdBlock = { enabled ->
                        mainHandler.post { adBlockEnabled = enabled }
                    },
                    onSetBlockCookies = { blocked ->
                        mainHandler.post { blockThirdPartyCookies = blocked }
                    },
                    onSetHttpsOnly = { enabled ->
                        mainHandler.post { httpsOnlyMode = enabled }
                    },
                    onSetEnergySaver = { enabled ->
                        mainHandler.post { applyEnergySaverState(enabled) }
                    },
                    onSetPrivacyConfig = { jsonCfg ->
                        AdBlockEngine.applyJsonConfig(jsonCfg, prefs) { syncedMode ->
                            mainHandler.post { applyThemeModeSelection(syncedMode) }
                        }
                        mainHandler.post {
                            adBlockEnabled = AdBlockEngine.adBlockEnabled
                            easyListEnabled = AdBlockEngine.easyListEnabled
                            easyPrivacyEnabled = AdBlockEngine.easyPrivacyEnabled
                            privacyBadgerEnabled = AdBlockEngine.privacyBadgerEnabled
                            peterLoweEnabled = AdBlockEngine.peterLoweEnabled
                            malwarePhishingEnabled = AdBlockEngine.malwarePhishingEnabled
                            annoyancesEnabled = AdBlockEngine.annoyancesEnabled
                            httpsOnlyMode = AdBlockEngine.httpsOnlyEnabled
                            doNotTrackEnabled = AdBlockEngine.doNotTrackEnabled
                            stripReferrerEnabled = AdBlockEngine.stripReferrerEnabled
                            webrtcShieldEnabled = AdBlockEngine.webrtcShieldEnabled
                            cookieRejecterEnabled = AdBlockEngine.cookieRejecterEnabled
                            chameleonEnabled = AdBlockEngine.chameleonEnabled
                            localNetworkShieldEnabled = AdBlockEngine.localNetworkShieldEnabled
                            cnameShieldEnabled = AdBlockEngine.cnameShieldEnabled
                            sensorBatterySpoofEnabled = AdBlockEngine.sensorBatterySpoofEnabled
                            ultrasonicBlockEnabled = AdBlockEngine.ultrasonicBlockEnabled
                            metadataStripperEnabled = AdBlockEngine.metadataStripperEnabled
                            promptSanitizerEnabled = AdBlockEngine.promptSanitizerEnabled
                            brandPhishingGuardEnabled = AdBlockEngine.brandPhishingGuardEnabled
                            activeDeceptionEnabled = AdBlockEngine.activeDeceptionEnabled
                            behavioralJitterEnabled = AdBlockEngine.behavioralJitterEnabled
                            decoyTrafficEnabled = AdBlockEngine.decoyTrafficEnabled
                        }
                    },
                    onOpenDownloads = {
                        mainHandler.post { showDownloadsModal = true }
                    },
                    onRegisterDownload = { url, title, category ->
                        mainHandler.post { onDownloadFile(url, MOBILE_USER_AGENT, null, null, category == "apk") }
                    },
                    onCheckAppUpdate = {
                        mainHandler.post { checkRemoteUpdate(manualTrigger = true) }
                    },
                    onOpenSettingsModal = {
                        mainHandler.post { showNativeSettingsModal = true }
                    },
                    onPinShortcut = { url, title ->
                        addCurrentSiteToHomeAndLauncher(url, title, null)
                    },
                    onGoBack = {
                        var didBack = false
                        mainHandler.post {
                            if (WebBackNavigationManager.navigateBack(searchHostWebView)) {
                                canGoBack = WebBackNavigationManager.canNavigateBack(searchHostWebView)
                                canGoForward = WebBackNavigationManager.canNavigateForward(searchHostWebView)
                            }
                        }
                        didBack = true
                        didBack
                    },
                    onGoForward = {
                        mainHandler.post {
                            if (WebBackNavigationManager.navigateForward(searchHostWebView)) {
                                canGoBack = WebBackNavigationManager.canNavigateBack(searchHostWebView)
                                canGoForward = WebBackNavigationManager.canNavigateForward(searchHostWebView)
                            }
                        }
                        true
                    },
                    onExportCleanPdf = { title ->
                        mainHandler.post {
                            val targetWv = internalWebView ?: searchHostWebView
                            try {
                                val pm = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                                val jobName = "${title.ifBlank { pageTitle.ifBlank { "OMARVIO_Document" } }} — OMARVIO PDF"
                                pm?.print(jobName, targetWv.createPrintDocumentAdapter(jobName), PrintAttributes.Builder().build())
                            } catch (_: Exception) {}
                        }
                        true
                    },
                    onSetSplitScreen = { enabled, secondUrl ->
                        mainHandler.post {
                            if (!enabled) {
                                splitSecondUrl = null
                                Toast.makeText(context, "স্প্লিট-স্ক্রিন বন্ধ করা হয়েছে", Toast.LENGTH_SHORT).show()
                            } else {
                                val fallbackSplit = "${preferredHubUrl}&smartSearch=OMARVIO"
                                splitSecondUrl = secondUrl.takeIf { it.isNotBlank() } ?: fallbackSplit
                            }
                        }
                    },
                    onOpenSandboxedTab = { url ->
                        mainHandler.post {
                            createNewTab(incognito = true, sandboxed = true)
                            if (url.isNotBlank()) onNavigateToUrlRef.value?.invoke(url, true)
                        }
                    },
                    onOpenFloatingMiniWindow = { url ->
                        mainHandler.post {
                            miniWindowUrl = url.takeIf { it.isNotBlank() } ?: currentUrl.ifBlank { preferredHubUrl }
                        }
                    },
                    onFindInPage = { query, forward ->
                        mainHandler.post {
                            val targetWv = internalWebView ?: searchHostWebView
                            val clean = query.trim()
                            if (clean.isBlank()) {
                                lastBridgeFindQuery = ""
                                targetWv.clearMatches()
                            } else if (clean == lastBridgeFindQuery) {
                                targetWv.findNext(forward)
                            } else {
                                lastBridgeFindQuery = clean
                                targetWv.findAllAsync(clean)
                            }
                        }
                    },
                    onLaunchExternal = { deepLink, fallbackWeb ->
                        mainHandler.post {
                            try {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink)).apply {
                                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                }
                                context.startActivity(intent)
                            } catch (_: Exception) {
                                if (fallbackWeb.isNotBlank()) onNavigateToUrlRef.value?.invoke(fallbackWeb, false)
                            }
                        }
                    },
                    onSetThemeMode = { mode ->
                        mainHandler.post { applyThemeModeSelection(mode) }
                    },
                    onSetChameleon = { enabled ->
                        mainHandler.post {
                            chameleonEnabled = enabled
                            prefs.edit().putBoolean("chameleon_enabled", enabled).apply()
                        }
                    },
                    onInvalidateAdblockCache = {
                        mainHandler.post {
                            invalidateAdblockMiddlewareCache(
                                refreshFilterLists = true,
                                reloadCurrentPage = false
                            )
                        }
                    },
                    onSetDoHConfig = { mode, customVal ->
                        mainHandler.post {
                            doHModeState = mode
                            if (customVal.isNotEmpty() || mode == "custom") {
                                customDoHState = customVal
                            }
                            AdBlockEngine.doHMode = mode
                            AdBlockEngine.customDoHInput = customDoHState
                            AdBlockEngine.saveToPrefs(prefs)
                        }
                    },
                    onOpenNativeQrScanner = {
                        mainHandler.post { onOpenNativeQrScannerRef.value?.invoke() }
                    },
                    onOpenNativePowerTools = {
                        mainHandler.post { showPowerToolsModal = true }
                    },
                    onOpenNativeLinkClinic = { urlArg ->
                        mainHandler.post { linkClinicInitialUrl = urlArg.ifBlank { currentUrl } }
                    },
                    onOpenNativeSiteControls = {
                        mainHandler.post { showSiteControlsModal = true }
                    }
                ),
                "OmarvioAndroid"
            )

            settings.apply {
                offscreenPreRaster = false
                javaScriptEnabled = isJsEnabled
                domStorageEnabled = true
                databaseEnabled = true
                javaScriptCanOpenWindowsAutomatically = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                textZoom = effectiveWebViewTextZoom(ctx, textZoomPercent)

                val pal = omarvioPalette(appThemeMode)
                val useDarkening = forceDarkWeb && !pal.isLight && AdBlockEngine.shouldAllowForceDarkForUrl(tab.url)
                if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
                    WebSettingsCompat.setAlgorithmicDarkeningAllowed(this, useDarkening)
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    @Suppress("DEPRECATION")
                    forceDark = if (useDarkening) WebSettings.FORCE_DARK_ON else WebSettings.FORCE_DARK_OFF
                }

                setSupportMultipleWindows(true)
                allowFileAccess = false
                loadsImagesAutomatically = true
                useWideViewPort = true
                loadWithOverviewMode = true
                layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
                setSupportZoom(true)
                builtInZoomControls = true
                displayZoomControls = false
                cacheMode = if (isNetworkOnline(ctx)) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_CACHE_ELSE_NETWORK
                userAgentString = if (tab.isDesktopMode) DESKTOP_USER_AGENT else MOBILE_USER_AGENT
            }
            setInitialScale(0)

            val browserWebView = this
            val allowEcosystemCookies = !blockThirdPartyCookies || AdBlockEngine.shouldAllowThirdPartyCookiesForPage(tab.url)
            CookieManager.getInstance().apply {
                setAcceptCookie(true)
                setAcceptThirdPartyCookies(browserWebView, allowEcosystemCookies)
            }

            webChromeClient = OmarVioWebChromeClient(
                onProgressChanged = { progress ->
                    val currentActive = tabs.getOrNull(activeTabIndex)?.id
                    if (tab.id == currentActive) {
                        loadingProgress = progress
                        val nextLoading = progress < 92
                        if (isLoading != nextLoading) {
                            isLoading = nextLoading
                        }
                    }
                },
                onTitleReceived = { title ->
                    if (title.isNotEmpty()) {
                        val tIdx = tabs.indexOfFirst { it.id == tab.id }
                        if (tIdx >= 0) {
                            tabs[tIdx] = tabs[tIdx].copy(title = title)
                        }
                        if (tab.id == tabs.getOrNull(activeTabIndex)?.id) {
                            pageTitle = title
                        }
                    }
                },
                onShowFilePicker = { fileCallback, params ->
                    pendingFileCallback?.onReceiveValue(null)
                    pendingFileCallback = fileCallback
                    try {
                        val acceptTypes = params?.acceptTypes?.joinToString(",").orEmpty()
                        val wantsCamera = params?.isCaptureEnabled == true ||
                            acceptTypes.contains("image", true) ||
                            acceptTypes.contains("video", true)
                        var camIntent: Intent? = null
                        if (wantsCamera && ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            val capFile = File(context.cacheDir, "cam_${System.currentTimeMillis()}.jpg")
                            val capUri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", capFile)
                            pendingCameraCaptureUri = capUri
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
                        pendingCameraCaptureUri = null
                        false
                    }
                },
                onEnterFullscreen = { view, callback ->
                    fullscreenView = view
                    fullscreenCallback = callback
                },
                onExitFullscreen = {
                    fullscreenView = null
                    fullscreenCallback = null
                },
                onOpenNewTabUrl = { targetUrl ->
                    mainHandler.post {
                        onOpenNewTabUrlRef.value?.invoke(targetUrl)
                    }
                },
                onPermissionRequestCallback = { req ->
                    val needed = mutableListOf<String>()
                    if (req.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                        ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                    ) {
                        needed.add(Manifest.permission.CAMERA)
                    }
                    if (req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                        ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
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
                        pendingWebPermissionRequest?.deny()
                        pendingWebPermissionRequest = req
                        webRuntimePermLauncher.launch(needed.toTypedArray())
                    }
                }
            )

            webViewClient = OmarVioWebViewClient(
                context = ctx,
                onPageTitleChanged = { title ->
                    if (tab.id == tabs.getOrNull(activeTabIndex)?.id) {
                        pageTitle = title
                    }
                },
                onUrlChanged = { url ->
                    val tIdx = tabs.indexOfFirst { it.id == tab.id }
                    if (tIdx >= 0) {
                        tabs[tIdx] = tabs[tIdx].copy(url = url)
                    }
                    if (tab.id == tabs.getOrNull(activeTabIndex)?.id) {
                        currentUrl = url
                        if (!isHomeVisible) {
                            inputUrl = url
                            addHistoryEntry(pageTitle, url)
                        }
                        canGoBack = WebBackNavigationManager.canNavigateBack(browserWebView)
                        canGoForward = WebBackNavigationManager.canNavigateForward(browserWebView)
                    }
                },
                onLoadingStateChanged = { loading ->
                    if (tab.id == tabs.getOrNull(activeTabIndex)?.id) {
                        isLoading = loading
                    }
                },
                onBackNavigationChanged = { backAvailable, forwardAvailable ->
                    if (tab.id == tabs.getOrNull(activeTabIndex)?.id) {
                        canGoBack = backAvailable
                        canGoForward = forwardAvailable
                    }
                },
                onHttpsOnlyWarning = { httpUrl, httpsUrl, reason ->
                    httpsWarningState = HttpsOnlyWarningState(httpUrl, httpsUrl, reason)
                },
                isDesktopModeProvider = {
                    tabs.firstOrNull { it.id == tab.id }?.isDesktopMode ?: isDesktopMode
                },
                tabIdProvider = { tab.id },
                assetLoader = assetLoader,
                harmonizeWebPageProvider = { forceDarkWeb },
                desktopZoomPercentProvider = { desktopZoomPercent },
                onRenderProcessCrashed = { deadView, didCrash ->
                    mainHandler.post {
                        try {
                            val crashedWv = deadView ?: webViewPool[tab.id]
                            if (crashedWv != null) {
                                try {
                                    (crashedWv.parent as? ViewGroup)?.removeView(crashedWv)
                                    crashedWv.destroy()
                                } catch (_: Exception) {}
                            }
                            webViewPool.remove(tab.id)
                            if (internalWebView == crashedWv) {
                                internalWebView = null
                            }
                            val tIdx = tabs.indexOfFirst { it.id == tab.id }
                            if (tIdx >= 0 && tIdx == activeTabIndex && !isHomeVisible) {
                                val recoverTab = tabs[tIdx]
                                if (recoverTab.url.isNotBlank()) {
                                    val freshWv = obtainOrCreateWebViewForTab(ctx, recoverTab)
                                    freshWv.loadUrl(normalizeModeUrl(recoverTab.url, recoverTab.isDesktopMode))
                                    Toast.makeText(
                                        context,
                                        if (didCrash) "ট্যাব রেন্ডারার রিকভার করা হয়েছে" else "মেমোরি সাশ্রয়ে ট্যাব রিলোড করা হয়েছে",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        } catch (_: Exception) {}
                    }
                }
            )

            setOnLongClickListener { view ->
                val wv = view as? WebView ?: return@setOnLongClickListener false
                val hit = wv.hitTestResult
                val extra = hit.extra?.trim().orEmpty()
                if (extra.isBlank() || extra.startsWith("javascript:", ignoreCase = true)) {
                    return@setOnLongClickListener false
                }
                when (hit.type) {
                    WebView.HitTestResult.IMAGE_TYPE,
                    WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE -> {
                        webContextMenuTarget = extra to true
                        true
                    }
                    WebView.HitTestResult.SRC_ANCHOR_TYPE -> {
                        webContextMenuTarget = extra to false
                        true
                    }
                    else -> false
                }
            }

            setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
                when {
                    url.startsWith("blob:", ignoreCase = true) -> {
                        val rawGuessed = URLUtil.guessFileName(url, contentDisposition, mimetype)
                        val guessedName = if (mimetype?.contains("pdf", true) == true && !rawGuessed.endsWith(".pdf", true)) {
                            "${rawGuessed.substringBeforeLast('.')}.pdf"
                        } else {
                            rawGuessed
                        }
                        val safeNameJson = JSONObject.quote(guessedName)
                        val safeMimeJson = JSONObject.quote(mimetype ?: "application/octet-stream")
                        val safeUrlJson = JSONObject.quote(url)
                        val blobScript = """
                            (function() {
                                try {
                                    fetch($safeUrlJson)
                                        .then(function(r) { return r.blob(); })
                                        .then(function(blob) {
                                            var reader = new FileReader();
                                            reader.onloadend = function() {
                                                if (reader.result && window.OmarvioDownloader) {
                                                    window.OmarvioDownloader.saveBase64Download("$downloadBridgeToken", reader.result, $safeNameJson, blob.type || $safeMimeJson);
                                                }
                                            };
                                            reader.readAsDataURL(blob);
                                        });
                                } catch(e) {}
                            })();
                        """.trimIndent()
                        browserWebView.evaluateJavascript(blobScript, null)
                    }
                    url.startsWith("data:", ignoreCase = true) -> {
                        val guessedName = URLUtil.guessFileName(url, contentDisposition, mimetype)
                        onSaveDataUriDownload(url, guessedName, mimetype)
                    }
                    else -> {
                        val cleanPath = url.substringBefore('?').substringBefore('#')
                        val isApk = cleanPath.endsWith(".apk", true) ||
                            (contentDisposition?.contains(".apk", true) == true) ||
                            mimetype == "application/vnd.android.package-archive"
                        onDownloadFile(url, userAgent, contentDisposition, mimetype, isApk)
                    }
                }
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                created.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            } catch (_: Exception) {}
        }
        webViewPool[tab.id] = created
        webViewPool.forEach { (id, other) ->
            other.visibility = if (id == tab.id) View.VISIBLE else View.GONE
            if (id != tab.id && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !playingMediaTabIds.getOrDefault(id, false)) {
                try {
                    other.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_WAIVED, true)
                } catch (_: Exception) {}
            }
        }
        poolHostFrame?.let { host ->
            if (created.parent != host) {
                (created.parent as? ViewGroup)?.removeView(created)
                host.addView(created)
            }
        }
        internalWebView = created
        onInitWebView(created)
        trimWebViewPool(tab.id)
        return created
    }

    fun navigateToUrl(rawInput: String, incognitoOverride: Boolean? = null) {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return

        var target = if (
            trimmed.startsWith("http://") ||
            trimmed.startsWith("https://") ||
            (trimmed.contains(".") && !trimmed.contains(" "))
        ) {
            if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) trimmed else "https://$trimmed"
        } else {
            val activeEngine = engines.firstOrNull { it.id == selectedEngineId } ?: engines.first()
            "${activeEngine.searchBase}${Uri.encode(trimmed)}"
        }

        target = AdBlockEngine.unwrapRedirectUrl(target)
        if (AdBlockEngine.isMalwareUrl(target)) {
            Toast.makeText(context, "🛡️ ক্ষতিকর ফিশিং/ম্যালওয়্যার সাইট ব্লক করা হয়েছে", Toast.LENGTH_LONG).show()
            return
        }
        if (httpsOnlyMode && target.startsWith("http://") && !AdBlockEngine.isHttpAllowedForHost(target)) {
            target = "https://" + target.removePrefix("http://")
        }
        httpsWarningState = null

        val currentIdx = activeTabIndex.coerceIn(0, tabs.lastIndex)
        val cur = tabs[currentIdx]
        val finalIncognito = incognitoOverride ?: cur.isIncognito
        target = normalizeModeUrl(target, cur.isDesktopMode)
        val updatedTab = cur.copy(url = target, title = target, isIncognito = finalIncognito, isSleeping = false)
        tabs[currentIdx] = updatedTab

        isHomeVisible = false
        onHomeVisibilityChanged(false)
        currentUrl = target
        inputUrl = target
        homeSearchText = ""
        isHomeSearchFocused = false
        isOmniboxFocused = false
        homeSuggestions = emptyList()
        omniboxSuggestions = emptyList()
        focusManager.clearFocus()
        showReaderModal = false
        currentTranslateLang = "original"
        isTranslatingPage = false
        selectionTranslationResult = null
        tapToReadEnabled = false
        showReadAloudBar = false
        stopSpeakingOutLoud(cancelAutoAdvance = true)
        val wv = obtainOrCreateWebViewForTab(context, updatedTab)
        AdBlockEngine.currentPageHost = try { Uri.parse(target).host?.lowercase().orEmpty() } catch (_: Exception) { "" }
        applySettingsToWebView(wv, updatedTab.isDesktopMode, appThemeMode)
        wv.settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
        val navHost = AdBlockEngine.currentPageHost
        val forceMobileUa = navHost == "m.facebook.com" || navHost == "mbasic.facebook.com" || navHost == "m.youtube.com"
        wv.settings.userAgentString = if (updatedTab.isDesktopMode && !forceMobileUa) DESKTOP_USER_AGENT else MOBILE_USER_AGENT
        wv.settings.textZoom = effectiveWebViewTextZoom(context, textZoomPercent)
        wv.setInitialScale(0)
        wv.onResume()
        try {
            wv.resumeTimers()
        } catch (_: Exception) {}
        loadingProgress = 12
        isLoading = true
        wv.loadUrl(target)
    }

    var voiceInputTarget by remember { mutableStateOf("home") }
    val voiceRecognitionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val spoken = matches?.firstOrNull()?.trim().orEmpty()
            if (spoken.isNotEmpty()) {
                when (voiceInputTarget) {
                    "ai" -> {
                        aiPromptInput = spoken
                        showAiAssistantModal = true
                    }
                    "omnibox" -> {
                        inputUrl = spoken
                        navigateToUrl(spoken)
                    }
                    else -> {
                        homeSearchText = spoken
                        navigateToUrl(spoken)
                    }
                }
            }
        }
    }

    fun launchVoiceSearch(target: String) {
        voiceInputTarget = target
        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "bn-BD")
                putExtra(RecognizerIntent.EXTRA_PROMPT, "কথা বলুন (বাংলা বা ইংরেজি)...")
            }
            voiceRecognitionLauncher.launch(intent)
        } catch (_: Exception) {
            Toast.makeText(context, "ডিভাইসে ভয়েস রিকগনিশন সেবা পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
        }
    }

    fun openReadingMode() {
        val wv = internalWebView
        if (wv == null || isHomeVisible) return
        val readerScript = """
            (function() {
                try {
                    var clone = document.body ? document.body.cloneNode(true) : null;
                    if (!clone) return JSON.stringify({ title: document.title || '', content: '' });
                    var kill = clone.querySelectorAll('script, style, noscript, iframe, nav, aside, header, footer, form, [class*="sidebar"], [id*="sidebar"], [class*="ad-"], [id*="ad-"], [class*="cookie"], [class*="consent"], [class*="comment"]');
                    for (var i = 0; i < kill.length; i++) kill[i].remove();
                    var root = clone.querySelector('article') || clone.querySelector('main') || clone;
                    var els = root.querySelectorAll('h1, h2, h3, p, blockquote, li');
                    var seen = {};
                    var out = [];
                    for (var j = 0; j < els.length; j++) {
                        var t = (els[j].innerText || '').replace(/\s+/g, ' ').trim();
                        if (!t) continue;
                        var tag = els[j].tagName;
                        if ((tag === 'P' || tag === 'LI') && t.length < 25) continue;
                        if (seen[t]) continue;
                        seen[t] = true;
                        out.push(t);
                    }
                    var bodyText = out.length > 0 ? out.join('\n\n') : (root.innerText || '').trim();
                    return JSON.stringify({ title: document.title || '', content: bodyText.slice(0, 12000) });
                } catch (e) {
                    return JSON.stringify({ title: document.title || '', content: '' });
                }
            })();
        """.trimIndent()
        wv.evaluateJavascript(readerScript) { rawJson ->
            try {
                val parsedText = if (rawJson != null && rawJson.startsWith("\"")) {
                    JSONObject("{\"v\":$rawJson}").optString("v", "{}")
                } else {
                    rawJson ?: "{}"
                }
                val obj = JSONObject(parsedText)
                val t = obj.optString("title", pageTitle).ifBlank { pageTitle }
                val c = obj.optString("content", "").trim()
                if (c.isNotEmpty()) {
                    readerTitle = t
                    readerContent = c
                    showReaderModal = true
                } else {
                    Toast.makeText(context, "এই পৃষ্ঠায় পড়ার মতো টেক্সট পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
                }
            } catch (_: Exception) {
                Toast.makeText(context, "রিডার মোড চালু করা যায়নি", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun switchToTab(idx: Int) {
        if (idx !in tabs.indices) return
        if (idx != activeTabIndex) {
            saveOutgoingTabState()
        }
        activeTabIndex = idx
        val target = tabs[idx].copy(isSleeping = false)
        tabs[idx] = target
        isDesktopMode = target.isDesktopMode
        if (target.url.isBlank()) {
            webViewPool.values.forEach { it.visibility = View.GONE }
            internalWebView = null
            isHomeVisible = true
            onHomeVisibilityChanged(true)
            currentUrl = ""
            inputUrl = ""
            canGoBack = false
            canGoForward = false
        } else {
            isHomeVisible = false
            onHomeVisibilityChanged(false)
            currentUrl = target.url
            inputUrl = target.url
            pageTitle = target.title
            val alreadyPooled = webViewPool.containsKey(target.id)
            val wv = obtainOrCreateWebViewForTab(context, target)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    wv.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
                } catch (_: Exception) {}
            }
            wv.onResume()
            try {
                wv.resumeTimers()
            } catch (_: Exception) {}
            wv.settings.userAgentString =
                if (target.isDesktopMode) DESKTOP_USER_AGENT else MOBILE_USER_AGENT
            wv.settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
            wv.settings.textZoom = effectiveWebViewTextZoom(context, textZoomPercent)
            if (!alreadyPooled) {
                if (target.savedWebViewState != null) {
                    wv.restoreState(target.savedWebViewState)
                } else {
                    wv.loadUrl(normalizeModeUrl(target.url, target.isDesktopMode))
                }
            }
            canGoBack = WebBackNavigationManager.canNavigateBack(wv)
            canGoForward = WebBackNavigationManager.canNavigateForward(wv)
        }
    }

    fun openNativeQrScanner() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            showNativeLensModal = true
        } else {
            pendingQrScanAfterPerm = true
            webRuntimePermLauncher.launch(arrayOf(Manifest.permission.CAMERA))
        }
    }

    fun closeTabAt(idx: Int) {
        if (idx !in tabs.indices) return
        val removed = tabs[idx]
        playingMediaTabIds.remove(removed.id)
        videoMediaTabIds.remove(removed.id)
        val anyPlaying = playingMediaTabIds.values.any { it }
        onMediaPlaybackSync(anyPlaying, videoMediaTabIds.values.any { it }, backgroundPlayMode)
        if (!anyPlaying) {
            MediaPlaybackService.syncPlayback(context, false)
        }
        if (removed.isSandboxed || removed.isIncognito) {
            AdBlockEngine.clearTabTrackerLog(removed.id)
            webViewPool[removed.id]?.let { wv ->
                try {
                    wv.clearCache(true)
                    wv.clearFormData()
                    wv.clearHistory()
                } catch (_: Exception) {}
            }
            clearCleanUploadCache(context)
        }
        disposeWebViewForTab(removed.id, saveStateFirst = false)
        if (tabs.size <= 1) {
            tabs[0] = BrowserTabState(id = "tab-${System.currentTimeMillis()}")
            activeTabIndex = 0
            if (removed.isSandboxed || removed.isIncognito) {
                try { WebStorage.getInstance().deleteAllData() } catch (_: Exception) {}
            }
            goToHome()
            return
        }
        tabs.removeAt(idx)
        if ((removed.isSandboxed || removed.isIncognito) && tabs.none { !it.isIncognito && !it.isSandboxed }) {
            try { WebStorage.getInstance().deleteAllData() } catch (_: Exception) {}
        }
        val nextIdx = idx.coerceAtMost(tabs.lastIndex)
        switchToTab(nextIdx)
    }

    LaunchedEffect(Unit) {
        AdBlockEngine.loadFromPrefs(prefs)
        appThemeMode = AdBlockEngine.themeMode
        doHModeState = AdBlockEngine.doHMode
        customDoHState = AdBlockEngine.customDoHInput
        stripReferrerEnabled = AdBlockEngine.stripReferrerEnabled
        webrtcShieldEnabled = AdBlockEngine.webrtcShieldEnabled
        cookieRejecterEnabled = AdBlockEngine.cookieRejecterEnabled
        chameleonEnabled = AdBlockEngine.chameleonEnabled
        localNetworkShieldEnabled = AdBlockEngine.localNetworkShieldEnabled
        cnameShieldEnabled = AdBlockEngine.cnameShieldEnabled
        sensorBatterySpoofEnabled = AdBlockEngine.sensorBatterySpoofEnabled
        ultrasonicBlockEnabled = AdBlockEngine.ultrasonicBlockEnabled
        metadataStripperEnabled = AdBlockEngine.metadataStripperEnabled
        promptSanitizerEnabled = AdBlockEngine.promptSanitizerEnabled
        brandPhishingGuardEnabled = AdBlockEngine.brandPhishingGuardEnabled
        activeDeceptionEnabled = AdBlockEngine.activeDeceptionEnabled
        behavioralJitterEnabled = AdBlockEngine.behavioralJitterEnabled
        decoyTrafficEnabled = AdBlockEngine.decoyTrafficEnabled
        onApplyShellTheme(appThemeMode)
        allowedHttpHostsList = AdBlockEngine.getAllowedHttpHostsList()
        dynamicFilterStatus = AdBlockEngine.dynamicFilterVersion
        onNavigateToUrlRef.value = { raw, inc ->
            navigateToUrl(raw, inc)
        }
        onOpenNewTabUrlRef.value = { targetUrl ->
            createNewTab(incognito = activeTab.isIncognito)
            navigateToUrl(targetUrl, incognitoOverride = activeTab.isIncognito)
        }
        onOpenNativeQrScannerRef.value = {
            openNativeQrScanner()
        }
        onRegisterReturnHome { goToHome() }
        onRegisterDownloadsChanged { refreshDownloadsList() }
        onRegisterApkUpdateCompleted {
            availableUpdate?.let { completed ->
                dismissedUpdateVersion = completed.version
                prefs.edit().putString("dismissed_update_version", completed.version).apply()
            }
            availableUpdate = null
        }
        onRegisterSpeakSelection { selected ->
            mainHandler.post { speakOutLoud(selected) }
        }
        onRegisterTranslateSelection { selected ->
            mainHandler.post { translateSelectedSnippet(selected) }
        }
        onRegisterPreviewImage { src, path, title ->
            mainHandler.post { imageViewerState = Triple(src, path, title) }
        }
        onRegisterOpenLocalDoc { doc ->
            mainHandler.post { activeLocalDoc = doc }
        }
        onRegisterTrimMemory { level ->
            mainHandler.post {
                val keepId = tabs.getOrNull(activeTabIndex)?.id.orEmpty()
                if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL || energySaverEnabled) {
                    val toDispose = webViewPool.keys.filter { it != keepId && !playingMediaTabIds.getOrDefault(it, false) }
                    toDispose.forEach { id ->
                        disposeWebViewForTab(id, saveStateFirst = true)
                    }
                } else {
                    trimWebViewPool(keepId)
                }
            }
        }
        checkRemoteUpdate(manualTrigger = false)
        coroutineScope.launch {
            val (ok, status) = AdBlockEngine.refreshDynamicFilterLists(prefs)
            if (ok) dynamicFilterStatus = status
        }
        // Softly pre-warm Chromium WebView factory after Home UI paints for instant first navigation
        coroutineScope.launch {
            kotlinx.coroutines.delay(180)
            withContext(Dispatchers.Default) {
                try {
                    WebSettings.getDefaultUserAgent(context)
                } catch (_: Exception) {
                }
            }
        }
    }

    val isFullscreenActive = fullscreenView != null
    DisposableEffect(isFullscreenActive) {
        val activity = context as? Activity
        val win = activity?.window
        if (isFullscreenActive && activity != null && win != null) {
            val controller = WindowCompat.getInsetsController(win, win.decorView)
            controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR
        }
        onDispose {
            if (isFullscreenActive && activity != null && win != null) {
                val controller = WindowCompat.getInsetsController(win, win.decorView)
                controller.show(WindowInsetsCompat.Type.systemBars())
                activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
        }
    }

    DisposableEffect(context) {
        val owner = context as? LifecycleOwner
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                val now = System.currentTimeMillis()
                if (availableUpdate?.isDownloading == true || now - lastUpdateCheckMs > 2_000L) {
                    checkRemoteUpdate(manualTrigger = false)
                }
            }
        }
        owner?.lifecycle?.addObserver(observer)
        onDispose {
            owner?.lifecycle?.removeObserver(observer)
        }
    }

    LaunchedEffect(isHomeVisible) {
        onHomeVisibilityChanged(isHomeVisible)
        if (isHomeVisible) {
            webViewPool.values.forEach { it.clearFocus() }
            isOmniboxFocused = false
            detectedManifestUrl = null
        } else {
            keyboardController?.hide()
        }
    }

    LaunchedEffect(isOmniboxFocused) {
        if (isOmniboxFocused && !isHomeVisible) {
            webViewPool.values.forEach { it.clearFocus() }
            kotlinx.coroutines.delay(20)
            try {
                omniboxFocusRequester.requestFocus()
            } catch (_: Exception) {}
            keyboardController?.show()
        }
    }

    var lastManifestCheckedUrl by remember { mutableStateOf("") }

    LaunchedEffect(currentUrl, isLoading, isHomeVisible) {
        if (isHomeVisible || currentUrl.isBlank() ||
            (!currentUrl.startsWith("https://", ignoreCase = true) && !currentUrl.startsWith("http://", ignoreCase = true))
        ) {
            detectedManifestUrl = null
            lastManifestCheckedUrl = ""
            return@LaunchedEffect
        }
        if (!isLoading && currentUrl != lastManifestCheckedUrl) {
            lastManifestCheckedUrl = currentUrl
            internalWebView?.evaluateJavascript(
                "(function(){try{var l=document.querySelector('link[rel~=\"manifest\"]');return l&&l.href?l.href:'';}catch(e){return '';}})();"
            ) { raw ->
                val clean = raw?.trim()?.trim('"')?.takeIf { it.isNotBlank() && it != "null" }
                detectedManifestUrl = clean
            }
        }
    }

    LaunchedEffect(showFindBar) {
        if (showFindBar && !isHomeVisible) {
            webViewPool.values.forEach { it.clearFocus() }
            findBarFocusRequester.requestFocus()
            keyboardController?.show()
        }
    }

    LaunchedEffect(externalLaunchUrl) {
        if (!externalLaunchUrl.isNullOrBlank()) {
            navigateToUrl(externalLaunchUrl)
            onExternalUrlConsumed()
        }
    }

    LaunchedEffect(externalLaunchDoc) {
        if (externalLaunchDoc != null) {
            activeLocalDoc = externalLaunchDoc
            onExternalDocConsumed()
        }
    }

    var lastHomeBackPressMs by remember { mutableLongStateOf(0L) }

    BackHandler(enabled = true) {
        when {
            activeLocalDoc != null -> activeLocalDoc = null
            miniWindowUrl != null -> miniWindowUrl = null
            showInstalledPwasModal -> showInstalledPwasModal = false
            showAppSuiteModal -> showAppSuiteModal = false
            showTrackerRadarModal -> showTrackerRadarModal = false
            imageViewerState != null -> imageViewerState = null
            webContextMenuTarget != null -> webContextMenuTarget = null
            addToHomeDialogState != null -> addToHomeDialogState = null
            showAiAssistantModal -> showAiAssistantModal = false
            showPinUnlockDialog -> {
                showPinUnlockDialog = false
                pendingLockedAction = null
            }
            showSetPinDialog -> showSetPinDialog = false
            fullscreenView != null -> {
                fullscreenCallback?.onCustomViewHidden()
                fullscreenView = null
                fullscreenCallback = null
            }
            httpsWarningState != null -> {
                httpsWarningState = null
                val wv = internalWebView
                if (wv != null && WebBackNavigationManager.canNavigateBack(wv)) {
                    WebBackNavigationManager.navigateBack(wv)
                } else if (wv?.url.isNullOrBlank()) {
                    goToHome()
                }
            }
            showDownloadsModal -> showDownloadsModal = false
            showReaderModal -> showReaderModal = false
            showNativeSettingsModal -> showNativeSettingsModal = false
            showChromeMenu -> showChromeMenu = false
            showEngineModal -> showEngineModal = false
            showTabsModal -> showTabsModal = false
            showBookmarksModal -> showBookmarksModal = false
            showHistoryModal -> showHistoryModal = false
            selectionTranslationResult != null -> selectionTranslationResult = null
            showFindBar -> {
                showFindBar = false
                findQuery = ""
                internalWebView?.clearMatches()
            }
            showTranslateBar -> showTranslateBar = false
            showReadAloudBar || tapToReadEnabled -> {
                showReadAloudBar = false
                tapToReadEnabled = false
                stopSpeakingOutLoud(cancelAutoAdvance = true)
            }
            !isHomeVisible && isOmniboxFocused -> {
                isOmniboxFocused = false
                omniboxSuggestions = emptyList()
                focusManager.clearFocus()
                keyboardController?.hide()
            }
            !isHomeVisible && splitSecondUrl != null -> {
                val sw = splitWebViewInstance
                if (sw != null && WebBackNavigationManager.navigateBack(sw)) {
                    // Navigated back inside secondary split-screen pane
                } else {
                    splitSecondUrl = null
                    Toast.makeText(context, "স্প্লিট-স্ক্রিন বন্ধ করা হয়েছে", Toast.LENGTH_SHORT).show()
                }
            }
            !isHomeVisible -> {
                val wv = internalWebView
                if (wv != null) {
                    wv.evaluateJavascript(
                        "(function(){try{return typeof window.__omarvioHandleBack==='function'?window.__omarvioHandleBack():'at_home';}catch(e){return 'at_home';}})();"
                    ) { rawResult ->
                        val status = rawResult?.trim('"') ?: "at_home"
                        if (status == "handled") {
                            return@evaluateJavascript
                        }
                        if (WebBackNavigationManager.navigateBack(wv)) {
                            canGoBack = WebBackNavigationManager.canNavigateBack(wv)
                            canGoForward = WebBackNavigationManager.canNavigateForward(wv)
                        } else {
                            goToHome()
                        }
                    }
                } else {
                    goToHome()
                }
            }
            isHomeSearchFocused && homeSuggestions.isNotEmpty() -> {
                isHomeSearchFocused = false
                homeSuggestions = emptyList()
                focusManager.clearFocus()
                keyboardController?.hide()
            }
            homeSearchText.isNotEmpty() -> {
                homeSearchText = ""
                keyboardController?.hide()
            }
            else -> {
                val now = System.currentTimeMillis()
                if (now - lastHomeBackPressMs < 2000L) {
                    (context as? Activity)?.finish()
                } else {
                    lastHomeBackPressMs = now
                    Toast.makeText(context, "অ্যাপ থেকে বের হতে আবার Back চাপুন", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    val isFloatingBarVisible = selectionTranslationResult != null || ((showReadAloudBar || tapToReadEnabled) && !isHomeVisible)

    LaunchedEffect(isHomeVisible, activeTab.id, webViewPool.size, splitSecondUrl) {
        val showWebStage = !isHomeVisible
        onRegisterSplitActive(splitSecondUrl != null && !isHomeVisible)
        splitContainerLayout.visibility = if (showWebStage) View.VISIBLE else View.GONE
        if (showWebStage) {
            ViewCompat.requestApplyInsets(splitContainerLayout)
        }
        webViewHostFrame.visibility = if (showWebStage) View.VISIBLE else View.GONE
        homeComposeView.visibility = if (isHomeVisible) View.VISIBLE else View.GONE
        webViewHostFrame.importantForAccessibility = if (isHomeVisible) {
            View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        } else {
            View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        homeComposeView.importantForAccessibility = if (isHomeVisible) {
            View.IMPORTANT_FOR_ACCESSIBILITY_NO
        } else {
            View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        }
        webViewPool.values.forEach { pooledWv ->
            if (pooledWv.parent !== webViewHostFrame) {
                (pooledWv.parent as? ViewGroup)?.removeView(pooledWv)
                webViewHostFrame.addView(pooledWv)
            }
        }
        if (!isHomeVisible) {
            val activeWv = webViewPool[activeTab.id]
            webViewPool.forEach { (id, wv) ->
                val isCur = id == activeTab.id
                wv.visibility = if (isCur) View.VISIBLE else View.GONE
                wv.importantForAccessibility = if (isCur) {
                    View.IMPORTANT_FOR_ACCESSIBILITY_YES
                } else {
                    View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                }
            }
            if (activeWv != null) {
                internalWebView = activeWv
            }
        } else {
            webViewPool.values.forEach { wv ->
                wv.visibility = View.GONE
                wv.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
            }
        }

        val targetSplit = splitSecondUrl
        if (targetSplit != null && !isHomeVisible) {
            splitPaneContainer.visibility = View.VISIBLE
            val existingSplit = splitWebViewInstance
            val splitWv = if (existingSplit != null) {
                existingSplit
            } else {
                WebView(context).apply {
                    layoutParams = FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    isFocusable = true
                    isFocusableInTouchMode = true
                    setLayerType(View.LAYER_TYPE_NONE, null)
                    applySettingsToWebView(this, false, appThemeMode)
                    settings.domStorageEnabled = true
                    settings.useWideViewPort = true
                    settings.loadWithOverviewMode = true
                    settings.setSupportZoom(true)
                    settings.builtInZoomControls = true
                    settings.displayZoomControls = false
                    settings.mediaPlaybackRequiresUserGesture = false
                    settings.userAgentString = MOBILE_USER_AGENT
                    setOnTouchListener { view, event ->
                        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                            dismissComposeInputFocusForWebTouch()
                            if (!view.hasFocus()) {
                                view.requestFocus()
                            }
                        }
                        false
                    }
                    webChromeClient = OmarVioWebChromeClient(
                        onTitleReceived = { title -> if (title.isNotBlank()) splitPageTitle = title },
                        onOpenNewTabUrl = { newUrl ->
                            mainHandler.post {
                                onOpenNewTabUrlRef.value?.invoke(newUrl)
                            }
                        },
                        onPermissionRequestCallback = { req ->
                            val needed = mutableListOf<String>()
                            if (req.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                                ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                            ) {
                                needed.add(Manifest.permission.CAMERA)
                            }
                            if (req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                                ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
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
                                pendingWebPermissionRequest?.deny()
                                pendingWebPermissionRequest = req
                                webRuntimePermLauncher.launch(needed.toTypedArray())
                            }
                        }
                    )
                    webViewClient = OmarVioWebViewClient(
                        context = context,
                        onPageTitleChanged = { if (it.isNotBlank()) splitPageTitle = it },
                        onUrlChanged = { if (it.isNotBlank()) splitCurrentUrl = it },
                        onLoadingStateChanged = {},
                        isDesktopModeProvider = { false },
                        tabIdProvider = { "split" },
                        assetLoader = assetLoader,
                        harmonizeWebPageProvider = { forceDarkWeb },
                        desktopZoomPercentProvider = { 100 },
                        onRenderProcessCrashed = { deadSplit, _ ->
                            mainHandler.post {
                                try {
                                    (deadSplit?.parent as? ViewGroup)?.removeView(deadSplit)
                                    deadSplit?.destroy()
                                } catch (_: Exception) {}
                                splitWebViewInstance = null
                                splitCurrentUrl = ""
                                Toast.makeText(context, "স্প্লিট-স্ক্রিন রেন্ডারার রিকভার হয়েছে", Toast.LENGTH_SHORT).show()
                            }
                        }
                    )
                }.also { created ->
                    splitWebHostFrame.removeAllViews()
                    splitWebHostFrame.addView(created)
                    splitWebViewInstance = created
                }
            }
            if (splitCurrentUrl != targetSplit && splitWv.url != targetSplit) {
                splitCurrentUrl = targetSplit
                splitWv.loadUrl(targetSplit)
            }
        } else {
            splitPaneContainer.visibility = View.GONE
            if (targetSplit == null) {
                splitWebViewInstance?.let { oldSplit ->
                    try {
                        oldSplit.stopLoading()
                        (oldSplit.parent as? ViewGroup)?.removeView(oldSplit)
                        oldSplit.destroy()
                    } catch (_: Exception) {}
                    splitWebViewInstance = null
                    splitCurrentUrl = ""
                    splitPageTitle = "Split View"
                }
            }
        }
    }

    DisposableEffect(splitHeaderComposeView) {
        splitHeaderComposeView.setContent {
            val p = rememberAnimatedOmarvioPalette(appThemeMode)
            var splitQueryInput by remember(splitCurrentUrl, splitSecondUrl) {
                mutableStateOf(
                    formatOmniboxDisplayUrl(splitCurrentUrl.ifBlank { splitSecondUrl.orEmpty() })
                )
            }
            var splitEngineId by remember { mutableStateOf(selectedEngineId) }
            var showSplitTabPicker by remember { mutableStateOf(false) }
            val splitEngine = engines.firstOrNull { it.id == splitEngineId } ?: engines.first()

            fun loadInSplitPane(rawInput: String) {
                val trimmed = rawInput.trim()
                if (trimmed.isEmpty()) return
                val target = if (
                    trimmed.startsWith("http://", true) ||
                    trimmed.startsWith("https://", true) ||
                    (trimmed.contains(".") && !trimmed.contains(" "))
                ) {
                    if (trimmed.startsWith("http://", true) || trimmed.startsWith("https://", true)) trimmed else "https://$trimmed"
                } else {
                    "${splitEngine.searchBase}${Uri.encode(trimmed)}"
                }
                splitSecondUrl = target
                splitCurrentUrl = target
                splitWebViewInstance?.loadUrl(target)
                focusManager.clearFocus()
                keyboardController?.hide()
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .border(width = 1.dp, color = p.border)
                    .padding(horizontal = 6.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IconButton(
                    onClick = {
                        val sw = splitWebViewInstance
                        if (sw != null && WebBackNavigationManager.navigateBack(sw)) {
                            // went back in split pane
                        } else {
                            splitSecondUrl = null
                        }
                    },
                    modifier = Modifier.size(26.dp)
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Split Back", tint = p.textPrimary, modifier = Modifier.size(15.dp))
                }

                // Engine cycle pill for Split Pane
                Text(
                    text = splitEngine.badge.take(5),
                    color = Color.White,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(splitEngine.badgeColor)
                        .clickable {
                            val curIdx = engines.indexOfFirst { it.id == splitEngineId }
                            val nextEngine = engines[(curIdx + 1) % engines.size]
                            splitEngineId = nextEngine.id
                            Toast.makeText(context, "Split Engine: ${nextEngine.label}", Toast.LENGTH_SHORT).show()
                        }
                        .padding(horizontal = 6.dp, vertical = 4.dp)
                )

                // Interactive Split URL / Search bar
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .height(30.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(8.dp))
                        .padding(horizontal = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    BasicTextField(
                        value = splitQueryInput,
                        onValueChange = { splitQueryInput = it },
                        singleLine = true,
                        textStyle = TextStyle(color = p.textPrimary, fontSize = 11.sp),
                        cursorBrush = SolidColor(p.accentCyan),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                        keyboardActions = KeyboardActions(onGo = { loadInSplitPane(splitQueryInput) }),
                        modifier = Modifier.weight(1f)
                    )
                    if (splitQueryInput.isNotEmpty()) {
                        Icon(
                            Icons.Default.Close,
                            contentDescription = "Clear",
                            tint = p.textMuted,
                            modifier = Modifier
                                .size(14.dp)
                                .clickable { splitQueryInput = "" }
                        )
                    }
                    Spacer(modifier = Modifier.width(4.dp))
                    Icon(
                        Icons.Default.Search,
                        contentDescription = "Go",
                        tint = p.accentCyan,
                        modifier = Modifier
                            .size(15.dp)
                            .clickable { loadInSplitPane(splitQueryInput) }
                    )
                }

                // Open Tabs Picker for Pane 2
                Box {
                    IconButton(
                        onClick = { showSplitTabPicker = !showSplitTabPicker },
                        modifier = Modifier.size(26.dp)
                    ) {
                        Icon(Icons.Default.Layers, contentDescription = "Pick Tab", tint = p.accentCyan, modifier = Modifier.size(15.dp))
                    }
                    DropdownMenu(
                        expanded = showSplitTabPicker,
                        onDismissRequest = { showSplitTabPicker = false }
                    ) {
                        val openUrlTabs = tabs.filter { it.url.isNotBlank() }
                        if (openUrlTabs.isEmpty()) {
                            DropdownMenuItem(
                                text = { Text("কোনো ওপেন ট্যাব নেই", fontSize = 12.sp) },
                                onClick = { showSplitTabPicker = false }
                            )
                        } else {
                            openUrlTabs.forEach { tItem ->
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            text = tItem.title.ifBlank { formatOmniboxDisplayUrl(tItem.url) }.take(28),
                                            fontSize = 12.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    },
                                    onClick = {
                                        showSplitTabPicker = false
                                        loadInSplitPane(tItem.url)
                                    }
                                )
                            }
                        }
                    }
                }

                IconButton(
                    onClick = { splitWebViewInstance?.reload() },
                    modifier = Modifier.size(26.dp)
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = "Reload Split", tint = p.textPrimary, modifier = Modifier.size(15.dp))
                }

                Text(
                    text = "Main",
                    color = p.accentTextOnCyan,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(p.accentCyan)
                        .clickable {
                            val u = splitCurrentUrl.ifBlank { splitSecondUrl.orEmpty() }
                            splitSecondUrl = null
                            if (u.isNotBlank()) navigateToUrl(u)
                        }
                        .padding(horizontal = 6.dp, vertical = 4.dp)
                )

                IconButton(
                    onClick = { splitSecondUrl = null },
                    modifier = Modifier.size(26.dp)
                ) {
                    Icon(Icons.Default.Close, contentDescription = "Close Split", tint = p.dangerText, modifier = Modifier.size(15.dp))
                }
            }
        }
        onDispose {
            splitWebViewInstance?.let { oldSplit ->
                try {
                    oldSplit.stopLoading()
                    oldSplit.destroy()
                } catch (_: Exception) {}
                splitWebViewInstance = null
            }
        }
    }

    val isOmniboxSuggestionVisible = !isHomeVisible && isOmniboxFocused && omniboxSuggestions.isNotEmpty()
    LaunchedEffect(isOmniboxSuggestionVisible) {
        omniboxOverlayComposeView.visibility = if (isOmniboxSuggestionVisible) View.VISIBLE else View.GONE
    }

    LaunchedEffect(isFloatingBarVisible) {
        floatingComposeView.visibility = if (isFloatingBarVisible) View.VISIBLE else View.GONE
    }

    LaunchedEffect(fullscreenView) {
        val customView = fullscreenView
        fullscreenHostFrame.removeAllViews()
        if (customView != null) {
            (customView.parent as? ViewGroup)?.removeView(customView)
            fullscreenHostFrame.addView(
                customView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
            fullscreenHostFrame.visibility = View.VISIBLE
        } else {
            fullscreenHostFrame.visibility = View.GONE
        }
    }

    DisposableEffect(Unit) {
        omniboxOverlayComposeView.setContent {
            val p = rememberAnimatedOmarvioPalette(appThemeMode)
            if (!isHomeVisible && isOmniboxFocused && omniboxSuggestions.isNotEmpty()) {
                NativeSearchSuggestionCard(
                    suggestions = omniboxSuggestions,
                    onSelect = { item ->
                        keyboardController?.hide()
                        focusManager.clearFocus()
                        isOmniboxFocused = false
                        navigateToUrl(item.url ?: item.text)
                    },
                    onFill = { text ->
                        inputUrl = text
                        omniboxFocusRequester.requestFocus()
                    },
                    themeMode = appThemeMode,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.topBarBg.copy(alpha = 0.96f))
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                )
            }
        }
        topBarComposeView.setContent {
            val curTab = tabs.getOrNull(activeTabIndex) ?: tabs.first()
            val activeEngine = engines.firstOrNull { it.id == selectedEngineId } ?: engines.first()
            val p = rememberAnimatedOmarvioPalette(appThemeMode)
            Column(modifier = Modifier.fillMaxWidth().background(p.appBg)) {
                // Dedicated Status Bar Spacer guaranteed to never overlap system clock/battery icons on MIUI/HyperOS/Android 15+
                Spacer(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(if (isHomeVisible) p.homeGradientTop else p.topBarBg)
                        .windowInsetsTopHeight(WindowInsets.statusBars)
                )

                // When browsing a webpage, render the clean Chrome Android Top Omnibox Bar!
                if (!isHomeVisible) {
                    Surface(color = p.topBarBg, modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 8.dp, vertical = 8.dp)
                                .height(44.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            IconButton(
                                onClick = { goToHome() },
                                modifier = Modifier.size(38.dp)
                            ) {
                                Icon(
                                    Icons.Default.Home,
                                    contentDescription = "Home",
                                    tint = p.accentCyan,
                                    modifier = Modifier.size(20.dp)
                                )
                            }

                            // Rounded Omnibox with SSL / Incognito indicator + Search Engine badge + Clear + Reload
                            Row(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(40.dp)
                                    .clip(RoundedCornerShape(20.dp))
                                    .background(if (curTab.isIncognito) p.incognitoBg else p.cardBg)
                                    .border(
                                        1.dp,
                                        if (curTab.isIncognito) p.incognitoBorder.copy(alpha = 0.6f) else p.border,
                                        RoundedCornerShape(20.dp)
                                    )
                                    .clickable {
                                        if (!isOmniboxFocused) {
                                            inputUrl = currentUrl.ifBlank { inputUrl }
                                            isOmniboxFocused = true
                                        } else {
                                            webViewPool.values.forEach { it.clearFocus() }
                                            try {
                                                omniboxFocusRequester.requestFocus()
                                            } catch (_: Exception) {}
                                            keyboardController?.show()
                                        }
                                    }
                                    .padding(horizontal = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = when {
                                        curTab.isIncognito -> Icons.Default.VisibilityOff
                                        !isHomeVisible && currentUrl.startsWith("https") -> Icons.Default.Lock
                                        else -> Icons.Default.Search
                                    },
                                    contentDescription = "Status",
                                    tint = when {
                                        curTab.isIncognito -> p.incognitoText
                                        !isHomeVisible && currentUrl.startsWith("https") -> p.accentGreen
                                        else -> p.textMuted
                                    },
                                    modifier = Modifier
                                        .size(16.dp)
                                        .clickable { showEngineModal = true }
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                if (!isOmniboxFocused) {
                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clickable {
                                                inputUrl = currentUrl.ifBlank { inputUrl }
                                                isOmniboxFocused = true
                                            },
                                        contentAlignment = Alignment.CenterStart
                                    ) {
                                        Text(
                                            text = formatOmniboxDisplayUrl(currentUrl).ifBlank { "omarvio.app" },
                                            color = p.textPrimary,
                                            fontSize = 13.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                } else {
                                    BasicTextField(
                                        value = inputUrl,
                                        onValueChange = { inputUrl = it },
                                        singleLine = true,
                                        textStyle = TextStyle(color = p.textPrimary, fontSize = 13.sp),
                                        cursorBrush = SolidColor(p.accentCyan),
                                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                                        keyboardActions = KeyboardActions(onGo = {
                                            keyboardController?.hide()
                                            focusManager.clearFocus()
                                            isOmniboxFocused = false
                                            navigateToUrl(inputUrl)
                                        }),
                                        modifier = Modifier
                                            .weight(1f)
                                            .focusRequester(omniboxFocusRequester)
                                            .onFocusChanged { state ->
                                                val wasFocused = isOmniboxFocused
                                                isOmniboxFocused = state.isFocused
                                                if (state.isFocused && !wasFocused) {
                                                    webViewPool.values.forEach { if (it.hasFocus()) it.clearFocus() }
                                                    keyboardController?.show()
                                                }
                                            },
                                        decorationBox = { innerTextField ->
                                            if (inputUrl.isEmpty()) {
                                                Text(
                                                    text = "${activeEngine.label}-এ সার্চ বা URL লিখুন...",
                                                    color = p.textMuted,
                                                    fontSize = 13.sp,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                            innerTextField()
                                        }
                                    )
                                    if (inputUrl.isNotEmpty()) {
                                        IconButton(
                                            onClick = {
                                                inputUrl = ""
                                                webViewPool.values.forEach { it.clearFocus() }
                                                try {
                                                    omniboxFocusRequester.requestFocus()
                                                } catch (_: Exception) {}
                                                keyboardController?.show()
                                            },
                                            modifier = Modifier.size(28.dp)
                                        ) {
                                            Icon(
                                                Icons.Default.Close,
                                                contentDescription = "Clear",
                                                tint = p.textMuted,
                                                modifier = Modifier.size(15.dp)
                                            )
                                        }
                                    }
                                }
                                if (!isOmniboxFocused && detectedManifestUrl != null) {
                                    IconButton(
                                        onClick = { openAddToHomePwaDialog() },
                                        modifier = Modifier.size(30.dp)
                                    ) {
                                        Icon(
                                            Icons.Default.AddToHomeScreen,
                                            contentDescription = "Install App (PWA)",
                                            tint = p.accentGreen,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                                IconButton(
                                    onClick = { launchVoiceSearch("omnibox") },
                                    modifier = Modifier.size(30.dp)
                                ) {
                                    Icon(
                                        Icons.Default.Mic,
                                        contentDescription = "Voice Search",
                                        tint = p.accentCyan,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }

                            // AdBlock & Privacy Shield Counter Badge (Opens Tracker Radar)
                            ToolbarShieldBadge(
                                adBlockEnabled = adBlockEnabled,
                                themeMode = appThemeMode,
                                onClick = { showTrackerRadarModal = true }
                            )

                            // Tab Switcher Counter [N]
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.badgeBg)
                                    .border(1.5.dp, p.badgeBorder, RoundedCornerShape(8.dp))
                                    .clickable { showTabsModal = true },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "${tabs.size}",
                                    color = p.textPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            // Chrome-style 3-Dot Overflow Menu
                            IconButton(
                                onClick = { showChromeMenu = true },
                                modifier = Modifier.size(38.dp)
                            ) {
                                Icon(
                                    Icons.Default.MoreVert,
                                    contentDescription = "More Options",
                                    tint = p.textPrimary,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }
                    }
                }

                // Dismissible In-App Auto-Update Banner whenever remote reports a newer APK
                AnimatedVisibility(visible = availableUpdate != null && dismissedUpdateVersion != availableUpdate?.version) {
                    availableUpdate?.let { update ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(p.accentGreenBg)
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Text(
                                    text = if (update.isDownloading) {
                                        "আপডেট ডাউনলোড হচ্ছে (v${update.version})..."
                                    } else {
                                        "নতুন আপডেট পাওয়া গেছে (v${update.version})"
                                    },
                                    color = p.textPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = if (update.isDownloading) {
                                        "সম্পন্ন হলেই সরাসরি APK ইনস্টলার চালু হবে"
                                    } else {
                                        "১ ক্লিকে নতুন APK ডাউনলোড করে সরাসরি ইনস্টল করুন"
                                    },
                                    color = p.accentGreenText,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = if (update.isDownloading) "ডাউনলোড হাব" else "আপডেট",
                                    color = p.accentTextOnCyan,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(p.accentGreen)
                                        .clickable {
                                            if (update.isDownloading) {
                                                refreshDownloadsList()
                                                showDownloadsModal = true
                                            } else {
                                                onDownloadFile(
                                                    update.downloadUrl,
                                                    MOBILE_USER_AGENT,
                                                    "attachment; filename=\"omarvio-browser-v${update.version}.apk\"",
                                                    "application/vnd.android.package-archive",
                                                    true
                                                )
                                                availableUpdate = update.copy(isDownloading = true)
                                            }
                                        }
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                                IconButton(
                                    onClick = {
                                        dismissedUpdateVersion = update.version
                                        prefs.edit().putString("dismissed_update_version", update.version).apply()
                                    },
                                    modifier = Modifier.size(28.dp)
                                ) {
                                    Icon(
                                        Icons.Default.Close,
                                        contentDescription = "Dismiss",
                                        tint = p.accentGreenText,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                // Omnibox suggestions render inside omniboxOverlayComposeView (over WebView) so typing never resizes WebView

                // Find in Page Bar (when triggered from 3-dot menu)
                AnimatedVisibility(visible = showFindBar && !isHomeVisible) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(p.sheetBg)
                            .padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(Icons.Default.Search, contentDescription = null, tint = p.textMuted, modifier = Modifier.size(18.dp))
                        BasicTextField(
                            value = findQuery,
                            onValueChange = {
                                findQuery = it
                                internalWebView?.findAllAsync(it)
                            },
                            singleLine = true,
                            textStyle = TextStyle(color = p.textPrimary, fontSize = 13.sp),
                            cursorBrush = SolidColor(p.accentCyan),
                            modifier = Modifier
                                .weight(1f)
                                .focusRequester(findBarFocusRequester),
                            decorationBox = { inner ->
                                if (findQuery.isEmpty()) Text("পৃষ্ঠার ভেতর খুঁজুন...", color = p.textMuted, fontSize = 13.sp)
                                inner()
                            }
                        )
                        IconButton(onClick = { internalWebView?.findNext(false) }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Default.KeyboardArrowUp, contentDescription = "Prev", tint = p.textPrimary)
                        }
                        IconButton(onClick = { internalWebView?.findNext(true) }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Default.KeyboardArrowDown, contentDescription = "Next", tint = p.textPrimary)
                        }
                        IconButton(onClick = {
                            showFindBar = false
                            findQuery = ""
                            internalWebView?.clearMatches()
                        }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                        }
                    }
                }

                if (!isHomeVisible) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.dp)
                            .background(p.topBarBg)
                    ) {
                        if (isLoading) {
                            LinearProgressIndicator(
                                progress = { (loadingProgress.coerceIn(5, 100) / 100f) },
                                modifier = Modifier.fillMaxWidth().height(2.dp),
                                color = p.accentCyan,
                                trackColor = p.topBarBg
                            )
                        }
                    }
                }

                // Chrome-Style Customizable Desktop Zoom Bar when Desktop Mode is Active
                AnimatedVisibility(visible = !isHomeVisible && isDesktopMode) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(p.sheetBg)
                            .border(width = 0.5.dp, color = p.border)
                            .padding(horizontal = 12.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(Icons.Default.Laptop, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(15.dp))
                            Text(
                                text = "Desktop ${desktopZoomPercent}%",
                                color = p.textPrimary,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = "−",
                                color = p.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.border, RoundedCornerShape(8.dp))
                                    .clickable {
                                        val nextZoom = (desktopZoomPercent - 10).coerceIn(50, 250)
                                        desktopZoomPercent = nextZoom
                                        prefs.edit().putInt("desktop_zoom_percent", nextZoom).apply()
                                        internalWebView?.setInitialScale(0)
                                        OmarVioWebViewClient.injectViewportAndScaling(internalWebView, true, nextZoom)
                                    }
                                    .padding(horizontal = 10.dp, vertical = 3.dp)
                            )
                            Text(
                                text = "Fit",
                                color = p.accentCyan,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.activeBorder.copy(alpha = 0.6f), RoundedCornerShape(8.dp))
                                    .clickable {
                                        desktopZoomPercent = 100
                                        prefs.edit().putInt("desktop_zoom_percent", 100).apply()
                                        internalWebView?.setInitialScale(0)
                                        OmarVioWebViewClient.injectViewportAndScaling(internalWebView, true, 100)
                                    }
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                            Text(
                                text = "+",
                                color = p.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.border, RoundedCornerShape(8.dp))
                                    .clickable {
                                        val nextZoom = (desktopZoomPercent + 10).coerceIn(50, 250)
                                        desktopZoomPercent = nextZoom
                                        prefs.edit().putInt("desktop_zoom_percent", nextZoom).apply()
                                        internalWebView?.setInitialScale(0)
                                        OmarVioWebViewClient.injectViewportAndScaling(internalWebView, true, nextZoom)
                                    }
                                    .padding(horizontal = 10.dp, vertical = 3.dp)
                            )
                        }
                    }
                }

                // Chrome-Style Live Webpage Translate Bar
                AnimatedVisibility(visible = showTranslateBar && !isHomeVisible) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(p.sheetBg)
                            .horizontalScroll(rememberScrollState())
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = if (isTranslatingPage) "অনুবাদ হচ্ছে..." else "🌐 ভাষা:",
                            color = p.accentCyan,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                        listOf(
                            "original" to "মূল ভাষা",
                            "bn" to "বাংলা",
                            "en" to "English",
                            "hi" to "हिन्दी",
                            "ar" to "العربية",
                            "ur" to "اردو",
                            "es" to "Español",
                            "fr" to "Français"
                        ).forEach { (code, label) ->
                            val active = currentTranslateLang == code
                            Text(
                                text = label,
                                color = if (active) p.accentTextOnCyan else p.textSecondary,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (active) p.accentCyan else p.cardBg)
                                    .clickable { translateActiveWebPage(code) }
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                        IconButton(onClick = { showTranslateBar = false }, modifier = Modifier.size(26.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close Translate", tint = p.textMuted, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        homeComposeView.setContent {
            val curTab = tabs.getOrNull(activeTabIndex) ?: tabs.first()
            val activeEngine = engines.firstOrNull { it.id == selectedEngineId } ?: engines.first()
            val p = rememberAnimatedOmarvioPalette(appThemeMode)
            if (isHomeVisible) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Brush.verticalGradient(listOf(p.homeGradientTop, p.homeGradientMid, p.homeGradientBottom)))
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    // Top Compact Chrome Controls Strip inside Native Home
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        HomeShieldBadge(
                            adBlockEnabled = adBlockEnabled,
                            themeMode = appThemeMode,
                            onClick = { showTrackerRadarModal = true }
                        )

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            if (curTab.isIncognito) {
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(p.incognitoBg)
                                        .padding(horizontal = 8.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(Icons.Default.VisibilityOff, contentDescription = null, tint = p.incognitoText, modifier = Modifier.size(14.dp))
                                    Text("গোপনীয়", color = p.incognitoText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                            }

                            IconButton(
                                onClick = { showAppSuiteModal = true },
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(p.badgeBg)
                            ) {
                                Icon(Icons.Default.Apps, contentDescription = "OMARVIO Apps Suite", tint = p.accentCyan, modifier = Modifier.size(18.dp))
                            }

                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(p.badgeBg)
                                    .border(1.5.dp, p.badgeBorder, RoundedCornerShape(9.dp))
                                    .clickable { showTabsModal = true },
                                contentAlignment = Alignment.Center
                            ) {
                                Text("${tabs.size}", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }

                            IconButton(
                                onClick = { showChromeMenu = true },
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(p.badgeBg)
                            ) {
                                Icon(Icons.Default.MoreVert, contentDescription = "Menu", tint = p.textPrimary, modifier = Modifier.size(18.dp))
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(22.dp))

                    Image(
                        painter = painterResource(id = R.drawable.omarvio_logo),
                        contentDescription = "OMARVIO BROWSER Logo",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .size(78.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color.Black)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text("OMARVIO BROWSER", fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, color = if (p.isLight) Color(0xFF0284C7) else p.accentCyan)
                    Text(
                        text = "\"আমার ফোন, আমার ডেটা – কাউকে দেব না!\" · v$installedVersion",
                        fontSize = 11.sp,
                        color = p.textMuted
                    )

                    Spacer(modifier = Modifier.height(20.dp))

                    // Pill Search Box with Official Engine Brand Logo Chip, Mic Voice & Visual Lens
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .clip(RoundedCornerShape(27.dp))
                            .background(Color.White)
                            .border(1.dp, p.border, RoundedCornerShape(27.dp))
                            .clickable {
                                webViewPool.values.forEach { it.clearFocus() }
                                homeSearchFocusRequester.requestFocus()
                                keyboardController?.show()
                            }
                            .padding(horizontal = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val activeEngineLogo = brandLogoResId(activeEngine.id)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            modifier = Modifier
                                .clip(RoundedCornerShape(18.dp))
                                .background(Color(0xFFE0F2FE))
                                .clickable { showEngineModal = true }
                                .padding(start = 5.dp, end = 6.dp, top = 5.dp, bottom = 5.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(Color.White),
                                contentAlignment = Alignment.Center
                            ) {
                                if (activeEngineLogo != null) {
                                    Image(
                                        painter = painterResource(id = activeEngineLogo),
                                        contentDescription = activeEngine.label,
                                        modifier = Modifier.fillMaxSize().clip(CircleShape),
                                        contentScale = ContentScale.Fit
                                    )
                                } else {
                                    Text(
                                        text = activeEngine.label.take(1).uppercase(),
                                        color = Color(0xFF0284C7),
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 12.sp
                                    )
                                }
                            }
                            Text(
                                text = "▾",
                                color = Color(0xFF0284C7),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        BasicTextField(
                            value = homeSearchText,
                            onValueChange = { homeSearchText = it },
                            singleLine = true,
                            textStyle = TextStyle(color = Color(0xFF0F172A), fontSize = 14.sp),
                            cursorBrush = SolidColor(Color(0xFF0284C7)),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                            keyboardActions = KeyboardActions(onSearch = {
                                keyboardController?.hide()
                                focusManager.clearFocus()
                                isHomeSearchFocused = false
                                navigateToUrl(homeSearchText)
                            }),
                            modifier = Modifier
                                .weight(1f)
                                .focusRequester(homeSearchFocusRequester)
                                .onFocusChanged { state ->
                                    val wasFocused = isHomeSearchFocused
                                    isHomeSearchFocused = state.isFocused
                                    if (state.isFocused && !wasFocused) {
                                        webViewPool.values.forEach { if (it.hasFocus()) it.clearFocus() }
                                        keyboardController?.show()
                                    }
                                },
                            decorationBox = { inner ->
                                if (homeSearchText.isEmpty()) {
                                    Text(
                                        text = "সার্চ বা ওয়েব ঠিকানা লিখুন...",
                                        color = Color(0xFF94A3B8),
                                        fontSize = 13.sp,
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                inner()
                            }
                        )
                        if (homeSearchText.isNotEmpty()) {
                            IconButton(
                                onClick = {
                                    homeSearchText = ""
                                    webViewPool.values.forEach { it.clearFocus() }
                                    homeSearchFocusRequester.requestFocus()
                                    keyboardController?.show()
                                },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(Icons.Default.Close, contentDescription = "Clear", tint = Color(0xFF64748B), modifier = Modifier.size(17.dp))
                            }
                        }
                        IconButton(
                            onClick = { launchVoiceSearch("home") },
                            modifier = Modifier.size(38.dp)
                        ) {
                            Icon(Icons.Default.Mic, contentDescription = "Voice Search", tint = Color(0xFF0284C7), modifier = Modifier.size(20.dp))
                        }
                        IconButton(
                            onClick = { openNativeQrScanner() },
                            modifier = Modifier.size(36.dp)
                        ) {
                            Icon(Icons.Default.QrCodeScanner, contentDescription = "Lens & QR", tint = Color(0xFF475569), modifier = Modifier.size(19.dp))
                        }
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(Color(0xFF2563EB))
                                .clickable {
                                    keyboardController?.hide()
                                    focusManager.clearFocus()
                                    isHomeSearchFocused = false
                                    navigateToUrl(homeSearchText)
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Go", tint = Color.White, modifier = Modifier.size(18.dp))
                        }
                    }

                    if (isHomeSearchFocused && homeSuggestions.isNotEmpty()) {
                        NativeSearchSuggestionCard(
                            suggestions = homeSuggestions,
                            onSelect = { item ->
                                keyboardController?.hide()
                                focusManager.clearFocus()
                                isHomeSearchFocused = false
                                navigateToUrl(item.url ?: item.text)
                            },
                            onFill = { text ->
                                homeSearchText = text
                                homeSearchFocusRequester.requestFocus()
                            },
                            themeMode = appThemeMode,
                            modifier = Modifier.padding(top = 8.dp)
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Two Primary Chrome / Web Parity Action Buttons: [ AI Mode ] & [ Incognito ]
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .height(44.dp)
                                .clip(RoundedCornerShape(22.dp))
                                .background(p.cardBg)
                                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                                .clickable { showAiAssistantModal = true },
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.AutoAwesome, contentDescription = "AI Mode", tint = p.accentCyan, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("AI Mode", color = p.textSecondary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .height(44.dp)
                                .clip(RoundedCornerShape(22.dp))
                                .background(if (curTab.isIncognito) p.incognitoBg else p.cardBg)
                                .border(1.dp, if (curTab.isIncognito) p.incognitoBorder else p.border, RoundedCornerShape(22.dp))
                                .clickable { createNewTab(incognito = !curTab.isIncognito) },
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.VisibilityOff, contentDescription = "Incognito", tint = if (curTab.isIncognito) p.incognitoText else Color(0xFFA855F7), modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Incognito", color = if (curTab.isIncognito) p.incognitoText else p.textSecondary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Quick Native Action Strip (Downloads, Bookmarks, History, Web Hub)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    runWithVaultGuard {
                                        refreshDownloadsList()
                                        showDownloadsModal = true
                                    }
                                }
                                .padding(horizontal = 8.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.Download, contentDescription = "Downloads", tint = p.accentGreen, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.height(3.dp))
                            Text("ডাউনলোড", color = p.textSecondary, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { runWithVaultGuard { showBookmarksModal = true } }
                                .padding(horizontal = 8.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.Bookmark, contentDescription = "Bookmarks", tint = Color(0xFFF59E0B), modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.height(3.dp))
                            Text("বুকমার্ক", color = p.textSecondary, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { runWithVaultGuard { showHistoryModal = true } }
                                .padding(horizontal = 8.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.History, contentDescription = "History", tint = p.accentCyan, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.height(3.dp))
                            Text("হিস্ট্রি", color = p.textSecondary, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { navigateToUrl(preferredHubUrl) }
                                .padding(horizontal = 8.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.Public, contentDescription = "Web Hub", tint = p.accentBlue, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.height(3.dp))
                            Text("ওয়েব হাব", color = p.textSecondary, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 4.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "TOP SITES",
                            color = p.textMuted,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 0.8.sp
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            if (isEditingShortcuts) {
                                Text(
                                    text = "রিসেট",
                                    color = p.accentCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .clickable {
                                            shortcuts.clear()
                                            shortcuts.addAll(defaultShortcuts)
                                            persistShortcuts()
                                        }
                                        .padding(horizontal = 6.dp, vertical = 3.dp)
                                )
                            }
                            Text(
                                text = "+ Add",
                                color = p.accentCyan,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.activeBg)
                                    .clickable {
                                        newShortcutNameDraft = ""
                                        newShortcutUrlDraft = "https://"
                                        showAddShortcutDialog = true
                                    }
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                            Text(
                                text = if (isEditingShortcuts) "Done" else "Edit",
                                color = p.textSecondary,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.border, RoundedCornerShape(8.dp))
                                    .clickable { isEditingShortcuts = !isEditingShortcuts }
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(6.dp))

                    // Speed Dial Shortcuts Grid with Official Brand Logos (up to 12 items, 4 per row)
                    val displayShortcuts = shortcuts.take(12)
                    val rowsCount = (displayShortcuts.size + 3) / 4
                    for (rowIndex in 0 until rowsCount) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(bottom = 14.dp),
                            horizontalArrangement = Arrangement.SpaceEvenly
                        ) {
                            for (colIndex in 0..3) {
                                val idx = rowIndex * 4 + colIndex
                                if (idx < displayShortcuts.size) {
                                    val item = displayShortcuts[idx]
                                    val logoRes = brandLogoResId(item.url) ?: brandLogoResId(item.name)
                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        modifier = Modifier.width(74.dp).clickable {
                                            if (isEditingShortcuts) {
                                                shortcuts.removeAt(idx)
                                                persistShortcuts()
                                            } else {
                                                navigateToUrl(item.url)
                                            }
                                        }
                                    ) {
                                        Box(contentAlignment = Alignment.TopEnd) {
                                            Box(
                                                modifier = Modifier
                                                    .size(52.dp)
                                                    .clip(CircleShape)
                                                    .background(p.cardBg)
                                                    .border(1.dp, p.border, CircleShape),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                if (logoRes != null) {
                                                    Image(
                                                        painter = painterResource(id = logoRes),
                                                        contentDescription = item.name,
                                                        modifier = Modifier.size(40.dp).clip(CircleShape),
                                                        contentScale = ContentScale.Fit
                                                    )
                                                } else {
                                                    Box(
                                                        modifier = Modifier.size(38.dp).clip(CircleShape).background(item.bgColor),
                                                        contentAlignment = Alignment.Center
                                                    ) {
                                                        Text(item.badge, color = item.textColor, fontWeight = FontWeight.Black, fontSize = 14.sp)
                                                    }
                                                }
                                            }
                                            if (isEditingShortcuts) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(18.dp)
                                                        .clip(CircleShape)
                                                        .background(Color(0xFFEF4444)),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Text("×", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                                }
                                            }
                                        }
                                        Spacer(modifier = Modifier.height(5.dp))
                                        Text(item.name, fontSize = 11.sp, color = p.textSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                } else {
                                    Spacer(modifier = Modifier.width(74.dp))
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "🛡️ Zero Telemetry · Direct Speed Engine",
                        color = p.textMuted,
                        fontSize = 10.sp
                    )
                }
            }
        }

        floatingComposeView.setContent {
            val p = rememberAnimatedOmarvioPalette(appThemeMode)
            Box(modifier = Modifier.fillMaxWidth().imePadding()) {
                // Floating Selected-Text Translation Card
                selectionTranslationResult?.let { (_, translatedSnippet) ->
                    Row(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(horizontal = 12.dp, vertical = if (showReadAloudBar || tapToReadEnabled) 72.dp else 12.dp)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(p.sheetBg.copy(alpha = 0.96f))
                            .border(1.dp, p.activeBorder.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("🌐 নির্বাচিত অংশের বাংলা অনুবাদ", color = p.accentCyan, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(translatedSnippet, color = p.textPrimary, fontSize = 12.sp, lineHeight = 17.sp)
                        }
                        IconButton(onClick = { speakOutLoud(translatedSnippet) }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Default.RecordVoiceOver, contentDescription = "Speak", tint = p.accentGreen, modifier = Modifier.size(18.dp))
                        }
                        IconButton(onClick = { selectionTranslationResult = null }, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted, modifier = Modifier.size(16.dp))
                        }
                    }
                }

                // Floating Read Aloud & Tap-to-Read Player Bar
                if ((showReadAloudBar || tapToReadEnabled) && !isHomeVisible) {
                    Row(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(horizontal = 10.dp, vertical = 10.dp)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(p.sheetBg.copy(alpha = 0.96f))
                            .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(18.dp))
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        if (showReadAloudBar && readAloudParagraphs.isNotEmpty()) {
                            IconButton(
                                onClick = {
                                    if (isTtsSpeaking) {
                                        stopSpeakingOutLoud(cancelAutoAdvance = true)
                                    } else {
                                        isAutoAdvancingSpeech = true
                                        speakOutLoud(readAloudParagraphs[readAloudIndex.coerceIn(0, readAloudParagraphs.lastIndex)], keepAutoAdvance = true)
                                    }
                                },
                                modifier = Modifier.size(34.dp).clip(CircleShape).background(p.accentGreen)
                            ) {
                                Icon(
                                    if (isTtsSpeaking) Icons.Default.Pause else Icons.Default.PlayArrow,
                                    contentDescription = "Play/Pause",
                                    tint = p.accentTextOnCyan,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            IconButton(
                                onClick = {
                                    if (readAloudIndex > 0) {
                                        readAloudIndex--
                                        isAutoAdvancingSpeech = true
                                        speakOutLoud(readAloudParagraphs[readAloudIndex], keepAutoAdvance = true)
                                    }
                                },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(Icons.Default.SkipPrevious, contentDescription = "Prev", tint = p.textPrimary, modifier = Modifier.size(18.dp))
                            }
                            IconButton(
                                onClick = {
                                    if (readAloudIndex + 1 < readAloudParagraphs.size) {
                                        readAloudIndex++
                                        isAutoAdvancingSpeech = true
                                        speakOutLoud(readAloudParagraphs[readAloudIndex], keepAutoAdvance = true)
                                    }
                                },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(Icons.Default.SkipNext, contentDescription = "Next", tint = p.textPrimary, modifier = Modifier.size(18.dp))
                            }
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (tapToReadEnabled) "👆 যেকোনো লেখায় টাচ করুন" else "🔊 ভয়েস রিডার (${readAloudIndex + 1}/${readAloudParagraphs.size.coerceAtLeast(1)})",
                                color = p.accentCyan,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "স্পিড: ${ttsSpeechRate}x · ট্যাপে পরিবর্তন",
                                color = p.textMuted,
                                fontSize = 10.sp,
                                modifier = Modifier.clickable {
                                    ttsSpeechRate = when (ttsSpeechRate) {
                                        1.0f -> 1.25f
                                        1.25f -> 1.5f
                                        else -> 1.0f
                                    }
                                }
                            )
                        }

                        Text(
                            text = if (tapToReadEnabled) "টাচ ✓" else "টাচ-রিড",
                            color = if (tapToReadEnabled) p.accentTextOnCyan else p.textSecondary,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (tapToReadEnabled) p.accentCyan else p.cardBg)
                                .clickable { setWebViewTapToRead(!tapToReadEnabled) }
                                .padding(horizontal = 8.dp, vertical = 5.dp)
                        )

                        IconButton(
                            onClick = {
                                stopSpeakingOutLoud(cancelAutoAdvance = true)
                                showReadAloudBar = false
                                if (tapToReadEnabled) setWebViewTapToRead(false)
                            },
                            modifier = Modifier.size(28.dp)
                        ) {
                            Icon(Icons.Default.Close, contentDescription = "Close Reader Bar", tint = p.textMuted, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        bottomBarComposeView.setContent {
            val p = rememberAnimatedOmarvioPalette(appThemeMode)
            if (!isHomeVisible) {
                Surface(color = p.bottomBarBg, modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .height(50.dp)
                            .padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(
                            onClick = {
                                val wv = internalWebView
                                if (wv != null && WebBackNavigationManager.navigateBack(wv)) {
                                    canGoBack = WebBackNavigationManager.canNavigateBack(wv)
                                    canGoForward = WebBackNavigationManager.canNavigateForward(wv)
                                } else {
                                    goToHome()
                                }
                            }
                        ) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = p.textPrimary)
                        }

                        IconButton(
                            onClick = {
                                val wv = internalWebView
                                if (wv != null && WebBackNavigationManager.navigateForward(wv)) {
                                    canGoBack = WebBackNavigationManager.canNavigateBack(wv)
                                    canGoForward = WebBackNavigationManager.canNavigateForward(wv)
                                }
                            },
                            enabled = canGoForward
                        ) {
                            Icon(
                                Icons.AutoMirrored.Filled.ArrowForward,
                                contentDescription = "Forward",
                                tint = if (canGoForward) p.textPrimary else p.textMuted.copy(alpha = 0.45f)
                            )
                        }

                        IconButton(onClick = { createNewTab(incognito = false) }) {
                            Icon(Icons.Default.Add, contentDescription = "New Tab", tint = p.accentCyan)
                        }

                        IconButton(onClick = { internalWebView?.reload() }) {
                            Icon(Icons.Default.Refresh, contentDescription = "Reload", tint = p.textPrimary)
                        }

                        IconButton(onClick = {
                            val shareTarget = if (currentUrl.isBlank()) OmarvioBinding.WEB_DOMAIN else currentUrl
                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_TEXT, shareTarget)
                            }
                            context.startActivity(Intent.createChooser(shareIntent, "Share URL"))
                        }) {
                            Icon(Icons.Default.Share, contentDescription = "Share", tint = p.textPrimary)
                        }
                    }
                }
            } else {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.homeGradientBottom)
                        .navigationBarsPadding()
                )
            }
        }

        onDispose {}
    }

    val isCurrentBookmarked = bookmarks.any { it.url == currentUrl }
    val activeEngine = engines.firstOrNull { it.id == selectedEngineId } ?: engines.first()

    fun exportActivePageCleanPdf() {
        val wv = internalWebView
        if (wv == null || isHomeVisible) {
            Toast.makeText(context, "PDF সেভ করার জন্য আগে একটি পেজ খুলুন", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            val pm = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
            val jobName = "${pageTitle.ifBlank { "OMARVIO_Document" }} — OMARVIO PDF"
            pm?.print(jobName, wv.createPrintDocumentAdapter(jobName), PrintAttributes.Builder().build())
        } catch (_: Exception) {
            Toast.makeText(context, "প্রিন্ট বা PDF এক্সপোর্ট চালু করা যায়নি", Toast.LENGTH_SHORT).show()
        }
    }

    fun toggleNativeSplitScreen() {
        if (splitSecondUrl != null) {
            splitSecondUrl = null
            Toast.makeText(context, "স্প্লিট-স্ক্রিন বন্ধ করা হয়েছে", Toast.LENGTH_SHORT).show()
        } else {
            if (isHomeVisible) {
                navigateToUrl(preferredHubUrl)
            }
            val defaultSplitUrl = if (activeEngine.id == "omarvio") {
                "${preferredHubUrl}&smartSearch=OMARVIO"
            } else {
                activeEngine.searchBase.substringBefore("?").ifBlank { "${preferredHubUrl}&smartSearch=OMARVIO" }
            }
            splitSecondUrl = defaultSplitUrl
        }
    }

    if (showChromeMenu) {
            ChromeOverflowMenuOverlay(
                themeMode = appThemeMode,
                isHomeVisible = isHomeVisible,
                canGoBack = canGoBack,
                canGoForward = canGoForward,
                isCurrentBookmarked = isCurrentBookmarked,
                downloadsCount = downloadsRecords.size,
                tabsCount = tabs.size,
                activeEngineLabel = activeEngine.label,
                showReaderModal = showReaderModal,
                tapToReadEnabled = tapToReadEnabled,
                isDesktopMode = isDesktopMode,
                adBlockEnabled = adBlockEnabled,
                blockedCount = AdBlockEngine.blockedCount.get(),
                splitScreenActive = splitSecondUrl != null,
                installedVersion = installedVersion,
                onDismiss = { showChromeMenu = false },
                onBack = {
                    val wv = internalWebView
                    if (wv != null && WebBackNavigationManager.navigateBack(wv)) {
                        canGoBack = WebBackNavigationManager.canNavigateBack(wv)
                        canGoForward = WebBackNavigationManager.canNavigateForward(wv)
                    } else {
                        goToHome()
                    }
                },
                onForward = {
                    val wv = internalWebView
                    if (wv != null && WebBackNavigationManager.navigateForward(wv)) {
                        canGoBack = WebBackNavigationManager.canNavigateBack(wv)
                        canGoForward = WebBackNavigationManager.canNavigateForward(wv)
                    }
                },
                onToggleBookmark = { toggleBookmarkCurrent() },
                onOpenDownloads = {
                    runWithVaultGuard {
                        refreshDownloadsList()
                        showDownloadsModal = true
                    }
                },
                onReload = { internalWebView?.reload() },
                onNewTab = { incognito -> createNewTab(incognito = incognito) },
                onOpenHistory = { runWithVaultGuard { showHistoryModal = true } },
                onClearData = { clearAllBrowserData() },
                onOpenBookmarks = { runWithVaultGuard { showBookmarksModal = true } },
                onOpenTabs = { showTabsModal = true },
                onOpenEngineModal = { showEngineModal = true },
                onToggleTranslateBar = { showTranslateBar = !showTranslateBar },
                onStartReadAloud = { startReadAloudPage() },
                onToggleTapToRead = { setWebViewTapToRead(!tapToReadEnabled) },
                onToggleReaderMode = { if (showReaderModal) showReaderModal = false else openReadingMode() },
                onAddToHomeScreen = { openAddToHomePwaDialog() },
                onSaveOfflineMht = { saveCurrentPageOfflineMht() },
                onExportPdf = { exportActivePageCleanPdf() },
                onOpenFindBar = { showFindBar = true },
                onToggleDesktopMode = { toggleDesktopMode() },
                onToggleSplitScreen = { toggleNativeSplitScreen() },
                onOpenMiniWindow = { miniWindowUrl = currentUrl.ifBlank { preferredHubUrl } },
                onOpenTrackerRadar = { showTrackerRadarModal = true },
                onOpenAppSuite = { showAppSuiteModal = true },
                onOpenQrScanner = { openNativeQrScanner() },
                onOpenInstalledPwas = { showInstalledPwasModal = true },
                onOpenPowerTools = { showPowerToolsModal = true },
                onOpenLinkClinic = { linkClinicInitialUrl = currentUrl },
                onOpenSiteControls = { showSiteControlsModal = true },
                onOpenLocalDoc = {
                    openLocalDocumentLauncher.launch(
                        arrayOf("application/pdf", "text/*", "application/json")
                    )
                },
                onOpenDocsTab = { tabKey -> docsModalInitialTab = tabKey },
                onOpenSettings = { runWithVaultGuard { showNativeSettingsModal = true } },
                onOpenAiAssistant = { showAiAssistantModal = true },
                onCheckAppUpdate = { checkRemoteUpdate(manualTrigger = true) },
                onOpenWebHub = { navigateToUrl(preferredHubUrl) }
            )
        }

        if (showEngineModal) {
            SearchEngineSelectorDialog(
                engines = engines,
                selectedEngineId = selectedEngineId,
                themeMode = appThemeMode,
                onSelect = { selectSearchEngine(it) },
                onDismiss = { showEngineModal = false }
            )
        }

        if (showTabsModal) {
            TabSwitcherDialog(
                prefs = prefs,
                tabs = tabs,
                activeTabIndex = activeTabIndex,
                themeMode = appThemeMode,
                onDismiss = { showTabsModal = false },
                onCreateTab = { createNewTab(it) },
                onSwitchTab = { switchToTab(it) },
                onCloseTab = { closeTabAt(it) }
            )
        }

        if (showBookmarksModal) {
            SavedListDialog(
                title = "বুকমার্কস (${bookmarks.size})",
                entries = bookmarks,
                emptyText = "এখনো কোনো বুকমার্ক সেভ করা হয়নি",
                onDismiss = { showBookmarksModal = false },
                onSelect = { showBookmarksModal = false; navigateToUrl(it.url) },
                onClearAll = null,
                themeMode = appThemeMode
            )
        }

        if (showHistoryModal) {
            SavedListDialog(
                title = "ব্রাউজিং হিস্ট্রি (${historyList.size})",
                entries = historyList,
                emptyText = "হিস্ট্রি সম্পূর্ণ খালি",
                onDismiss = { showHistoryModal = false },
                onSelect = { showHistoryModal = false; navigateToUrl(it.url) },
                onClearAll = {
                    historyList.clear()
                    persistHistory()
                    showHistoryModal = false
                },
                themeMode = appThemeMode
            )
        }

        if (showNativeSettingsModal) {
            NativeBrowserSettingsDialog(
                prefs = prefs,
                coroutineScope = coroutineScope,
                installedVersion = installedVersion,
                installedVersionCode = installedVersionCode,
                themeMode = appThemeMode,
                energySaverEnabled = energySaverEnabled,
                tabs = tabs,
                activeTabIndex = activeTabIndex,
                blockedCount = AdBlockEngine.blockedCount.get(),
                adBlockEnabled = adBlockEnabled,
                blockThirdPartyCookies = blockThirdPartyCookies,
                doNotTrackEnabled = doNotTrackEnabled,
                stripReferrerEnabled = stripReferrerEnabled,
                webrtcShieldEnabled = webrtcShieldEnabled,
                cookieRejecterEnabled = cookieRejecterEnabled,
                chameleonEnabled = chameleonEnabled,
                httpsOnlyMode = httpsOnlyMode,
                localNetworkShieldEnabled = localNetworkShieldEnabled,
                cnameShieldEnabled = cnameShieldEnabled,
                sensorBatterySpoofEnabled = sensorBatterySpoofEnabled,
                ultrasonicBlockEnabled = ultrasonicBlockEnabled,
                metadataStripperEnabled = metadataStripperEnabled,
                promptSanitizerEnabled = promptSanitizerEnabled,
                brandPhishingGuardEnabled = brandPhishingGuardEnabled,
                activeDeceptionEnabled = activeDeceptionEnabled,
                behavioralJitterEnabled = behavioralJitterEnabled,
                decoyTrafficEnabled = decoyTrafficEnabled,
                easyListEnabled = easyListEnabled,
                easyPrivacyEnabled = easyPrivacyEnabled,
                privacyBadgerEnabled = privacyBadgerEnabled,
                peterLoweEnabled = peterLoweEnabled,
                malwarePhishingEnabled = malwarePhishingEnabled,
                annoyancesEnabled = annoyancesEnabled,
                saveHistory = saveHistory,
                dynamicFilterStatus = dynamicFilterStatus,
                isSyncingFilterLists = isSyncingFilterLists,
                vaultLockEnabled = vaultLockEnabled,
                vaultPinCode = vaultPinCode,
                allowedHttpHostsList = allowedHttpHostsList,
                activeEngine = activeEngine,
                isDesktopMode = isDesktopMode,
                isJsEnabled = isJsEnabled,
                forceDarkWeb = forceDarkWeb,
                textZoomPercent = textZoomPercent,
                desktopZoomPercent = desktopZoomPercent,
                backgroundMediaPipEnabled = backgroundMediaPipEnabled,
                backgroundPlayMode = backgroundPlayMode,
                doHMode = doHModeState,
                customDoHInput = customDoHState,
                downloadsCount = downloadsRecords.size,
                onDismiss = { showNativeSettingsModal = false },
                onThemeModeChange = { applyThemeModeSelection(it) },
                onCheckRemoteUpdate = { checkRemoteUpdate(manualTrigger = true) },
                onToggleEnergySaver = { applyEnergySaverState(it) },
                onSleepAllBackgroundTabs = { sleepAllBackgroundTabs() },
                onSleepTabAt = { sleepTabAt(it) },
                onCloseTabAt = { closeTabAt(it) },
                onAdBlockChange = { adBlockEnabled = it; prefs.edit().putBoolean("ad_block_enabled", it).apply() },
                onBlockCookiesChange = { blockThirdPartyCookies = it; prefs.edit().putBoolean("block_third_party_cookies", it).apply() },
                onDntChange = { doNotTrackEnabled = it; prefs.edit().putBoolean("do_not_track_enabled", it).apply() },
                onStripReferrerChange = { stripReferrerEnabled = it; prefs.edit().putBoolean("strip_referrer_enabled", it).apply() },
                onWebrtcShieldChange = { webrtcShieldEnabled = it; prefs.edit().putBoolean("webrtc_shield_enabled", it).apply() },
                onCookieRejecterChange = { cookieRejecterEnabled = it; prefs.edit().putBoolean("cookie_rejecter_enabled", it).apply() },
                onChameleonChange = { chameleonEnabled = it; prefs.edit().putBoolean("chameleon_enabled", it).apply() },
                onHttpsOnlyChange = { httpsOnlyMode = it; prefs.edit().putBoolean("https_only_enabled", it).apply() },
                onLocalNetworkShieldChange = { localNetworkShieldEnabled = it; prefs.edit().putBoolean("local_network_shield", it).apply() },
                onCnameShieldChange = { cnameShieldEnabled = it; prefs.edit().putBoolean("cname_shield", it).apply() },
                onSensorBatterySpoofChange = { sensorBatterySpoofEnabled = it; prefs.edit().putBoolean("sensor_battery_spoof", it).apply() },
                onUltrasonicBlockChange = { ultrasonicBlockEnabled = it; prefs.edit().putBoolean("ultrasonic_block", it).apply() },
                onMetadataStripperChange = { metadataStripperEnabled = it; prefs.edit().putBoolean("metadata_stripper", it).apply() },
                onPromptSanitizerChange = { promptSanitizerEnabled = it; prefs.edit().putBoolean("prompt_sanitizer", it).apply() },
                onBrandPhishingGuardChange = { brandPhishingGuardEnabled = it; prefs.edit().putBoolean("brand_phishing_guard", it).apply() },
                onActiveDeceptionChange = { activeDeceptionEnabled = it; prefs.edit().putBoolean("active_deception", it).apply() },
                onBehavioralJitterChange = { behavioralJitterEnabled = it; prefs.edit().putBoolean("behavioral_jitter", it).apply() },
                onDecoyTrafficChange = { decoyTrafficEnabled = it; prefs.edit().putBoolean("decoy_traffic", it).apply() },
                onEasyListChange = { easyListEnabled = it; prefs.edit().putBoolean("list_easylist", it).apply() },
                onEasyPrivacyChange = { easyPrivacyEnabled = it; prefs.edit().putBoolean("list_easyprivacy", it).apply() },
                onPrivacyBadgerChange = { privacyBadgerEnabled = it; prefs.edit().putBoolean("list_privacy_badger", it).apply() },
                onPeterLoweChange = { peterLoweEnabled = it; prefs.edit().putBoolean("list_peter_lowe", it).apply() },
                onMalwareChange = { malwarePhishingEnabled = it; prefs.edit().putBoolean("list_malware_phishing", it).apply() },
                onAnnoyancesChange = { annoyancesEnabled = it; prefs.edit().putBoolean("list_annoyances", it).apply() },
                onSaveHistoryChange = { saveHistory = it; prefs.edit().putBoolean("save_history_enabled", it).apply() },
                onSyncFilterListsChange = { syncing, status ->
                    isSyncingFilterLists = syncing
                    if (status != null) dynamicFilterStatus = status
                },
                onVaultToggle = { enable ->
                    if (enable) {
                        if (vaultPinCode.isEmpty()) {
                            newPinInput = ""
                            showSetPinDialog = true
                        } else {
                            vaultLockEnabled = true
                            prefs.edit().putBoolean("vault_lock_enabled", true).apply()
                        }
                    } else {
                        vaultLockEnabled = false
                        prefs.edit().putBoolean("vault_lock_enabled", false).apply()
                    }
                },
                onRequestSetPin = { newPinInput = ""; showSetPinDialog = true },
                onUpdateAllowedHttpHosts = { allowedHttpHostsList = it },
                onOpenEngineModal = { showEngineModal = true },
                onToggleDesktopMode = { toggleDesktopMode(it) },
                onJsChange = {
                    isJsEnabled = it
                    prefs.edit().putBoolean("javascript_enabled", it).apply()
                    if (!isHomeVisible) internalWebView?.reload()
                },
                onForceDarkChange = { forceDarkWeb = it; prefs.edit().putBoolean("force_dark_web", it).apply() },
                onTextZoomChange = {
                    textZoomPercent = it
                    prefs.edit().putInt("text_zoom_percent", it).apply()
                },
                onDesktopZoomChange = { nextZoom ->
                    val clamped = nextZoom.coerceIn(50, 250)
                    desktopZoomPercent = clamped
                    prefs.edit().putInt("desktop_zoom_percent", clamped).apply()
                    if (isDesktopMode && !isHomeVisible) {
                        internalWebView?.setInitialScale(0)
                        OmarVioWebViewClient.injectViewportAndScaling(internalWebView, true, clamped)
                    }
                },
                onBackgroundMediaPipChange = { enabled ->
                    val mode = if (enabled) "pip" else "audio"
                    backgroundPlayMode = mode
                    backgroundMediaPipEnabled = enabled
                    prefs.edit()
                        .putString("background_play_mode", mode)
                        .putBoolean("background_media_pip_enabled", enabled)
                        .apply()
                    val anyPlaying = playingMediaTabIds.values.any { it }
                    webViewPool.forEach { (tabId, wv) ->
                        (wv as? OmarvioWebView)?.let { owv ->
                            owv.keepAliveInBackground = playingMediaTabIds.getOrDefault(tabId, false)
                            owv.syncKeepAliveVisibility()
                        }
                    }
                    onMediaPlaybackSync(anyPlaying, videoMediaTabIds.values.any { it }, mode)
                },
                onBackgroundPlayModeChange = { nextMode ->
                    backgroundPlayMode = nextMode
                    backgroundMediaPipEnabled = nextMode == "pip"
                    prefs.edit()
                        .putString("background_play_mode", nextMode)
                        .putBoolean("background_media_pip_enabled", nextMode == "pip")
                        .apply()
                    val allowBg = nextMode != "off"
                    val anyPlaying = playingMediaTabIds.values.any { it }
                    webViewPool.forEach { (tabId, wv) ->
                        (wv as? OmarvioWebView)?.let { owv ->
                            owv.keepAliveInBackground = allowBg && playingMediaTabIds.getOrDefault(tabId, false)
                            owv.syncKeepAliveVisibility()
                        }
                    }
                    if (!allowBg) {
                        MediaPlaybackService.syncPlayback(context, false)
                    }
                    onMediaPlaybackSync(anyPlaying, videoMediaTabIds.values.any { it }, nextMode)
                },
                onDoHConfigChange = { nextMode, nextCustom ->
                    doHModeState = nextMode
                    customDoHState = nextCustom
                    AdBlockEngine.doHMode = nextMode
                    AdBlockEngine.customDoHInput = nextCustom
                    AdBlockEngine.saveToPrefs(prefs)
                },
                onOpenPowerTools = { showPowerToolsModal = true },
                onOpenLinkClinic = { linkClinicInitialUrl = currentUrl },
                onOpenSiteControls = { showSiteControlsModal = true },
                onOpenDownloads = { refreshDownloadsList(); showDownloadsModal = true },
                onClearAllData = { clearAllBrowserData() },
                onInvalidateAdblockCache = {
                    invalidateAdblockMiddlewareCache(
                        refreshFilterLists = false,
                        reloadCurrentPage = !isHomeVisible
                    )
                }
            )
        }

        if (showDownloadsModal) {
            DownloadsHubDialog(
                downloadsRecords = downloadsRecords,
                themeMode = appThemeMode,
                onDismiss = { showDownloadsModal = false },
                onOpenDownloadRecord = onOpenDownloadRecord,
                onShareDownloadRecord = onShareDownloadRecord,
                onDeleteDownloadRecord = onDeleteDownloadRecord
            )
        }

        httpsWarningState?.let { warn ->
            HttpsOnlyWarningDialog(
                warn = warn,
                themeMode = appThemeMode,
                onDismiss = { httpsWarningState = null },
                onGoBackToSafety = {
                    httpsWarningState = null
                    val wv = internalWebView
                    if (wv != null && WebBackNavigationManager.canNavigateBack(wv)) {
                        WebBackNavigationManager.navigateBack(wv)
                    } else if (wv?.url.isNullOrBlank()) {
                        goToHome()
                    }
                },
                onContinueHttp = { targetHttp ->
                    AdBlockEngine.allowHttpHostOnce(targetHttp, prefs)
                    allowedHttpHostsList = AdBlockEngine.getAllowedHttpHostsList()
                    httpsWarningState = null
                    navigateToUrl(targetHttp)
                }
            )
        }

        VaultPinDialogs(
            showPinUnlockDialog = showPinUnlockDialog,
            pinEntryInput = pinEntryInput,
            onPinEntryChange = { pinEntryInput = it },
            onDismissUnlock = {
                showPinUnlockDialog = false
                pendingLockedAction = null
            },
            onSubmitUnlock = {
                if (pinEntryInput == vaultPinCode) {
                    isVaultSessionUnlocked = true
                    showPinUnlockDialog = false
                    pinEntryInput = ""
                    pendingLockedAction?.invoke()
                    pendingLockedAction = null
                } else {
                    Toast.makeText(context, "ভুল PIN দিয়েছেন!", Toast.LENGTH_SHORT).show()
                }
            },
            showSetPinDialog = showSetPinDialog,
            newPinInput = newPinInput,
            onNewPinChange = { newPinInput = it },
            onDismissSetPin = { showSetPinDialog = false },
            onSaveNewPin = {
                if (newPinInput.trim().length >= 4) {
                    vaultPinCode = newPinInput.trim()
                    vaultLockEnabled = true
                    isVaultSessionUnlocked = true
                    prefs.edit()
                        .putString("vault_pin_code", vaultPinCode)
                        .putBoolean("vault_lock_enabled", true)
                        .apply()
                    showSetPinDialog = false
                    Toast.makeText(context, "🔐 বায়োমেট্রিক ও PIN লক সক্রিয় হয়েছে", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(context, "কমপক্ষে ৪টি সংখ্যা দিন", Toast.LENGTH_SHORT).show()
                }
            },
            themeMode = appThemeMode
        )

        if (showReaderModal) {
            ReadingModeDialog(
                readerTitle = readerTitle,
                readerContent = readerContent,
                readerTheme = readerTheme,
                readerFontSize = readerFontSize,
                isTtsSpeaking = isTtsSpeaking,
                coroutineScope = coroutineScope,
                onUpdateTranslated = { trTitle, trBody ->
                    readerTitle = trTitle
                    readerContent = trBody
                },
                onChangeTheme = { readerTheme = it },
                onChangeFontSize = { readerFontSize = it },
                onToggleSpeak = {
                    if (isTtsSpeaking) stopSpeakingOutLoud() else speakOutLoud("$readerTitle. $readerContent")
                },
                onDismiss = { showReaderModal = false },
                themeMode = appThemeMode
            )
        }

        if (showAiAssistantModal) {
            AiAssistantDialog(
                prefs = prefs,
                coroutineScope = coroutineScope,
                isHomeVisible = isHomeVisible,
                currentUrl = currentUrl,
                aiPromptInput = aiPromptInput,
                aiResponseText = aiResponseText,
                aiSelectedModel = aiSelectedModel,
                aiUseDirectEngine = aiUseDirectEngine,
                aiEngineLabel = aiEngineLabel,
                isAiLoading = isAiLoading,
                aiErrorText = aiErrorText,
                isTtsSpeaking = isTtsSpeaking,
                onPromptChange = { aiPromptInput = it },
                onResponseChange = { reply, badge ->
                    aiResponseText = reply
                    aiEngineLabel = badge
                },
                onModelChange = { aiSelectedModel = it },
                onToggleDirectEngine = { aiUseDirectEngine = it },
                onLoadingChange = { isAiLoading = it },
                onErrorChange = { aiErrorText = it },
                onVoicePrompt = { launchVoiceSearch("ai") },
                onReadActivePageText = { onTextReady ->
                    internalWebView?.evaluateJavascript(
                        "(function(){return (document.body&&document.body.innerText||'').slice(0,9000);})();"
                    ) { raw ->
                        val clean = try {
                            if (raw != null && raw.startsWith("\"")) JSONObject("{\"v\":$raw}").optString("v", "") else raw ?: ""
                        } catch (_: Exception) {
                            raw ?: ""
                        }
                        onTextReady(clean)
                    }
                },
                onSpeakText = { speakOutLoud(it) },
                onStopSpeak = { stopSpeakingOutLoud() },
                onNavigateToUrl = { navigateToUrl(it) },
                onDismiss = { showAiAssistantModal = false },
                themeMode = appThemeMode
            )
        }

        webContextMenuTarget?.let { (targetUrl, isImage) ->
            WebContextMenuDialog(
                targetUrl = targetUrl,
                isImage = isImage,
                onDismiss = { webContextMenuTarget = null },
                onViewImage = { imgUrl ->
                    imageViewerState = Triple(imgUrl, "", pageTitle.ifBlank { "OMARVIO Image" })
                },
                onDownloadTarget = { dlUrl, isImg ->
                    when {
                        dlUrl.startsWith("data:", ignoreCase = true) -> {
                            onSaveDataUriDownload(dlUrl, null, if (isImg) "image/png" else null)
                        }
                        dlUrl.startsWith("blob:", ignoreCase = true) -> {
                            val safeUrl = JSONObject.quote(dlUrl)
                            internalWebView?.evaluateJavascript(
                                "(function(){try{fetch($safeUrl).then(function(r){return r.blob();}).then(function(b){var fr=new FileReader();fr.onloadend=function(){if(fr.result&&window.OmarvioDownloader)window.OmarvioDownloader.saveBase64Download('$downloadBridgeToken',fr.result,'omarvio_image',b.type||'image/png');};fr.readAsDataURL(b);});}catch(e){}})();",
                                null
                            )
                        }
                        else -> {
                            val cleanPath = dlUrl.substringBefore('?').substringBefore('#')
                            val isApk = cleanPath.endsWith(".apk", true)
                            onDownloadFile(
                                dlUrl,
                                MOBILE_USER_AGENT,
                                null,
                                if (isImg) "image/*" else null,
                                isApk
                            )
                        }
                    }
                },
                onOpenInNewTab = { newUrl ->
                    onOpenNewTabUrlRef.value?.invoke(newUrl) ?: navigateToUrl(newUrl)
                },
                themeMode = appThemeMode
            )
        }

        imageViewerState?.let { (imgSource, localPath, imgTitle) ->
            InAppImageViewerDialog(
                imageSource = imgSource,
                localPath = localPath,
                title = imgTitle,
                pageReferer = currentUrl,
                onDownloadImage = if (
                    imgSource.startsWith("http://", ignoreCase = true) ||
                    imgSource.startsWith("https://", ignoreCase = true) ||
                    imgSource.startsWith("data:", ignoreCase = true)
                ) {
                    { srcUrl ->
                        if (srcUrl.startsWith("data:", ignoreCase = true)) {
                            onSaveDataUriDownload(srcUrl, imgTitle.takeIf { it.isNotBlank() }, "image/png")
                        } else {
                            onDownloadFile(srcUrl, MOBILE_USER_AGENT, null, "image/*", false)
                        }
                    }
                } else null,
                onDismiss = { imageViewerState = null }
            )
        }

        addToHomeDialogState?.let { (dlgTitle, dlgUrl, dlgIsPwa) ->
            AddToHomeScreenPwaDialog(
                initialTitle = dlgTitle,
                targetUrl = dlgUrl,
                faviconBitmap = addToHomeFavicon,
                isPwaDetected = dlgIsPwa,
                isSystemPinSupported = isLauncherPinningSupported(context),
                onConfirmInstall = { finalTitle ->
                    val snapIcon = addToHomeFavicon
                    addToHomeDialogState = null
                    addToHomeFavicon = null
                    addCurrentSiteToHomeAndLauncher(
                        customUrl = dlgUrl,
                        customTitle = finalTitle,
                        favicon = snapIcon
                    )
                },
                onOpenShortcutPermissionSettings = {
                    openAppShortcutPermissionSettings(context)
                },
                onDismiss = {
                    addToHomeDialogState = null
                    addToHomeFavicon = null
                },
                themeMode = appThemeMode
            )
        }

        if (showTrackerRadarModal) {
            TrackerRadarDialog(
                tabId = activeTab.id,
                currentUrl = currentUrl,
                adBlockEnabled = adBlockEnabled,
                blockThirdPartyCookies = blockThirdPartyCookies,
                httpsOnlyMode = httpsOnlyMode,
                onToggleAdBlock = {
                    adBlockEnabled = it
                    prefs.edit().putBoolean("ad_block_enabled", it).apply()
                    if (!isHomeVisible) internalWebView?.reload()
                },
                onToggleBlockCookies = {
                    blockThirdPartyCookies = it
                    prefs.edit().putBoolean("block_third_party_cookies", it).apply()
                },
                onToggleHttpsOnly = {
                    httpsOnlyMode = it
                    prefs.edit().putBoolean("https_only_enabled", it).apply()
                },
                onOpenFullSettings = { runWithVaultGuard { showNativeSettingsModal = true } },
                onDismiss = { showTrackerRadarModal = false },
                themeMode = appThemeMode
            )
        }

        if (showAppSuiteModal) {
            NativeAppSuiteDialog(
                isHomeVisible = isHomeVisible,
                splitScreenActive = splitSecondUrl != null,
                onDismiss = { showAppSuiteModal = false },
                onToggleSplitScreen = { toggleNativeSplitScreen() },
                onOpenMiniWindow = { miniWindowUrl = currentUrl.ifBlank { preferredHubUrl } },
                onExportPdf = { exportActivePageCleanPdf() },
                onOpenTrackerRadar = { showTrackerRadarModal = true },
                onOpenSandboxedTab = { createNewTab(incognito = true, sandboxed = true) },
                onOpenAiAssistant = { showAiAssistantModal = true },
                onOpenQrScanner = { openNativeQrScanner() },
                onOpenInstalledPwas = { showInstalledPwasModal = true },
                onOpenPowerTools = { showPowerToolsModal = true },
                onOpenLinkClinic = { linkClinicInitialUrl = currentUrl },
                onOpenSiteControls = { showSiteControlsModal = true },
                onOpenLocalDoc = {
                    openLocalDocumentLauncher.launch(
                        arrayOf("application/pdf", "text/*", "application/json")
                    )
                },
                onOpenDocsTab = { tabKey -> docsModalInitialTab = tabKey },
                onOpenUrl = { targetUrl -> navigateToUrl(targetUrl) },
                onOpenSettings = { runWithVaultGuard { showNativeSettingsModal = true } },
                themeMode = appThemeMode
            )
        }

        if (showInstalledPwasModal) {
            InstalledPwasDialog(
                entries = installedPwas,
                onLaunchPwa = { entry ->
                    launchInstalledPwaActivity(
                        context = context,
                        startUrl = entry.startUrl,
                        title = entry.title,
                        themeColor = entry.themeColor,
                        displayMode = entry.displayMode
                    )
                },
                onRemovePwa = { entry ->
                    installedPwas.removeAll { it.id == entry.id }
                    saveInstalledPwas(prefs, installedPwas)
                },
                onDismiss = { showInstalledPwasModal = false },
                themeMode = appThemeMode
            )
        }

        if (showNativeLensModal) {
            NativeLensScannerDialog(
                themeMode = appThemeMode,
                onDismiss = { showNativeLensModal = false },
                onOpenUrl = { scannedUrl -> navigateToUrl(scannedUrl) },
                onSearchText = { queryText -> navigateToUrl(queryText) },
                onTranslateText = { ocrSnippet -> translateSelectedSnippet(ocrSnippet) },
                onSpeakText = { ocrSnippet -> speakOutLoud(ocrSnippet) }
            )
        }

        if (showPowerToolsModal) {
            NativePowerToolsDialog(
                prefs = prefs,
                isHomeVisible = isHomeVisible,
                themeMode = appThemeMode,
                onApplyLiveScripts = {
                    chameleonEnabled = AdBlockEngine.chameleonEnabled
                    webViewPool.values.forEach { wv ->
                        OmarVioWebViewClient.injectLiveThemeAndShields(wv, wv.url, forceDarkWeb)
                    }
                },
                onTriggerReaderMode = { openReadingMode() },
                onDismiss = { showPowerToolsModal = false }
            )
        }

        linkClinicInitialUrl?.let { initialLink ->
            NativeLinkClinicDialog(
                initialUrl = initialLink,
                themeMode = appThemeMode,
                onOpenCleanUrl = { cleanTarget -> navigateToUrl(cleanTarget) },
                onDismiss = { linkClinicInitialUrl = null }
            )
        }

        if (showSiteControlsModal) {
            NativeSiteControlsDialog(
                currentUrl = currentUrl.ifBlank { preferredHubUrl },
                prefs = prefs,
                isDesktopMode = isDesktopMode,
                isJsEnabled = isJsEnabled,
                blockThirdPartyCookies = blockThirdPartyCookies,
                themeMode = appThemeMode,
                onToggleDesktopMode = { toggleDesktopMode(it) },
                onToggleJs = {
                    isJsEnabled = it
                    prefs.edit().putBoolean("javascript_enabled", it).apply()
                    if (!isHomeVisible) internalWebView?.reload()
                },
                onToggleBlockCookies = {
                    blockThirdPartyCookies = it
                    prefs.edit().putBoolean("block_third_party_cookies", it).apply()
                },
                onReloadSite = { if (!isHomeVisible) internalWebView?.reload() },
                onClearSiteData = { clearAllBrowserData() },
                onDismiss = { showSiteControlsModal = false }
            )
        }

        docsModalInitialTab?.let { docsTab ->
            NativeDocsAndLegalDialog(
                initialTab = docsTab,
                installedVersion = installedVersion,
                themeMode = appThemeMode,
                onDismiss = { docsModalInitialTab = null }
            )
        }

        if (showAddShortcutDialog) {
            val pal = rememberAnimatedOmarvioPalette(appThemeMode)
            AlertDialog(
                onDismissRequest = { showAddShortcutDialog = false },
                containerColor = pal.sheetBg,
                titleContentColor = pal.textPrimary,
                textContentColor = pal.textPrimary,
                title = { Text("নতুন শর্টকাট যোগ করুন", fontSize = 16.sp, fontWeight = FontWeight.Bold) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = newShortcutNameDraft,
                            onValueChange = { newShortcutNameDraft = it },
                            label = { Text("নাম (যেমন: Wikipedia)") },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = pal.textPrimary,
                                unfocusedTextColor = pal.textPrimary,
                                focusedBorderColor = pal.accentCyan,
                                unfocusedBorderColor = pal.border,
                                focusedLabelColor = pal.accentCyan,
                                unfocusedLabelColor = pal.textMuted,
                                cursorColor = pal.accentCyan
                            )
                        )
                        OutlinedTextField(
                            value = newShortcutUrlDraft,
                            onValueChange = { newShortcutUrlDraft = it },
                            label = { Text("ওয়েব ঠিকানা (URL)") },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = pal.textPrimary,
                                unfocusedTextColor = pal.textPrimary,
                                focusedBorderColor = pal.accentCyan,
                                unfocusedBorderColor = pal.border,
                                focusedLabelColor = pal.accentCyan,
                                unfocusedLabelColor = pal.textMuted,
                                cursorColor = pal.accentCyan
                            )
                        )
                    }
                },
                confirmButton = {
                    TextButton(
                        onClick = {
                            val cleanUrl = newShortcutUrlDraft.trim().let {
                                if (it.startsWith("http://") || it.startsWith("https://")) it else "https://$it"
                            }
                            if (cleanUrl.length > 8) {
                                val title = newShortcutNameDraft.trim().ifBlank {
                                    Uri.parse(cleanUrl).host?.removePrefix("www.") ?: "Site"
                                }
                                val key = normalizeShortcutKey(cleanUrl)
                                shortcuts.removeAll { normalizeShortcutKey(it.url) == key }
                                shortcuts.add(
                                    0,
                                    NativeShortcut(
                                        name = title,
                                        url = cleanUrl,
                                        badge = title.take(2).uppercase(),
                                        bgColor = Color(0xFF0284C7),
                                        textColor = Color.White
                                    )
                                )
                                persistShortcuts()
                            }
                            showAddShortcutDialog = false
                        }
                    ) { Text("যোগ করুন", color = pal.accentCyan, fontWeight = FontWeight.Bold) }
                },
                dismissButton = {
                    TextButton(onClick = { showAddShortcutDialog = false }) { Text("বাতিল", color = pal.textMuted) }
                }
            )
        }

        miniWindowUrl?.let { mUrl ->
            FloatingMiniBrowserDialog(
                initialUrl = mUrl,
                assetLoader = assetLoader,
                onExpandToTab = { expandedUrl ->
                    miniWindowUrl = null
                    navigateToUrl(expandedUrl)
                },
                onDismiss = { miniWindowUrl = null },
                themeMode = appThemeMode,
                harmonizeWebPage = forceDarkWeb
            )
        }

        activeLocalDoc?.let { doc ->
            NativeLocalDocumentDialog(
                doc = doc,
                isTtsSpeaking = isTtsSpeaking,
                onSpeakText = { txt -> speakOutLoud(txt) },
                onStopSpeak = { stopSpeakingOutLoud() },
                onDismiss = {
                    if (isTtsSpeaking) stopSpeakingOutLoud()
                    activeLocalDoc = null
                },
                themeMode = appThemeMode
            )
        }
}
