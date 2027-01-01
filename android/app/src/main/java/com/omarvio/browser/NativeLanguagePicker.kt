package com.omarvio.browser

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.*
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
import com.omarvio.browser.OmarvioIcons as Icons

/**
 * Unified top-level App Language Picker.
 * Always pins Auto (Phone country language) + English side-by-side at the top so every user
 * sees their local language paired with English immediately, plus all 20 global languages.
 */
@Composable
internal fun NativeLanguagePickerCard(
    palette: OmarvioUiPalette,
    initiallyExpanded: Boolean = false
) {
    val context = LocalContext.current
    val locale = rememberActiveAppLocale()
    val deviceOpt = remember { AppI18n.deviceOption() }
    var showAll by remember { mutableStateOf(initiallyExpanded) }
    var query by remember { mutableStateOf("") }

    val filtered = remember(query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) AppI18n.supportedLanguages
        else AppI18n.supportedLanguages.filter {
            it.englishName.lowercase().contains(q) ||
                it.nativeName.lowercase().contains(q) ||
                it.code.contains(q)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(palette.cardBg)
            .border(1.dp, palette.accentCyan.copy(alpha = 0.4f), RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.Translate, contentDescription = null, tint = palette.accentCyan, modifier = Modifier.size(19.dp))
                Column {
                    Text(
                        text = locale.tb("lang_section_title"),
                        color = palette.textPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = locale.t("lang_section_sub"),
                        color = palette.textMuted,
                        fontSize = 10.5.sp,
                        lineHeight = 14.sp
                    )
                }
            }
        }

        // Top Pinned Quick Row: Auto (Phone Country) + English + Detected Local Language
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            LanguageChip(
                label = "${deviceOpt.flag} ${locale.t("lang_auto_label")}",
                sub = if (deviceOpt.code == "en") "English" else "${deviceOpt.nativeName} + EN",
                selected = locale.preference == "auto",
                palette = palette,
                modifier = Modifier.weight(1f)
            ) { AppI18n.setLanguage(context, "auto") }

            LanguageChip(
                label = "\uD83C\uDDFA\uD83C\uDDF8 English",
                sub = "100% EN",
                selected = locale.preference == "en",
                palette = palette,
                modifier = Modifier.weight(1f)
            ) { AppI18n.setLanguage(context, "en") }

            if (deviceOpt.code != "en") {
                LanguageChip(
                    label = "${deviceOpt.flag} ${deviceOpt.nativeName}",
                    sub = deviceOpt.englishName,
                    selected = locale.preference == deviceOpt.code,
                    palette = palette,
                    modifier = Modifier.weight(1f)
                ) { AppI18n.setLanguage(context, deviceOpt.code) }
            }
        }

        // Bilingual Pairing Switch (visible whenever a non-English language is active)
        if (!locale.isEnglish) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(palette.cardBgAlt)
                    .border(1.dp, palette.border.copy(alpha = 0.6f), RoundedCornerShape(10.dp))
                    .clickable { AppI18n.setBilingualHints(context, !locale.bilingual) }
                    .padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                    Text(
                        text = locale.t("lang_bilingual_title"),
                        color = palette.textPrimary,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = locale.t("lang_bilingual_sub"),
                        color = palette.textMuted,
                        fontSize = 10.sp,
                        lineHeight = 13.sp
                    )
                }
                Switch(
                    checked = locale.bilingual,
                    onCheckedChange = { AppI18n.setBilingualHints(context, it) },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = palette.accentTextOnCyan,
                        checkedTrackColor = palette.accentCyan,
                        uncheckedThumbColor = palette.textMuted,
                        uncheckedTrackColor = palette.cardBg
                    )
                )
            }
        }

        // Expand/Collapse All 20 Global Languages
        Text(
            text = if (showAll) "▲ ${locale.t("lang_less_toggle")}" else "▼ ${locale.t("lang_more_toggle")}",
            color = palette.accentCyan,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier
                .clip(RoundedCornerShape(8.dp))
                .clickable { showAll = !showAll }
                .padding(vertical = 4.dp, horizontal = 2.dp)
        )

        if (showAll) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(palette.cardBgAlt)
                    .border(1.dp, palette.border, RoundedCornerShape(10.dp))
                    .padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(Icons.Default.Search, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(15.dp))
                BasicTextField(
                    value = query,
                    onValueChange = { query = it },
                    singleLine = true,
                    textStyle = TextStyle(color = palette.textPrimary, fontSize = 12.sp),
                    cursorBrush = SolidColor(palette.accentCyan),
                    modifier = Modifier.weight(1f),
                    decorationBox = { inner ->
                        if (query.isEmpty()) Text(locale.t("lang_search_hint"), color = palette.textMuted, fontSize = 11.5.sp)
                        inner()
                    }
                )
            }

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                filtered.chunked(2).forEach { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        pair.forEach { opt ->
                            val selected = locale.preference == opt.code
                            LanguageChip(
                                label = "${opt.flag} ${opt.nativeName}",
                                sub = if (opt.code == "en") "Global Default" else opt.englishName,
                                selected = selected,
                                palette = palette,
                                modifier = Modifier.weight(1f)
                            ) { AppI18n.setLanguage(context, opt.code) }
                        }
                        if (pair.size == 1) Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun LanguageChip(
    label: String,
    sub: String,
    selected: Boolean,
    palette: OmarvioUiPalette,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(if (selected) palette.accentCyan.copy(alpha = 0.2f) else palette.cardBgAlt)
            .border(
                width = 1.dp,
                color = if (selected) palette.accentCyan else palette.border,
                shape = RoundedCornerShape(10.dp)
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 7.dp),
        horizontalAlignment = Alignment.Start
    ) {
        Text(
            text = label,
            color = if (selected) palette.accentCyan else palette.textPrimary,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = sub,
            color = palette.textMuted,
            fontSize = 9.5.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
