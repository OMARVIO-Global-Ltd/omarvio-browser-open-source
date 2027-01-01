package com.omarvio.browser

/**
 * Offline Tracker Company Reputation Registry (v2.0.47+)
 * Maps blocked tracker hosts/companies to parent corporation, headquarters country,
 * and deterministic privacy risk score (0–100) with zero external server lookups.
 */
internal data class TrackerReputation(
    val parent: String,
    val countryCode: String,
    val riskScore: Int,
    val category: String
)

internal object TrackerReputationRegistry {
    private data class Rule(val suffixes: List<String>, val rep: TrackerReputation)

    private val rules = listOf(
        Rule(
            listOf("doubleclick.net", "googlesyndication.com", "googleadservices.com", "googletagservices.com", "2mdn.net", "admob.com"),
            TrackerReputation("Alphabet Inc.", "US", 82, "Ads")
        ),
        Rule(
            listOf("google-analytics.com", "googletagmanager.com"),
            TrackerReputation("Alphabet Inc.", "US", 74, "Analytics")
        ),
        Rule(
            listOf("facebook.net", "facebook.com", "l.facebook.com", "l.instagram.com"),
            TrackerReputation("Meta Platforms", "US", 88, "Social")
        ),
        Rule(
            listOf("clarity.ms"),
            TrackerReputation("Microsoft Corp.", "US", 78, "SessionReplay")
        ),
        Rule(
            listOf("bat.bing.com", "ads.linkedin.com", "adnxs.com"),
            TrackerReputation("Microsoft Corp.", "US", 76, "Ads")
        ),
        Rule(
            listOf("tiktok.com", "bytedance.com"),
            TrackerReputation("ByteDance Ltd.", "SG", 86, "Analytics")
        ),
        Rule(
            listOf("amazon-adsystem.com"),
            TrackerReputation("Amazon Inc.", "US", 72, "Ads")
        ),
        Rule(
            listOf("criteo.com", "criteo.net"),
            TrackerReputation("Criteo S.A.", "FR", 79, "Ads")
        ),
        Rule(
            listOf("taboola.com"),
            TrackerReputation("Taboola Ltd.", "IL", 75, "Ads")
        ),
        Rule(
            listOf("outbrain.com", "zemanta.com"),
            TrackerReputation("Outbrain Inc.", "US", 73, "Ads")
        ),
        Rule(
            listOf("hotjar.com"),
            TrackerReputation("Contentsquare", "MT", 80, "SessionReplay")
        ),
        Rule(
            listOf("fullstory.com"),
            TrackerReputation("FullStory Inc.", "US", 84, "SessionReplay")
        ),
        Rule(
            listOf("mouseflow.com"),
            TrackerReputation("Mouseflow ApS", "DE", 80, "SessionReplay")
        ),
        Rule(
            listOf("smartlook.com"),
            TrackerReputation("Cisco Systems", "CZ", 77, "SessionReplay")
        ),
        Rule(
            listOf("heapanalytics.com"),
            TrackerReputation("Contentsquare", "US", 76, "SessionReplay")
        ),
        Rule(
            listOf("logrocket.com", "logrocket.io"),
            TrackerReputation("LogRocket Inc.", "US", 81, "SessionReplay")
        ),
        Rule(
            listOf("omtrdc.net", "demdex.net"),
            TrackerReputation("Adobe Inc.", "US", 79, "Fingerprinting")
        ),
        Rule(
            listOf("yandex.ru", "yandex.com", "yandexadexchange.net"),
            TrackerReputation("Yandex N.V.", "RU", 84, "Analytics")
        ),
        Rule(
            listOf("appsflyer.com"),
            TrackerReputation("AppsFlyer Ltd.", "IL", 81, "Analytics")
        ),
        Rule(
            listOf("adjust.com"),
            TrackerReputation("AppLovin Corp.", "DE", 79, "Analytics")
        ),
        Rule(
            listOf("fpjs.io", "fingerprint.com"),
            TrackerReputation("FingerprintJS Inc.", "US", 94, "Fingerprinting")
        ),
        Rule(
            listOf("id5-sync.com"),
            TrackerReputation("ID5 Technology", "GB", 85, "Fingerprinting")
        ),
        Rule(
            listOf("liveramp.com", "rlcdn.com"),
            TrackerReputation("LiveRamp Holdings", "US", 86, "Fingerprinting")
        ),
        Rule(
            listOf("bluekai.com"),
            TrackerReputation("Oracle Corp.", "US", 89, "Fingerprinting")
        ),
        Rule(
            listOf("krxd.net"),
            TrackerReputation("Salesforce Inc.", "US", 82, "Fingerprinting")
        ),
        Rule(
            listOf("popads.net", "popcash.net", "propellerads.com", "monetag.com", "adsterra.com"),
            TrackerReputation("Ad Broker Network", "CY", 87, "Ads")
        ),
        Rule(
            listOf("coinhive.com", "coin-hive.com", "cryptoloot.pro", "jsecoin.com", "minero.cc"),
            TrackerReputation("Threat Actor", "GLOBAL", 98, "Malware")
        )
    )

    fun lookup(hostOrCompany: String): TrackerReputation {
        val clean = hostOrCompany.trim().lowercase().removePrefix("www.")
        for (rule in rules) {
            if (rule.suffixes.any { clean == it || clean.endsWith(".$it") }) {
                return rule.rep
            }
        }
        val score = when {
            clean.contains("miner") || clean.contains("phish") -> 95
            clean.contains("fingerprint") || clean.contains("replay") -> 85
            clean.contains("ad") || clean.contains("pixel") -> 68
            else -> 52
        }
        return TrackerReputation("Independent Tracker", "GLOBAL", score, "Analytics")
    }
}
