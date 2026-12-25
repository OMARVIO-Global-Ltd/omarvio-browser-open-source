package com.omarvio.browser

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.util.Base64
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.Toast
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import com.omarvio.browser.OmarvioIcons as Icons
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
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
import kotlinx.coroutines.delay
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

data class LocalDocumentState(
    val title: String,
    val mimeType: String,
    val isPdf: Boolean,
    val uriString: String,
    val cachedFilePath: String,
    val textContent: String,
    val sizeLabel: String
)

internal fun isBanglaDeviceLocale(): Boolean =
    AppI18n.resolvedLanguageCode().equals("bn", ignoreCase = true)

internal fun resolvePreferredTranslateTargetLang(explicitLang: String = ""): String {
    val clean = explicitLang.trim().lowercase(Locale.ROOT)
    if (clean.isNotEmpty() && clean != "original") return clean
    val appLang = AppI18n.resolvedLanguageCode().trim().lowercase(Locale.ROOT)
    return when {
        appLang == "zh" -> "zh-CN"
        appLang.length in 2..3 && appLang != "und" -> appLang
        else -> "en"
    }
}

internal fun translateLangDisplayName(code: String): String = when (code.lowercase(Locale.ROOT)) {
    "bn" -> "বাংলা"
    "en" -> "English"
    "hi" -> "हिन्दी"
    "ar" -> "العربية"
    "ur" -> "اردو"
    "es" -> "Español"
    "fr" -> "Français"
    "pt" -> "Português"
    "de" -> "Deutsch"
    "id" -> "Indonesia"
    "tr" -> "Türkçe"
    "ru" -> "Русский"
    "zh", "zh-cn" -> "中文"
    "ja" -> "日本語"
    "ko" -> "한국어"
    else -> code.uppercase(Locale.ROOT)
}

internal fun selectionActionLabels(): Pair<String, String> = when (AppI18n.resolvedLanguageCode().lowercase(Locale.ROOT)) {
    "bn" -> "শুনুন" to "অনুবাদ"
    "hi" -> "सुनें" to "अनुवाद"
    "ar" -> "استماع" to "ترجمة"
    "ur" -> "سنیں" to "ترجمہ"
    "es" -> "Escuchar" to "Traducir"
    "fr" -> "Écouter" to "Traduire"
    "pt" -> "Ouvir" to "Traduzir"
    "de" -> "Vorlesen" to "Übersetzen"
    "id" -> "Dengarkan" to "Terjemahkan"
    "tr" -> "Dinle" to "Çevir"
    "ru" -> "Слушать" to "Перевести"
    "zh" -> "朗读" to "翻译"
    "ja" -> "読み上げ" to "翻訳"
    "ko" -> "듣기" to "번역"
    else -> "Listen" to "Translate"
}

internal fun translateTextViaGtx(text: String, targetLang: String): String? {
    if (text.isBlank() || targetLang == "original") return text
    val clipped = text.take(2400)
    val tlEnc = URLEncoder.encode(targetLang, "UTF-8")
    val qEnc = URLEncoder.encode(clipped, "UTF-8")
    val urlStr = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=$tlEnc&dt=t"
    var conn: HttpURLConnection? = null
    return try {
        conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            connectTimeout = 6000
            readTimeout = 7000
            requestMethod = "POST"
            doOutput = true
            setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", MOBILE_USER_AGENT)
        }
        conn.outputStream.use { os ->
            os.write("q=$qEnc".toByteArray(Charsets.UTF_8))
        }
        if (conn.responseCode == 200) {
            val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val segs = JSONArray(body).optJSONArray(0)
            val sb = StringBuilder()
            if (segs != null) {
                for (k in 0 until segs.length()) {
                    sb.append(segs.optJSONArray(k)?.optString(0).orEmpty())
                }
            }
            sb.toString().trim().ifEmpty { null }
        } else {
            conn.disconnect()
            conn = (URL("$urlStr&q=${URLEncoder.encode(clipped.take(1200), "UTF-8")}").openConnection() as HttpURLConnection).apply {
                connectTimeout = 6000
                readTimeout = 7000
                setRequestProperty("User-Agent", MOBILE_USER_AGENT)
            }
            if (conn.responseCode == 200) {
                val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                val segs = JSONArray(body).optJSONArray(0)
                val sb = StringBuilder()
                if (segs != null) {
                    for (k in 0 until segs.length()) {
                        sb.append(segs.optJSONArray(k)?.optString(0).orEmpty())
                    }
                }
                sb.toString().trim().ifEmpty { null }
            } else null
        }
    } catch (_: Exception) {
        null
    } finally {
        try { conn?.disconnect() } catch (_: Exception) {}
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

internal fun buildExtractivePageAnswer(prompt: String, pageText: String): String? {
    val cleanPage = pageText.replace(Regex("\\s+"), " ").trim()
    if (cleanPage.isEmpty()) return null
    val tokens = prompt.lowercase().split(Regex("[^\\p{L}\\p{N}]+")).filter { it.length >= 2 }
    val sentences = cleanPage.split(Regex("(?<=[.!?।])\\s+")).filter { it.trim().length > 15 }
    if (sentences.isEmpty()) return cleanPage.take(900)
    val ranked = sentences.map { s ->
        val sl = s.lowercase()
        val hits = tokens.count { tok -> sl.contains(tok) }
        s.trim() to hits
    }.sortedByDescending { it.second }
    val top = ranked.filter { it.second > 0 }.take(5).map { it.first }
        .ifEmpty { sentences.take(5).map { it.trim() } }
    return "পেজ থেকে সরাসরি প্রাপ্ত সারসংক্ষেপ:\n\n" + top.joinToString("\n• ", prefix = "• ").take(1800)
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
        s == "omarvio-store" || s == "app store" || s == "omarvio app store" || s.contains("omarvio-app.pages.dev") -> R.drawable.omarvio_app_store_icon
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
