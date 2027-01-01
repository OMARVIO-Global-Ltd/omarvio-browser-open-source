package com.omarvio.browser

import android.content.Context
import android.webkit.PermissionRequest

/**
 * OMARVIO BROWSER — Per-Site Permission Firewall (Layer 34, v2.0.47+)
 * Persists per-host allow/deny decisions for sensitive WebView permissions
 * (camera, microphone, geolocation) with safe default-deny support.
 */
internal object PermissionFirewall {
    private const val PREF_FILE = "omarvio_perm_firewall_v247"

    enum class Decision { ALLOW, DENY, PROMPT }

    private fun cleanHost(originOrUrl: String): String {
        val raw = originOrUrl.trim().lowercase()
        return AdBlockEngine.extractHost(raw).ifBlank {
            raw.removePrefix("https://").removePrefix("http://").substringBefore('/').substringBefore(':')
        }
    }

    fun getDecision(context: Context, origin: String, capability: String): Decision {
        val host = cleanHost(origin)
        if (host.isBlank()) return Decision.PROMPT
        val prefs = context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
        return when (prefs.getString("${capability}_$host", null)) {
            "allow" -> Decision.ALLOW
            "deny" -> Decision.DENY
            else -> Decision.PROMPT
        }
    }

    fun setDecision(context: Context, origin: String, capability: String, allowed: Boolean) {
        val host = cleanHost(origin)
        if (host.isBlank()) return
        context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
            .edit()
            .putString("${capability}_$host", if (allowed) "allow" else "deny")
            .apply()
    }

    fun isBlockedByFirewall(context: Context, req: PermissionRequest): Boolean {
        if (!AdvancedPrivacyShields.permissionFirewall) return false
        val origin = req.origin?.toString().orEmpty()
        val needsCam = req.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
        val needsMic = req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
        if (needsCam && getDecision(context, origin, "camera") == Decision.DENY) return true
        if (needsMic && getDecision(context, origin, "mic") == Decision.DENY) return true
        return false
    }

    data class FirewallRule(val host: String, val capability: String, val allowed: Boolean)

    fun listRules(context: Context): List<FirewallRule> {
        val prefs = context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
        return prefs.all.mapNotNull { (k, v) ->
            val sep = k.indexOf('_')
            if (sep <= 0) return@mapNotNull null
            val cap = k.substring(0, sep)
            val host = k.substring(sep + 1)
            val allowed = (v as? String) == "allow"
            FirewallRule(host, cap, allowed)
        }.sortedWith(compareBy({ it.host }, { it.capability }))
    }

    fun removeRule(context: Context, host: String, capability: String) {
        context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
            .edit()
            .remove("${capability}_${cleanHost(host)}")
            .apply()
    }

    fun clearAll(context: Context) {
        context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE).edit().clear().apply()
    }
}
