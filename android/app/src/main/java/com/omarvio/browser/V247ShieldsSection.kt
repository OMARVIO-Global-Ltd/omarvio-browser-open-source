package com.omarvio.browser

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

internal data class V247ShieldUiItem(
    val key: String,
    val layer: String
)

private val V247_UI_ITEMS = listOf(
    V247ShieldUiItem("storagePartitioning", "L29"),
    V247ShieldUiItem("supercookieGuard", "L30"),
    V247ShieldUiItem("etagEviction", "L31"),
    V247ShieldUiItem("downloadOriginGuard", "L32"),
    V247ShieldUiItem("clipboardAutoClear", "L33"),
    V247ShieldUiItem("permissionFirewall", "L34"),
    V247ShieldUiItem("tlsChangeWarning", "L35"),
    V247ShieldUiItem("antiLlmEmotionShield", "L36"),
    V247ShieldUiItem("strictBlindMode", "L37"),
    V247ShieldUiItem("pqcHybridVault", "L38")
)

/**
 * Compact, self-contained Jetpack Compose section rendering all v2.0.47 shields
 * (Layers 29–38) with transparent Protects + When-to-turn-OFF guidance.
 */
@Composable
internal fun V247ShieldsSection(
    palette: OmarvioUiPalette,
    locale: ActiveAppLocale
) {
    val context = LocalContext.current
    val tick by AdvancedPrivacyShields.versionFlow.collectAsState()

    val ui = remember(locale.code) { V247ShieldsI18n.labels(locale) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(
            text = ui.sectionTitle,
            color = palette.accentCyan,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold
        )

        V247_UI_ITEMS.forEach { item ->
            val enabled = remember(tick, item.key) { AdvancedPrivacyShields.isEnabled(item.key) }
            val info = remember(item.key, locale) { TrackerShieldReasons.shield(item.key, locale) }
            val displayTitle = remember(item.key, locale.code, info.title) {
                V247ShieldsI18n.title(item.key, locale, info.title)
            }
            val onLabel = ui.onLabel
            val offLabel = ui.offLabel
            val protectsPrefix = ui.protectsPrefix
            val whenOffPrefix = ui.whenOffPrefix

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(palette.cardBgAlt)
                    .border(1.dp, palette.border, RoundedCornerShape(12.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = item.layer,
                            color = palette.accentCyan,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(palette.accentCyan.copy(alpha = 0.14f))
                                .padding(horizontal = 5.dp, vertical = 1.dp)
                        )
                        val badgeColor = if (info.recommendedOn) palette.accentGreen else Color(0xFFF59E0B)
                        Text(
                            text = if (info.recommendedOn) locale.t("recommended_on") else locale.t("default_off"),
                            color = badgeColor,
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(badgeColor.copy(alpha = 0.14f))
                                .border(0.5.dp, badgeColor.copy(alpha = 0.35f), RoundedCornerShape(4.dp))
                                .padding(horizontal = 4.dp, vertical = 1.dp)
                        )
                        Text(
                            text = displayTitle,
                            color = palette.textPrimary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f, fill = false)
                        )
                    }
                    Text(
                        text = "$protectsPrefix${info.whyOn}",
                        color = palette.accentGreen,
                        fontSize = 10.sp,
                        lineHeight = 13.sp
                    )
                    Text(
                        text = "$whenOffPrefix${info.whenOff}",
                        color = Color(0xFFF59E0B),
                        fontSize = 10.sp,
                        lineHeight = 13.sp
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(
                            if (enabled) palette.accentGreen.copy(alpha = 0.18f)
                            else palette.cardBg
                        )
                        .border(
                            1.dp,
                            if (enabled) palette.accentGreen.copy(alpha = 0.5f)
                            else palette.border,
                            RoundedCornerShape(8.dp)
                        )
                        .clickable {
                            AdvancedPrivacyShields.setFlag(context, item.key, !enabled)
                        }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (enabled) onLabel else offLabel,
                        color = if (enabled) palette.accentGreen else palette.textSecondary,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}
