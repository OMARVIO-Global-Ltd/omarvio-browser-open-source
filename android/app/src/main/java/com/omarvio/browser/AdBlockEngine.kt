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
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * OMARVIO BROWSER - Native High-Speed Granular Ad & Tracker Blocking Engine
 * Mirrors the Web & Desktop engines' 8 toggleable block-lists, 38-Layer Privacy Shields,
 * HTTPS-Only mode, bounce-tracking eviction, and WhatsApp/Messenger redirect unwrapping.
 */
object AdBlockEngine {

    private val IPV4_CAPTURE_REGEX = Regex("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$")
    private val IPV4_SIMPLE_REGEX = Regex("^\\d+\\.\\d+\\.\\d+\\.\\d+$")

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
    var adguardListEnabled: Boolean = true

    @Volatile
    var regionalListEnabled: Boolean = true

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
    var focusHideLogin: Boolean = false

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

    @Volatile
    var antiAdblockDefuserEnabled: Boolean = true

    @Volatile
    var bounceTrackingEvictionEnabled: Boolean = true

    @Volatile
    var offscreenWebglShieldEnabled: Boolean = true

    @Volatile
    var hardwareScreenNormEnabled: Boolean = true

    @Volatile
    var blockThirdPartyScriptsGlobalEnabled: Boolean = false

    @Volatile
    var slowNetLiteEnabled: Boolean = false

    @Volatile
    var gpuAccelerationEnabled: Boolean = true

    data class SiteControlRule(
        val blockThirdPartyCookies: Boolean = true,
        val blockTrackers: Boolean = true,
        val allowJavaScript: Boolean = true,
        val blockPopups: Boolean = true,
        val fingerprintResist: Boolean = true,
        val blockThirdPartyScripts: Boolean = false
    )

    private val siteControlsMap = ConcurrentHashMap<String, SiteControlRule>()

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

    data class ShieldEvent(
        val timestampMs: Long,
        val tabId: String,
        val category: String,
        val host: String,
        val detail: String
    )

    private val tabTrackerLogs = ConcurrentHashMap<String, ConcurrentHashMap<String, TrackerLogItem>>()
    private val tabPageHosts = ConcurrentHashMap<String, String>()
    private val hostAllowOverrides = ConcurrentHashMap.newKeySet<String>()

    @Volatile
    var currentPageHost: String = ""

    fun setTabPageHost(tabId: String, host: String) {
        val cleanHost = host.lowercase().trim()
        if (cleanHost.isEmpty()) return
        val cleanTabId = tabId.ifBlank { activeStatsTabId }
        tabPageHosts[cleanTabId] = cleanHost
        if (cleanTabId == activeStatsTabId) {
            currentPageHost = cleanHost
        }
    }

    fun getTabPageHost(tabId: String): String {
        val cleanTabId = tabId.ifBlank { activeStatsTabId }
        return tabPageHosts[cleanTabId]?.ifBlank { null } ?: currentPageHost
    }

    private const val PREF_HTTP_ALLOWED = "http_allowed_hosts_json"
    private const val PREF_SITE_CONTROLS = "site_controls_map_json"
    private const val PREF_HEURISTIC_MEMORY = "heuristic_behavior_memory_json"
    private const val PREF_DYNAMIC_RULES = "dynamic_filter_lists_json"
    private const val PREF_DYNAMIC_VERSION = "dynamic_filter_version"
    private const val PREF_DYNAMIC_SYNC_TS = "dynamic_filter_sync_ts"
    private const val DYNAMIC_SYNC_TTL_MS = 12L * 60L * 60L * 1000L
    private const val HEURISTIC_SITE_THRESHOLD = 3
    private const val MAX_HEURISTIC_HOSTS = 220
    private const val MAX_SHIELD_EVENTS = 50
    private val FILTER_LISTS_STATIC_URL = "${OmarvioBinding.WEB_DOMAIN}/filter-lists.json"
    private val FILTER_LISTS_GITHUB_RAW_URL = OmarvioBinding.FILTER_LISTS_GITHUB_RAW_URL

    private val heuristicSiteMemory = ConcurrentHashMap<String, MutableSet<String>>()
    private val heuristicBlockedHosts = ConcurrentHashMap.newKeySet<String>()
    @Volatile
    private var lastHeuristicSaveMs: Long = 0L
    private val heuristicSaveInFlight = AtomicBoolean(false)

    private val allowedHttpHosts = ConcurrentHashMap.newKeySet<String>()
    private val dynamicEasyList = ConcurrentHashMap.newKeySet<String>()
    private val dynamicEasyPrivacy = ConcurrentHashMap.newKeySet<String>()
    private val dynamicPrivacyBadger = ConcurrentHashMap.newKeySet<String>()
    private val dynamicPeterLowe = ConcurrentHashMap.newKeySet<String>()
    private val dynamicMalware = ConcurrentHashMap.newKeySet<String>()
    private val dynamicAdGuard = ConcurrentHashMap.newKeySet<String>()
    private val dynamicRegional = ConcurrentHashMap.newKeySet<String>()

    @Volatile
    var dynamicFilterVersion: String = "Built-in 2027"
    @Volatile
    var dynamicRuleCount: Int = 0

    val blockedCount = AtomicInteger(0)
    val fingerprintAttemptCount = AtomicInteger(0)
    private val tabBlockedCounts = ConcurrentHashMap<String, AtomicInteger>()
    private val tabFingerprintCounts = ConcurrentHashMap<String, AtomicInteger>()
    private val shieldEventsLock = Any()
    private val shieldEventsDeque = ArrayDeque<ShieldEvent>(MAX_SHIELD_EVENTS + 4)
    @Volatile
    private var activeStatsTabId: String = "tab-1"
    private val _blockedCountFlow = MutableStateFlow(0)
    val blockedCountFlow: StateFlow<Int> = _blockedCountFlow.asStateFlow()
    private val _activeTabBlockedCountFlow = MutableStateFlow(0)
    val activeTabBlockedCountFlow: StateFlow<Int> = _activeTabBlockedCountFlow.asStateFlow()
    private val _fingerprintAttemptCountFlow = MutableStateFlow(0)
    val fingerprintAttemptCountFlow: StateFlow<Int> = _fingerprintAttemptCountFlow.asStateFlow()
    private val _activeTabFingerprintCountFlow = MutableStateFlow(0)
    val activeTabFingerprintCountFlow: StateFlow<Int> = _activeTabFingerprintCountFlow.asStateFlow()
    private val _shieldEventsFlow = MutableStateFlow<List<ShieldEvent>>(emptyList())
    val shieldEventsFlow: StateFlow<List<ShieldEvent>> = _shieldEventsFlow.asStateFlow()
    @Volatile
    private var lastBlockedEmitMs: Long = 0L

    private const val TRACKER_TIMELINE_BUCKETS = 24
    private const val TRACKER_BUCKET_SECONDS = 5L
    private val trackerTimelineLock = Any()
    private val trackerTimelineBucketStamps = LongArray(TRACKER_TIMELINE_BUCKETS)
    private val trackerTimelineCounts = IntArray(TRACKER_TIMELINE_BUCKETS)

    private fun incrementTrackerTimelineBucket() {
        val bucket = (System.currentTimeMillis() / 1000L) / TRACKER_BUCKET_SECONDS
        val idx = (bucket % TRACKER_TIMELINE_BUCKETS).toInt().let { if (it < 0) it + TRACKER_TIMELINE_BUCKETS else it }
        synchronized(trackerTimelineLock) {
            if (trackerTimelineBucketStamps[idx] != bucket) {
                trackerTimelineBucketStamps[idx] = bucket
                trackerTimelineCounts[idx] = 1
            } else {
                trackerTimelineCounts[idx] += 1
            }
        }
    }

    fun getRecentTrackerHitsSeries(points: Int = 24): List<Int> {
        val count = points.coerceIn(6, TRACKER_TIMELINE_BUCKETS)
        val nowBucket = (System.currentTimeMillis() / 1000L) / TRACKER_BUCKET_SECONDS
        val out = ArrayList<Int>(count)
        synchronized(trackerTimelineLock) {
            for (offset in (count - 1) downTo 0) {
                val bucket = nowBucket - offset
                val idx = (bucket % TRACKER_TIMELINE_BUCKETS).toInt().let { if (it < 0) it + TRACKER_TIMELINE_BUCKETS else it }
                out.add(if (trackerTimelineBucketStamps[idx] == bucket) trackerTimelineCounts[idx] else 0)
            }
        }
        return out
    }

    fun getTabBlockedCount(tabId: String): Int {
        return tabBlockedCounts[tabId]?.get() ?: 0
    }

    fun getTabFingerprintCount(tabId: String): Int {
        return tabFingerprintCounts[tabId]?.get() ?: 0
    }

    fun setActiveTabForStats(tabId: String) {
        val clean = tabId.ifBlank { "tab-1" }
        activeStatsTabId = clean
        tabPageHosts[clean]?.takeIf { it.isNotBlank() }?.let { currentPageHost = it }
        _activeTabBlockedCountFlow.value = getTabBlockedCount(clean)
        _activeTabFingerprintCountFlow.value = getTabFingerprintCount(clean)
    }

    private fun emitShieldEventsSnapshot() {
        val snapshot = synchronized(shieldEventsLock) { shieldEventsDeque.toList() }
        _shieldEventsFlow.value = snapshot
    }

    private fun publishBlockedCountThrottled(totalCount: Int) {
        val now = android.os.SystemClock.uptimeMillis()
        if (now - lastBlockedEmitMs >= 500L) {
            lastBlockedEmitMs = now
            _blockedCountFlow.value = totalCount
            _activeTabBlockedCountFlow.value = getTabBlockedCount(activeStatsTabId)
            _fingerprintAttemptCountFlow.value = fingerprintAttemptCount.get()
            _activeTabFingerprintCountFlow.value = getTabFingerprintCount(activeStatsTabId)
            emitShieldEventsSnapshot()
        }
    }

    fun flushBlockedCountFlow() {
        lastBlockedEmitMs = android.os.SystemClock.uptimeMillis()
        _blockedCountFlow.value = blockedCount.get()
        _activeTabBlockedCountFlow.value = getTabBlockedCount(activeStatsTabId)
        _fingerprintAttemptCountFlow.value = fingerprintAttemptCount.get()
        _activeTabFingerprintCountFlow.value = getTabFingerprintCount(activeStatsTabId)
        emitShieldEventsSnapshot()
    }

    private fun appendShieldEvent(tabId: String, category: String, host: String, detail: String) {
        val cleanHost = host.lowercase().removePrefix("www.").ifBlank { "page" }
        val event = ShieldEvent(
            timestampMs = System.currentTimeMillis(),
            tabId = tabId.ifBlank { activeStatsTabId },
            category = category,
            host = cleanHost,
            detail = detail.take(120)
        )
        synchronized(shieldEventsLock) {
            if (shieldEventsDeque.size >= MAX_SHIELD_EVENTS) {
                shieldEventsDeque.removeLast()
            }
            shieldEventsDeque.addFirst(event)
        }
    }

    fun recordExternalBlocked(tabId: String, host: String, category: String, detail: String = "") {
        recordBlockedHit(tabId, host, category, detail)
    }

    private fun recordBlockedHit(tabId: String, host: String, category: String, detail: String = "") {
        val cleanTabId = tabId.ifBlank { activeStatsTabId }
        val total = blockedCount.incrementAndGet()
        val perTab = tabBlockedCounts.getOrPut(cleanTabId) { AtomicInteger(0) }.incrementAndGet()
        incrementTrackerTimelineBucket()
        recordBlockedHost(cleanTabId, host, category, 0L)
        appendShieldEvent(cleanTabId, category, host, detail.ifBlank { "Blocked $category request" })
        if (cleanTabId == activeStatsTabId) {
            _activeTabBlockedCountFlow.value = perTab
        }
        publishBlockedCountThrottled(total)
    }

    private val ALLOWED_FP_VECTORS = hashSetOf(
        "canvas", "webgl", "audio", "rect", "fonts", "hardware", "battery", "sensor"
    )

    fun recordFingerprintAttempt(tabId: String, vector: String, pageUrlOrHost: String) {
        val cleanVec = vector.lowercase().trim()
        if (!ALLOWED_FP_VECTORS.contains(cleanVec)) return
        val cleanTabId = tabId.ifBlank { activeStatsTabId }
        val host = extractHost(pageUrlOrHost).ifBlank { getTabPageHost(cleanTabId) }
        val totalFp = fingerprintAttemptCount.incrementAndGet()
        val perTabFp = tabFingerprintCounts.getOrPut(cleanTabId) { AtomicInteger(0) }.incrementAndGet()
        incrementTrackerTimelineBucket()
        _fingerprintAttemptCountFlow.value = totalFp
        if (cleanTabId == activeStatsTabId) {
            _activeTabFingerprintCountFlow.value = perTabFp
        }
        recordBlockedHost(cleanTabId, host.ifBlank { "fingerprint-probe" }, "fingerprint-$cleanVec", 0L)
        appendShieldEvent(cleanTabId, "fingerprint", host, "Neutralized $cleanVec fingerprinting attempt")
        publishBlockedCountThrottled(blockedCount.get())
    }

    fun loadFromPrefs(prefs: SharedPreferences) {
        adBlockEnabled = prefs.getBoolean("ad_block_enabled", true)
        easyListEnabled = prefs.getBoolean("list_easylist", true)
        easyPrivacyEnabled = prefs.getBoolean("list_easyprivacy", true)
        privacyBadgerEnabled = prefs.getBoolean("list_privacy_badger", true)
        peterLoweEnabled = prefs.getBoolean("list_peter_lowe", true)
        malwarePhishingEnabled = prefs.getBoolean("list_malware_phishing", true)
        annoyancesEnabled = prefs.getBoolean("list_annoyances", true)
        adguardListEnabled = prefs.getBoolean("list_adguard", true)
        regionalListEnabled = prefs.getBoolean("list_regional", true)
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
        antiAdblockDefuserEnabled = prefs.getBoolean("anti_adblock_defuser", true)
        bounceTrackingEvictionEnabled = prefs.getBoolean("bounce_tracking_eviction", true)
        offscreenWebglShieldEnabled = prefs.getBoolean("offscreen_webgl_shield", true)
        hardwareScreenNormEnabled = prefs.getBoolean("hardware_screen_norm", true)
        blockThirdPartyScriptsGlobalEnabled = prefs.getBoolean("block_third_party_scripts_global", false)
        slowNetLiteEnabled = prefs.getBoolean("slow_net_lite_enabled", false)
        gpuAccelerationEnabled = prefs.getBoolean("gpu_acceleration_enabled", true)
        focusHideShorts = prefs.getBoolean("focus_hide_shorts", true)
        focusHideReels = prefs.getBoolean("focus_hide_reels", true)
        focusHideCookies = prefs.getBoolean("focus_hide_cookies", true)
        focusHideLogin = prefs.getBoolean("focus_hide_login", false)
        nightFilterEnabled = prefs.getBoolean("night_filter_enabled", false)
        nightWarmth = prefs.getInt("night_warmth", 35).coerceIn(10, 80)
        doHMode = prefs.getString("doh_mode", "system") ?: "system"
        customDoHInput = prefs.getString("custom_doh_input", "") ?: ""
        clipboardGuardEnabled = prefs.getBoolean("clipboard_guard_enabled", true)
        themeMode = normalizeThemeMode(prefs.getString("app_theme_mode", "dark"))
        stripTrackingParamsEnabled = stripReferrerEnabled || (adBlockEnabled && (privacyBadgerEnabled || easyPrivacyEnabled))

        val savedSiteControls = prefs.getString(PREF_SITE_CONTROLS, "") ?: ""
        if (savedSiteControls.isNotBlank()) {
            setSiteControlsJson(savedSiteControls, null)
        }

        val savedHeuristicRaw = prefs.getString(PREF_HEURISTIC_MEMORY, "") ?: ""
        if (savedHeuristicRaw.isNotBlank()) {
            loadHeuristicMemoryJson(savedHeuristicRaw)
        }

        // Session-only HTTP overrides: never restore across restarts and purge legacy persisted keys
        allowedHttpHosts.clear()
        try {
            prefs.edit().remove(PREF_HTTP_ALLOWED).apply()
        } catch (_: Exception) {
        }

        dynamicFilterVersion = prefs.getString(PREF_DYNAMIC_VERSION, "Built-in 2027") ?: "Built-in 2027"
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
            .putBoolean("list_adguard", adguardListEnabled)
            .putBoolean("list_regional", regionalListEnabled)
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
            .putBoolean("anti_adblock_defuser", antiAdblockDefuserEnabled)
            .putBoolean("bounce_tracking_eviction", bounceTrackingEvictionEnabled)
            .putBoolean("offscreen_webgl_shield", offscreenWebglShieldEnabled)
            .putBoolean("hardware_screen_norm", hardwareScreenNormEnabled)
            .putBoolean("block_third_party_scripts_global", blockThirdPartyScriptsGlobalEnabled)
            .putBoolean("slow_net_lite_enabled", slowNetLiteEnabled)
            .putBoolean("gpu_acceleration_enabled", gpuAccelerationEnabled)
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
            put("antiAdblockDefuser", antiAdblockDefuserEnabled)
            put("bounceTrackingEviction", bounceTrackingEvictionEnabled)
            put("offscreenWebglShield", offscreenWebglShieldEnabled)
            put("hardwareScreenNorm", hardwareScreenNormEnabled)
            put("blockThirdPartyScripts", blockThirdPartyScriptsGlobalEnabled)
        }.toString()
    }

    private fun saveAllowedHttpHosts(prefs: SharedPreferences) {
        // Keep HTTP overrides strictly in memory for the active session only
        try {
            prefs.edit().remove(PREF_HTTP_ALLOWED).apply()
        } catch (_: Exception) {
        }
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
            if (obj.has("antiAdblockDefuser")) {
                antiAdblockDefuserEnabled = obj.optBoolean("antiAdblockDefuser", antiAdblockDefuserEnabled)
            }
            if (obj.has("bounceTrackingEviction")) {
                bounceTrackingEvictionEnabled = obj.optBoolean("bounceTrackingEviction", bounceTrackingEvictionEnabled)
            }
            if (obj.has("offscreenWebglShield")) {
                offscreenWebglShieldEnabled = obj.optBoolean("offscreenWebglShield", offscreenWebglShieldEnabled)
            }
            if (obj.has("hardwareScreenNorm")) {
                hardwareScreenNormEnabled = obj.optBoolean("hardwareScreenNorm", hardwareScreenNormEnabled)
            }
            if (obj.has("blockThirdPartyScripts")) {
                blockThirdPartyScriptsGlobalEnabled = obj.optBoolean("blockThirdPartyScripts", blockThirdPartyScriptsGlobalEnabled)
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
                adguardListEnabled = lists.optBoolean("adguard", adguardListEnabled)
                regionalListEnabled = lists.optBoolean("regional", regionalListEnabled)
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
            fillSet("adguard", dynamicAdGuard)
            fillSet("regional", dynamicRegional)
            val count = dynamicEasyList.size + dynamicEasyPrivacy.size +
                dynamicPrivacyBadger.size + dynamicPeterLowe.size + dynamicMalware.size +
                dynamicAdGuard.size + dynamicRegional.size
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
            FILTER_LISTS_GITHUB_RAW_URL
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
                    val ver = root.optString("version", "2026.12.16.1")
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
        tabBlockedCounts.clear()
        tabFingerprintCounts.clear()
        blockedCount.set(0)
        fingerprintAttemptCount.set(0)
        lastBlockedEmitMs = 0L
        synchronized(shieldEventsLock) {
            shieldEventsDeque.clear()
        }
        synchronized(trackerTimelineLock) {
            trackerTimelineBucketStamps.fill(0L)
            trackerTimelineCounts.fill(0)
        }
        _shieldEventsFlow.value = emptyList()
        _blockedCountFlow.value = 0
        _activeTabBlockedCountFlow.value = 0
        _fingerprintAttemptCountFlow.value = 0
        _activeTabFingerprintCountFlow.value = 0
    }

    fun clearHeuristicBehaviorMemory(prefs: SharedPreferences? = null) {
        heuristicSiteMemory.clear()
        heuristicBlockedHosts.clear()
        prefs?.edit()?.remove(PREF_HEURISTIC_MEMORY)?.apply()
    }

    fun getHeuristicMemoryStats(): Pair<Int, Int> {
        return heuristicSiteMemory.size to heuristicBlockedHosts.size
    }

    private fun loadHeuristicMemoryJson(rawJson: String) {
        try {
            val obj = JSONObject(rawJson)
            heuristicSiteMemory.clear()
            heuristicBlockedHosts.clear()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val thirdPartyRoot = keys.next().lowercase().trim()
                if (thirdPartyRoot.isEmpty()) continue
                val arr = obj.optJSONArray(thirdPartyRoot) ?: continue
                val siteSet = ConcurrentHashMap.newKeySet<String>()
                for (i in 0 until arr.length()) {
                    val s = arr.optString(i).lowercase().trim()
                    if (s.isNotEmpty()) siteSet.add(s)
                }
                if (siteSet.isNotEmpty()) {
                    val isSafeEssential = hostMatchesSet(thirdPartyRoot, ESSENTIAL_3P_CDNS) ||
                        isGoogleEcosystemHost(thirdPartyRoot) ||
                        isMicrosoftEcosystemHost(thirdPartyRoot)
                    if (!isSafeEssential) {
                        heuristicSiteMemory[thirdPartyRoot] = siteSet
                        if (siteSet.size >= HEURISTIC_SITE_THRESHOLD) {
                            heuristicBlockedHosts.add(thirdPartyRoot)
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun saveHeuristicMemoryIfNeeded(prefs: SharedPreferences?, force: Boolean = false) {
        if (prefs == null) return
        val now = android.os.SystemClock.uptimeMillis()
        if (!force && (now - lastHeuristicSaveMs) < 5000L) return
        if (!heuristicSaveInFlight.compareAndSet(false, true)) return
        lastHeuristicSaveMs = now
        cnameScope.launch {
            try {
                val out = JSONObject()
                heuristicSiteMemory.entries.take(MAX_HEURISTIC_HOSTS).forEach { (host, sites) ->
                    val arr = JSONArray()
                    sites.take(12).forEach { arr.put(it) }
                    out.put(host, arr)
                }
                prefs.edit().putString(PREF_HEURISTIC_MEMORY, out.toString()).apply()
            } catch (_: Exception) {
            } finally {
                heuristicSaveInFlight.set(false)
            }
        }
    }

    suspend fun invalidateMiddlewareCacheAndRefresh(
        prefs: SharedPreferences
    ): Pair<Boolean, String> {
        dynamicEasyList.clear()
        dynamicEasyPrivacy.clear()
        dynamicPrivacyBadger.clear()
        dynamicPeterLowe.clear()
        dynamicMalware.clear()
        dynamicAdGuard.clear()
        dynamicRegional.clear()
        dynamicRuleCount = 0
        dynamicFilterVersion = "Refreshing..."
        clearAllTrackerLogs()
        clearHeuristicBehaviorMemory(prefs)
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
        val ipv4Match = IPV4_CAPTURE_REGEX.matchEntire(h)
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

    fun resolveDoHEndpointUrl(): String? {
        val mode = doHMode.trim().lowercase()
        return when (mode) {
            "cloudflare" -> "https://cloudflare-dns.com/dns-query"
            "quad9" -> "https://dns.quad9.net/dns-query"
            "adguard" -> "https://dns.adguard-dns.com/dns-query"
            "custom" -> {
                val raw = customDoHInput.trim()
                if (raw.isEmpty()) return null
                val withScheme = if (raw.startsWith("https://", true) || raw.startsWith("http://", true)) {
                    raw
                } else {
                    "https://$raw"
                }
                val parsed = runCatching { Uri.parse(withScheme) }.getOrNull() ?: return null
                val path = parsed.encodedPath.orEmpty()
                if (path.isEmpty() || path == "/") {
                    withScheme.trimEnd('/') + "/dns-query"
                } else {
                    withScheme
                }
            }
            else -> null
        }
    }

    private fun scheduleCnameProbe(host: String) {
        val dohBase = resolveDoHEndpointUrl() ?: return
        if (host.isEmpty() || isPrivateOrLocalNetworkHost(host) || !cnameInFlight.add(host)) return
        if (cnameCache.size > 500) {
            cnameCache.clear()
        }
        cnameScope.launch {
            var conn: HttpURLConnection? = null
            try {
                val sep = if (dohBase.contains("?")) "&" else "?"
                val queryUrl = "${dohBase}${sep}name=${Uri.encode(host)}&type=CNAME"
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

    // 6. AdGuard Social & Mobile Telemetry SDK Hosts
    private val ADGUARD_HOSTS = hashSetOf(
        "appmetrica.yandex.com",
        "metrica.yandex.com",
        "yandexadexchange.net",
        "ads.yahoo.com",
        "ads.linkedin.com",
        "ad.doubleclick.net",
        "adclick.g.doubleclick.net",
        "pixel.wp.com",
        "stats.wp.com"
    )

    // 7. Regional BD / South-Asia & Popunder Brokers
    private val REGIONAL_AD_HOSTS = hashSetOf(
        "eskimi.com",
        "adgebra.co.in",
        "colombiaonline.com",
        "vcommission.com",
        "andbeyond.media",
        "forkmedia.in",
        "izooto.com",
        "pokkt.com",
        "purplepatch.online",
        "green-red.com",
        "ads.bikroy.com"
    )

    // 8. Known Bounce Tracking Redirect Intermediaries
    private val BOUNCE_TRACKER_HOSTS = hashSetOf(
        "l.facebook.com",
        "lm.facebook.com",
        "l.instagram.com",
        "t.co",
        "bit.ly",
        "tinyurl.com",
        "ow.ly",
        "lnkd.in",
        "out.reddit.com",
        "track.hubspot.com",
        "email.mg.substack.com",
        "bounceexchange.com",
        "id5-sync.com",
        "rlcdn.com"
    )

    fun evictBounceTrackerCookiesIfNeeded(urlStr: String?) {
        if (!bounceTrackingEvictionEnabled || urlStr.isNullOrBlank()) return
        val host = extractHost(urlStr)
        if (host.isEmpty() || shouldAllowThirdPartyCookiesForPage(urlStr)) return
        if (!hostMatchesSet(host, BOUNCE_TRACKER_HOSTS)) return
        evictBounceTrackerCookiesForHost(host)
    }

    fun evictBounceTrackerCookiesForHost(rawHost: String?) {
        if (!bounceTrackingEvictionEnabled || rawHost.isNullOrBlank()) return
        val host = extractHost(rawHost)
        if (host.isEmpty() || shouldAllowThirdPartyCookiesForPage(host) || isPrivateOrLocalNetworkHost(host)) return
        try {
            val cm = android.webkit.CookieManager.getInstance()
            val origins = listOf("https://$host", "http://$host")
            for (origin in origins) {
                val raw = cm.getCookie(origin).orEmpty()
                if (raw.isBlank()) continue
                raw.split(";").forEach { pair ->
                    val key = pair.substringBefore("=").trim()
                    if (key.isNotEmpty()) {
                        cm.setCookie(origin, "$key=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/")
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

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
        "fbclid", "gclid", "gbraid", "wbraid", "dclid", "yclid",
        "mc_eid", "mc_cid", "_hsenc", "_hsmi", "mkt_tok",
        "ttclid", "twclid", "msclkid", "wa_click_id", "mibextid",
        "igshid", "igsh", "ref_src", "ref_url", "_openstat",
        "wickedid", "oly_enc_id", "oly_anon_id", "vero_id", "vero_conv",
        "s_cid", "spm", "scid", "irclickid", "epik", "gs_lcrp",
        "ef_id", "rb_clickid", "tw_source", "tw_campaign", "__s",
        "_gl", "s_kwcid", "at_medium", "at_campaign"
    )

    private val DYNAMIC_TRACKING_PARAM_PREFIXES = arrayOf(
        "utm_", "mtm_", "pk_", "hsa_", "oly_", "vero_", "ga_", "fb_action_", "sc_"
    )

    private val PROTECTED_AUTH_PARAMS = hashSetOf(
        "code", "state", "token", "access_token", "id_token", "refresh_token",
        "redirect_uri", "client_id", "scope", "nonce", "session_id",
        "paymentid", "payerid", "token_type", "response_type"
    )

    private val ESSENTIAL_3P_CDNS = hashSetOf(
        "gstatic.com", "gstatic.cn", "googleapis.com", "googleusercontent.com",
        "maps.googleapis.com", "maps.gstatic.com", "gvt1.com", "gvt2.com",
        "googlezip.net", "ampproject.org", "googledomains.com", "withgoogle.com",
        "google.com", "ggpht.com", "googlevideo.com", "ytimg.com",
        "microsoft.com", "microsoftonline.com", "live.com", "office.com",
        "office365.com", "office.net", "outlook.com", "bing.com", "bing.net",
        "msn.com", "sharepoint.com", "sharepointonline.com", "onedrive.com",
        "azure.com", "azureedge.net", "msauth.net", "msftauth.net",
        "msecnd.net", "windows.net", "s-microsoft.com", "skype.com",
        "microsoftazuread-sso.com", "trafficmanager.net", "akadns.net",
        "cloudflare.com", "cloudflare.net", "cdnjs.cloudflare.com", "cf-assets.com",
        "jsdelivr.net", "unpkg.com", "bootstrapcdn.com", "jquery.com", "code.jquery.com",
        "fonts.googleapis.com", "fonts.gstatic.com", "fonts.bunny.net", "typekit.net",
        "cloudfront.net", "amazonaws.com", "akamaized.net", "akamaitechnologies.com",
        "akamaihd.net", "edgekey.net", "edgesuite.net", "fastly.net", "fastlylb.net",
        "paypal.com", "paypalobjects.com", "braintreepayments.com", "stripe.com", "stripe.network",
        "recaptcha.net", "hcaptcha.com", "challenges.cloudflare.com", "turnstile.com", "arkoselabs.com",
        "fbcdn.net", "fbsbx.com", "cdninstagram.com", "githubassets.com", "githubusercontent.com",
        "auth0.com", "okta.com", "oktacdn.com", "twimg.com", "tiktokcdn.com", "redditstatic.com",
        "licdn.com", "scdn.co", "sndcdn.com", "discordapp.com", "discordapp.net", "dropboxstatic.com",
        "sstatic.net", "wikimedia.org", "twitchcdn.net", "jtvnw.net", "vimeocdn.com",
        "nflxext.com", "nflximg.net", "nflxvideo.net", "razorpay.com", "sslcommerz.com",
        "whatsapp.net", "static.whatsapp.net", "canva.com", "figma.com"
    )

    private val EXPLICIT_AD_OR_TRACKER_HOSTS = hashSetOf(
        "doubleclick.net", "googlesyndication.com", "googleadservices.com", "googletagservices.com",
        "google-analytics.com", "googletagmanager.com", "adservice.google.com", "adservice.google.com.bd",
        "analytics.google.com", "pagead2.googlesyndication.com", "2mdn.net", "admob.com",
        "bat.bing.com", "c.bing.com", "clarity.ms", "c.clarity.ms", "ads.microsoft.com",
        "connect.facebook.net", "analytics.facebook.com", "pixel.facebook.com", "an.facebook.com",
        "analytics.tiktok.com", "ads.tiktok.com", "business-api.tiktok.com",
        "ads-twitter.com", "analytics.twitter.com", "ads.linkedin.com", "px.ads.linkedin.com",
        "amazon-adsystem.com", "fls-na.amazon.com", "fls-eu.amazon.com"
    )

    fun isExplicitAdOrTrackerHost(rawHost: String?): Boolean {
        val h = rawHost?.lowercase()?.trim()?.removePrefix("www.").orEmpty()
        if (h.isEmpty()) return false
        return hostMatchesSet(h, EXPLICIT_AD_OR_TRACKER_HOSTS)
    }

    private val GOOGLE_TLD_REGEX = Regex("""(?:^|\.)google(?:\.[a-z]{2,4}(?:\.[a-z]{2})?)?$""")

    fun isGoogleEcosystemHost(rawHost: String?): Boolean {
        val h = rawHost?.lowercase()?.trim().orEmpty()
        if (h.isEmpty()) return false
        return GOOGLE_TLD_REGEX.containsMatchIn(h) ||
            hostIsOrSubdomainOf(h, "googleapis.com") ||
            hostIsOrSubdomainOf(h, "googleapis.cn") ||
            hostIsOrSubdomainOf(h, "gstatic.com") ||
            hostIsOrSubdomainOf(h, "gstatic.cn") ||
            hostIsOrSubdomainOf(h, "googleusercontent.com") ||
            hostIsOrSubdomainOf(h, "ggpht.com") ||
            hostIsOrSubdomainOf(h, "gvt1.com") ||
            hostIsOrSubdomainOf(h, "gvt2.com") ||
            hostIsOrSubdomainOf(h, "googlezip.net") ||
            hostIsOrSubdomainOf(h, "ampproject.org") ||
            hostIsOrSubdomainOf(h, "withgoogle.com") ||
            hostIsOrSubdomainOf(h, "withyoutube.com") ||
            hostIsOrSubdomainOf(h, "youtube-nocookie.com") ||
            hostIsOrSubdomainOf(h, "googledomains.com") ||
            hostIsOrSubdomainOf(h, "google.dev") ||
            hostIsOrSubdomainOf(h, "google.ai") ||
            hostIsOrSubdomainOf(h, "goo.gl") ||
            hostIsOrSubdomainOf(h, "firebaseapp.com") ||
            hostIsOrSubdomainOf(h, "firebaseio.com") ||
            hostIsOrSubdomainOf(h, "web.app") ||
            hostIsOrSubdomainOf(h, "cloudfunctions.net") ||
            hostIsOrSubdomainOf(h, "run.app") ||
            hostIsOrSubdomainOf(h, "appspot.com") ||
            hostIsOrSubdomainOf(h, "android.com") ||
            hostIsOrSubdomainOf(h, "chromium.org") ||
            hostIsOrSubdomainOf(h, "tensorflow.org") ||
            hostIsOrSubdomainOf(h, "kaggle.com")
    }

    fun isMicrosoftEcosystemHost(rawHost: String?): Boolean {
        val h = rawHost?.lowercase()?.trim().orEmpty()
        if (h.isEmpty()) return false
        return hostIsOrSubdomainOf(h, "microsoft.com") ||
            hostIsOrSubdomainOf(h, "microsoftonline.com") ||
            hostIsOrSubdomainOf(h, "live.com") ||
            hostIsOrSubdomainOf(h, "office.com") ||
            hostIsOrSubdomainOf(h, "office365.com") ||
            hostIsOrSubdomainOf(h, "office.net") ||
            hostIsOrSubdomainOf(h, "outlook.com") ||
            hostIsOrSubdomainOf(h, "bing.com") ||
            hostIsOrSubdomainOf(h, "bing.net") ||
            hostIsOrSubdomainOf(h, "msn.com") ||
            hostIsOrSubdomainOf(h, "sharepoint.com") ||
            hostIsOrSubdomainOf(h, "sharepointonline.com") ||
            hostIsOrSubdomainOf(h, "onedrive.com") ||
            hostIsOrSubdomainOf(h, "azure.com") ||
            hostIsOrSubdomainOf(h, "azureedge.net") ||
            hostIsOrSubdomainOf(h, "msauth.net") ||
            hostIsOrSubdomainOf(h, "msftauth.net") ||
            hostIsOrSubdomainOf(h, "msecnd.net") ||
            hostIsOrSubdomainOf(h, "windows.net") ||
            hostIsOrSubdomainOf(h, "s-microsoft.com") ||
            hostIsOrSubdomainOf(h, "skype.com") ||
            hostIsOrSubdomainOf(h, "microsoftazuread-sso.com") ||
            hostIsOrSubdomainOf(h, "trafficmanager.net") ||
            hostIsOrSubdomainOf(h, "akadns.net")
    }

    private val MULTI_PART_TLDS = hashSetOf(
        "co.uk", "org.uk", "ac.uk", "com.bd", "org.bd", "gov.bd", "edu.bd",
        "com.au", "net.au", "co.in", "com.br", "co.jp", "ne.jp", "com.sg"
    )

    fun extractRegistrableDomain(rawHostOrUrl: String?): String {
        val h = extractHost(rawHostOrUrl.orEmpty()).removePrefix("www.")
        if (h.isEmpty() || IPV4_SIMPLE_REGEX.matches(h)) return h
        val parts = h.split('.').filter { it.isNotEmpty() }
        if (parts.size <= 2) return h
        val lastTwo = "${parts[parts.size - 2]}.${parts[parts.size - 1]}"
        return if (MULTI_PART_TLDS.contains(lastTwo) && parts.size >= 3) {
            "${parts[parts.size - 3]}.$lastTwo"
        } else {
            lastTwo
        }
    }

    fun observeThirdPartySubresource(
        urlStr: String,
        pageHost: String,
        acceptHeader: String = "",
        secFetchDest: String = "",
        prefs: SharedPreferences? = null,
        tabId: String = activeStatsTabId
    ) {
        if (!adBlockEnabled || !privacyBadgerEnabled) return
        val pageRoot = extractRegistrableDomain(pageHost)
        val subHost = extractHost(urlStr)
        val subRoot = extractRegistrableDomain(subHost)
        if (pageRoot.isEmpty() || subRoot.isEmpty() || pageRoot == subRoot) return
        if (isPrivateOrLocalNetworkHost(subHost) ||
            hostMatchesSet(subHost, ESSENTIAL_3P_CDNS) ||
            shouldAllowThirdPartyCookiesForPage(subHost) ||
            shouldAllowThirdPartyCookiesForPage(pageHost) ||
            isStreamingOrAuthHost(subHost)
        ) {
            return
        }
        val dest = secFetchDest.lowercase()
        val accept = acceptHeader.lowercase()
        val lower = urlStr.lowercase()
        val hasBehavioralSignal = dest == "script" || dest == "empty" || dest == "beacon" ||
            lower.contains("collect") || lower.contains("pixel") || lower.contains("beacon") ||
            lower.contains("track") || lower.contains("sync") || lower.contains("uid=") ||
            lower.contains("cid=") || accept.contains("javascript")
        if (!hasBehavioralSignal) return

        val sites = heuristicSiteMemory.getOrPut(subRoot) { ConcurrentHashMap.newKeySet() }
        val added = sites.add(pageRoot)
        if (added) {
            if (sites.size >= HEURISTIC_SITE_THRESHOLD && heuristicBlockedHosts.add(subRoot)) {
                appendShieldEvent(
                    tabId.ifBlank { activeStatsTabId },
                    "heuristic",
                    subRoot,
                    "Auto-flagged cross-site tracker (seen on ${sites.size} sites)"
                )
            }
            if (heuristicSiteMemory.size > MAX_HEURISTIC_HOSTS) {
                val oldestKey = heuristicSiteMemory.keys.firstOrNull { !heuristicBlockedHosts.contains(it) }
                if (oldestKey != null) heuristicSiteMemory.remove(oldestKey)
            }
            saveHeuristicMemoryIfNeeded(prefs, force = sites.size == HEURISTIC_SITE_THRESHOLD)
        }
    }

    fun isHeuristicBlockedHost(host: String, pageHost: String = ""): Boolean {
        if (!privacyBadgerEnabled || host.isEmpty()) return false
        val subRoot = extractRegistrableDomain(host)
        val pageRoot = extractRegistrableDomain(pageHost)
        if (subRoot.isEmpty() || subRoot == pageRoot) return false
        if (isExplicitAdOrTrackerHost(host)) return true
        if (hostMatchesSet(host, ESSENTIAL_3P_CDNS) ||
            isGoogleEcosystemHost(host) ||
            isMicrosoftEcosystemHost(host) ||
            shouldAllowThirdPartyCookiesForPage(host) ||
            isHostAllowOverridden(pageRoot)
        ) return false
        return heuristicBlockedHosts.contains(subRoot) || hostMatchesSet(host, heuristicBlockedHosts)
    }

    fun shouldBlockThirdPartyScript(
        urlStr: String,
        request: android.webkit.WebResourceRequest?,
        pageHost: String,
        siteCtrl: SiteControlRule
    ): Boolean {
        if (!siteCtrl.blockThirdPartyScripts && !blockThirdPartyScriptsGlobalEnabled) return false
        val reqHost = extractHost(urlStr)
        val reqRoot = extractRegistrableDomain(reqHost)
        val pageRoot = extractRegistrableDomain(pageHost)
        if (reqRoot.isEmpty() || pageRoot.isEmpty() || reqRoot == pageRoot) return false
        if (isPrivateOrLocalNetworkHost(reqHost) ||
            hostMatchesSet(reqHost, ESSENTIAL_3P_CDNS) ||
            shouldAllowThirdPartyCookiesForPage(reqHost) ||
            shouldAllowThirdPartyCookiesForPage(pageHost) ||
            hostMatchesSet(reqHost, hostAllowOverrides)
        ) {
            return false
        }
        val secDest = request?.requestHeaders?.get("Sec-Fetch-Dest")?.lowercase()
            ?: request?.requestHeaders?.get("sec-fetch-dest")?.lowercase()
            ?: ""
        val accept = request?.requestHeaders?.get("Accept")?.lowercase()
            ?: request?.requestHeaders?.get("accept")?.lowercase()
            ?: ""
        val path = urlStr.lowercase().substringBefore("#").substringBefore("?")
        return secDest == "script" ||
            path.endsWith(".js") ||
            path.endsWith(".mjs") ||
            accept.contains("javascript")
    }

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
        if (h.isEmpty() || isExplicitAdOrTrackerHost(h)) return false
        return hostIsOrSubdomainOf(h, "youtube.com") ||
            hostIsOrSubdomainOf(h, "youtu.be") ||
            hostIsOrSubdomainOf(h, "googlevideo.com") ||
            hostIsOrSubdomainOf(h, "ytimg.com") ||
            hostIsOrSubdomainOf(h, "ggpht.com") ||
            hostIsOrSubdomainOf(h, "facebook.com") ||
            hostIsOrSubdomainOf(h, "fb.com") ||
            hostIsOrSubdomainOf(h, "fb.watch") ||
            hostIsOrSubdomainOf(h, "fbcdn.net") ||
            hostIsOrSubdomainOf(h, "fbsbx.com") ||
            hostIsOrSubdomainOf(h, "messenger.com") ||
            hostIsOrSubdomainOf(h, "instagram.com") ||
            hostIsOrSubdomainOf(h, "cdninstagram.com") ||
            hostIsOrSubdomainOf(h, "accounts.google.com") ||
            isGoogleEcosystemHost(h) ||
            isMicrosoftEcosystemHost(h) ||
            hostIsOrSubdomainOf(h, "twitch.tv") ||
            hostIsOrSubdomainOf(h, "vimeo.com") ||
            hostIsOrSubdomainOf(h, "spotify.com") ||
            hostIsOrSubdomainOf(h, "soundcloud.com") ||
            hostIsOrSubdomainOf(h, "netflix.com") ||
            hostIsOrSubdomainOf(h, "x.com") ||
            hostIsOrSubdomainOf(h, "twitter.com") ||
            hostIsOrSubdomainOf(h, "tiktok.com") ||
            hostIsOrSubdomainOf(h, "reddit.com") ||
            hostIsOrSubdomainOf(h, "linkedin.com") ||
            hostIsOrSubdomainOf(h, "discord.com") ||
            hostIsOrSubdomainOf(h, "telegram.org") ||
            hostIsOrSubdomainOf(h, "whatsapp.com") ||
            hostIsOrSubdomainOf(h, "zoom.us") ||
            hostIsOrSubdomainOf(h, "auth0.com") ||
            hostIsOrSubdomainOf(h, "okta.com")
    }

    fun isAiPlatformHost(rawHost: String?): Boolean {
        val h = rawHost?.lowercase()?.trim().orEmpty()
        if (h.isEmpty()) return false
        return hostIsOrSubdomainOf(h, "mistral.ai") ||
            hostIsOrSubdomainOf(h, "chatgpt.com") ||
            hostIsOrSubdomainOf(h, "openai.com") ||
            hostIsOrSubdomainOf(h, "oaistatic.com") ||
            hostIsOrSubdomainOf(h, "oaiusercontent.com") ||
            hostIsOrSubdomainOf(h, "claude.ai") ||
            hostIsOrSubdomainOf(h, "anthropic.com") ||
            hostIsOrSubdomainOf(h, "deepseek.com") ||
            hostIsOrSubdomainOf(h, "perplexity.ai") ||
            hostIsOrSubdomainOf(h, "grok.com") ||
            hostIsOrSubdomainOf(h, "x.ai") ||
            hostIsOrSubdomainOf(h, "qwen.ai") ||
            hostIsOrSubdomainOf(h, "huggingface.co") ||
            hostIsOrSubdomainOf(h, "hf.co") ||
            hostIsOrSubdomainOf(h, "duck.ai") ||
            hostIsOrSubdomainOf(h, "poe.com") ||
            hostIsOrSubdomainOf(h, "meta.ai") ||
            hostIsOrSubdomainOf(h, "copilot.microsoft.com") ||
            hostIsOrSubdomainOf(h, "gemini.google.com") ||
            hostIsOrSubdomainOf(h, "notebooklm.google.com") ||
            hostIsOrSubdomainOf(h, "character.ai")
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
            lower.contains("/recaptcha/") ||
            lower.contains("/cdn-cgi/challenge-platform/") ||
            lower.contains("/cdn-cgi/bm/")
        ) {
            return true
        }
        if (isExplicitAdOrTrackerHost(host)) return false
        if (isAiPlatformHost(host) ||
            isGoogleEcosystemHost(host) ||
            isMicrosoftEcosystemHost(host) ||
            hostIsOrSubdomainOf(host, "github.com") ||
            hostIsOrSubdomainOf(host, "apple.com") ||
            hostIsOrSubdomainOf(host, "icloud.com") ||
            hostIsOrSubdomainOf(host, "paypal.com") ||
            hostIsOrSubdomainOf(host, "paypal.me") ||
            hostIsOrSubdomainOf(host, "paypalobjects.com") ||
            hostIsOrSubdomainOf(host, "braintreepayments.com") ||
            hostIsOrSubdomainOf(host, "stripe.com") ||
            hostIsOrSubdomainOf(host, "bkash.com") ||
            hostIsOrSubdomainOf(host, "bka.sh") ||
            hostIsOrSubdomainOf(host, "nagad.com.bd") ||
            hostIsOrSubdomainOf(host, "mynagad.com") ||
            hostIsOrSubdomainOf(host, "dutchbanglabank.com") ||
            hostIsOrSubdomainOf(host, "razorpay.com") ||
            hostIsOrSubdomainOf(host, "sslcommerz.com") ||
            hostIsOrSubdomainOf(host, "payoneer.com") ||
            hostIsOrSubdomainOf(host, "wise.com") ||
            hostIsOrSubdomainOf(host, "canva.com") ||
            hostIsOrSubdomainOf(host, "figma.com") ||
            hostIsOrSubdomainOf(host, "notion.so") ||
            hostIsOrSubdomainOf(host, "dropbox.com") ||
            hostIsOrSubdomainOf(host, "adobe.com") ||
            hostIsOrSubdomainOf(host, "stackoverflow.com") ||
            hostIsOrSubdomainOf(host, "wikipedia.org") ||
            hostIsOrSubdomainOf(host, "amazon.com")
        ) {
            return true
        }
        return isStreamingOrAuthHost(host)
    }

    fun shouldAllowThirdPartyCookiesForPage(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val host = extractHost(url)
        if (isExplicitAdOrTrackerHost(host)) return false
        return hostIsOrSubdomainOf(host, "youtube.com") ||
            hostIsOrSubdomainOf(host, "youtu.be") ||
            hostIsOrSubdomainOf(host, "facebook.com") ||
            hostIsOrSubdomainOf(host, "fb.com") ||
            hostIsOrSubdomainOf(host, "fb.watch") ||
            hostIsOrSubdomainOf(host, "instagram.com") ||
            hostIsOrSubdomainOf(host, "messenger.com") ||
            hostIsOrSubdomainOf(host, "x.com") ||
            hostIsOrSubdomainOf(host, "twitter.com") ||
            hostIsOrSubdomainOf(host, "tiktok.com") ||
            hostIsOrSubdomainOf(host, "reddit.com") ||
            hostIsOrSubdomainOf(host, "linkedin.com") ||
            hostIsOrSubdomainOf(host, "discord.com") ||
            hostIsOrSubdomainOf(host, "telegram.org") ||
            hostIsOrSubdomainOf(host, "whatsapp.com") ||
            hostIsOrSubdomainOf(host, "spotify.com") ||
            hostIsOrSubdomainOf(host, "netflix.com") ||
            hostIsOrSubdomainOf(host, "zoom.us") ||
            hostIsOrSubdomainOf(host, "canva.com") ||
            hostIsOrSubdomainOf(host, "figma.com") ||
            hostIsOrSubdomainOf(host, "notion.so") ||
            hostIsOrSubdomainOf(host, "dropbox.com") ||
            hostIsOrSubdomainOf(host, "adobe.com") ||
            hostIsOrSubdomainOf(host, "amazon.com") ||
            hostIsOrSubdomainOf(host, "auth0.com") ||
            hostIsOrSubdomainOf(host, "okta.com") ||
            isAiPlatformHost(host) ||
            isGoogleEcosystemHost(host) ||
            isMicrosoftEcosystemHost(host) ||
            hostIsOrSubdomainOf(host, "github.com") ||
            hostIsOrSubdomainOf(host, "apple.com") ||
            hostIsOrSubdomainOf(host, "icloud.com") ||
            hostIsOrSubdomainOf(host, "yahoo.com") ||
            hostIsOrSubdomainOf(host, "paypal.com") ||
            hostIsOrSubdomainOf(host, "paypal.me") ||
            hostIsOrSubdomainOf(host, "paypalobjects.com") ||
            hostIsOrSubdomainOf(host, "braintreepayments.com") ||
            hostIsOrSubdomainOf(host, "stripe.com") ||
            hostIsOrSubdomainOf(host, "bkash.com") ||
            hostIsOrSubdomainOf(host, "bka.sh") ||
            hostIsOrSubdomainOf(host, "nagad.com.bd") ||
            hostIsOrSubdomainOf(host, "mynagad.com") ||
            hostIsOrSubdomainOf(host, "dutchbanglabank.com") ||
            hostIsOrSubdomainOf(host, "razorpay.com") ||
            hostIsOrSubdomainOf(host, "sslcommerz.com") ||
            hostIsOrSubdomainOf(host, "payoneer.com") ||
            hostIsOrSubdomainOf(host, "wise.com")
    }

    fun shouldAllowForceDarkForUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return true
        val host = extractHost(url)
        // YouTube, Meta, Google Maps/Studio/Docs, and creative canvases handle native dark mode; algorithmic darkening breaks UI/tiles
        return !(hostIsOrSubdomainOf(host, "youtube.com") ||
            hostIsOrSubdomainOf(host, "youtu.be") ||
            hostIsOrSubdomainOf(host, "facebook.com") ||
            hostIsOrSubdomainOf(host, "fb.com") ||
            hostIsOrSubdomainOf(host, "fb.watch") ||
            hostIsOrSubdomainOf(host, "instagram.com") ||
            hostIsOrSubdomainOf(host, "messenger.com") ||
            host.startsWith("maps.google.") ||
            host.startsWith("earth.google.") ||
            host == ("ai" + "studio.google.com") ||
            host == "studio.youtube.com" ||
            host == "docs.google.com" ||
            host == "drive.google.com" ||
            host == "colab.research.google.com" ||
            host == "console.cloud.google.com" ||
            host == "console.firebase.google.com" ||
            hostIsOrSubdomainOf(host, "figma.com") ||
            hostIsOrSubdomainOf(host, "canva.com"))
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
                recordBlockedHit(tabId, host, "malware")
                return true
            }

            if (host == "appassets.androidplatform.net" || host == "omarvio-browser.pages.dev") {
                return false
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

            val isExplicitAdTracker = isExplicitAdOrTrackerHost(host)
            val isFirstPartyGoogle = !isExplicitAdTracker &&
                activePageHost.isNotEmpty() &&
                isGoogleEcosystemHost(host) &&
                (isGoogleEcosystemHost(activePageHost) ||
                    hostIsOrSubdomainOf(activePageHost, "youtube.com") ||
                    hostIsOrSubdomainOf(activePageHost, "youtu.be")) &&
                !path.startsWith("/pagead/") &&
                !path.startsWith("/ptracking")
            val isFirstPartyMeta = !isExplicitAdTracker &&
                activePageHost.isNotEmpty() &&
                (hostIsOrSubdomainOf(host, "facebook.com") ||
                    hostIsOrSubdomainOf(host, "fb.com") ||
                    hostIsOrSubdomainOf(host, "fb.watch") ||
                    hostIsOrSubdomainOf(host, "messenger.com") ||
                    hostIsOrSubdomainOf(host, "instagram.com")) &&
                (hostIsOrSubdomainOf(activePageHost, "facebook.com") ||
                    hostIsOrSubdomainOf(activePageHost, "fb.com") ||
                    hostIsOrSubdomainOf(activePageHost, "fb.watch") ||
                    hostIsOrSubdomainOf(activePageHost, "messenger.com") ||
                    hostIsOrSubdomainOf(activePageHost, "instagram.com")) &&
                !path.startsWith("/tr") &&
                !path.startsWith("/ads/") &&
                !path.startsWith("/adserver/")
            val isFirstPartySearchOrSameHost = isFirstPartyGoogle || isFirstPartyMeta || (!isExplicitAdTracker &&
                activePageHost.isNotEmpty() &&
                (host == activePageHost || hostIsOrSubdomainOf(host, activePageHost) || hostIsOrSubdomainOf(activePageHost, host)) &&
                (hostIsOrSubdomainOf(host, "google.com") ||
                    host.contains(".google.") ||
                    hostIsOrSubdomainOf(host, "bing.com") ||
                    hostIsOrSubdomainOf(host, "microsoft.com") ||
                    hostIsOrSubdomainOf(host, "live.com") ||
                    hostIsOrSubdomainOf(host, "microsoftonline.com") ||
                    hostIsOrSubdomainOf(host, "office.com") ||
                    hostIsOrSubdomainOf(host, "outlook.com") ||
                    hostIsOrSubdomainOf(host, "duckduckgo.com") ||
                    hostIsOrSubdomainOf(host, "search.brave.com") ||
                    hostIsOrSubdomainOf(host, "ecosia.org") ||
                    hostIsOrSubdomainOf(host, "startpage.com")))

            var matchedCategory: String? = null
            if (!isFirstPartySearchOrSameHost) {
                when {
                    easyListEnabled && (hostMatchesSet(host, EASYLIST_AD_HOSTS) || hostMatchesSet(host, dynamicEasyList)) ->
                        matchedCategory = "ad"
                    easyPrivacyEnabled && (hostMatchesSet(host, EASYPRIVACY_HOSTS) || hostMatchesSet(host, dynamicEasyPrivacy)) ->
                        matchedCategory = "tracker"
                    privacyBadgerEnabled && (hostMatchesSet(host, PRIVACY_BADGER_HOSTS) || hostMatchesSet(host, dynamicPrivacyBadger)) ->
                        matchedCategory = "fingerprint"
                    peterLoweEnabled && (hostMatchesSet(host, PETER_LOWE_HOSTS) || hostMatchesSet(host, dynamicPeterLowe)) ->
                        matchedCategory = "ad"
                    adguardListEnabled && (hostMatchesSet(host, ADGUARD_HOSTS) || hostMatchesSet(host, dynamicAdGuard)) ->
                        matchedCategory = "tracker"
                    regionalListEnabled && (hostMatchesSet(host, REGIONAL_AD_HOSTS) || hostMatchesSet(host, dynamicRegional)) ->
                        matchedCategory = "ad"
                    cnameShieldEnabled && isCnameCloakedTracker(host, activePageHost) ->
                        matchedCategory = "cname"
                    privacyBadgerEnabled && isHeuristicBlockedHost(host, activePageHost) ->
                        matchedCategory = "heuristic"
                    (easyPrivacyEnabled || privacyBadgerEnabled) &&
                        (host == "facebook.com" || host.endsWith(".facebook.com")) &&
                        path.startsWith("/tr") &&
                        !(hostIsOrSubdomainOf(activePageHost, "facebook.com") || hostIsOrSubdomainOf(activePageHost, "fb.com")) ->
                        matchedCategory = "tracker"
                    isExplicitAdTracker && (easyListEnabled || easyPrivacyEnabled || privacyBadgerEnabled) ->
                        matchedCategory = "tracker"
                }
            }

            if (matchedCategory != null) {
                recordBlockedHit(tabId, host, matchedCategory)
                return true
            }

            // Bounded path+query matching without allocating lowercased copies of 2KB+ streaming URLs
            if (!isFirstPartySearchOrSameHost) {
                val queryPart = uri.encodedQuery.orEmpty()
                val checkSlice = if (queryPart.length > 240) "$path?${queryPart.substring(0, 240)}" else "$path?$queryPart"
                if (easyListEnabled && !onYouTubePage) {
                    for (kw in AD_PATH_KEYWORDS) {
                        if (checkSlice.contains(kw, ignoreCase = true)) {
                            recordBlockedHit(tabId, host, "ad")
                            return true
                        }
                    }
                }
                if (easyPrivacyEnabled || privacyBadgerEnabled) {
                    for (kw in TRACKER_PATH_KEYWORDS) {
                        if (checkSlice.contains(kw, ignoreCase = true)) {
                            recordBlockedHit(tabId, host, "tracker")
                            return true
                        }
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
        tabBlockedCounts.remove(tabId)
        tabFingerprintCounts.remove(tabId)
        tabPageHosts.remove(tabId)
        if (tabId == activeStatsTabId) {
            _activeTabBlockedCountFlow.value = 0
            _activeTabFingerprintCountFlow.value = 0
        }
    }

    private fun recordBlockedHost(tabId: String, host: String, category: String, bytesHint: Long = 0L) {
        val cleanHost = host.lowercase().removePrefix("www.").ifBlank {
            category.lowercase().trim().ifBlank { "blocked-request" }
        }
        val map = tabTrackerLogs.getOrPut(tabId) { ConcurrentHashMap() }
        val entry = map.getOrPut(cleanHost) {
            TrackerLogItem(cleanHost, inferCompany(cleanHost), category)
        }
        synchronized(entry) {
            entry.count += 1
            if (bytesHint > 0L) {
                entry.bytesSaved += bytesHint
            }
        }
    }

    private fun buildTrackerReportJsonInternal(
        reportTabId: String,
        list: List<TrackerLogItem>,
        totalBlocked: Int,
        totalBytes: Long,
        fpCount: Int
    ): String {
        val totalFpCount = fingerprintAttemptCount.get()
        val (heuristicObserved, heuristicBlocked) = getHeuristicMemoryStats()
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
        val eventsArr = JSONArray()
        val recentSnapshot = synchronized(shieldEventsLock) {
            shieldEventsDeque.take(25)
        }
        recentSnapshot.forEach { ev ->
            eventsArr.put(JSONObject().apply {
                put("ts", ev.timestampMs)
                put("tabId", ev.tabId)
                put("category", ev.category)
                put("host", ev.host)
                put("detail", ev.detail)
            })
        }
        return JSONObject().apply {
            put("tabId", reportTabId)
            put("score", baseScore)
            put("grade", grade)
            put("totalBlocked", totalBlocked)
            put("totalBytesSaved", totalBytes)
            put("fingerprintCount", fpCount)
            put("totalFingerprintCount", totalFpCount)
            put("heuristicObservedCount", heuristicObserved)
            put("heuristicBlockedCount", heuristicBlocked)
            put("entries", arr)
            put("recentEvents", eventsArr)
        }.toString()
    }

    fun getTabTrackerReportJson(tabId: String = "active"): String {
        val map = tabTrackerLogs[tabId]
        val list = map?.values?.toList()?.sortedByDescending { it.count } ?: emptyList()
        val loggedCount = list.sumOf { it.count }
        val totalBlocked = maxOf(loggedCount, getTabBlockedCount(tabId))
        val totalBytes = list.sumOf { it.bytesSaved }
        val tabFpCount = getTabFingerprintCount(tabId)
        return buildTrackerReportJsonInternal(tabId, list, totalBlocked, totalBytes, tabFpCount)
    }

    fun getGlobalTrackerReportJson(): String {
        val merged = HashMap<String, TrackerLogItem>()
        tabTrackerLogs.values.forEach { tabMap ->
            tabMap.values.forEach { item ->
                val countSnapshot: Int
                val bytesSnapshot: Long
                synchronized(item) {
                    countSnapshot = item.count
                    bytesSnapshot = item.bytesSaved
                }
                val agg = merged.getOrPut(item.host) {
                    TrackerLogItem(item.host, item.company, item.category, 0, 0L)
                }
                agg.count += countSnapshot
                agg.bytesSaved += bytesSnapshot
            }
        }
        val list = merged.values.sortedByDescending { it.count }
        val totalBlocked = maxOf(blockedCount.get(), list.sumOf { it.count })
        val totalBytes = list.sumOf { it.bytesSaved }
        return buildTrackerReportJsonInternal(
            reportTabId = "global",
            list = list,
            totalBlocked = totalBlocked,
            totalBytes = totalBytes,
            fpCount = fingerprintAttemptCount.get()
        )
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

    fun isCompatibilityModeEnabled(rawUrlOrHost: String?): Boolean {
        val host = extractHost(rawUrlOrHost.orEmpty()).removePrefix("www.")
        if (host.isEmpty()) return false
        if (hostAllowOverrides.contains(host)) return true
        val rule = siteControlsMap[host] ?: return false
        return !rule.blockTrackers && !rule.blockThirdPartyCookies && !rule.fingerprintResist
    }

    fun setCompatibilityMode(rawUrlOrHost: String?, enabled: Boolean, prefs: SharedPreferences? = null) {
        val host = extractHost(rawUrlOrHost.orEmpty()).removePrefix("www.")
        if (host.isEmpty()) return
        if (enabled) {
            hostAllowOverrides.add(host)
            siteControlsMap[host] = SiteControlRule(
                blockThirdPartyCookies = false,
                blockTrackers = false,
                allowJavaScript = true,
                blockPopups = false,
                fingerprintResist = false,
                blockThirdPartyScripts = false
            )
        } else {
            hostAllowOverrides.remove(host)
            siteControlsMap.remove(host)
        }
        if (prefs != null) {
            saveSiteControlsMapToPrefs(prefs)
        }
    }

    fun setHostThirdPartyScriptBlocking(rawHostOrUrl: String, blockScripts: Boolean, prefs: SharedPreferences? = null) {
        val host = extractHost(rawHostOrUrl).removePrefix("www.")
        if (host.isEmpty()) return
        val existing = getSiteControlForHost(host)
        val updated = existing.copy(blockThirdPartyScripts = blockScripts)
        siteControlsMap[host] = updated
        if (prefs != null) {
            saveSiteControlsMapToPrefs(prefs)
        }
    }

    private fun saveSiteControlsMapToPrefs(prefs: SharedPreferences) {
        try {
            val out = JSONObject()
            siteControlsMap.forEach { (h, r) ->
                out.put(h, JSONObject().apply {
                    put("blockThirdPartyCookies", r.blockThirdPartyCookies)
                    put("blockTrackers", r.blockTrackers)
                    put("allowJavaScript", r.allowJavaScript)
                    put("blockPopups", r.blockPopups)
                    put("fingerprintResist", r.fingerprintResist)
                    put("blockThirdPartyScripts", r.blockThirdPartyScripts)
                })
            }
            prefs.edit().putString(PREF_SITE_CONTROLS, out.toString()).apply()
        } catch (_: Exception) {
        }
    }

    fun setSiteControlsJson(jsonStr: String, prefs: SharedPreferences? = null) {
        try {
            val obj = JSONObject(jsonStr)
            siteControlsMap.clear()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val rawKey = keys.next()
                val host = extractHost(rawKey).removePrefix("www.")
                if (host.isEmpty()) continue
                val ruleObj = obj.optJSONObject(rawKey) ?: continue
                siteControlsMap[host] = SiteControlRule(
                    blockThirdPartyCookies = ruleObj.optBoolean("blockThirdPartyCookies", true),
                    blockTrackers = ruleObj.optBoolean("blockTrackers", true),
                    allowJavaScript = ruleObj.optBoolean("allowJavaScript", true),
                    blockPopups = ruleObj.optBoolean("blockPopups", true),
                    fingerprintResist = ruleObj.optBoolean("fingerprintResist", true),
                    blockThirdPartyScripts = ruleObj.optBoolean("blockThirdPartyScripts", false)
                )
            }
            if (prefs != null) {
                prefs.edit().putString(PREF_SITE_CONTROLS, obj.toString()).apply()
            }
        } catch (_: Exception) {}
    }

    fun getSiteControlForHost(
        rawUrlOrHost: String?,
        defaultBlockThirdPartyCookies: Boolean = cookieRejecterEnabled,
        defaultAllowJs: Boolean = true
    ): SiteControlRule {
        val host = extractHost(rawUrlOrHost.orEmpty()).removePrefix("www.")
        val baseBlockTrackers = adBlockEnabled && !isHostAllowOverridden(host)
        val defaults = SiteControlRule(
            blockThirdPartyCookies = defaultBlockThirdPartyCookies,
            blockTrackers = baseBlockTrackers,
            allowJavaScript = defaultAllowJs,
            blockPopups = true,
            fingerprintResist = chameleonEnabled,
            blockThirdPartyScripts = blockThirdPartyScriptsGlobalEnabled
        )
        if (host.isEmpty()) return defaults
        var match = siteControlsMap[host]
        if (match == null) {
            var dotIdx = host.indexOf('.')
            while (dotIdx != -1) {
                val parent = host.substring(dotIdx + 1)
                val found = siteControlsMap[parent]
                if (found != null) {
                    match = found
                    break
                }
                dotIdx = host.indexOf('.', dotIdx + 1)
            }
        }
        val effective = match ?: defaults
        return effective.copy(
            blockTrackers = effective.blockTrackers && !isHostAllowOverridden(host),
            blockThirdPartyScripts = effective.blockThirdPartyScripts || blockThirdPartyScriptsGlobalEnabled
        )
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
            sb.append("div[id*=\"credential_picker_container\"] { display: none !important; } ")
        }
        return sb.toString()
    }

    const val CHAMELEON_ANTI_FINGERPRINT_JS: String = """
        (function(){
            if (window.__omarvioChameleonActive) return;
            window.__omarvioChameleonActive = true;
            var hostStr = String((window.location && window.location.hostname) || 'omarvio').toLowerCase();
            var refStr = String((document && document.referrer) || '').toLowerCase();
            var compatEcoRe = /(?:^|\.)(paypal\.[a-z.]{2,6}|paypalobjects\.com|braintreepayments\.com|stripe\.com|google(?:\.[a-z.]{2,6})?|googleapis\.com|googleapis\.cn|gstatic\.com|gstatic\.cn|googleusercontent\.com|ggpht\.com|google\.dev|google\.ai|goo\.gl|firebaseapp\.com|firebaseio\.com|web\.app|cloudfunctions\.net|run\.app|appspot\.com|android\.com|chromium\.org|tensorflow\.org|kaggle\.com|youtube\.com|youtu\.be|withyoutube\.com|youtube-nocookie\.com|facebook\.com|fb\.com|fb\.watch|messenger\.com|instagram\.com|microsoft\.com|live\.com|microsoftonline\.com|office\.com|office365\.com|office\.net|outlook\.com|bing\.com|bing\.net|msn\.com|sharepoint\.com|sharepointonline\.com|onedrive\.com|azure\.com|azureedge\.net|msauth\.net|msftauth\.net|msecnd\.net|windows\.net|s-microsoft\.com|skype\.com|github\.com|apple\.com|icloud\.com|bkash\.com|bka\.sh|nagad\.com\.bd|mynagad\.com|dutchbanglabank\.com|recaptcha\.net|hcaptcha\.com|challenges\.cloudflare\.com|turnstile\.com|arkoselabs\.com|mistral\.ai|chatgpt\.com|openai\.com|oaistatic\.com|oaiusercontent\.com|claude\.ai|anthropic\.com|deepseek\.com|perplexity\.ai|grok\.com|x\.ai|qwen\.ai|huggingface\.co|hf\.co|duck\.ai|poe\.com|meta\.ai|character\.ai)$/i;
            if (compatEcoRe.test(hostStr) || (window.location && /\/cdn-cgi\/challenge-platform\//.test(String(window.location.pathname || '')))) {
                return;
            }
            var inCompatFrame = /(?:google\.|googleapis\.|gstatic\.|googleusercontent\.|microsoft\.|microsoftonline\.|msauth\.|msftauth\.|office\.|office365\.|live\.|outlook\.|bing\.|sharepoint\.|onedrive\.)/i.test(refStr);
            var hasMapsEmbed = false;
            try {
                hasMapsEmbed = Boolean(document.querySelector && document.querySelector('.gm-style, script[src*="maps.googleapis.com"], script[src*="maps.google."], iframe[src*="google.com/maps"], iframe[src*="maps.google."]'));
            } catch(e) {}
            var seed = 17;
            for (var i = 0; i < hostStr.length; i++) {
                seed = ((seed << 5) - seed + hostStr.charCodeAt(i)) | 0;
            }
            seed = (Math.abs(seed) % 997) + 17;
            var isFpEnabled = function() {
                return !window.__omarvioShieldCfg || window.__omarvioShieldCfg.chameleon !== false;
            };
            var isOffscreenWebglOn = function() {
                return !inCompatFrame && !hasMapsEmbed && (!window.__omarvioShieldCfg || window.__omarvioShieldCfg.offscreenWebgl !== false);
            };
            var isHwNormOn = function() {
                return !window.__omarvioShieldCfg || window.__omarvioShieldCfg.hardwareNorm !== false;
            };
            var reportFp = function(vec) {
                try {
                    if (!window.__omarvioFpReported) window.__omarvioFpReported = {};
                    if (window.__omarvioFpReported[vec]) return;
                    window.__omarvioFpReported[vec] = true;
                    if (window.OmarvioShieldTelemetry && typeof window.OmarvioShieldTelemetry.reportFingerprint === 'function') {
                        window.OmarvioShieldTelemetry.reportFingerprint(String(vec), String(location.href || ''));
                    }
                } catch(e) {}
            };
            var measureFontCalls = 0;
            try {
                var patchCanvas2D = function(Proto) {
                    if (!Proto || Proto.__omarvioCanvas2dPatched) return;
                    Proto.__omarvioCanvas2dPatched = true;
                    if (Proto.getImageData) {
                        var origGetImageData = Proto.getImageData;
                        Proto.getImageData = function() {
                            var data = origGetImageData.apply(this, arguments);
                            if (!isFpEnabled()) return data;
                            reportFp('canvas');
                            try {
                                if (data && data.data && data.data.length >= 4) {
                                    data.data[0] = (data.data[0] ^ (seed & 1));
                                    data.data[3] = Math.max(0, Math.min(255, data.data[3] - (seed % 2)));
                                }
                            } catch(e) {}
                            return data;
                        };
                    }
                    if (Proto.measureText) {
                        var origMeasure = Proto.measureText;
                        Proto.measureText = function() {
                            var m = origMeasure.apply(this, arguments);
                            if (!isFpEnabled()) return m;
                            measureFontCalls++;
                            if (measureFontCalls >= 14) reportFp('fonts');
                            try {
                                var jv = ((seed % 7) - 3) * 0.0001;
                                var w = m.width + jv;
                                return Object.create(m, { width: { get: function() { return w; } } });
                            } catch(e) { return m; }
                        };
                    }
                };
                if (typeof CanvasRenderingContext2D !== 'undefined') patchCanvas2D(CanvasRenderingContext2D.prototype);
                if (isOffscreenWebglOn() && typeof OffscreenCanvasRenderingContext2D !== 'undefined') patchCanvas2D(OffscreenCanvasRenderingContext2D.prototype);
                var origToDataURL = HTMLCanvasElement.prototype.toDataURL;
                HTMLCanvasElement.prototype.toDataURL = function() {
                    if (isFpEnabled()) {
                        reportFp('canvas');
                        try {
                            var ctx = this.getContext && this.getContext('2d');
                            if (ctx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
                                ctx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
                                ctx.fillRect(0, 0, 1, 1);
                            }
                        } catch(e) {}
                    }
                    return origToDataURL.apply(this, arguments);
                };
                if (HTMLCanvasElement.prototype.toBlob) {
                    var origToBlob = HTMLCanvasElement.prototype.toBlob;
                    HTMLCanvasElement.prototype.toBlob = function() {
                        if (isFpEnabled()) {
                            reportFp('canvas');
                            try {
                                var bctx = this.getContext && this.getContext('2d');
                                if (bctx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
                                    bctx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
                                    bctx.fillRect(0, 0, 1, 1);
                                }
                            } catch(e) {}
                        }
                        return origToBlob.apply(this, arguments);
                    };
                }
                if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob) {
                    var origOCBlob = OffscreenCanvas.prototype.convertToBlob;
                    OffscreenCanvas.prototype.convertToBlob = function() {
                        if (isFpEnabled() && isOffscreenWebglOn()) {
                            reportFp('canvas');
                            try {
                                var octx = this.getContext && this.getContext('2d');
                                if (octx && this.width > 0 && this.height > 0 && this.width <= 512 && this.height <= 512) {
                                    octx.fillStyle = 'rgba(' + (seed % 3) + ',0,0,0.004)';
                                    octx.fillRect(0, 0, 1, 1);
                                }
                            } catch(e) {}
                        }
                        return origOCBlob.apply(this, arguments);
                    };
                }
            } catch(e) {}
            try {
                var patchWebGL = function(Proto) {
                    if (!Proto || !Proto.prototype || Proto.prototype.__omarvioWebGLPatched) return;
                    Proto.prototype.__omarvioWebGLPatched = true;
                    var origGetParam = Proto.prototype.getParameter;
                    Proto.prototype.getParameter = function(param) {
                        if (isFpEnabled() && isOffscreenWebglOn()) {
                            if (param === 37445) { reportFp('webgl'); return 'Google Inc. (ARM)'; }
                            if (param === 37446) { reportFp('webgl'); return 'ANGLE (ARM, Mali-G610 MC6, OpenGL ES 3.2)'; }
                        }
                        return origGetParam.apply(this, arguments);
                    };
                    if (Proto.prototype.getSupportedExtensions) {
                        var origExts = Proto.prototype.getSupportedExtensions;
                        Proto.prototype.getSupportedExtensions = function() {
                            var list = origExts.apply(this, arguments);
                            if (isFpEnabled() && isOffscreenWebglOn()) reportFp('webgl');
                            return list;
                        };
                    }
                };
                patchWebGL(window.WebGLRenderingContext);
                patchWebGL(window.WebGL2RenderingContext);
            } catch(e) {}
            try {
                var jitterVal = ((seed % 7) - 3) * 0.0001;
                var rectProbeCount = 0;
                var origElemRect = Element.prototype.getBoundingClientRect;
                Element.prototype.getBoundingClientRect = function() {
                    var r = origElemRect.apply(this, arguments);
                    if (!isFpEnabled() || !isOffscreenWebglOn()) return r;
                    rectProbeCount++;
                    if (rectProbeCount >= 40) reportFp('rect');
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
            } catch(e) {}
            try {
                if (window.AudioBuffer && AudioBuffer.prototype.getChannelData && !AudioBuffer.prototype.__omarvioAudioPatched) {
                    AudioBuffer.prototype.__omarvioAudioPatched = true;
                    var origGetChannelData = AudioBuffer.prototype.getChannelData;
                    AudioBuffer.prototype.getChannelData = function() {
                        var arr = origGetChannelData.apply(this, arguments);
                        if (!isFpEnabled()) return arr;
                        reportFp('audio');
                        try {
                            if (arr && arr.length > 0 && !arr.__omarvioNoised) {
                                arr.__omarvioNoised = true;
                                arr[0] = arr[0] + (((seed % 5) - 2) * 1e-7);
                            }
                        } catch(e) {}
                        return arr;
                    };
                }
                if (typeof AnalyserNode !== 'undefined' && AnalyserNode.prototype.getFloatFrequencyData && !AnalyserNode.prototype.__omarvioAnalyserPatched) {
                    AnalyserNode.prototype.__omarvioAnalyserPatched = true;
                    var origFreqData = AnalyserNode.prototype.getFloatFrequencyData;
                    AnalyserNode.prototype.getFloatFrequencyData = function(arr) {
                        origFreqData.apply(this, arguments);
                        if (!isFpEnabled()) return;
                        reportFp('audio');
                        try { if (arr && arr.length > 0) arr[0] += (((seed % 5) - 2) * 1e-5); } catch(e) {}
                    };
                }
            } catch(e) {}
            try {
                if (isFpEnabled() && isHwNormOn()) {
                    Object.defineProperty(navigator, 'deviceMemory', { get: function() { reportFp('hardware'); return 8; }, configurable: true });
                    Object.defineProperty(navigator, 'hardwareConcurrency', { get: function() { reportFp('hardware'); return 4; }, configurable: true });
                    if (typeof screen !== 'undefined') {
                        var normW = screen.width >= 1024 ? 1920 : Math.round((screen.width || 390) / 10) * 10;
                        var normH = screen.height >= 720 ? 1080 : Math.round((screen.height || 844) / 10) * 10;
                        try { Object.defineProperty(screen, 'colorDepth', { get: function() { return 24; }, configurable: true }); } catch(e) {}
                        try { Object.defineProperty(screen, 'pixelDepth', { get: function() { return 24; }, configurable: true }); } catch(e) {}
                        try { Object.defineProperty(screen, 'availWidth', { get: function() { return normW; }, configurable: true }); } catch(e) {}
                        try { Object.defineProperty(screen, 'availHeight', { get: function() { return normH; }, configurable: true }); } catch(e) {}
                    }
                }
            } catch(e) {}
        })();
    """

    private val GENERIC_REDIRECT_QUERY_KEYS = listOf(
        "url", "u", "q", "uddg", "target", "dest", "destination",
        "redirect", "redirect_url", "redir", "next", "continue", "goto", "to", "link", "z", "murl"
    )

    private fun isOAuthOrPaymentLoginEndpoint(host: String, path: String): Boolean {
        val h = host.lowercase()
        val p = path.lowercase()
        if (shouldAllowThirdPartyCookiesForPage(h) &&
            (p.contains("oauth") || p.contains("authorize") || p.contains("login") ||
                p.contains("signin") || p.contains("auth") || p.contains("checkout") || p.contains("sso"))
        ) {
            return true
        }
        return p.contains("/oauth") || p.contains("/authorize") || p.contains("/saml")
    }

    /**
     * Multi-hop unwrapping of social/search/email/affiliate redirect chains (up to 5 hops)
     * plus dynamic tracking parameter sanitization.
     */
    fun unwrapRedirectUrl(rawUrl: String): String {
        var current = rawUrl.trim()
        if (current.isEmpty()) return current
        var hops = 0
        while (hops < 5) {
            hops++
            var nextUrl: String? = null
            try {
                val uri = Uri.parse(current)
                val host = uri.host?.lowercase().orEmpty()
                val path = uri.path?.lowercase().orEmpty()
                val isKnownRedirector = (host == "l.facebook.com" || host == "lm.facebook.com" || host == "l.instagram.com") ||
                    (hostIsOrSubdomainOf(host, "facebook.com") && path.contains("/flx/warn/")) ||
                    (hostIsOrSubdomainOf(host, "duckduckgo.com") && path.startsWith("/l/")) ||
                    (host.contains("google.") && path == "/url") ||
                    (hostIsOrSubdomainOf(host, "youtube.com") && path == "/redirect") ||
                    host == "out.reddit.com" ||
                    hostIsOrSubdomainOf(host, "safelinks.protection.outlook.com") ||
                    (host == "vk.com" && path == "/away.php") ||
                    (host == "t.umblr.com" && path.startsWith("/redirect")) ||
                    hostMatchesSet(host, BOUNCE_TRACKER_HOSTS)

                nextUrl = when {
                    host == "l.facebook.com" || host == "lm.facebook.com" || host == "l.instagram.com" ||
                        (hostIsOrSubdomainOf(host, "facebook.com") && path.contains("/flx/warn/")) ->
                        uri.getQueryParameter("u")
                    hostIsOrSubdomainOf(host, "duckduckgo.com") && path.startsWith("/l/") ->
                        uri.getQueryParameter("uddg")
                    host.contains("google.") && path == "/url" ->
                        uri.getQueryParameter("q") ?: uri.getQueryParameter("url")
                    hostIsOrSubdomainOf(host, "youtube.com") && path == "/redirect" ->
                        uri.getQueryParameter("q")
                    hostIsOrSubdomainOf(host, "safelinks.protection.outlook.com") ->
                        uri.getQueryParameter("url")
                    host == "vk.com" && path == "/away.php" ->
                        uri.getQueryParameter("to")
                    host == "t.umblr.com" && path.startsWith("/redirect") ->
                        uri.getQueryParameter("z")
                    !isOAuthOrPaymentLoginEndpoint(host, path) -> {
                        val keysToCheck = if (isKnownRedirector) GENERIC_REDIRECT_QUERY_KEYS
                        else listOf("redirect_url", "redirect", "dest", "destination", "target", "goto")
                        var found: String? = null
                        for (k in keysToCheck) {
                            val cand = uri.getQueryParameter(k)
                            if (!cand.isNullOrBlank() &&
                                (cand.startsWith("http://", true) || cand.startsWith("https://", true))
                            ) {
                                found = cand
                                break
                            }
                        }
                        found
                    }
                    else -> null
                }
            } catch (_: Exception) {
                nextUrl = null
            }
            if (!nextUrl.isNullOrBlank() &&
                (nextUrl.startsWith("http://", true) || nextUrl.startsWith("https://", true)) &&
                nextUrl != current
            ) {
                current = nextUrl
            } else {
                break
            }
        }
        return stripTrackingParameters(current)
    }

    private fun isDynamicTrackingParam(pLower: String): Boolean {
        if (PROTECTED_AUTH_PARAMS.contains(pLower)) return false
        if (TRACKING_PARAMS.contains(pLower)) return true
        for (prefix in DYNAMIC_TRACKING_PARAM_PREFIXES) {
            if (pLower.startsWith(prefix)) return true
        }
        return false
    }

    /**
     * Strips static + dynamic surveillance query tokens (utm_*, mtm_*, pk_*, hsa_*, mc_eid, msclkid, _hsenc, fbclid, gclid, etc.)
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
                if (isDynamicTrackingParam(pLower) || (pLower == "si" && stripSiForHost)) {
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
        val chameleonOn = chameleonEnabled && !shouldBypassChameleon(pageUrl)
        val antiAdblockOn = antiAdblockDefuserEnabled && adBlockEnabled
        val offscreenWebglOn = offscreenWebglShieldEnabled
        val hardwareNormOn = hardwareScreenNormEnabled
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
                        jitter: $jitterOn,
                        chameleon: $chameleonOn,
                        antiAdblockDefuser: $antiAdblockOn,
                        offscreenWebgl: $offscreenWebglOn,
                        hardwareNorm: $hardwareNormOn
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
                            var gf = /(^|\.)(youtube\.com|youtu\.be|googlevideo\.com|googleapis\.com|gstatic\.com|google\.[a-z.]{2,6})$/;
                            if (gf.test(refHost) && gf.test(curHost)) return true;
                            var ms = /(^|\.)(microsoft\.com|microsoftonline\.com|live\.com|office\.com|office365\.com|outlook\.com|bing\.com|azure\.com|sharepoint\.com|onedrive\.com)$/;
                            if (ms.test(refHost) && ms.test(curHost)) return true;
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
                                        return rUrl.origin + '/';
                                    } catch(e) {}
                                    return '';
                                },
                                configurable: true
                            });
                        } catch(e) {}
                        try {
                            var isEcoHost = /(^|\.)(youtube\.com|youtu\.be|google\.[a-z.]{2,6}|microsoft\.com|live\.com|microsoftonline\.com|office\.com|outlook\.com|facebook\.com|fb\.com|instagram\.com|messenger\.com)$/i.test(window.location.hostname || '');
                            var head = document.head || document.documentElement;
                            if (!isEcoHost && head && !document.querySelector('meta[name="referrer"][data-omarvio="1"]')) {
                                var rm = document.createElement('meta');
                                rm.setAttribute('name', 'referrer');
                                rm.setAttribute('content', 'strict-origin-when-cross-origin');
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
                        var reportRuntimeFp = function(vec) {
                            try {
                                if (!window.__omarvioFpReported) window.__omarvioFpReported = {};
                                if (window.__omarvioFpReported[vec]) return;
                                window.__omarvioFpReported[vec] = true;
                                if (window.OmarvioShieldTelemetry && typeof window.OmarvioShieldTelemetry.reportFingerprint === 'function') {
                                    window.OmarvioShieldTelemetry.reportFingerprint(String(vec), String(location.href || ''));
                                }
                            } catch(e) {}
                        };
                        try {
                            if (typeof navigator.getBattery === 'function') {
                                var origBat = navigator.getBattery.bind(navigator);
                                navigator.getBattery = function() {
                                    if (!window.__omarvioShieldCfg || !window.__omarvioShieldCfg.sensorSpoof) return origBat();
                                    reportRuntimeFp('battery');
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
                                            reportRuntimeFp('sensor');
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
                            if (window.AudioParam && AudioParam.prototype) {
                                ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'].forEach(function(fn) {
                                    var origFn = AudioParam.prototype[fn];
                                    if (typeof origFn === 'function') {
                                        AudioParam.prototype[fn] = function(val, t) {
                                            var safe = (window.__omarvioShieldCfg && window.__omarvioShieldCfg.ultrasonic && typeof val === 'number' && val >= 17500) ? 17400 : val;
                                            return origFn.call(this, safe, t);
                                        };
                                    }
                                });
                            }
                            if (window.AudioNode && AudioNode.prototype.connect) {
                                var origConnect = AudioNode.prototype.connect;
                                AudioNode.prototype.connect = function(dest) {
                                    try {
                                        if (window.__omarvioShieldCfg && window.__omarvioShieldCfg.ultrasonic &&
                                            dest && typeof AudioDestinationNode !== 'undefined' &&
                                            dest instanceof AudioDestinationNode &&
                                            this.context && typeof this.context.createBiquadFilter === 'function' &&
                                            !this.__omarvioLowpassAttached
                                        ) {
                                            var lpf = this.context.createBiquadFilter();
                                            lpf.type = 'lowpass';
                                            lpf.frequency.value = 17500;
                                            lpf.Q.value = 0.707;
                                            lpf.__omarvioLowpassAttached = true;
                                            this.__omarvioLowpassAttached = true;
                                            origConnect.call(this, lpf);
                                            return origConnect.call(lpf, dest);
                                        }
                                    } catch(e) {}
                                    return origConnect.apply(this, arguments);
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
                        var readAsciiTag = function(u8, s, l) {
                            var out = '', e = Math.min(u8.length, s + l);
                            for (var i = s; i < e; i++) out += String.fromCharCode(u8[i]);
                            return out;
                        };
                        var stripJpegU8 = function(input) {
                            if (!input || input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return { bytes: input, modified: false };
                            var chunks = [input.subarray(0, 2)], stripped = 0, offset = 2;
                            while (offset < input.length) {
                                while (offset < input.length && input[offset] !== 0xff) offset++;
                                if (offset >= input.length) break;
                                var mp = offset;
                                while (mp < input.length && input[mp] === 0xff) mp++;
                                if (mp >= input.length) { chunks.push(input.subarray(offset)); break; }
                                var mk = input[mp], segStart = mp - 1;
                                if (mk === 0xda || mk === 0xd9) { chunks.push(input.subarray(segStart)); break; }
                                if ((mk >= 0xd0 && mk <= 0xd7) || mk === 0x01 || mk === 0x00) {
                                    chunks.push(input.subarray(segStart, mp + 1)); offset = mp + 1; continue;
                                }
                                if (mp + 2 >= input.length) { chunks.push(input.subarray(segStart)); break; }
                                var segLen = (input[mp + 1] << 8) | input[mp + 2], segEnd = mp + 1 + segLen;
                                if (segLen < 2 || segEnd > input.length) { chunks.push(input.subarray(segStart)); break; }
                                var isIcc = mk === 0xe2 && segLen > 14 && readAsciiTag(input, mp + 3, 11) === 'ICC_PROFILE';
                                var kill = mk === 0xe1 || mk === 0xec || mk === 0xed || mk === 0xfe ||
                                    (mk >= 0xe3 && mk <= 0xef && mk !== 0xee) || (mk === 0xe2 && !isIcc);
                                if (kill) stripped++;
                                else chunks.push(input.subarray(segStart, segEnd));
                                offset = segEnd;
                            }
                            if (!stripped) return { bytes: input, modified: false };
                            var total = 0; for (var i = 0; i < chunks.length; i++) total += chunks[i].length;
                            var out = new Uint8Array(total), cur = 0;
                            for (var j = 0; j < chunks.length; j++) { out.set(chunks[j], cur); cur += chunks[j].length; }
                            return { bytes: out, modified: true };
                        };
                        var stripPngU8 = function(input) {
                            if (!input || input.length < 16) return { bytes: input, modified: false };
                            var sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
                            for (var s = 0; s < 8; s++) if (input[s] !== sig[s]) return { bytes: input, modified: false };
                            var chunks = [input.subarray(0, 8)], stripped = 0, off = 8;
                            while (off + 12 <= input.length) {
                                var len = (((input[off] << 24) >>> 0) + (input[off + 1] << 16) + (input[off + 2] << 8) + input[off + 3]);
                                var t = readAsciiTag(input, off + 4, 4), tot = 12 + len;
                                if (off + tot > input.length) { chunks.push(input.subarray(off)); break; }
                                if (t === 'eXIf' || t === 'tEXt' || t === 'zTXt' || t === 'iTXt' || t === 'tIME' || t === 'caNv') stripped++;
                                else chunks.push(input.subarray(off, off + tot));
                                off += tot;
                                if (t === 'IEND') break;
                            }
                            if (!stripped) return { bytes: input, modified: false };
                            var total = 0; for (var i = 0; i < chunks.length; i++) total += chunks[i].length;
                            var out = new Uint8Array(total), cur = 0;
                            for (var j = 0; j < chunks.length; j++) { out.set(chunks[j], cur); cur += chunks[j].length; }
                            return { bytes: out, modified: true };
                        };
                        window.__omarvioStripBinaryBytes = function(u8) {
                            var r = stripJpegU8(u8);
                            if (r.modified) return r;
                            return stripPngU8(u8);
                        };
                        // Native Android fileChooserLauncher sanitizes EXIF on Dispatchers.IO before Chromium receives files,
                        // avoiding UI-thread FileReader/canvas hangs on multi-MB images, WebP, text, ZIP, and documents.
                    }
                    if ($antiAdblockOn && !window.__omarvioAntiAdblockDefuserActive) {
                        window.__omarvioAntiAdblockDefuserActive = true;
                        try {
                            var stubBait = function() {
                                var listeners = {};
                                return {
                                    onDetected: function() { return this; },
                                    onNotDetected: function(cb) { if (typeof cb === 'function') { try { setTimeout(cb, 0); } catch(e) {} } return this; },
                                    on: function(ev, cb) { listeners[ev] = cb; if (ev === 'notDetected' && typeof cb === 'function') setTimeout(cb, 0); return this; },
                                    check: function() { return false; },
                                    emitEvent: function() { return this; },
                                    setOption: function() { return this; }
                                };
                            };
                            ['fuckAdBlock', 'blockAdBlock', 'sniffAdBlock'].forEach(function(name) {
                                try {
                                    if (!(name in window)) {
                                        Object.defineProperty(window, name, { value: stubBait(), configurable: true, writable: true });
                                    }
                                } catch(e) {}
                            });
                            if (!('canRunAds' in window)) window.canRunAds = true;
                            if (!('isAdBlockActive' in window)) window.isAdBlockActive = false;
                            if (!('adBlockDetected' in window)) window.adBlockDetected = false;
                        } catch(e) {}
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
                                var credEl = document.querySelector('input[type="password"], input[autocomplete="one-time-code"], input[name*="pin" i], input[name*="otp" i]');
                                if (!credEl) return;
                                var titleAndHeads = (document.title || '') + ' ' + Array.prototype.slice.call(document.querySelectorAll('h1, h2, h3')).slice(0, 8).map(function(n){ return n.textContent || ''; }).join(' ');
                                var formEl = credEl.closest ? credEl.closest('form') : null;
                                var formTxt = formEl ? (formEl.innerText || '').slice(0, 1200) : ((document.body && document.body.innerText) || '').slice(0, 1200);
                                var pageTxt = (titleAndHeads + ' ' + formTxt).toLowerCase();
                                var brands = [
                                    { name: 'bKash', re: /\b(?:bkash\s*(?:account|login|pin|otp|verify|wallet)|বিকাশ\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\b/i, titleRe: /\b(?:bkash|বিকাশ)\b/i, domains: ['bkash.com', 'bka.sh'] },
                                    { name: 'Nagad', re: /\b(?:nagad\s*(?:account|login|pin|otp|verify|wallet)|নগদ\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\b/i, titleRe: /\b(?:nagad|নগদ)\b/i, domains: ['nagad.com.bd', 'mynagad.com'] },
                                    { name: 'Rocket', re: /\b(?:dutch-bangla.*(?:pin|login)|dbbl\s*rocket|রকেট\s*(?:পিন|একাউন্ট))\b/i, domains: ['dutchbanglabank.com', 'dbbl.com.bd'] },
                                    { name: 'PayPal', re: /\b(?:log\s*in\s*(?:to|with)\s*paypal|paypal\s*(?:login|sign\s*in|account|security|verify|wallet|re-?verify|পাসওয়ার্ড))\b/i, titleRe: /\bpaypal\b/i, domains: ['paypal.com', 'paypal.me', 'paypalobjects.com', 'braintreepayments.com'], reHost: /(^|\.)paypal\.[a-z]{2,3}(\.[a-z]{2})?$/ },
                                    { name: 'Google', re: /\b(?:google\s+account|sign\s+in.*google)\b/i, domains: ['google.com', 'googleapis.com', 'gstatic.com', 'youtube.com'], reHost: /(^|\.)google\.[a-z.]{2,6}$/ },
                                    { name: 'Facebook', re: /\b(?:log\s*in\s*to\s*facebook|facebook\s*(?:login|account|security))\b/i, domains: ['facebook.com', 'fb.com', 'messenger.com', 'meta.com'] },
                                    { name: 'Apple', re: /\b(?:apple\s*id\s*(?:sign\s*in|login|locked)|icloud\s*sign\s*in)\b/i, domains: ['apple.com', 'icloud.com'] },
                                    { name: 'Microsoft', re: /\b(?:microsoft\s*(?:account|365)\s*(?:sign\s*in|login)|outlook\s*sign\s*in)\b/i, domains: ['microsoft.com', 'live.com', 'office.com', 'office365.com', 'outlook.com', 'microsoftonline.com', 'bing.com', 'azure.com', 'sharepoint.com', 'onedrive.com'] },
                                    { name: 'Binance', re: /\bbinance\s*(?:login|account|verify|wallet)\b/i, titleRe: /\bbinance\b/i, domains: ['binance.com', 'binance.us'] }
                                ];
                                for (var bi = 0; bi < brands.length; bi++) {
                                    var b = brands[bi];
                                    var official = (b.reHost && b.reHost.test(curH)) || b.domains.some(function(d) { return curH === d || curH.endsWith('.' + d); });
                                    if (!official && (b.re.test(pageTxt) || (b.titleRe && b.titleRe.test(titleAndHeads)))) {
                                        if (!document.getElementById('omarvio-phishing-banner')) {
                                            var bar = document.createElement('div');
                                            bar.id = 'omarvio-phishing-banner';
                                            bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#991b1b;color:#fff;padding:10px 14px;font:600 13px/1.35 system-ui,sans-serif;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 4px 16px rgba(0,0,0,0.4);';
                                            var warnSpan = document.createElement('span');
                                            warnSpan.textContent = '⚠️ সতর্কতা: এই পেজটি (' + curH + ') ' + b.name + '-এর আসল ডোমেইন নয়। পাসওয়ার্ড বা PIN দেবেন না!';
                                            var closeBtn = document.createElement('button');
                                            closeBtn.textContent = '✕';
                                            closeBtn.style.cssText = 'background:rgba(255,255,255,0.2);border:none;color:#fff;padding:4px 8px;border-radius:6px;font-weight:bold;';
                                            closeBtn.onclick = function() { bar.remove(); };
                                            bar.appendChild(warnSpan);
                                            bar.appendChild(closeBtn);
                                            (document.body || document.documentElement).appendChild(bar);
                                        }
                                        break;
                                    }
                                }
                            } catch(e) {}
                        }, 900);
                    }
                    if (!window.__omarvioMetaRefreshInspected) {
                        window.__omarvioMetaRefreshInspected = true;
                        var inspectMetaRefresh = function() {
                            try {
                                var metas = document.querySelectorAll('meta[http-equiv="refresh" i]');
                                metas.forEach(function(m) {
                                    var content = String(m.getAttribute('content') || '');
                                    var urlMatch = content.match(/url\s*=\s*['"]?([^'";]+)['"]?/i);
                                    if (urlMatch && urlMatch[1]) {
                                        try {
                                            var u = new URL(urlMatch[1], location.href);
                                            var h = u.hostname.toLowerCase();
                                            if (/^(l\.facebook\.com|lm\.facebook\.com|t\.co|bit\.ly|doubleclick\.net|track\.hubspot\.com|out\.reddit\.com)$/i.test(h) && m.parentNode) {
                                                m.parentNode.removeChild(m);
                                                return;
                                            }
                                            var changed = false;
                                            ['fbclid', 'gclid', 'mc_eid', 'msclkid', '_hsenc', 'utm_source', 'utm_medium', 'utm_campaign'].forEach(function(p) {
                                                if (u.searchParams.has(p)) { u.searchParams.delete(p); changed = true; }
                                            });
                                            if (changed) {
                                                var delayPart = content.split(';')[0] || '0';
                                                m.setAttribute('content', delayPart + ';url=' + u.toString());
                                            }
                                        } catch(e) {}
                                    }
                                });
                            } catch(e) {}
                        };
                        if (document.readyState === 'loading') {
                            document.addEventListener('DOMContentLoaded', inspectMetaRefresh, { once: true });
                        } else {
                            inspectMetaRefresh();
                        }
                    }
                } catch(e) {}
            })();
        """.trimIndent()
    }

    fun buildDocumentStartShieldsJs(pageUrl: String = ""): String {
        val siteCtrl = getSiteControlForHost(pageUrl)
        val fpActive = chameleonEnabled && siteCtrl.fingerprintResist && !shouldBypassChameleon(pageUrl)
        val chameleonBlock = if (fpActive) CHAMELEON_ANTI_FINGERPRINT_JS else ""
        val runtimeBlock = buildRuntimeShieldsJs(pageUrl)
        val lowerPage = pageUrl.lowercase()
        val ytBlock = if (adBlockEnabled && easyListEnabled && siteCtrl.blockTrackers &&
            (lowerPage.contains("youtube.com") || lowerPage.contains("youtu.be"))
        ) {
            YOUTUBE_AD_SHIELD_JS
        } else {
            ""
        }
        return """
            (function(){
                try {
                    $runtimeBlock
                    $chameleonBlock
                    $ytBlock
                } catch(e) {}
            })();
        """.trimIndent()
    }

    const val YOUTUBE_AD_SHIELD_JS: String = """
        (function(){
            if (window.__omarvioYtAdShieldInstalled) return;
            window.__omarvioYtAdShieldInstalled = true;
            var AD_KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
            var stripAdsObj = function(obj) {
                if (!obj || typeof obj !== 'object') return obj;
                try {
                    for (var i = 0; i < AD_KEYS.length; i++) {
                        if (Object.prototype.hasOwnProperty.call(obj, AD_KEYS[i])) {
                            delete obj[AD_KEYS[i]];
                        }
                    }
                    if (obj.playerResponse && typeof obj.playerResponse === 'object') {
                        stripAdsObj(obj.playerResponse);
                    }
                    if (obj.responseContext && Array.isArray(obj.onResponseReceivedEndpoints)) {
                        for (var k = 0; k < obj.onResponseReceivedEndpoints.length; k++) {
                            var ep = obj.onResponseReceivedEndpoints[k];
                            if (ep && ep.appendContinuationItemsAction && Array.isArray(ep.appendContinuationItemsAction.continuationItems)) {
                                ep.appendContinuationItemsAction.continuationItems = ep.appendContinuationItemsAction.continuationItems.filter(function(it) {
                                    return !(it && (it.adSlotRenderer || (it.richItemRenderer && it.richItemRenderer.content && it.richItemRenderer.content.adSlotRenderer)));
                                });
                            }
                        }
                    }
                } catch(e) {}
                return obj;
            };
            // 1. Clean & trap ytInitialPlayerResponse before YouTube player reads it
            try {
                var cachedPr = window.ytInitialPlayerResponse;
                if (cachedPr && typeof cachedPr === 'object') stripAdsObj(cachedPr);
                Object.defineProperty(window, 'ytInitialPlayerResponse', {
                    configurable: true,
                    enumerable: true,
                    get: function() { return cachedPr; },
                    set: function(val) {
                        if (val && typeof val === 'object') stripAdsObj(val);
                        cachedPr = val;
                    }
                });
            } catch(e) {}
            // 2. Fast-path JSON.parse sanitizer (zero cost unless string contains YouTube ad slot keys)
            try {
                var origJsonParse = JSON.parse;
                JSON.parse = function(text, reviver) {
                    var res = origJsonParse.apply(this, arguments);
                    if (typeof text === 'string' && text.length > 40 &&
                        (text.indexOf('"adPlacements"') !== -1 || text.indexOf('"playerAds"') !== -1 || text.indexOf('"adSlots"') !== -1)) {
                        if (res && typeof res === 'object') stripAdsObj(res);
                    }
                    return res;
                };
            } catch(e) {}
            // 3. Intercept /youtubei/v1/player and /youtubei/v1/next fetch responses to remove ad slots safely
            try {
                var origFetchYt = window.fetch;
                if (typeof origFetchYt === 'function') {
                    window.fetch = function(input, init) {
                        var reqUrl = '';
                        try {
                            reqUrl = typeof input === 'string' ? input : (input && input.url ? input.url : '');
                        } catch(e) {}
                        var isYtApi = /\/youtubei\/v1\/(?:player|next|browse|search)/i.test(reqUrl);
                        if (!isYtApi) return origFetchYt.apply(this, arguments);
                        return origFetchYt.apply(this, arguments).then(function(resp) {
                            try {
                                if (!resp || !resp.ok || typeof resp.clone !== 'function') return resp;
                                var ct = String(resp.headers && resp.headers.get ? resp.headers.get('content-type') || '' : '').toLowerCase();
                                if (ct.indexOf('json') === -1) return resp;
                                return resp.clone().json().then(function(data) {
                                    stripAdsObj(data);
                                    var cleanHeaders = new Headers(resp.headers);
                                    try { cleanHeaders.delete('content-length'); } catch(e) {}
                                    try { cleanHeaders.delete('content-encoding'); } catch(e) {}
                                    return new Response(JSON.stringify(data), {
                                        status: resp.status,
                                        statusText: resp.statusText,
                                        headers: cleanHeaders
                                    });
                                }).catch(function() { return resp; });
                            } catch(e) {
                                return resp;
                            }
                        });
                    };
                }
            } catch(e) {}
        })();
    """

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
                // Non-destructive mobile + desktop YouTube & Facebook sponsored/ad suppression (never collapses main video player)
                sb.append(
                    ".ytp-ad-overlay-container, .ytp-ad-text-overlay, .ytp-ad-image-overlay, .ytp-ad-visit-advertiser-button, .ytp-ad-player-overlay-instream-info, .ytp-ad-player-overlay-flyout-cta, ytd-banner-promo-renderer, ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-promoted-video-renderer, ytd-companion-slot-renderer, ytd-display-ad-renderer, ytd-statement-banner-renderer, ytd-action-companion-ad-renderer, ytd-player-legacy-desktop-watch-ads-renderer, ytm-promoted-sparkles-web-renderer, ytm-promoted-sparkles-text-search-renderer, ytm-promoted-video-renderer, ytm-companion-ad-renderer, ytm-companion-slot-renderer, ytm-in-feed-ad-layout-renderer, ytm-statement-banner-renderer, ytm-brand-video-shelf-renderer, ytm-brand-video-singleton-renderer, ytm-ad-preview-renderer, ytm-mealbar-promo-renderer, ad-slot-renderer, .sponsored_ad, .fb-ad { display: none !important; } "
                )
            } else {
                sb.append(
                    ".ad-container, .fb-ad, .sponsored_ad, .ad-banner, .interstitial-ad, .overlay-ad, ins.adsbygoogle, div[id*=\"google_ads\"], div[id*=\"taboola\"], div[id*=\"outbrain\"], div.ad-box, div[class^=\"ad-box\"], div[class*=\" ad-box\"], div.ad-slot, div[class^=\"ad-slot\"], div[class*=\" ad-slot\"], div.ad-wrapper, div[class^=\"ad-wrapper\"], div[class*=\" ad-wrapper\"], div[class*=\"popup-banner\"] { display: none !important; visibility: hidden !important; height: 0 !important; width: 0 !important; opacity: 0 !important; pointer-events: none !important; } "
                )
            }
        }
        if (annoyancesEnabled && !isSensitiveMediaOrSocial) {
            sb.append(
                "div[id*=\"cookie-banner\"], div[id*=\"onetrust-consent-sdk\"], div[class*=\"cookie-consent\"], div[id*=\"sp_message_container\"] { display: none !important; visibility: hidden !important; height: 0 !important; pointer-events: none !important; }"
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

@androidx.annotation.Keep
internal class OmarvioShieldTelemetryBridge(
    private val tabIdProvider: () -> String
) {
    @androidx.annotation.Keep
    @android.webkit.JavascriptInterface
    fun reportFingerprint(vector: String?, pageUrl: String?) {
        if (vector.isNullOrBlank()) return
        AdBlockEngine.recordFingerprintAttempt(tabIdProvider(), vector, pageUrl.orEmpty())
    }
}
