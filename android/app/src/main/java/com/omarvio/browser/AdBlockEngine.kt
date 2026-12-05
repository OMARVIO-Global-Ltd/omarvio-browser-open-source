package com.omarvio.browser

import android.content.SharedPreferences
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * OMARVIO BROWSER - Native High-Speed Granular Ad & Tracker Blocking Engine
 * Mirrors the Web middleware's 6 toggleable block-lists, HTTPS-Only mode,
 * session HTTP bypass allow-list, and WhatsApp/Messenger redirect unwrapping.
 */
object AdBlockEngine {

    @Volatile
    var adBlockEnabled: Boolean = true

    @Volatile
    var easyListEnabled: Boolean = true

    @Volatile
    var easyPrivacyEnabled: Boolean = true

    @Volatile
    var privacyBadgerEnabled: Boolean = true

    @Volatile
    var peterLoweEnabled: Boolean = true

    @Volatile
    var malwarePhishingEnabled: Boolean = true

    @Volatile
    var annoyancesEnabled: Boolean = true

    @Volatile
    var stripTrackingParamsEnabled: Boolean = true

    @Volatile
    var httpsOnlyEnabled: Boolean = true

    @Volatile
    var doNotTrackEnabled: Boolean = true

    @Volatile
    var focusHideShorts: Boolean = true

    @Volatile
    var focusHideReels: Boolean = true

    @Volatile
    var focusHideCookies: Boolean = true

    @Volatile
    var focusHideLogin: Boolean = true

    @Volatile
    var chameleonEnabled: Boolean = true

    @Volatile
    var nightFilterEnabled: Boolean = false

    @Volatile
    var nightWarmth: Int = 35

    @Volatile
    var doHMode: String = "system"

    @Volatile
    var clipboardGuardEnabled: Boolean = true

    @Volatile
    var themeMode: String = "dark"

    @Volatile
    var stripReferrerEnabled: Boolean = true

    @Volatile
    var webrtcShieldEnabled: Boolean = true

    @Volatile
    var cookieRejecterEnabled: Boolean = true

    fun normalizeThemeMode(raw: String?): String = when (raw?.trim()?.lowercase()) {
        "light" -> "light"
        "oled" -> "oled"
        else -> "dark"
    }

    data class TrackerLogItem(
        val host: String,
        val company: String,
        val category: String,
        var count: Int = 0,
        var bytesSaved: Long = 0L
    )

    private val tabTrackerLogs = ConcurrentHashMap<String, ConcurrentHashMap<String, TrackerLogItem>>()
    private val hostAllowOverrides = ConcurrentHashMap.newKeySet<String>()

    @Volatile
    var currentPageHost: String = ""

    private const val PREF_HTTP_ALLOWED = "http_allowed_hosts_json"
    private const val PREF_DYNAMIC_RULES = "dynamic_filter_lists_json"
    private const val PREF_DYNAMIC_VERSION = "dynamic_filter_version"
    private const val PREF_DYNAMIC_SYNC_TS = "dynamic_filter_sync_ts"
    private const val DYNAMIC_SYNC_TTL_MS = 12L * 60L * 60L * 1000L
    private val FILTER_LISTS_STATIC_URL = "${OmarvioBinding.WEB_DOMAIN}/filter-lists.json"
    private val FILTER_LISTS_GITHUB_RAW_URL = OmarvioBinding.FILTER_LISTS_GITHUB_RAW_URL
    private val FILTER_LISTS_API_URL = "${OmarvioBinding.WEB_DOMAIN}/api/filter-lists"

    private val allowedHttpHosts = ConcurrentHashMap.newKeySet<String>()
    private val dynamicEasyList = ConcurrentHashMap.newKeySet<String>()
    private val dynamicEasyPrivacy = ConcurrentHashMap.newKeySet<String>()
    private val dynamicPrivacyBadger = ConcurrentHashMap.newKeySet<String>()
    private val dynamicPeterLowe = ConcurrentHashMap.newKeySet<String>()
    private val dynamicMalware = ConcurrentHashMap.newKeySet<String>()

    @Volatile
    var dynamicFilterVersion: String = "Built-in 2026"
    @Volatile
    var dynamicRuleCount: Int = 0

    val blockedCount = AtomicInteger(0)
    private val _blockedCountFlow = MutableStateFlow(0)
    val blockedCountFlow: StateFlow<Int> = _blockedCountFlow.asStateFlow()
    @Volatile
    private var lastBlockedEmitMs: Long = 0L

    private fun publishBlockedCountThrottled(newCount: Int) {
        val now = android.os.SystemClock.uptimeMillis()
        if (now - lastBlockedEmitMs >= 750L) {
            lastBlockedEmitMs = now
            _blockedCountFlow.value = newCount
        }
    }

    fun flushBlockedCountFlow() {
        lastBlockedEmitMs = android.os.SystemClock.uptimeMillis()
        _blockedCountFlow.value = blockedCount.get()
    }

    fun loadFromPrefs(prefs: SharedPreferences) {
        adBlockEnabled = prefs.getBoolean("ad_block_enabled", true)
        easyListEnabled = prefs.getBoolean("list_easylist", true)
        easyPrivacyEnabled = prefs.getBoolean("list_easyprivacy", true)
        privacyBadgerEnabled = prefs.getBoolean("list_privacy_badger", true)
        peterLoweEnabled = prefs.getBoolean("list_peter_lowe", true)
        malwarePhishingEnabled = prefs.getBoolean("list_malware_phishing", true)
        annoyancesEnabled = prefs.getBoolean("list_annoyances", true)
        httpsOnlyEnabled = prefs.getBoolean("https_only_enabled", true)
        doNotTrackEnabled = prefs.getBoolean("do_not_track_enabled", true)
        stripReferrerEnabled = prefs.getBoolean("strip_referrer_enabled", true)
        webrtcShieldEnabled = prefs.getBoolean("webrtc_shield_enabled", true)
        cookieRejecterEnabled = prefs.getBoolean("cookie_rejecter_enabled", true)
        chameleonEnabled = prefs.getBoolean("chameleon_enabled", true)
        focusHideShorts = prefs.getBoolean("focus_hide_shorts", true)
        focusHideReels = prefs.getBoolean("focus_hide_reels", true)
        focusHideCookies = prefs.getBoolean("focus_hide_cookies", true)
        focusHideLogin = prefs.getBoolean("focus_hide_login", true)
        nightFilterEnabled = prefs.getBoolean("night_filter_enabled", false)
        nightWarmth = prefs.getInt("night_warmth", 35).coerceIn(10, 80)
        doHMode = prefs.getString("doh_mode", "system") ?: "system"
        clipboardGuardEnabled = prefs.getBoolean("clipboard_guard_enabled", true)
        themeMode = normalizeThemeMode(prefs.getString("app_theme_mode", "dark"))
        stripTrackingParamsEnabled = adBlockEnabled && (privacyBadgerEnabled || easyPrivacyEnabled)

        allowedHttpHosts.clear()
        try {
            val arr = JSONArray(prefs.getString(PREF_HTTP_ALLOWED, "[]") ?: "[]")
            for (i in 0 until arr.length()) {
                val h = arr.optString(i).lowercase().trim()
                if (h.isNotEmpty()) allowedHttpHosts.add(h)
            }
        } catch (_: Exception) {
        }

        dynamicFilterVersion = prefs.getString(PREF_DYNAMIC_VERSION, "Built-in 2026") ?: "Built-in 2026"
        val rawDyn = prefs.getString(PREF_DYNAMIC_RULES, "") ?: ""
        if (rawDyn.isNotBlank()) {
            applyDynamicListsJson(rawDyn)
        }
    }

    fun saveToPrefs(prefs: SharedPreferences) {
        prefs.edit()
            .putBoolean("ad_block_enabled", adBlockEnabled)
            .putBoolean("list_easylist", easyListEnabled)
            .putBoolean("list_easyprivacy", easyPrivacyEnabled)
            .putBoolean("list_privacy_badger", privacyBadgerEnabled)
            .putBoolean("list_peter_lowe", peterLoweEnabled)
            .putBoolean("list_malware_phishing", malwarePhishingEnabled)
            .putBoolean("list_annoyances", annoyancesEnabled)
            .putBoolean("https_only_enabled", httpsOnlyEnabled)
            .putBoolean("do_not_track_enabled", doNotTrackEnabled)
            .putBoolean("strip_referrer_enabled", stripReferrerEnabled)
            .putBoolean("webrtc_shield_enabled", webrtcShieldEnabled)
            .putBoolean("cookie_rejecter_enabled", cookieRejecterEnabled)
            .putBoolean("chameleon_enabled", chameleonEnabled)
            .putBoolean("focus_hide_shorts", focusHideShorts)
            .putBoolean("focus_hide_reels", focusHideReels)
            .putBoolean("focus_hide_cookies", focusHideCookies)
            .putBoolean("focus_hide_login", focusHideLogin)
            .putBoolean("night_filter_enabled", nightFilterEnabled)
            .putInt("night_warmth", nightWarmth.coerceIn(10, 80))
            .putString("doh_mode", doHMode)
            .putBoolean("clipboard_guard_enabled", clipboardGuardEnabled)
            .putString("app_theme_mode", normalizeThemeMode(themeMode))
            .apply()
    }

    private fun saveAllowedHttpHosts(prefs: SharedPreferences) {
        val arr = JSONArray()
        allowedHttpHosts.forEach { arr.put(it) }
        prefs.edit().putString(PREF_HTTP_ALLOWED, arr.toString()).apply()
    }

    fun applyJsonConfig(
        jsonStr: String,
        prefs: SharedPreferences? = null,
        onThemeSynced: ((String) -> Unit)? = null
    ) {
        try {
            val obj = JSONObject(jsonStr)
            val trackerBlocking = obj.optBoolean("aggressiveTrackerBlocking", true)
            val adsFilter = obj.optBoolean("adsFiltering", true)
            if (obj.has("httpsOnlyMode")) {
                httpsOnlyEnabled = obj.optBoolean("httpsOnlyMode", httpsOnlyEnabled)
            }
            if (obj.has("dntHeader")) {
                doNotTrackEnabled = obj.optBoolean("dntHeader", doNotTrackEnabled)
            } else if (obj.has("doNotTrack")) {
                doNotTrackEnabled = obj.optBoolean("doNotTrack", doNotTrackEnabled)
            }
            if (obj.has("stripReferrer")) {
                stripReferrerEnabled = obj.optBoolean("stripReferrer", stripReferrerEnabled)
            }
            if (obj.has("webrtcShield")) {
                webrtcShieldEnabled = obj.optBoolean("webrtcShield", webrtcShieldEnabled)
            }
            if (obj.has("cookieRejecter")) {
                cookieRejecterEnabled = obj.optBoolean("cookieRejecter", cookieRejecterEnabled)
            }
            if (obj.has("fingerprintShield")) {
                chameleonEnabled = obj.optBoolean("fingerprintShield", chameleonEnabled)
            }
            if (obj.has("themeMode")) {
                val nextMode = normalizeThemeMode(obj.optString("themeMode", themeMode))
                themeMode = nextMode
                onThemeSynced?.invoke(nextMode)
            }
            val lists = obj.optJSONObject("enabledLists")
            if (lists != null) {
                easyListEnabled = lists.optBoolean("easylist", easyListEnabled)
                easyPrivacyEnabled = lists.optBoolean("easyprivacy", easyPrivacyEnabled)
                privacyBadgerEnabled = lists.optBoolean("privacyBadger", privacyBadgerEnabled)
                peterLoweEnabled = lists.optBoolean("peterLowe", peterLoweEnabled)
                malwarePhishingEnabled = lists.optBoolean("malwarePhishing", malwarePhishingEnabled)
                annoyancesEnabled = lists.optBoolean("annoyances", annoyancesEnabled)
            }
            adBlockEnabled = trackerBlocking || adsFilter
            stripTrackingParamsEnabled = adBlockEnabled && (trackerBlocking || privacyBadgerEnabled || easyPrivacyEnabled)
            if (prefs != null) saveToPrefs(prefs)
        } catch (_: Exception) {
        }
    }

    fun allowHttpHostOnce(urlOrHost: String, prefs: SharedPreferences? = null) {
        val h = extractHost(urlOrHost)
        if (h.isNotEmpty()) {
            allowedHttpHosts.add(h)
            if (prefs != null) saveAllowedHttpHosts(prefs)
        }
    }

    fun getAllowedHttpHostsList(): List<String> = allowedHttpHosts.toList().sorted()

    fun revokeHttpHost(urlOrHost: String, prefs: SharedPreferences? = null) {
        val h = extractHost(urlOrHost)
        if (h.isNotEmpty()) {
            allowedHttpHosts.remove(h)
            if (prefs != null) saveAllowedHttpHosts(prefs)
        }
    }

    fun clearAllAllowedHttpHosts(prefs: SharedPreferences? = null) {
        allowedHttpHosts.clear()
        if (prefs != null) saveAllowedHttpHosts(prefs)
    }

    fun isHttpAllowedForHost(urlOrHost: String): Boolean {
        val h = extractHost(urlOrHost)
        return h.isNotEmpty() && allowedHttpHosts.contains(h)
    }

    private fun applyDynamicListsJson(rawJson: String): Int {
        return try {
            val root = JSONObject(rawJson)
            val listsObj = root.optJSONObject("lists") ?: root
            fun fillSet(key: String, target: MutableSet<String>) {
                val arr = listsObj.optJSONArray(key) ?: return
                target.clear()
                for (i in 0 until arr.length()) {
                    val host = arr.optString(i).lowercase().trim()
                    if (host.isNotEmpty()) target.add(host)
                }
            }
            fillSet("easylist", dynamicEasyList)
            fillSet("easyprivacy", dynamicEasyPrivacy)
            fillSet("privacyBadger", dynamicPrivacyBadger)
            fillSet("peterLowe", dynamicPeterLowe)
            fillSet("malwarePhishing", dynamicMalware)
            val count = dynamicEasyList.size + dynamicEasyPrivacy.size +
                dynamicPrivacyBadger.size + dynamicPeterLowe.size + dynamicMalware.size
            dynamicRuleCount = count
            count
        } catch (_: Exception) {
            0
        }
    }

    suspend fun refreshDynamicFilterLists(
        prefs: SharedPreferences,
        force: Boolean = false
    ): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        val lastSync = prefs.getLong(PREF_DYNAMIC_SYNC_TS, 0L)
        val cachedRules = prefs.getString(PREF_DYNAMIC_RULES, "") ?: ""
        if (!force && cachedRules.isNotBlank() && (System.currentTimeMillis() - lastSync) < DYNAMIC_SYNC_TTL_MS) {
            return@withContext true to "$dynamicFilterVersion (Cached)"
        }

        val endpoints = listOf(
            FILTER_LISTS_STATIC_URL,
            FILTER_LISTS_GITHUB_RAW_URL,
            FILTER_LISTS_API_URL
        )
        for (baseEndpoint in endpoints) {
            try {
                val conn = (URL("$baseEndpoint?t=${System.currentTimeMillis()}").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 6000
                    readTimeout = 6000
                    requestMethod = "GET"
                    useCaches = false
                    setRequestProperty("Cache-Control", "no-cache")
                }
                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val root = JSONObject(body)
                    val ver = root.optString("version", "2026.11.25")
                    val count = applyDynamicListsJson(body)
                    if (count > 0) {
                        dynamicFilterVersion = ver
                        prefs.edit()
                            .putString(PREF_DYNAMIC_RULES, body)
                            .putString(PREF_DYNAMIC_VERSION, ver)
                            .putLong(PREF_DYNAMIC_SYNC_TS, System.currentTimeMillis())
                            .apply()
                        return@withContext true to "$ver (+$count rules)"
                    }
                }
            } catch (_: Exception) {
            }
        }
        false to dynamicFilterVersion
    }

    fun clearAllTrackerLogs() {
        tabTrackerLogs.clear()
    }

    suspend fun invalidateMiddlewareCacheAndRefresh(
        prefs: SharedPreferences
    ): Pair<Boolean, String> {
        dynamicEasyList.clear()
        dynamicEasyPrivacy.clear()
        dynamicPrivacyBadger.clear()
        dynamicPeterLowe.clear()
        dynamicMalware.clear()
        dynamicRuleCount = 0
        dynamicFilterVersion = "Refreshing..."
        tabTrackerLogs.clear()
        prefs.edit()
            .remove(PREF_DYNAMIC_RULES)
            .remove(PREF_DYNAMIC_VERSION)
            .remove(PREF_DYNAMIC_SYNC_TS)
            .apply()
        return refreshDynamicFilterLists(prefs, force = true)
    }

    private fun extractHost(urlOrHost: String): String {
        return try {
            if (urlOrHost.contains("://")) {
                Uri.parse(urlOrHost).host?.lowercase()?.trim().orEmpty()
            } else {
                urlOrHost.lowercase().trim()
            }
        } catch (_: Exception) {
            ""
        }
    }

    // 1. EasyList Core Ad Networks
    private val EASYLIST_AD_HOSTS = hashSetOf(
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "adservice.google.com",
        "adservice.google.com.bd",
        "pagead2.googlesyndication.com",
        "adsystem.com",
        "adnxs.com",
        "adsrvr.org",
        "criteo.com",
        "criteo.net",
        "taboola.com",
        "outbrain.com",
        "popads.net",
        "propellerads.com",
        "adsterra.com",
        "effectivegatecpm.com",
        "monetag.com",
        "onclickads.net",
        "hilltopads.net",
        "mgid.com",
        "exoclick.com",
        "juicyads.com",
        "trafficjunky.net",
        "admob.com",
        "unityads.unity3d.com",
        "vungle.com",
        "applovin.com",
        "pubmatic.com",
        "rubiconproject.com",
        "smartadserver.com",
        "openx.net",
        "casalemedia.com",
        "bidswitch.net",
        "moatads.com",
        "2mdn.net",
        "exponential.com",
        "advertising.com",
        "zedo.com",
        "revcontent.com",
        "adroll.com",
        "teads.tv",
        "sharethrough.com",
        "media.net",
        "adcolony.com",
        "inmobi.com",
        "an.yandex.ru"
    )

    // 2. EasyPrivacy Telemetry & Analytics
    private val EASYPRIVACY_HOSTS = hashSetOf(
        "google-analytics.com",
        "googletagmanager.com",
        "googletagservices.com",
        "hotjar.com",
        "clarity.ms",
        "mixpanel.com",
        "segment.io",
        "segment.com",
        "amplitude.com",
        "chartbeat.com",
        "omtrdc.net",
        "scorecardresearch.com",
        "quantserve.com",
        "mc.yandex.ru",
        "appsflyer.com",
        "adjust.com",
        "branch.io"
    )

    // 3. Privacy Badger Behavioral & Cross-Site Fingerprinting Trackers
    private val PRIVACY_BADGER_HOSTS = hashSetOf(
        "connect.facebook.net",
        "pixel.facebook.com",
        "analytics.tiktok.com",
        "bat.bing.com",
        "px.ads.linkedin.com",
        "ads-twitter.com",
        "analytics.twitter.com",
        "fpjs.io",
        "fingerprintjs.com",
        "fullstory.com",
        "mouseflow.com",
        "crazyegg.com"
    )

    // 4. Peter Lowe's Fast Ad & Tracking Hosts
    private val PETER_LOWE_HOSTS = hashSetOf(
        "adform.net",
        "serving-sys.com",
        "mathtag.com",
        "turn.com",
        "rlcdn.com",
        "bluekai.com",
        "krxd.net",
        "demdex.net",
        "doubleverify.com",
        "adsafeprotected.com"
    )

    // 5. Malware, Crypto-Drainer & Phishing Hosts
    private val MALWARE_HOSTS = hashSetOf(
        "coinhive.com",
        "coin-hive.com",
        "jsecoin.com",
        "cryptoloot.pro",
        "minero.cc",
        "authedmine.com",
        "webminepool.com",
        "phishing-test.omarvio.invalid"
    )

    private val AD_PATH_KEYWORDS = arrayOf(
        "/ads/",
        "/adserver/",
        "/popunder/",
        "/pagead/",
        "google_ad_",
        "ad_type="
    )

    private val TRACKER_PATH_KEYWORDS = arrayOf(
        "track_event=",
        "analytics.js",
        "gtag/js",
        "fbevents.js",
        "/tr/?"
    )

    private val TRACKING_PARAMS = hashSetOf(
        "fbclid", "gclid", "gbraid", "wbraid", "si", "igshid",
        "yclid", "mc_eid", "_hsenc", "_hsmi", "mkt_tok",
        "ttclid", "twclid", "msclkid", "wa_click_id", "mibextid",
        "ref_src", "ref_url"
    )

    private fun hostMatchesSet(host: String, set: Collection<String>): Boolean {
        if (set.isEmpty() || host.isEmpty()) return false
        if (set.contains(host)) return true
        var dotIdx = host.indexOf('.')
        while (dotIdx != -1) {
            val parent = host.substring(dotIdx + 1)
            if (set.contains(parent)) return true
            dotIdx = host.indexOf('.', dotIdx + 1)
        }
        return false
    }

    fun isMalwareUrl(urlStr: String?): Boolean {
        if (!malwarePhishingEnabled || urlStr.isNullOrBlank()) return false
        return try {
            val host = Uri.parse(urlStr).host?.lowercase() ?: return false
            hostMatchesSet(host, MALWARE_HOSTS) ||
                (dynamicMalware.isNotEmpty() && hostMatchesSet(host, dynamicMalware))
        } catch (_: Exception) {
            false
        }
    }

    private fun hostIsOrSubdomainOf(host: String, domain: String): Boolean {
        return host == domain || host.endsWith(".$domain")
    }

    fun isStreamingOrAuthHost(host: String): Boolean {
        val h = host.lowercase().trim()
        if (h.isEmpty()) return false
        return hostIsOrSubdomainOf(h, "youtube.com") ||
            hostIsOrSubdomainOf(h, "youtu.be") ||
            hostIsOrSubdomainOf(h, "googlevideo.com") ||
            hostIsOrSubdomainOf(h, "ytimg.com") ||
            hostIsOrSubdomainOf(h, "ggpht.com") ||
            hostIsOrSubdomainOf(h, "facebook.com") ||
            hostIsOrSubdomainOf(h, "fb.com") ||
            hostIsOrSubdomainOf(h, "fbcdn.net") ||
            hostIsOrSubdomainOf(h, "fbsbx.com") ||
            hostIsOrSubdomainOf(h, "messenger.com") ||
            hostIsOrSubdomainOf(h, "instagram.com") ||
            hostIsOrSubdomainOf(h, "cdninstagram.com") ||
            hostIsOrSubdomainOf(h, "accounts.google.com") ||
            hostIsOrSubdomainOf(h, "twitch.tv") ||
            hostIsOrSubdomainOf(h, "vimeo.com")
    }

    fun shouldBypassChameleon(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val host = extractHost(url)
        return isStreamingOrAuthHost(host)
    }

    fun shouldAllowThirdPartyCookiesForPage(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val host = extractHost(url)
        return hostIsOrSubdomainOf(host, "youtube.com") ||
            hostIsOrSubdomainOf(host, "youtu.be") ||
            hostIsOrSubdomainOf(host, "facebook.com") ||
            hostIsOrSubdomainOf(host, "fb.com") ||
            hostIsOrSubdomainOf(host, "instagram.com") ||
            hostIsOrSubdomainOf(host, "messenger.com") ||
            hostIsOrSubdomainOf(host, "google.com")
    }

    fun shouldAllowForceDarkForUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return true
        val host = extractHost(url)
        // YouTube & Meta provide native dark mode via prefers-color-scheme; WebView algorithmic darkening can black-out video players/unhydrated shells
        return !(hostIsOrSubdomainOf(host, "youtube.com") ||
            hostIsOrSubdomainOf(host, "youtu.be") ||
            hostIsOrSubdomainOf(host, "facebook.com") ||
            hostIsOrSubdomainOf(host, "fb.com") ||
            hostIsOrSubdomainOf(host, "instagram.com") ||
            hostIsOrSubdomainOf(host, "messenger.com"))
    }

    private fun isEssentialMediaOrSocialRequest(
        host: String,
        path: String,
        urlStr: String,
        pageHost: String
    ): Boolean {
        // Fast-path essential media & CDN hosts (also prevents 2500-char googlevideo URL lowercasing)
        if (hostIsOrSubdomainOf(host, "googlevideo.com") ||
            hostIsOrSubdomainOf(host, "ytimg.com") ||
            hostIsOrSubdomainOf(host, "ggpht.com") ||
            hostIsOrSubdomainOf(host, "jnn-pa.googleapis.com") ||
            hostIsOrSubdomainOf(host, "accounts.google.com") ||
            hostIsOrSubdomainOf(host, "gstatic.com") ||
            hostIsOrSubdomainOf(host, "fbcdn.net") ||
            hostIsOrSubdomainOf(host, "fbsbx.com") ||
            hostIsOrSubdomainOf(host, "cdninstagram.com")
        ) {
            return true
        }

        // Essential YouTube player, API, BotGuard, playback telemetry, and watchtime endpoints
        if (hostIsOrSubdomainOf(host, "youtube.com") || hostIsOrSubdomainOf(host, "youtu.be")) {
            if (path.startsWith("/youtubei/") ||
                path.startsWith("/s/player/") ||
                path.startsWith("/api/stats/playback") ||
                path.startsWith("/api/stats/watchtime") ||
                path.startsWith("/api/stats/qoe") ||
                path.startsWith("/api/stats/atr") ||
                path.startsWith("/ptracking") ||
                path.startsWith("/get_video_info") ||
                path.startsWith("/iframe_api") ||
                path.startsWith("/watch") ||
                path.startsWith("/results") ||
                path.startsWith("/sw.js")
            ) {
                return true
            }
        }

        // Essential Meta / Facebook core endpoints & first-party connect SDK when actively browsing Meta
        if (hostIsOrSubdomainOf(host, "facebook.com") || hostIsOrSubdomainOf(host, "fb.com") || hostIsOrSubdomainOf(host, "messenger.com")) {
            if (path.startsWith("/ajax/") ||
                path.startsWith("/api/graphql") ||
                path.startsWith("/graphql") ||
                path.startsWith("/login") ||
                path.startsWith("/checkpoint") ||
                path.startsWith("/rsrc.php") ||
                path.startsWith("/intern/") ||
                path.startsWith("/xti.php") ||
                path.startsWith("/a/") ||
                path.startsWith("/u/") ||
                path.startsWith("/unsupportedbrowser")
            ) {
                return true
            }
        }

        // Allow connect.facebook.net ONLY when the active top-level page itself is a Meta site
        if (host == "connect.facebook.net" &&
            (hostIsOrSubdomainOf(pageHost, "facebook.com") ||
                hostIsOrSubdomainOf(pageHost, "fb.com") ||
                hostIsOrSubdomainOf(pageHost, "instagram.com") ||
                hostIsOrSubdomainOf(pageHost, "messenger.com"))
        ) {
            return true
        }

        // Never block YouTube's /pagead/interaction or /api/stats/ads silently in a way that triggers SSAP playback aborts;
        // let safe ad-state handling run without breaking BotGuard/PO-token
        if (hostIsOrSubdomainOf(host, "youtube.com") &&
            (path.contains("/api/timedtext") || path.contains("/generate_204") || path.contains("/player"))
        ) {
            return true
        }

        // Fast bail-out if path is empty
        if (path.isEmpty() && urlStr.isEmpty()) return false
        return false
    }

    /**
     * Inspects a requested URL against all enabled granular block-lists before network execution (O(1) domain depth lookup)
     */
    fun isAdOrTracker(urlStr: String?): Boolean = isAdOrTracker(urlStr, "active", currentPageHost)

    fun isAdOrTracker(
        urlStr: String?,
        tabId: String = "active",
        pageHostOverride: String = currentPageHost
    ): Boolean {
        if (!adBlockEnabled || urlStr.isNullOrBlank()) return false

        try {
            val uri = Uri.parse(urlStr)
            val host = uri.host?.lowercase() ?: return false
            if (hostMatchesSet(host, hostAllowOverrides)) return false
            val path = uri.path?.lowercase().orEmpty()
            val activePageHost = pageHostOverride.lowercase()

            // Always allow essential media/social functional endpoints (never malware)
            if (malwarePhishingEnabled && (hostMatchesSet(host, MALWARE_HOSTS) || hostMatchesSet(host, dynamicMalware))) {
                publishBlockedCountThrottled(blockedCount.incrementAndGet())
                recordBlockedHost(tabId, host, "malware")
                return true
            }

            if (isEssentialMediaOrSocialRequest(host, path, urlStr, activePageHost)) {
                return false
            }

            // When actively browsing YouTube, allow Google's player/ad-verification ping hosts that cause 1-2s "Something went wrong" aborts if broken
            val onYouTubePage = hostIsOrSubdomainOf(activePageHost, "youtube.com") || hostIsOrSubdomainOf(activePageHost, "youtu.be")
            if (onYouTubePage && (hostIsOrSubdomainOf(host, "google.com") || hostIsOrSubdomainOf(host, "youtube.com")) &&
                (path.contains("pagead") || path.contains("ptracking") || path.contains("youtubei") || path.contains("pcs/activeview"))
            ) {
                return false
            }

            var matchedCategory: String? = null
            when {
                easyListEnabled && (hostMatchesSet(host, EASYLIST_AD_HOSTS) || hostMatchesSet(host, dynamicEasyList)) ->
                    matchedCategory = "ad"
                easyPrivacyEnabled && (hostMatchesSet(host, EASYPRIVACY_HOSTS) || hostMatchesSet(host, dynamicEasyPrivacy)) ->
                    matchedCategory = "tracker"
                privacyBadgerEnabled && (hostMatchesSet(host, PRIVACY_BADGER_HOSTS) || hostMatchesSet(host, dynamicPrivacyBadger)) ->
                    matchedCategory = "fingerprint"
                peterLoweEnabled && (hostMatchesSet(host, PETER_LOWE_HOSTS) || hostMatchesSet(host, dynamicPeterLowe)) ->
                    matchedCategory = "ad"
                (easyPrivacyEnabled || privacyBadgerEnabled) &&
                    (host == "facebook.com" || host.endsWith(".facebook.com")) &&
                    path.startsWith("/tr") &&
                    !(hostIsOrSubdomainOf(activePageHost, "facebook.com") || hostIsOrSubdomainOf(activePageHost, "fb.com")) ->
                    matchedCategory = "tracker"
            }

            if (matchedCategory != null) {
                publishBlockedCountThrottled(blockedCount.incrementAndGet())
                recordBlockedHost(tabId, host, matchedCategory)
                return true
            }

            // Bounded path+query matching without allocating lowercased copies of 2KB+ streaming URLs
            val queryPart = uri.encodedQuery.orEmpty()
            val checkSlice = if (queryPart.length > 240) "$path?${queryPart.substring(0, 240)}" else "$path?$queryPart"
            if (easyListEnabled && !onYouTubePage) {
                for (kw in AD_PATH_KEYWORDS) {
                    if (checkSlice.contains(kw, ignoreCase = true)) {
                        publishBlockedCountThrottled(blockedCount.incrementAndGet())
                        recordBlockedHost(tabId, host, "ad")
                        return true
                    }
                }
            }
            if (easyPrivacyEnabled || privacyBadgerEnabled) {
                for (kw in TRACKER_PATH_KEYWORDS) {
                    if (checkSlice.contains(kw, ignoreCase = true)) {
                        publishBlockedCountThrottled(blockedCount.incrementAndGet())
                        recordBlockedHost(tabId, host, "tracker")
                        return true
                    }
                }
            }
        } catch (_: Exception) {
        }

        return false
    }

    private fun inferCompany(host: String): String {
        val h = host.lowercase()
        return when {
            h.contains("google") || h.contains("doubleclick") || h.contains("2mdn") || h.contains("admob") -> "Google Ads & Analytics"
            h.contains("facebook") || h.contains("fb.") || h.contains("instagram") -> "Meta Platforms"
            h.contains("tiktok") || h.contains("bytedance") -> "ByteDance"
            h.contains("clarity.ms") || h.contains("bing") -> "Microsoft"
            h.contains("amazon") || h.contains("adsystem") -> "Amazon Ads"
            h.contains("criteo") -> "Criteo"
            h.contains("taboola") || h.contains("outbrain") -> "Taboola / Outbrain"
            h.contains("yandex") -> "Yandex"
            h.contains("fingerprint") || h.contains("fpjs") || h.contains("fullstory") || h.contains("hotjar") -> "Session Fingerprinter"
            else -> "Third-Party Ad/Tracker Network"
        }
    }

    fun clearTabTrackerLog(tabId: String) {
        tabTrackerLogs.remove(tabId)
    }

    private fun recordBlockedHost(tabId: String, host: String, category: String) {
        val cleanHost = host.lowercase().removePrefix("www.")
        if (cleanHost.isEmpty()) return
        val map = tabTrackerLogs.getOrPut(tabId) { ConcurrentHashMap() }
        val entry = map.getOrPut(cleanHost) {
            TrackerLogItem(cleanHost, inferCompany(cleanHost), category)
        }
        synchronized(entry) {
            entry.count += 1
            entry.bytesSaved += 16500L
        }
    }

    fun getTabTrackerReportJson(tabId: String = "active"): String {
        val map = tabTrackerLogs[tabId]
        val list = map?.values?.toList()?.sortedByDescending { it.count } ?: emptyList()
        val totalBlocked = list.sumOf { it.count }
        val totalBytes = list.sumOf { it.bytesSaved }
        val baseScore = (100 - minOf(38, totalBlocked * 2)).coerceIn(35, 100)
        val grade = when {
            baseScore >= 95 -> "A+"
            baseScore >= 85 -> "A"
            baseScore >= 72 -> "B"
            baseScore >= 58 -> "C"
            else -> "D"
        }
        val arr = JSONArray()
        list.take(30).forEach { item ->
            arr.put(JSONObject().apply {
                put("host", item.host)
                put("company", item.company)
                put("category", item.category)
                put("count", item.count)
                put("bytesSaved", item.bytesSaved)
            })
        }
        return JSONObject().apply {
            put("tabId", tabId)
            put("score", baseScore)
            put("grade", grade)
            put("totalBlocked", totalBlocked)
            put("totalBytesSaved", totalBytes)
            put("entries", arr)
        }.toString()
    }

    fun setFocusConfigJson(jsonStr: String) {
        try {
            val obj = JSONObject(jsonStr)
            focusHideShorts = obj.optBoolean("hideShorts", focusHideShorts)
            focusHideReels = obj.optBoolean("hideReels", focusHideReels)
            focusHideCookies = obj.optBoolean("hideCookieBanners", focusHideCookies)
            focusHideLogin = obj.optBoolean("hideLoginWalls", focusHideLogin)
        } catch (_: Exception) {}
    }

    fun setHostAllowOverride(host: String, allow: Boolean) {
        val clean = host.lowercase().trim().removePrefix("www.")
        if (clean.isEmpty()) return
        if (allow) hostAllowOverrides.add(clean) else hostAllowOverrides.remove(clean)
    }

    fun buildFocusCss(): String {
        val sb = StringBuilder()
        if (focusHideShorts) {
            sb.append("ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts], ytm-reel-shelf-renderer, a[title=\"Shorts\"], ytd-mini-guide-entry-renderer[aria-label=\"Shorts\"] { display: none !important; } ")
        }
        if (focusHideReels) {
            sb.append("div[aria-label*=\"Reels\"], a[href*=\"/reels/\"] { display: none !important; } ")
        }
        if (focusHideCookies) {
            sb.append("#onetrust-consent-sdk, #CybotCookiebotDialog, .qc-cmp2-container, div[id*=\"cookie-consent\"], div[class*=\"cookie-banner\"], .fc-consent-root { display: none !important; visibility: hidden !important; } ")
        }
        if (focusHideLogin) {
            sb.append("div[id*=\"credential_picker_container\"], iframe[src*=\"accounts.google.com/gsi\"], .signin-wall { display: none !important; } ")
        }
        return sb.toString()
    }

    const val CHAMELEON_ANTI_FINGERPRINT_JS: String = """
        (function(){
            if (window.__omarvioChameleonActive) return;
            window.__omarvioChameleonActive = true;
            var seed = Math.floor(Math.random() * 997) + 17;
            try {
                var origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
                CanvasRenderingContext2D.prototype.getImageData = function() {
                    var data = origGetImageData.apply(this, arguments);
                    try {
                        if (data && data.data && data.data.length >= 4) {
                            data.data[0] = (data.data[0] ^ (seed & 1));
                        }
                    } catch(e) {}
                    return data;
                };
            } catch(e) {}
            try {
                Object.defineProperty(navigator, 'deviceMemory', { get: function() { return 8; } });
                Object.defineProperty(navigator, 'hardwareConcurrency', { get: function() { return 4; } });
            } catch(e) {}
        })();
    """

    /**
     * Unwraps social/search redirect wrappers (l.facebook.com, lm.facebook.com, google /url, DuckDuckGo)
     * and strips surveillance tracking parameters.
     */
    fun unwrapRedirectUrl(rawUrl: String): String {
        var current = rawUrl.trim()
        if (current.isEmpty()) return current
        try {
            val uri = Uri.parse(current)
            val host = uri.host?.lowercase().orEmpty()
            val path = uri.path.orEmpty()
            val candidate: String? = when {
                (host == "l.facebook.com" || host == "lm.facebook.com" || host == "l.instagram.com") ->
                    uri.getQueryParameter("u")
                host.endsWith("facebook.com") && path.contains("/flx/warn/") ->
                    uri.getQueryParameter("u")
                host.endsWith("duckduckgo.com") && path.startsWith("/l/") ->
                    uri.getQueryParameter("uddg")
                host.contains("google.") && path == "/url" ->
                    uri.getQueryParameter("q") ?: uri.getQueryParameter("url")
                host.endsWith("youtube.com") && path == "/redirect" ->
                    uri.getQueryParameter("q")
                else -> null
            }
            if (!candidate.isNullOrBlank() && (candidate.startsWith("http://") || candidate.startsWith("https://"))) {
                current = candidate
            }
        } catch (_: Exception) {
        }
        return stripTrackingParameters(current)
    }

    /**
     * Strips surveillance query tokens (utm_*, fbclid, gclid, wa_click_id, etc.) from URLs
     */
    fun stripTrackingParameters(rawUrl: String): String {
        if (!stripTrackingParamsEnabled && !privacyBadgerEnabled) return rawUrl
        return try {
            val uri = Uri.parse(rawUrl)
            val names = uri.queryParameterNames
            if (names.isEmpty()) return rawUrl
            val builder = uri.buildUpon().clearQuery()
            var stripped = false
            for (param in names) {
                val pLower = param.lowercase()
                if (pLower.startsWith("utm_") || TRACKING_PARAMS.contains(pLower)) {
                    stripped = true
                    continue
                }
                for (valItem in uri.getQueryParameters(param)) {
                    builder.appendQueryParameter(param, valItem)
                }
            }
            if (stripped) builder.build().toString() else rawUrl
        } catch (_: Exception) {
            rawUrl
        }
    }

    fun buildThemeCss(mode: String = themeMode, harmonizePage: Boolean = false): String {
        val scheme = if (normalizeThemeMode(mode) == "light") "light" else "dark"
        return if (harmonizePage) {
            ":root { color-scheme: $scheme !important; } html, body { color-scheme: $scheme !important; } img, video, picture, canvas, svg, [style*=\"background-image\"] { filter: none !important; }"
        } else {
            ":root { color-scheme: $scheme !important; } html, body { color-scheme: $scheme !important; } img, video, picture, canvas, svg, [style*=\"background-image\"] { filter: none !important; }"
        }
    }

    fun buildRuntimeShieldsJs(): String {
        val dntOn = doNotTrackEnabled
        val stripRefOn = stripReferrerEnabled
        val webrtcOn = webrtcShieldEnabled
        val cookieRejectOn = cookieRejecterEnabled
        return """
            (function(){
                try {
                    window.__omarvioShieldCfg = {
                        dnt: $dntOn,
                        stripRef: $stripRefOn,
                        webrtc: $webrtcOn,
                        cookieReject: $cookieRejectOn
                    };
                    if (window.__omarvioRuntimeShieldsApplied) return;
                    window.__omarvioRuntimeShieldsApplied = true;
                    if ($dntOn) {
                        try {
                            Object.defineProperty(navigator, 'doNotTrack', { get: function() { return '1'; }, configurable: true });
                            Object.defineProperty(navigator, 'globalPrivacyControl', { get: function() { return true; }, configurable: true });
                        } catch(e) {}
                    }
                    if ($stripRefOn) {
                        var __origRef = '';
                        try { __origRef = String(document.referrer || ''); } catch(e) {}
                        var __sameEcosystem = function(refHost, curHost) {
                            if (!refHost || !curHost) return false;
                            if (refHost === curHost) return true;
                            var ytFamily = /(^|\.)(youtube\.com|youtu\.be|googlevideo\.com|google\.com)$/;
                            if (ytFamily.test(refHost) && ytFamily.test(curHost)) return true;
                            var metaFamily = /(^|\.)(facebook\.com|fb\.com|fbcdn\.net|fbsbx\.com|instagram\.com|messenger\.com)$/;
                            if (metaFamily.test(refHost) && metaFamily.test(curHost)) return true;
                            return false;
                        };
                        try {
                            Object.defineProperty(document, 'referrer', {
                                get: function() {
                                    try {
                                        if (!__origRef) return '';
                                        var rUrl = new URL(__origRef);
                                        if (rUrl.origin === window.location.origin || __sameEcosystem(rUrl.hostname.toLowerCase(), window.location.hostname.toLowerCase())) {
                                            return __origRef;
                                        }
                                    } catch(e) {}
                                    return '';
                                },
                                configurable: true
                            });
                        } catch(e) {}
                        try {
                            var isEcoHost = /(^|\.)(youtube\.com|youtu\.be|facebook\.com|fb\.com|instagram\.com|messenger\.com)$/i.test(window.location.hostname || '');
                            var head = document.head || document.documentElement;
                            if (!isEcoHost && head && !document.querySelector('meta[name="referrer"][data-omarvio="1"]')) {
                                var rm = document.createElement('meta');
                                rm.setAttribute('name', 'referrer');
                                rm.setAttribute('content', 'same-origin');
                                rm.setAttribute('data-omarvio', '1');
                                head.appendChild(rm);
                            }
                        } catch(e) {}
                    }
                    if ($webrtcOn && !window.__omarvioWebRtcWrapped) {
                        window.__omarvioWebRtcWrapped = true;
                        try {
                            var OrigRTC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
                            if (typeof OrigRTC === 'function') {
                                var WrappedRTC = function(config, constraints) {
                                    var safeCfg = config && typeof config === 'object' ? Object.assign({}, config) : {};
                                    if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.webrtc) {
                                        safeCfg.iceTransportPolicy = 'relay';
                                    }
                                    return new OrigRTC(safeCfg, constraints);
                                };
                                WrappedRTC.prototype = OrigRTC.prototype;
                                window.RTCPeerConnection = WrappedRTC;
                                if (window.webkitRTCPeerConnection) window.webkitRTCPeerConnection = WrappedRTC;
                            }
                        } catch(e) {}
                    }
                    if ($cookieRejectOn && !window.__omarvioCookieSweepDone) {
                        window.__omarvioCookieSweepDone = true;
                        var runRejectSweep = function() {
                            try {
                                var selectors = [
                                    '#onetrust-reject-all-handler',
                                    '.onetrust-close-btn-handler',
                                    '#CybotCookiebotDialogBodyButtonDecline',
                                    'button[data-testid="cookie-policy-dialog-decline-button"]',
                                    '.fc-cta-do-not-consent',
                                    '.qc-cmp2-summary-buttons button[mode="secondary"]'
                                ];
                                for (var i = 0; i < selectors.length; i++) {
                                    var btn = document.querySelector(selectors[i]);
                                    if (btn && typeof btn.click === 'function') {
                                        btn.click();
                                        break;
                                    }
                                }
                            } catch(e) {}
                        };
                        setTimeout(runRejectSweep, 750);
                    }
                } catch(e) {}
            })();
        """.trimIndent()
    }

    fun cosmeticSuppressionCss(pageHost: String = currentPageHost): String {
        if (!adBlockEnabled) return ""
        val h = pageHost.lowercase()
        val isSensitiveMediaOrSocial = hostIsOrSubdomainOf(h, "youtube.com") ||
            hostIsOrSubdomainOf(h, "youtu.be") ||
            hostIsOrSubdomainOf(h, "facebook.com") ||
            hostIsOrSubdomainOf(h, "fb.com")
        val sb = StringBuilder()
        if (easyListEnabled || peterLoweEnabled) {
            if (isSensitiveMediaOrSocial) {
                // Non-destructive banner-only suppression on YouTube/Facebook so player & feed containers never collapse
                sb.append(
                    ".ytp-ad-overlay-container, .ytp-ad-text-overlay, ytd-banner-promo-renderer, ytd-ad-slot-renderer, .sponsored_ad, .fb-ad { display: none !important; } "
                )
            } else {
                sb.append(
                    ".ad-container, .fb-ad, .sponsored_ad, .ad-banner, .interstitial-ad, .overlay-ad, ins.adsbygoogle, div[id*=\"google_ads\"], div[id*=\"taboola\"], div[id*=\"outbrain\"], div[class*=\"ad-box\"], div[class*=\"ad-slot\"], div[class*=\"ad-wrapper\"], div[class*=\"popup-banner\"] { display: none !important; visibility: hidden !important; height: 0 !important; width: 0 !important; opacity: 0 !important; pointer-events: none !important; } "
                )
            }
        }
        if (annoyancesEnabled && !isSensitiveMediaOrSocial) {
            sb.append(
                "div[id*=\"cookie-banner\"], div[class*=\"consent-modal\"], div[id*=\"onetrust-consent-sdk\"], div[class*=\"cookie-consent\"], div[id*=\"sp_message_container\"] { display: none !important; visibility: hidden !important; height: 0 !important; pointer-events: none !important; }"
            )
        }
        return sb.toString()
    }

    private val TRANSPARENT_1X1_GIF = byteArrayOf(
        0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00,
        0x80.toByte(), 0x00, 0x00, 0x00, 0x00, 0x00, 0xFF.toByte(), 0xFF.toByte(), 0xFF.toByte(),
        0x21, 0xF9.toByte(), 0x04, 0x01, 0x00, 0x00, 0x00, 0x00, 0x2C,
        0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02,
        0x02, 0x44, 0x01, 0x00, 0x3B
    )

    /**
     * Generates a MIME-matched dummy response to suppress blocked ads/scripts cleanly without crashing page JS
     */
    fun createEmptyResponse(
        urlStr: String? = null,
        request: android.webkit.WebResourceRequest? = null
    ): android.webkit.WebResourceResponse {
        val lower = (urlStr ?: "").lowercase().substringBefore("?")
        val accept = request?.requestHeaders?.get("Accept")?.lowercase()
            ?: request?.requestHeaders?.get("accept")?.lowercase()
            ?: ""
        return when {
            lower.endsWith(".js") || accept.contains("javascript") ->
                android.webkit.WebResourceResponse(
                    "application/javascript",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream("/* omarvio */".toByteArray(Charsets.UTF_8))
                )
            lower.endsWith(".css") || accept.contains("text/css") ->
                android.webkit.WebResourceResponse(
                    "text/css",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream("/* omarvio */".toByteArray(Charsets.UTF_8))
                )
            lower.endsWith(".json") || accept.contains("application/json") ->
                android.webkit.WebResourceResponse(
                    "application/json",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream("{}".toByteArray(Charsets.UTF_8))
                )
            lower.endsWith(".gif") || lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".webp") || accept.contains("image/") ->
                android.webkit.WebResourceResponse(
                    "image/gif",
                    null,
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream(TRANSPARENT_1X1_GIF)
                )
            else ->
                android.webkit.WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream(ByteArray(0))
                )
        }
    }
}
