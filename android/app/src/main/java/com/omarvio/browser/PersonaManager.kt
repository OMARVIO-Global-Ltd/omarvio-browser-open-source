package com.omarvio.browser

import android.content.Context
import android.webkit.CookieManager
import android.webkit.WebStorage

/**
 * OMARVIO BROWSER — Multi-Persona & Ephemeral Container Manager (Layer 29, v2.0.47+)
 * Tracks active persona ("default" | "work" | "research" | "ephemeral").
 * Attempts AndroidX WebView ProfileStore isolation safely via reflection when available,
 * and falls back cleanly to ephemeral session/storage wiping on older WebView builds.
 */
internal object PersonaManager {
    private const val PREF_FILE = "omarvio_persona_v247"
    private const val KEY_ACTIVE = "active_persona"

    val supportedPersonas = listOf("default", "work", "research", "ephemeral")

    @Volatile
    var activePersona: String = "default"
        private set

    fun load(context: Context) {
        val saved = context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
            .getString(KEY_ACTIVE, "default")
            .orEmpty()
        activePersona = if (saved in supportedPersonas) saved else "default"
    }

    fun setPersona(context: Context, personaId: String): String {
        val clean = personaId.trim().lowercase()
        val next = if (clean in supportedPersonas) clean else "default"
        if (activePersona == "ephemeral" && next != "ephemeral") {
            clearEphemeralData()
        }
        activePersona = next
        context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ACTIVE, next)
            .apply()
        ensureWebViewProfileIfSupported(next)
        return next
    }

    fun clearEphemeralData() {
        try {
            WebStorage.getInstance().deleteAllData()
        } catch (_: Exception) {}
        try {
            CookieManager.getInstance().removeSessionCookies(null)
            CookieManager.getInstance().flush()
        } catch (_: Exception) {}
    }

    private fun ensureWebViewProfileIfSupported(personaId: String) {
        if (personaId == "default") return
        try {
            val clazz = Class.forName("androidx.webkit.ProfileStore")
            val getInstance = clazz.getMethod("getInstance")
            val store = getInstance.invoke(null) ?: return
            val getOrCreate = clazz.getMethod("getOrCreateProfile", String::class.java)
            getOrCreate.invoke(store, "omarvio_$personaId")
        } catch (_: Throwable) {
            // Gracefully ignored on WebView versions without multi-profile ProfileStore
        }
    }
}
