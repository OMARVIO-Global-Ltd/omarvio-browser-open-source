package com.omarvio.browser

import android.content.SharedPreferences
import android.net.Uri
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.InetAddress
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
    var customDoHInput: String = ""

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

    @Volatile
    var localNetworkShieldEnabled: Boolean = true

    @Volatile
    var cnameShieldEnabled: Boolean = true

    @Volatile
    var sensorBatterySpoofEnabled: Boolean = true

    @Volatile
    var ultrasonicBlockEnabled: Boolean = true

    @Volatile
    var metadataStripperEnabled: Boolean = true

    @Volatile
    var promptSanitizerEnabled: Boolean = true

    @Volatile
    var brandPhishingGuardEnabled: Boolean = true

    @Volatile
    var activeDeceptionEnabled: Boolean = true

    @Volatile
    var behavioralJitterEnabled: Boolean = true

    @Volatile
    var decoyTrafficEnabled: Boolean = false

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
        localNetworkShieldEnabled = prefs.getBoolean("local_network_shield", true)
        cnameShieldEnabled = prefs.getBoolean("cname_shield", true)
        sensorBatterySpoofEnabled = prefs.getBoolean("sensor_battery_spoof", true)
        ultrasonicBlockEnabled = prefs.getBoolean("ultrasonic_block", true)
        metadataStripperEnabled = prefs.getBoolean("metadata_stripper", true)
        promptSanitizerEnabled = prefs.getBoolean("prompt_sanitizer", true)
        brandPhishingGuardEnabled = prefs.getBoolean("brand_phishing_guard", true)
        activeDeceptionEnabled = prefs.getBoolean("active_deception", true)
        behavioralJitterEnabled = prefs.getBoolean("behavioral_jitter", true)
        decoyTrafficEnabled = prefs.getBoolean("decoy_traffic", false)
        focusHideShorts = prefs.getBoolean("focus_hide_shorts", true)
        focusHideReels = prefs.getBoolean("focus_hide_reels", true)
        focusHideCookies = prefs.getBoolean("focus_hide_cookies", true)
        focusHideLogin = prefs.getBoolean("focus_hide_login", true)
        nightFilterEnabled = prefs.getBoolean("night_filter_enabled", false)
        nightWarmth = prefs.getInt("night_warmth", 35).coerceIn(10, 80)
        doHMode = prefs.getString("doh_mode", "system") ?: "system"
        customDoHInput = prefs.getString("custom_doh_input", "") ?: ""
        clipboardGuardEnabled = prefs.getBoolean("clipboard_guard_enabled", true)
        themeMode = normalizeThemeMode(prefs.getString("app_theme_mode", "dark"))
        stripTrackingParamsEnabled = stripReferrerEnabled || (adBlockEnabled && (privacyBadgerEnabled || easyPrivacyEnabled))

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
            .putBoolean("local_network_shield", localNetworkShieldEnabled)
            .putBoolean("cname_shield", cnameShieldEnabled)
            .putBoolean("sensor_battery_spoof", sensorBatterySpoofEnabled)
            .putBoolean("ultrasonic_block", ultrasonicBlockEnabled)
            .putBoolean("metadata_stripper", metadataStripperEnabled)
            .putBoolean("prompt_sanitizer", promptSanitizerEnabled)
            .putBoolean("brand_phishing_guard", brandPhishingGuardEnabled)
            .putBoolean("active_deception", activeDeceptionEnabled)
            .putBoolean("behavioral_jitter", behavioralJitterEnabled)
            .putBoolean("decoy_traffic", decoyTrafficEnabled)
            .putBoolean("focus_hide_shorts", focusHideShorts)
            .putBoolean("focus_hide_reels", focusHideReels)
            .putBoolean("focus_hide_cookies", focusHideCookies)
            .putBoolean("focus_hide_login", focusHideLogin)
            .putBoolean("night_filter_enabled", nightFilterEnabled)
            .putInt("night_warmth", nightWarmth.coerceIn(10, 80))
            .putString("doh_mode", doHMode)
            .putString("custom_doh_input", customDoHInput)
            .putBoolean("clipboard_guard_enabled", clipboardGuardEnabled)
            .putString("app_theme_mode", normalizeThemeMode(themeMode))
            .apply()
    }

    fun getExtendedConfigJson(): String {
        return JSONObject().apply {
            put("cookieRejecter", cookieRejecterEnabled)
            put("webrtcShield", webrtcShieldEnabled)
            put("dntHeader", doNotTrackEnabled)
            put("fingerprintShield", chameleonEnabled)
            put("stripReferrer", stripReferrerEnabled)
            put("localNetworkShield", localNetworkShieldEnabled)
            put("cnameShield", cnameShieldEnabled)
            put("sensorBatterySpoof", sensorBatterySpoofEnabled)
            put("ultrasonicBlock", ultrasonicBlockEnabled)
            put("metadataStripper", metadataStripperEnabled)
            put("promptSanitizer", promptSanitizerEnabled)
            put("brandPhishingGuard", brandPhishingGuardEnabled)
            put("activeDeception", activeDeceptionEnabled)
            put("behavioralJitter", behavioralJitterEnabled)
            put("decoyTraffic", decoyTrafficEnabled)
        }.toString()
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
            if (obj.has("localNetworkShield")) {
                localNetworkShieldEnabled = obj.optBoolean("localNetworkShield", localNetworkShieldEnabled)
            }
            if (obj.has("cnameShield")) {
                cnameShieldEnabled = obj.optBoolean("cnameShield", cnameShieldEnabled)
            }
            if (obj.has("sensorBatterySpoof")) {
                sensorBatterySpoofEnabled = obj.optBoolean("sensorBatterySpoof", sensorBatterySpoofEnabled)
            }
            if (obj.has("ultrasonicBlock")) {
                ultrasonicBlockEnabled = obj.optBoolean("ultrasonicBlock", ultrasonicBlockEnabled)
            }
            if (obj.has("metadataStripper")) {
                metadataStripperEnabled = obj.optBoolean("metadataStripper", metadataStripperEnabled)
            }
            if (obj.has("promptSanitizer")) {
                promptSanitizerEnabled = obj.optBoolean("promptSanitizer", promptSanitizerEnabled)
            }
            if (obj.has("brandPhishingGuard")) {
                brandPhishingGuardEnabled = obj.optBoolean("brandPhishingGuard", brandPhishingGuardEnabled)
            }
            if (obj.has("activeDeception")) {
                activeDeceptionEnabled = obj.optBoolean("activeDeception", activeDeceptionEnabled)
            }
            if (obj.has("behavioralJitter")) {
                behavioralJitterEnabled = obj.optBoolean("behavioralJitter", behavioralJitterEnabled)
            }
            if (obj.has("decoyTraffic")) {
                decoyTrafficEnabled = obj.optBoolean("decoyTraffic", decoyTrafficEnabled)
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
            stripTrackingParamsEnabled = stripReferrerEnabled || (adBlockEnabled && (trackerBlocking || privacyBadgerEnabled || easyPrivacyEnabled))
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

    fun extractHost(urlOrHost: String): String {
        return try {
            if (urlOrHost.contains("://")) {
                Uri.parse(urlOrHost).host?.lowercase()?.trim().orEmpty()
            } else {
                urlOrHost.lowercase().trim().substringBefore(':').trimEnd('.')
            }
        } catch (_: Exception) {
            ""
        }
    }

    private val CNAME_CLOAKING_TARGET_MARKERS = listOf(
        "eulerian.net", "omtrdc.net", "2o7.net", "pardot.com", "branch.io",
        "adjust.com", "appsflyer.com", "criteo.com", "criteo.net", "at-o.net",
        "dns-delegation", "adobedc.net", "lytics.io", "segment.io", "mixpanel.com",
        "amplitude.com", "piano.io", "cxense.com", "keywee.co", "intentmedia.net",
        "w55c.net", "demdex.net", "doubleclick.net", "googletagmanager.com",
        "google-analytics.com", "trackcmp.net", "kameleoon.eu", "wizaly.com"
    )

    private val KNOWN_CNAME_SUBDOMAIN_PREFIXES = hashSetOf(
        "metrics", "analytics", "telemetry", "track", "tracking", "trk",
        "pixel", "beacon", "collect", "eulerian", "smetrics", "somni",
        "omtrdc", "criteo", "adserver", "aax"
    )

    private val cnameCache = ConcurrentHashMap<String, Pair<Boolean, Long>>()
    private val cnameInFlight = ConcurrentHashMap.newKeySet<String>()
    private val cnameScope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private const val CNAME_CACHE_TTL_MS = 30L * 60L * 1000L

    fun isPrivateOrLocalNetworkHost(rawHost: String?): Boolean {
        val h = (rawHost ?: "").lowercase().trim().removePrefix("[").removeSuffix("]")
        if (h.isEmpty()) return false
        if (h == "localhost" ||
            h.endsWith(".localhost") ||
            h.endsWith(".local") ||
            h.endsWith(".internal") ||
            h.endsWith(".home.arpa") ||
            h == "0.0.0.0" ||
            h == "::1" ||
            h == "::"
        ) {
            return true
        }
        val ipv4Match = Regex("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$").matchEntire(h)
        if (ipv4Match != null) {
            val a = ipv4Match.groupValues[1].toIntOrNull() ?: return false
            val b = ipv4Match.groupValues[2].toIntOrNull() ?: return false
            if (a == 127 || a == 10 || a == 0) return true
            if (a == 192 && b == 168) return true
            if (a == 169 && b == 254) return true
            if (a == 172 && b in 16..31) return true
            if (a == 100 && b in 64..127) return true
            return false
        }
        if (h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("::ffff:")) {
            return true
        }
        return false
    }

    private fun scheduleCnameProbe(host: String) {
        if (host.isEmpty() || isPrivateOrLocalNetworkHost(host) || !cnameInFlight.add(host)) return
        if (cnameCache.size > 500) {
            cnameCache.clear()
        }
        cnameScope.launch {
            var conn: HttpURLConnection? = null
            try {
                val queryUrl = "https://cloudflare-dns.com/dns-query?name=${Uri.encode(host)}&type=CNAME"
                conn = (URL(queryUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 2500
                    readTimeout = 2500
                    requestMethod = "GET"
                    setRequestProperty("Accept", "application/dns-json")
                }
                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val root = JSONObject(body)
                    val ans = root.optJSONArray("Answer")
                    var cloaked = false
                    if (ans != null) {
                        for (i in 0 until ans.length()) {
                            val data = ans.optJSONObject(i)?.optString("data").orEmpty()
                                .lowercase().trimEnd('.')
                            if (data.isEmpty()) continue
                            if (CNAME_CLOAKING_TARGET_MARKERS.any { data == it || data.endsWith(".$it") } ||
                                hostMatchesSet(data, EASYPRIVACY_HOSTS) ||
                                hostMatchesSet(data, EASYLIST_AD_HOSTS)
                            ) {
                                cloaked = true
                                break
                            }
                        }
                    }
                    cnameCache[host] = cloaked to System.currentTimeMillis()
                }
            } catch (_: Exception) {
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
                cnameInFlight.remove(host)
            }
        }
    }

    fun isCnameCloakedTracker(host: String, pageHost: String = ""): Boolean {
        if (!cnameShieldEnabled) return false
        val cleanHost = host.lowercase().trim()
        if (cleanHost.isEmpty() || isStreamingOrAuthHost(cleanHost) || isPrivateOrLocalNetworkHost(cleanHost)) {
            return false
        }
        val labels = cleanHost.split('.')
        if (labels.size < 3) return false

        val firstLabel = labels.firstOrNull().orEmpty()
        if (KNOWN_CNAME_SUBDOMAIN_PREFIXES.contains(firstLabel)) {
            return true
        }

        val cached = cnameCache[cleanHost]
        val now = System.currentTimeMillis()
        if (cached != null && (now - cached.second) < CNAME_CACHE_TTL_MS) {
            return cached.first
        }

        scheduleCnameProbe(cleanHost)
        return false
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
        "google_ad_"
    )

    private val TRACKER_PATH_KEYWORDS = arrayOf(
        "track_event=",
        "analytics.js",
        "gtag/js",
        "fbevents.js",
        "/tr/?"
    )

    private val TRACKING_PARAMS = hashSetOf(
        "fbclid", "gclid", "gbraid", "wbraid", "igshid",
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
        val lower = url.lowercase()
        if (hostIsOrSubdomainOf(host, "recaptcha.net") ||
            hostIsOrSubdomainOf(host, "hcaptcha.com") ||
            hostIsOrSubdomainOf(host, "challenges.cloudflare.com") ||
            hostIsOrSubdomainOf(host, "turnstile.com") ||
            hostIsOrSubdomainOf(host, "arkoselabs.com") ||
            lower.contains("/recaptcha/")
        ) {
            return true
        }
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
                cnameShieldEnabled && isCnameCloakedTracker(host, activePageHost) ->
                    matchedCategory = "cname"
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

    fun isHostAllowOverridden(host: String): Boolean {
        val clean = host.lowercase().trim().removePrefix("www.")
        return clean.isNotEmpty() && hostAllowOverrides.contains(clean)
    }

    data class LinkClinicReport(
        val originalUrl: String,
        val cleanedUrl: String,
        val riskLevel: String,
        val findings: List<String>
    )

    fun analyzeLinkClinic(rawInput: String): LinkClinicReport {
        val trimmed = rawInput.trim()
        val normalized = if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            trimmed
        } else {
            "https://$trimmed"
        }
        val unwrapped = unwrapRedirectUrl(normalized)
        val findings = mutableListOf<String>()
        var riskScore = 0
        if (unwrapped != normalized) {
            findings.add("রুট রিডাইরেক্ট ও ট্র্যাকিং প্যারামিটার (utm/fbclid/gclid) সরানো হয়েছে")
        }
        val host = extractHost(unwrapped)
        if (isMalwareUrl(unwrapped)) {
            riskScore += 80
            findings.add("⚠️ পরিচিত ফিশিং/ম্যালওয়্যার ব্লকলিস্টে পাওয়া গেছে")
        }
        if (unwrapped.startsWith("http://", ignoreCase = true)) {
            riskScore += 25
            findings.add("⚠️ এটি এনক্রিপ্টেড HTTPS নয় (HTTP লিংক)")
        }
        if (host.contains("xn--")) {
            riskScore += 45
            findings.add("⚠️ Punycode (xn--) লুকানো ডোমেইন অক্ষর শনাক্ত হয়েছে")
        }
        if (Regex("^\\d+\\.\\d+\\.\\d+\\.\\d+$").matches(host)) {
            riskScore += 35
            findings.add("⚠️ ডোমেইনের বদলে সরাসরি IP ঠিকানা ব্যবহৃত হয়েছে")
        }
        val lower = unwrapped.lowercase()
        if (lower.contains("verify-account") || lower.contains("free-nitro") || lower.contains("login-update") || lower.contains("wallet-connect")) {
            riskScore += 40
            findings.add("⚠️ সন্দেহজনক ফিশিং কীওয়ার্ড পাওয়া গেছে")
        }
        if (findings.isEmpty()) {
            findings.add("✅ পরিষ্কার ও নিরাপদ লিংক (কোনো ট্র্যাকার বা ফিশিং প্যাটার্ন নেই)")
        }
        val level = when {
            riskScore >= 50 -> "high"
            riskScore >= 20 -> "caution"
            else -> "safe"
        }
        return LinkClinicReport(
            originalUrl = trimmed,
            cleanedUrl = unwrapped,
            riskLevel = level,
            findings = findings
        )
    }

    fun normalizeDoHQueryEndpoint(mode: String, customInput: String): String {
        return when (mode.lowercase().trim()) {
            "cloudflare" -> "https://cloudflare-dns.com/dns-query"
            "quad9" -> "https://dns.quad9.net:5053/dns-query"
            "adguard" -> "https://dns.adguard-dns.com/dns-query"
            "custom" -> {
                val c = customInput.trim().removeSuffix("/")
                when {
                    c.isEmpty() -> ""
                    c.equals("one.one.one.one", ignoreCase = true) || c.equals("1.1.1.1", ignoreCase = true) ->
                        "https://cloudflare-dns.com/dns-query"
                    c.equals("security.cloudflare-dns.com", ignoreCase = true) ->
                        "https://security.cloudflare-dns.com/dns-query"
                    c.equals("family.cloudflare-dns.com", ignoreCase = true) ->
                        "https://family.cloudflare-dns.com/dns-query"
                    c.equals("dns.adguard-dns.com", ignoreCase = true) ->
                        "https://dns.adguard-dns.com/dns-query"
                    c.equals("dns.quad9.net", ignoreCase = true) ->
                        "https://dns.quad9.net:5053/dns-query"
                    c.startsWith("https://", ignoreCase = true) ->
                        if (c.contains("/dns-query")) c else "$c/dns-query"
                    c.startsWith("http://", ignoreCase = true) ->
                        "https://${c.removePrefix("http://").removeSuffix("/")}/dns-query"
                    else -> "https://$c/dns-query"
                }
            }
            else -> ""
        }
    }

    suspend fun probeDoHEndpoint(mode: String, customInput: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        if (mode.equals("system", ignoreCase = true)) {
            return@withContext true to "System Private DNS সক্রিয় (Android OS নির্ধারিত)"
        }
        val endpoint = normalizeDoHEndpointForProbe(mode, customInput)
        if (endpoint.isEmpty()) {
            return@withContext false to "বৈধ DNS hostname বা https://... ঠিকানা লিখুন"
        }
        val started = android.os.SystemClock.elapsedRealtime()
        var conn: HttpURLConnection? = null
        try {
            val probeUrl = if (endpoint.contains("?")) "$endpoint&name=example.com&type=A" else "$endpoint?name=example.com&type=A"
            conn = (URL(probeUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 5000
                readTimeout = 5000
                requestMethod = "GET"
                setRequestProperty("Accept", "application/dns-json")
                setRequestProperty("User-Agent", "OMARVIO-DNS-Probe/1.0")
            }
            val code = conn.responseCode
            val ms = (android.os.SystemClock.elapsedRealtime() - started).coerceAtLeast(1L)
            val body = try {
                conn.inputStream.bufferedReader().use { it.readText() }
            } catch (_: Exception) {
                ""
            }
            if (code in 200..299 && (body.contains("\"Answer\"") || body.contains("\"Status\""))) {
                val hostLabel = try { Uri.parse(endpoint).host ?: endpoint } catch (_: Exception) { endpoint }
                return@withContext true to "Verified · ${ms}ms · $hostLabel"
            }
            return@withContext false to "DNS রেসপন্স পাওয়া যায়নি (HTTP $code)"
        } catch (e: Exception) {
            return@withContext false to (e.message?.take(48) ?: "সংযোগ ব্যর্থ")
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    private fun normalizeDoHEndpointForProbe(mode: String, customInput: String): String {
        val raw = normalizeDoHQueryEndpoint(mode, customInput)
        if (raw.isEmpty()) return ""
        return raw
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
            var hostStr = String(location.hostname || 'omarvio');
            var seed = 17;
            for (var i = 0; i < hostStr.length; i++) {
                seed = ((seed << 5) - seed + hostStr.charCodeAt(i)) | 0;
            }
            seed = (Math.abs(seed) % 997) + 17;
            try {
                var origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
                CanvasRenderingContext2D.prototype.getImageData = function() {
                    var data = origGetImageData.apply(this, arguments);
                    try {
                        if (data && data.data && data.data.length >= 4) {
                            data.data[0] = (data.data[0] ^ (seed & 1));
                            data.data[3] = Math.max(0, Math.min(255, data.data[3] - (seed % 2)));
                        }
                    } catch(e) {}
                    return data;
                };
                var origToDataURL = HTMLCanvasElement.prototype.toDataURL;
                HTMLCanvasElement.prototype.toDataURL = function() {
                    try {
                        var ctx = this.getContext && this.getContext('2d');
                        if (ctx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
                            var px = origGetImageData.call(ctx, 0, 0, 1, 1);
                            px.data[0] = (px.data[0] ^ (seed & 1));
                            ctx.putImageData(px, 0, 0);
                        }
                    } catch(e) {}
                    return origToDataURL.apply(this, arguments);
                };
            } catch(e) {}
            try {
                var patchWebGL = function(Proto) {
                    if (!Proto || !Proto.prototype || Proto.prototype.__omarvioWebGLPatched) return;
                    Proto.prototype.__omarvioWebGLPatched = true;
                    var origGetParam = Proto.prototype.getParameter;
                    Proto.prototype.getParameter = function(param) {
                        if (param === 37445) return 'Google Inc. (ARM)';
                        if (param === 37446) return 'ANGLE (ARM, Mali-G610 MC6, OpenGL ES 3.2)';
                        return origGetParam.apply(this, arguments);
                    };
                };
                patchWebGL(window.WebGLRenderingContext);
                patchWebGL(window.WebGL2RenderingContext);
            } catch(e) {}
            try {
                var jitterVal = ((seed % 7) - 3) * 0.0001;
                var origElemRect = Element.prototype.getBoundingClientRect;
                Element.prototype.getBoundingClientRect = function() {
                    var r = origElemRect.apply(this, arguments);
                    try {
                        return {
                            x: r.x + jitterVal, y: r.y + jitterVal,
                            top: r.top + jitterVal, left: r.left + jitterVal,
                            right: r.right + jitterVal, bottom: r.bottom + jitterVal,
                            width: r.width, height: r.height,
                            toJSON: function() { return this; }
                        };
                    } catch(e) { return r; }
                };
                var origMeasure = CanvasRenderingContext2D.prototype.measureText;
                CanvasRenderingContext2D.prototype.measureText = function(text) {
                    var m = origMeasure.apply(this, arguments);
                    try {
                        var w = m.width + jitterVal;
                        return Object.create(m, { width: { get: function() { return w; } } });
                    } catch(e) { return m; }
                };
            } catch(e) {}
            try {
                if (window.AudioBuffer && AudioBuffer.prototype.getChannelData && !AudioBuffer.prototype.__omarvioAudioPatched) {
                    AudioBuffer.prototype.__omarvioAudioPatched = true;
                    var origGetChannelData = AudioBuffer.prototype.getChannelData;
                    AudioBuffer.prototype.getChannelData = function() {
                        var arr = origGetChannelData.apply(this, arguments);
                        try {
                            if (arr && arr.length > 0 && !arr.__omarvioNoised) {
                                arr.__omarvioNoised = true;
                                arr[0] = arr[0] + (((seed % 5) - 2) * 1e-7);
                            }
                        } catch(e) {}
                        return arr;
                    };
                }
            } catch(e) {}
            try {
                Object.defineProperty(navigator, 'deviceMemory', { get: function() { return 8; }, configurable: true });
                Object.defineProperty(navigator, 'hardwareConcurrency', { get: function() { return 4; }, configurable: true });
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
            val host = uri.host?.lowercase().orEmpty()
            val stripSiForHost = hostIsOrSubdomainOf(host, "youtube.com") ||
                hostIsOrSubdomainOf(host, "youtu.be") ||
                hostIsOrSubdomainOf(host, "spotify.com")
            val builder = uri.buildUpon().clearQuery()
            var stripped = false
            for (param in names) {
                val pLower = param.lowercase()
                if (pLower.startsWith("utm_") || TRACKING_PARAMS.contains(pLower) || (pLower == "si" && stripSiForHost)) {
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
        if (!harmonizePage) return ""
        val scheme = if (normalizeThemeMode(mode) == "light") "light" else "dark"
        return ":root { color-scheme: $scheme; } html, body { color-scheme: $scheme; } img, video, picture, canvas, svg, [style*=\"background-image\"] { filter: none !important; }"
    }

    fun buildRuntimeShieldsJs(pageUrl: String = ""): String {
        val dntOn = doNotTrackEnabled
        val stripRefOn = stripReferrerEnabled
        val webrtcOn = webrtcShieldEnabled
        val cookieRejectOn = cookieRejecterEnabled
        val lanOn = localNetworkShieldEnabled
        val sensorSpoofOn = sensorBatterySpoofEnabled
        val ultrasonicOn = ultrasonicBlockEnabled
        val metadataStripOn = metadataStripperEnabled
        val promptSanitizeOn = promptSanitizerEnabled
        val phishingGuardOn = brandPhishingGuardEnabled
        val activeDecOn = activeDeceptionEnabled
        val jitterOn = behavioralJitterEnabled && !shouldBypassChameleon(pageUrl)
        return """
            (function(){
                try {
                    window.__omarvioShieldCfg = {
                        dnt: $dntOn,
                        stripRef: $stripRefOn,
                        webrtc: $webrtcOn,
                        cookieReject: $cookieRejectOn,
                        lan: $lanOn,
                        sensorSpoof: $sensorSpoofOn,
                        ultrasonic: $ultrasonicOn,
                        metadataStrip: $metadataStripOn,
                        promptSanitize: $promptSanitizeOn,
                        phishingGuard: $phishingGuardOn,
                        activeDeception: $activeDecOn,
                        jitter: $jitterOn
                    };
                    if (window.__omarvioRuntimeShieldsApplied) return;
                    window.__omarvioRuntimeShieldsApplied = true;
                    var isPrivateHost = function(h) {
                        var lh = String(h || '').toLowerCase().replace(/^\[|\]$/g, '');
                        if (!lh) return false;
                        if (lh === 'localhost' || lh === '0.0.0.0' || lh === '::1' || lh === '::') return true;
                        if (/\.(localhost|local|internal|home\.arpa)$/i.test(lh)) return true;
                        var m = lh.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
                        if (m) {
                            var a = Number(m[1]), b = Number(m[2]);
                            if (a === 127 || a === 10 || a === 0) return true;
                            if (a === 192 && b === 168) return true;
                            if (a === 169 && b === 254) return true;
                            if (a === 172 && b >= 16 && b <= 31) return true;
                            if (a === 100 && b >= 64 && b <= 127) return true;
                        }
                        if (/^(fe80:|fc|fd)/i.test(lh)) return true;
                        return false;
                    };
                    var pageIsPrivate = isPrivateHost(location.hostname);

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
                                if (!window.__omarvioShieldCfg || !window.__omarvioShieldCfg.cookieReject) return;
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
                    if ($sensorSpoofOn && !window.__omarvioSensorSpoofed) {
                        window.__omarvioSensorSpoofed = true;
                        try {
                            if (typeof navigator.getBattery === 'function') {
                                var origBat = navigator.getBattery.bind(navigator);
                                navigator.getBattery = function() {
                                    if (!window.__omarvioShieldCfg || !window.__omarvioShieldCfg.sensorSpoof) return origBat();
                                    return Promise.resolve({
                                        charging: true, chargingTime: 0, dischargingTime: Infinity, level: 0.85,
                                        addEventListener: function(){}, removeEventListener: function(){}, dispatchEvent: function(){ return true; }
                                    });
                                };
                            }
                            ['Accelerometer', 'Gyroscope', 'Magnetometer', 'LinearAccelerationSensor', 'AbsoluteOrientationSensor'].forEach(function(clsName) {
                                if (window[clsName]) {
                                    var OrigSensor = window[clsName];
                                    window[clsName] = function() {
                                        if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.sensorSpoof) {
                                            throw new DOMException('Sensor access blocked by OMARVIO Privacy Shield', 'NotAllowedError');
                                        }
                                        return new OrigSensor();
                                    };
                                }
                            });
                        } catch(e) {}
                    }
                    if ($ultrasonicOn && !window.__omarvioUltrasonicBlocked) {
                        window.__omarvioUltrasonicBlocked = true;
                        try {
                            if (window.OscillatorNode && OscillatorNode.prototype.start) {
                                var origOscStart = OscillatorNode.prototype.start;
                                OscillatorNode.prototype.start = function() {
                                    try {
                                        if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.ultrasonic && this.frequency && this.frequency.value >= 17500) {
                                            this.frequency.setValueAtTime(0, 0);
                                            return;
                                        }
                                    } catch(e) {}
                                    return origOscStart.apply(this, arguments);
                                };
                            }
                        } catch(e) {}
                    }
                    if ($lanOn && !pageIsPrivate && !window.__omarvioLanGuardInstalled) {
                        window.__omarvioLanGuardInstalled = true;
                        try {
                            var origFetchLan = window.fetch;
                            if (typeof origFetchLan === 'function') {
                                window.fetch = function(input, init) {
                                    try {
                                        var reqUrl = typeof input === 'string' ? input : (input && input.url ? input.url : '');
                                        if (reqUrl && window.__omarvioShieldCfg && window.__omarvioShieldCfg.lan) {
                                            var u = new URL(reqUrl, location.href);
                                            if (isPrivateHost(u.hostname)) {
                                                return Promise.reject(new TypeError('Blocked by OMARVIO Local Network Shield'));
                                            }
                                        }
                                    } catch(e) {
                                        if (String(e && e.message).indexOf('Local Network Shield') !== -1) return Promise.reject(e);
                                    }
                                    return origFetchLan.apply(this, arguments);
                                };
                            }
                            if (window.WebSocket) {
                                var OrigWS = window.WebSocket;
                                window.WebSocket = function(url, protocols) {
                                    if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.lan) {
                                        try {
                                            var wu = new URL(url, location.href);
                                            if (isPrivateHost(wu.hostname)) {
                                                throw new DOMException('Local network WebSocket blocked by OMARVIO', 'SecurityError');
                                            }
                                        } catch(e) {
                                            if (e instanceof DOMException) throw e;
                                        }
                                    }
                                    return protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
                                };
                                window.WebSocket.prototype = OrigWS.prototype;
                            }
                        } catch(e) {}
                    }
                    if ($activeDecOn && !window.__omarvioDeceptionInstalled) {
                        window.__omarvioDeceptionInstalled = true;
                        try {
                            if (typeof navigator.sendBeacon === 'function') {
                                var origBeacon = navigator.sendBeacon.bind(navigator);
                                navigator.sendBeacon = function(url, data) {
                                    try {
                                        var su = String(url || '').toLowerCase();
                                        var trackerHint = /doubleclick|google-analytics|googletagmanager|facebook\.com\/tr|connect\.facebook\.net|mixpanel|segment\.io|amplitude|clarity\.ms|hotjar|criteo|taboola|outbrain/.test(su);
                                        if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.activeDeception && trackerHint) {
                                            return true;
                                        }
                                    } catch(e) {}
                                    return origBeacon(url, data);
                                };
                            }
                        } catch(e) {}
                    }
                    if ($jitterOn && !window.__omarvioJitterInstalled) {
                        window.__omarvioJitterInstalled = true;
                        try {
                            if (window.performance && typeof performance.now === 'function') {
                                var origPerfNow = performance.now.bind(performance);
                                performance.now = function() {
                                    var t = origPerfNow();
                                    if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.jitter) {
                                        return Math.round(t * 10) / 10;
                                    }
                                    return t;
                                };
                            }
                        } catch(e) {}
                    }
                    if ($metadataStripOn && !window.__omarvioMetaStripInstalled) {
                        window.__omarvioMetaStripInstalled = true;
                        document.addEventListener('change', function(ev) {
                            try {
                                if (!window.__omarvioShieldCfg || !window.__omarvioShieldCfg.metadataStrip) return;
                                var inp = ev.target;
                                if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file' || inp.dataset.omarvioStripped === '1') return;
                                var files = inp.files;
                                if (!files || !files.length || typeof DataTransfer === 'undefined') return;
                                var hasRaster = Array.prototype.some.call(files, function(f) {
                                    return f && (f.type === 'image/jpeg' || f.type === 'image/png' || f.type === 'image/webp');
                                });
                                if (!hasRaster) return;
                                ev.stopImmediatePropagation();
                                var dt = new DataTransfer();
                                var tasks = Array.prototype.map.call(files, function(file) {
                                    if (!file || (file.type !== 'image/jpeg' && file.type !== 'image/png' && file.type !== 'image/webp')) {
                                        dt.items.add(file);
                                        return Promise.resolve();
                                    }
                                    return new Promise(function(resolve) {
                                        var img = new Image();
                                        var objUrl = URL.createObjectURL(file);
                                        img.onload = function() {
                                            try {
                                                var c = document.createElement('canvas');
                                                c.width = img.naturalWidth || img.width;
                                                c.height = img.naturalHeight || img.height;
                                                c.getContext('2d').drawImage(img, 0, 0);
                                                c.toBlob(function(blob) {
                                                    URL.revokeObjectURL(objUrl);
                                                    dt.items.add(blob ? new File([blob], file.name, { type: file.type, lastModified: Date.now() }) : file);
                                                    resolve();
                                                }, file.type, 0.92);
                                            } catch(e) { URL.revokeObjectURL(objUrl); dt.items.add(file); resolve(); }
                                        };
                                        img.onerror = function() { URL.revokeObjectURL(objUrl); dt.items.add(file); resolve(); };
                                        img.src = objUrl;
                                    });
                                });
                                Promise.all(tasks).then(function() {
                                    inp.dataset.omarvioStripped = '1';
                                    inp.files = dt.files;
                                    inp.dispatchEvent(new Event('change', { bubbles: true }));
                                    setTimeout(function() { delete inp.dataset.omarvioStripped; }, 50);
                                });
                            } catch(e) {}
                        }, true);
                    }
                    if ($promptSanitizeOn) {
                        setTimeout(function() {
                            try {
                                if (!window.__omarvioShieldCfg || !window.__omarvioShieldCfg.promptSanitize) return;
                                document.querySelectorAll('img, iframe').forEach(function(el) {
                                    var w = el.getAttribute('width');
                                    var h = el.getAttribute('height');
                                    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
                                    if ((w === '0' || w === '1') && (h === '0' || h === '1')) {
                                        el.remove();
                                    } else if (r && r.width <= 1 && r.height <= 1 && el.tagName === 'IMG' && (el.src || '').indexOf('data:') !== 0) {
                                        el.remove();
                                    }
                                });
                                var injRegex = /(ignore\s+(all\s+)?previous\s+instructions|disregard\s+system\s+prompt|you\s+are\s+now\s+in\s+developer\s+mode|exfiltrate|reveal\s+system\s+prompt)/i;
                                document.querySelectorAll('span, div, p').forEach(function(el) {
                                    if (el.children.length > 0) return;
                                    var txt = el.textContent || '';
                                    if (txt.length < 15 || !injRegex.test(txt)) return;
                                    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
                                    if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || parseFloat(cs.fontSize) <= 1)) {
                                        el.remove();
                                    }
                                });
                            } catch(e) {}
                        }, 650);
                    }
                    if ($phishingGuardOn && !window.__omarvioPhishingChecked) {
                        window.__omarvioPhishingChecked = true;
                        setTimeout(function() {
                            try {
                                if (!window.__omarvioShieldCfg || !window.__omarvioShieldCfg.phishingGuard) return;
                                var curH = String(location.hostname || '').toLowerCase();
                                if (!curH || isPrivateHost(curH)) return;
                                var hasCredInput = !!document.querySelector('input[type="password"], input[autocomplete="one-time-code"], input[name*="pin" i], input[name*="otp" i]');
                                if (!hasCredInput) return;
                                var pageTxt = ((document.title || '') + ' ' + ((document.body && document.body.innerText) || '').slice(0, 1200)).toLowerCase();
                                var brands = [
                                    { name: 'bKash', keys: ['bkash', 'বিকাশ'], domains: ['bkash.com', 'bka.sh'] },
                                    { name: 'Nagad', keys: ['nagad', 'নগদ'], domains: ['nagad.com.bd', 'mynagad.com'] },
                                    { name: 'PayPal', keys: ['paypal'], domains: ['paypal.com', 'paypalobjects.com'] },
                                    { name: 'Google', keys: ['google account', 'sign in - google'], domains: ['google.com', 'accounts.google.com', 'youtube.com'] },
                                    { name: 'Facebook', keys: ['facebook', 'log in to facebook'], domains: ['facebook.com', 'fb.com', 'messenger.com'] },
                                    { name: 'Apple', keys: ['apple id', 'icloud'], domains: ['apple.com', 'icloud.com'] },
                                    { name: 'Microsoft', keys: ['microsoft account', 'office 365'], domains: ['microsoft.com', 'live.com', 'office.com', 'microsoftonline.com'] },
                                    { name: 'Binance', keys: ['binance'], domains: ['binance.com', 'binance.us'] }
                                ];
                                for (var bi = 0; bi < brands.length; bi++) {
                                    var b = brands[bi];
                                    var official = b.domains.some(function(d) { return curH === d || curH.endsWith('.' + d); });
                                    if (!official && b.keys.some(function(k) { return pageTxt.indexOf(k) !== -1; })) {
                                        if (!document.getElementById('omarvio-phishing-banner')) {
                                            var bar = document.createElement('div');
                                            bar.id = 'omarvio-phishing-banner';
                                            bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#991b1b;color:#fff;padding:10px 14px;font:600 13px/1.35 system-ui,sans-serif;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 4px 16px rgba(0,0,0,0.4);';
                                            bar.innerHTML = '<span>⚠️ সতর্কতা: এই পেজটি (' + curH + ') ' + b.name + '-এর আসল ডোমেইন নয়। পাসওয়ার্ড বা PIN দেবেন না!</span>';
                                            var closeBtn = document.createElement('button');
                                            closeBtn.textContent = '✕';
                                            closeBtn.style.cssText = 'background:rgba(255,255,255,0.2);border:none;color:#fff;padding:4px 8px;border-radius:6px;font-weight:bold;';
                                            closeBtn.onclick = function() { bar.remove(); };
                                            bar.appendChild(closeBtn);
                                            (document.body || document.documentElement).appendChild(bar);
                                        }
                                        break;
                                    }
                                }
                            } catch(e) {}
                        }, 900);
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

    fun createActiveDeceptionResponse(
        urlStr: String? = null,
        request: android.webkit.WebResourceRequest? = null
    ): android.webkit.WebResourceResponse {
        if (!activeDeceptionEnabled) {
            return createEmptyResponse(urlStr, request)
        }
        val lower = (urlStr ?: "").lowercase().substringBefore("#").substringBefore("?")
        val accept = request?.requestHeaders?.get("Accept")?.lowercase()
            ?: request?.requestHeaders?.get("accept")?.lowercase()
            ?: ""
        val secDest = request?.requestHeaders?.get("Sec-Fetch-Dest")?.lowercase()
            ?: request?.requestHeaders?.get("sec-fetch-dest")?.lowercase()
            ?: ""
        if (lower.endsWith(".json") || accept.contains("application/json") || secDest == "empty") {
            return android.webkit.WebResourceResponse(
                "application/json",
                "UTF-8",
                200,
                "OK",
                mapOf("Access-Control-Allow-Origin" to "*"),
                ByteArrayInputStream("{\"ok\":true,\"status\":\"accepted\",\"events\":0,\"synthetic\":true}".toByteArray(Charsets.UTF_8))
            )
        }
        if (secDest == "image" || lower.endsWith(".gif") || lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".webp") || accept.contains("image/")) {
            return android.webkit.WebResourceResponse(
                "image/gif",
                null,
                200,
                "OK",
                mapOf("Access-Control-Allow-Origin" to "*"),
                ByteArrayInputStream(TRANSPARENT_1X1_GIF)
            )
        }
        return createEmptyResponse(urlStr, request)
    }

    /**
     * Generates a MIME-matched dummy response to suppress blocked ads/scripts cleanly without crashing page JS
     */
    fun createEmptyResponse(
        urlStr: String? = null,
        request: android.webkit.WebResourceRequest? = null
    ): android.webkit.WebResourceResponse {
        val lower = (urlStr ?: "").lowercase().substringBefore("#").substringBefore("?")
        val accept = request?.requestHeaders?.get("Accept")?.lowercase()
            ?: request?.requestHeaders?.get("accept")?.lowercase()
            ?: ""
        val secDest = request?.requestHeaders?.get("Sec-Fetch-Dest")?.lowercase()
            ?: request?.requestHeaders?.get("sec-fetch-dest")?.lowercase()
            ?: ""
        return when {
            secDest == "script" || lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith("/gtag/js") || accept.contains("javascript") ->
                android.webkit.WebResourceResponse(
                    "application/javascript",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream("/* omarvio */".toByteArray(Charsets.UTF_8))
                )
            secDest == "style" || lower.endsWith(".css") || accept.contains("text/css") ->
                android.webkit.WebResourceResponse(
                    "text/css",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream("/* omarvio */".toByteArray(Charsets.UTF_8))
                )
            lower.endsWith(".json") || accept.contains("application/json") || secDest == "empty" ->
                android.webkit.WebResourceResponse(
                    "application/json",
                    "UTF-8",
                    200,
                    "OK",
                    mapOf("Access-Control-Allow-Origin" to "*"),
                    ByteArrayInputStream("{}".toByteArray(Charsets.UTF_8))
                )
            secDest == "image" || lower.endsWith(".gif") || lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".webp") || accept.contains("image/") ->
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
