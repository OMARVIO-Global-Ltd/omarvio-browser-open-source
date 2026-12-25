package com.omarvio.browser

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.util.Base64
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.Toast
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import com.omarvio.browser.OmarvioIcons as Icons
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

internal data class InstalledPwaEntry(
    val id: String,
    val title: String,
    val startUrl: String,
    val themeColor: String = "",
    val displayMode: String = "standalone",
    val installedAt: Long = System.currentTimeMillis()
)

@Composable
internal fun InstalledPwasDialog(
    entries: List<InstalledPwaEntry>,
    onLaunchPwa: (InstalledPwaEntry) -> Unit,
    onRemovePwa: (InstalledPwaEntry) -> Unit,
    onDismiss: () -> Unit,
    themeMode: String = AdBlockEngine.themeMode
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 520.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Apps, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("ইনস্টল করা অ্যাপ (PWA)", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("আলাদা স্ট্যান্ডঅ্যালোন অ্যাপ উইন্ডো হিসেবে খুলুন", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            if (entries.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.border, RoundedCornerShape(14.dp))
                        .padding(18.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "এখনো কোনো Web App (PWA) ইনস্টল করা হয়নি।\nযেকোনো সাইট খুলে Omnibox বা ৩-ডট মেনু থেকে 'Add to Home screen (PWA)' চাপুন।",
                        color = p.textMuted,
                        fontSize = 12.sp,
                        lineHeight = 18.sp
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f, fill = false),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(entries) { entry ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(p.cardBg)
                                .border(1.dp, p.border, RoundedCornerShape(14.dp))
                                .clickable {
                                    onDismiss()
                                    onLaunchPwa(entry)
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                val logoRes = brandLogoResId(entry.startUrl) ?: brandLogoResId(entry.title)
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(p.cardBgAlt)
                                        .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (logoRes != null) {
                                        Image(
                                            painter = painterResource(id = logoRes),
                                            contentDescription = entry.title,
                                            contentScale = ContentScale.Fit,
                                            modifier = Modifier.size(26.dp)
                                        )
                                    } else {
                                        Text(
                                            text = entry.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "A",
                                            color = p.accentCyan,
                                            fontWeight = FontWeight.ExtraBold,
                                            fontSize = 16.sp
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = entry.title,
                                        color = p.textPrimary,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = entry.startUrl,
                                        color = p.textMuted,
                                        fontSize = 10.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                IconButton(
                                    onClick = { onRemovePwa(entry) },
                                    modifier = Modifier.size(30.dp)
                                ) {
                                    Icon(Icons.Default.Delete, contentDescription = "Remove PWA", tint = p.dangerText, modifier = Modifier.size(16.dp))
                                }
                                Icon(Icons.Default.ChevronRight, contentDescription = "Launch PWA", tint = p.accentCyan, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativePowerToolsDialog(
    prefs: SharedPreferences,
    isHomeVisible: Boolean,
    themeMode: String = AdBlockEngine.themeMode,
    onApplyLiveScripts: () -> Unit,
    onTriggerReaderMode: () -> Unit,
    onOpenFullSettings: (() -> Unit)? = null,
    onDismiss: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val locale = rememberActiveAppLocale()
    val isBn = locale.isBangla
    var hideShorts by remember { mutableStateOf(AdBlockEngine.focusHideShorts) }
    var hideReels by remember { mutableStateOf(AdBlockEngine.focusHideReels) }
    var hideCookies by remember { mutableStateOf(AdBlockEngine.focusHideCookies) }
    var hideLogin by remember { mutableStateOf(AdBlockEngine.focusHideLogin) }
    var nightFilter by remember { mutableStateOf(AdBlockEngine.nightFilterEnabled) }
    var nightWarmth by remember { mutableStateOf(AdBlockEngine.nightWarmth.toFloat()) }

    fun persistAndApply() {
        AdBlockEngine.focusHideShorts = hideShorts
        AdBlockEngine.focusHideReels = hideReels
        AdBlockEngine.focusHideCookies = hideCookies
        AdBlockEngine.focusHideLogin = hideLogin
        AdBlockEngine.nightFilterEnabled = nightFilter
        AdBlockEngine.nightWarmth = nightWarmth.toInt().coerceIn(10, 80)
        AdBlockEngine.saveToPrefs(prefs)
        onApplyLiveScripts()
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Tune, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text(
                            text = if (isBn) "ওমারভিও পাওয়ার টুলস" else "OMARVIO Power Tools",
                            color = p.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp
                        )
                        Text(
                            text = if (isBn) "ফোকাস মোড, নাইট অ্যাম্বার ও রিডার কন্ট্রোল" else "Focus Mode, Night Amber Shield & Reader Controls",
                            color = p.textMuted,
                            fontSize = 11.sp
                        )
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = locale.t("close"), tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = if (isBn) "ফোকাস ও ডিস্ট্র্যাকশন শিল্ড" else "FOCUS & DISTRACTION SHIELD",
                    color = p.accentCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                NativeSettingToggleRow(
                    icon = Icons.Default.VisibilityOff,
                    title = if (isBn) "YouTube Shorts লুকান" else "Hide YouTube Shorts",
                    subtitle = if (isBn) "ইউটিউব হোম ও সার্চ থেকে Shorts সেকশন হাইড রাখুন" else "Hide Shorts shelves from YouTube home and search",
                    checked = hideShorts,
                    palette = p
                ) { hideShorts = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.VisibilityOff,
                    title = if (isBn) "Facebook / Instagram Reels ব্লক" else "Hide Facebook / Instagram Reels",
                    subtitle = if (isBn) "রিলস ও শর্ট-ভিডিও ফিড আড়াল করে মূল কন্টেন্ট দেখুন" else "Hide Reels and short-video feeds for distraction-free browsing",
                    checked = hideReels,
                    palette = p
                ) { hideReels = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = if (isBn) "Cookie Banners লুকান" else "Hide Cookie Banners",
                    subtitle = if (isBn) "বিরক্তিকর কুকি পপ-আপ ডায়ালগ অটো হাইড করুন" else "Automatically hide intrusive cookie consent pop-ups",
                    checked = hideCookies,
                    palette = p
                ) { hideCookies = it; persistAndApply() }

                NativeSettingToggleRow(
                    icon = Icons.Default.Lock,
                    title = if (isBn) "Login-Wall ওভারলে সরান" else "Hide Login-Wall Overlays",
                    subtitle = if (isBn) "পড়ার মাঝখানে আসা লগইন-রিমাইন্ডার মডাল লুকান" else "Dismiss annoying login reminder modals while reading",
                    checked = hideLogin,
                    palette = p
                ) { hideLogin = it; persistAndApply() }

                HorizontalDivider(color = p.border)
                Text(
                    text = if (isBn) "নাইট অ্যাম্বার ও রিডিং" else "NIGHT AMBER & READING",
                    color = p.accentCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )

                NativeSettingToggleRow(
                    icon = Icons.Default.DarkMode,
                    title = if (isBn) "Night Amber Eye-Shield" else "Night Amber Eye-Shield",
                    subtitle = if (isBn) "রাতের পড়ার সময় ব্লু-লাইট কমিয়ে আরামদায়ক অ্যাম্বার টিন্ট দিন" else "Reduce blue light with a warm amber tint for night reading",
                    checked = nightFilter,
                    palette = p
                ) { nightFilter = it; persistAndApply() }

                if (nightFilter) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = if (isBn) "অ্যাম্বার তীব্রতা: ${nightWarmth.toInt()}%" else "Amber Warmth Intensity: ${nightWarmth.toInt()}%",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Slider(
                            value = nightWarmth,
                            onValueChange = {
                                nightWarmth = it
                                persistAndApply()
                            },
                            valueRange = 10f..80f,
                            colors = SliderDefaults.colors(
                                thumbColor = Color(0xFFF59E0B),
                                activeTrackColor = Color(0xFFF59E0B),
                                inactiveTrackColor = p.cardBgAlt
                            )
                        )
                    }
                }

                if (!isHomeVisible) {
                    Button(
                        onClick = { onDismiss(); onTriggerReaderMode() },
                        colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = Color(0xFF04111D)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.MenuBook, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isBn) "এই পেজে ক্লিন রিডার মোড চালু করুন" else "Open Clean Reader Mode on Current Page",
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                }

                if (onOpenFullSettings != null) {
                    HorizontalDivider(color = p.border)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.activeBg)
                            .border(1.dp, p.activeBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                            .clickable {
                                onDismiss()
                                onOpenFullSettings()
                            }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Shield, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                            Column {
                                Text(
                                    text = if (isBn) "সব প্রাইভেসি ও শিল্ড সেটিংস" else "All Privacy & Shield Settings",
                                    color = p.textPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = if (isBn) "Chameleon, DNS ও ৩৮-লেয়ার শিল্ড এক জায়গায়" else "Chameleon, DNS & 38-Layer Shields in one place",
                                    color = p.textMuted,
                                    fontSize = 10.sp
                                )
                            }
                        }
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeLinkClinicDialog(
    initialUrl: String,
    themeMode: String = AdBlockEngine.themeMode,
    onOpenCleanUrl: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    var inputUrl by remember(initialUrl) { mutableStateOf(initialUrl) }
    val report = remember(inputUrl) {
        if (inputUrl.trim().isNotEmpty()) AdBlockEngine.analyzeLinkClinic(inputUrl) else null
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 580.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Link, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("OMARVIO Link Clinic", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("অন-ডিভাইস ফিশিং, রিডাইরেক্ট ও ট্র্যাকার অডিট", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.cardBgAlt)
                        .border(1.dp, p.border, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp)
                ) {
                    if (inputUrl.isEmpty()) {
                        Text("যেকোনো লিংক পেস্ট করে যাচাই করুন (https://...)", color = p.textMuted, fontSize = 12.sp)
                    }
                    BasicTextField(
                        value = inputUrl,
                        onValueChange = { inputUrl = it },
                        textStyle = TextStyle(color = p.textPrimary, fontSize = 12.5.sp),
                        cursorBrush = SolidColor(p.accentCyan),
                        maxLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                if (report != null) {
                    val isHigh = report.riskLevel == "high"
                    val isCaution = report.riskLevel == "caution"
                    val badgeColor = when {
                        isHigh -> p.dangerText
                        isCaution -> Color(0xFFF59E0B)
                        else -> p.accentGreen
                    }
                    val badgeBg = when {
                        isHigh -> p.dangerBg
                        isCaution -> Color(0xFFF59E0B).copy(alpha = 0.14f)
                        else -> p.accentGreenBg
                    }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(p.cardBg)
                            .border(1.dp, badgeColor.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(
                                if (report.riskLevel == "safe") Icons.Default.CheckCircle else Icons.Default.Warning,
                                contentDescription = null,
                                tint = badgeColor,
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                when (report.riskLevel) {
                                    "high" -> "HIGH RISK · ক্ষতিকর লিংক শনাক্ত"
                                    "caution" -> "CAUTION · সতর্কতা প্রয়োজন"
                                    else -> "SAFE & CLEAN · নিরাপদ লিংক"
                                },
                                color = badgeColor,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.ExtraBold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(badgeBg)
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }

                        Text("Sanitized Clean URL:", color = p.textMuted, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
                        Text(
                            report.cleanedUrl,
                            color = p.accentCyan,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.cardBgAlt)
                                .padding(10.dp)
                        )

                        report.findings.forEach { line ->
                            Text("• $line", color = p.textPrimary, fontSize = 11.5.sp, lineHeight = 16.sp)
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = {
                                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Clean URL", report.cleanedUrl))
                                AdvancedPrivacyShields.scheduleClipboardAutoClear(context)
                                Toast.makeText(context, "ক্লিন লিংক কপি হয়েছে", Toast.LENGTH_SHORT).show()
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, tint = p.textPrimary, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Copy Clean", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = {
                                onDismiss()
                                onOpenCleanUrl(report.cleanedUrl)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = Color(0xFF04111D)),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Open Safe URL", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeSiteControlsDialog(
    currentUrl: String,
    prefs: SharedPreferences,
    isDesktopMode: Boolean,
    isJsEnabled: Boolean,
    blockThirdPartyCookies: Boolean,
    themeMode: String = AdBlockEngine.themeMode,
    onToggleDesktopMode: (Boolean) -> Unit,
    onToggleJs: (Boolean) -> Unit,
    onToggleBlockCookies: (Boolean) -> Unit,
    onReloadSite: () -> Unit,
    onClearHostData: (String) -> Unit = {},
    onClearSiteData: () -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val host = remember(currentUrl) {
        try {
            val h = Uri.parse(currentUrl).host.orEmpty().lowercase().removePrefix("www.")
            h.ifBlank { "omarvio.local" }
        } catch (_: Exception) {
            "omarvio.local"
        }
    }
    var siteShieldsEnabled by remember(host) { mutableStateOf(!AdBlockEngine.isHostAllowOverridden(host)) }
    var blockThirdPartyScriptsSite by remember(host) {
        mutableStateOf(AdBlockEngine.getSiteControlForHost(currentUrl).blockThirdPartyScripts)
    }
    var httpAllowed by remember(host) { mutableStateOf(AdBlockEngine.isHttpAllowedForHost(host)) }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Build, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("Site Controls & Permissions", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(host, color = p.accentCyan, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                NativeSettingToggleRow(
                    icon = Icons.Default.Shield,
                    title = "এই সাইটে OMARVIO Ad & Tracker Shield",
                    subtitle = if (siteShieldsEnabled) "সক্রিয় — বিজ্ঞাপন ও ট্র্যাকার ব্লক হচ্ছে" else "বিরতি (Whitelist) — এই সাইটে শিল্ড বন্ধ",
                    checked = siteShieldsEnabled,
                    palette = p
                ) { enabled ->
                    siteShieldsEnabled = enabled
                    AdBlockEngine.setHostAllowOverride(host, !enabled)
                    onReloadSite()
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Code,
                    title = "Block 3rd-Party Scripts (NoScript)",
                    subtitle = "শুধু $host-এ থার্ড-পার্টি জাভাস্ক্রিপ্ট আটকায়",
                    checked = blockThirdPartyScriptsSite,
                    palette = p
                ) { blockScripts ->
                    blockThirdPartyScriptsSite = blockScripts
                    AdBlockEngine.setHostThirdPartyScriptBlocking(host, blockScripts, prefs)
                    onReloadSite()
                }

                NativeSettingToggleRow(
                    icon = Icons.Default.Laptop,
                    title = "Desktop Site Mode",
                    subtitle = "কম্পিউটার লেআউট ও জুম বার ব্যবহার করুন",
                    checked = isDesktopMode,
                    palette = p,
                    onCheckedChange = onToggleDesktopMode
                )

                NativeSettingToggleRow(
                    icon = Icons.Default.Code,
                    title = "JavaScript Execution",
                    subtitle = "সাইটের ইন্টার‍্যাক্টিভ স্ক্রিপ্ট ও প্লেয়ার চালু রাখুন",
                    checked = isJsEnabled,
                    palette = p,
                    onCheckedChange = onToggleJs
                )

                NativeSettingToggleRow(
                    icon = Icons.Default.Cookie,
                    title = "Block Third-Party Cookies",
                    subtitle = "ক্রস-সাইট ট্র্যাকিং কুকি বন্ধ রাখুন",
                    checked = blockThirdPartyCookies,
                    palette = p,
                    onCheckedChange = onToggleBlockCookies
                )

                if (httpAllowed) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .clickable {
                                AdBlockEngine.revokeHttpHost(host, prefs)
                                httpAllowed = false
                                Toast.makeText(context, "$host-এর HTTP অনুমতি বাতিল হয়েছে", Toast.LENGTH_SHORT).show()
                            }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("HTTPS-Only ব্যতিক্রম বাতিল করুন", color = p.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Text("Revoke", color = p.dangerText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }

                if (host.isNotBlank() && host != "omarvio.local") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(p.cardBg)
                            .border(1.dp, p.border, RoundedCornerShape(12.dp))
                            .clickable {
                                onClearHostData(host)
                                onDismiss()
                            }
                            .padding(horizontal = 12.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Delete, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text("Clear Data for $host", color = p.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                            Text("শুধুমাত্র এই সাইটের কুকি, স্টোরেজ ও ক্যাশ পরিষ্কার করে রিলোড করুন", color = p.textMuted, fontSize = 10.5.sp)
                        }
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(p.dangerBg)
                        .border(1.dp, p.dangerBorder.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                        .clickable {
                            onClearSiteData()
                            onDismiss()
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, tint = p.dangerText, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text("Clear All Cookies & Cache", color = p.dangerText, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                        Text("সব সাইটের কুকি ও লোকাল স্টোরেজ মুছে ফেলুন", color = p.dangerText.copy(alpha = 0.85f), fontSize = 10.5.sp)
                    }
                }
            }
        }
    }
}

@Composable
internal fun NativeDocsAndLegalDialog(
    initialTab: String = "guide",
    installedVersion: String,
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit
) {
    val p = rememberAnimatedOmarvioPalette(themeMode)
    val context = LocalContext.current
    var activeTab by remember(initialTab) { mutableStateOf(initialTab) }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 600.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(p.sheetBg)
                .border(1.dp, p.border, RoundedCornerShape(24.dp))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.topBarBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.MenuBook, contentDescription = null, tint = p.accentCyan, modifier = Modifier.size(22.dp))
                    Column {
                        Text("OMARVIO Docs & Policy", color = p.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("১০০% অফলাইন নির্দেশিকা · v$installedVersion", color = p.textMuted, fontSize = 11.sp)
                    }
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = p.textMuted)
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "guide" to "User Guide",
                    "privacy" to "Privacy Policy",
                    "terms" to "Security & Terms"
                ).forEach { (id, label) ->
                    val selected = activeTab == id
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (selected) p.activeBg else p.cardBg)
                            .border(1.dp, if (selected) p.activeBorder else p.border, RoundedCornerShape(10.dp))
                            .clickable { activeTab = id }
                            .padding(vertical = 8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            label,
                            color = if (selected) p.accentCyan else p.textPrimary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                when (activeTab) {
                    "guide" -> {
                        Text(
                            "OMARVIO Browser — সম্পূর্ণ ব্যবহার নির্দেশিকা",
                            color = p.accentCyan,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "• সার্চ ইঞ্জিন ও শূন্য সার্ভার লোড: হোম সার্চ বার থেকে Google, DuckDuckGo, Bing, Brave বা OMARVIO Search ব্যবহার করুন। সব রিকোয়েস্ট আপনার ডিভাইস থেকে সরাসরি চলে।\n" +
                                "• একীভূত ডাউনলোড ফোল্ডার (Downloads/OMARVIO): অডিও, ভিডিও, PDF/ডকুমেন্ট, ছবি, ওয়েব পেজ (.mht) ও APK—সব ডাউনলোড একটি ফোল্ডারেই (Downloads/OMARVIO) সংরক্ষিত হয় এবং Downloads Hub থেকে ক্যাটাগরি অনুযায়ী দেখা, চালানো, শেয়ার বা ডিলিট করা যায়।\n" +
                                "• ব্যাকগ্রাউন্ড ও লক-স্ক্রিন মিডিয়া: Settings থেকে 'শুধু অডিও' অথবা 'PiP + অডিও' বাছলে অ্যাপ মিনিমাইজ বা স্ক্রিন অফ থাকলেও YouTube ও মিডিয়া চালু থাকে।\n" +
                                "• নেটিভ QR ও OCR স্ক্যানার: ইন্টারনেট ছাড়াই ক্যামেরা বা গ্যালারি থেকে QR কোড ও ছবির লেখা (OCR) পড়া, কপি ও সার্চ করা যায়।\n" +
                                "• Private DNS ও Link Clinic: Settings-এ নিজের কাস্টম Private DNS বসিয়ে স্পিড টেস্ট করুন এবং Link Clinic দিয়ে সন্দেহজনক লিংক যাচাই করুন।\n" +
                                "• Power Tools ও Document Viewer: Shorts/Reels/Cookies লুকানো, Night Amber Eye-Shield এবং অফলাইনে PDF/TXT/MD ফাইল পড়া যায়।",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                    }
                    "privacy" -> {
                        Text(
                            "Zero-Telemetry Data Protection Policy (v$installedVersion)",
                            color = p.accentGreen,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "• কোনো প্রক্সি বা ট্র্যাকিং সার্ভার নেই: OMARVIO GLOBAL LTD. কখনো আপনার ব্রাউজিং হিস্ট্রি, সার্চ কুয়েরি, নোটস, লোকেশন বা ক্যামেরা/গ্যালারি ছবি কোনো সার্ভারে পাঠায় না (১০০% জিরো-সার্ভার আর্কিটেকচার, allowBackup=\"false\")।\n" +
                                "• ৩৮-লেয়ার অন-ডিভাইস প্রাইভেসি ও সিকিউরিটি শিল্ড (Core L1–L28 + Advanced L29–L38): ৮টি ফিল্টার লিস্ট (EasyList + uBO, EasyPrivacy, Privacy Badger, Peter Lowe, AdGuard, Regional BD/SA, Malware/Crypto-Miner, Annoyances), Semantic Anti-Phishing, DoH/CNAME Cloaking Defense, WebRTC IP Leak Shield, SSO-Safe Referrer & Link Cleaner, DNT/GPC, Chameleon Anti-Fingerprint, OffscreenCanvas & WebGL Mask, Ultrasonic Blocker, Lossless Binary EXIF Stripper, Bounce-Tracking Eviction, Anti-Adblock Defuser, Double-Ext Download Guard, Clipboard Read-Guard, Silent Permission Firewall, Android TLS Cert-Change Warning (L35), Anti-AI Replay/TDM (L36), Optional Strict Blind Mode (L37), এবং Hardware Keystore AES-256-GCM + Hybrid Envelope (L38)।\n" +
                                "• প্ল্যাটফর্ম পার্থক্য: ETag ক্যাশ ইভিকশন (L31) Desktop Electron-এ কার্যকর (Android WebView API এটি এক্সপোজ করে না); TLS সার্টিফিকেট পরিবর্তন সতর্কতা (L35) Android WebView-এ কার্যকর; Web/Desktop JS Vault FIPS 203 ML-KEM-768 + AES-GCM-256 ব্যবহার করে এবং Android Keystore AES-256-GCM ব্যবহার করে।\n" +
                                "• সর্বজনীন সাইট কম্প্যাটিবিলিটি ও ট্র্যাকার গার্ড: Google Search, Maps, Accounts, YouTube, Outlook ও Microsoft সাইটের SSO/CDN সচল রাখা হয়, তবে এক্সপ্লিসিট অ্যাড ও ট্র্যাকার ডোমেইন কখনোই বাইপাস হয় না।\n" +
                                "• Chrome-স্টাইল সিলেক্টিভ পারমিশন: কেবল HTTPS সাইটে আপনার স্পষ্ট অনুমতির পরেই Geolocation, Camera ও Microphone অ্যাক্সেস মেলে।\n" +
                                "• জিরো-রেসিডিউ ট্র্যাকার রিসেট: হোম পেজে ফিরলে, ট্যাব বন্ধ করলে, Clear Browsing Data, Panic Wipe বা Settings-এর 'রিসেট কাউন্টার' চাপলে সব ট্র্যাকার সংখ্যা ও লগ সাথে সাথেই ০-এ নেমে আসে।",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                    }
                    else -> {
                        Text(
                            "Security Architecture & Terms of Use",
                            color = Color(0xFFF59E0B),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "• সিস্টেম আর্কিটেকচার ও মিক্সড-কনটেন্ট সুরক্ষা: সম্পূর্ণ ব্রাউজিং, ৩৮-লেয়ার প্রাইভেসি শিল্ড, বুকমার্ক, Downloads/OMARVIO ও Biometric/PIN ভল্ট আপনার ডিভাইসেই চলে; কোনো কেন্দ্রীয় ইউজার ডেটাবেস, KV বা বিজ্ঞাপন নেই। Android-এ প্যাসিভ HTTP ইমেজ/মিডিয়ার জন্য MIXED_CONTENT_COMPATIBILITY_MODE ব্যবহৃত হলেও অ্যাক্টিভ ইনসিকিউর সাবরিসোর্স (script/iframe/worker/object/embed/style) ব্লক করা থাকে (HTTPS-Only OFF বা Compatibility Mode ON করলে ছাড় দেওয়া হয়)।\n" +
                                "• ইঞ্জিন সীমাবদ্ধতা (Android System WebView): Android সংস্করণটি ডিভাইসের System WebView-এর ওপর নির্ভরশীল; OS-স্তরের লো-লেভেল QUIC/UDP সকেট কাস্টম Chromium বা GeckoView ফর্ক ছাড়া সম্পূর্ণ পরিবর্তন করা সম্ভব নয়। Web/PWA ভার্সনে ব্রাউজার স্যান্ডবক্সের কারণে নেটওয়ার্ক-লেভেল শিল্ড কাজ করে না।\n" +
                                "• স্টাব-মুক্ত Apache-2.0 ওপেন-অডিট ও SLSA: ক্লায়েন্ট UI, সার্চ কোর (smartSearchCore.ts), NOTICE অ্যাট্রিবিউশন ও Android/Desktop শেল সবার অডিটের জন্য উন্মুক্ত। তবে অফিসিয়াল সাইনকৃত Android (.apk/.aab) ও ডেস্কটপ ফাইল ডি-কম্পাইল বা রিপ্যাকেজিং করা নিষিদ্ধ।\n" +
                                "• অফিসিয়াল যোগাযোগ ও সহায়তা: omarvio@cc.cc · Facebook: facebook.com/omarvio.official · Telegram: @omarvio_app · Browser Hub: https://omarvio-browser.pages.dev",
                            color = p.textPrimary,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                    }
                }

                // Official Company Identity Card (separate from Browser Web Hub)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(p.cardBg)
                        .border(1.dp, p.activeBorder, RoundedCornerShape(14.dp))
                        .clickable {
                            try {
                                context.startActivity(
                                    Intent(Intent.ACTION_VIEW, Uri.parse("https://omarvio.pages.dev")).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    }
                                )
                            } catch (_: Exception) {
                                Toast.makeText(context, "https://omarvio.pages.dev", Toast.LENGTH_SHORT).show()
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.omarvio_search_logo),
                        contentDescription = "OMARVIO GLOBAL LTD. Official Logo",
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(Color.White),
                        contentScale = ContentScale.Crop
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            "OMARVIO GLOBAL LTD.",
                            color = p.textPrimary,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "Official Website · https://omarvio.pages.dev",
                            color = p.accentCyan,
                            fontSize = 10.5.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(p.accentCyan.copy(alpha = 0.16f))
                            .border(1.dp, p.accentCyan.copy(alpha = 0.5f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    ) {
                        Text("Visit", color = p.accentCyan, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
