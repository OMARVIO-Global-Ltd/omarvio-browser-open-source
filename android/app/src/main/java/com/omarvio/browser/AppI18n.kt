package com.omarvio.browser

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import java.util.Locale

internal data class OmarvioLanguageOption(
    val code: String,
    val flag: String,
    val nativeName: String,
    val englishName: String,
    val rtl: Boolean = false
)

internal object AppI18n {
    private const val KEY_APP_LANG = "app_language"
    private const val KEY_BILINGUAL_HINTS = "app_bilingual_hints"

    val supportedLanguages: List<OmarvioLanguageOption> = listOf(
        OmarvioLanguageOption("en", "\uD83C\uDDFA\uD83C\uDDF8", "English", "English"),
        OmarvioLanguageOption("bn", "\uD83C\uDDE7\uD83C\uDDE9", "বাংলা", "Bangla"),
        OmarvioLanguageOption("hi", "\uD83C\uDDEE\uD83C\uDDF3", "हिन्दी", "Hindi"),
        OmarvioLanguageOption("ar", "\uD83C\uDDF8\uD83C\uDDE6", "العربية", "Arabic", rtl = true),
        OmarvioLanguageOption("ur", "\uD83C\uDDF5\uD83C\uDDF0", "اردو", "Urdu", rtl = true),
        OmarvioLanguageOption("es", "\uD83C\uDDEA\uD83C\uDDF8", "Español", "Spanish"),
        OmarvioLanguageOption("fr", "\uD83C\uDDEB\uD83C\uDDF7", "Français", "French"),
        OmarvioLanguageOption("pt", "\uD83C\uDDE7\uD83C\uDDF7", "Português", "Portuguese"),
        OmarvioLanguageOption("de", "\uD83C\uDDE9\uD83C\uDDEA", "Deutsch", "German"),
        OmarvioLanguageOption("zh", "\uD83C\uDDE8\uD83C\uDDF3", "中文", "Chinese"),
        OmarvioLanguageOption("ja", "\uD83C\uDDEF\uD83C\uDDF5", "日本語", "Japanese"),
        OmarvioLanguageOption("ko", "\uD83C\uDDF0\uD83C\uDDF7", "한국어", "Korean"),
        OmarvioLanguageOption("ru", "\uD83C\uDDF7\uD83C\uDDFA", "Русский", "Russian"),
        OmarvioLanguageOption("tr", "\uD83C\uDDF9\uD83C\uDDF7", "Türkçe", "Turkish"),
        OmarvioLanguageOption("id", "\uD83C\uDDEE\uD83C\uDDE9", "Bahasa Indonesia", "Indonesian"),
        OmarvioLanguageOption("it", "\uD83C\uDDEE\uD83C\uDDF9", "Italiano", "Italian"),
        OmarvioLanguageOption("vi", "\uD83C\uDDFB\uD83C\uDDF3", "Tiếng Việt", "Vietnamese"),
        OmarvioLanguageOption("th", "\uD83C\uDDF9\uD83C\uDDED", "ไทย", "Thai"),
        OmarvioLanguageOption("nl", "\uD83C\uDDF3\uD83C\uDDF1", "Nederlands", "Dutch"),
        OmarvioLanguageOption("pl", "\uD83C\uDDF5\uD83C\uDDF1", "Polski", "Polish")
    )

    private val _selectedLanguageFlow = MutableStateFlow("auto")
    val selectedLanguageFlow: StateFlow<String> = _selectedLanguageFlow

    private val _bilingualHintsFlow = MutableStateFlow(true)
    val bilingualHintsFlow: StateFlow<Boolean> = _bilingualHintsFlow

    @Volatile
    private var initialized = false

    fun init(context: Context) {
        if (initialized) return
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_APP_LANG, "auto")?.trim()?.lowercase(Locale.ROOT) ?: "auto"
        _selectedLanguageFlow.value = sanitizePreference(saved)
        val defaultBilingual = detectDeviceLanguageCode() != "en"
        _bilingualHintsFlow.value = prefs.getBoolean(KEY_BILINGUAL_HINTS, defaultBilingual)
        initialized = true
    }

    fun sanitizePreference(raw: String): String {
        val clean = raw.trim().lowercase(Locale.ROOT)
        if (clean == "auto" || clean.isEmpty()) return "auto"
        return if (supportedLanguages.any { it.code == clean }) clean else "en"
    }

    fun detectDeviceLanguageCode(): String {
        val sys = Locale.getDefault().language.trim().lowercase(Locale.ROOT)
        return when {
            supportedLanguages.any { it.code == sys } -> sys
            sys == "in" -> "id"
            sys == "iw" -> "ar"
            else -> "en"
        }
    }

    fun resolvedLanguageCode(pref: String = _selectedLanguageFlow.value): String {
        val clean = sanitizePreference(pref)
        return if (clean == "auto") detectDeviceLanguageCode() else clean
    }

    fun currentOption(pref: String = _selectedLanguageFlow.value): OmarvioLanguageOption {
        val code = resolvedLanguageCode(pref)
        return supportedLanguages.firstOrNull { it.code == code } ?: supportedLanguages.first()
    }

    fun deviceOption(): OmarvioLanguageOption {
        val code = detectDeviceLanguageCode()
        return supportedLanguages.firstOrNull { it.code == code } ?: supportedLanguages.first()
    }

    fun setLanguage(context: Context, code: String) {
        val clean = sanitizePreference(code)
        _selectedLanguageFlow.value = clean
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_APP_LANG, clean)
            .apply()
    }

    fun setBilingualHints(context: Context, enabled: Boolean) {
        _bilingualHintsFlow.value = enabled
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_BILINGUAL_HINTS, enabled)
            .apply()
    }

    /** Formats a localized string; optionally appends concise English label when bilingual mode is active. */
    fun text(key: String, pref: String = _selectedLanguageFlow.value, bilingual: Boolean = _bilingualHintsFlow.value): String {
        val code = resolvedLanguageCode(pref)
        val local = AppI18nCatalog.lookup(key, code)
        if (!bilingual || code == "en") return local
        val en = AppI18nCatalog.lookup(key, "en")
        return if (local.equals(en, ignoreCase = true)) local else "$local · $en"
    }

    /** Pure single-language text for compact chips, tabs, buttons, or placeholders where space is tight. */
    fun short(key: String, pref: String = _selectedLanguageFlow.value): String {
        val code = resolvedLanguageCode(pref)
        return AppI18nCatalog.lookup(key, code)
    }

    /** Returns formatted label for a menu or dialog row, pairing local + English cleanly without chaos. */
    fun dual(localText: String, englishText: String, pref: String = _selectedLanguageFlow.value, bilingual: Boolean = _bilingualHintsFlow.value): String {
        val code = resolvedLanguageCode(pref)
        if (code == "en") return englishText
        return if (bilingual && !localText.equals(englishText, ignoreCase = true)) {
            "$localText ($englishText)"
        } else {
            localText
        }
    }

    fun optionLabel(opt: OmarvioLanguageOption): String {
        return if (opt.code == "en") "English" else "${opt.nativeName} · ${opt.englishName}"
    }
}

internal data class ActiveAppLocale(
    val preference: String,
    val code: String,
    val bilingual: Boolean
) {
    val isEnglish: Boolean get() = code == "en"
    val isBangla: Boolean get() = code == "bn"
    val isRtl: Boolean get() = code == "ar" || code == "ur"

    fun t(key: String): String = AppI18n.short(key, preference)
    fun tb(key: String): String = AppI18n.text(key, preference, bilingual)
    fun pair(bn: String, en: String): String = when (code) {
        "bn" -> if (bilingual) "$bn ($en)" else bn
        else -> en
    }
}

@Composable
internal fun rememberActiveAppLocale(): ActiveAppLocale {
    val pref by AppI18n.selectedLanguageFlow.collectAsState()
    val bilingual by AppI18n.bilingualHintsFlow.collectAsState()
    val resolved = AppI18n.resolvedLanguageCode(pref)
    return ActiveAppLocale(preference = pref, code = resolved, bilingual = bilingual)
}
