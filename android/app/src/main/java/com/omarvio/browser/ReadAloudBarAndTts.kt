package com.omarvio.browser

import android.content.Intent
import android.media.AudioAttributes
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.omarvio.browser.OmarvioIcons as Icons
import java.util.Locale

/**
 * Modular TTS speech sanitizer, system-friendly voice selector, and 2D-draggable
 * collapsible floating reader bubble so it never blocks page controls.
 */
internal object OmarvioTtsHelper {
    private val URL_REGEX = Regex("""https?://\S+|www\.\S+""", RegexOption.IGNORE_CASE)
    private val MARKDOWN_REGEX = Regex("""[*_`#~|<>]+""")
    private val MULTI_SPACE_REGEX = Regex("""\s+""")
    private val ZERO_WIDTH_REGEX = Regex("""[\u200B-\u200F\uFEFF]""")
    private val SENTENCE_SPLIT_REGEX = Regex("""(?<=[।.!?])\s+|\n+""")

    fun sanitizeForSpeech(rawText: String): String {
        return rawText
            .replace(ZERO_WIDTH_REGEX, "")
            .replace(URL_REGEX, " ")
            .replace(MARKDOWN_REGEX, " ")
            .replace("•", ". ")
            .replace("·", ", ")
            .replace("—", ", ")
            .replace("–", ", ")
            .replace(MULTI_SPACE_REGEX, " ")
            .trim()
            .take(1800)
    }

    fun splitIntoClearChunks(rawText: String, maxChunkChars: Int = 340): List<String> {
        val cleaned = sanitizeForSpeech(rawText)
        if (cleaned.isEmpty()) return emptyList()
        if (cleaned.length <= maxChunkChars) return listOf(cleaned)
        val sentences = SENTENCE_SPLIT_REGEX.split(cleaned)
            .map { it.trim() }
            .filter { it.isNotEmpty() }
        if (sentences.isEmpty()) return listOf(cleaned.take(maxChunkChars))

        val out = ArrayList<String>()
        val current = StringBuilder()
        for (sentence in sentences) {
            if (current.isNotEmpty() && current.length + sentence.length + 1 > maxChunkChars) {
                out.add(current.toString().trim())
                current.setLength(0)
            }
            if (sentence.length > maxChunkChars) {
                var start = 0
                while (start < sentence.length) {
                    val end = (start + maxChunkChars).coerceAtMost(sentence.length)
                    out.add(sentence.substring(start, end).trim())
                    start = end
                }
            } else {
                if (current.isNotEmpty()) current.append(' ')
                current.append(sentence)
            }
        }
        if (current.isNotEmpty()) out.add(current.toString().trim())
        return out
    }

    fun configureAudioAttributes(engine: TextToSpeech) {
        try {
            engine.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
        } catch (_: Exception) {
        }
    }

    fun openSystemTtsSettings(context: android.content.Context, isBn: Boolean) {
        try {
            context.startActivity(
                Intent("com.android.settings.TTS_SETTINGS").apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            )
        } catch (_: Exception) {
            Toast.makeText(
                context,
                if (isBn) "ফোনের Settings > Accessibility > Text-to-speech খুলুন" else "Open Phone Settings > Accessibility > Text-to-speech",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    fun selectBestVoiceAndRate(engine: TextToSpeech, text: String, userSpeed: Float): String {
        val hasBengali = text.any { it in '\u0980'..'\u09FF' }
        val targetLang = if (hasBengali) "bn" else "en"
        val candidates = if (hasBengali) {
            listOf(Locale("bn", "BD"), Locale("bn", "IN"), Locale("bn"), Locale.getDefault())
        } else {
            listOf(Locale.US, Locale("en", "GB"), Locale.getDefault())
        }

        // Preserve user's high-quality default system voice when it already matches the detected language
        val defaultVoice: Voice? = try { engine.defaultVoice } catch (_: Exception) { null }
        val defaultMatches = defaultVoice != null &&
            defaultVoice.locale?.language?.lowercase(Locale.ROOT) == targetLang &&
            !(defaultVoice.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) == true)

        var chosenVoiceLabel = ""
        if (defaultMatches && defaultVoice != null && defaultVoice.quality >= Voice.QUALITY_NORMAL) {
            try {
                engine.voice = defaultVoice
                chosenVoiceLabel = defaultVoice.name
            } catch (_: Exception) {
            }
        } else {
            var chosenLocale: Locale? = null
            for (loc in candidates) {
                val langRes = try {
                    engine.setLanguage(loc)
                } catch (_: Exception) {
                    TextToSpeech.LANG_NOT_SUPPORTED
                }
                if (langRes != TextToSpeech.LANG_MISSING_DATA && langRes != TextToSpeech.LANG_NOT_SUPPORTED) {
                    chosenLocale = loc
                    break
                }
            }
            try {
                val availableVoices: Set<Voice>? = engine.voices
                if (!availableVoices.isNullOrEmpty()) {
                    val best = availableVoices
                        .filter { v ->
                            val vl = v.locale?.language?.lowercase(Locale.ROOT).orEmpty()
                            vl == targetLang && !(v.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) == true)
                        }
                        .sortedWith(
                            compareByDescending<Voice> { it.quality }
                                .thenByDescending { v ->
                                    if (hasBengali) v.locale?.country.equals("BD", ignoreCase = true)
                                    else v.locale?.country.equals("US", ignoreCase = true)
                                }
                                .thenBy { it.isNetworkConnectionRequired }
                                .thenBy { it.latency }
                        )
                        .firstOrNull()
                    if (best != null) {
                        engine.voice = best
                        chosenVoiceLabel = best.name
                    } else if (chosenLocale != null) {
                        engine.setLanguage(chosenLocale)
                    }
                }
            } catch (_: Exception) {
            }
        }

        val adjustedRate = if (hasBengali) {
            (userSpeed * 0.96f).coerceIn(0.75f, 1.8f)
        } else {
            userSpeed.coerceIn(0.75f, 1.8f)
        }
        try {
            engine.setPitch(1.0f)
            engine.setSpeechRate(adjustedRate)
        } catch (_: Exception) {
        }
        return chosenVoiceLabel
    }
}

@Composable
internal fun FloatingReadAloudBar(
    showReadAloudBar: Boolean,
    tapToReadEnabled: Boolean,
    hasParagraphs: Boolean,
    readAloudIndex: Int,
    totalParagraphs: Int,
    isTtsSpeaking: Boolean,
    ttsSpeechRate: Float,
    palette: OmarvioUiPalette,
    onTogglePlayPause: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onCycleSpeed: () -> Unit,
    onToggleTapToRead: () -> Unit,
    onClose: () -> Unit,
    onDragBy: (Float, Float) -> Unit = { _, _ -> },
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val hostView = LocalView.current
    val locale = rememberActiveAppLocale()
    val isBn = locale.isBangla
    var isCompact by remember { mutableStateOf(true) }

    // Screen-coordinate drag prevents jitter when moving the host ComposeView via translationX/Y
    val dragModifier = Modifier.pointerInput(hostView) {
        val loc = IntArray(2)
        var lastScreenX = 0f
        var lastScreenY = 0f
        detectDragGestures(
            onDragStart = { startOffset ->
                hostView.getLocationOnScreen(loc)
                lastScreenX = loc[0] + startOffset.x
                lastScreenY = loc[1] + startOffset.y
            },
            onDrag = { change, _ ->
                change.consume()
                hostView.getLocationOnScreen(loc)
                val curScreenX = loc[0] + change.position.x
                val curScreenY = loc[1] + change.position.y
                val dx = curScreenX - lastScreenX
                val dy = curScreenY - lastScreenY
                lastScreenX = curScreenX
                lastScreenY = curScreenY
                if (dx != 0f || dy != 0f) {
                    onDragBy(dx, dy)
                }
            }
        )
    }

    if (isCompact) {
        // Always-visible movable bubble with 1-tap Pause/Toggle and clear Close (OFF) button
        Row(
            modifier = modifier
                .shadow(elevation = 10.dp, shape = CircleShape)
                .clip(CircleShape)
                .background(palette.sheetBg.copy(alpha = 0.98f))
                .border(1.5.dp, palette.activeBorder.copy(alpha = 0.85f), CircleShape)
                .then(dragModifier)
                .padding(horizontal = 6.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            IconButton(
                onClick = {
                    if (isTtsSpeaking || (showReadAloudBar && hasParagraphs)) {
                        onTogglePlayPause()
                    } else {
                        onToggleTapToRead()
                    }
                },
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(if (isTtsSpeaking || tapToReadEnabled) palette.accentCyan else palette.accentGreen)
            ) {
                Icon(
                    imageVector = when {
                        isTtsSpeaking -> Icons.Default.Pause
                        tapToReadEnabled -> Icons.Default.TouchApp
                        else -> Icons.Default.PlayArrow
                    },
                    contentDescription = if (isBn) "চালু বা বন্ধ করুন" else "Toggle Voice Reader",
                    tint = palette.accentTextOnCyan,
                    modifier = Modifier.size(19.dp)
                )
            }
            Text(
                text = when {
                    isTtsSpeaking -> if (isBn) "চলছে · ${ttsSpeechRate}x" else "ON · ${ttsSpeechRate}x"
                    tapToReadEnabled -> if (isBn) "টাচ চালু" else "Tap ON"
                    else -> if (isBn) "ভয়েস" else "TTS"
                },
                color = palette.textPrimary,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .clickable { isCompact = false }
                    .padding(horizontal = 3.dp)
            )
            IconButton(onClick = { isCompact = false }, modifier = Modifier.size(26.dp)) {
                Icon(
                    Icons.Default.KeyboardArrowUp,
                    contentDescription = if (isBn) "বড় করুন" else "Expand",
                    tint = palette.textSecondary,
                    modifier = Modifier.size(17.dp)
                )
            }
            IconButton(
                onClick = onClose,
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(palette.dangerBg)
            ) {
                Icon(
                    Icons.Default.Close,
                    contentDescription = if (isBn) "সম্পূর্ণ বন্ধ করুন" else "Stop and turn off",
                    tint = palette.dangerText,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
        return
    }

    // Expanded compact draggable controller
    Column(
        modifier = modifier
            .widthIn(max = 320.dp)
            .shadow(elevation = 10.dp, shape = RoundedCornerShape(18.dp))
            .clip(RoundedCornerShape(18.dp))
            .background(palette.sheetBg.copy(alpha = 0.98f))
            .border(1.5.dp, palette.activeBorder.copy(alpha = 0.75f), RoundedCornerShape(18.dp))
            .then(dragModifier)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            modifier = Modifier
                .align(Alignment.CenterHorizontally)
                .size(width = 34.dp, height = 3.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(palette.border)
        )

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            if (showReadAloudBar && hasParagraphs) {
                IconButton(
                    onClick = onTogglePlayPause,
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .background(palette.accentGreen)
                ) {
                    Icon(
                        imageVector = if (isTtsSpeaking) Icons.Default.Pause else Icons.Default.PlayArrow,
                        contentDescription = if (isTtsSpeaking) "Pause" else "Play",
                        tint = palette.accentTextOnCyan,
                        modifier = Modifier.size(17.dp)
                    )
                }
                IconButton(onClick = onPrev, modifier = Modifier.size(26.dp)) {
                    Icon(Icons.Default.SkipPrevious, contentDescription = "Previous", tint = palette.textPrimary, modifier = Modifier.size(16.dp))
                }
                IconButton(onClick = onNext, modifier = Modifier.size(26.dp)) {
                    Icon(Icons.Default.SkipNext, contentDescription = "Next", tint = palette.textPrimary, modifier = Modifier.size(16.dp))
                }
            }

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (tapToReadEnabled) {
                        if (isBn) "যেকোনো লেখায় টাচ করুন" else "Tap any text to listen"
                    } else {
                        val idxLabel = "${readAloudIndex + 1}/${totalParagraphs.coerceAtLeast(1)}"
                        if (isBn) "ভয়েস রিডার ($idxLabel)" else "Voice Reader ($idxLabel)"
                    },
                    color = palette.accentCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (isBn) {
                        "গতি: ${ttsSpeechRate}x · টেনে যেকোনো স্থানে নিন"
                    } else {
                        "Speed: ${ttsSpeechRate}x · Drag anywhere"
                    },
                    color = palette.textMuted,
                    fontSize = 9.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.clickable { onCycleSpeed() }
                )
            }

            IconButton(
                onClick = { isCompact = true },
                modifier = Modifier
                    .size(26.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(palette.cardBg)
            ) {
                Icon(
                    Icons.Default.KeyboardArrowDown,
                    contentDescription = if (isBn) "ছোট করুন" else "Minimize",
                    tint = palette.textPrimary,
                    modifier = Modifier.size(16.dp)
                )
            }

            IconButton(onClick = onClose, modifier = Modifier.size(26.dp)) {
                Icon(
                    Icons.Default.Close,
                    contentDescription = if (isBn) "বন্ধ করুন" else "Close",
                    tint = palette.textMuted,
                    modifier = Modifier.size(15.dp)
                )
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = if (tapToReadEnabled) {
                    if (isBn) "টাচ-রিড চালু ✓" else "Tap-Read On ✓"
                } else {
                    if (isBn) "টাচ-রিড চালু করুন" else "Enable Tap-Read"
                },
                color = if (tapToReadEnabled) palette.accentTextOnCyan else palette.textPrimary,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(if (tapToReadEnabled) palette.accentCyan else palette.cardBg)
                    .clickable { onToggleTapToRead() }
                    .padding(horizontal = 9.dp, vertical = 5.dp)
            )
            Text(
                text = if (isBn) "ফোনের ভয়েস সেটিংস" else "System Voice",
                color = palette.accentCyan,
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(palette.cardBg)
                    .border(1.dp, palette.border, RoundedCornerShape(8.dp))
                    .clickable { OmarvioTtsHelper.openSystemTtsSettings(context, isBn) }
                    .padding(horizontal = 9.dp, vertical = 5.dp)
            )
        }
    }
}
