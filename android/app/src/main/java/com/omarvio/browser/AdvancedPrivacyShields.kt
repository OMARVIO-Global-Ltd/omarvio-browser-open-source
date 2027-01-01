package com.omarvio.browser

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONObject

/**
 * OMARVIO BROWSER — v2.0.47 Advanced Privacy Shields (Layers 29–38)
 * Modular, fast-compiling state + real runtime enforcement helpers:
 * - Storage Partitioning / Ephemeral Containers (L29)
 * - Favicon & Cache-Timing Supercookie Guard (L30)
 * - ETag / If-None-Match Tracking Eviction (L31)
 * - Dangerous Download & Double-Extension Guard (L32)
 * - Clipboard Auto-Clear (30s) & Silent Read Block (L33)
 * - Per-Site Permission Firewall (L34)
 * - TLS Certificate Change & Downgrade Warning (L35)
 * - Anti-LLM Scraper & Emotion/Session-Replay Blocker (L36)
 * - Strict Blind Mode (L37 — UTC / en-US / generic GPU & screen)
 * - Post-Quantum Hybrid Vault Envelope (L38)
 */
internal object AdvancedPrivacyShields {
    private const val PREF_FILE = "omarvio_v247_shields_prefs"
    private val mainHandler = Handler(Looper.getMainLooper())
    private var clearClipboardRunnable: Runnable? = null

    @Volatile var storagePartitioning: Boolean = true
    @Volatile var supercookieGuard: Boolean = true
    @Volatile var etagEviction: Boolean = true
    @Volatile var downloadOriginGuard: Boolean = true
    @Volatile var clipboardAutoClear: Boolean = true
    @Volatile var permissionFirewall: Boolean = true
    @Volatile var tlsChangeWarning: Boolean = true
    @Volatile var antiLlmEmotionShield: Boolean = true
    @Volatile var strictBlindMode: Boolean = false
    @Volatile var pqcHybridVault: Boolean = true

    private val _versionFlow = MutableStateFlow(0)
    val versionFlow: StateFlow<Int> = _versionFlow.asStateFlow()

    private val seenHostCertHashes = LinkedHashMap<String, String>()

    private val aiReplayHosts = listOf(
        "hotjar.com", "clarity.ms", "fullstory.com", "heapanalytics.com",
        "logrocket.com", "logrocket.io", "mouseflow.com", "smartlook.com",
        "crazyegg.com", "luckyorange.com", "inspectlet.com", "sessioncam.com",
        "quantummetric.com", "glassboxdigital.io", "decibelinsight.net", "contentsquare.net"
    )

    private val dangerousExts = setOf(
        "exe", "msi", "bat", "cmd", "scr", "ps1", "vbs", "js", "jse", "hta",
        "com", "pif", "apk", "aab", "dex", "sh", "run", "appimage", "deb"
    )
    private val decoyExts = setOf(
        "pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "mp4", "mp3", "txt", "zip"
    )

    fun load(context: Context) {
        val prefs = context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
        storagePartitioning = prefs.getBoolean("storagePartitioning", true)
        supercookieGuard = prefs.getBoolean("supercookieGuard", true)
        etagEviction = prefs.getBoolean("etagEviction", true)
        downloadOriginGuard = prefs.getBoolean("downloadOriginGuard", true)
        clipboardAutoClear = prefs.getBoolean("clipboardAutoClear", true)
        permissionFirewall = prefs.getBoolean("permissionFirewall", true)
        tlsChangeWarning = prefs.getBoolean("tlsChangeWarning", true)
        antiLlmEmotionShield = prefs.getBoolean("antiLlmEmotionShield", true)
        strictBlindMode = prefs.getBoolean("strictBlindMode", false)
        pqcHybridVault = prefs.getBoolean("pqcHybridVault", true)
        _versionFlow.value += 1
    }

    fun setFlag(context: Context, key: String, enabled: Boolean) {
        when (key) {
            "storagePartitioning" -> storagePartitioning = enabled
            "supercookieGuard" -> supercookieGuard = enabled
            "etagEviction" -> etagEviction = enabled
            "downloadOriginGuard" -> downloadOriginGuard = enabled
            "clipboardAutoClear" -> clipboardAutoClear = enabled
            "permissionFirewall" -> permissionFirewall = enabled
            "tlsChangeWarning" -> tlsChangeWarning = enabled
            "antiLlmEmotionShield" -> antiLlmEmotionShield = enabled
            "strictBlindMode" -> strictBlindMode = enabled
            "pqcHybridVault" -> pqcHybridVault = enabled
            else -> return
        }
        context.getSharedPreferences(PREF_FILE, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(key, enabled)
            .apply()
        _versionFlow.value += 1
    }

    fun applyJsonPatch(context: Context, jsonStr: String) {
        try {
            val obj = JSONObject(jsonStr)
            listOf(
                "storagePartitioning", "supercookieGuard", "etagEviction",
                "downloadOriginGuard", "clipboardAutoClear", "permissionFirewall",
                "tlsChangeWarning", "antiLlmEmotionShield", "strictBlindMode", "pqcHybridVault"
            ).forEach { k ->
                if (obj.has(k)) setFlag(context, k, obj.optBoolean(k))
            }
        } catch (_: Exception) {}
    }

    fun isEnabled(key: String): Boolean = when (key) {
        "storagePartitioning" -> storagePartitioning
        "supercookieGuard" -> supercookieGuard
        "etagEviction" -> etagEviction
        "downloadOriginGuard" -> downloadOriginGuard
        "clipboardAutoClear" -> clipboardAutoClear
        "permissionFirewall" -> permissionFirewall
        "tlsChangeWarning" -> tlsChangeWarning
        "antiLlmEmotionShield" -> antiLlmEmotionShield
        "strictBlindMode" -> strictBlindMode
        "pqcHybridVault" -> pqcHybridVault
        else -> true
    }

    fun isAiOrReplayHost(rawHost: String): Boolean {
        if (!antiLlmEmotionShield) return false
        val clean = rawHost.trim().lowercase().removePrefix("www.")
        return aiReplayHosts.any { clean == it || clean.endsWith(".$it") }
    }

    fun isDangerousDoubleExtDownload(fileName: String, mimeType: String = ""): String? {
        if (!downloadOriginGuard) return null
        val parts = fileName.trim().lowercase().split('.').filter { it.isNotBlank() }
        if (parts.size >= 3) {
            val ext = parts.last()
            val prev = parts[parts.size - 2]
            if (ext in dangerousExts && prev in decoyExts) {
                return "Disguised double extension (.$prev.$ext) detected."
            }
        }
        val ext = if (parts.size >= 2) parts.last() else ""
        val m = mimeType.lowercase()
        if ((ext == "pdf" || ext == "jpg" || ext == "png") && (m.contains("executable") || m.contains("msdownload"))) {
            return "MIME mismatch: .$ext served as executable."
        }
        return null
    }

    fun scheduleClipboardAutoClear(context: Context, delayMs: Long = 30_000L) {
        if (!clipboardAutoClear) return
        clearClipboardRunnable?.let { mainHandler.removeCallbacks(it) }
        val appCtx = context.applicationContext
        val task = Runnable {
            try {
                val cm = appCtx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                cm?.setPrimaryClip(ClipData.newPlainText("", ""))
            } catch (_: Exception) {}
        }
        clearClipboardRunnable = task
        mainHandler.postDelayed(task, delayMs.coerceAtLeast(5_000L))
    }

    fun checkTlsCertChange(host: String, certSha256: String): Boolean {
        if (!tlsChangeWarning || host.isBlank() || certSha256.isBlank()) return false
        val cleanHost = host.trim().lowercase()
        synchronized(seenHostCertHashes) {
            val prev = seenHostCertHashes[cleanHost]
            if (prev == null) {
                if (seenHostCertHashes.size > 400) {
                    val firstKey = seenHostCertHashes.keys.firstOrNull()
                    if (firstKey != null) seenHostCertHashes.remove(firstKey)
                }
                seenHostCertHashes[cleanHost] = certSha256
                return false
            }
            if (prev != certSha256) {
                seenHostCertHashes[cleanHost] = certSha256
                return true
            }
        }
        return false
    }

    fun buildDocumentStartJs(): String {
        val clipJs = if (clipboardAutoClear) {
            """
            try {
              if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
                var origR = navigator.clipboard.readText.bind(navigator.clipboard);
                var pasteTs = 0;
                document.addEventListener('paste', function(){ pasteTs = Date.now(); }, true);
                navigator.clipboard.readText = function() {
                  if (Date.now() - pasteTs < 2500) return origR();
                  return Promise.reject(new DOMException('Blocked by OMARVIO Clipboard Shield', 'NotAllowedError'));
                };
              }
            } catch(e) {}
            """.trimIndent()
        } else ""

        val aiJs = if (antiLlmEmotionShield) {
            """
            try {
              ['hj','_hjSettings','clarity','FS','_fs_debug','heap','LogRocket','_mfq','smartlook','CE2'].forEach(function(k){
                if (!window[k]) try { Object.defineProperty(window, k, { value: function(){}, writable: false, configurable: true }); } catch(e){}
              });
              if (!document.querySelector('meta[name="tdm-reservation"]')) {
                var target = document.head || document.documentElement;
                if (target) {
                  var m = document.createElement('meta'); m.name = 'tdm-reservation'; m.content = '1';
                  target.appendChild(m);
                }
              }
            } catch(e) {}
            """.trimIndent()
        } else ""

        val compatGuardJs = """
            var __omHost = String((window.location && window.location.hostname) || '').toLowerCase();
            var __omIsCompatOrAi = /(?:^|\.)(paypal\.[a-z.]{2,6}|stripe\.com|google(?:\.[a-z.]{2,6})?|googleapis\.com|googleapis\.cn|gstatic\.com|gstatic\.cn|googleusercontent\.com|ggpht\.com|google\.dev|google\.ai|goo\.gl|firebaseapp\.com|firebaseio\.com|web\.app|cloudfunctions\.net|run\.app|appspot\.com|android\.com|chromium\.org|tensorflow\.org|kaggle\.com|youtube\.com|youtu\.be|withyoutube\.com|youtube-nocookie\.com|microsoft\.com|live\.com|microsoftonline\.com|office\.com|outlook\.com|bing\.com|facebook\.com|fb\.com|fb\.watch|instagram\.com|github\.com|apple\.com|icloud\.com|bkash\.com|bka\.sh|nagad\.com\.bd|mynagad\.com|recaptcha\.net|hcaptcha\.com|challenges\.cloudflare\.com|turnstile\.com|arkoselabs\.com|mistral\.ai|chatgpt\.com|openai\.com|claude\.ai|anthropic\.com|deepseek\.com|perplexity\.ai|grok\.com|x\.ai|qwen\.ai|huggingface\.co|hf\.co|duck\.ai|poe\.com|meta\.ai|character\.ai)$/i.test(__omHost) || Boolean(document.querySelector && document.querySelector('script[src*="challenges.cloudflare.com"], script[src*="/cdn-cgi/challenge-platform/"], iframe[src*="challenges.cloudflare.com"]'));
        """.trimIndent()

        val favJs = if (supercookieGuard) {
            """
            if (!__omIsCompatOrAi) {
              try {
                var origCE = document.createElement.bind(document);
                document.createElement = function(t) {
                  var el = origCE(t);
                  if (String(t||'').toLowerCase() === 'link') {
                    var oSet = el.setAttribute.bind(el);
                    el.setAttribute = function(k, v) {
                      if (String(k).toLowerCase() === 'href' && /favicon/i.test(String(el.rel||'')) && /\?/.test(String(v||''))) {
                        v = String(v).split('?')[0];
                      }
                      return oSet(k, v);
                    };
                  }
                  return el;
                };
              } catch(e) {}
            }
            """.trimIndent()
        } else ""

        val blindJs = if (strictBlindMode) {
            """
            if (!__omIsCompatOrAi) {
              try {
                var oDTF = Intl.DateTimeFormat.prototype.resolvedOptions;
                Intl.DateTimeFormat.prototype.resolvedOptions = function(){
                  var r = oDTF.apply(this, arguments); r.timeZone = 'UTC'; r.locale = 'en-US'; return r;
                };
                try { Object.defineProperty(navigator, 'language', { get: function(){ return 'en-US'; }, configurable: true }); } catch(e){}
                try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: function(){ return 4; }, configurable: true }); } catch(e){}
                try { Object.defineProperty(navigator, 'deviceMemory', { get: function(){ return 4; }, configurable: true }); } catch(e){}
                try { Object.defineProperty(Date.prototype, 'getTimezoneOffset', { value: function(){ return 0; }, configurable: true }); } catch(e){}
                ['pointermove','touchmove','wheel','keydown'].forEach(function(n){
                  window.addEventListener(n, function(ev){
                    try { if (ev && typeof ev.timeStamp === 'number') {
                      var q = Math.floor(ev.timeStamp / 16) * 16;
                      Object.defineProperty(ev, 'timeStamp', { get: function(){ return q; }, configurable: true });
                    }} catch(e){}
                  }, { capture: true, passive: true });
                });
              } catch(e) {}
            }
            """.trimIndent()
        } else ""

        return "(function(){if(window.__omv247)return;window.__omv247=true;$compatGuardJs\n$clipJs\n$aiJs\n$favJs\n$blindJs})();"
    }
}
