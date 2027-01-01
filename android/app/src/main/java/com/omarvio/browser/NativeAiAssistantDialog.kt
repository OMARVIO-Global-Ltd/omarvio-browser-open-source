package com.omarvio.browser

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.SharedPreferences
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.omarvio.browser.OmarvioIcons as Icons
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.net.URLEncoder

/**
 * Modular, 100% locale-aware Omarvio AI Assistant dialog.
 * Extracted out of BrowserOverlays.kt to keep files compact and builds reliable.
 */
@Composable
internal fun AiAssistantDialog(
    prefs: SharedPreferences,
    coroutineScope: CoroutineScope,
    isHomeVisible: Boolean,
    currentUrl: String,
    aiPromptInput: String,
    aiResponseText: String,
    aiSelectedModel: String,
    aiUseDirectEngine: Boolean,
    aiEngineLabel: String,
    isAiLoading: Boolean,
    aiErrorText: String?,
    isTtsSpeaking: Boolean,
    onPromptChange: (String) -> Unit,
    onResponseChange: (String, String) -> Unit,
    onModelChange: (String) -> Unit,
    onToggleDirectEngine: (Boolean) -> Unit,
    onLoadingChange: (Boolean) -> Unit,
    onErrorChange: (String?) -> Unit,
    onVoicePrompt: () -> Unit,
    onReadActivePageText: ((String) -> Unit) -> Unit,
    onSpeakText: (String) -> Unit,
    onStopSpeak: () -> Unit,
    onNavigateToUrl: (String) -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    val isBn = locale.isBangla

    fun askOmarvioAi(customPrompt: String? = null, pageTextOverride: String = "") {
        val promptToSend = (customPrompt ?: aiPromptInput).trim()
        if (promptToSend.isEmpty() || isAiLoading) return
        onStopSpeak()
        onLoadingChange(true)
        onErrorChange(null)
        coroutineScope.launch {
            val result = withContext(Dispatchers.IO) {
                val busyMsg = if (isBn) {
                    "সরাসরি AI ব্যস্ত রয়েছে। নিচের ChatGPT / Gemini / Perplexity বাটন দিয়ে ১-ট্যাপে খুলতে পারেন।"
                } else {
                    "Direct AI is busy right now. Use the ChatGPT, Gemini, or Perplexity buttons below for 1-tap access."
                }
                val emptyMsg = if (isBn) {
                    "সরাসরি উত্তর পাওয়া যায়নি। নিচের ChatGPT / Gemini / Perplexity বাটন ব্যবহার করুন।"
                } else {
                    "No direct answer returned. Try one of the direct AI platforms below."
                }
                if (aiUseDirectEngine) {
                    val direct = queryDirectPollinations(promptToSend, pageTextOverride, aiSelectedModel, currentUrl)
                    if (!direct.isNullOrBlank()) {
                        Result.success(direct to "Direct AI Engine (0% Server Proxy)")
                    } else {
                        val localExtract = buildExtractivePageAnswer(promptToSend, pageTextOverride)
                        if (!localExtract.isNullOrBlank()) {
                            Result.success(localExtract to "On-Device Page Extract")
                        } else {
                            val knowledge = queryKnowledgeFallback(promptToSend)
                            if (!knowledge.isNullOrBlank()) {
                                Result.success(knowledge to "Wikipedia / DDG Direct")
                            } else {
                                Result.failure(Exception(busyMsg))
                            }
                        }
                    }
                } else {
                    val localExtract = buildExtractivePageAnswer(promptToSend, pageTextOverride)
                    if (!localExtract.isNullOrBlank()) {
                        Result.success(localExtract to "On-Device Page Extract")
                    } else {
                        val knowledge = queryKnowledgeFallback(promptToSend)
                        if (!knowledge.isNullOrBlank()) {
                            Result.success(knowledge to "Wikipedia / DDG Direct")
                        } else {
                            val direct = queryDirectPollinations(promptToSend, pageTextOverride, aiSelectedModel, currentUrl)
                            if (!direct.isNullOrBlank()) {
                                Result.success(direct to "Direct AI Engine")
                            } else {
                                Result.failure(Exception(emptyMsg))
                            }
                        }
                    }
                }
            }
            onLoadingChange(false)
            result.onSuccess { (reply, sourceBadge) ->
                onResponseChange(reply, sourceBadge)
            }.onFailure { err ->
                onErrorChange(err.message)
            }
        }
    }

    Dialog(onDismissRequest = {
        onStopSpeak()
        onDismiss()
    }) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 640.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(22.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                    Column {
                        Text("Omarvio AI Assistant", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(
                            text = if (aiUseDirectEngine) "Direct Zero-Server AI (Pollinations)" else "Knowledge Direct (Wiki / DDG / On-Device)",
                            color = p.accentGreen,
                            fontSize = 10.sp,
                            modifier = Modifier.clickable {
                                val next = !aiUseDirectEngine
                                onToggleDirectEngine(next)
                                prefs.edit().putBoolean("ai_direct_engine", next).apply()
                            }
                        )
                    }
                }
                IconButton(onClick = {
                    onStopSpeak()
                    onDismiss()
                }, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = locale.t("close"), tint = p.textMuted)
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(
                    "gemini-4-hydrogen" to "Hydrogen",
                    "gemini-4-hydrogen-deep" to "Deep",
                    "gemini-3.1-flash-lite" to "Fast",
                    "gemini-4-bangla" to (if (isBn) "বাংলা" else "Bangla")
                ).forEach { (mId, mLabel) ->
                    val selected = aiSelectedModel == mId
                    Text(
                        text = mLabel,
                        color = if (selected) p.accentTextOnCyan else p.textSecondary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (selected) p.accentCyan else p.cardBg)
                            .clickable { onModelChange(mId) }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }

            if (!isHomeVisible && currentUrl.isNotBlank()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.activeBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                        .clickable {
                            onReadActivePageText { pageTxt ->
                                val defaultPrompt = if (isBn) {
                                    "এই ওয়েবপেজটির মূল বিষয়বস্তু সহজ বাংলায় সংক্ষেপে বুঝিয়ে দাও।"
                                } else {
                                    "Summarize the main points of this webpage clearly and concisely."
                                }
                                val prompt = aiPromptInput.trim().ifBlank { defaultPrompt }
                                onPromptChange(prompt)
                                askOmarvioAi(prompt, pageTxt)
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Default.MenuBook, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(16.dp))
                    Text(
                        text = if (isBn) "বর্তমান পেজ সারসংক্ষেপ করুন (AI Read)" else "Summarize Current Page (AI Read)",
                        color = p.textPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(p.inputBg)
                    .border(1.dp, p.border, RoundedCornerShape(14.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                BasicTextField(
                    value = aiPromptInput,
                    onValueChange = onPromptChange,
                    textStyle = TextStyle(color = p.textPrimary, fontSize = 13.sp),
                    cursorBrush = SolidColor(p.accentCyan),
                    maxLines = 4,
                    modifier = Modifier.weight(1f),
                    decorationBox = { inner ->
                        if (aiPromptInput.isEmpty()) {
                            Text(
                                text = if (isBn) "যেকোনো প্রশ্ন লিখুন বা মুখে বলুন..." else "Ask any question or use voice...",
                                color = p.textMuted,
                                fontSize = 13.sp
                            )
                        }
                        inner()
                    }
                )
                Spacer(modifier = Modifier.width(4.dp))
                IconButton(onClick = onVoicePrompt, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.Default.Mic, contentDescription = "Voice Prompt", tint = p.accentCyan, modifier = Modifier.size(19.dp))
                }
                Spacer(modifier = Modifier.width(4.dp))
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(if (isAiLoading) p.cardBgAlt else p.accentCyan)
                        .clickable(enabled = !isAiLoading) { askOmarvioAi() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Send", tint = p.accentTextOnCyan, modifier = Modifier.size(18.dp))
                }
            }

            if (isAiLoading) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth().height(2.dp), color = p.accentCyan)
            }

            aiErrorText?.let { err ->
                Text(
                    text = err,
                    color = p.dangerText,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(p.dangerBg)
                        .padding(10.dp)
                )
            }

            if (aiResponseText.isNotEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .heightIn(max = 260.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = aiEngineLabel.ifBlank { aiSelectedModel },
                            color = p.accentCyan,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (isTtsSpeaking) p.dangerBg else p.cardBgAlt)
                                    .clickable {
                                        if (isTtsSpeaking) onStopSpeak() else onSpeakText(aiResponseText)
                                    }
                                    .padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    if (isTtsSpeaking) Icons.Default.Stop else Icons.Default.RecordVoiceOver,
                                    contentDescription = "Speak",
                                    tint = if (isTtsSpeaking) p.dangerText else p.accentGreen,
                                    modifier = Modifier.size(13.dp)
                                )
                                Text(
                                    text = if (isTtsSpeaking) {
                                        if (isBn) "থামান" else "Stop"
                                    } else {
                                        if (isBn) "শুনুন" else "Listen"
                                    },
                                    color = if (isTtsSpeaking) p.dangerText else p.textPrimary,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            IconButton(
                                onClick = {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                    cm.setPrimaryClip(ClipData.newPlainText("OMARVIO AI", aiResponseText))
                                    Toast.makeText(
                                        context,
                                        if (isBn) "কপি করা হয়েছে" else "Copied to clipboard",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = locale.t("copy"), tint = p.textMuted, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                    Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                        Text(text = aiResponseText, color = p.textPrimary, fontSize = 13.sp, lineHeight = 19.sp)
                    }
                }
            }

            HorizontalDivider(color = p.border)
            Text(
                text = if (isBn) "বিশ্বের সব AI প্ল্যাটফর্ম — সরাসরি ওপেন (১২টি)" else "Global AI Platforms — Direct Access (12)",
                color = p.textMuted,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold
            )
            val qEnc = URLEncoder.encode(aiPromptInput.trim(), "UTF-8")
            val worldAiLinks = listOf(
                "ChatGPT" to (if (aiPromptInput.isNotBlank()) "https://chatgpt.com/?q=$qEnc" else "https://chatgpt.com/"),
                "Gemini" to "https://gemini.google.com/app",
                "Duck.ai" to (if (aiPromptInput.isNotBlank()) "https://duckduckgo.com/?q=$qEnc&ia=chat" else "https://duck.ai/"),
                "Claude" to "https://claude.ai/",
                "DeepSeek" to "https://chat.deepseek.com/",
                "Grok" to (if (aiPromptInput.isNotBlank()) "https://grok.com/?q=$qEnc" else "https://grok.com/"),
                "Perplexity" to (if (aiPromptInput.isNotBlank()) "https://www.perplexity.ai/search?q=$qEnc" else "https://www.perplexity.ai/"),
                "Copilot" to (if (aiPromptInput.isNotBlank()) "https://copilot.microsoft.com/?q=$qEnc" else "https://copilot.microsoft.com/"),
                "Meta AI" to "https://www.meta.ai/",
                "Mistral" to (if (aiPromptInput.isNotBlank()) "https://chat.mistral.ai/chat?q=$qEnc" else "https://chat.mistral.ai/"),
                "Qwen" to "https://chat.qwen.ai/",
                "HuggingChat" to "https://huggingface.co/chat/"
            )
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                worldAiLinks.chunked(3).forEach { rowItems ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        rowItems.forEach { (label, targetAiUrl) ->
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.cardBg)
                                    .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                    .clickable {
                                        onStopSpeak()
                                        onDismiss()
                                        onNavigateToUrl(targetAiUrl)
                                    }
                                    .padding(horizontal = 6.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = label,
                                    color = p.accentCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
