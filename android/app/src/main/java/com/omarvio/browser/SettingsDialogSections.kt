package com.omarvio.browser

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.provider.Settings
import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import com.omarvio.browser.OmarvioIcons as Icons
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import java.net.URLEncoder

/**
 * Modular sections extracted from NativeBrowserSettingsDialog to stay well below
 * the JVM 64KB bytecode method limit (preventing ASM MethodTooLargeException in CI).
 */

@Composable
internal fun SettingsUpdatesAndAppearanceSection(
    installedVersion: String,
    installedVersionCode: Int,
    normalizedTheme: String,
    forceDarkWeb: Boolean,
    textZoomPercent: Int,
    desktopZoomPercent: Int,
    backgroundPlayMode: String,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    isBn: Boolean,
    onDismiss: () -> Unit,
    onCheckRemoteUpdate: () -> Unit,
    onThemeModeChange: (String) -> Unit,
    onForceDarkChange: (Boolean) -> Unit,
    onTextZoomChange: (Int) -> Unit,
    onDesktopZoomChange: (Int) -> Unit,
    onBackgroundPlayModeChange: (String) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(locale.t("settings_updates"), color = p.accentGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.accentGreenBg)
                        .border(1.dp, p.accentGreen.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable { onDismiss(); onCheckRemoteUpdate() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.SystemUpdate, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(locale.t("settings_check_update"), color = p.accentGreenText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text("${locale.t("settings_current_version")}: v$installedVersion ($installedVersionCode)", color = p.accentGreenText.copy(alpha = 0.85f), fontSize = 11.sp)
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentGreen)
                }

                HorizontalDivider(color = p.border)
                Text(locale.t("settings_appearance"), color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                NativeLanguagePickerCard(palette = p, initiallyExpanded = false)

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(locale.t("browser_theme"), color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(
                            "light" to locale.t("theme_light"),
                            "dark" to locale.t("theme_dark"),
                            "oled" to locale.t("theme_oled")
                        ).forEach { (modeKey, modeLabel) ->
                            val selected = normalizedTheme == modeKey
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 40.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (selected) p.accentCyan else p.cardBgAlt)
                                    .border(1.dp, if (selected) p.accentCyan else p.border, RoundedCornerShape(10.dp))
                                    .clickable { onThemeModeChange(modeKey) }
                                    .padding(horizontal = 8.dp, vertical = 8.dp)
                            ) {
                                Text(
                                    text = modeLabel,
                                    color = if (selected) p.accentTextOnCyan else p.textPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.DarkMode,
                    title = locale.t("web_theme_sync"),
                    subtitle = locale.t("web_theme_sync_sub"),
                    checked = forceDarkWeb,
                    palette = p,
                    onCheckedChange = onForceDarkChange
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.TextFields, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(locale.t("text_size"), color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Text("${locale.t("text_size_sub")}: $textZoomPercent%", color = p.textMuted, fontSize = 11.sp)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, CircleShape)
                                .clickable { onTextZoomChange((textZoomPercent - 10).coerceAtLeast(50)) },
                            contentAlignment = Alignment.Center
                        ) { Text("−", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, CircleShape)
                                .clickable { onTextZoomChange((textZoomPercent + 10).coerceAtMost(200)) },
                            contentAlignment = Alignment.Center
                        ) { Text("+", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            Icon(Icons.Default.Laptop, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(locale.t("desktop_zoom"), color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                Text("${locale.t("desktop_zoom_sub")}: $desktopZoomPercent% (50%–250%)", color = p.textMuted, fontSize = 11.sp)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(p.cardBgAlt)
                                    .border(1.dp, p.border, CircleShape)
                                    .clickable { onDesktopZoomChange((desktopZoomPercent - 10).coerceAtLeast(50)) },
                                contentAlignment = Alignment.Center
                            ) { Text("−", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(p.cardBgAlt)
                                    .border(1.dp, p.border, RoundedCornerShape(8.dp))
                                    .clickable { onDesktopZoomChange(100) }
                                    .padding(horizontal = 8.dp, vertical = 6.dp),
                                contentAlignment = Alignment.Center
                            ) { Text("Fit", color = p.accentCyan, fontWeight = FontWeight.Bold, fontSize = 11.sp) }
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(p.cardBgAlt)
                                    .border(1.dp, p.border, CircleShape)
                                    .clickable { onDesktopZoomChange((desktopZoomPercent + 10).coerceAtMost(250)) },
                                contentAlignment = Alignment.Center
                            ) { Text("+", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
                        }
                    }
                    Slider(
                        value = desktopZoomPercent.coerceIn(50, 250).toFloat(),
                        onValueChange = { onDesktopZoomChange(((it / 5f).toInt() * 5).coerceIn(50, 250)) },
                        valueRange = 50f..250f,
                        colors = SliderDefaults.colors(
                            thumbColor = p.accentCyan,
                            activeTrackColor = p.accentCyan,
                            inactiveTrackColor = p.cardBgAlt
                        )
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                if (isBn) "ব্যাকগ্রাউন্ড ও স্ক্রিন-অফ মিডিয়া" else "Background & Screen-Off Media",
                                color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold
                            )
                            Text(
                                if (isBn) "অ্যাপ মিনিমাইজ বা স্ক্রিন অফ করলে YouTube/গান কীভাবে চলবে তা বাছুন"
                                else "Choose how YouTube or audio plays when minimized or screen is off",
                                color = p.textMuted, fontSize = 10.5.sp
                            )
                        }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(
                            Triple("audio", if (isBn) "শুধু অডিও" else "Audio Only", if (isBn) "PiP ছাড়া" else "No PiP"),
                            Triple("pip", if (isBn) "PiP + অডিও" else "PiP + Audio", if (isBn) "মিনি ভিডিও" else "Mini video"),
                            Triple("off", if (isBn) "বন্ধ" else "Off", if (isBn) "পজ হবে" else "Pause")
                        ).forEach { (id, title, sub) ->
                            val selected = backgroundPlayMode == id
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (selected) p.activeBg else p.cardBgAlt)
                                    .border(1.dp, if (selected) p.activeBorder else p.border, RoundedCornerShape(10.dp))
                                    .clickable { onBackgroundPlayModeChange(id) }
                                    .padding(horizontal = 6.dp, vertical = 8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    title,
                                    color = if (selected) p.accentCyan else p.textPrimary,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1
                                )
                                Text(sub, color = p.textMuted, fontSize = 9.5.sp, maxLines = 1)
                            }
                        }
                    }
                }

    }
}

@Composable
internal fun SettingsVoiceAndOfficialLinksSection(
    installedVersion: String,
    tapToReadEnabled: Boolean,
    p: OmarvioUiPalette,
    isBn: Boolean,
    onToggleTapToRead: (Boolean) -> Unit
) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                // Single clean Voice Reader (TTS) control
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    NativeSettingToggleRow(
                        icon = Icons.Default.RecordVoiceOver,
                        title = if (isBn) "ভয়েস রিডার (টাচ করে শুনুন)" else "Voice Reader (Tap-to-Read)",
                        subtitle = if (isBn) "ছোট ভাসমান বাবল — যেটুকু লেখায় টাচ করবেন শুধু সেটুকুই পড়ে শোনাবে" else "Compact movable bubble — reads only the text snippet you tap",
                        checked = tapToReadEnabled,
                        palette = p,
                        onCheckedChange = onToggleTapToRead
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.cardBgAlt)
                            .border(1.dp, p.border, RoundedCornerShape(10.dp))
                            .clickable { OmarvioTtsHelper.openSystemTtsSettings(context, isBn) }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            if (isBn) "ফোনের ভয়েস ও TTS সেটিংস (সেরা ভয়েস বাছুন)" else "Phone Voice & TTS Settings (Use your best system voice)",
                            color = p.textPrimary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f)
                        )
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(16.dp))
                    }
                }

                // First-page Official Links, Social Media & Direct Email Feedback
                HorizontalDivider(color = p.border)
                Text(
                    if (isBn) "সরাসরি ফিডব্যাক ও অফিসিয়াল লিংক" else "DIRECT FEEDBACK & OFFICIAL LINKS",
                    color = p.accentCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.accentCyan.copy(alpha = 0.4f), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.cardBgAlt)
                            .border(1.dp, p.activeBorder, RoundedCornerShape(10.dp))
                            .clickable {
                                try {
                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://omarvio.pages.dev")).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    })
                                } catch (_: Exception) {
                                    Toast.makeText(context, "https://omarvio.pages.dev", Toast.LENGTH_SHORT).show()
                                }
                            }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.omarvio_search_logo),
                            contentDescription = "OMARVIO GLOBAL LTD.",
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(Color.White),
                            contentScale = ContentScale.Crop
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text("OMARVIO GLOBAL LTD.", color = p.textPrimary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                            Text("https://omarvio.pages.dev", color = p.accentCyan, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(7.dp))
                                .background(Color(0xFF059669).copy(alpha = 0.2f))
                                .border(1.dp, Color(0xFF059669).copy(alpha = 0.55f), RoundedCornerShape(7.dp))
                                .padding(horizontal = 9.dp, vertical = 4.dp)
                        ) {
                            Text(if (isBn) "ভিজিট" else "Visit", color = p.textPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.accentGreenBg)
                            .border(1.dp, p.accentGreen.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                            .clickable {
                                try {
                                    val sub = URLEncoder.encode("[OMARVIO Android v$installedVersion] Feedback", "UTF-8")
                                    val mailIntent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:omarvio@cc.cc?subject=$sub"))
                                    context.startActivity(mailIntent)
                                } catch (_: Exception) {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Email", "omarvio@cc.cc"))
                                    Toast.makeText(
                                        context,
                                        if (isBn) "ইমেইল কপি হয়েছে: omarvio@cc.cc" else "Email copied: omarvio@cc.cc",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                            .padding(horizontal = 10.dp, vertical = 9.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                if (isBn) "সরাসরি ইমেইলে মতামত পাঠান" else "Send Direct Email Feedback",
                                color = p.accentGreenText,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text("omarvio@cc.cc", color = p.accentGreenText.copy(alpha = 0.85f), fontSize = 10.sp)
                        }
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(18.dp))
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(
                            Triple("Facebook", "https://www.facebook.com/omarvio.official", Color(0xFF1D4ED8)),
                            Triple("YouTube", "https://youtube.com/@omarvio", Color(0xFFDC2626)),
                            Triple("Telegram", "https://t.me/omarvio_app", Color(0xFF0284C7)),
                            Triple("Portal", "https://omarvio.cc.cc", Color(0xFF059669))
                        ).forEach { (label, targetUrl, accent) ->
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(accent.copy(alpha = 0.16f))
                                    .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(9.dp))
                                    .clickable {
                                        try {
                                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl)).apply {
                                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                            })
                                        } catch (_: Exception) {
                                            Toast.makeText(context, targetUrl, Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(label, color = p.textPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                            }
                        }
                    }
                }

    }
}

@Composable
internal fun SettingsPrivacyShieldsSection(
    blockedCount: Int,
    adBlockEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    doNotTrackEnabled: Boolean,
    stripReferrerEnabled: Boolean,
    webrtcShieldEnabled: Boolean,
    cookieRejecterEnabled: Boolean,
    chameleonEnabled: Boolean,
    httpsOnlyMode: Boolean,
    localNetworkShieldEnabled: Boolean,
    cnameShieldEnabled: Boolean,
    sensorBatterySpoofEnabled: Boolean,
    ultrasonicBlockEnabled: Boolean,
    metadataStripperEnabled: Boolean,
    promptSanitizerEnabled: Boolean,
    brandPhishingGuardEnabled: Boolean,
    activeDeceptionEnabled: Boolean,
    behavioralJitterEnabled: Boolean,
    decoyTrafficEnabled: Boolean,
    antiAdblockDefuserEnabled: Boolean,
    bounceTrackingEvictionEnabled: Boolean,
    offscreenWebglShieldEnabled: Boolean,
    hardwareScreenNormEnabled: Boolean,
    blockThirdPartyScriptsGlobal: Boolean,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    isBn: Boolean,
    onAdBlockChange: (Boolean) -> Unit,
    onBlockCookiesChange: (Boolean) -> Unit,
    onDntChange: (Boolean) -> Unit,
    onStripReferrerChange: (Boolean) -> Unit,
    onWebrtcShieldChange: (Boolean) -> Unit,
    onCookieRejecterChange: (Boolean) -> Unit,
    onChameleonChange: (Boolean) -> Unit,
    onHttpsOnlyChange: (Boolean) -> Unit,
    onLocalNetworkShieldChange: (Boolean) -> Unit,
    onCnameShieldChange: (Boolean) -> Unit,
    onSensorBatterySpoofChange: (Boolean) -> Unit,
    onUltrasonicBlockChange: (Boolean) -> Unit,
    onMetadataStripperChange: (Boolean) -> Unit,
    onPromptSanitizerChange: (Boolean) -> Unit,
    onBrandPhishingGuardChange: (Boolean) -> Unit,
    onActiveDeceptionChange: (Boolean) -> Unit,
    onBehavioralJitterChange: (Boolean) -> Unit,
    onDecoyTrafficChange: (Boolean) -> Unit,
    onAntiAdblockDefuserChange: (Boolean) -> Unit,
    onBounceTrackingEvictionChange: (Boolean) -> Unit,
    onOffscreenWebglShieldChange: (Boolean) -> Unit,
    onHardwareScreenNormChange: (Boolean) -> Unit,
    onBlockThirdPartyScriptsGlobalChange: (Boolean) -> Unit,
    onToggleEnergySaver: (Boolean) -> Unit
) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                // Unified Privacy & Ad-Block Shields near front of Settings (single source of truth)
                HorizontalDivider(color = p.border)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            if (isBn) "প্রাইভেসি ও অ্যাড-ব্লক শিল্ড ($blockedCount ব্লকড)" else "PRIVACY & AD-BLOCK SHIELDS ($blockedCount blocked)",
                            color = p.accentCyan,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            if (isBn) "সব ৩৮টি শিল্ড এক জায়গায় সাজানো" else "All 38 privacy shields unified in one place",
                            color = p.textMuted,
                            fontSize = 9.5.sp
                        )
                    }
                    Text(
                        if (isBn) "রিসেট কাউন্টার" else "Reset Counter",
                        color = Color(0xFFFB7185),
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(p.dangerBg)
                            .clickable {
                                AdBlockEngine.clearAllTrackerLogs()
                                Toast.makeText(
                                    context,
                                    if (isBn) "ট্র্যাকার কাউন্টার ও লগ ০-এ রিসেট হয়েছে" else "Tracker counter and log reset to 0",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                            .padding(horizontal = 9.dp, vertical = 4.dp)
                    )
                }

                var showAdvancedShields by remember { mutableStateOf(false) }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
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
                            if (locale.isBangla) "এক-ট্যাপ প্রাইভেসি প্রোফাইল" else "Quick Privacy Profiles",
                            color = p.accentCyan,
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, RoundedCornerShape(8.dp))
                                .padding(2.dp),
                            horizontalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = if (locale.isBangla) "সহজ" else "Simple",
                                color = if (!showAdvancedShields) p.accentTextOnCyan else p.textMuted,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(if (!showAdvancedShields) p.accentCyan else Color.Transparent)
                                    .clickable { showAdvancedShields = false }
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                            Text(
                                text = if (locale.isBangla) "সব শিল্ড" else "Advanced",
                                color = if (showAdvancedShields) p.accentTextOnCyan else p.textMuted,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(if (showAdvancedShields) p.accentCyan else Color.Transparent)
                                    .clickable { showAdvancedShields = true }
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = if (locale.isBangla) "ব্যালেন্সড" else "Balanced",
                            color = p.accentGreen,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(p.accentGreen.copy(alpha = 0.14f))
                                .border(0.5.dp, p.accentGreen.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                .clickable {
                                    onAdBlockChange(true)
                                    onBlockCookiesChange(true)
                                    onHttpsOnlyChange(true)
                                    onBrandPhishingGuardChange(true)
                                    onDecoyTrafficChange(false)
                                    onBlockThirdPartyScriptsGlobalChange(false)
                                    onToggleEnergySaver(false)
                                    Toast.makeText(
                                        context,
                                        if (locale.isBangla) "ব্যালেন্সড চালু — সব সাইট সহজে খুলবে" else "Balanced preset active — all sites compatible",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                                .padding(vertical = 7.dp),
                            textAlign = TextAlign.Center
                        )
                        Text(
                            text = if (locale.isBangla) "কঠোর" else "Strict",
                            color = p.accentCyan,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(p.accentCyan.copy(alpha = 0.14f))
                                .border(0.5.dp, p.accentCyan.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                .clickable {
                                    onAdBlockChange(true)
                                    onBlockCookiesChange(true)
                                    onHttpsOnlyChange(true)
                                    onDntChange(true)
                                    onStripReferrerChange(true)
                                    onWebrtcShieldChange(true)
                                    onCookieRejecterChange(true)
                                    onChameleonChange(true)
                                    onLocalNetworkShieldChange(true)
                                    onCnameShieldChange(true)
                                    onSensorBatterySpoofChange(true)
                                    onUltrasonicBlockChange(true)
                                    onMetadataStripperChange(true)
                                    onPromptSanitizerChange(true)
                                    onBrandPhishingGuardChange(true)
                                    onActiveDeceptionChange(true)
                                    onBehavioralJitterChange(true)
                                    onAntiAdblockDefuserChange(true)
                                    onBounceTrackingEvictionChange(true)
                                    onOffscreenWebglShieldChange(true)
                                    onHardwareScreenNormChange(true)
                                    onDecoyTrafficChange(false)
                                    showAdvancedShields = true
                                    Toast.makeText(
                                        context,
                                        if (locale.isBangla) "কঠোর প্রাইভেসি চালু (গরম রোধে Decoy বন্ধ)" else "Strict privacy active (Decoy kept OFF)",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                                .padding(vertical = 7.dp),
                            textAlign = TextAlign.Center
                        )
                        Text(
                            text = if (locale.isBangla) "ব্যাটারি" else "Battery",
                            color = Color(0xFFF59E0B),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFFF59E0B).copy(alpha = 0.14f))
                                .border(0.5.dp, Color(0xFFF59E0B).copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                .clickable {
                                    onAdBlockChange(true)
                                    onBlockCookiesChange(true)
                                    onHttpsOnlyChange(true)
                                    onBrandPhishingGuardChange(true)
                                    onDecoyTrafficChange(false)
                                    onBehavioralJitterChange(false)
                                    onActiveDeceptionChange(false)
                                    onOffscreenWebglShieldChange(false)
                                    onToggleEnergySaver(true)
                                    Toast.makeText(
                                        context,
                                        if (locale.isBangla) "ব্যাটারি সেভার চালু — ফোন কম গরম হবে" else "Battery Saver active — cooler & lower power",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                                .padding(vertical = 7.dp),
                            textAlign = TextAlign.Center
                        )
                    }
                }

                val offLbl = locale.t("when_off_label")
                val onRecLbl = locale.t("recommended_on")
                val offDefLbl = locale.t("default_off")
                val sAd = TrackerShieldReasons.shield("adblock", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = sAd.title,
                    subtitle = "${sAd.whyOn} ($blockedCount ${locale.t("menu_blocked")})",
                    whenOffNote = "$offLbl: ${sAd.whenOff}",
                    badgeText = if (sAd.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sAd.recommendedOn,
                    checked = adBlockEnabled,
                    palette = p,
                    onCheckedChange = onAdBlockChange
                )
                val sCk = TrackerShieldReasons.shield("cookies_3p", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = sCk.title,
                    subtitle = sCk.whyOn,
                    whenOffNote = "$offLbl: ${sCk.whenOff}",
                    badgeText = if (sCk.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sCk.recommendedOn,
                    checked = blockThirdPartyCookies,
                    palette = p,
                    onCheckedChange = onBlockCookiesChange
                )
                if (showAdvancedShields) {
                    SettingsAdvancedNetworkShields(
                        doNotTrackEnabled = doNotTrackEnabled,
                        stripReferrerEnabled = stripReferrerEnabled,
                        webrtcShieldEnabled = webrtcShieldEnabled,
                        cookieRejecterEnabled = cookieRejecterEnabled,
                        chameleonEnabled = chameleonEnabled,
                        offLbl = offLbl,
                        onRecLbl = onRecLbl,
                        offDefLbl = offDefLbl,
                        p = p,
                        locale = locale,
                        onDntChange = onDntChange,
                        onStripReferrerChange = onStripReferrerChange,
                        onWebrtcShieldChange = onWebrtcShieldChange,
                        onCookieRejecterChange = onCookieRejecterChange,
                        onChameleonChange = onChameleonChange
                    )
                }
                val sHttps = TrackerShieldReasons.shield("https_only", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Lock,
                    title = sHttps.title,
                    subtitle = sHttps.whyOn,
                    whenOffNote = "$offLbl: ${sHttps.whenOff}",
                    badgeText = if (sHttps.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sHttps.recommendedOn,
                    checked = httpsOnlyMode,
                    palette = p,
                    onCheckedChange = onHttpsOnlyChange
                )
                if (showAdvancedShields) {
                    SettingsAdvancedDeviceShields(
                        localNetworkShieldEnabled = localNetworkShieldEnabled,
                        cnameShieldEnabled = cnameShieldEnabled,
                        sensorBatterySpoofEnabled = sensorBatterySpoofEnabled,
                        ultrasonicBlockEnabled = ultrasonicBlockEnabled,
                        metadataStripperEnabled = metadataStripperEnabled,
                        promptSanitizerEnabled = promptSanitizerEnabled,
                        offLbl = offLbl,
                        onRecLbl = onRecLbl,
                        offDefLbl = offDefLbl,
                        p = p,
                        locale = locale,
                        onLocalNetworkShieldChange = onLocalNetworkShieldChange,
                        onCnameShieldChange = onCnameShieldChange,
                        onSensorBatterySpoofChange = onSensorBatterySpoofChange,
                        onUltrasonicBlockChange = onUltrasonicBlockChange,
                        onMetadataStripperChange = onMetadataStripperChange,
                        onPromptSanitizerChange = onPromptSanitizerChange
                    )
                }
                val sPh = TrackerShieldReasons.shield("phishing", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Warning,
                    title = sPh.title,
                    subtitle = sPh.whyOn,
                    whenOffNote = "$offLbl: ${sPh.whenOff}",
                    badgeText = if (sPh.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sPh.recommendedOn,
                    checked = brandPhishingGuardEnabled,
                    palette = p,
                    onCheckedChange = onBrandPhishingGuardChange
                )
                if (showAdvancedShields) {
                    SettingsAdvancedAntiAbuseShields(
                        activeDeceptionEnabled = activeDeceptionEnabled,
                        behavioralJitterEnabled = behavioralJitterEnabled,
                        decoyTrafficEnabled = decoyTrafficEnabled,
                        antiAdblockDefuserEnabled = antiAdblockDefuserEnabled,
                        bounceTrackingEvictionEnabled = bounceTrackingEvictionEnabled,
                        offscreenWebglShieldEnabled = offscreenWebglShieldEnabled,
                        hardwareScreenNormEnabled = hardwareScreenNormEnabled,
                        blockThirdPartyScriptsGlobal = blockThirdPartyScriptsGlobal,
                        offLbl = offLbl,
                        onRecLbl = onRecLbl,
                        offDefLbl = offDefLbl,
                        p = p,
                        locale = locale,
                        onActiveDeceptionChange = onActiveDeceptionChange,
                        onBehavioralJitterChange = onBehavioralJitterChange,
                        onDecoyTrafficChange = onDecoyTrafficChange,
                        onAntiAdblockDefuserChange = onAntiAdblockDefuserChange,
                        onBounceTrackingEvictionChange = onBounceTrackingEvictionChange,
                        onOffscreenWebglShieldChange = onOffscreenWebglShieldChange,
                        onHardwareScreenNormChange = onHardwareScreenNormChange,
                        onBlockThirdPartyScriptsGlobalChange = onBlockThirdPartyScriptsGlobalChange
                    )
                }
    }
}

@Composable
private fun SettingsAdvancedNetworkShields(
    doNotTrackEnabled: Boolean,
    stripReferrerEnabled: Boolean,
    webrtcShieldEnabled: Boolean,
    cookieRejecterEnabled: Boolean,
    chameleonEnabled: Boolean,
    offLbl: String,
    onRecLbl: String,
    offDefLbl: String,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    onDntChange: (Boolean) -> Unit,
    onStripReferrerChange: (Boolean) -> Unit,
    onWebrtcShieldChange: (Boolean) -> Unit,
    onCookieRejecterChange: (Boolean) -> Unit,
    onChameleonChange: (Boolean) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                val sDnt = TrackerShieldReasons.shield("dnt", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.PrivacyTip,
                    title = sDnt.title,
                    subtitle = sDnt.whyOn,
                    whenOffNote = "$offLbl: ${sDnt.whenOff}",
                    badgeText = if (sDnt.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sDnt.recommendedOn,
                    checked = doNotTrackEnabled,
                    palette = p,
                    onCheckedChange = onDntChange
                )
                val sRef = TrackerShieldReasons.shield("referrer", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.CleanHands,
                    title = sRef.title,
                    subtitle = sRef.whyOn,
                    whenOffNote = "$offLbl: ${sRef.whenOff}",
                    badgeText = if (sRef.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sRef.recommendedOn,
                    checked = stripReferrerEnabled,
                    palette = p,
                    onCheckedChange = onStripReferrerChange
                )
                val sWrtc = TrackerShieldReasons.shield("webrtc", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = sWrtc.title,
                    subtitle = sWrtc.whyOn,
                    whenOffNote = "$offLbl: ${sWrtc.whenOff}",
                    badgeText = if (sWrtc.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sWrtc.recommendedOn,
                    checked = webrtcShieldEnabled,
                    palette = p,
                    onCheckedChange = onWebrtcShieldChange
                )
                val sCb = TrackerShieldReasons.shield("cookie_banner", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = sCb.title,
                    subtitle = sCb.whyOn,
                    whenOffNote = "$offLbl: ${sCb.whenOff}",
                    badgeText = if (sCb.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sCb.recommendedOn,
                    checked = cookieRejecterEnabled,
                    palette = p,
                    onCheckedChange = onCookieRejecterChange
                )
                val sCham = TrackerShieldReasons.shield("chameleon", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Fingerprint,
                    title = sCham.title,
                    subtitle = sCham.whyOn,
                    whenOffNote = "$offLbl: ${sCham.whenOff}",
                    badgeText = if (sCham.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sCham.recommendedOn,
                    checked = chameleonEnabled,
                    palette = p,
                    onCheckedChange = onChameleonChange
                )
    }
}

@Composable
private fun SettingsAdvancedDeviceShields(
    localNetworkShieldEnabled: Boolean,
    cnameShieldEnabled: Boolean,
    sensorBatterySpoofEnabled: Boolean,
    ultrasonicBlockEnabled: Boolean,
    metadataStripperEnabled: Boolean,
    promptSanitizerEnabled: Boolean,
    offLbl: String,
    onRecLbl: String,
    offDefLbl: String,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    onLocalNetworkShieldChange: (Boolean) -> Unit,
    onCnameShieldChange: (Boolean) -> Unit,
    onSensorBatterySpoofChange: (Boolean) -> Unit,
    onUltrasonicBlockChange: (Boolean) -> Unit,
    onMetadataStripperChange: (Boolean) -> Unit,
    onPromptSanitizerChange: (Boolean) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                val sLn = TrackerShieldReasons.shield("local_net", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Public,
                    title = sLn.title,
                    subtitle = sLn.whyOn,
                    whenOffNote = "$offLbl: ${sLn.whenOff}",
                    badgeText = if (sLn.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sLn.recommendedOn,
                    checked = localNetworkShieldEnabled,
                    palette = p,
                    onCheckedChange = onLocalNetworkShieldChange
                )
                val sCname = TrackerShieldReasons.shield("cname", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = sCname.title,
                    subtitle = sCname.whyOn,
                    whenOffNote = "$offLbl: ${sCname.whenOff}",
                    badgeText = if (sCname.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sCname.recommendedOn,
                    checked = cnameShieldEnabled,
                    palette = p,
                    onCheckedChange = onCnameShieldChange
                )
                val sSens = TrackerShieldReasons.shield("sensor_battery", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.BatteryChargingFull,
                    title = sSens.title,
                    subtitle = sSens.whyOn,
                    whenOffNote = "$offLbl: ${sSens.whenOff}",
                    badgeText = if (sSens.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sSens.recommendedOn,
                    checked = sensorBatterySpoofEnabled,
                    palette = p,
                    onCheckedChange = onSensorBatterySpoofChange
                )
                val sUlt = TrackerShieldReasons.shield("ultrasonic", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.RecordVoiceOver,
                    title = sUlt.title,
                    subtitle = sUlt.whyOn,
                    whenOffNote = "$offLbl: ${sUlt.whenOff}",
                    badgeText = if (sUlt.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sUlt.recommendedOn,
                    checked = ultrasonicBlockEnabled,
                    palette = p,
                    onCheckedChange = onUltrasonicBlockChange
                )
                val sExif = TrackerShieldReasons.shield("exif", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Image,
                    title = sExif.title,
                    subtitle = sExif.whyOn,
                    whenOffNote = "$offLbl: ${sExif.whenOff}",
                    badgeText = if (sExif.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sExif.recommendedOn,
                    checked = metadataStripperEnabled,
                    palette = p,
                    onCheckedChange = onMetadataStripperChange
                )
                val sPs = TrackerShieldReasons.shield("prompt_sanitizer", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.CleanHands,
                    title = sPs.title,
                    subtitle = sPs.whyOn,
                    whenOffNote = "$offLbl: ${sPs.whenOff}",
                    badgeText = if (sPs.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sPs.recommendedOn,
                    checked = promptSanitizerEnabled,
                    palette = p,
                    onCheckedChange = onPromptSanitizerChange
                )
    }
}

@Composable
private fun SettingsAdvancedAntiAbuseShields(
    activeDeceptionEnabled: Boolean,
    behavioralJitterEnabled: Boolean,
    decoyTrafficEnabled: Boolean,
    antiAdblockDefuserEnabled: Boolean,
    bounceTrackingEvictionEnabled: Boolean,
    offscreenWebglShieldEnabled: Boolean,
    hardwareScreenNormEnabled: Boolean,
    blockThirdPartyScriptsGlobal: Boolean,
    offLbl: String,
    onRecLbl: String,
    offDefLbl: String,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    onActiveDeceptionChange: (Boolean) -> Unit,
    onBehavioralJitterChange: (Boolean) -> Unit,
    onDecoyTrafficChange: (Boolean) -> Unit,
    onAntiAdblockDefuserChange: (Boolean) -> Unit,
    onBounceTrackingEvictionChange: (Boolean) -> Unit,
    onOffscreenWebglShieldChange: (Boolean) -> Unit,
    onHardwareScreenNormChange: (Boolean) -> Unit,
    onBlockThirdPartyScriptsGlobalChange: (Boolean) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                val sDec = TrackerShieldReasons.shield("deception", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = sDec.title,
                    subtitle = sDec.whyOn,
                    whenOffNote = "$offLbl: ${sDec.whenOff}",
                    badgeText = if (sDec.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sDec.recommendedOn,
                    checked = activeDeceptionEnabled,
                    palette = p,
                    onCheckedChange = onActiveDeceptionChange
                )
                val sJit = TrackerShieldReasons.shield("jitter", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.TouchApp,
                    title = sJit.title,
                    subtitle = sJit.whyOn,
                    whenOffNote = "$offLbl: ${sJit.whenOff}",
                    badgeText = if (sJit.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sJit.recommendedOn,
                    checked = behavioralJitterEnabled,
                    palette = p,
                    onCheckedChange = onBehavioralJitterChange
                )
                val sChaff = TrackerShieldReasons.shield("decoy", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Sync,
                    title = sChaff.title,
                    subtitle = sChaff.whyOn,
                    whenOffNote = "$offLbl: ${sChaff.whenOff}",
                    badgeText = if (sChaff.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sChaff.recommendedOn,
                    checked = decoyTrafficEnabled,
                    palette = p,
                    onCheckedChange = onDecoyTrafficChange
                )
                val sAa = TrackerShieldReasons.shield("anti_adblock", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = sAa.title,
                    subtitle = sAa.whyOn,
                    whenOffNote = "$offLbl: ${sAa.whenOff}",
                    badgeText = if (sAa.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sAa.recommendedOn,
                    checked = antiAdblockDefuserEnabled,
                    palette = p,
                    onCheckedChange = onAntiAdblockDefuserChange
                )
                val sBn = TrackerShieldReasons.shield("bounce_evict", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = sBn.title,
                    subtitle = sBn.whyOn,
                    whenOffNote = "$offLbl: ${sBn.whenOff}",
                    badgeText = if (sBn.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sBn.recommendedOn,
                    checked = bounceTrackingEvictionEnabled,
                    palette = p,
                    onCheckedChange = onBounceTrackingEvictionChange
                )
                val sGl = TrackerShieldReasons.shield("offscreen_webgl", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Fingerprint,
                    title = sGl.title,
                    subtitle = sGl.whyOn,
                    whenOffNote = "$offLbl: ${sGl.whenOff}",
                    badgeText = if (sGl.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sGl.recommendedOn,
                    checked = offscreenWebglShieldEnabled,
                    palette = p,
                    onCheckedChange = onOffscreenWebglShieldChange
                )
                val sHw = TrackerShieldReasons.shield("hw_norm", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Laptop,
                    title = sHw.title,
                    subtitle = sHw.whyOn,
                    whenOffNote = "$offLbl: ${sHw.whenOff}",
                    badgeText = if (sHw.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sHw.recommendedOn,
                    checked = hardwareScreenNormEnabled,
                    palette = p,
                    onCheckedChange = onHardwareScreenNormChange
                )
                val sNs = TrackerShieldReasons.shield("noscript", locale)
                NativeSettingToggleRow(
                    icon = Icons.Default.Code,
                    title = sNs.title,
                    subtitle = sNs.whyOn,
                    whenOffNote = "$offLbl: ${sNs.whenOff}",
                    badgeText = if (sNs.recommendedOn) onRecLbl else offDefLbl,
                    badgeRecommendedOn = sNs.recommendedOn,
                    checked = blockThirdPartyScriptsGlobal,
                    palette = p,
                    onCheckedChange = onBlockThirdPartyScriptsGlobalChange
                )
                V247ShieldsSection(palette = p, locale = locale)
    }
}

@Composable
internal fun SettingsEnergyAndCacheSection(
    prefs: SharedPreferences,
    coroutineScope: CoroutineScope,
    tabs: List<BrowserTabState>,
    activeTabIndex: Int,
    energySaverEnabled: Boolean,
    isSyncingFilterLists: Boolean,
    dynamicFilterStatus: String,
    p: OmarvioUiPalette,
    isBn: Boolean,
    onToggleEnergySaver: (Boolean) -> Unit,
    onSleepAllBackgroundTabs: () -> Unit,
    onSleepTabAt: (Int) -> Unit,
    onCloseTabAt: (Int) -> Unit,
    onSyncFilterListsChange: (Boolean, String?) -> Unit,
    onInvalidateAdblockCache: () -> Unit
) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                HorizontalDivider(color = p.border)
                Text(
                    if (isBn) "এনার্জি সেভার ও মেমোরি ড্যাশবোর্ড" else "ENERGY SAVER & MEMORY DASHBOARD",
                    color = p.accentGreen,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )

                NativeSettingsHealthGraph(
                    tabs = tabs,
                    activeTabIndex = activeTabIndex,
                    energySaverEnabled = energySaverEnabled,
                    onToggleEnergySaver = onToggleEnergySaver,
                    onSleepAllBackgroundTabs = onSleepAllBackgroundTabs,
                    onSleepTabAt = onSleepTabAt,
                    onCloseTabAt = onCloseTabAt,
                    palette = p,
                    showEnergySaverToggle = true,
                    showTabList = true
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.activeBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.5f), RoundedCornerShape(14.dp))
                        .clickable {
                            if (!isSyncingFilterLists) {
                                onSyncFilterListsChange(true, null)
                                coroutineScope.launch {
                                    val (ok, status) = AdBlockEngine.invalidateMiddlewareCacheAndRefresh(prefs)
                                    onSyncFilterListsChange(false, status)
                                    onInvalidateAdblockCache()
                                    Toast.makeText(
                                        context,
                                        if (isBn) {
                                            if (ok) "⚡ Adblocker Middleware ক্যাশ রিসেট ও ফিল্টার রি-অ্যাপ্লাই সম্পন্ন ($status)" else "⚡ Adblocker ক্যাশ মুছে রিলোড করা হয়েছে"
                                        } else {
                                            if (ok) "⚡ Adblocker cache reset & filters re-applied ($status)" else "⚡ Adblocker cache cleared & reloaded"
                                        },
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Refresh, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                if (isBn) "অ্যাডব্লকার ক্যাশ ও ফিল্টার সিঙ্ক" else "Adblocker Middleware Cache & Filter Sync",
                                color = p.textPrimary,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = if (isSyncingFilterLists) {
                                    if (isBn) "Middleware ক্যাশ পরিষ্কার ও ফিল্টার রি-ফেচ হচ্ছে..." else "Clearing middleware cache & refreshing filters..."
                                } else {
                                    if (isBn) "সার্চ ইঞ্জিন বা পেজ ঠিকমতো না দেখালে ক্যাশ মুছে ফিল্টার রি-অ্যাপ্লাই করুন ($dynamicFilterStatus)"
                                    else "Reset cache and re-apply filters if a page displays incorrectly ($dynamicFilterStatus)"
                                },
                                color = p.textSecondary,
                                fontSize = 11.sp
                            )
                        }
                    }
                    Text(
                        text = if (isSyncingFilterLists) {
                            if (isBn) "হচ্ছে..." else "Syncing..."
                        } else {
                            if (isBn) "রিসেট" else "Reset"
                        },
                        color = p.accentCyan,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

    }
}

@Composable
internal fun SettingsAuditAndTelemetrySection(
    installedVersion: String,
    installedVersionCode: Int,
    blockedCount: Int,
    httpsOnlyMode: Boolean,
    p: OmarvioUiPalette,
    isBn: Boolean,
    onDismiss: () -> Unit,
    onOpenUrl: (String) -> Unit
) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                val openSourceAuditUrl = "https://github.com/${OmarvioBinding.OPENSOURCE_REPO}"
                val auditModules = listOf(
                    Triple("A-to-Z Features & Architecture", "README.md", "blob/main/README.md"),
                    Triple("38-Layer Privacy Shields & Adblocker", "src/engine/adblocker.ts", "blob/main/src/engine/adblocker.ts"),
                    Triple("Zero-Stub Smart Search Core", "src/engine/search/smartSearchCore.ts", "blob/main/src/engine/search/smartSearchCore.ts"),
                    Triple("Per-Site Isolation & Link Clinic", "src/engine/siteControls.ts", "blob/main/src/engine/siteControls.ts"),
                    Triple("Encrypted Vault & Offline Store", "src/engine/vault.ts", "blob/main/src/engine/vault.ts"),
                    Triple("Android Native Kotlin Shell", "android/app/.../omarvio/browser", "tree/main/android/app/src/main/java/com/omarvio/browser"),
                    Triple("Desktop Electron Shell (PC)", "desktop/main.cjs", "blob/main/desktop/main.cjs"),
                    Triple("Permissive License & NOTICE", "NOTICE", "blob/main/NOTICE"),
                    Triple("A-to-Z Privacy Policy", "PRIVACY.md", "blob/main/PRIVACY.md"),
                    Triple("Terms, License & Scope", "TERMS.md", "blob/main/TERMS.md"),
                    Triple("User Guide & Limitations", "GUIDE.md", "blob/main/GUIDE.md")
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.accentCyan.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                            Icon(Icons.Default.Code, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(19.dp))
                            Column {
                                Text(
                                    if (isBn) "ওপেন-সোর্স কোড অডিট টেবিল" else "Open-Source Code Audit Table",
                                    color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold
                                )
                                Text(
                                    if (isBn) "স্টাব-মুক্ত ক্লায়েন্ট, সার্চ কোর, NOTICE ও ৩৮টি শিল্ড সরাসরি অডিট করুন"
                                    else "Audit the stub-free client, search core, NOTICE, and all 38 shields directly",
                                    color = p.textMuted, fontSize = 10.sp
                                )
                            }
                        }
                        Text(
                            "Apache-2.0",
                            color = p.accentGreen,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(p.accentGreenBg)
                                .padding(horizontal = 7.dp, vertical = 3.dp)
                        )
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.cardBgAlt)
                            .border(1.dp, p.border, RoundedCornerShape(10.dp))
                    ) {
                        listOf(
                            (if (isBn) "রিপোজিটরি" else "Repository") to OmarvioBinding.OPENSOURCE_REPO,
                            (if (isBn) "ইউনিফায়েড লক" else "Version Lock") to "v$installedVersion (Code $installedVersionCode)",
                            (if (isBn) "সিস্টেম মডেল" else "System Model") to (if (isBn) "৩৮টি শিল্ড · জিরো-সার্ভার · জিরো-অ্যাডস" else "38 Shields · Zero-Server · Zero-Ads"),
                            (if (isBn) "নিরাপত্তা গ্যারান্টি" else "Integrity") to (if (isBn) "SLSA প্রোভেন্যান্স · NOTICE · SHA-256" else "SLSA Provenance · NOTICE · SHA-256")
                        ).forEachIndexed { idx, (label, value) ->
                            if (idx > 0) HorizontalDivider(color = p.border)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = label,
                                    color = p.textMuted,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.width(96.dp)
                                )
                                Text(
                                    text = value,
                                    color = if (idx == 0) p.accentCyan else if (idx == 3) p.accentGreen else p.textPrimary,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.weight(1f),
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.cardBgAlt)
                            .border(1.dp, p.border, RoundedCornerShape(10.dp))
                    ) {
                        auditModules.forEachIndexed { idx, (moduleTitle, repoPath, subUrl) ->
                            if (idx > 0) HorizontalDivider(color = p.border)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        onDismiss()
                                        onOpenUrl("$openSourceAuditUrl/$subUrl")
                                    }
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(moduleTitle, color = p.textPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(repoPath, color = p.textMuted, fontSize = 9.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                Text(
                                    if (isBn) "দেখুন" else "Inspect",
                                    color = p.accentCyan,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(p.activeBg)
                                        .border(1.dp, p.activeBorder, RoundedCornerShape(6.dp))
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.accentCyan)
                                .clickable {
                                    onDismiss()
                                    onOpenUrl(openSourceAuditUrl)
                                    Toast.makeText(
                                        context,
                                        if (isBn) "ব্রাউজারেই ওপেন-সোর্স কোড রিপো খোলা হচ্ছে..." else "Opening open-source repository...",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.Code, contentDescription = null, tint = p.accentTextOnCyan, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                if (isBn) "সম্পূর্ণ ওপেন-সোর্স রিপো খুলুন" else "Open Full Open-Source Repo",
                                color = p.accentTextOnCyan,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                .clickable {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Open-Source Repo", openSourceAuditUrl))
                                    Toast.makeText(
                                        context,
                                        if (isBn) "কপি হয়েছে: $openSourceAuditUrl" else "Copied: $openSourceAuditUrl",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                                .padding(horizontal = 10.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = "Copy Repo Link", tint = p.textPrimary, modifier = Modifier.size(14.dp))
                            Text(if (isBn) "কপি" else "Copy", color = p.textPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                val totalFpLive by AdBlockEngine.fingerprintAttemptCountFlow.collectAsState()
                val heuristicStats = remember(blockedCount, totalFpLive) { AdBlockEngine.getHeuristicMemoryStats() }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        "LIVE SHIELD TELEMETRY & ENGINE BOUNDARY",
                        color = p.accentCyan,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        "Blocked Requests: $blockedCount · Fingerprinting Probes: $totalFpLive",
                        color = p.textPrimary,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        "Heuristic Behavior Memory: ${heuristicStats.first} domains observed · ${heuristicStats.second} auto-blocked (3+ sites)",
                        color = p.textMuted,
                        fontSize = 11.sp
                    )
                    Text(
                        "HTTPS-Only Mixed-Content: ${if (httpsOnlyMode) "Passive HTTP allowed (compatibility); active HTTP scripts/iframes/styles blocked unless Compatibility Mode is ON" else "Compatibility (HTTPS-Only OFF)"} · Engine: Android System WebView (network interception, document-start JS, Storage/Cookie isolation enforced within OS WebView API bounds).",
                        color = p.textMuted,
                        fontSize = 10.sp,
                        lineHeight = 14.sp
                    )
                }

    }
}

@Composable
internal fun SettingsPrivateDnsSection(
    coroutineScope: CoroutineScope,
    doHMode: String,
    customDoHInput: String,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    isBn: Boolean,
    onDoHConfigChange: (String, String) -> Unit
) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                var selectedDoHMode by remember(doHMode) { mutableStateOf(doHMode.ifBlank { "system" }) }
                var customDnsDraft by remember(customDoHInput) { mutableStateOf(customDoHInput) }
                var dnsProbeMessage by remember { mutableStateOf("") }
                var isProbingDns by remember { mutableStateOf(false) }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.accentCyan.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.Security, contentDescription = null, tint = p.accentGreen, modifier = Modifier.size(20.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                if (isBn) "Private DNS (কাস্টম ইনপুট ও DoH সুরক্ষা)" else "Private DNS (Custom Hostname & DoH)",
                                color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold
                            )
                            Text(
                                if (isBn) "১-ট্যাপে প্রোভাইডার বাছুন অথবা নিজের Private DNS হোস্টনাম দিন (০ সার্ভার লোড)"
                                else "Pick a verified provider in 1 tap or enter your own Private DNS hostname",
                                color = p.textMuted, fontSize = 10.5.sp
                            )
                        }
                    }

                    val dohModes = listOf(
                        "system" to "System",
                        "cloudflare" to "Cloudflare",
                        "quad9" to "Quad9",
                        "adguard" to "AdGuard",
                        "custom" to "Custom"
                    )
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        dohModes.forEach { (id, label) ->
                            val active = selectedDoHMode.equals(id, ignoreCase = true)
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(if (active) p.activeBg else p.cardBgAlt)
                                    .border(1.dp, if (active) p.activeBorder else p.border, RoundedCornerShape(9.dp))
                                    .clickable {
                                        selectedDoHMode = id
                                        onDoHConfigChange(id, customDnsDraft.trim())
                                        Toast.makeText(context, "Private DNS: $label", Toast.LENGTH_SHORT).show()
                                    }
                                    .padding(vertical = 7.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    color = if (active) p.accentCyan else p.textPrimary,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1
                                )
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                .padding(horizontal = 10.dp, vertical = 9.dp)
                        ) {
                            if (customDnsDraft.isEmpty()) {
                                Text(
                                    if (locale.isBangla) "হোস্টনাম বা DoH URL (যেমন: dns.adguard-dns.com)" else "Hostname or DoH URL (e.g. dns.adguard-dns.com)",
                                    color = p.textMuted,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            BasicTextField(
                                value = customDnsDraft,
                                onValueChange = { customDnsDraft = it },
                                singleLine = true,
                                textStyle = TextStyle(color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium),
                                cursorBrush = SolidColor(p.accentCyan),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.accentGreenBg)
                                .border(1.dp, p.accentGreen.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                                .clickable(enabled = !isProbingDns) {
                                    val trimmed = customDnsDraft.trim()
                                    val nextMode = if (trimmed.isNotEmpty()) "custom" else selectedDoHMode
                                    selectedDoHMode = nextMode
                                    onDoHConfigChange(nextMode, trimmed)
                                    isProbingDns = true
                                    dnsProbeMessage = if (locale.isBangla) "যাচাই চলছে..." else "Testing..."
                                    coroutineScope.launch {
                                        val (ok, msg) = AdBlockEngine.probeDoHEndpoint(nextMode, trimmed)
                                        isProbingDns = false
                                        dnsProbeMessage = if (ok) "✅ $msg" else "⚠️ $msg"
                                        Toast.makeText(context, dnsProbeMessage, Toast.LENGTH_SHORT).show()
                                    }
                                }
                                .padding(horizontal = 11.dp, vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                if (isProbingDns) {
                                    if (locale.isBangla) "টেস্ট..." else "Testing..."
                                } else {
                                    if (locale.isBangla) "সেভ ও টেস্ট" else "Save & Test"
                                },
                                color = p.accentGreenText,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    if (dnsProbeMessage.isNotBlank()) {
                        Text(
                            dnsProbeMessage,
                            color = if (dnsProbeMessage.startsWith("✅")) p.accentGreen else Color(0xFFF59E0B),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    HorizontalDivider(color = p.border)
                    Text(
                        if (locale.isBangla) "ভেরিফায়েড ফ্রি Private DNS হোস্টনাম (ট্যাপ করলে কপি ও কাস্টমে বসবে):" else "Verified free Private DNS hostnames (tap to set & copy):",
                        color = p.textSecondary,
                        fontSize = 10.5.sp
                    )
                    val privateDnsPresets = listOf(
                        Triple(
                            "one.one.one.one",
                            if (locale.isBangla) "Cloudflare Fast (শূন্য লগ, সুপার স্পিড)" else "Cloudflare Fast (Zero-log, high speed)",
                            if (locale.isBangla) "ফাস্ট" else "Fast"
                        ),
                        Triple(
                            "security.cloudflare-dns.com",
                            "Cloudflare Malware Block",
                            if (locale.isBangla) "ম্যালওয়্যার ব্লক" else "Malware Block"
                        ),
                        Triple(
                            "dns.adguard-dns.com",
                            if (locale.isBangla) "AdGuard Ad-Block DNS (অ্যাড ও ট্র্যাকার ব্লক)" else "AdGuard Ad-Block DNS (Blocks ads & trackers)",
                            if (locale.isBangla) "অ্যাড-ব্লকার DNS" else "Ad-Block DNS"
                        ),
                        Triple(
                            "dns.quad9.net",
                            if (locale.isBangla) "Quad9 Threat Shield (নিরাপত্তা-কেন্দ্রিক)" else "Quad9 Threat Shield (Security-first)",
                            if (locale.isBangla) "সিকিউরিটি-ফার্স্ট" else "Security-First"
                        )
                    )
                    privateDnsPresets.forEach { (host, label, badge) ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .border(1.dp, p.border, RoundedCornerShape(10.dp))
                                .clickable {
                                    customDnsDraft = host
                                    selectedDoHMode = "custom"
                                    onDoHConfigChange("custom", host)
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Private DNS", host))
                                    val msg = if (locale.isBangla) "সেট ও কপি হয়েছে: $host ($badge)" else "Saved & copied: $host ($badge)"
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(host, color = p.accentCyan, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                Text(label, color = p.textMuted, fontSize = 10.sp)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    if (locale.isBangla) "সেট ও কপি" else "Set & Copy",
                                    color = p.accentGreen,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copy DNS host", tint = p.accentGreen, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(p.activeBg)
                            .border(1.dp, p.activeBorder, RoundedCornerShape(10.dp))
                            .clickable {
                                try {
                                    context.startActivity(
                                        Intent(Settings.ACTION_WIRELESS_SETTINGS).apply {
                                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                        }
                                    )
                                    val tip = if (locale.isBangla) {
                                        "Private DNS-এ ক্লিক করে কপি করা হোস্টনামটি পেস্ট করুন"
                                    } else {
                                        "Tap Private DNS and paste the copied hostname"
                                    }
                                    Toast.makeText(context, tip, Toast.LENGTH_LONG).show()
                                } catch (_: Exception) {
                                    val fallback = if (locale.isBangla) {
                                        "Android Settings > Network & Internet > Private DNS খুলুন"
                                    } else {
                                        "Open Android Settings > Network & Internet > Private DNS"
                                    }
                                    Toast.makeText(context, fallback, Toast.LENGTH_SHORT).show()
                                }
                            }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            if (locale.isBangla) "Android Private DNS সেটিংস খুলুন" else "Open Android Private DNS Settings",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                    }
                }


    }
}

@Composable
internal fun SettingsFiltersAndVaultSection(
    prefs: SharedPreferences,
    coroutineScope: CoroutineScope,
    easyListEnabled: Boolean,
    easyPrivacyEnabled: Boolean,
    privacyBadgerEnabled: Boolean,
    peterLoweEnabled: Boolean,
    malwarePhishingEnabled: Boolean,
    annoyancesEnabled: Boolean,
    adguardListEnabled: Boolean,
    regionalListEnabled: Boolean,
    saveHistory: Boolean,
    dynamicFilterStatus: String,
    isSyncingFilterLists: Boolean,
    vaultLockEnabled: Boolean,
    vaultPinCode: String,
    allowedHttpHostsList: List<String>,
    p: OmarvioUiPalette,
    locale: ActiveAppLocale,
    isBn: Boolean,
    onEasyListChange: (Boolean) -> Unit,
    onEasyPrivacyChange: (Boolean) -> Unit,
    onPrivacyBadgerChange: (Boolean) -> Unit,
    onPeterLoweChange: (Boolean) -> Unit,
    onMalwareChange: (Boolean) -> Unit,
    onAnnoyancesChange: (Boolean) -> Unit,
    onAdguardListChange: (Boolean) -> Unit,
    onRegionalListChange: (Boolean) -> Unit,
    onSaveHistoryChange: (Boolean) -> Unit,
    onSyncFilterListsChange: (Boolean, String?) -> Unit,
    onVaultToggle: (Boolean) -> Unit,
    onRequestSetPin: () -> Unit,
    onUpdateAllowedHttpHosts: (List<String>) -> Unit
) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                HorizontalDivider(color = p.border)
                Text("GRANULAR ADBLOCK FILTER LISTS", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "EasyList Core Ads",
                    subtitle = if (locale.isBangla) "ব্যানার বিজ্ঞাপন, পপ-আপ ও ভিডিও অ্যাড নেটওয়ার্ক ব্লক করুন" else "Block banner ads, pop-ups, and video ad networks",
                    checked = easyListEnabled,
                    palette = p,
                    onCheckedChange = onEasyListChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.PrivacyTip,
                    title = "EasyPrivacy Tracker Shield",
                    subtitle = if (locale.isBangla) "Analytics, বেকন পিক্সেল ও হিটম্যাপ ট্র্যাকার ব্লক করুন" else "Block analytics, tracking beacons, and heatmap scripts",
                    checked = easyPrivacyEnabled,
                    palette = p,
                    onCheckedChange = onEasyPrivacyChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = "Privacy Badger Heuristic Shield",
                    subtitle = if (locale.isBangla) "fbclid / utm_* ও ক্রস-সাইট ফিঙ্গারপ্রিন্টিং বন্ধ করুন" else "Strip fbclid / utm_* params and auto-block cross-site trackers",
                    checked = privacyBadgerEnabled,
                    palette = p,
                    onCheckedChange = onPrivacyBadgerChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Bolt,
                    title = "Peter Lowe's Fast Hosts",
                    subtitle = if (locale.isBangla) "০-মিলিসেকেন্ড ডোমেইন ফিল্টারিং ও দ্রুত পেজ লোডিং" else "Zero-overhead domain blocklist for faster page loads",
                    checked = peterLoweEnabled,
                    palette = p,
                    onCheckedChange = onPeterLoweChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Warning,
                    title = "Malware & Phishing Shield",
                    subtitle = if (locale.isBangla) "ক্ষতিকর ম্যালওয়্যার, ফিশিং পেজ ও ক্রিপ্টো-ড্রেইনার ব্লক করুন" else "Block malware hosts, phishing pages, and crypto drainers",
                    checked = malwarePhishingEnabled,
                    palette = p,
                    onCheckedChange = onMalwareChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.CleanHands,
                    title = "Cookie Banners & Annoyances",
                    subtitle = if (locale.isBangla) "বিরক্তিকর কুকি কনসেন্ট পপ-আপ ও ওভারলে লুকিয়ে রাখুন" else "Auto-hide annoying cookie consent pop-ups and overlays",
                    checked = annoyancesEnabled,
                    palette = p,
                    onCheckedChange = onAnnoyancesChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Security,
                    title = "AdGuard Social & Telemetry Shield",
                    subtitle = if (locale.isBangla) "AppMetrica, Meta/TikTok পিক্সেল ও মোবাইল অ্যাড SDK ব্লক করুন" else "Block AppMetrica, Meta/TikTok pixels, and mobile ad SDKs",
                    checked = adguardListEnabled,
                    palette = p,
                    onCheckedChange = onAdguardListChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Public,
                    title = "Regional BD / South-Asia Ad Shield",
                    subtitle = if (locale.isBangla) "দেশীয় ও আঞ্চলিক পপ-আন্ডার ও অ্যাড ব্রোকার ব্লক করুন" else "Block regional pop-unders and South-Asia ad brokers",
                    checked = regionalListEnabled,
                    palette = p,
                    onCheckedChange = onRegionalListChange
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.History,
                    title = "Save Browsing History",
                    subtitle = if (locale.isBangla) "ভিজিট করা সাইটের লোকাল হিস্ট্রি সংরক্ষণ করুন" else "Keep local history of visited sites on this device only",
                    checked = saveHistory,
                    palette = p,
                    onCheckedChange = onSaveHistoryChange
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.activeBg)
                        .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable {
                            if (!isSyncingFilterLists) {
                                onSyncFilterListsChange(true, null)
                                coroutineScope.launch {
                                    val (ok, status) = AdBlockEngine.refreshDynamicFilterLists(prefs, force = true)
                                    onSyncFilterListsChange(false, status)
                                    Toast.makeText(
                                        context,
                                        if (isBn) {
                                            if (ok) "🔄 ফিল্টার লিস্ট আপডেট হয়েছে: $status" else "⚠️ ফিল্টার লিস্ট সিঙ্ক ব্যর্থ"
                                        } else {
                                            if (ok) "🔄 Filter lists updated: $status" else "⚠️ Filter list sync failed"
                                        },
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Sync, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                if (isBn) "ডাইনামিক ফিল্টার লিস্ট অটো-সিঙ্ক" else "Dynamic Filter Lists Auto-Sync",
                                color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = if (isSyncingFilterLists) {
                                    if (isBn) "আপডেট হচ্ছে..." else "Updating..."
                                } else {
                                    if (isBn) "বর্তমান: $dynamicFilterStatus" else "Current: $dynamicFilterStatus"
                                },
                                color = p.textSecondary,
                                fontSize = 11.sp
                            )
                        }
                    }
                    Text(if (isBn) "আপডেট" else "Update", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Fingerprint,
                    title = if (isBn) "বায়োমেট্রিক ও পিন প্রাইভেসি লক" else "Biometric & PIN Privacy Lock",
                    subtitle = if (vaultLockEnabled && vaultPinCode.isNotEmpty()) {
                        if (isBn) "সক্রিয়: বুকমার্ক, হিস্ট্রি, ডাউনলোড ও সেটিংস লক করা আছে"
                        else "Active: bookmarks, history, downloads, and settings are locked"
                    } else {
                        if (isBn) "ফিঙ্গারপ্রিন্ট ও ৪-সংখ্যার পিন দিয়ে প্রাইভেট ডেটা সুরক্ষিত রাখুন"
                        else "Protect private data with fingerprint and a 4-digit PIN"
                    },
                    checked = vaultLockEnabled,
                    palette = p,
                    onCheckedChange = onVaultToggle
                )

                if (vaultLockEnabled) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .clickable { onRequestSetPin() }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            if (isBn) "ভল্ট ব্যাকআপ পিন পরিবর্তন করুন" else "Change Vault Backup PIN",
                            color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium
                        )
                        Text(if (isBn) "পরিবর্তন" else "Change", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "HTTPS-Only Exceptions (${allowedHttpHostsList.size})",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        if (allowedHttpHostsList.isNotEmpty()) {
                            Text(
                                "Clear All",
                                color = p.dangerText,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.clickable {
                                    AdBlockEngine.clearAllAllowedHttpHosts(prefs)
                                    onUpdateAllowedHttpHosts(emptyList())
                                }
                            )
                        }
                    }
                    if (allowedHttpHostsList.isEmpty()) {
                        Text(
                            if (isBn) "কোনো HTTP সাইটে ব্যতিক্রম অনুমতি দেওয়া নেই" else "No HTTP exception hosts allowed",
                            color = p.textMuted, fontSize = 11.sp
                        )
                    } else {
                        allowedHttpHostsList.forEach { hostItem ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.cardBgAlt)
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = hostItem,
                                    color = p.textPrimary,
                                    fontSize = 11.sp,
                                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Revoke",
                                    color = p.dangerText,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.clickable {
                                        AdBlockEngine.revokeHttpHost(hostItem, prefs)
                                        onUpdateAllowedHttpHosts(AdBlockEngine.getAllowedHttpHostsList())
                                    }
                                )
                            }
                        }
                    }
                }

    }
}

@Composable
internal fun SettingsSiteDataAndFooterSection(
    installedVersion: String,
    coroutineScope: CoroutineScope,
    activeEngine: NativeSearchEngine,
    isDesktopMode: Boolean,
    isJsEnabled: Boolean,
    downloadsCount: Int,
    p: OmarvioUiPalette,
    isBn: Boolean,
    onDismiss: () -> Unit,
    onOpenEngineModal: () -> Unit,
    onOpenPowerTools: () -> Unit,
    onOpenLinkClinic: () -> Unit,
    onOpenSiteControls: () -> Unit,
    onToggleDesktopMode: (Boolean) -> Unit,
    onJsChange: (Boolean) -> Unit,
    onOpenDownloads: () -> Unit,
    onClearAllData: () -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                HorizontalDivider(color = p.border)
                Text("SEARCH & SITE SETTINGS", color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .clickable { onDismiss(); onOpenEngineModal() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Search, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text("Search Engine", color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            val engineSummary = if (activeEngine.badge.isNotBlank()) "${activeEngine.label} (${activeEngine.badge})" else activeEngine.label
                            Text(
                                if (isBn) "বর্তমান: $engineSummary" else "Current: $engineSummary",
                                color = p.textMuted, fontSize = 11.sp
                            )
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.textMuted)
                }

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        Triple("Power Tools", Icons.Default.Tune, onOpenPowerTools),
                        Triple("Link Clinic", Icons.Default.Link, onOpenLinkClinic),
                        Triple("Site Controls", Icons.Default.Build, onOpenSiteControls)
                    ).forEach { (label, iconVec, action) ->
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(p.cardBg)
                                .border(1.dp, p.border, RoundedCornerShape(12.dp))
                                .clickable { onDismiss(); action() }
                                .padding(horizontal = 6.dp, vertical = 10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(iconVec, contentDescription = label, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                            Text(label, color = p.textPrimary, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                        }
                    }
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Laptop,
                    title = if (isBn) "ডেস্কটপ সাইট" else "Desktop Site",
                    subtitle = if (isBn) "ওয়েবসাইটগুলো কম্পিউটার ভার্সনে লোড করুন" else "Load websites in desktop layout",
                    checked = isDesktopMode,
                    palette = p,
                    onCheckedChange = onToggleDesktopMode
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.Code,
                    title = "JavaScript",
                    subtitle = if (isBn) "সাইটের ডাইনামিক ফিচার ও প্লেয়ার চালু রাখুন" else "Keep dynamic site features and media players enabled",
                    checked = isJsEnabled,
                    palette = p,
                    onCheckedChange = onJsChange
                )

                HorizontalDivider(color = p.border)
                Text(
                    if (isBn) "ডাউনলোড ও ব্রাউজিং ডেটা" else "DOWNLOADS & BROWSING DATA",
                    color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .clickable { onDismiss(); onOpenDownloads() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Download, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                if (isBn) "Omarvio ডাউনলোডস হাব" else "Omarvio Downloads Hub",
                                color = p.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                if (isBn) "সকল ডাউনলোড করা APK ও ফাইল ($downloadsCount)" else "All downloaded APKs and files ($downloadsCount)",
                                color = p.textMuted, fontSize = 11.sp
                            )
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.textMuted)
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.dangerBg)
                        .border(1.dp, p.dangerBorder.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                        .clickable { onClearAllData(); onDismiss() }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, tint = p.dangerText, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            if (isBn) "ব্রাউজিং ডেটা মুছুন" else "Clear Browsing Data",
                            color = p.dangerText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            if (isBn) "হিস্ট্রি, কুকি, ক্যাশ ও সাইট ডেটা মুছে ফেলুন" else "Delete history, cookies, cache, and site data",
                            color = p.dangerText.copy(alpha = 0.85f), fontSize = 11.sp
                        )
                    }
                }

                HorizontalDivider(color = p.border)
                Text(
                    if (isBn) "বিস্তারিত মতামত ও অন-ডিভাইস পরিসংখ্যান" else "DETAILED FEEDBACK & ON-DEVICE STATS",
                    color = p.accentCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold
                )

                NativeFeedbackAndStatsCard(
                    installedVersion = installedVersion,
                    coroutineScope = coroutineScope,
                    p = p
                )

                NativeSettingsPolicySection(palette = p)
    }
}
