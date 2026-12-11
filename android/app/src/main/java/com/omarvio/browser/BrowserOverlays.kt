package com.omarvio.browser

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.Settings
import android.util.Base64
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import com.omarvio.browser.OmarvioIcons as Icons
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

internal data class OmarvioUiPalette(
    val mode: String,
    val isLight: Boolean,
    val appBg: Color,
    val topBarBg: Color,
    val bottomBarBg: Color,
    val homeGradientTop: Color,
    val homeGradientMid: Color,
    val homeGradientBottom: Color,
    val sheetBg: Color,
    val cardBg: Color,
    val cardBgAlt: Color,
    val inputBg: Color,
    val activeBg: Color,
    val border: Color,
    val activeBorder: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val accentCyan: Color,
    val accentTextOnCyan: Color,
    val accentBlue: Color,
    val accentGreen: Color,
    val accentGreenBg: Color,
    val accentGreenText: Color,
    val dangerBg: Color,
    val dangerBorder: Color,
    val dangerText: Color,
    val incognitoBg: Color,
    val incognitoBorder: Color,
    val incognitoText: Color,
    val badgeBg: Color,
    val badgeBorder: Color,
    val androidTopBarHex: String,
    val androidBottomBarHex: String,
    val androidPageBgHex: String
)

internal fun omarvioPalette(themeMode: String): OmarvioUiPalette {
    return when (AdBlockEngine.normalizeThemeMode(themeMode)) {
        "light" -> OmarvioUiPalette(
            mode = "light",
            isLight = true,
            appBg = Color(0xFFF8FAFC),
            topBarBg = Color(0xFFFFFFFF),
            bottomBarBg = Color(0xFFFFFFFF),
            homeGradientTop = Color(0xFFF8FAFC),
            homeGradientMid = Color(0xFFEFF6FF),
            homeGradientBottom = Color(0xFFF1F5F9),
            sheetBg = Color(0xFFFFFFFF),
            cardBg = Color(0xFFF1F5F9),
            cardBgAlt = Color(0xFFE2E8F0),
            inputBg = Color(0xFFF1F5F9),
            activeBg = Color(0xFFE0F2FE),
            border = Color(0xFFCBD5E1),
            activeBorder = Color(0xFF0284C7),
            textPrimary = Color(0xFF0F172A),
            textSecondary = Color(0xFF334155),
            textMuted = Color(0xFF64748B),
            accentCyan = Color(0xFF0284C7),
            accentTextOnCyan = Color(0xFFFFFFFF),
            accentBlue = Color(0xFF2563EB),
            accentGreen = Color(0xFF059669),
            accentGreenBg = Color(0xFFD1FAE5),
            accentGreenText = Color(0xFF065F46),
            dangerBg = Color(0xFFFFE4E6),
            dangerBorder = Color(0xFFF43F5E),
            dangerText = Color(0xFFBE123C),
            incognitoBg = Color(0xFFF3E8FF),
            incognitoBorder = Color(0xFF9333EA),
            incognitoText = Color(0xFF6B21A8),
            badgeBg = Color(0xFFF1F5F9),
            badgeBorder = Color(0xFFCBD5E1),
            androidTopBarHex = "#FFFFFF",
            androidBottomBarHex = "#FFFFFF",
            androidPageBgHex = "#F8FAFC"
        )
        "oled" -> OmarvioUiPalette(
            mode = "oled",
            isLight = false,
            appBg = Color(0xFF000000),
            topBarBg = Color(0xFF000000),
            bottomBarBg = Color(0xFF000000),
            homeGradientTop = Color(0xFF000000),
            homeGradientMid = Color(0xFF030508),
            homeGradientBottom = Color(0xFF000000),
            sheetBg = Color(0xFF050505),
            cardBg = Color(0xFF0F0F12),
            cardBgAlt = Color(0xFF141418),
            inputBg = Color(0xFF09090B),
            activeBg = Color(0xFF0C1E33),
            border = Color(0xFF262629),
            activeBorder = Color(0xFF38BDF8),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFE2E8F0),
            textMuted = Color(0xFF94A3B8),
            accentCyan = Color(0xFF38BDF8),
            accentTextOnCyan = Color(0xFF020B14),
            accentBlue = Color(0xFF2563EB),
            accentGreen = Color(0xFF34D399),
            accentGreenBg = Color(0xFF053B2C),
            accentGreenText = Color(0xFFA7F3D0),
            dangerBg = Color(0xFF2A090F),
            dangerBorder = Color(0xFFFB7185),
            dangerText = Color(0xFFFDA4AF),
            incognitoBg = Color(0xFF1E0845),
            incognitoBorder = Color(0xFFA855F7),
            incognitoText = Color(0xFFE9D5FF),
            badgeBg = Color(0xFF111114),
            badgeBorder = Color(0xFF2D2D33),
            androidTopBarHex = "#000000",
            androidBottomBarHex = "#000000",
            androidPageBgHex = "#000000"
        )
        else -> OmarvioUiPalette(
            mode = "dark",
            isLight = false,
            appBg = Color(0xFF060913),
            topBarBg = Color(0xFF18191C),
            bottomBarBg = Color(0xFF0B1329),
            homeGradientTop = Color(0xFF070B16),
            homeGradientMid = Color(0xFF0A1124),
            homeGradientBottom = Color(0xFF050811),
            sheetBg = Color(0xFF18191C),
            cardBg = Color(0xFF24262B),
            cardBgAlt = Color(0xFF202227),
            inputBg = Color(0xFF0B0F1A),
            activeBg = Color(0xFF14223B),
            border = Color(0xFF3C4043),
            activeBorder = Color(0xFF38BDF8),
            textPrimary = Color(0xFFFFFFFF),
            textSecondary = Color(0xFFE2E8F0),
            textMuted = Color(0xFF9AA0A6),
            accentCyan = Color(0xFF38BDF8),
            accentTextOnCyan = Color(0xFF04101E),
            accentBlue = Color(0xFF2563EB),
            accentGreen = Color(0xFF34D399),
            accentGreenBg = Color(0xFF064E3B),
            accentGreenText = Color(0xFFA7F3D0),
            dangerBg = Color(0xFF3B1219),
            dangerBorder = Color(0xFFFB7185),
            dangerText = Color(0xFFFDA4AF),
            incognitoBg = Color(0xFF2E1065),
            incognitoBorder = Color(0xFFA855F7),
            incognitoText = Color(0xFFE9D5FF),
            badgeBg = Color(0xFF1E293B),
            badgeBorder = Color(0xFF475569),
            androidTopBarHex = "#18191C",
            androidBottomBarHex = "#0B1329",
            androidPageBgHex = "#070913"
        )
    }
}

@Composable
internal fun rememberAnimatedOmarvioPalette(themeMode: String): OmarvioUiPalette {
    val normalized = AdBlockEngine.normalizeThemeMode(themeMode)
    return remember(normalized) { omarvioPalette(normalized) }
}

data class LocalDocumentState(
    val title: String,
    val mimeType: String,
    val isPdf: Boolean,
    val uriString: String,
    val cachedFilePath: String,
    val textContent: String,
    val sizeLabel: String
)

internal fun translateTextViaGtx(text: String, targetLang: String): String? {
    if (text.isBlank() || targetLang == "original") return text
    return try {
        val encoded = URLEncoder.encode(text.take(3500), "UTF-8")
        val conn = (URL("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${URLEncoder.encode(targetLang, "UTF-8")}&dt=t&q=$encoded").openConnection() as HttpURLConnection).apply {
            connectTimeout = 7000
            readTimeout = 9000
            setRequestProperty("User-Agent", MOBILE_USER_AGENT)
        }
        if (conn.responseCode == 200) {
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            val outer = JSONArray(body)
            val segs = outer.optJSONArray(0)
            val sb = StringBuilder()
            if (segs != null) {
                for (k in 0 until segs.length()) {
                    val seg = segs.optJSONArray(k)
                    sb.append(seg?.optString(0).orEmpty())
                }
            }
            val out = sb.toString().trim()
            if (out.isNotEmpty()) out else null
        } else null
    } catch (_: Exception) {
        null
    }
}

internal fun queryDirectPollinations(
    prompt: String,
    pageText: String,
    aiSelectedModel: String,
    currentUrl: String
): String? {
    return try {
        val sysMsg = when (aiSelectedModel) {
            "gemini-4-hydrogen-deep" -> "You are OMARVIO Deep Reasoning AI. Give structured, thorough analysis in clear Bengali (বাংলা)."
            "gemini-3.1-flash-lite" -> "You are OMARVIO Fast AI. Give concise bullet-point answers in clear Bengali (বাংলা)."
            "gemini-4-bangla" -> "You are OMARVIO Bangla Specialist AI. Explain clearly in natural fluent Bengali (বাংলা)."
            else -> "You are OMARVIO AI Assistant. Answer clearly and accurately in natural Bengali (বাংলা)."
        }
        val userMsg = if (pageText.isNotBlank()) {
            "Webpage URL: $currentUrl\nContent:\n${pageText.take(7500)}\n\nRequest: $prompt"
        } else {
            prompt
        }
        val modelParam = if (aiSelectedModel == "gemini-4-hydrogen-deep") "openai-reasoning" else "openai"
        val conn = (URL(DIRECT_POLLINATIONS_AI_URL).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10000
            readTimeout = 20000
            requestMethod = "POST"
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
        }
        val payload = JSONObject().apply {
            put(
                "messages",
                JSONArray().apply {
                    put(JSONObject().put("role", "system").put("content", sysMsg))
                    put(JSONObject().put("role", "user").put("content", userMsg))
                }
            )
            put("model", modelParam)
            put("private", true)
        }
        conn.outputStream.use { os -> os.write(payload.toString().toByteArray(Charsets.UTF_8)) }
        if (conn.responseCode in 200..299) {
            val txt = conn.inputStream.bufferedReader().use { it.readText() }.trim()
            if (txt.isNotEmpty() && !txt.startsWith("<!DOCTYPE") && !txt.startsWith("<html")) txt else null
        } else null
    } catch (_: Exception) {
        null
    }
}

internal fun queryEdgeGateway(
    prompt: String,
    pageText: String,
    aiSelectedModel: String,
    currentUrl: String
): Pair<Boolean, String> {
    return try {
        val conn = (URL(AI_CHAT_API_URL).openConnection() as HttpURLConnection).apply {
            connectTimeout = 9000
            readTimeout = 18000
            requestMethod = "POST"
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
        }
        val payload = JSONObject().apply {
            put("prompt", prompt)
            put("model", aiSelectedModel)
            put("autoTranslateBn", true)
            if (pageText.isNotBlank()) {
                put("pageContext", pageText.take(10000))
                put("pageUrl", currentUrl)
            }
        }
        conn.outputStream.use { os -> os.write(payload.toString().toByteArray(Charsets.UTF_8)) }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val rawBody = stream?.bufferedReader()?.use { it.readText() } ?: "{}"
        val obj = JSONObject(rawBody)
        if (code in 200..299) {
            val text = obj.optString("text", "").trim()
            if (text.isNotEmpty()) true to text else false to "কোনো উত্তর পাওয়া যায়নি।"
        } else {
            false to obj.optString("error", "AI Error ($code)")
        }
    } catch (e: Exception) {
        false to (e.message ?: "নেটওয়ার্ক ত্রুটি")
    }
}

internal fun queryKnowledgeFallback(prompt: String): String? {
    val cleanTopic = prompt.replace(Regex("[?!।]+"), " ").trim()
    if (cleanTopic.isEmpty()) return null
    try {
        val ddgConn = (URL("https://api.duckduckgo.com/?q=${URLEncoder.encode(cleanTopic, "UTF-8")}&format=json&no_html=1&skip_disambig=1").openConnection() as HttpURLConnection).apply {
            connectTimeout = 6000
            readTimeout = 6000
        }
        if (ddgConn.responseCode == 200) {
            val ddg = JSONObject(ddgConn.inputStream.bufferedReader().use { it.readText() })
            val abs = ddg.optString("AbstractText", "").trim()
            if (abs.isNotEmpty()) {
                val src = ddg.optString("AbstractURL", "")
                return if (src.isNotEmpty()) "$abs\n\nসূত্র: $src" else abs
            }
        }
    } catch (_: Exception) {
    }
    val hasBn = cleanTopic.any { it in '\u0980'..'\u09FF' }
    val wikiHosts = if (hasBn) listOf("bn.wikipedia.org", "en.wikipedia.org") else listOf("en.wikipedia.org", "bn.wikipedia.org")
    for (host in wikiHosts) {
        try {
            val opConn = (URL("https://$host/w/api.php?action=opensearch&search=${URLEncoder.encode(cleanTopic, "UTF-8")}&limit=1&namespace=0&format=json").openConnection() as HttpURLConnection).apply {
                connectTimeout = 6000
                readTimeout = 6000
                setRequestProperty("User-Agent", "OMARVIO-Browser/2.0")
            }
            if (opConn.responseCode == 200) {
                val arr = JSONArray(opConn.inputStream.bufferedReader().use { it.readText() })
                val titles = arr.optJSONArray(1)
                val title = titles?.optString(0)?.trim().orEmpty()
                if (title.isNotEmpty()) {
                    val slug = URLEncoder.encode(title.replace(" ", "_"), "UTF-8").replace("+", "_")
                    val sumConn = (URL("https://$host/api/rest_v1/page/summary/$slug").openConnection() as HttpURLConnection).apply {
                        connectTimeout = 6000
                        readTimeout = 6000
                        setRequestProperty("User-Agent", "OMARVIO-Browser/2.0")
                    }
                    if (sumConn.responseCode == 200) {
                        val sum = JSONObject(sumConn.inputStream.bufferedReader().use { it.readText() })
                        val extract = sum.optString("extract", "").trim()
                        if (extract.isNotEmpty()) {
                            return "$extract\n\nসূত্র: https://$host/wiki/$slug"
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
    }
    return null
}

internal fun brandLogoResId(idOrUrl: String): Int? {
    val s = idOrUrl.lowercase()
    return when {
        s == "omarvio" || s == "smart" || s.contains("omarvio-browser.pages.dev") -> R.drawable.omarvio_search_logo
        s == "google" || s.contains("google.com") -> R.drawable.ic_brand_google
        s == "brave" || s.contains("brave.com") -> R.drawable.ic_brand_brave
        s == "duckduckgo" || s.contains("duckduckgo.com") -> R.drawable.ic_brand_duckduckgo
        s == "bing" || s.contains("bing.com") -> R.drawable.ic_brand_bing
        s == "startpage" || s.contains("startpage.com") -> R.drawable.ic_brand_startpage
        s == "ecosia" || s.contains("ecosia.org") -> R.drawable.ic_brand_ecosia
        s == "youtube" || s.contains("youtube.com") || s.contains("youtu.be") -> R.drawable.ic_brand_youtube
        s == "facebook" || s.contains("facebook.com") || s.contains("fb.com") -> R.drawable.ic_brand_facebook
        s == "wikipedia" || s.contains("wikipedia.org") -> R.drawable.ic_brand_wikipedia
        s == "github" || s.contains("github.com") -> R.drawable.ic_brand_github
        s == "prothomalo" || s.contains("prothomalo.com") -> R.drawable.ic_brand_prothomalo
        else -> null
    }
}

@Composable
internal fun ChromeOverflowMenuOverlay(
    themeMode: String = AdBlockEngine.themeMode,
    isHomeVisible: Boolean,
    canGoBack: Boolean,
    canGoForward: Boolean,
    isCurrentBookmarked: Boolean,
    downloadsCount: Int,
    tabsCount: Int,
    activeEngineLabel: String,
    showReaderModal: Boolean,
    tapToReadEnabled: Boolean,
    isDesktopMode: Boolean,
    adBlockEnabled: Boolean,
    blockedCount: Int,
    splitScreenActive: Boolean,
    installedVersion: String,
    onDismiss: () -> Unit,
    onBack: () -> Unit,
    onForward: () -> Unit,
    onToggleBookmark: () -> Unit,
    onOpenDownloads: () -> Unit,
    onReload: () -> Unit,
    onNewTab: (Boolean) -> Unit,
    onOpenHistory: () -> Unit,
    onClearData: () -> Unit,
    onOpenBookmarks: () -> Unit,
    onOpenTabs: () -> Unit,
    onOpenEngineModal: () -> Unit,
    onToggleTranslateBar: () -> Unit,
    onStartReadAloud: () -> Unit,
    onToggleTapToRead: () -> Unit,
    onToggleReaderMode: () -> Unit,
    onAddToHomeScreen: () -> Unit,
    onSaveOfflineMht: () -> Unit,
    onExportPdf: () -> Unit,
    onOpenFindBar: () -> Unit,
    onToggleDesktopMode: () -> Unit,
    onToggleSplitScreen: () -> Unit,
    onOpenMiniWindow: () -> Unit,
    onOpenTrackerRadar: () -> Unit,
    onOpenAppSuite: () -> Unit,
    onOpenQrScanner: () -> Unit = {},
    onOpenInstalledPwas: () -> Unit = {},
    onOpenPowerTools: () -> Unit = {},
    onOpenLinkClinic: () -> Unit = {},
    onOpenSiteControls: () -> Unit = {},
    onOpenLocalDoc: () -> Unit = {},
    onOpenDocsTab: (String) -> Unit = {},
    onOpenSettings: () -> Unit,
    onOpenAiAssistant: () -> Unit,
    onCheckAppUpdate: () -> Unit,
    onOpenWebHub: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)
    ) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = if (p.isLight) 0.28f else 0.45f))
            .clickable { onDismiss() },
        contentAlignment = Alignment.TopEnd
    ) {
        Column(
            modifier = Modifier
                .statusBarsPadding()
                .padding(top = 8.dp, end = 10.dp)
                .width(292.dp)
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(18.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(18.dp))
                .clickable(enabled = false) {}
                .verticalScroll(rememberScrollState())
                .padding(vertical = 6.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { onDismiss(); onBack() }) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = p.textPrimary)
                }
                IconButton(onClick = { onDismiss(); onForward() }, enabled = canGoForward) {
                    Icon(
                        Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = "Forward",
                        tint = if (canGoForward) p.textPrimary else p.textMuted.copy(alpha = 0.45f)
                    )
                }
                IconButton(onClick = { onToggleBookmark(); onDismiss() }) {
                    Icon(
                        if (isCurrentBookmarked) Icons.Default.Star else Icons.Default.StarBorder,
                        contentDescription = "Bookmark",
                        tint = if (isCurrentBookmarked) Color(0xFFF59E0B) else p.textPrimary
                    )
                }
                IconButton(onClick = { onDismiss(); onOpenDownloads() }) {
                    Icon(Icons.Default.Download, contentDescription = "Downloads", tint = p.textPrimary)
                }
                IconButton(onClick = { onDismiss(); onReload() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Reload", tint = p.textPrimary)
                }
            }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.Add, "New tab", p) { onDismiss(); onNewTab(false) }
            ChromeMenuRow(Icons.Default.VisibilityOff, "New Incognito tab", p) { onDismiss(); onNewTab(true) }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.History, "History", p) { onDismiss(); onOpenHistory() }
            ChromeMenuRow(Icons.Default.Delete, "Delete browsing data", p) { onDismiss(); onClearData() }
            ChromeMenuRow(Icons.Default.Download, "Downloads ($downloadsCount)", p) { onDismiss(); onOpenDownloads() }
            ChromeMenuRow(Icons.Default.Bookmark, "Bookmarks", p) { onDismiss(); onOpenBookmarks() }
            ChromeMenuRow(Icons.Default.Layers, "Tabs ($tabsCount)", p) { onDismiss(); onOpenTabs() }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.Search, "Search engine ($activeEngineLabel)", p) { onDismiss(); onOpenEngineModal() }
            if (!isHomeVisible) {
                ChromeMenuRow(Icons.Default.Translate, "Translate... (ভাষা পরিবর্তন)", p) { onDismiss(); onToggleTranslateBar() }
                ChromeMenuRow(Icons.Default.RecordVoiceOver, "Listen to this page (ভয়েস)", p) { onDismiss(); onStartReadAloud() }
                ChromeMenuRow(
                    icon = Icons.Default.TouchApp,
                    label = if (tapToReadEnabled) "যেকোনো লেখায় টাচ করে পড়া  ✓" else "যেকোনো লেখায় টাচ করে শুনুন",
                    palette = p
                ) { onDismiss(); onToggleTapToRead() }
                ChromeMenuRow(
                    icon = Icons.Default.MenuBook,
                    label = if (showReaderModal) "Exit Reading mode" else "Show Reading mode",
                    palette = p
                ) { onDismiss(); onToggleReaderMode() }
                ChromeMenuRow(Icons.Default.AddToHomeScreen, "Add to Home screen (PWA)", p) { onDismiss(); onAddToHomeScreen() }
                ChromeMenuRow(Icons.Default.SaveAlt, "Save page offline (.mht)", p) { onDismiss(); onSaveOfflineMht() }
                ChromeMenuRow(Icons.Default.Download, "Print / Clean PDF", p) { onDismiss(); onExportPdf() }
                ChromeMenuRow(Icons.Default.Laptop, "Floating Mini-Window", p) { onDismiss(); onOpenMiniWindow() }
            } else {
                ChromeMenuRow(Icons.Default.AddToHomeScreen, "Add OMARVIO to Home screen", p) { onDismiss(); onAddToHomeScreen() }
            }
            ChromeMenuRow(
                icon = Icons.Default.Splitscreen,
                label = if (splitScreenActive) "Exit 2-Pane Split Screen ✓" else "2-Pane Split Screen",
                palette = p
            ) { onDismiss(); onToggleSplitScreen() }
            ChromeMenuRow(Icons.Default.FindInPage, "Find in page", p) { onDismiss(); onOpenFindBar() }
            ChromeMenuRow(
                icon = Icons.Default.Laptop,
                label = if (isDesktopMode) "Desktop site  ✓" else "Desktop site",
                palette = p
            ) { onDismiss(); onToggleDesktopMode() }
            ChromeMenuRow(
                icon = Icons.Default.Shield,
                label = if (adBlockEnabled) "Tracker Radar ($blockedCount blocked)" else "Tracker Radar (Paused)",
                palette = p
            ) { onDismiss(); onOpenTrackerRadar() }
            ChromeMenuRow(Icons.Default.QrCodeScanner, "QR, OCR ও ক্যামেরা স্ক্যানার", p) { onDismiss(); onOpenQrScanner() }
            ChromeMenuRow(Icons.Default.Tune, "Power Tools (Focus / Night)", p) { onDismiss(); onOpenPowerTools() }
            ChromeMenuRow(Icons.Default.Link, "Link Clinic (লিংক যাচাই ও ক্লিন)", p) { onDismiss(); onOpenLinkClinic() }
            ChromeMenuRow(Icons.Default.Build, "Site Controls (সাইট অনুমতি)", p) { onDismiss(); onOpenSiteControls() }
            ChromeMenuRow(Icons.Default.Description, "Open Document (PDF / TXT / MD)", p) { onDismiss(); onOpenLocalDoc() }
            ChromeMenuRow(Icons.Default.AddToHomeScreen, "ইনস্টল করা অ্যাপ (PWA)", p) { onDismiss(); onOpenInstalledPwas() }
            ChromeMenuRow(Icons.Default.Apps, "OMARVIO Apps & Power Suite", p) { onDismiss(); onOpenAppSuite() }

            HorizontalDivider(color = p.border)

            ChromeMenuRow(Icons.Default.AutoAwesome, "Omarvio AI ও ভয়েস অ্যাসিস্ট্যান্ট", p) { onDismiss(); onOpenAiAssistant() }
            ChromeMenuRow(Icons.Default.MenuBook, "User Guide & Offline Docs", p) { onDismiss(); onOpenDocsTab("guide") }
            ChromeMenuRow(Icons.Default.PrivacyTip, "Privacy Policy & Terms", p) { onDismiss(); onOpenDocsTab("privacy") }
            ChromeMenuRow(Icons.Default.SystemUpdate, "Check for App Update (v$installedVersion)", p) { onDismiss(); onCheckAppUpdate() }
            ChromeMenuRow(Icons.Default.Settings, "Browser Settings (Theme / Shields)", p) { onDismiss(); onOpenSettings() }
            ChromeMenuRow(Icons.Default.Public, "Open Official Web Hub", p) { onDismiss(); onOpenWebHub() }
        }
    }
    }
}

@Composable
internal fun SearchEngineSelectorDialog(
    engines: List<NativeSearchEngine>,
    selectedEngineId: String,
    themeMode: String = AdBlockEngine.themeMode,
    onSelect: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .padding(16.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = p.textPrimary)
                }
                Spacer(modifier = Modifier.width(6.dp))
                Column {
                    Text("Search engine", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("ডিফল্ট সার্চ ইঞ্জিন ও প্রাইভেসির উৎস বেছে নিন", color = p.textMuted, fontSize = 11.sp)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            LazyColumn(modifier = Modifier.heightIn(max = 380.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(engines) { eng ->
                    val selected = eng.id == selectedEngineId
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (selected) p.activeBg else p.cardBg)
                            .border(
                                1.dp,
                                if (selected) p.activeBorder else p.border,
                                RoundedCornerShape(16.dp)
                            )
                            .clickable { onSelect(eng.id) }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            val logoRes = brandLogoResId(eng.id)
                            if (logoRes != null) {
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(if (eng.id == "omarvio") Color.White else Color.Transparent),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Image(
                                        painter = painterResource(id = logoRes),
                                        contentDescription = eng.label,
                                        modifier = Modifier.fillMaxSize().clip(CircleShape),
                                        contentScale = ContentScale.Fit
                                    )
                                }
                            } else {
                                Box(
                                    modifier = Modifier.size(38.dp).clip(CircleShape).background(eng.badgeColor),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(eng.label.take(1), color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                                }
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                val titleLine = if (eng.id != "omarvio" && eng.badge.isNotBlank()) "${eng.label} · ${eng.badge}" else eng.label
                                Text(titleLine, color = p.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                Text(eng.subtitle, color = p.textMuted, fontSize = 11.sp)
                            }
                        }
                        Icon(
                            imageVector = if (selected) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
                            contentDescription = null,
                            tint = if (selected) p.accentCyan else p.textMuted.copy(alpha = 0.6f)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan)
                ) {
                    Text("ঠিক আছে", color = p.accentTextOnCyan, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
internal fun TabSwitcherDialog(
    prefs: SharedPreferences,
    tabs: List<BrowserTabState>,
    activeTabIndex: Int,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onCreateTab: (Boolean) -> Unit,
    onSwitchTab: (Int) -> Unit,
    onCloseTab: (Int) -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var viewMode by remember {
        mutableStateOf(
            when (prefs.getString("omarvio_tab_view_mode", "list")) {
                "grid" -> "grid"
                "cards" -> "cards"
                else -> "list"
            }
        )
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "ওপেন ট্যাব (${tabs.size})",
                    color = p.textPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(end = 6.dp)
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        "+ New",
                        color = p.accentTextOnCyan,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.5.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(p.accentCyan)
                            .clickable { onDismiss(); onCreateTab(false) }
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                    Text(
                        "Incognito",
                        color = p.incognitoText,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.5.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(p.incognitoBg)
                            .border(1.dp, p.incognitoBorder.copy(alpha = 0.55f), RoundedCornerShape(8.dp))
                            .clickable { onDismiss(); onCreateTab(true) }
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // 3-Mode Tab Layout Selector (Compact List / Grid / Cards)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(p.cardBg)
                    .border(1.dp, p.border, RoundedCornerShape(10.dp))
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf(
                    "list" to "Compact",
                    "grid" to "Grid",
                    "cards" to "Cards"
                ).forEach { (id, label) ->
                    val selected = viewMode == id
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (selected) p.accentCyan else Color.Transparent)
                            .clickable {
                                viewMode = id
                                prefs.edit().putString("omarvio_tab_view_mode", id).apply()
                            }
                            .padding(vertical = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = label,
                            color = if (selected) p.accentTextOnCyan else p.textSecondary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            when (viewMode) {
                "grid" -> {
                    val rows = tabs.indices.toList().chunked(2)
                    LazyColumn(
                        modifier = Modifier.heightIn(max = 400.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(rows) { pair ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                pair.forEach { idx ->
                                    val tab = tabs[idx]
                                    val isActive = idx == activeTabIndex
                                    Column(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(if (isActive) p.activeBg else p.cardBg)
                                            .border(
                                                width = if (isActive) 1.5.dp else 1.dp,
                                                color = if (isActive) p.activeBorder else p.border,
                                                shape = RoundedCornerShape(12.dp)
                                            )
                                            .clickable { onDismiss(); onSwitchTab(idx) }
                                            .padding(10.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = (if (tab.isIncognito) "[Incog] " else "") + tab.title,
                                                color = p.textPrimary,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 11.5.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f).padding(end = 4.dp)
                                            )
                                            IconButton(onClick = { onCloseTab(idx) }, modifier = Modifier.size(22.dp)) {
                                                Icon(Icons.Default.Close, contentDescription = "Close Tab", tint = p.textMuted, modifier = Modifier.size(14.dp))
                                            }
                                        }
                                        Text(
                                            text = if (tab.url.isNotBlank()) tab.url else "omarvio://home",
                                            color = if (tab.isSleeping) p.accentGreen else p.textMuted,
                                            fontSize = 10.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = when {
                                                tab.isSleeping -> "Sleeping"
                                                isActive -> "Active"
                                                else -> "Tap to switch"
                                            },
                                            color = if (isActive) p.accentCyan else p.textMuted,
                                            fontSize = 9.5.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                                if (tabs.size > 1 && pair.size == 1) {
                                    Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
                "cards" -> {
                    LazyColumn(
                        modifier = Modifier.heightIn(max = 400.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(tabs.size) { idx ->
                            val tab = tabs[idx]
                            val isActive = idx == activeTabIndex
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(if (isActive) p.activeBg else p.cardBg)
                                    .border(
                                        width = if (isActive) 1.5.dp else 1.dp,
                                        color = if (isActive) p.activeBorder else p.border,
                                        shape = RoundedCornerShape(14.dp)
                                    )
                                    .clickable { onDismiss(); onSwitchTab(idx) }
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(if (isActive) p.activeBg else p.cardBgAlt)
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = (if (tab.isIncognito) "[Incognito] " else "") + tab.title,
                                        color = p.textPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f).padding(end = 8.dp)
                                    )
                                    IconButton(onClick = { onCloseTab(idx) }, modifier = Modifier.size(26.dp)) {
                                        Icon(Icons.Default.Close, contentDescription = "Close Tab", tint = p.textMuted, modifier = Modifier.size(16.dp))
                                    }
                                }
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 9.dp),
                                    verticalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    Text(
                                        text = if (tab.url.isNotBlank()) tab.url else "omarvio://home",
                                        color = if (tab.isSleeping) p.accentGreen else p.textMuted,
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = when {
                                            tab.isSleeping -> "Sleeping Tab · RAM Saved"
                                            isActive -> "Active Tab"
                                            tab.savedWebViewState != null -> "Saved State · Tap to Switch"
                                            else -> "Tap to Switch"
                                        },
                                        color = if (isActive) p.accentCyan else p.textMuted,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        }
                    }
                }
                else -> {
                    // Default "list": compact ~52dp rows so many tabs stay easy to browse
                    LazyColumn(
                        modifier = Modifier.heightIn(max = 400.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        items(tabs.size) { idx ->
                            val tab = tabs[idx]
                            val isActive = idx == activeTabIndex
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 52.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (isActive) p.activeBg else p.cardBg)
                                    .border(
                                        width = if (isActive) 1.5.dp else 1.dp,
                                        color = if (isActive) p.activeBorder else p.border,
                                        shape = RoundedCornerShape(12.dp)
                                    )
                                    .clickable { onDismiss(); onSwitchTab(idx) }
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(28.dp)
                                        .clip(CircleShape)
                                        .background(if (tab.isIncognito) p.incognitoBg else p.cardBgAlt),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = if (tab.isIncognito) Icons.Default.VisibilityOff else Icons.Default.Public,
                                        contentDescription = null,
                                        tint = when {
                                            tab.isIncognito -> p.incognitoText
                                            isActive -> p.accentCyan
                                            else -> p.textMuted
                                        },
                                        modifier = Modifier.size(15.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f).padding(end = 6.dp)) {
                                    Text(
                                        text = tab.title.ifBlank { "New Tab" },
                                        color = p.textPrimary,
                                        fontSize = 12.5.sp,
                                        fontWeight = if (isActive) FontWeight.Bold else FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    val subLine = when {
                                        tab.isSleeping -> "Sleeping · ${tab.url.ifBlank { "Home" }}"
                                        tab.url.isNotBlank() -> tab.url
                                        else -> "omarvio://home"
                                    }
                                    Text(
                                        text = subLine,
                                        color = if (isActive) p.accentCyan else p.textMuted,
                                        fontSize = 10.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                IconButton(onClick = { onCloseTab(idx) }, modifier = Modifier.size(30.dp)) {
                                    Icon(Icons.Default.Close, contentDescription = "Close Tab", tint = p.textMuted, modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun DownloadsHubDialog(
    downloadsRecords: List<DownloadRecord>,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onOpenDownloadRecord: (DownloadRecord) -> Unit,
    onShareDownloadRecord: (DownloadRecord) -> Unit,
    onDeleteDownloadRecord: (DownloadRecord) -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Download, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(22.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text("Omarvio Downloads (${downloadsRecords.size})", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Text("ব্রাউজার নিজস্ব ডাউনলোড ম্যানেজার · সরাসরি APK ইনস্টল", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            if (downloadsRecords.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .padding(vertical = 28.dp, horizontal = 16.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        "এখনো কোনো ফাইল ডাউনলোড করা হয়নি। সকল ফাইল ও অ্যাপ আপডেট এখানে জমা থাকবে।",
                        color = p.textMuted,
                        fontSize = 12.sp
                    )
                }
            } else {
                val fmt = remember { SimpleDateFormat("dd MMM, HH:mm", Locale.getDefault()) }
                LazyColumn(
                    modifier = Modifier.weight(1f, fill = false).heightIn(max = 390.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(downloadsRecords, key = { it.id }) { item ->
                        val isApk = item.category == "apk" || item.title.endsWith(".apk", true)
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(p.cardBg)
                                .border(
                                    1.dp,
                                    if (isApk) p.accentGreen.copy(alpha = 0.55f) else p.border,
                                    RoundedCornerShape(14.dp)
                                )
                                .padding(12.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                Text(
                                    text = item.title,
                                    color = p.textPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 13.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f).padding(end = 6.dp)
                                )
                                if (isApk) {
                                    Text(
                                        text = "APK",
                                        color = p.accentGreenText,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(p.accentGreenBg)
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(
                                text = "${fmt.format(Date(item.timestamp))} · ${item.status.uppercase()}",
                                color = p.textMuted,
                                fontSize = 11.sp
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = if (isApk) "ইনস্টল করুন" else "ওপেন",
                                    color = p.accentTextOnCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (isApk) p.accentGreen else p.accentCyan)
                                        .clickable { onOpenDownloadRecord(item) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                                Text(
                                    text = "শেয়ার",
                                    color = p.textPrimary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(p.cardBgAlt)
                                        .clickable { onShareDownloadRecord(item) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                                Text(
                                    text = "মুছুন",
                                    color = p.dangerText,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(p.dangerBg)
                                        .clickable { onDeleteDownloadRecord(item) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun HttpsOnlyWarningDialog(
    warn: HttpsOnlyWarningState,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onGoBackToSafety: () -> Unit,
    onContinueHttp: (String) -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.dangerBorder.copy(alpha = 0.7f), RoundedCornerShape(24.dp))
                .padding(18.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier.size(42.dp).clip(CircleShape).background(p.dangerBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.Warning, contentDescription = null, tint = p.dangerBorder, modifier = Modifier.size(22.dp))
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text("HTTPS-Only Mode Warning", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text("নিরাপদ এনক্রিপ্টেড সংযোগ পাওয়া যায়নি", color = p.dangerText, fontSize = 11.sp)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))
            Text(text = warn.reason, color = p.textSecondary, fontSize = 12.sp, lineHeight = 17.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = warn.httpsUrl,
                color = p.dangerText,
                fontSize = 11.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = onGoBackToSafety,
                colors = ButtonDefaults.buttonColors(containerColor = p.accentGreen),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("নিরাপদ স্থানে ফিরে যান (Go Back to Safety)", color = p.accentTextOnCyan, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedButton(
                onClick = { onContinueHttp(warn.httpUrl) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("তবুও HTTP সাইটে যান (Continue Anyway)", color = p.dangerText, fontSize = 12.sp)
            }
        }
    }
}

@Composable
internal fun VaultPinDialogs(
    showPinUnlockDialog: Boolean,
    pinEntryInput: String,
    onPinEntryChange: (String) -> Unit,
    onDismissUnlock: () -> Unit,
    onSubmitUnlock: () -> Unit,
    showSetPinDialog: Boolean,
    newPinInput: String,
    onNewPinChange: (String) -> Unit,
    onDismissSetPin: () -> Unit,
    onSaveNewPin: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    if (showPinUnlockDialog) {
        Dialog(onDismissRequest = onDismissUnlock) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(p.sheetBg)
                    .border(1.dp, p.activeBorder.copy(alpha = 0.55f), RoundedCornerShape(22.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("OMARVIO Vault PIN", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text("লক করা অংশ খুলতে আপনার গোপন PIN লিখুন", color = p.textMuted, fontSize = 12.sp)
                OutlinedTextField(
                    value = pinEntryInput,
                    onValueChange = { if (it.length <= 8) onPinEntryChange(it) },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    placeholder = { Text("৪+ সংখ্যার PIN") },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(onClick = onDismissUnlock) {
                        Text("বাতিল", color = p.textMuted)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(onClick = onSubmitUnlock) {
                        Text("আনলক")
                    }
                }
            }
        }
    }

    if (showSetPinDialog) {
        Dialog(onDismissRequest = onDismissSetPin) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(p.sheetBg)
                    .border(1.dp, p.accentGreen.copy(alpha = 0.55f), RoundedCornerShape(22.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("নতুন Vault PIN সেট করুন", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text("বায়োমেট্রিক না থাকলে বা বিকল্প হিসেবে এই ৪-৮ সংখ্যার PIN ব্যবহার হবে।", color = p.textMuted, fontSize = 12.sp)
                OutlinedTextField(
                    value = newPinInput,
                    onValueChange = { if (it.length <= 8) onNewPinChange(it) },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    placeholder = { Text("কমপক্ষে ৪ সংখ্যার PIN") },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(onClick = onDismissSetPin) {
                        Text("বাতিল", color = p.textMuted)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(onClick = onSaveNewPin) {
                        Text("সেভ করুন")
                    }
                }
            }
        }
    }
}

@Composable
internal fun ReadingModeDialog(
    readerTitle: String,
    readerContent: String,
    readerTheme: Int,
    readerFontSize: Int,
    isTtsSpeaking: Boolean,
    coroutineScope: CoroutineScope,
    onUpdateTranslated: (String, String) -> Unit,
    onChangeTheme: (Int) -> Unit,
    onChangeFontSize: (Int) -> Unit,
    onToggleSpeak: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val readerBg = when (readerTheme) {
        1 -> Color(0xFFF6EFDE)
        2 -> Color(0xFFFAFAFA)
        else -> if (p.mode == "oled") Color(0xFF000000) else Color(0xFF0B0F19)
    }
    val readerFg = when (readerTheme) {
        1 -> Color(0xFF3D3122)
        2 -> Color(0xFF1E293B)
        else -> Color(0xFFE2E8F0)
    }
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.9f)
                .clip(RoundedCornerShape(22.dp))
                .background(readerBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Default.MenuBook, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                    Text("Reading Mode", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    IconButton(onClick = onToggleSpeak, modifier = Modifier.size(28.dp)) {
                        Icon(
                            if (isTtsSpeaking) Icons.Default.Stop else Icons.Default.RecordVoiceOver,
                            contentDescription = "Read Aloud",
                            tint = if (isTtsSpeaking) p.dangerText else p.accentGreen,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    IconButton(
                        onClick = {
                            coroutineScope.launch {
                                Toast.makeText(context, "🌐 বাংলায় অনুবাদ হচ্ছে...", Toast.LENGTH_SHORT).show()
                                val (trTitle, trBody) = withContext(Dispatchers.IO) {
                                    (translateTextViaGtx(readerTitle, "bn") ?: readerTitle) to
                                        (translateTextViaGtx(readerContent, "bn") ?: readerContent)
                                }
                                onUpdateTranslated(trTitle, trBody)
                            }
                        },
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(Icons.Default.Translate, contentDescription = "Translate Reader", tint = p.accentCyan, modifier = Modifier.size(17.dp))
                    }
                    listOf(0 to Color(0xFF0F172A), 1 to Color(0xFFF6EFDE), 2 to Color.White).forEach { (id, swatch) ->
                        Box(
                            modifier = Modifier
                                .size(18.dp)
                                .clip(CircleShape)
                                .background(swatch)
                                .border(if (readerTheme == id) 2.dp else 1.dp, if (readerTheme == id) p.accentCyan else p.border, CircleShape)
                                .clickable { onChangeTheme(id) }
                        )
                    }
                    Text(
                        "A−",
                        color = p.textPrimary,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onChangeFontSize((readerFontSize - 2).coerceAtLeast(13)) }.padding(3.dp)
                    )
                    Text(
                        "A+",
                        color = p.textPrimary,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onChangeFontSize((readerFontSize + 2).coerceAtMost(24)) }.padding(3.dp)
                    )
                    IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted, modifier = Modifier.size(18.dp))
                    }
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(18.dp)
            ) {
                Text(
                    text = readerTitle,
                    color = readerFg,
                    fontSize = (readerFontSize + 4).sp,
                    fontWeight = FontWeight.Bold,
                    lineHeight = (readerFontSize + 10).sp
                )
                Spacer(modifier = Modifier.height(12.dp))
                HorizontalDivider(color = readerFg.copy(alpha = 0.18f))
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = readerContent,
                    color = readerFg.copy(alpha = 0.92f),
                    fontSize = readerFontSize.sp,
                    lineHeight = (readerFontSize + 9).sp
                )
            }
        }
    }
}

@Composable
internal fun AiAssistantDialog(
    prefs: SharedPreferences,
    coroutineScope: CoroutineScope,
    isHomeVisible: Boolean,
    currentUrl: String,
    aiPromptInput: String,
    aiResponseText: String,
    aiSelectedModel: String,
    aiUseDirectEngine: Boolean,
    aiEngineLabel: String,
    isAiLoading: Boolean,
    aiErrorText: String?,
    isTtsSpeaking: Boolean,
    onPromptChange: (String) -> Unit,
    onResponseChange: (String, String) -> Unit,
    onModelChange: (String) -> Unit,
    onToggleDirectEngine: (Boolean) -> Unit,
    onLoadingChange: (Boolean) -> Unit,
    onErrorChange: (String?) -> Unit,
    onVoicePrompt: () -> Unit,
    onReadActivePageText: ((String) -> Unit) -> Unit,
    onSpeakText: (String) -> Unit,
    onStopSpeak: () -> Unit,
    onNavigateToUrl: (String) -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)

    fun askOmarvioAi(customPrompt: String? = null, pageTextOverride: String = "") {
        val promptToSend = (customPrompt ?: aiPromptInput).trim()
        if (promptToSend.isEmpty() || isAiLoading) return
        onStopSpeak()
        onLoadingChange(true)
        onErrorChange(null)
        coroutineScope.launch {
            val result = withContext(Dispatchers.IO) {
                if (aiUseDirectEngine) {
                    val direct = queryDirectPollinations(promptToSend, pageTextOverride, aiSelectedModel, currentUrl)
                    if (!direct.isNullOrBlank()) {
                        Result.success(direct to "Direct AI Engine (0% Cloudflare)")
                    } else {
                        val (okEdge, edgeText) = queryEdgeGateway(promptToSend, pageTextOverride, aiSelectedModel, currentUrl)
                        if (okEdge) {
                            Result.success(edgeText to "Edge Gemini Fallback")
                        } else {
                            val knowledge = if (pageTextOverride.isBlank()) queryKnowledgeFallback(promptToSend) else null
                            if (!knowledge.isNullOrBlank()) {
                                Result.success(knowledge to "Wikipedia / DDG Direct")
                            } else {
                                Result.failure(Exception("সরাসরি AI ব্যস্ত রয়েছে। নিচের ChatGPT / Gemini / Perplexity বাটন দিয়ে ১-ট্যাপে খুলতে পারেন।"))
                            }
                        }
                    }
                } else {
                    val (okEdge, edgeText) = queryEdgeGateway(promptToSend, pageTextOverride, aiSelectedModel, currentUrl)
                    if (okEdge) {
                        Result.success(edgeText to "Cloudflare Edge AI")
                    } else {
                        val direct = queryDirectPollinations(promptToSend, pageTextOverride, aiSelectedModel, currentUrl)
                        if (!direct.isNullOrBlank()) {
                            Result.success(direct to "Direct AI Fallback")
                        } else {
                            Result.failure(Exception(edgeText))
                        }
                    }
                }
            }
            onLoadingChange(false)
            result.onSuccess { (reply, sourceBadge) ->
                onResponseChange(reply, sourceBadge)
            }.onFailure { err ->
                onErrorChange(err.message)
            }
        }
    }

    Dialog(onDismissRequest = {
        onStopSpeak()
        onDismiss()
    }) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 640.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                    Column {
                        Text("Omarvio AI Assistant", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(
                            text = if (aiUseDirectEngine) "Direct AI Engine (Zero Cloudflare Limit)" else "Cloudflare Edge Fallback Mode",
                            color = p.accentGreen,
                            fontSize = 10.sp,
                            modifier = Modifier.clickable {
                                val next = !aiUseDirectEngine
                                onToggleDirectEngine(next)
                                prefs.edit().putBoolean("ai_direct_engine", next).apply()
                            }
                        )
                    }
                }
                IconButton(onClick = {
                    onStopSpeak()
                    onDismiss()
                }, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(
                    "gemini-4-hydrogen" to "Hydrogen",
                    "gemini-4-hydrogen-deep" to "Deep",
                    "gemini-3.1-flash-lite" to "Fast",
                    "gemini-4-bangla" to "বাংলা"
                ).forEach { (mId, mLabel) ->
                    val selected = aiSelectedModel == mId
                    Text(
                        text = mLabel,
                        color = if (selected) p.accentTextOnCyan else p.textSecondary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (selected) p.accentCyan else p.cardBg)
                            .clickable { onModelChange(mId) }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }

            if (!isHomeVisible && currentUrl.isNotBlank()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.activeBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                        .clickable {
                            onReadActivePageText { pageTxt ->
                                val prompt = aiPromptInput.trim().ifBlank { "এই ওয়েবপেজটির মূল বিষয়বস্তু সহজ বাংলায় সংক্ষেপে বুঝিয়ে দাও।" }
                                onPromptChange(prompt)
                                askOmarvioAi(prompt, pageTxt)
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Default.MenuBook, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(16.dp))
                    Text("বর্তমান পেজ সারসংক্ষেপ করুন (AI Read)", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(p.inputBg)
                    .border(1.dp, p.border, RoundedCornerShape(14.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                BasicTextField(
                    value = aiPromptInput,
                    onValueChange = onPromptChange,
                    textStyle = TextStyle(color = p.textPrimary, fontSize = 13.sp),
                    cursorBrush = SolidColor(p.accentCyan),
                    maxLines = 4,
                    modifier = Modifier.weight(1f),
                    decorationBox = { inner ->
                        if (aiPromptInput.isEmpty()) Text("যেকোনো প্রশ্ন লিখুন বা মুখে বলুন...", color = p.textMuted, fontSize = 13.sp)
                        inner()
                    }
                )
                Spacer(modifier = Modifier.width(4.dp))
                IconButton(onClick = onVoicePrompt, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.Default.Mic, contentDescription = "Voice Prompt", tint = p.accentCyan, modifier = Modifier.size(19.dp))
                }
                Spacer(modifier = Modifier.width(4.dp))
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(if (isAiLoading) p.cardBgAlt else p.accentCyan)
                        .clickable(enabled = !isAiLoading) { askOmarvioAi() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Send", tint = p.accentTextOnCyan, modifier = Modifier.size(18.dp))
                }
            }

            if (isAiLoading) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth().height(2.dp), color = p.accentCyan)
            }

            aiErrorText?.let { err ->
                Text(
                    text = "⚠️ $err",
                    color = p.dangerText,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(p.dangerBg)
                        .padding(10.dp)
                )
            }

            if (aiResponseText.isNotEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .heightIn(max = 260.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = aiEngineLabel.ifBlank { aiSelectedModel },
                            color = p.accentCyan,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (isTtsSpeaking) p.dangerBg else p.cardBgAlt)
                                    .clickable {
                                        if (isTtsSpeaking) onStopSpeak() else onSpeakText(aiResponseText)
                                    }
                                    .padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    if (isTtsSpeaking) Icons.Default.Stop else Icons.Default.RecordVoiceOver,
                                    contentDescription = "Speak",
                                    tint = if (isTtsSpeaking) p.dangerText else p.accentGreen,
                                    modifier = Modifier.size(13.dp)
                                )
                                Text(
                                    text = if (isTtsSpeaking) "থামান" else "শুনুন",
                                    color = if (isTtsSpeaking) p.dangerText else p.textPrimary,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            IconButton(
                                onClick = {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                    cm.setPrimaryClip(ClipData.newPlainText("OMARVIO AI", aiResponseText))
                                    Toast.makeText(context, "📋 কপি করা হয়েছে", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copy", tint = p.textMuted, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                    Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                        Text(text = aiResponseText, color = p.textPrimary, fontSize = 13.sp, lineHeight = 19.sp)
                    }
                }
            }

            HorizontalDivider(color = p.border)
            Text("বিশ্বের সব AI প্ল্যাটফর্ম — সরাসরি ওপেন (১২টি)", color = p.textMuted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            val qEnc = URLEncoder.encode(aiPromptInput.trim(), "UTF-8")
            val worldAiLinks = listOf(
                "ChatGPT" to (if (aiPromptInput.isNotBlank()) "https://chatgpt.com/?q=$qEnc" else "https://chatgpt.com/"),
                "Gemini" to "https://gemini.google.com/app",
                "Duck.ai" to (if (aiPromptInput.isNotBlank()) "https://duckduckgo.com/?q=$qEnc&ia=chat" else "https://duck.ai/"),
                "Claude" to "https://claude.ai/",
                "DeepSeek" to "https://chat.deepseek.com/",
                "Grok" to (if (aiPromptInput.isNotBlank()) "https://grok.com/?q=$qEnc" else "https://grok.com/"),
                "Perplexity" to (if (aiPromptInput.isNotBlank()) "https://www.perplexity.ai/search?q=$qEnc" else "https://www.perplexity.ai/"),
                "Copilot" to (if (aiPromptInput.isNotBlank()) "https://copilot.microsoft.com/?q=$qEnc" else "https://copilot.microsoft.com/"),
                "Meta AI" to "https://www.meta.ai/",
                "Mistral" to (if (aiPromptInput.isNotBlank()) "https://chat.mistral.ai/chat?q=$qEnc" else "https://chat.mistral.ai/"),
                "Qwen" to "https://chat.qwen.ai/",
                "HuggingChat" to "https://huggingface.co/chat/"
            )
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                worldAiLinks.chunked(3).forEach { rowItems ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        rowItems.forEach { (label, targetAiUrl) ->
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                    .clickable {
                                        onStopSpeak()
                                        onDismiss()
                                        onNavigateToUrl(targetAiUrl)
                                    }
                                    .padding(horizontal = 6.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = label,
                                    color = p.accentCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeBrowserSettingsDialog(
    prefs: SharedPreferences,
    coroutineScope: CoroutineScope,
    installedVersion: String,
    installedVersionCode: Int,
    themeMode: String,
    energySaverEnabled: Boolean,
    tabs: List<BrowserTabState>,
    activeTabIndex: Int,
    blockedCount: Int,
    adBlockEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    doNotTrackEnabled: Boolean,
    stripReferrerEnabled: Boolean,
    webrtcShieldEnabled: Boolean,
    cookieRejecterEnabled: Boolean,
    chameleonEnabled: Boolean,
    httpsOnlyMode: Boolean,
    localNetworkShieldEnabled: Boolean = true,
    cnameShieldEnabled: Boolean = true,
    sensorBatterySpoofEnabled: Boolean = true,
    ultrasonicBlockEnabled: Boolean = true,
    metadataStripperEnabled: Boolean = true,
    promptSanitizerEnabled: Boolean = true,
    brandPhishingGuardEnabled: Boolean = true,
    activeDeceptionEnabled: Boolean = true,
    behavioralJitterEnabled: Boolean = true,
    decoyTrafficEnabled: Boolean = false,
    easyListEnabled: Boolean,
    easyPrivacyEnabled: Boolean,
    privacyBadgerEnabled: Boolean,
    peterLoweEnabled: Boolean,
    malwarePhishingEnabled: Boolean,
    annoyancesEnabled: Boolean,
    saveHistory: Boolean,
    dynamicFilterStatus: String,
    isSyncingFilterLists: Boolean,
    vaultLockEnabled: Boolean,
    vaultPinCode: String,
    allowedHttpHostsList: List<String>,
    activeEngine: NativeSearchEngine,
    isDesktopMode: Boolean,
    isJsEnabled: Boolean,
    forceDarkWeb: Boolean,
    textZoomPercent: Int,
    desktopZoomPercent: Int = 100,
    backgroundMediaPipEnabled: Boolean = true,
    backgroundPlayMode: String = if (backgroundMediaPipEnabled) "pip" else "audio",
    doHMode: String = AdBlockEngine.doHMode,
    customDoHInput: String = AdBlockEngine.customDoHInput,
    downloadsCount: Int,
    onDismiss: () -> Unit,
    onThemeModeChange: (String) -> Unit,
    onCheckRemoteUpdate: () -> Unit,
    onToggleEnergySaver: (Boolean) -> Unit,
    onSleepAllBackgroundTabs: () -> Unit,
    onSleepTabAt: (Int) -> Unit,
    onCloseTabAt: (Int) -> Unit,
    onAdBlockChange: (Boolean) -> Unit,
    onBlockCookiesChange: (Boolean) -> Unit,
    onDntChange: (Boolean) -> Unit,
    onStripReferrerChange: (Boolean) -> Unit,
    onWebrtcShieldChange: (Boolean) -> Unit,
    onCookieRejecterChange: (Boolean) -> Unit,
    onChameleonChange: (Boolean) -> Unit,
    onHttpsOnlyChange: (Boolean) -> Unit,
    onLocalNetworkShieldChange: (Boolean) -> Unit = {},
    onCnameShieldChange: (Boolean) -> Unit = {},
    onSensorBatterySpoofChange: (Boolean) -> Unit = {},
    onUltrasonicBlockChange: (Boolean) -> Unit = {},
    onMetadataStripperChange: (Boolean) -> Unit = {},
    onPromptSanitizerChange: (Boolean) -> Unit = {},
    onBrandPhishingGuardChange: (Boolean) -> Unit = {},
    onActiveDeceptionChange: (Boolean) -> Unit = {},
    onBehavioralJitterChange: (Boolean) -> Unit = {},
    onDecoyTrafficChange: (Boolean) -> Unit = {},
    onEasyListChange: (Boolean) -> Unit,
    onEasyPrivacyChange: (Boolean) -> Unit,
    onPrivacyBadgerChange: (Boolean) -> Unit,
    onPeterLoweChange: (Boolean) -> Unit,
    onMalwareChange: (Boolean) -> Unit,
    onAnnoyancesChange: (Boolean) -> Unit,
    onSaveHistoryChange: (Boolean) -> Unit,
    onSyncFilterListsChange: (Boolean, String?) -> Unit,
    onVaultToggle: (Boolean) -> Unit,
    onRequestSetPin: () -> Unit,
    onUpdateAllowedHttpHosts: (List<String>) -> Unit,
    onOpenEngineModal: () -> Unit,
    onToggleDesktopMode: (Boolean) -> Unit,
    onJsChange: (Boolean) -> Unit,
    onForceDarkChange: (Boolean) -> Unit,
    onTextZoomChange: (Int) -> Unit,
    onDesktopZoomChange: (Int) -> Unit = {},
    onBackgroundMediaPipChange: (Boolean) -> Unit = {},
    onBackgroundPlayModeChange: (String) -> Unit = { onBackgroundMediaPipChange(it == "pip") },
    onDoHConfigChange: (String, String) -> Unit = { _, _ -> },
    onOpenPowerTools: () -> Unit = {},
    onOpenLinkClinic: () -> Unit = {},
    onOpenSiteControls: () -> Unit = {},
    onOpenDownloads: () -> Unit,
    onClearAllData: () -> Unit,
    onInvalidateAdblockCache: () -> Unit = {}
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val normalizedTheme = AdBlockEngine.normalizeThemeMode(themeMode)

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(Icons.Default.Settings, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text("OMARVIO Settings", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Text(
                            "OMARVIO · Native Controls · v$installedVersion",
                            color = p.textMuted,
                            fontSize = 11.sp
                        )
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(36.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("APP UPDATES & VERSION", color = p.accentGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.accentGreenBg)
                        .border(1.dp, p.accentGreen.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable { onDismiss(); onCheckRemoteUpdate() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.SystemUpdate, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text("Check & Install App Update", color = p.accentGreenText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text("বর্তমান সংস্করণ: v$installedVersion ($installedVersionCode)", color = p.accentGreenText.copy(alpha = 0.85f), fontSize = 11.sp)
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentGreen)
                }

                HorizontalDivider(color = p.border)
                Text("APPEARANCE & SITE THEME SYNC", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("Browser Theme (সব পেজ ও সেটিংসে কার্যকর)", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(
                            "light" to "Light",
                            "dark" to "Dark",
                            "oled" to "OLED"
                        ).forEach { (modeKey, modeLabel) ->
                            val selected = normalizedTheme == modeKey
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 40.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (selected) p.accentCyan else p.cardBgAlt)
                                    .border(1.dp, if (selected) p.accentCyan else p.border, RoundedCornerShape(10.dp))
                                    .clickable { onThemeModeChange(modeKey) }
                                    .padding(horizontal = 8.dp, vertical = 8.dp)
                            ) {
                                Text(
                                    text = modeLabel,
                                    color = if (selected) p.accentTextOnCyan else p.textPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.DarkMode,
                    title = "Website Theme Harmonization",
                    subtitle = "সাইটগুলো বর্তমান অ্যাপ থিম (Light/Dark/OLED) অনুযায়ী সাজায় — ছবি ও লোগো অক্ষত থাকে",
                    checked = forceDarkWeb,
                    palette = p,
                    onCheckedChange = onForceDarkChange
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.TextFields, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text("Text Size", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text("পৃষ্ঠার ফন্ট জুম: $textZoomPercent%", color = p.textMuted, fontSize = 11.sp)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, CircleShape)
                                .clickable { onTextZoomChange((textZoomPercent - 10).coerceAtLeast(50)) },
                            contentAlignment = Alignment.Center
                        ) { Text("−", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, CircleShape)
                                .clickable { onTextZoomChange((textZoomPercent + 10).coerceAtMost(200)) },
                            contentAlignment = Alignment.Center
                        ) { Text("+", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            Icon(Icons.Default.Laptop, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text("Desktop Mode Zoom Scale", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                Text("ডেস্কটপ পেজের স্কেল: $desktopZoomPercent% (৫০%–২৫০%)", color = p.textMuted, fontSize = 11.sp)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(p.cardBgAlt)
                                    .border(1.dp, p.border, CircleShape)
                                    .clickable { onDesktopZoomChange((desktopZoomPercent - 10).coerceAtLeast(50)) },
                                contentAlignment = Alignment.Center
                            ) { Text("−", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.cardBgAlt)
                                    .border(1.dp, p.border, RoundedCornerShape(8.dp))
                                    .clickable { onDesktopZoomChange(100) }
                                    .padding(horizontal = 8.dp, vertical = 6.dp),
                                contentAlignment = Alignment.Center
                            ) { Text("Fit", color = p.accentCyan, fontWeight = FontWeight.Bold, fontSize = 11.sp) }
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(p.cardBgAlt)
                                    .border(1.dp, p.border, CircleShape)
                                    .clickable { onDesktopZoomChange((desktopZoomPercent + 10).coerceAtMost(250)) },
                                contentAlignment = Alignment.Center
                            ) { Text("+", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                        }
                    }
                    Slider(
                        value = desktopZoomPercent.coerceIn(50, 250).toFloat(),
                        onValueChange = { onDesktopZoomChange(((it / 5f).toInt() * 5).coerceIn(50, 250)) },
                        valueRange = 50f..250f,
                        colors = SliderDefaults.colors(
                            thumbColor = p.accentCyan,
                            activeTrackColor = p.accentCyan,
                            inactiveTrackColor = p.cardBgAlt
                        )
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("ব্যাকগ্রাউন্ড ও স্ক্রিন-অফ মিডিয়া", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Text("অ্যাপ মিনিমাইজ বা স্ক্রিন অফ করলে YouTube/গান কীভাবে চলবে তা বাছুন", color = p.textMuted, fontSize = 10.5.sp)
                        }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(
                            Triple("audio", "শুধু অডিও", "PiP ছাড়া"),
                            Triple("pip", "PiP + অডিও", "মিনি ভিডিও"),
                            Triple("off", "বন্ধ", "পজ হবে")
                        ).forEach { (id, title, sub) ->
                            val selected = backgroundPlayMode == id
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (selected) p.activeBg else p.cardBgAlt)
                                    .border(1.dp, if (selected) p.activeBorder else p.border, RoundedCornerShape(10.dp))
                                    .clickable { onBackgroundPlayModeChange(id) }
                                    .padding(horizontal = 6.dp, vertical = 8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    title,
                                    color = if (selected) p.accentCyan else p.textPrimary,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1
                                )
                                Text(sub, color = p.textMuted, fontSize = 9.5.sp, maxLines = 1)
                            }
                        }
                    }
                }

                HorizontalDivider(color = p.border)
                Text("ENERGY SAVER & MEMORY DASHBOARD", color = p.accentGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                NativeSettingToggleRow(
                    icon = Icons.Default.BatteryChargingFull,
                    title = "Energy Saver Mode",
                    subtitle = "স্লিপিং ট্যাবের ব্যাকগ্রাউন্ড প্রসেস সীমিত করে ও রেন্ডারিং থ্রটল করে",
                    checked = energySaverEnabled,
                    palette = p,
                    onCheckedChange = onToggleEnergySaver
                )

                val actMgr = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                val memInfo = ActivityManager.MemoryInfo().also { actMgr.getMemoryInfo(it) }
                val rt = Runtime.getRuntime()
                val appHeapUsedMb = ((rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L)).toInt()
                val availDeviceMb = (memInfo.availMem / (1024L * 1024L)).toInt()
                val totalDeviceMb = (memInfo.totalMem / (1024L * 1024L)).coerceAtLeast(1L).toInt()
                val sleepingTabsCount = tabs.count { it.url.isNotBlank() && it.isSleeping }
                val activeLoadedCount = tabs.count { it.url.isNotBlank() && !it.isSleeping }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.accentGreen.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("রিয়েল-টাইম RAM ও হিপ মেমোরি", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        Text(
                            "${appHeapUsedMb}MB Heap · ${availDeviceMb}/${totalDeviceMb}MB Free",
                            color = p.accentGreen,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Text(
                        "সক্রিয় ট্যাব: $activeLoadedCount · 💤 স্লিপিং ট্যাব: $sleepingTabsCount",
                        color = p.textMuted,
                        fontSize = 11.sp
                    )

                    val hasBackgroundActive = tabs.indices.any { idx ->
                        idx != activeTabIndex && tabs[idx].url.isNotBlank() && !tabs[idx].isSleeping
                    }
                    if (hasBackgroundActive) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.accentGreenBg)
                                .clickable { onSleepAllBackgroundTabs() }
                                .padding(vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("সব ব্যাকগ্রাউন্ড ট্যাব স্লিপ করুন", color = p.accentGreenText, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }

                    val loadedTabIndices = tabs.indices.filter { tabs[it].url.isNotBlank() }
                    if (loadedTabIndices.isNotEmpty()) {
                        loadedTabIndices.forEach { tIdx ->
                            val tItem = tabs[tIdx]
                            val hostLower = tItem.url.lowercase()
                            val estMb = when {
                                tItem.isSleeping -> 0
                                hostLower.contains("youtube") || hostLower.contains("facebook") || hostLower.contains("instagram") -> 115
                                tIdx == activeTabIndex -> 72
                                else -> 58
                            }
                            val isHigh = !tItem.isSleeping && (estMb >= 70 || tIdx == activeTabIndex)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.cardBgAlt)
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 6.dp)) {
                                    Text(
                                        text = if (isHigh) "⚡ ${tItem.title}" else if (tItem.isSleeping) "💤 ${tItem.title}" else tItem.title,
                                        color = p.textPrimary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = if (tItem.isSleeping) "০ MB · স্লিপিং মোড" else "~${estMb} MB · ${if (isHigh) "High-Energy" else "Active"}",
                                        color = if (isHigh) Color(0xFFF59E0B) else p.accentGreen,
                                        fontSize = 10.sp
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    if (!tItem.isSleeping) {
                                        Text(
                                            "স্লিপ",
                                            color = p.accentGreenText,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(p.accentGreenBg)
                                                .clickable { onSleepTabAt(tIdx) }
                                                .padding(horizontal = 8.dp, vertical = 5.dp)
                                        )
                                    }
                                    Text(
                                        "বন্ধ",
                                        color = p.dangerText,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(p.dangerBg)
                                            .clickable { onCloseTabAt(tIdx) }
                                            .padding(horizontal = 8.dp, vertical = 5.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.activeBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.5f), RoundedCornerShape(14.dp))
                        .clickable {
                            if (!isSyncingFilterLists) {
                                onSyncFilterListsChange(true, null)
                                coroutineScope.launch {
                                    val (ok, status) = AdBlockEngine.invalidateMiddlewareCacheAndRefresh(prefs)
                                    onSyncFilterListsChange(false, status)
                                    onInvalidateAdblockCache()
                                    Toast.makeText(
                                        context,
                                        if (ok) "⚡ Adblocker Middleware ক্যাশ রিসেট ও ফিল্টার রি-অ্যাপ্লাই সম্পন্ন ($status)" else "⚡ Adblocker ক্যাশ মুছে রিলোড করা হয়েছে",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Refresh, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                "Adblocker Middleware Cache & Filter Sync",
                                color = p.textPrimary,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = if (isSyncingFilterLists) {
                                    "Middleware ক্যাশ পরিষ্কার ও ফিল্টার রি-ফেচ হচ্ছে..."
                                } else {
                                    "সার্চ ইঞ্জিন বা পেজ ঠিকমতো না দেখালে ক্যাশ মুছে ফিল্টার রি-অ্যাপ্লাই করুন ($dynamicFilterStatus)"
                                },
                                color = p.textSecondary,
                                fontSize = 11.sp
                            )
                        }
                    }
                    Text(
                        text = if (isSyncingFilterLists) "হচ্ছে..." else "রিসেট",
                        color = p.accentCyan,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                HorizontalDivider(color = p.border)
                Text("PRIVACY & AD-BLOCK SHIELDS", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "Ad & Tracker Blocker",
                    subtitle = "বিজ্ঞাপন, পপ-আপ ও ট্র্যাকিং স্ক্রিপ্ট বন্ধ করুন ($blockedCount blocked)",
                    checked = adBlockEnabled,
                    palette = p,
                    onCheckedChange = onAdBlockChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = "Block Third-Party Cookies",
                    subtitle = "অন্যান্য সাইটের ক্রস-সাইট ট্র্যাকিং কুকি বন্ধ রাখুন",
                    checked = blockThirdPartyCookies,
                    palette = p,
                    onCheckedChange = onBlockCookiesChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.PrivacyTip,
                    title = "Send 'Do Not Track' & GPC",
                    subtitle = "ওয়েবসাইটগুলোতে DNT: 1 ও Sec-GPC প্রাইভেসি সিগন্যাল পাঠান",
                    checked = doNotTrackEnabled,
                    palette = p,
                    onCheckedChange = onDntChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.CleanHands,
                    title = "Strip Tracking Params & Referrer",
                    subtitle = "fbclid, gclid, utm_* প্যারামিটার ও Cross-Origin Referrer ছাঁটাই করে",
                    checked = stripReferrerEnabled,
                    palette = p,
                    onCheckedChange = onStripReferrerChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = "WebRTC IP Leak Shield",
                    subtitle = "রিয়েল-টাইম সংযোগে লোকাল ও VPN IP ফাঁস হওয়া আটকায়",
                    checked = webrtcShieldEnabled,
                    palette = p,
                    onCheckedChange = onWebrtcShieldChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = "Auto-Reject Cookie Banners",
                    subtitle = "বিরক্তিকর Cookie Consent পপ-আপে স্বয়ংক্রিয় Reject/Decline করে",
                    checked = cookieRejecterEnabled,
                    palette = p,
                    onCheckedChange = onCookieRejecterChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Fingerprint,
                    title = "Chameleon Anti-Fingerprint",
                    subtitle = "Canvas, AudioContext, WebGL ও হার্ডওয়্যার ফিঙ্গারপ্রিন্ট সুরক্ষা দেয়",
                    checked = chameleonEnabled,
                    palette = p,
                    onCheckedChange = onChameleonChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Lock,
                    title = "HTTPS-Only Mode",
                    subtitle = "সকল অনিরাপদ HTTP সাইট HTTPS-এ আপগ্রেড করুন (অসমর্থিত সাইটে Warning দেখায়)",
                    checked = httpsOnlyMode,
                    palette = p,
                    onCheckedChange = onHttpsOnlyChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Public,
                    title = "Local Network Port-Scan Shield",
                    subtitle = "পাবলিক ওয়েবপেজ থেকে 192.168.x.x / localhost পোর্ট স্ক্যান ব্লক করে",
                    checked = localNetworkShieldEnabled,
                    palette = p,
                    onCheckedChange = onLocalNetworkShieldChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "CNAME Cloaking Defense",
                    subtitle = "প্রথম-পক্ষ সাবডোমেইনের আড়ালে লুকানো ট্র্যাকার DNS CNAME প্রোব করে ধরে",
                    checked = cnameShieldEnabled,
                    palette = p,
                    onCheckedChange = onCnameShieldChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.BatteryChargingFull,
                    title = "Sensor & Battery API Spoofing",
                    subtitle = "ব্যাটারি লেভেল, মোশন/অ্যাক্সেলেরোমিটার ও জাইরোস্কোপ সেন্সর তথ্য লুকায়",
                    checked = sensorBatterySpoofEnabled,
                    palette = p,
                    onCheckedChange = onSensorBatterySpoofChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.RecordVoiceOver,
                    title = "Ultrasonic Cross-Device Blocker",
                    subtitle = "১৮-২২ kHz অদৃশ্য শব্দতরঙ্গের মাধ্যমে ক্রস-ডিভাইস ট্র্যাকিং আটকায়",
                    checked = ultrasonicBlockEnabled,
                    palette = p,
                    onCheckedChange = onUltrasonicBlockChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Image,
                    title = "EXIF & Steganography Upload Stripper",
                    subtitle = "ছবি আপলোডের আগেই GPS লোকেশন, ক্যামেরা মডেল ও গোপন মেটাডেটা মুছে দেয়",
                    checked = metadataStripperEnabled,
                    palette = p,
                    onCheckedChange = onMetadataStripperChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.CleanHands,
                    title = "AI Prompt & 1x1 Pixel Sanitizer",
                    subtitle = "অদৃশ্য ১x১ ট্র্যাকিং পিক্সেল ও লুকানো AI Prompt Injection ডোম থেকে সরায়",
                    checked = promptSanitizerEnabled,
                    palette = p,
                    onCheckedChange = onPromptSanitizerChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Warning,
                    title = "Semantic Anti-Phishing Shield",
                    subtitle = "নকল bKash, Nagad, PayPal, Google বা Meta লগইন পেজ ধরলে সতর্ক করে",
                    checked = brandPhishingGuardEnabled,
                    palette = p,
                    onCheckedChange = onBrandPhishingGuardChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = "Active Deception / Honey-Token",
                    subtitle = "ট্র্যাকারে ভুয়া 200 OK সিগন্যাল পাঠায় যাতে সাইট ব্রেক না করে ট্র্যাকার অকেজো হয়",
                    checked = activeDeceptionEnabled,
                    palette = p,
                    onCheckedChange = onActiveDeceptionChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.TouchApp,
                    title = "Behavioral Biometrics Jitter",
                    subtitle = "ক্লিক/স্ক্রল টাইমিংয়ে মাইক্রো-নয়েজ যোগ করে আচরণগত প্রোফাইলিং আটকায়",
                    checked = behavioralJitterEnabled,
                    palette = p,
                    onCheckedChange = onBehavioralJitterChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Sync,
                    title = "Decoy Traffic & Chaff Generator",
                    subtitle = "ISP নজরদারি বিভ্রান্ত করতে ব্যাকগ্রাউন্ডে হালকা ডিকয় সিগন্যাল চালায় (ঐচ্ছিক)",
                    checked = decoyTrafficEnabled,
                    palette = p,
                    onCheckedChange = onDecoyTrafficChange
                )

                var selectedDoHMode by remember(doHMode) { mutableStateOf(doHMode.ifBlank { "system" }) }
                var customDnsDraft by remember(customDoHInput) { mutableStateOf(customDoHInput) }
                var dnsProbeMessage by remember { mutableStateOf("") }
                var isProbingDns by remember { mutableStateOf(false) }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.accentCyan.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.Security, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(20.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Private DNS (কাস্টম ইনপুট ও DoH সুরক্ষা)", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Text("১-ট্যাপে প্রোভাইডার বাছুন অথবা নিজের Private DNS হোস্টনাম দিন (০ সার্ভার লোড)", color = p.textMuted, fontSize = 10.5.sp)
                        }
                    }

                    val dohModes = listOf(
                        "system" to "System",
                        "cloudflare" to "Cloudflare",
                        "quad9" to "Quad9",
                        "adguard" to "AdGuard",
                        "custom" to "Custom"
                    )
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        dohModes.forEach { (id, label) ->
                            val active = selectedDoHMode.equals(id, ignoreCase = true)
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(if (active) p.activeBg else p.cardBgAlt)
                                    .border(1.dp, if (active) p.activeBorder else p.border, RoundedCornerShape(9.dp))
                                    .clickable {
                                        selectedDoHMode = id
                                        onDoHConfigChange(id, customDnsDraft.trim())
                                        Toast.makeText(context, "Private DNS: $label", Toast.LENGTH_SHORT).show()
                                    }
                                    .padding(vertical = 7.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    color = if (active) p.accentCyan else p.textPrimary,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1
                                )
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                .padding(horizontal = 10.dp, vertical = 9.dp)
                        ) {
                            if (customDnsDraft.isEmpty()) {
                                Text(
                                    "হোস্টনাম বা DoH URL (যেমন: dns.adguard-dns.com)",
                                    color = p.textMuted,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            BasicTextField(
                                value = customDnsDraft,
                                onValueChange = { customDnsDraft = it },
                                singleLine = true,
                                textStyle = TextStyle(color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium),
                                cursorBrush = SolidColor(p.accentCyan),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.accentGreenBg)
                                .border(1.dp, p.accentGreen.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                                .clickable(enabled = !isProbingDns) {
                                    val trimmed = customDnsDraft.trim()
                                    val nextMode = if (trimmed.isNotEmpty()) "custom" else selectedDoHMode
                                    selectedDoHMode = nextMode
                                    onDoHConfigChange(nextMode, trimmed)
                                    isProbingDns = true
                                    dnsProbeMessage = "যাচাই চলছে..."
                                    coroutineScope.launch {
                                        val (ok, msg) = AdBlockEngine.probeDoHEndpoint(nextMode, trimmed)
                                        isProbingDns = false
                                        dnsProbeMessage = if (ok) "✅ $msg" else "⚠️ $msg"
                                        Toast.makeText(context, dnsProbeMessage, Toast.LENGTH_SHORT).show()
                                    }
                                }
                                .padding(horizontal = 11.dp, vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                if (isProbingDns) "টেস্ট..." else "সেভ ও টেস্ট",
                                color = p.accentGreenText,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    if (dnsProbeMessage.isNotBlank()) {
                        Text(
                            dnsProbeMessage,
                            color = if (dnsProbeMessage.startsWith("✅")) p.accentGreen else Color(0xFFF59E0B),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    HorizontalDivider(color = p.border)
                    Text(
                        "ভেরিফায়েড ফ্রি Private DNS হোস্টনাম (ট্যাপ করলে কপি ও কাস্টমে বসবে):",
                        color = p.textSecondary,
                        fontSize = 10.5.sp
                    )
                    val privateDnsPresets = listOf(
                        Triple("one.one.one.one", "Cloudflare Fast (শূন্য লগ, সুপার স্পিড)", "ফাস্ট ও আনব্লকিং"),
                        Triple("security.cloudflare-dns.com", "Cloudflare Malware Block", "ম্যালওয়্যার ব্লক"),
                        Triple("dns.adguard-dns.com", "AdGuard Ad-Block DNS (অ্যাড ও ট্র্যাকার ব্লক)", "অ্যাড-ব্লকার DNS"),
                        Triple("dns.quad9.net", "Quad9 Threat Shield (নিরাপত্তা-কেন্দ্রিক)", "সিকিউরিটি-ফার্স্ট")
                    )
                    privateDnsPresets.forEach { (host, label, badge) ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                .clickable {
                                    customDnsDraft = host
                                    selectedDoHMode = "custom"
                                    onDoHConfigChange("custom", host)
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Private DNS", host))
                                    Toast.makeText(context, "সেট ও কপি হয়েছে: $host ($badge)", Toast.LENGTH_SHORT).show()
                                }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(host, color = p.accentCyan, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                Text(label, color = p.textMuted, fontSize = 10.sp)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("সেট ও কপি", color = p.accentGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copy DNS host", tint = p.accentGreen, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.activeBg)
                            .border(1.dp, p.activeBorder, RoundedCornerShape(10.dp))
                            .clickable {
                                try {
                                    context.startActivity(
                                        Intent(Settings.ACTION_WIRELESS_SETTINGS).apply {
                                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                        }
                                    )
                                    Toast.makeText(
                                        context,
                                        "Private DNS-এ ক্লিক করে কপি করা হোস্টনামটি পেস্ট করুন",
                                        Toast.LENGTH_LONG
                                    ).show()
                                } catch (_: Exception) {
                                    Toast.makeText(context, "Android Settings > Network & Internet > Private DNS খুলুন", Toast.LENGTH_SHORT).show()
                                }
                            }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Android Private DNS সেটিংস খুলুন", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                    }
                }


                HorizontalDivider(color = p.border)
                Text("GRANULAR ADBLOCK FILTER LISTS", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "EasyList Core Ads",
                    subtitle = "ব্যানার বিজ্ঞাপন, পপ-আপ ও ভিডিও অ্যাড নেটওয়ার্ক ব্লক করুন",
                    checked = easyListEnabled,
                    palette = p,
                    onCheckedChange = onEasyListChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.PrivacyTip,
                    title = "EasyPrivacy Tracker Shield",
                    subtitle = "Analytics, বেকন পিক্সেল ও হিটম্যাপ ট্র্যাকার ব্লক করুন",
                    checked = easyPrivacyEnabled,
                    palette = p,
                    onCheckedChange = onEasyPrivacyChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = "Privacy Badger Heuristic Shield",
                    subtitle = "fbclid / utm_* ও ক্রস-সাইট ফিঙ্গারপ্রিন্টিং বন্ধ করুন",
                    checked = privacyBadgerEnabled,
                    palette = p,
                    onCheckedChange = onPrivacyBadgerChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Bolt,
                    title = "Peter Lowe's Fast Hosts",
                    subtitle = "০-মিলিসেকেন্ড ডোমেইন ফিল্টারিং ও দ্রুত পেজ লোডিং",
                    checked = peterLoweEnabled,
                    palette = p,
                    onCheckedChange = onPeterLoweChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Warning,
                    title = "Malware & Phishing Shield",
                    subtitle = "ক্ষতিকর ম্যালওয়্যার, ফিশিং পেজ ও ক্রিপ্টো-ড্রেইনার ব্লক করুন",
                    checked = malwarePhishingEnabled,
                    palette = p,
                    onCheckedChange = onMalwareChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.CleanHands,
                    title = "Cookie Banners & Annoyances",
                    subtitle = "বিরক্তিকর কুকি কনসেন্ট পপ-আপ ও ওভারলে লুকিয়ে রাখুন",
                    checked = annoyancesEnabled,
                    palette = p,
                    onCheckedChange = onAnnoyancesChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.History,
                    title = "Save Browsing History",
                    subtitle = "ভিজিট করা সাইটের লোকাল হিস্ট্রি সংরক্ষণ করুন",
                    checked = saveHistory,
                    palette = p,
                    onCheckedChange = onSaveHistoryChange
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.activeBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable {
                            if (!isSyncingFilterLists) {
                                onSyncFilterListsChange(true, null)
                                coroutineScope.launch {
                                    val (ok, status) = AdBlockEngine.refreshDynamicFilterLists(prefs, force = true)
                                    onSyncFilterListsChange(false, status)
                                    Toast.makeText(
                                        context,
                                        if (ok) "🔄 ফিল্টার লিস্ট আপডেট হয়েছে: $status" else "⚠️ ফিল্টার লিস্ট সিঙ্ক ব্যর্থ",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Sync, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text("Dynamic Filter Lists Auto-Sync", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text(
                                text = if (isSyncingFilterLists) "আপডেট হচ্ছে..." else "বর্তমান: $dynamicFilterStatus",
                                color = p.textSecondary,
                                fontSize = 11.sp
                            )
                        }
                    }
                    Text("আপডেট", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Fingerprint,
                    title = "Biometric & PIN Privacy Lock",
                    subtitle = if (vaultLockEnabled && vaultPinCode.isNotEmpty()) {
                        "সক্রিয়: বুকমার্ক, হিস্ট্রি, ডাউনলোড ও সেটিংস লক করা আছে"
                    } else {
                        "ফিঙ্গারপ্রিন্ট ও ৪-সংখ্যার পিন দিয়ে প্রাইভেট ডেটা সুরক্ষিত রাখুন"
                    },
                    checked = vaultLockEnabled,
                    palette = p,
                    onCheckedChange = onVaultToggle
                )

                if (vaultLockEnabled) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .clickable { onRequestSetPin() }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Change Vault Backup PIN", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                        Text("পরিবর্তন", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "HTTPS-Only Exceptions (${allowedHttpHostsList.size})",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        if (allowedHttpHostsList.isNotEmpty()) {
                            Text(
                                "Clear All",
                                color = p.dangerText,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.clickable {
                                    AdBlockEngine.clearAllAllowedHttpHosts(prefs)
                                    onUpdateAllowedHttpHosts(emptyList())
                                }
                            )
                        }
                    }
                    if (allowedHttpHostsList.isEmpty()) {
                        Text("কোনো HTTP সাইটে ব্যতিক্রম অনুমতি দেওয়া নেই", color = p.textMuted, fontSize = 11.sp)
                    } else {
                        allowedHttpHostsList.forEach { hostItem ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.cardBgAlt)
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = hostItem,
                                    color = p.textPrimary,
                                    fontSize = 11.sp,
                                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Revoke",
                                    color = p.dangerText,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.clickable {
                                        AdBlockEngine.revokeHttpHost(hostItem, prefs)
                                        onUpdateAllowedHttpHosts(AdBlockEngine.getAllowedHttpHostsList())
                                    }
                                )
                            }
                        }
                    }
                }

                HorizontalDivider(color = p.border)
                Text("SEARCH & SITE SETTINGS", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .clickable { onDismiss(); onOpenEngineModal() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Search, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text("Search Engine", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            val engineSummary = if (activeEngine.badge.isNotBlank()) "${activeEngine.label} (${activeEngine.badge})" else activeEngine.label
                            Text("বর্তমান: $engineSummary", color = p.textMuted, fontSize = 11.sp)
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.textMuted)
                }

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        Triple("Power Tools", Icons.Default.Tune, onOpenPowerTools),
                        Triple("Link Clinic", Icons.Default.Link, onOpenLinkClinic),
                        Triple("Site Controls", Icons.Default.Build, onOpenSiteControls)
                    ).forEach { (label, iconVec, action) ->
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(p.cardBg)
                                .border(1.dp, p.border, RoundedCornerShape(12.dp))
                                .clickable { onDismiss(); action() }
                                .padding(horizontal = 6.dp, vertical = 10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(iconVec, contentDescription = label, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                            Text(label, color = p.textPrimary, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                        }
                    }
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Laptop,
                    title = "Desktop Site",
                    subtitle = "ওয়েবসাইটগুলো কম্পিউটার ভার্সনে লোড করুন",
                    checked = isDesktopMode,
                    palette = p,
                    onCheckedChange = onToggleDesktopMode
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Code,
                    title = "JavaScript",
                    subtitle = "সাইটের ডাইনামিক ফিচার ও প্লেয়ার চালু রাখুন",
                    checked = isJsEnabled,
                    palette = p,
                    onCheckedChange = onJsChange
                )

                HorizontalDivider(color = p.border)
                Text("DOWNLOADS & BROWSING DATA", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .clickable { onDismiss(); onOpenDownloads() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Download, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text("Omarvio Downloads Hub", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text("সকল ডাউনলোড করা APK ও ফাইল ($downloadsCount)", color = p.textMuted, fontSize = 11.sp)
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.textMuted)
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.dangerBg)
                        .border(1.dp, p.dangerBorder.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable { onClearAllData(); onDismiss() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, tint = p.dangerText, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text("Clear Browsing Data", color = p.dangerText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        Text("হিস্ট্রি, কুকি, ক্যাশ ও সাইট ডেটা মুছে ফেলুন", color = p.dangerText.copy(alpha = 0.85f), fontSize = 11.sp)
                    }
                }

                HorizontalDivider(color = p.border)
                Text("GLOBAL USER GUIDE, TERMS & DATA PROTECTION", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                var expandedPolicySection by remember { mutableStateOf<String?>("guide") }

                PolicyExpandableCard(
                    key = "guide",
                    icon = Icons.Default.MenuBook,
                    accentColor = p.accentCyan,
                    title = "Global User Guide & Benefits (নির্দেশিকা ও সুবিধা)",
                    body = "Built for worldwide users across Android APK, Windows/Linux PC & Web PWA:\n• OMARVIO Search (Smart) with live suggestions + EasyList/Privacy Badger Ad & Tracker Shield.\n• Tap Share in any page header or menu to share links instantly.\n• Smart Back steps through history or returns cleanly to Home before exit.\n• Sleeping Tabs & Energy Saver save RAM, battery & mobile data.",
                    isExpanded = expandedPolicySection == "guide",
                    onToggle = { expandedPolicySection = if (expandedPolicySection == "guide") null else "guide" },
                    p = p
                )

                PolicyExpandableCard(
                    key = "privacy",
                    icon = Icons.Default.PrivacyTip,
                    accentColor = p.accentGreen,
                    title = "Data Protection Policy (ডেটা সুরক্ষা)",
                    body = "Zero-Telemetry Guarantee: OMARVIO GLOBAL LTD. never logs, sells, or shares browsing history, searches, or device identifiers.\n• History, bookmarks, downloads, and Biometric/PIN Vault remain strictly on your device.\n• GDPR, CCPA & Global Rights: DNT/GPC headers enabled; Clear Data or Panic Wipe erases all traces anytime.",
                    isExpanded = expandedPolicySection == "privacy",
                    onToggle = { expandedPolicySection = if (expandedPolicySection == "privacy") null else "privacy" },
                    p = p
                )

                PolicyExpandableCard(
                    key = "terms",
                    icon = Icons.Default.Security,
                    accentColor = Color(0xFFF59E0B),
                    title = "Terms & Conditions (শর্তাবলী)",
                    body = "Free worldwide license for lawful personal, educational & professional use. External sites and search results follow their respective owners' terms while OMARVIO filters ads & phishing risks on your device.\nSupport: omarvio.official@gmail.com · @omarvio_official",
                    isExpanded = expandedPolicySection == "terms",
                    onToggle = { expandedPolicySection = if (expandedPolicySection == "terms") null else "terms" },
                    p = p
                )
            }
        }
    }
}

@Composable
private fun PolicyExpandableCard(
    key: String,
    icon: ImageVector,
    accentColor: Color,
    title: String,
    body: String,
    isExpanded: Boolean,
    onToggle: () -> Unit,
    p: OmarvioUiPalette
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(p.cardBg)
            .border(1.dp, accentColor.copy(alpha = if (isExpanded) 0.55f else 0.25f), RoundedCornerShape(14.dp))
            .clickable(onClick = onToggle)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                Icon(icon, contentDescription = null, tint = accentColor, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(10.dp))
                Text(title, color = p.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
            }
            Icon(
                imageVector = if (isExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                contentDescription = null,
                tint = p.textMuted,
                modifier = Modifier.size(18.dp)
            )
        }
        if (isExpanded) {
            Text(
                text = body,
                color = p.textSecondary,
                fontSize = 11.5.sp,
                lineHeight = 16.sp
            )
        }
    }
}

@Composable
internal fun NativeSettingToggleRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    checked: Boolean,
    palette: OmarvioUiPalette = rememberAnimatedOmarvioPalette(AdBlockEngine.themeMode),
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(palette.cardBg)
            .border(1.dp, palette.border.copy(alpha = 0.65f), RoundedCornerShape(14.dp))
            .clickable { onCheckedChange(!checked) }
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f).padding(end = 8.dp)) {
            Icon(icon, contentDescription = null, tint = palette.accentCyan, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(12.dp))
            Column {
                Text(title, color = palette.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                Text(subtitle, color = palette.textMuted, fontSize = 11.sp, lineHeight = 14.sp)
            }
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = palette.accentTextOnCyan,
                checkedTrackColor = palette.accentCyan,
                uncheckedThumbColor = palette.textMuted,
                uncheckedTrackColor = palette.cardBgAlt
            )
        )
    }
}

@Composable
internal fun ChromeMenuRow(
    icon: ImageVector,
    label: String,
    palette: OmarvioUiPalette = rememberAnimatedOmarvioPalette(AdBlockEngine.themeMode),
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = palette.textSecondary, modifier = Modifier.size(20.dp))
        Spacer(modifier = Modifier.width(16.dp))
        Text(
            text = label,
            color = palette.textPrimary,
            fontSize = 14.sp,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            lineHeight = 18.sp
        )
    }
}

@Composable
internal fun SavedListDialog(
    title: String,
    entries: List<SavedEntry>,
    emptyText: String,
    onDismiss: () -> Unit,
    onSelect: (SavedEntry) -> Unit,
    onClearAll: (() -> Unit)?,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(title, color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                if (onClearAll != null && entries.isNotEmpty()) {
                    Text(
                        "মুছে ফেলুন",
                        color = p.dangerText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.clickable(onClick = onClearAll).padding(4.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.height(12.dp))
            if (entries.isEmpty()) {
                Text(emptyText, color = p.textMuted, fontSize = 13.sp, modifier = Modifier.padding(vertical = 20.dp))
            } else {
                LazyColumn(modifier = Modifier.heightIn(max = 340.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(entries) { entry ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(p.cardBg)
                                .clickable { onSelect(entry) }
                                .padding(horizontal = 12.dp, vertical = 10.dp)
                        ) {
                            Text(entry.title, color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(entry.url, color = p.textMuted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                TextButton(onClick = onDismiss) { Text("বন্ধ করুন", color = p.accentCyan) }
            }
        }
    }
}

@Composable
internal fun WebContextMenuDialog(
    targetUrl: String,
    isImage: Boolean,
    onDismiss: () -> Unit,
    onViewImage: (String) -> Unit,
    onDownloadTarget: (String, Boolean) -> Unit,
    onOpenInNewTab: (String) -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = if (isImage) "🖼️ পিকচার অপশন" else "🔗 লিংক অপশন",
                color = p.accentCyan,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp
            )
            Text(
                text = targetUrl,
                color = p.textMuted,
                fontSize = 11.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            HorizontalDivider(color = p.border)
            if (isImage) {
                ChromeMenuRow(Icons.Default.Image, "পিকচার বড় করে দেখুন (Zoom)", p) {
                    onDismiss()
                    onViewImage(targetUrl)
                }
                ChromeMenuRow(Icons.Default.Download, "পিকচার অ্যাপেই ডাউনলোড করুন", p) {
                    onDismiss()
                    onDownloadTarget(targetUrl, true)
                }
            } else {
                ChromeMenuRow(Icons.Default.Download, "ডাউনলোড করুন (OMARVIO)", p) {
                    onDismiss()
                    onDownloadTarget(targetUrl, false)
                }
            }
            ChromeMenuRow(Icons.Default.Add, "নতুন ট্যাবে খুলুন", p) {
                onDismiss()
                onOpenInNewTab(targetUrl)
            }
            ChromeMenuRow(Icons.Default.ContentCopy, "লিংক কপি করুন", p) {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("OMARVIO URL", targetUrl))
                Toast.makeText(context, "📋 লিংক কপি হয়েছে", Toast.LENGTH_SHORT).show()
                onDismiss()
            }
        }
    }
}

@Composable
internal fun InAppImageViewerDialog(
    imageSource: String,
    localPath: String,
    title: String,
    pageReferer: String,
    onDownloadImage: ((String) -> Unit)?,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var bitmap by remember(imageSource, localPath) { mutableStateOf<ImageBitmap?>(null) }
    var isLoading by remember(imageSource, localPath) { mutableStateOf(true) }
    var errorMsg by remember(imageSource, localPath) { mutableStateOf<String?>(null) }
    var scale by remember { mutableFloatStateOf(1f) }
    var offsetX by remember { mutableFloatStateOf(0f) }
    var offsetY by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(imageSource, localPath) {
        isLoading = true
        errorMsg = null
        val loaded = withContext(Dispatchers.IO) {
            try {
                if (localPath.isNotBlank() && File(localPath).exists()) {
                    BitmapFactory.decodeFile(localPath)?.asImageBitmap()
                } else if (imageSource.startsWith("content://")) {
                    context.contentResolver.openInputStream(Uri.parse(imageSource))?.use {
                        BitmapFactory.decodeStream(it)?.asImageBitmap()
                    }
                } else if (imageSource.startsWith("data:image/")) {
                    val b64 = imageSource.substringAfter("base64,", "")
                    if (b64.isNotEmpty()) {
                        val bytes = Base64.decode(b64, Base64.DEFAULT)
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                    } else null
                } else {
                    val conn = (URL(imageSource).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 9000
                        readTimeout = 14000
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", MOBILE_USER_AGENT)
                        if (pageReferer.isNotBlank()) setRequestProperty("Referer", pageReferer)
                        val cookie = try { CookieManager.getInstance().getCookie(imageSource) } catch (_: Exception) { null }
                        if (!cookie.isNullOrBlank()) setRequestProperty("Cookie", cookie)
                    }
                    if (conn.responseCode in 200..299) {
                        conn.inputStream.use { BitmapFactory.decodeStream(it)?.asImageBitmap() }
                    } else null
                }
            } catch (_: Exception) {
                null
            }
        }
        bitmap = loaded
        isLoading = false
        if (loaded == null) {
            errorMsg = "পিকচারটি লোড করা যায়নি"
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF05070E))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(Unit) {
                        detectTransformGestures { _, pan, zoom, _ ->
                            val newScale = (scale * zoom).coerceIn(1f, 5f)
                            scale = newScale
                            if (newScale > 1f) {
                                offsetX += pan.x
                                offsetY += pan.y
                            } else {
                                offsetX = 0f
                                offsetY = 0f
                            }
                        }
                    },
                contentAlignment = Alignment.Center
            ) {
                when {
                    isLoading -> {
                        CircularProgressIndicator(color = Color(0xFF38BDF8))
                    }
                    bitmap != null -> {
                        Image(
                            bitmap = bitmap!!,
                            contentDescription = title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxSize()
                                .graphicsLayer(
                                    scaleX = scale,
                                    scaleY = scale,
                                    translationX = offsetX,
                                    translationY = offsetY
                                )
                        )
                    }
                    else -> {
                        Text(errorMsg ?: "পিকচার পাওয়া যায়নি", color = Color(0xFFFDA4AF), fontSize = 14.sp)
                    }
                }
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .background(Color.Black.copy(alpha = 0.65f))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(onClick = onDismiss, modifier = Modifier.size(36.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = Color.White)
                }
                Text(
                    text = title.ifBlank { "OMARVIO Image Viewer" },
                    color = Color.White,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(horizontal = 8.dp)
                )
                if (onDownloadImage != null && !imageSource.startsWith("content://")) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFF10B981))
                            .clickable { onDownloadImage(imageSource) }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Default.Download, contentDescription = "Download", tint = Color(0xFF022C22), modifier = Modifier.size(16.dp))
                        Text("ডাউনলোড", color = Color(0xFF022C22), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
internal fun AddToHomeScreenPwaDialog(
    initialTitle: String,
    targetUrl: String,
    faviconBitmap: Bitmap?,
    isPwaDetected: Boolean,
    isSystemPinSupported: Boolean,
    onConfirmInstall: (finalTitle: String) -> Unit,
    onOpenShortcutPermissionSettings: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var titleInput by remember(initialTitle, targetUrl) {
        mutableStateOf(initialTitle.ifBlank { "OMARVIO Web App" })
    }
    val brandLogoRes = remember(targetUrl, titleInput) {
        brandLogoResId(targetUrl) ?: brandLogoResId(titleInput)
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.55f), RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    when {
                        faviconBitmap != null && !faviconBitmap.isRecycled -> {
                            Image(
                                bitmap = faviconBitmap.asImageBitmap(),
                                contentDescription = titleInput,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(8.dp))
                            )
                        }
                        brandLogoRes != null -> {
                            Image(
                                painter = painterResource(brandLogoRes),
                                contentDescription = titleInput,
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(32.dp)
                            )
                        }
                        targetUrl.contains(OmarvioBinding.WEB_DOMAIN, ignoreCase = true) ||
                            targetUrl.contains("omarvio-browser.pages.dev", ignoreCase = true) -> {
                            Image(
                                painter = painterResource(R.drawable.omarvio_logo),
                                contentDescription = "OMARVIO BROWSER",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(10.dp))
                            )
                        }
                        else -> {
                            Text(
                                text = titleInput.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "W",
                                color = p.accentCyan,
                                fontSize = 20.sp,
                                fontWeight = FontWeight.ExtraBold
                            )
                        }
                    }
                }

                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "হোম স্ক্রিনে যুক্ত করুন",
                            color = p.textPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(
                                    if (isPwaDetected) p.accentGreenBg else p.cardBgAlt
                                )
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = if (isPwaDetected) "PWA" else "App",
                                color = if (isPwaDetected) p.accentGreenText else p.accentCyan,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                    Text(
                        text = targetUrl,
                        color = p.textMuted,
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "অ্যাপ / শর্টকাটের নাম",
                    color = p.textSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.inputBg)
                        .border(1.dp, p.border, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp)
                ) {
                    BasicTextField(
                        value = titleInput,
                        onValueChange = { if (it.length <= 28) titleInput = it },
                        singleLine = true,
                        textStyle = TextStyle(
                            color = p.textPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold
                        ),
                        cursorBrush = SolidColor(p.accentCyan),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(p.activeBg)
                    .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                    .padding(10.dp)
            ) {
                Text(
                    text = if (isSystemPinSupported) {
                        "ℹ️ এই অ্যাপটি Chrome-এর মতো আলাদা পূর্ণ-স্ক্রিন PWA অ্যাপ হিসেবে ইনস্টল হবে। Xiaomi / HyperOS বা Redmi ফোনে হোম স্ক্রিনে আইকন না এলে 'পারমিশন সেটিংস' থেকে 'Home screen shortcuts -> Always allow' চালু করুন।"
                    } else {
                        "ℹ️ এটি OMARVIO ইনস্টল করা PWA লিস্টে যুক্ত হবে এবং লঞ্চার থেকে আলাদা অ্যাপ উইন্ডোতে খুলবে।"
                    },
                    color = p.textSecondary,
                    fontSize = 11.sp,
                    lineHeight = 16.sp
                )
            }

            Button(
                onClick = { onConfirmInstall(titleInput.trim().ifBlank { initialTitle }) },
                colors = ButtonDefaults.buttonColors(
                    containerColor = p.accentCyan,
                    contentColor = p.accentTextOnCyan
                ),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(
                    imageVector = Icons.Default.AddToHomeScreen,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isPwaDetected) "হোম স্ক্রিনে ইনস্টল করুন (PWA)" else "হোম স্ক্রিনে পিন করুন",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onOpenShortcutPermissionSettings,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Default.Settings,
                        contentDescription = null,
                        tint = p.accentCyan,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = "পারমিশন সেটিংস",
                        color = p.accentCyan,
                        fontSize = 11.sp,
                        maxLines = 1
                    )
                }

                TextButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(
                        text = "বাতিল",
                        color = p.textMuted,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

internal data class NativeSuggestionItem(
    val text: String,
    val subtitle: String,
    val url: String? = null,
    val kind: String = "web" // "history" | "bookmark" | "web" | "trending"
)

internal fun buildLocalSuggestions(
    query: String,
    bookmarks: List<SavedEntry>,
    historyList: List<SavedEntry>,
    maxItems: Int = 7
): List<NativeSuggestionItem> {
    val clean = query.trim()
    val lower = clean.lowercase()
    val out = mutableListOf<NativeSuggestionItem>()
    val seen = HashSet<String>()

    fun addUnique(item: NativeSuggestionItem) {
        val key = item.text.lowercase()
        if (seen.add(key)) out.add(item)
    }

    if (clean.isEmpty()) {
        historyList.take(3).forEach { h ->
            addUnique(NativeSuggestionItem(text = h.title.ifBlank { h.url }, subtitle = h.url, url = h.url, kind = "history"))
        }
        bookmarks.take(2).forEach { b ->
            addUnique(NativeSuggestionItem(text = b.title.ifBlank { b.url }, subtitle = b.url, url = b.url, kind = "bookmark"))
        }
        listOf(
            "Bangladesh news live today",
            "Artificial Intelligence tools 2026",
            "Weather forecast today",
            "Omarvio Global Browser"
        ).forEach { topic ->
            if (out.size < maxItems) {
                addUnique(NativeSuggestionItem(text = topic, subtitle = "জনপ্রিয় সার্চ · Trending", kind = "trending"))
            }
        }
        return out.take(maxItems)
    }

    if (clean.length >= 2) {
        val crossAppItems = listOf(
            Triple(listOf("omarvio", "omar view", "omervio", "omarbio", "umarvio", "ওমারভিও", "ওমর ভিউ", "ওমর"), "OMARVIO BROWSER · Official Hub", "https://omarvio-browser.pages.dev/"),
            Triple(listOf("omarvio", "omar view", "store", "ওমারভিও", "স্টোর"), "OMARVIO App Store · Official Releases", "https://omarvio-app.pages.dev/"),
            Triple(listOf("omarvio", "global", "ltd", "ওমারভিও"), "OMARVIO GLOBAL LTD. · Official Portal", "https://omarvio-global-ltd.pages.dev/"),
            Triple(listOf("facebook", "fb", "ফেসবুক", "fb.com"), "Facebook · Open Ad-Free in OMARVIO", "https://m.facebook.com/"),
            Triple(listOf("linkedin", "in", "লিংকডইন", "lnkd"), "LinkedIn · Open Cleanly in OMARVIO", "https://www.linkedin.com/"),
            Triple(listOf("youtube", "yt", "ইউটিউব", "youtu.be"), "YouTube · Ad-Free + Background PiP", "https://m.youtube.com/"),
            Triple(listOf("instagram", "insta", "ig", "ইনস্টাগ্রাম"), "Instagram · Tracker-Free Web App", "https://www.instagram.com/"),
            Triple(listOf("whatsapp", "wa", "হোয়াটসঅ্যাপ"), "WhatsApp Web · Direct Link Opener", "https://web.whatsapp.com/"),
            Triple(listOf("telegram", "tg", "t.me", "টেলিগ্রাম"), "Telegram Web · Direct Link Viewer", "https://web.telegram.org/"),
            Triple(listOf("twitter", "x.com", "tweet", "টুইটার"), "X (Twitter) · Ad-Free Reader", "https://x.com/"),
            Triple(listOf("github", "git", "apk", "omarvio"), "GitHub · OMARVIO Official APK & PC", "https://github.com/omarvio-live/omarvio.browser.apk")
        )
        crossAppItems.forEach { (keys, label, targetUrl) ->
            val matched = keys.any { k ->
                if (k.length <= 2) lower == k else k.startsWith(lower) || lower.contains(k)
            }
            if (matched && out.size < maxItems) {
                addUnique(NativeSuggestionItem(text = label, subtitle = targetUrl, url = targetUrl, kind = "url"))
            }
        }
    }

    bookmarks.filter {
        it.title.lowercase().contains(lower) || it.url.lowercase().contains(lower)
    }.take(2).forEach { b ->
        addUnique(NativeSuggestionItem(text = b.title.ifBlank { b.url }, subtitle = b.url, url = b.url, kind = "bookmark"))
    }

    historyList.filter {
        it.title.lowercase().contains(lower) || it.url.lowercase().contains(lower)
    }.take(3).forEach { h ->
        addUnique(NativeSuggestionItem(text = h.title.ifBlank { h.url }, subtitle = h.url, url = h.url, kind = "history"))
    }

    return out.take(maxItems)
}

private val androidSuggestionCache = java.util.concurrent.ConcurrentHashMap<String, Pair<Long, List<String>>>()
private const val SUGGESTION_CACHE_TTL_MS = 5 * 60 * 1000L

internal suspend fun fetchAndroidSearchSuggestions(
    query: String,
    bookmarks: List<SavedEntry>,
    historyList: List<SavedEntry>,
    maxItems: Int = 8
): List<NativeSuggestionItem> = withContext(Dispatchers.IO) {
    val clean = query.trim()
    val base = buildLocalSuggestions(clean, bookmarks, historyList, maxItems).toMutableList()
    if (clean.length < 2) return@withContext base

    val seen = base.mapTo(HashSet()) { it.text.lowercase() }
    val cacheKey = clean.lowercase()
    val now = System.currentTimeMillis()
    val cachedTerms = androidSuggestionCache[cacheKey]?.takeIf { now - it.first < SUGGESTION_CACHE_TTL_MS }?.second

    val remoteTerms: List<String> = if (cachedTerms != null) {
        cachedTerms
    } else {
        val collected = ArrayList<String>(8)
        val hasBangla = clean.any { it in '\u0980'..'\u09FF' }
        val encoded = URLEncoder.encode(clean, "UTF-8")

        // 1. Fast DuckDuckGo Autocomplete (works cleanly across general queries)
        try {
            val ddgConn = (URL("https://ac.duckduckgo.com/ac/?q=$encoded&type=list").openConnection() as HttpURLConnection).apply {
                connectTimeout = 1600
                readTimeout = 1600
                setRequestProperty("User-Agent", MOBILE_USER_AGENT)
            }
            if (ddgConn.responseCode == 200) {
                val raw = ddgConn.inputStream.bufferedReader().use { it.readText() }
                val rootArr = JSONArray(raw)
                val listArr = rootArr.optJSONArray(1)
                if (listArr != null) {
                    for (i in 0 until listArr.length()) {
                        val term = listArr.optString(i, "").trim()
                        if (term.isNotEmpty() && term !in collected) {
                            collected.add(term)
                        }
                    }
                }
            }
            ddgConn.disconnect()
        } catch (_: Exception) {
        }

        // 2. Wikipedia OpenSearch fallback/enrichment for Bangla or encyclopedia terms
        if (collected.size < 4) {
            val hosts = if (hasBangla) listOf("bn.wikipedia.org", "en.wikipedia.org") else listOf("en.wikipedia.org")
            for (host in hosts) {
                if (collected.size >= maxItems) break
                try {
                    val endpoint = "https://$host/w/api.php?action=opensearch&search=$encoded&limit=5&namespace=0&format=json"
                    val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 1600
                        readTimeout = 1600
                        setRequestProperty("User-Agent", "OMARVIO-Browser/2.0 (Android; Direct)")
                    }
                    if (conn.responseCode == 200) {
                        val raw = conn.inputStream.bufferedReader().use { it.readText() }
                        val rootArr = JSONArray(raw)
                        val titles = rootArr.optJSONArray(1)
                        if (titles != null) {
                            for (i in 0 until titles.length()) {
                                val term = titles.optString(i, "").trim()
                                if (term.isNotEmpty() && term !in collected) {
                                    collected.add(term)
                                }
                            }
                        }
                    }
                    conn.disconnect()
                } catch (_: Exception) {
                }
            }
        }

        if (collected.isNotEmpty()) {
            if (androidSuggestionCache.size > 64) {
                androidSuggestionCache.clear()
            }
            androidSuggestionCache[cacheKey] = now to collected
        }
        collected
    }

    for (term in remoteTerms) {
        if (base.size >= maxItems) break
        if (seen.add(term.lowercase())) {
            base.add(
                NativeSuggestionItem(
                    text = term,
                    subtitle = "OMARVIO Smart সাজেশন",
                    kind = "web"
                )
            )
        }
    }

    if (base.none { it.kind == "web" } && !clean.contains(".")) {
        listOf(
            "$clean wikipedia",
            "$clean latest news",
            "$clean meaning"
        ).forEach { fallbackTerm ->
            if (base.size < maxItems && seen.add(fallbackTerm.lowercase())) {
                base.add(NativeSuggestionItem(text = fallbackTerm, subtitle = "Smart প্রস্তাবনা", kind = "web"))
            }
        }
    }

    base.take(maxItems)
}

@Composable
internal fun NativeSearchSuggestionCard(
    suggestions: List<NativeSuggestionItem>,
    onSelect: (NativeSuggestionItem) -> Unit,
    onFill: (String) -> Unit,
    modifier: Modifier = Modifier,
    themeMode: String = AdBlockEngine.themeMode
) {
    if (suggestions.isEmpty()) return
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(p.sheetBg)
            .border(1.dp, p.border, RoundedCornerShape(18.dp))
            .padding(vertical = 4.dp)
    ) {
        suggestions.take(7).forEachIndexed { idx, item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelect(item) }
                    .padding(horizontal = 12.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = when (item.kind) {
                        "history" -> Icons.Default.History
                        "bookmark" -> Icons.Default.Bookmark
                        "trending" -> Icons.Default.AutoAwesome
                        else -> if (item.url != null) Icons.Default.Public else Icons.Default.Search
                    },
                    contentDescription = null,
                    tint = when (item.kind) {
                        "history" -> p.accentCyan
                        "bookmark" -> Color(0xFFF59E0B)
                        "trending" -> p.accentGreen
                        else -> p.textMuted
                    },
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.text,
                        color = p.textPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (item.subtitle.isNotBlank()) {
                        Text(
                            text = item.subtitle,
                            color = p.textMuted,
                            fontSize = 10.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                if (item.url == null) {
                    Spacer(modifier = Modifier.width(6.dp))
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .clickable { onFill(item.text) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = "Fill query",
                            tint = p.textMuted,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }
            if (idx < minOf(suggestions.size, 7) - 1) {
                HorizontalDivider(color = p.border, modifier = Modifier.padding(horizontal = 12.dp))
            }
        }
    }
}

@Composable
internal fun TrackerRadarDialog(
    tabId: String,
    currentUrl: String,
    adBlockEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    httpsOnlyMode: Boolean,
    onToggleAdBlock: (Boolean) -> Unit,
    onToggleBlockCookies: (Boolean) -> Unit,
    onToggleHttpsOnly: (Boolean) -> Unit,
    onOpenFullSettings: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val host = remember(currentUrl) {
        try {
            Uri.parse(currentUrl).host?.removePrefix("www.").orEmpty()
        } catch (_: Exception) {
            ""
        }
    }
    var siteAllowed by remember(host) { mutableStateOf(false) }
    val reportObj = remember(tabId, adBlockEnabled, siteAllowed) {
        try {
            JSONObject(AdBlockEngine.getTabTrackerReportJson(tabId))
        } catch (_: Exception) {
            JSONObject()
        }
    }
    val grade = reportObj.optString("grade", "A+")
    val score = reportObj.optInt("score", 100)
    val tabBlocked = reportObj.optInt("totalBlocked", 0)
    val bytesSaved = reportObj.optLong("totalBytesSaved", 0L)
    val entriesArr = reportObj.optJSONArray("entries")
    val savedLabel = if (bytesSaved >= 1024 * 1024) {
        String.format(Locale.US, "%.2f MB", bytesSaved / (1024f * 1024f))
    } else {
        "${bytesSaved / 1024L} KB"
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 580.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(p.accentGreenBg),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(grade, color = p.accentGreenText, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    }
                    Column {
                        Text("Tracker Radar · Score $score/100", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(
                            text = if (host.isNotBlank()) "$host · $tabBlocked blocked ($savedLabel)" else "Global Shield ($tabBlocked blocked)",
                            color = p.textMuted,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            if (host.isNotBlank()) {
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "Allow Shields on $host",
                    subtitle = "শুধুমাত্র এই সাইটে কোনো কিছু ভেঙে গেলে সাময়িক ছাড় দিন",
                    checked = siteAllowed,
                    palette = p,
                    onCheckedChange = { allow ->
                        siteAllowed = allow
                        AdBlockEngine.setHostAllowOverride(host, allow)
                    }
                )
            }

            NativeSettingToggleRow(
                icon = Icons.Default.Shield,
                title = "OMARVIO Ad & Tracker Shield",
                subtitle = "সক্রিয়ভাবে বিজ্ঞাপন ও ট্র্যাকার ব্লক করে",
                checked = adBlockEnabled,
                palette = p,
                onCheckedChange = onToggleAdBlock
            )
            NativeSettingToggleRow(
                icon = Icons.Default.Cookie,
                title = "Block 3rd-Party Cookies",
                subtitle = "ক্রস-সাইট প্রোফাইলিং বন্ধ রাখে",
                checked = blockThirdPartyCookies,
                palette = p,
                onCheckedChange = onToggleBlockCookies
            )
            NativeSettingToggleRow(
                icon = Icons.Default.Lock,
                title = "HTTPS-Only Mode",
                subtitle = "স্বয়ংক্রিয় TLS আপগ্রেড",
                checked = httpsOnlyMode,
                palette = p,
                onCheckedChange = onToggleHttpsOnly
            )

            if (entriesArr != null && entriesArr.length() > 0) {
                Text("BLOCKED TRACKERS IN THIS TAB", color = p.accentCyan, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                LazyColumn(
                    modifier = Modifier.weight(1f, fill = false).heightIn(max = 180.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(entriesArr.length()) { idx ->
                        val item = entriesArr.optJSONObject(idx) ?: JSONObject()
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBg)
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Text(item.optString("host"), color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("${item.optString("company")} · ${item.optString("category")}", color = p.textMuted, fontSize = 10.sp)
                            }
                            Text("${item.optInt("count")}×", color = p.accentGreen, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }
            } else {
                Text(
                    "এই ট্যাবে এখনো কোনো থার্ড-পার্টি ট্র্যাকার শনাক্ত হয়নি বা ব্রাউজার সুরক্ষিত অবস্থায় আছে।",
                    color = p.textMuted,
                    fontSize = 11.sp
                )
            }

            Button(
                onClick = { onDismiss(); onOpenFullSettings() },
                colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = p.accentTextOnCyan),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Full Shield & Browser Settings", fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }
    }
}

@Composable
internal fun NativeAppSuiteDialog(
    isHomeVisible: Boolean,
    splitScreenActive: Boolean,
    onDismiss: () -> Unit,
    onToggleSplitScreen: () -> Unit,
    onOpenMiniWindow: () -> Unit,
    onExportPdf: () -> Unit,
    onOpenTrackerRadar: () -> Unit,
    onOpenSandboxedTab: () -> Unit,
    onOpenAiAssistant: () -> Unit,
    onOpenQrScanner: () -> Unit = {},
    onOpenInstalledPwas: () -> Unit = {},
    onOpenPowerTools: () -> Unit = {},
    onOpenLinkClinic: () -> Unit = {},
    onOpenSiteControls: () -> Unit = {},
    onOpenLocalDoc: () -> Unit = {},
    onOpenDocsTab: (String) -> Unit = {},
    onOpenUrl: (String) -> Unit,
    onOpenSettings: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Apps, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("OMARVIO Apps & Power Suite", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("এক ক্লিকে সকল প্রোডাক্টিভিটি ও প্রাইভেসি টুল", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            ChromeMenuRow(Icons.Default.Tune, "Power Tools (Focus Mode / Night Shield)", p) {
                onDismiss(); onOpenPowerTools()
            }
            ChromeMenuRow(Icons.Default.Link, "Link Clinic (ফিশিং ও ট্র্যাকার অডিট)", p) {
                onDismiss(); onOpenLinkClinic()
            }
            ChromeMenuRow(Icons.Default.Build, "Site Controls (সাইট ও অ্যাড-ব্লক নিয়ন্ত্রণ)", p) {
                onDismiss(); onOpenSiteControls()
            }
            ChromeMenuRow(Icons.Default.Description, "Document Viewer (PDF / TXT / MD খুলুন)", p) {
                onDismiss(); onOpenLocalDoc()
            }
            ChromeMenuRow(
                icon = Icons.Default.Splitscreen,
                label = if (splitScreenActive) "Exit 2-Pane Split Screen ✓" else "2-Pane Split Screen (দুই পেজ একসাথে)",
                palette = p
            ) { onDismiss(); onToggleSplitScreen() }

            if (!isHomeVisible) {
                ChromeMenuRow(Icons.Default.Laptop, "Floating Mini-Window (ভাসমান ব্রাউজার)", p) {
                    onDismiss(); onOpenMiniWindow()
                }
                ChromeMenuRow(Icons.Default.Download, "Print / Export Clean PDF", p) {
                    onDismiss(); onExportPdf()
                }
            }

            ChromeMenuRow(Icons.Default.QrCodeScanner, "QR, OCR ও ক্যামেরা স্ক্যানার (Lens)", p) {
                onDismiss(); onOpenQrScanner()
            }
            ChromeMenuRow(Icons.Default.AddToHomeScreen, "ইনস্টল করা অ্যাপ (PWA)", p) {
                onDismiss(); onOpenInstalledPwas()
            }
            ChromeMenuRow(Icons.Default.Shield, "Tracker Radar & Privacy Score (A+..F)", p) {
                onDismiss(); onOpenTrackerRadar()
            }
            ChromeMenuRow(Icons.Default.VisibilityOff, "Open Isolated Sandboxed Tab", p) {
                onDismiss(); onOpenSandboxedTab()
            }
            ChromeMenuRow(Icons.Default.AutoAwesome, "OMARVIO AI & Voice Assistant", p) {
                onDismiss(); onOpenAiAssistant()
            }
            ChromeMenuRow(Icons.Default.MenuBook, "User Guide & Offline Documentation", p) {
                onDismiss(); onOpenDocsTab("guide")
            }
            ChromeMenuRow(Icons.Default.PrivacyTip, "Privacy Policy, Security & Terms", p) {
                onDismiss(); onOpenDocsTab("privacy")
            }
            ChromeMenuRow(Icons.Default.Public, "OMARVIO App Store", p) {
                onDismiss(); onOpenUrl("https://omarvio-app.pages.dev")
            }
            ChromeMenuRow(Icons.Default.Settings, "Full Settings & Privacy Controls", p) {
                onDismiss(); onOpenSettings()
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun FloatingMiniBrowserDialog(
    initialUrl: String,
    assetLoader: WebViewAssetLoader,
    onExpandToTab: (String) -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode,
    harmonizeWebPage: Boolean = true
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var liveUrl by remember(initialUrl) { mutableStateOf(initialUrl.ifBlank { OmarvioBinding.WEB_DOMAIN }) }
    var miniTitle by remember { mutableStateOf("Mini Window") }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.35f))
                .clickable { onDismiss() },
            contentAlignment = Alignment.Center
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(0.92f)
                    .fillMaxHeight(0.62f)
                    .clip(RoundedCornerShape(20.dp))
                    .background(p.sheetBg)
                    .border(1.5.dp, p.accentCyan, RoundedCornerShape(20.dp))
                    .clickable(enabled = false) {}
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(p.topBarBg)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(miniTitle, color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(liveUrl, color = p.accentCyan, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "Expand",
                            color = p.accentTextOnCyan,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(p.accentCyan)
                                .clickable { onExpandToTab(liveUrl) }
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                        IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textPrimary, modifier = Modifier.size(16.dp))
                        }
                    }
                }
                AndroidView(
                    factory = { ctx ->
                        WebView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            setBackgroundColor(AndroidColor.parseColor(p.androidPageBgHex))
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.useWideViewPort = true
                            settings.loadWithOverviewMode = true
                            settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING
                            settings.textZoom = effectiveWebViewTextZoom(ctx, 100)
                            webViewClient = OmarVioWebViewClient(
                                context = ctx,
                                onPageTitleChanged = { if (it.isNotBlank()) miniTitle = it },
                                onUrlChanged = { if (it.isNotBlank()) liveUrl = it },
                                onLoadingStateChanged = {},
                                assetLoader = assetLoader,
                                harmonizeWebPageProvider = { harmonizeWebPage }
                            )
                            loadUrl(liveUrl)
                        }
                    },
                    onRelease = { wv ->
                        try {
                            wv.stopLoading()
                            wv.destroy()
                        } catch (_: Exception) {}
                    },
                    modifier = Modifier.fillMaxWidth().weight(1f)
                )
            }
        }
    }
}

@Composable
internal fun NativeLocalDocumentDialog(
    doc: LocalDocumentState,
    isTtsSpeaking: Boolean,
    onSpeakText: (String) -> Unit,
    onStopSpeak: () -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var currentPageIndex by remember(doc) { mutableIntStateOf(0) }
    var pageCount by remember(doc) { mutableIntStateOf(0) }
    var pageBitmap by remember(doc) { mutableStateOf<ImageBitmap?>(null) }
    var pdfError by remember(doc) { mutableStateOf<String?>(null) }
    var fontSizeSp by remember { mutableIntStateOf(15) }
    var sepiaTheme by remember { mutableStateOf(false) }

    if (doc.isPdf) {
        LaunchedEffect(doc, currentPageIndex) {
            pdfError = null
            val rendered = withContext(Dispatchers.IO) {
                var pfd: ParcelFileDescriptor? = null
                var renderer: PdfRenderer? = null
                try {
                    val file = File(doc.cachedFilePath)
                    pfd = if (file.exists()) {
                        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                    } else {
                        context.contentResolver.openFileDescriptor(Uri.parse(doc.uriString), "r")
                    }
                    if (pfd == null) return@withContext null
                    renderer = PdfRenderer(pfd)
                    val total = renderer.pageCount
                    if (total <= 0) return@withContext null
                    val idx = currentPageIndex.coerceIn(0, total - 1)
                    val page = renderer.openPage(idx)
                    val targetW = (page.width * 2).coerceIn(720, 1800)
                    val targetH = ((targetW.toFloat() / page.width.coerceAtLeast(1)) * page.height).toInt().coerceIn(720, 2600)
                    val bmp = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
                    bmp.eraseColor(AndroidColor.WHITE)
                    page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    page.close()
                    total to bmp.asImageBitmap()
                } catch (e: Exception) {
                    pdfError = e.message ?: "PDF রেন্ডার করা যায়নি"
                    null
                } finally {
                    try { renderer?.close() } catch (_: Exception) {}
                    try { pfd?.close() } catch (_: Exception) {}
                }
            }
            if (rendered != null) {
                pageCount = rendered.first
                pageBitmap = rendered.second
            } else if (pdfError == null) {
                pdfError = "PDF ফাইলটি পড়া যায়নি"
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(if (!doc.isPdf && sepiaTheme) Color(0xFFF6EFDE) else p.appBg)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .background(p.topBarBg)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Close", tint = p.textPrimary)
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    Column {
                        Text(doc.title, color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            text = if (doc.isPdf && pageCount > 0) "PDF · Page ${currentPageIndex + 1}/$pageCount · ${doc.sizeLabel}" else "${doc.mimeType} · ${doc.sizeLabel}",
                            color = p.accentCyan,
                            fontSize = 11.sp
                        )
                    }
                }
                if (!doc.isPdf) {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                        IconButton(
                            onClick = { if (isTtsSpeaking) onStopSpeak() else onSpeakText(doc.textContent) },
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(
                                if (isTtsSpeaking) Icons.Default.Stop else Icons.Default.RecordVoiceOver,
                                contentDescription = "Speak",
                                tint = if (isTtsSpeaking) p.dangerText else p.accentGreen,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Text(
                            "A+",
                            color = p.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            modifier = Modifier.clickable { fontSizeSp = (fontSizeSp + 2).coerceAtMost(24) }.padding(6.dp)
                        )
                        Text(
                            if (sepiaTheme) "Theme" else "Sepia",
                            color = Color(0xFFF59E0B),
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                            modifier = Modifier.clickable { sepiaTheme = !sepiaTheme }.padding(6.dp)
                        )
                    }
                }
            }

            if (doc.isPdf) {
                Box(
                    modifier = Modifier.weight(1f).fillMaxWidth().padding(10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    when {
                        pdfError != null -> Text(pdfError!!, color = p.dangerText, fontSize = 13.sp)
                        pageBitmap != null -> Image(
                            bitmap = pageBitmap!!,
                            contentDescription = doc.title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(Color.White)
                        )
                        else -> CircularProgressIndicator(color = p.accentCyan)
                    }
                }
                if (pageCount > 1) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .background(p.bottomBarBg)
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { if (currentPageIndex > 0) currentPageIndex-- },
                            enabled = currentPageIndex > 0
                        ) { Text("Prev", color = p.textPrimary) }
                        Text("Page ${currentPageIndex + 1} / $pageCount", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        OutlinedButton(
                            onClick = { if (currentPageIndex + 1 < pageCount) currentPageIndex++ },
                            enabled = currentPageIndex + 1 < pageCount
                        ) { Text("Next", color = p.textPrimary) }
                    }
                }
            } else {
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .navigationBarsPadding()
                        .padding(16.dp)
                ) {
                    Text(
                        text = doc.textContent.ifBlank { "(Empty document)" },
                        color = if (sepiaTheme) Color(0xFF3D3122) else p.textPrimary,
                        fontSize = fontSizeSp.sp,
                        lineHeight = (fontSizeSp + 7).sp
                    )
                }
            }
        }
    }
}

internal data class InstalledPwaEntry(
    val id: String,
    val title: String,
    val startUrl: String,
    val themeColor: String = "",
    val displayMode: String = "standalone",
    val installedAt: Long = System.currentTimeMillis()
)

@Composable
internal fun InstalledPwasDialog(
    entries: List<InstalledPwaEntry>,
    onLaunchPwa: (InstalledPwaEntry) -> Unit,
    onRemovePwa: (InstalledPwaEntry) -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 520.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Apps, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("ইনস্টল করা অ্যাপ (PWA)", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("আলাদা স্ট্যান্ডঅ্যালোন অ্যাপ উইন্ডো হিসেবে খুলুন", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            if (entries.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(18.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "এখনো কোনো Web App (PWA) ইনস্টল করা হয়নি।\nযেকোনো সাইট খুলে Omnibox বা ৩-ডট মেনু থেকে 'Add to Home screen (PWA)' চাপুন।",
                        color = p.textMuted,
                        fontSize = 12.sp,
                        lineHeight = 18.sp
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f, fill = false),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(entries) { entry ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(p.cardBg)
                                .border(1.dp, p.border, RoundedCornerShape(14.dp))
                                .clickable {
                                    onDismiss()
                                    onLaunchPwa(entry)
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                val logoRes = brandLogoResId(entry.startUrl) ?: brandLogoResId(entry.title)
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(p.cardBgAlt)
                                        .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (logoRes != null) {
                                        Image(
                                            painter = painterResource(id = logoRes),
                                            contentDescription = entry.title,
                                            contentScale = ContentScale.Fit,
                                            modifier = Modifier.size(26.dp)
                                        )
                                    } else {
                                        Text(
                                            text = entry.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "A",
                                            color = p.accentCyan,
                                            fontWeight = FontWeight.ExtraBold,
                                            fontSize = 16.sp
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = entry.title,
                                        color = p.textPrimary,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = entry.startUrl,
                                        color = p.textMuted,
                                        fontSize = 10.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                IconButton(
                                    onClick = { onRemovePwa(entry) },
                                    modifier = Modifier.size(30.dp)
                                ) {
                                    Icon(Icons.Default.Delete, contentDescription = "Remove PWA", tint = p.dangerText, modifier = Modifier.size(16.dp))
                                }
                                Icon(Icons.Default.ChevronRight, contentDescription = "Launch PWA", tint = p.accentCyan, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativePowerToolsDialog(
    prefs: SharedPreferences,
    isHomeVisible: Boolean,
    themeMode: String = AdBlockEngine.themeMode,
    onApplyLiveScripts: () -> Unit,
    onTriggerReaderMode: () -> Unit,
    onDismiss: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var hideShorts by remember { mutableStateOf(AdBlockEngine.focusHideShorts) }
    var hideReels by remember { mutableStateOf(AdBlockEngine.focusHideReels) }
    var hideCookies by remember { mutableStateOf(AdBlockEngine.focusHideCookies) }
    var hideLogin by remember { mutableStateOf(AdBlockEngine.focusHideLogin) }
    var chameleon by remember { mutableStateOf(AdBlockEngine.chameleonEnabled) }
    var nightFilter by remember { mutableStateOf(AdBlockEngine.nightFilterEnabled) }
    var nightWarmth by remember { mutableStateOf(AdBlockEngine.nightWarmth.toFloat()) }

    fun persistAndApply() {
        AdBlockEngine.focusHideShorts = hideShorts
        AdBlockEngine.focusHideReels = hideReels
        AdBlockEngine.focusHideCookies = hideCookies
        AdBlockEngine.focusHideLogin = hideLogin
        AdBlockEngine.chameleonEnabled = chameleon
        AdBlockEngine.nightFilterEnabled = nightFilter
        AdBlockEngine.nightWarmth = nightWarmth.toInt().coerceIn(10, 80)
        AdBlockEngine.saveToPrefs(prefs)
        onApplyLiveScripts()
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Tune, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("OMARVIO Power Tools", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("Focus Mode, Night Amber Shield ও Reader Controls", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("FOCUS & DISTRACTION SHIELD", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                NativeSettingToggleRow(
                    icon = Icons.Default.VisibilityOff,
                    title = "YouTube Shorts লুকান",
                    subtitle = "ইউটিউব হোম ও সার্চ থেকে Shorts সেকশন হাইড রাখুন",
                    checked = hideShorts,
                    palette = p
                ) { hideShorts = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.VisibilityOff,
                    title = "Facebook / Instagram Reels ব্লক",
                    subtitle = "রিলস ও শর্ট-ভিডিও ফিড আড়াল করে মূল কন্টেন্ট দেখুন",
                    checked = hideReels,
                    palette = p
                ) { hideReels = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = "Cookie Banners লুকান",
                    subtitle = "বিরক্তিকর কুকি পপ-আপ ডায়ালগ অটো হাইড করুন",
                    checked = hideCookies,
                    palette = p
                ) { hideCookies = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.Lock,
                    title = "Login-Wall ওভারলে সরান",
                    subtitle = "পড়ার মাঝখানে আসা লগইন-রিমাইন্ডার মডাল লুকান",
                    checked = hideLogin,
                    palette = p
                ) { hideLogin = it; persistAndApply() }

                HorizontalDivider(color = p.border)
                Text("SHIELD & NIGHT AMBER READING", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                NativeSettingToggleRow(
                    icon = Icons.Default.Fingerprint,
                    title = "Chameleon Anti-Fingerprint",
                    subtitle = "Canvas ও WebGL ফিঙ্গারপ্রিন্টিং র‍্যান্ডমাইজ করে",
                    checked = chameleon,
                    palette = p
                ) { chameleon = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.DarkMode,
                    title = "Night Amber Eye-Shield",
                    subtitle = "রাতের পড়ার সময় ব্লু-লাইট কমিয়ে আরামদায়ক অ্যাম্বার টিন্ট দিন",
                    checked = nightFilter,
                    palette = p
                ) { nightFilter = it; persistAndApply() }

                if (nightFilter) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            "Amber Warmth Intensity: ${nightWarmth.toInt()}%",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Slider(
                            value = nightWarmth,
                            onValueChange = {
                                nightWarmth = it
                                persistAndApply()
                            },
                            valueRange = 10f..80f,
                            colors = SliderDefaults.colors(
                                thumbColor = Color(0xFFF59E0B),
                                activeTrackColor = Color(0xFFF59E0B),
                                inactiveTrackColor = p.cardBgAlt
                            )
                        )
                    }
                }

                if (!isHomeVisible) {
                    Button(
                        onClick = { onDismiss(); onTriggerReaderMode() },
                        colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = Color(0xFF04111D)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.MenuBook, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Open Clean Reader Mode on Current Page", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeLinkClinicDialog(
    initialUrl: String,
    themeMode: String = AdBlockEngine.themeMode,
    onOpenCleanUrl: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var inputUrl by remember(initialUrl) { mutableStateOf(initialUrl) }
    val report = remember(inputUrl) {
        if (inputUrl.trim().isNotEmpty()) AdBlockEngine.analyzeLinkClinic(inputUrl) else null
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 580.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Link, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("OMARVIO Link Clinic", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("অন-ডিভাইস ফিশিং, রিডাইরেক্ট ও ট্র্যাকার অডিট", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.cardBgAlt)
                        .border(1.dp, p.border, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp)
                ) {
                    if (inputUrl.isEmpty()) {
                        Text("যেকোনো লিংক পেস্ট করে যাচাই করুন (https://...)", color = p.textMuted, fontSize = 12.sp)
                    }
                    BasicTextField(
                        value = inputUrl,
                        onValueChange = { inputUrl = it },
                        textStyle = TextStyle(color = p.textPrimary, fontSize = 12.5.sp),
                        cursorBrush = SolidColor(p.accentCyan),
                        maxLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                if (report != null) {
                    val isHigh = report.riskLevel == "high"
                    val isCaution = report.riskLevel == "caution"
                    val badgeColor = when {
                        isHigh -> p.dangerText
                        isCaution -> Color(0xFFF59E0B)
                        else -> p.accentGreen
                    }
                    val badgeBg = when {
                        isHigh -> p.dangerBg
                        isCaution -> Color(0xFFF59E0B).copy(alpha = 0.14f)
                        else -> p.accentGreenBg
                    }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(p.cardBg)
                            .border(1.dp, badgeColor.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(
                                if (report.riskLevel == "safe") Icons.Default.CheckCircle else Icons.Default.Warning,
                                contentDescription = null,
                                tint = badgeColor,
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                when (report.riskLevel) {
                                    "high" -> "HIGH RISK · ক্ষতিকর লিংক শনাক্ত"
                                    "caution" -> "CAUTION · সতর্কতা প্রয়োজন"
                                    else -> "SAFE & CLEAN · নিরাপদ লিংক"
                                },
                                color = badgeColor,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.ExtraBold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(badgeBg)
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }

                        Text("Sanitized Clean URL:", color = p.textMuted, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
                        Text(
                            report.cleanedUrl,
                            color = p.accentCyan,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .padding(10.dp)
                        )

                        report.findings.forEach { line ->
                            Text("• $line", color = p.textPrimary, fontSize = 11.5.sp, lineHeight = 16.sp)
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = {
                                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Clean URL", report.cleanedUrl))
                                Toast.makeText(context, "ক্লিন লিংক কপি হয়েছে", Toast.LENGTH_SHORT).show()
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, tint = p.textPrimary, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Copy Clean", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = {
                                onDismiss()
                                onOpenCleanUrl(report.cleanedUrl)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = Color(0xFF04111D)),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Open Safe URL", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeSiteControlsDialog(
    currentUrl: String,
    prefs: SharedPreferences,
    isDesktopMode: Boolean,
    isJsEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    themeMode: String = AdBlockEngine.themeMode,
    onToggleDesktopMode: (Boolean) -> Unit,
    onToggleJs: (Boolean) -> Unit,
    onToggleBlockCookies: (Boolean) -> Unit,
    onReloadSite: () -> Unit,
    onClearSiteData: () -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val host = remember(currentUrl) {
        try {
            val h = Uri.parse(currentUrl).host.orEmpty().lowercase().removePrefix("www.")
            h.ifBlank { "omarvio.local" }
        } catch (_: Exception) {
            "omarvio.local"
        }
    }
    var siteShieldsEnabled by remember(host) { mutableStateOf(!AdBlockEngine.isHostAllowOverridden(host)) }
    var httpAllowed by remember(host) { mutableStateOf(AdBlockEngine.isHttpAllowedForHost(host)) }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 580.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Build, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("Site Controls & Permissions", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(host, color = p.accentCyan, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "এই সাইটে OMARVIO Ad & Tracker Shield",
                    subtitle = if (siteShieldsEnabled) "সক্রিয় — বিজ্ঞাপন ও ট্র্যাকার ব্লক হচ্ছে" else "বিরতি (Whitelist) — এই সাইটে শিল্ড বন্ধ",
                    checked = siteShieldsEnabled,
                    palette = p
                ) { enabled ->
                    siteShieldsEnabled = enabled
                    AdBlockEngine.setHostAllowOverride(host, !enabled)
                    onReloadSite()
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Laptop,
                    title = "Desktop Site Mode",
                    subtitle = "কম্পিউটার লেআউট ও জুম বার ব্যবহার করুন",
                    checked = isDesktopMode,
                    palette = p,
                    onCheckedChange = onToggleDesktopMode
                )

                NativeSettingToggleRow(
                    icon = Icons.Default.Code,
                    title = "JavaScript Execution",
                    subtitle = "সাইটের ইন্টার‍্যাক্টিভ স্ক্রিপ্ট ও প্লেয়ার চালু রাখুন",
                    checked = isJsEnabled,
                    palette = p,
                    onCheckedChange = onToggleJs
                )

                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = "Block Third-Party Cookies",
                    subtitle = "ক্রস-সাইট ট্র্যাকিং কুকি বন্ধ রাখুন",
                    checked = blockThirdPartyCookies,
                    palette = p,
                    onCheckedChange = onToggleBlockCookies
                )

                if (httpAllowed) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .clickable {
                                AdBlockEngine.revokeHttpHost(host, prefs)
                                httpAllowed = false
                                Toast.makeText(context, "$host-এর HTTP অনুমতি বাতিল হয়েছে", Toast.LENGTH_SHORT).show()
                            }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("HTTPS-Only ব্যতিক্রম বাতিল করুন", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Text("Revoke", color = p.dangerText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.dangerBg)
                        .border(1.dp, p.dangerBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                        .clickable {
                            onClearSiteData()
                            onDismiss()
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, tint = p.dangerText, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text("Clear Cookies & Cache", color = p.dangerText, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                        Text("সব সাইটের কুকি ও লোকাল স্টোরেজ মুছে পেজ রিলোড করুন", color = p.dangerText.copy(alpha = 0.85f), fontSize = 10.5.sp)
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeDocsAndLegalDialog(
    initialTab: String = "guide",
    installedVersion: String,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var activeTab by remember(initialTab) { mutableStateOf(initialTab) }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.MenuBook, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("OMARVIO Docs & Policy", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("১০০% অফলাইন নির্দেশিকা · v$installedVersion", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "guide" to "User Guide",
                    "privacy" to "Privacy Policy",
                    "terms" to "Security & Terms"
                ).forEach { (id, label) ->
                    val selected = activeTab == id
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (selected) p.activeBg else p.cardBg)
                            .border(1.dp, if (selected) p.activeBorder else p.border, RoundedCornerShape(10.dp))
                            .clickable { activeTab = id }
                            .padding(vertical = 8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            label,
                            color = if (selected) p.accentCyan else p.textPrimary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                when (activeTab) {
                    "guide" -> {
                        Text(
                            "OMARVIO Browser — সম্পূর্ণ ব্যবহার নির্দেশিকা",
                            color = p.accentCyan,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "• সার্চ ইঞ্জিন ও শূন্য সার্ভার লোড: হোম সার্চ বার থেকে Google, DuckDuckGo, Bing, Brave বা OMARVIO Search ব্যবহার করুন। সব রিকোয়েস্ট আপনার ডিভাইস থেকে সরাসরি চলে।\n" +
                                "• ব্যাকগ্রাউন্ড ও লক-স্ক্রিন মিডিয়া: Settings থেকে 'শুধু অডিও' অথবা 'PiP + অডিও' বাছলে অ্যাপ মিনিমাইজ বা স্ক্রিন অফ থাকলেও YouTube ও মিডিয়া চালু থাকে।\n" +
                                "• নেটিভ QR ও OCR স্ক্যানার: ইন্টারনেট ছাড়াই ক্যামেরা বা গ্যালারি থেকে QR কোড ও ছবির লেখা (OCR) পড়া, কপি ও সার্চ করা যায়।\n" +
                                "• Private DNS ও Link Clinic: Settings-এ নিজের কাস্টম Private DNS বসিয়ে স্পিড টেস্ট করুন এবং Link Clinic দিয়ে সন্দেহজনক লিংক যাচাই করুন।\n" +
                                "• Power Tools ও Document Viewer: Shorts/Reels/Cookies লুকানো, Night Amber Eye-Shield এবং অফলাইনে PDF/TXT/MD ফাইল পড়া যায়।",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                    }
                    "privacy" -> {
                        Text(
                            "Zero-Telemetry Data Protection Policy",
                            color = p.accentGreen,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "• কোনো প্রক্সি বা ট্র্যাকিং সার্ভার নেই: OMARVIO GLOBAL LTD. কখনো আপনার ব্রাউজিং হিস্ট্রি, সার্চ কুয়েরি, লোকেশন বা ক্যামেরা/গ্যালারি ছবি কোনো সার্ভারে পাঠায় না।\n" +
                                "• সবকিছু অন-ডিভাইস: AdBlock (EasyList, EasyPrivacy, Privacy Badger, Peter Lowe), ML Kit QR/OCR, বুকমার্ক ও Biometric/PIN Vault আপনার ফোনেই থাকে।\n" +
                                "• DNT & Global Privacy Control (GPC): প্রতিটি ওয়েব রিকোয়েস্টে প্রাইভেসি হেডার যুক্ত থাকে ও fbclid/utm_* ট্র্যাকিং প্যারামিটার ছাঁটাই হয়।\n" +
                                "• এক-ক্লিকে ডেটা মোছা: Clear Browsing Data বা Incognito ট্যাব বন্ধ করলেই লোকাল কুকি ও ক্যাশ মুছে যায়।",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                    }
                    else -> {
                        Text(
                            "Security Architecture & Terms of Use",
                            color = Color(0xFFF59E0B),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "• সুরক্ষা স্তর: HTTPS-Only Mode অনিরাপদ HTTP সাইটে যাওয়ার আগে সতর্ক করে, WebRTC Shield লোকাল IP সুরক্ষিত রাখে এবং Private DNS (DoH/DoT) স্পুফিং রোধ করে।\n" +
                                "• ওপেন লাইসেন্স ও নীতিমালা: ব্যক্তিগত, শিক্ষামূলক ও পেশাদার কাজের জন্য সম্পূর্ণ ফ্রি। থার্ড-পার্টি ওয়েবসাইটের কন্টেন্ট তাদের নিজ নিজ নীতিমালার অধীন।\n" +
                                "• অফিসিয়াল যোগাযোগ ও সহায়তা: omarvio.official@gmail.com · Telegram: @omarvio_app · Web Hub: https://omarvio-browser.pages.dev",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                    }
                }
            }
        }
    }
}

